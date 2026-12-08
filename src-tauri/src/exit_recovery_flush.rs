//! Flush dirty `schedule-recovery` drafts on OS-driven exit (SIGTERM / WM_CLOSE burst)
//! using `recovery_live_action`, without `recovery_close_persist`'s non-quit Delete path.

#[cfg(unix)]
use std::sync::atomic::{AtomicI32, Ordering};
#[cfg(windows)]
use std::collections::HashSet;
use std::sync::Mutex;
use std::time::Duration;

use tauri::{AppHandle, Emitter, Manager, Runtime, Window};

use crate::window_session::WindowSessionState;

/// Upper bound for webviews to ack exit flush; harness `graceful_stop_gui` allows 20s.
pub const EXIT_RECOVERY_FLUSH_TIMEOUT: Duration = Duration::from_secs(15);

/// Windows: coalesce single-window user close vs taskkill closing every hwnd.
#[cfg(windows)]
const CLOSE_BURST_COALESCE: Duration = Duration::from_millis(10);

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum ExitRequestedAction {
    PreventAndFlush,
    AllowExit,
}

#[derive(Default)]
pub struct ExitRecoveryFlushState {
    pub active: bool,
    pub labels: Vec<String>,
    pub ready: Vec<String>,
    pub exit_code: i32,
    /// Set while `app.exit` from a completed flush is in flight (avoid re-entrant prevent_exit).
    pub finishing: bool,
    timeout_generation: u64,
    #[cfg(windows)]
    close_burst: CloseBurstState,
}

#[cfg(windows)]
#[derive(Default)]
struct CloseBurstState {
    labels: HashSet<String>,
}

#[cfg_attr(not(windows), allow(dead_code))]
/// True when every **currently open** window has reported `CloseRequested` in the same burst.
/// Requires at least two open windows (ordinary last-window × on Win/Linux stays one-window close).
pub(crate) fn all_windows_closed_close_burst(
    pending_labels: usize,
    open_window_labels: usize,
) -> bool {
    open_window_labels >= 2
        && pending_labels > 0
        && pending_labels == open_window_labels
}

pub(crate) fn exit_requested_action(
    finishing: bool,
    restart_code: bool,
) -> ExitRequestedAction {
    if restart_code {
        return ExitRequestedAction::AllowExit;
    }
    if finishing {
        return ExitRequestedAction::AllowExit;
    }
    ExitRequestedAction::PreventAndFlush
}

fn set_session_exit_flush_active(session: &Mutex<WindowSessionState>, active: bool) {
    let mut guard = session.lock().expect("window session");
    guard.exit_recovery_flush_active = active;
}

fn open_window_labels<R: Runtime>(app: &AppHandle<R>) -> Vec<String> {
    app.webview_windows().keys().cloned().collect()
}

fn schedule_flush_timeout<R: Runtime>(app: AppHandle<R>, generation: u64) {
    std::thread::spawn(move || {
        std::thread::sleep(EXIT_RECOVERY_FLUSH_TIMEOUT);
        let should_force = app
            .try_state::<Mutex<ExitRecoveryFlushState>>()
            .is_some_and(|state| {
                let guard = state.lock().expect("exit recovery flush");
                guard.active && !guard.finishing && guard.timeout_generation == generation
            });
        if !should_force {
            return;
        }
        let app_for_main = app.clone();
        let _ = app.run_on_main_thread(move || {
            finish_exit_recovery_flush(&app_for_main, true);
        });
    });
}

pub fn begin_exit_recovery_flush<R: Runtime>(app: &AppHandle<R>, exit_code: i32) -> bool {
    let labels = open_window_labels(app);
    if labels.is_empty() {
        return false;
    }
    let Some(state) = app.try_state::<Mutex<ExitRecoveryFlushState>>() else {
        return false;
    };
    let generation = {
        let mut guard = state.lock().expect("exit recovery flush");
        if guard.active {
            return true;
        }
        guard.active = true;
        guard.finishing = false;
        guard.labels = labels;
        guard.ready.clear();
        guard.exit_code = exit_code;
        guard.timeout_generation = guard.timeout_generation.wrapping_add(1);
        guard.timeout_generation
    };
    if let Some(session) = app.try_state::<Mutex<WindowSessionState>>() {
        set_session_exit_flush_active(session.inner(), true);
    }
    for (_, window) in app.webview_windows() {
        let _ = window.emit("application-exit-flush-recovery", ());
    }
    schedule_flush_timeout(app.clone(), generation);
    true
}

pub fn finish_exit_recovery_flush<R: Runtime>(app: &AppHandle<R>, _timed_out: bool) {
    let exit_code = {
        let Some(state) = app.try_state::<Mutex<ExitRecoveryFlushState>>() else {
            return;
        };
        let mut guard = state.lock().expect("exit recovery flush");
        if !guard.active {
            return;
        }
        let code = guard.exit_code;
        guard.active = false;
        guard.finishing = true;
        guard.labels.clear();
        guard.ready.clear();
        code
    };
    if let Some(session) = app.try_state::<Mutex<WindowSessionState>>() {
        set_session_exit_flush_active(session.inner(), false);
    }
    app.exit(exit_code);
}

pub fn mark_exit_recovery_flush_done<R: Runtime>(app: &AppHandle<R>, label: &str) {
    let all_ready = {
        let Some(state) = app.try_state::<Mutex<ExitRecoveryFlushState>>() else {
            return;
        };
        let mut guard = state.lock().expect("exit recovery flush");
        if !guard.active || guard.finishing {
            return;
        }
        if !guard.labels.iter().any(|item| item == label) {
            return;
        }
        if !guard.ready.iter().any(|item| item == label) {
            guard.ready.push(label.to_string());
        }
        guard
            .labels
            .iter()
            .all(|item| guard.ready.iter().any(|ready| ready == item))
    };
    if all_ready {
        finish_exit_recovery_flush(app, false);
    }
}

pub fn handle_run_exit_requested<R: Runtime>(
    app: &AppHandle<R>,
    code: Option<i32>,
    api: &tauri::ExitRequestApi,
) {
    if code == Some(tauri::RESTART_EXIT_CODE) {
        return;
    }
    let finishing = app
        .try_state::<Mutex<ExitRecoveryFlushState>>()
        .is_some_and(|state| state.lock().expect("exit recovery flush").finishing);
    match exit_requested_action(finishing, false) {
        ExitRequestedAction::AllowExit => {}
        ExitRequestedAction::PreventAndFlush => {
            let exit_code = code.unwrap_or(0);
            if begin_exit_recovery_flush(app, exit_code) {
                api.prevent_exit();
            }
        }
    }
}

#[cfg(windows)]
pub fn note_window_close_requested_for_exit_flush<R: Runtime>(
    app: &AppHandle<R>,
    label: &str,
) {
    let open_len = app.webview_windows().len();
    let (should_begin, arm_coalesce) = {
        let Some(state) = app.try_state::<Mutex<ExitRecoveryFlushState>>() else {
            return;
        };
        let mut guard = state.lock().expect("exit recovery flush");
        guard.close_burst.labels.insert(label.to_string());
        let pending = guard.close_burst.labels.len();
        if all_windows_closed_close_burst(pending, open_len) {
            guard.close_burst.labels.clear();
            (true, false)
        } else if open_len < 2 {
            guard.close_burst.labels.clear();
            (false, false)
        } else {
            (false, pending == 1 && open_len > 1)
        }
    };
    if should_begin {
        let _ = begin_exit_recovery_flush(app, 0);
        return;
    }
    if !arm_coalesce {
        return;
    }
    let app = app.clone();
    std::thread::spawn(move || {
        std::thread::sleep(CLOSE_BURST_COALESCE);
        let begin_after_coalesce = app
            .try_state::<Mutex<ExitRecoveryFlushState>>()
            .map(|state| {
                let mut guard = state.lock().expect("exit recovery flush");
                let open_len = app.webview_windows().len();
                let pending = guard.close_burst.labels.len();
                let begin = all_windows_closed_close_burst(pending, open_len);
                guard.close_burst.labels.clear();
                begin
            })
            .unwrap_or(false);
        if !begin_after_coalesce {
            return;
        }
        let app_for_main = app.clone();
        let _ = app.run_on_main_thread(move || {
            let _ = begin_exit_recovery_flush(&app_for_main, 0);
        });
    });
}

#[cfg(not(windows))]
pub fn note_window_close_requested_for_exit_flush<R: Runtime>(
    _app: &AppHandle<R>,
    _label: &str,
) {
}

#[cfg(unix)]
static SIGTERM_PIPE_WRITE: AtomicI32 = AtomicI32::new(-1);

#[cfg(unix)]
pub fn install_sigterm_pipe_exit_flush<R: Runtime>(handle: AppHandle<R>) {
    let mut pipe_fds = [-1i32; 2];
    let ok = unsafe { libc::pipe(pipe_fds.as_mut_ptr()) };
    if ok != 0 {
        return;
    }
    let read_fd = pipe_fds[0];
    let write_fd = pipe_fds[1];
    SIGTERM_PIPE_WRITE.store(write_fd, Ordering::Release);
    unsafe {
        #[allow(function_casts_as_integer)]
        extern "C" fn on_sigterm(_: libc::c_int) {
            let fd = SIGTERM_PIPE_WRITE.load(Ordering::Acquire);
            if fd < 0 {
                return;
            }
            let byte: u8 = 1;
            unsafe {
                libc::write(
                    fd,
                    &byte as *const u8 as *const libc::c_void,
                    1,
                );
            }
        }
        #[allow(function_casts_as_integer)]
        libc::signal(libc::SIGTERM, on_sigterm as libc::sighandler_t);
    }
    std::thread::spawn(move || {
        let mut buf = [0u8; 8];
        loop {
            let n = unsafe {
                libc::read(
                    read_fd,
                    buf.as_mut_ptr() as *mut libc::c_void,
                    buf.len(),
                )
            };
            if n <= 0 {
                std::thread::sleep(Duration::from_millis(50));
                continue;
            }
            let app = handle.clone();
            let app_for_main = app.clone();
            let _ = app.run_on_main_thread(move || {
                if !begin_exit_recovery_flush(&app_for_main, 0) {
                    app_for_main.exit(0);
                }
            });
        }
    });
}

pub fn complete_exit_recovery_flush_for_window<R: Runtime>(
    app: &AppHandle<R>,
    window: &Window<R>,
) {
    mark_exit_recovery_flush_done(app, window.label());
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn close_burst_requires_every_open_label_before_app_shutdown_flush() {
        assert!(!all_windows_closed_close_burst(0, 2));
        assert!(!all_windows_closed_close_burst(1, 2));
        assert!(all_windows_closed_close_burst(2, 2));
        assert!(!all_windows_closed_close_burst(2, 3));
    }

    #[test]
    fn single_window_close_burst_does_not_arm_exit_recovery_flush() {
        // Would set exit_recovery_flush_active via burst on f5e96fcd when pending == open == 1.
        assert!(!all_windows_closed_close_burst(1, 1));
        assert!(!all_windows_closed_close_burst(0, 1));
    }

    #[test]
    fn exit_requested_allows_exit_while_finishing_after_flush() {
        assert_eq!(
            exit_requested_action(true, false),
            ExitRequestedAction::AllowExit
        );
        assert_eq!(
            exit_requested_action(false, false),
            ExitRequestedAction::PreventAndFlush
        );
    }
}
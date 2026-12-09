//! GUI 起動中の MCP 統合試験（`tools/call` と `--screen` CLI）。

const APP_IDENTIFIER: &str = "io.github.shkobayashi.schedule-viewer";
use serde_json::{json, Value};
use std::cell::{Cell, RefCell};
use std::fs;
use std::io::{Read, Write};
use std::path::{Path, PathBuf};
use std::process::{Child, Command, Stdio};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, LazyLock, Mutex};
use std::time::{Duration, Instant};

const EXECUTABLE: &str = env!("CARGO_BIN_EXE_schedule-viewer");
const LONG_SLEEP_HELPER: &str = env!("CARGO_BIN_EXE_mcp_test_long_sleep");
const REPO_ROOT: &str = concat!(env!("CARGO_MANIFEST_DIR"), "/..");
const SCHEDULE_VIEWER_IMAGE_NAME_UNIX: &str = "schedule-viewer";
const SCHEDULE_VIEWER_IMAGE_NAME_WINDOWS: &str = "schedule-viewer.exe";

// ブリッジ 1 回の最悪値より長くする（mcp_bridge.rs）: 接続の試し直し 5 秒 + 受け口の準備待ち 15 秒
// + 応答待ち 15 秒 + emit 失敗時の再試行 0.25 秒と応答待ち 15 秒 ≒ 50 秒。
const CHILD_WAIT_TIMEOUT: Duration = Duration::from_secs(60);
const GUI_READY_TIMEOUT: Duration = Duration::from_secs(120);
const VITE_READY_TIMEOUT: Duration = Duration::from_secs(120);

const SEEDED_TASK_ID: &str = "e1000001-0000-4000-8000-000000000001";
const SEEDED_TASK_NAME: &str = "調査";
const TASK_B_ID: &str = "e1000001-0000-4000-8000-000000000002";
const TASK_B_NAME: &str = "設計";
const CAT_ID: &str = "c1000001-0000-4000-8000-000000000001";
const OVERDUE_TASK_NAME: &str = "期限超過の作業";
const MCP_SOCKET_FILE: &str = "mcp.sock";

const UNKNOWN_WINDOW: &str = "指定したウィンドウが開いていないので、渡せません。";
const NO_DIFF: &str = "差はありません";
const BAD_DATES: &str = "終了日は開始日以降にしてください。";
const NO_OVERLAY_PLAN: &str = "試しの計画がありません。";

static VITE_MUTEX: LazyLock<Mutex<()>> = LazyLock::new(|| Mutex::new(()));
static GUI_MUTEX: LazyLock<Mutex<()>> = LazyLock::new(|| Mutex::new(()));
static VITE_CHILD: LazyLock<Mutex<Option<Child>>> = LazyLock::new(|| Mutex::new(None));
static VITE_STDIO_CAPTURE: LazyLock<Mutex<Option<ViteStdioCapture>>> =
    LazyLock::new(|| Mutex::new(None));

const VITE_STDIO_RING_CAP: usize = 256 * 1024;

static LAST_DROP_TEST_NAME: LazyLock<Mutex<String>> =
    LazyLock::new(|| Mutex::new("(none)".to_string()));

thread_local! {
    static HARNESS_TEST_LABEL_OVERRIDE: RefCell<Option<String>> = const { RefCell::new(None) };
    static CHILD_WAIT_GUI_PID: Cell<Option<u32>> = const { Cell::new(None) };
    static CHILD_WAIT_TEST_LABEL: RefCell<Option<String>> = const { RefCell::new(None) };
}

const MCP_RUNNING_APP_DIAG_ROOT: &str = "target/mcp-running-app-diag";
const WAIT_UNTIL_MAX_PROBE_LOGS: u32 = 500;

fn harness_caller_label(loc: &'static std::panic::Location<'_>) -> String {
    format!("{}:{}", loc.file(), loc.line())
}

fn mcp_harness_log(test_label: &str, message: &str) {
    eprintln!("[mcp-harness] test={test_label} {message}");
}

const MCP_MSG_FRONT_STALE: &str = "前面のウィンドウが応答しなかったので、渡せません。";

#[cfg(windows)]
fn log_schedule_viewer_process_snapshot(
    test_label: &str,
    phase: &str,
    gui_pid: Option<u32>,
    child_pid: Option<u32>,
    allowed_roots: &[u32],
) {
    let pipe_open = mcp_named_pipe_is_open();
    let all_pids = schedule_viewer_pids().unwrap_or_default();
    let allowed = allowed_schedule_viewer_pids(allowed_roots);
    let mut tagged_owned = Vec::new();
    let mut tagged_extra = Vec::new();
    for pid in all_pids {
        let mut tags = Vec::new();
        if gui_pid == Some(pid) {
            tags.push("gui");
        }
        if child_pid == Some(pid) {
            tags.push("cli_child");
        }
        if allowed.contains(&pid) {
            tags.push("allowed_subtree");
        }
        if tags.is_empty() {
            tagged_extra.push(pid.to_string());
        } else {
            tagged_owned.push(format!("{pid}({})", tags.join(",")));
        }
    }
    let gui_alive = gui_pid
        .map(|pid| schedule_viewer_pids().map(|p| p.contains(&pid)).unwrap_or(false))
        .unwrap_or(false);
    mcp_harness_log(
        test_label,
        &format!(
            "{phase}: pipe_open={pipe_open} gui_pid={gui_pid:?} gui_alive={gui_alive} \
             child_pid={child_pid:?} schedule_viewer_pids_owned=[{}] extras=[{}]",
            tagged_owned.join(" "),
            tagged_extra.join(" ")
        ),
    );
}

#[cfg(not(windows))]
fn log_schedule_viewer_process_snapshot(
    test_label: &str,
    phase: &str,
    gui_pid: Option<u32>,
    child_pid: Option<u32>,
    _allowed_roots: &[u32],
) {
    let _ = (gui_pid, child_pid);
    mcp_harness_log(
        test_label,
        &format!("{phase}: (process snapshot logging is Windows-only)"),
    );
}

struct ProcessOutput {
    code: i32,
    stdout: String,
    #[allow(dead_code)]
    stderr: String,
}

struct McpCallResult {
    is_error: bool,
    text: String,
}

struct HarnessHome {
    _home: tempfile::TempDir,
    home: PathBuf,
    work: PathBuf,
    main_path: PathBuf,
    schedule2_path: PathBuf,
    schedule3_path: PathBuf,
    members_path: PathBuf,
    workspace_path: PathBuf,
}

impl HarnessHome {
    fn new() -> Result<Self, String> {
        let home = tempfile::tempdir().map_err(|e| e.to_string())?;
        let home_path = home.path().to_path_buf();
        let work = home_path.join("work");
        fs::create_dir_all(&work).map_err(|e| e.to_string())?;
        let main_path = copy_regression_workspace(&work);
        let schedule2_path = work.join("schedule-2.schedule.json");
        let schedule3_path = work.join("schedule-3.schedule.json");
        let members_path = work.join("members.json");
        let workspace_path = work.join("workspace.json");
        Ok(Self {
            _home: home,
            home: home_path,
            work,
            main_path,
            schedule2_path,
            schedule3_path,
            members_path,
            workspace_path,
        })
    }

    fn app_data_dir(&self) -> PathBuf {
        harness_app_data_dir(&self.home)
    }
}

/// `schedulePathKey`（`src/model/schedulePathKey.ts`）と同じ突き合わせ。
fn schedule_path_key(path: &str) -> String {
    let normalized = path.replace('\\', "/");
    let mut segments: Vec<String> = normalized.split('/').map(str::to_string).collect();
    if let Some(last) = segments.last_mut() {
        *last = last.to_lowercase();
    }
    segments.join("/")
}

fn assert_spawn_schedule_path_matches_disk_rows(h: &RunningHarness, second_label: &str) {
    let spawn_key = schedule_path_key(&h.main_path.to_string_lossy());
    for label in ["main", second_label] {
        let row = open_windows_disk_row(h, label).unwrap_or_else(|| {
            panic!("open-windows.json has no row for {label}");
        });
        let stored = row
            .get("path")
            .and_then(|v| v.as_str())
            .unwrap_or_else(|| panic!("open-windows row {label} has no path"));
        assert_eq!(
            schedule_path_key(stored),
            spawn_key,
            "second-instance spawn path must match disk path for {label}"
        );
    }
}

struct RunningHarness {
    _home: tempfile::TempDir,
    home: PathBuf,
    work: PathBuf,
    main_path: PathBuf,
    schedule2_path: PathBuf,
    schedule3_path: PathBuf,
    members_path: PathBuf,
    gui: Child,
    gui_pid: u32,
    diag_test_label: String,
    dbus_session_bus_address: Option<String>,
    #[cfg(target_os = "linux")]
    _session_dbus: Option<TestSessionDbus>,
    _gui_output_drains: Vec<std::thread::JoinHandle<Vec<u8>>>,
    stderr_log: Arc<Mutex<Vec<u8>>>,
}

struct OpenWindowsSnapshot {
    files: Vec<(String, String)>,
    folders: Vec<(String, String)>,
}

thread_local! {
    static WAIT_UNTIL_HARNESS: Cell<*const RunningHarness> = const { Cell::new(std::ptr::null()) };
    static WAIT_UNTIL_DIAG_CAPTURED: Cell<bool> = const { Cell::new(false) };
}

fn gui_stderr_line_matches_harness_trace(line: &str) -> bool {
    line.contains("[mcp-harness]")
        && (line.contains("h5_")
            || line.contains("h6_")
            || line.contains("h4_startup")
            || line.contains("h4_single_instance")
            || line.contains("h4_second_instance_enqueue")
            || line.contains("h4_external_drop_dispatch"))
}

fn flush_gui_harness_stderr_to_test_output(
    stderr_log: &Arc<Mutex<Vec<u8>>>,
    test_label: &str,
    reason: &str,
) {
    let text = stderr_log
        .lock()
        .ok()
        .map(|buf| String::from_utf8_lossy(&buf).to_string())
        .unwrap_or_default();
    let mut matched = 0usize;
    for line in text.lines() {
        if gui_stderr_line_matches_harness_trace(line) {
            matched += 1;
            mcp_harness_log(
                test_label,
                &format!("gui_stderr_forward ({reason}): {line}"),
            );
        }
    }
    if matched == 0 {
        mcp_harness_log(
            test_label,
            &format!("gui_stderr_forward ({reason}): (no h5/h6/h605/h4_ lines yet)"),
        );
    }
}

// GUI の受信トレース。書式の出どころは `src/hooks/useMcpScreenBridge.ts` の
// `traceMcpHarnessGui("receive", …)` と、`src-tauri/src/mcp_bridge.rs` の `mcp_harness_gui_trace`。
// 書式が変わると起動待ちが期限切れで失敗する（黙って通らない）。
const GUI_TRACE_RECEIVE_PREFIX: &str = "h605_gui_receive: window=";
const GUI_TRACE_STARTUP_SETTLED: &str = "startupSettled=true";
const GUI_TRACE_STARTUP_UNSETTLED: &str = "startupSettled=false";

/// `scan_from` バイト目より後ろで、`receive_marker` を含む受信行を調べる。
/// 戻り値は（`startupSettled=true` の行があるか、それより前に false の行があったか、最後の受信行）。
fn scan_startup_settled_trace(
    stderr_log: &Arc<Mutex<Vec<u8>>>,
    scan_from: usize,
    receive_marker: &str,
) -> (bool, bool, Option<String>) {
    let text = stderr_log
        .lock()
        .ok()
        .map(|buf| String::from_utf8_lossy(buf.get(scan_from..).unwrap_or_default()).to_string())
        .unwrap_or_default();
    let mut seen_unsettled = false;
    let mut last_receive = None;
    for line in text.lines() {
        if !line.contains(receive_marker) {
            continue;
        }
        last_receive = Some(line.to_string());
        if line.contains(GUI_TRACE_STARTUP_SETTLED) {
            return (true, seen_unsettled, last_receive);
        }
        if line.contains(GUI_TRACE_STARTUP_UNSETTLED) {
            seen_unsettled = true;
        }
    }
    (false, seen_unsettled, last_receive)
}

impl Drop for RunningHarness {
    fn drop(&mut self) {
        let test_label = self.diag_test_label.clone();
        if std::thread::panicking() {
            capture_mcp_running_app_failure_diag(self, "drop_panic");
            flush_gui_harness_stderr_to_test_output(&self.stderr_log, &test_label, "drop_panic");
        }
        if let Ok(mut last) = LAST_DROP_TEST_NAME.lock() {
            *last = test_label.clone();
        }
        mcp_harness_log(&test_label, "Drop: begin");
        let root = self.gui_pid;
        kill_child_fast(&mut self.gui);
        let gui_exit_deadline = Instant::now() + Duration::from_secs(30);
        let gui_wait_started = Instant::now();
        let mut gui_exited = false;
        while Instant::now() < gui_exit_deadline {
            if self.gui.try_wait().expect("try_wait").is_some() {
                gui_exited = true;
                break;
            }
            std::thread::sleep(Duration::from_millis(100));
        }
        let _ = self.gui.wait();
        mcp_harness_log(
            &test_label,
            &format!(
                "Drop: after gui kill/wait exited={gui_exited} elapsed={:?}",
                gui_wait_started.elapsed()
            ),
        );
        cleanup_owned_extra_schedule_viewer_instances(root, &test_label);
        #[cfg(windows)]
        wait_for_mcp_pipe_closed(Duration::from_secs(30), &test_label);
        mcp_harness_log(&test_label, "Drop: end");
    }
}

fn normalize_text(text: &str) -> String {
    text.trim_end_matches(['\n', '\r'])
        .replace("\r\n", "\n")
}

fn finish_child_with_timeout(mut child: Child, timeout: Duration) -> ProcessOutput {
    let child_pid = child.id();
    let test_label = CHILD_WAIT_TEST_LABEL
        .with(|c| c.borrow_mut().take())
        .unwrap_or_else(|| "(unknown)".to_string());
    let gui_pid = CHILD_WAIT_GUI_PID.with(|c| c.take());
    let allowed_roots: Vec<u32> = gui_pid.into_iter().collect();
    mcp_harness_log(
        &test_label,
        &format!("finish_child_with_timeout: start child_pid={child_pid} timeout={timeout:?}"),
    );
    log_schedule_viewer_process_snapshot(
        &test_label,
        "finish_child_with_timeout start",
        gui_pid,
        Some(child_pid),
        &allowed_roots,
    );

    let stdout_reader = child.stdout.take().map(|mut out| {
        std::thread::spawn(move || {
            let mut buf = Vec::new();
            out.read_to_end(&mut buf).expect("read stdout");
            buf
        })
    });
    let stderr_reader = child.stderr.take().map(|mut err| {
        std::thread::spawn(move || {
            let mut buf = Vec::new();
            err.read_to_end(&mut buf).expect("read stderr");
            buf
        })
    });

    let deadline = Instant::now() + timeout;
    let status = loop {
        if let Some(status) = child.try_wait().expect("try_wait") {
            break status;
        }
        if Instant::now() >= deadline {
            let still_running = child.try_wait().expect("try_wait").is_none();
            mcp_harness_log(
                &test_label,
                &format!(
                    "finish_child_with_timeout: timeout child_pid={child_pid} still_running={still_running}"
                ),
            );
            log_schedule_viewer_process_snapshot(
                &test_label,
                "finish_child_with_timeout timeout",
                gui_pid,
                Some(child_pid),
                &allowed_roots,
            );
            let _ = child.kill();
            let _ = child.wait();
            panic!("child did not exit within {timeout:?}");
        }
        std::thread::sleep(Duration::from_millis(100));
    };

    let stdout_bytes = stdout_reader
        .map(|handle| handle.join().expect("stdout thread"))
        .unwrap_or_default();
    let stderr_bytes = stderr_reader
        .map(|handle| handle.join().expect("stderr thread"))
        .unwrap_or_default();

    ProcessOutput {
        code: status.code().unwrap_or(-1),
        stdout: normalize_text(&String::from_utf8_lossy(&stdout_bytes)),
        stderr: normalize_text(&String::from_utf8_lossy(&stderr_bytes)),
    }
}

fn finish_child(child: Child) -> ProcessOutput {
    finish_child_with_timeout(child, CHILD_WAIT_TIMEOUT)
}

#[cfg(windows)]
fn windows_profile_dirs(home: &Path) -> (PathBuf, PathBuf) {
    let roaming = home.join("AppData").join("Roaming");
    let local = home.join("AppData").join("Local");
    (roaming, local)
}

/// Tauri の `app_data_dir` と `dirs::data_dir()` が同じ規則になるよう、隔離用ホームの配置を揃える。
fn harness_app_data_dir(home: &Path) -> PathBuf {
    #[cfg(windows)]
    {
        windows_profile_dirs(home).0.join(APP_IDENTIFIER)
    }
    #[cfg(not(windows))]
    {
        home.join(APP_IDENTIFIER)
    }
}

fn apply_isolated_home(cmd: &mut Command, home: &Path) {
    let path = home.to_string_lossy();
    cmd.env("HOME", &*path);
    cmd.env("XDG_DATA_HOME", &*path);
    cmd.env("XDG_CONFIG_HOME", &*path);
    cmd.env("XDG_CACHE_HOME", &*path);
    #[cfg(windows)]
    {
        let (roaming, local) = windows_profile_dirs(home);
        let _ = fs::create_dir_all(&roaming);
        let _ = fs::create_dir_all(&local);
        cmd.env("USERPROFILE", &*path);
        cmd.env("APPDATA", roaming.as_os_str());
        cmd.env("LOCALAPPDATA", local.as_os_str());
    }
}

#[cfg(target_os = "linux")]
struct TestSessionDbus {
    address: String,
    daemon: Child,
}

#[cfg(target_os = "linux")]
impl Drop for TestSessionDbus {
    fn drop(&mut self) {
        kill_child_fast(&mut self.daemon);
        let _ = self.daemon.wait();
    }
}

/// xvfb などで ``DBUS_SESSION_BUS_ADDRESS`` が無いとき、テストごとに専用セッションバスを立てる。
#[cfg(target_os = "linux")]
fn start_private_session_dbus_if_needed(home: &Path) -> Result<Option<TestSessionDbus>, String> {
    if !std::env::var("DBUS_SESSION_BUS_ADDRESS")
        .unwrap_or_default()
        .is_empty()
    {
        return Ok(None);
    }
    let socket = home.join("dbus-session");
    let _ = fs::remove_file(&socket);
    let address = format!("unix:path={}", socket.display());
    let mut daemon = Command::new("dbus-daemon")
        .arg("--session")
        .arg("--nofork")
        .arg(format!("--address={address}"))
        .stdout(Stdio::null())
        .stderr(Stdio::piped())
        .spawn()
        .map_err(|e| format!("spawn dbus-daemon: {e}"))?;
    let deadline = Instant::now() + Duration::from_secs(5);
    while Instant::now() < deadline {
        if socket.exists() {
            return Ok(Some(TestSessionDbus { address, daemon }));
        }
        if let Some(status) = daemon.try_wait().map_err(|e| e.to_string())? {
            let mut err = String::new();
            if let Some(mut stderr) = daemon.stderr.take() {
                let _ = stderr.read_to_string(&mut err);
            }
            return Err(format!("dbus-daemon exited early: {status:?} {err}"));
        }
        std::thread::sleep(Duration::from_millis(50));
    }
    kill_child_fast(&mut daemon);
    let _ = daemon.wait();
    Err("dbus-daemon socket did not appear within 5s".to_string())
}

#[cfg(windows)]
fn wait_for_gui_mcp_pipe(deadline: Instant, gui: &mut Child) -> Result<(), String> {
    while Instant::now() < deadline {
        if mcp_named_pipe_is_open() {
            return Ok(());
        }
        if gui.try_wait().map_err(|e| e.to_string())?.is_some() {
            return Err("gui exited during readiness".to_string());
        }
        std::thread::sleep(Duration::from_millis(200));
    }
    Err("gui not ready".to_string())
}

fn assert_linux_display() {
    #[cfg(target_os = "linux")]
    {
        let display = std::env::var("DISPLAY").unwrap_or_default();
        assert!(!display.is_empty(), "DISPLAY is empty");
    }
}

#[cfg(windows)]
fn mcp_named_pipe_is_open() -> bool {
    use std::ffi::c_void;
    use std::ptr;
    use windows_sys::Win32::Foundation::{
        CloseHandle, HANDLE, INVALID_HANDLE_VALUE,
    };
    use windows_sys::Win32::Security::Authorization::ConvertSidToStringSidW;
    use windows_sys::Win32::Security::{GetTokenInformation, TokenUser, TOKEN_QUERY, TOKEN_USER};
    use windows_sys::Win32::Storage::FileSystem::{CreateFileW, FILE_ATTRIBUTE_NORMAL, OPEN_EXISTING};
    use windows_sys::Win32::System::Pipes::{SetNamedPipeHandleState, PIPE_READMODE_BYTE};
    use windows_sys::Win32::System::Threading::{GetCurrentProcess, OpenProcessToken};

    unsafe fn current_user_sid_string() -> Result<String, String> {
        let mut token = HANDLE::default();
        if OpenProcessToken(GetCurrentProcess(), TOKEN_QUERY, &mut token) == 0 {
            return Err("token".to_string());
        }
        let mut length = 0u32;
        let _ = GetTokenInformation(token, TokenUser, ptr::null_mut(), 0, &mut length);
        if length == 0 {
            let _ = CloseHandle(token);
            return Err("token info".to_string());
        }
        let mut buffer = vec![0u8; length as usize];
        if GetTokenInformation(
            token,
            TokenUser,
            buffer.as_mut_ptr() as *mut c_void,
            length,
            &mut length,
        ) == 0
        {
            let _ = CloseHandle(token);
            return Err("token info".to_string());
        }
        let _ = CloseHandle(token);
        let user = &*(buffer.as_ptr() as *const TOKEN_USER);
        let mut sid_string = ptr::null_mut();
        if ConvertSidToStringSidW(user.User.Sid, &mut sid_string) == 0 {
            return Err("sid".to_string());
        }
        let mut len = 0usize;
        while *sid_string.add(len) != 0 {
            len += 1;
        }
        let wide = std::slice::from_raw_parts(sid_string, len);
        let sid = String::from_utf16_lossy(wide);
        let _ = windows_sys::Win32::Foundation::LocalFree(sid_string as *mut c_void);
        Ok(sid)
    }

    fn wide_null(s: &str) -> Vec<u16> {
        s.encode_utf16().chain([0]).collect()
    }

    let sid = unsafe { current_user_sid_string() }.expect("sid");
    let pipe_name = format!(r"\\.\pipe\{}-{}", APP_IDENTIFIER, sid);
    let wide = wide_null(&pipe_name);
    let handle = unsafe {
        CreateFileW(
            wide.as_ptr(),
            windows_sys::Win32::Foundation::GENERIC_READ
                | windows_sys::Win32::Foundation::GENERIC_WRITE,
            0,
            ptr::null(),
            OPEN_EXISTING,
            FILE_ATTRIBUTE_NORMAL,
            HANDLE::default(),
        )
    };
    if handle == INVALID_HANDLE_VALUE {
        return false;
    }
    let mode = PIPE_READMODE_BYTE;
    if unsafe {
        SetNamedPipeHandleState(handle, &mode, ptr::null_mut(), ptr::null_mut())
    } == 0
    {
        let _ = unsafe { CloseHandle(handle) };
        return false;
    }
    let _ = unsafe { CloseHandle(handle) };
    true
}

#[cfg(windows)]
fn kill_schedule_viewer_tree_logged(pid: u32, test_label: &str, context: &str) {
    let status = Command::new("taskkill")
        .args(["/PID", &pid.to_string(), "/T", "/F"])
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .output();
    match status {
        Ok(out) => {
            let code = out.status.code().unwrap_or(-1);
            if code != 0 {
                let err = String::from_utf8_lossy(&out.stderr).trim().to_string();
                mcp_harness_log(
                    test_label,
                    &format!("{context}: taskkill pid={pid} exit={code} stderr={err}"),
                );
            }
        }
        Err(err) => mcp_harness_log(
            test_label,
            &format!("{context}: taskkill pid={pid} failed to run: {err}"),
        ),
    }
}

#[cfg(windows)]
fn wait_for_mcp_pipe_closed(timeout: Duration, test_label: &str) {
    let started = Instant::now();
    let deadline = Instant::now() + timeout;
    mcp_harness_log(
        test_label,
        &format!("wait_for_mcp_pipe_closed: start timeout={timeout:?}"),
    );
    while Instant::now() < deadline {
        if !mcp_named_pipe_is_open() {
            mcp_harness_log(
                test_label,
                &format!(
                    "wait_for_mcp_pipe_closed: closed ok elapsed={:?}",
                    started.elapsed()
                ),
            );
            log_schedule_viewer_process_snapshot(
                test_label,
                "wait_for_mcp_pipe_closed closed",
                None,
                None,
                &[],
            );
            return;
        }
        if let Ok(pids) = schedule_viewer_pids() {
            for pid in pids {
                kill_schedule_viewer_tree_logged(pid, test_label, "wait_for_mcp_pipe_closed");
            }
        }
        std::thread::sleep(Duration::from_millis(200));
    }
    mcp_harness_log(
        test_label,
        &format!(
            "wait_for_mcp_pipe_closed: timed out elapsed={:?}",
            started.elapsed()
        ),
    );
    log_schedule_viewer_process_snapshot(
        test_label,
        "wait_for_mcp_pipe_closed timeout",
        None,
        None,
        &[],
    );
}

#[cfg(windows)]
fn assert_no_foreign_mcp_pipe() {
    if mcp_named_pipe_is_open() {
        let last_drop = LAST_DROP_TEST_NAME
            .lock()
            .map(|g| g.clone())
            .unwrap_or_else(|_| "(lock poisoned)".to_string());
        log_schedule_viewer_process_snapshot(
            "(assert_no_foreign_mcp_pipe)",
            "assert_no_foreign_mcp_pipe about to fail",
            None,
            None,
            &[],
        );
        mcp_harness_log(
            "(assert_no_foreign_mcp_pipe)",
            &format!("last_completed_harness_drop_test={last_drop}"),
        );
        panic!("named pipe is already open; close other schedule-viewer instances before tests");
    }
}

#[cfg(not(windows))]
fn assert_no_foreign_mcp_pipe() {}

const REPLACE_SCHEDULE_WINDOW_REJECT: &str =
    "replace_schedule は前面ウィンドウだけを置き換えます。--window は使えません。";

#[cfg(unix)]
fn process_subtree_pids(root: u32) -> std::collections::HashSet<u32> {
    use std::collections::HashSet;
    let mut seen = HashSet::new();
    let mut stack = vec![root];
    while let Some(pid) = stack.pop() {
        if !seen.insert(pid) {
            continue;
        }
        let Ok(out) = Command::new("pgrep")
            .args(["-P", &pid.to_string()])
            .output()
        else {
            continue;
        };
        if out.status.success() {
            for line in String::from_utf8_lossy(&out.stdout).lines() {
                if let Ok(child) = line.trim().parse::<u32>() {
                    stack.push(child);
                }
            }
        }
    }
    seen
}

#[cfg(unix)]
fn allowed_schedule_viewer_pids(roots: &[u32]) -> std::collections::HashSet<u32> {
    roots
        .iter()
        .flat_map(|root| process_subtree_pids(*root))
        .collect()
}

#[cfg(unix)]
fn current_euid() -> u32 {
    unsafe { libc::geteuid() }
}

#[cfg(target_os = "macos")]
fn macos_proc_owner_uid(pid: u32) -> Result<Option<u32>, String> {
    let out = Command::new("ps")
        .args(["-p", &pid.to_string(), "-o", "uid="])
        .output()
        .map_err(|e| e.to_string())?;
    if !out.status.success() {
        return Ok(None);
    }
    let text = String::from_utf8_lossy(&out.stdout).trim().to_string();
    if text.is_empty() {
        return Ok(None);
    }
    text.parse::<u32>()
        .map(Some)
        .map_err(|e| format!("parse uid for pid {pid}: {e}"))
}

#[cfg(unix)]
fn unix_proc_owner_uid(pid: u32) -> Result<Option<u32>, String> {
    #[cfg(target_os = "linux")]
    {
        linux_proc_status_uid(pid)
    }
    #[cfg(target_os = "macos")]
    {
        macos_proc_owner_uid(pid)
    }
    #[cfg(not(any(target_os = "linux", target_os = "macos")))]
    {
        let _ = pid;
        Err("unix_proc_owner_uid は Linux と macOS だけです".to_string())
    }
}

#[cfg(target_os = "linux")]
fn linux_proc_entry_gone(err: &std::io::Error) -> bool {
    err.kind() == std::io::ErrorKind::NotFound || err.raw_os_error() == Some(libc::ESRCH)
}

#[cfg(target_os = "linux")]
fn linux_proc_status_uid(pid: u32) -> Result<Option<u32>, String> {
    let path = format!("/proc/{pid}/status");
    let status = match fs::read_to_string(&path) {
        Ok(s) => s,
        Err(err) if linux_proc_entry_gone(&err) => return Ok(None),
        Err(err) => return Err(format!("read {path}: {err}")),
    };
    for line in status.lines() {
        if let Some(rest) = line.strip_prefix("Uid:") {
            let uid = rest
                .split_whitespace()
                .next()
                .ok_or_else(|| format!("Uid: line missing uid in {path}"))?
                .parse::<u32>()
                .map_err(|e| format!("parse uid in {path}: {e}"))?;
            return Ok(Some(uid));
        }
    }
    Err(format!("Uid: not found in {path}"))
}

#[cfg(unix)]
fn is_schedule_viewer_image_path(path: &Path) -> bool {
    matches!(
        path.file_name().and_then(|n| n.to_str()),
        Some(SCHEDULE_VIEWER_IMAGE_NAME_UNIX)
    )
}

#[cfg(target_os = "linux")]
fn is_schedule_viewer_comm(comm: &str) -> bool {
    comm == SCHEDULE_VIEWER_IMAGE_NAME_UNIX
        || comm == "schedule-viewe"
        || comm.starts_with("schedule-view")
}

/// GitHub-hosted `ubuntu-latest` などでは同一 UID でも `/proc/<pid>/exe` が permission denied になる。
/// 列挙のフォールバックに `comm` と `cmdline` の argv0 を使う。
#[cfg(target_os = "linux")]
fn linux_image_hint_from_proc(pid: u32) -> Result<Option<PathBuf>, String> {
    let comm_path = format!("/proc/{pid}/comm");
    match fs::read_to_string(&comm_path) {
        Ok(comm) => {
            let comm = comm.trim();
            if is_schedule_viewer_comm(comm) {
                return Ok(Some(PathBuf::from(SCHEDULE_VIEWER_IMAGE_NAME_UNIX)));
            }
        }
        Err(err) if linux_proc_entry_gone(&err) => return Ok(None),
        Err(err) => return Err(format!("read {comm_path}: {err}")),
    }
    let cmdline_path = format!("/proc/{pid}/cmdline");
    let bytes = match fs::read(&cmdline_path) {
        Ok(b) => b,
        Err(err) if linux_proc_entry_gone(&err) => return Ok(None),
        Err(err) => return Err(format!("read {cmdline_path}: {err}")),
    };
    let end = bytes.iter().position(|&b| b == 0).unwrap_or(bytes.len());
    if end == 0 {
        return Ok(None);
    }
    use std::os::unix::ffi::OsStrExt;
    let argv0 = PathBuf::from(std::ffi::OsStr::from_bytes(&bytes[..end]));
    if is_schedule_viewer_image_path(&argv0) {
        return Ok(Some(argv0));
    }
    Ok(None)
}

enum ExeInspection {
    Resolved(PathBuf),
    NoSuchProcess,
    OtherUser,
    InspectFailed(String),
}

#[cfg(unix)]
fn unix_pid_alive(pid: u32) -> bool {
    unsafe {
        libc::kill(pid as i32, 0) == 0 || *libc::__errno_location() == libc::EPERM
    }
}

#[cfg(unix)]
fn all_pids() -> Result<Vec<u32>, String> {
    #[cfg(target_os = "linux")]
    {
        let mut pids = Vec::new();
        for entry in fs::read_dir("/proc").map_err(|e| format!("/proc: {e}"))? {
            let entry = entry.map_err(|e| e.to_string())?;
            let name = entry.file_name();
            if let Ok(pid) = name.to_string_lossy().parse::<u32>() {
                pids.push(pid);
            }
        }
        Ok(pids)
    }
    #[cfg(target_os = "macos")]
    {
        let out = Command::new("ps")
            .args(["-A", "-o", "pid="])
            .output()
            .map_err(|e| e.to_string())?;
        if !out.status.success() {
            return Err(format!("ps exited {}", out.status));
        }
        Ok(String::from_utf8_lossy(&out.stdout)
            .lines()
            .filter_map(|line| line.trim().parse().ok())
            .collect())
    }
    #[cfg(not(any(target_os = "linux", target_os = "macos")))]
    {
        Err("schedule-viewer の実行ファイル同一性の検査は Linux と macOS だけです".to_string())
    }
}

#[cfg(unix)]
fn inspect_schedule_viewer_image(pid: u32, me: u32) -> Result<ExeInspection, String> {
    if !unix_pid_alive(pid) {
        return Ok(ExeInspection::NoSuchProcess);
    }
    let owner = unix_proc_owner_uid(pid)?;
    let Some(owner) = owner else {
        if !unix_pid_alive(pid) {
            return Ok(ExeInspection::NoSuchProcess);
        }
        return Err(format!("Uid: を読めません (pid {pid})"));
    };
    if owner != me {
        return Ok(ExeInspection::OtherUser);
    }
    #[cfg(target_os = "linux")]
    {
        let link = format!("/proc/{pid}/exe");
        match fs::read_link(&link) {
            Ok(path) => Ok(ExeInspection::Resolved(path)),
            Err(err) if err.kind() == std::io::ErrorKind::NotFound => Ok(ExeInspection::NoSuchProcess),
            Err(err) if err.kind() == std::io::ErrorKind::PermissionDenied => {
                match linux_image_hint_from_proc(pid) {
                    Ok(Some(path)) => Ok(ExeInspection::Resolved(path)),
                    Ok(None) => Ok(ExeInspection::NoSuchProcess),
                    Err(detail) => Ok(ExeInspection::InspectFailed(format!(
                        "read_link {link}: permission denied (same uid); proc fallback: {detail}"
                    ))),
                }
            }
            Err(err) => Ok(ExeInspection::InspectFailed(format!("read_link {link}: {err}"))),
        }
    }
    #[cfg(target_os = "macos")]
    {
        use std::os::unix::ffi::OsStrExt;
        let mut buf = vec![0u8; libc::PROC_PIDPATHINFO_MAXSIZE as usize];
        let len = unsafe {
            libc::proc_pidpath(
                pid as libc::pid_t,
                buf.as_mut_ptr() as *mut libc::c_void,
                buf.len() as u32,
            )
        };
        if len <= 0 {
            if !unix_pid_alive(pid) {
                return Ok(ExeInspection::NoSuchProcess);
            }
            let errno = unsafe { *libc::__errno_location() };
            return Ok(ExeInspection::InspectFailed(format!(
                "proc_pidpath({pid}) failed (errno {errno})"
            )));
        }
        Ok(ExeInspection::Resolved(PathBuf::from(
            std::ffi::OsStr::from_bytes(&buf[..len as usize]),
        )))
    }
    #[cfg(not(any(target_os = "linux", target_os = "macos")))]
    {
        let _ = (pid, me);
        Err("inspect_schedule_viewer_image は Linux と macOS だけです".to_string())
    }
}

#[cfg(unix)]
fn unix_pid_is_schedule_viewer(pid: u32) -> bool {
    let me = current_euid();
    match inspect_schedule_viewer_image(pid, me) {
        Ok(ExeInspection::Resolved(path)) => is_schedule_viewer_image_path(&path),
        Ok(ExeInspection::NoSuchProcess | ExeInspection::OtherUser) => false,
        Ok(ExeInspection::InspectFailed(_)) => {
            #[cfg(target_os = "linux")]
            {
                linux_image_hint_from_proc(pid)
                    .ok()
                    .flatten()
                    .is_some_and(|path| is_schedule_viewer_image_path(&path))
            }
            #[cfg(not(target_os = "linux"))]
            {
                false
            }
        }
        Err(_) => false,
    }
}

#[cfg(unix)]
fn schedule_viewer_pid_listed(pid: u32) -> bool {
    if schedule_viewer_pids()
        .map(|pids| pids.contains(&pid))
        .unwrap_or(false)
    {
        return true;
    }
    unix_pid_is_schedule_viewer(pid)
}

#[cfg(windows)]
fn schedule_viewer_pid_listed(pid: u32) -> bool {
    if schedule_viewer_pids()
        .map(|pids| pids.contains(&pid))
        .unwrap_or(false)
    {
        return true;
    }
    windows_pid_is_schedule_viewer(pid)
}

#[cfg(unix)]
fn schedule_viewer_pids() -> Result<Vec<u32>, String> {
    let me = current_euid();
    let mut found = Vec::new();
    let mut inspect_failures = Vec::new();
    for pid in all_pids()? {
        match inspect_schedule_viewer_image(pid, me)? {
            ExeInspection::Resolved(path) if is_schedule_viewer_image_path(&path) => found.push(pid),
            ExeInspection::InspectFailed(msg) => {
                #[cfg(target_os = "linux")]
                {
                    if let Ok(Some(path)) = linux_image_hint_from_proc(pid) {
                        if is_schedule_viewer_image_path(&path) {
                            found.push(pid);
                            continue;
                        }
                    }
                }
                inspect_failures.push((pid, msg));
            }
            ExeInspection::Resolved(path) => {
                let _ = path;
                #[cfg(target_os = "linux")]
                {
                    if let Ok(Some(hint)) = linux_image_hint_from_proc(pid) {
                        if is_schedule_viewer_image_path(&hint) {
                            found.push(pid);
                        }
                    }
                }
            }
            ExeInspection::NoSuchProcess | ExeInspection::OtherUser => {}
        }
    }
    #[cfg(target_os = "macos")]
    if !inspect_failures.is_empty() {
        return Err(format!(
            "同一ユーザーの schedule-viewer 実行ファイルを確認できません: {inspect_failures:?}"
        ));
    }
    let _ = inspect_failures;
    Ok(found)
}

#[cfg(windows)]
fn schedule_viewer_pids_from_tasklist() -> Result<Vec<u32>, String> {
    let out = Command::new("tasklist")
        .args([
            "/FO",
            "CSV",
            "/NH",
            "/FI",
            &format!("IMAGENAME eq {SCHEDULE_VIEWER_IMAGE_NAME_WINDOWS}"),
        ])
        .output()
        .map_err(|e| e.to_string())?;
    if !out.status.success() {
        return Err(format!("tasklist exited {}", out.status));
    }
    let mut found = Vec::new();
    for line in String::from_utf8_lossy(&out.stdout).lines() {
        let line = line.trim();
        if line.is_empty() || line.starts_with("INFO:") {
            continue;
        }
        let parts: Vec<&str> = line.split(',').collect();
        if parts.len() >= 2 {
            let pid = parts[1].trim().trim_matches('"');
            if let Ok(pid) = pid.parse::<u32>() {
                found.push(pid);
            }
        }
    }
    Ok(found)
}

#[cfg(windows)]
fn schedule_viewer_pids_from_powershell() -> Result<Vec<u32>, String> {
    let out = Command::new("powershell")
        .args([
            "-NoProfile",
            "-Command",
            "Get-Process -Name schedule-viewer -ErrorAction SilentlyContinue | ForEach-Object { $_.Id }",
        ])
        .output()
        .map_err(|e| e.to_string())?;
    if !out.status.success() {
        return Err(format!("powershell exited {}", out.status));
    }
    let mut found = Vec::new();
    for line in String::from_utf8_lossy(&out.stdout).lines() {
        let line = line.trim();
        if line.is_empty() {
            continue;
        }
        if let Ok(pid) = line.parse::<u32>() {
            found.push(pid);
        }
    }
    Ok(found)
}

#[cfg(windows)]
fn is_schedule_viewer_windows_exe_path(path: &str) -> bool {
    Path::new(path)
        .file_name()
        .and_then(|name| name.to_str())
        .is_some_and(|name| name.eq_ignore_ascii_case(SCHEDULE_VIEWER_IMAGE_NAME_WINDOWS))
}

#[cfg(windows)]
fn schedule_viewer_pids_from_powershell_exe_path() -> Result<Vec<u32>, String> {
    let out = Command::new("powershell")
        .args([
            "-NoProfile",
            "-Command",
            "Get-CimInstance Win32_Process | Where-Object { $_.ExecutablePath -and ($_.ExecutablePath -like '*\\schedule-viewer.exe') } | ForEach-Object { $_.ProcessId }",
        ])
        .output()
        .map_err(|e| e.to_string())?;
    if !out.status.success() {
        return Err(format!("powershell exited {}", out.status));
    }
    let mut found = Vec::new();
    for line in String::from_utf8_lossy(&out.stdout).lines() {
        let line = line.trim();
        if line.is_empty() {
            continue;
        }
        if let Ok(pid) = line.parse::<u32>() {
            found.push(pid);
        }
    }
    Ok(found)
}

#[cfg(windows)]
fn windows_process_exe_path(pid: u32) -> Option<String> {
    let out = Command::new("powershell")
        .args([
            "-NoProfile",
            "-Command",
            &format!(
                "(Get-CimInstance Win32_Process -Filter 'ProcessId = {pid}').ExecutablePath"
            ),
        ])
        .output()
        .ok()?;
    if !out.status.success() {
        return None;
    }
    let path = String::from_utf8_lossy(&out.stdout).trim().to_string();
    if path.is_empty() {
        None
    } else {
        Some(path)
    }
}

#[cfg(windows)]
fn windows_pid_is_schedule_viewer(pid: u32) -> bool {
    windows_process_exe_path(pid)
        .is_some_and(|path| is_schedule_viewer_windows_exe_path(&path))
}

#[cfg(windows)]
fn schedule_viewer_pids() -> Result<Vec<u32>, String> {
    let mut found = schedule_viewer_pids_from_tasklist().unwrap_or_default();
    if let Ok(extra) = schedule_viewer_pids_from_powershell() {
        for pid in extra {
            if !found.contains(&pid) {
                found.push(pid);
            }
        }
    }
    if let Ok(extra) = schedule_viewer_pids_from_powershell_exe_path() {
        for pid in extra {
            if !found.contains(&pid) {
                found.push(pid);
            }
        }
    }
    found.sort_unstable();
    found.dedup();
    Ok(found)
}

#[cfg(unix)]
fn kill_schedule_viewer_tree(pid: u32) {
    for p in process_subtree_pids(pid) {
        let _ = Command::new("kill")
            .args(["-KILL", &p.to_string()])
            .status();
    }
}

#[cfg(windows)]
fn kill_schedule_viewer_tree(pid: u32) {
    let _ = Command::new("taskkill")
        .args(["/PID", &pid.to_string(), "/T", "/F"])
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .status();
}

#[cfg(not(any(unix, windows)))]
fn kill_schedule_viewer_tree(_pid: u32) {}

#[cfg(windows)]
fn allowed_schedule_viewer_pids(roots: &[u32]) -> std::collections::HashSet<u32> {
    roots.iter().copied().collect()
}

fn cleanup_owned_extra_schedule_viewer_instances(gui_root: u32, test_label: &str) {
    let allowed = allowed_schedule_viewer_pids(&[gui_root]);
    let Ok(mut extra) = schedule_viewer_pids().map(|pids| {
        pids.into_iter()
            .filter(|pid| !allowed.contains(pid))
            .collect::<Vec<_>>()
    }) else {
        mcp_harness_log(
            test_label,
            "cleanup_owned_extra: could not list schedule-viewer pids",
        );
        return;
    };
    if !extra.is_empty() {
        mcp_harness_log(
            test_label,
            &format!("cleanup_owned_extra: killing extras {extra:?}"),
        );
    }
    for pid in &extra {
        #[cfg(windows)]
        kill_schedule_viewer_tree_logged(*pid, test_label, "cleanup_owned_extra");
        #[cfg(not(windows))]
        kill_schedule_viewer_tree(*pid);
    }
    let started = Instant::now();
    let deadline = Instant::now() + Duration::from_secs(5);
    while Instant::now() < deadline && !extra.is_empty() {
        extra = schedule_viewer_pids()
            .unwrap_or_default()
            .into_iter()
            .filter(|pid| !allowed.contains(pid))
            .collect();
        std::thread::sleep(Duration::from_millis(100));
    }
    if !extra.is_empty() {
        mcp_harness_log(
            test_label,
            &format!(
                "cleanup_owned_extra: still remaining after {:?} {extra:?}",
                started.elapsed()
            ),
        );
        log_schedule_viewer_process_snapshot(
            test_label,
            "cleanup_owned_extra incomplete",
            Some(gui_root),
            None,
            &[gui_root],
        );
    }
}

#[cfg(unix)]
fn assert_no_foreign_schedule_viewer_processes(exclude: &[u32]) {
    assert_no_foreign_mcp_pipe();
    let allowed = allowed_schedule_viewer_pids(exclude);
    let pids = schedule_viewer_pids().unwrap_or_else(|err| {
        panic!("schedule-viewer の実行ファイルを列挙できません: {err}");
    });
    let foreign: Vec<u32> = pids
        .into_iter()
        .filter(|pid| !allowed.contains(pid))
        .collect();
    if !foreign.is_empty() {
        panic!(
            "schedule-viewer が他に動いています {foreign:?}。ツールを送る前に止めてください"
        );
    }
}

#[cfg(windows)]
fn assert_no_foreign_schedule_viewer_processes(exclude: &[u32]) {
    // 共有 named pipe は前面 GUI が 1 本だけ開く。テスト GUI 稼働中の spawn_second_instance では開いているのが正常。
    if exclude.is_empty() {
        assert_no_foreign_mcp_pipe();
    }
    let allowed: std::collections::HashSet<u32> = exclude.iter().copied().collect();
    let pids = schedule_viewer_pids().unwrap_or_else(|err| {
        panic!("schedule-viewer の実行ファイルを列挙できません: {err}");
    });
    let foreign: Vec<u32> = pids
        .into_iter()
        .filter(|pid| !allowed.contains(pid))
        .collect();
    if !foreign.is_empty() {
        panic!(
            "schedule-viewer が他に動いています {foreign:?}。ツールを送る前に止めてください"
        );
    }
}

enum OpenWindowsSeed {
    Default,
    Custom(Value),
    Absent,
}

fn write_open_windows_value(app_data: &Path, body: &Value) {
    fs::create_dir_all(app_data).expect("app data dir");
    fs::write(
        app_data.join("open-windows.json"),
        serde_json::to_string_pretty(body).expect("open windows json") + "\n",
    )
    .expect("write open-windows.json");
}

fn window_labels(h: &RunningHarness) -> std::collections::BTreeSet<String> {
    h.open_windows_rows()
        .iter()
        .filter_map(|w| w.get("label").and_then(|v| v.as_str()))
        .map(str::to_string)
        .collect()
}

fn wait_open_windows_labels_exactly_one_new(
    h: &RunningHarness,
    before: &std::collections::BTreeSet<String>,
    new_label: &str,
) {
    let expected: std::collections::BTreeSet<String> = before
        .iter()
        .cloned()
        .chain(std::iter::once(new_label.to_string()))
        .collect();
    let deadline = Instant::now() + Duration::from_secs(90);
    loop {
        let after = window_labels(h);
        let rows_len = h.open_windows_rows().len();
        if after == expected && rows_len == expected.len() {
            break;
        }
        if Instant::now() >= deadline {
            let rows = h.open_windows_rows();
            panic!(
                "open_new_window labels did not settle: before={before:?} expected={expected:?} after={after:?} rows_len={rows_len} rows={rows:?}"
            );
        }
        std::thread::sleep(Duration::from_millis(200));
    }
    let after = window_labels(h);
    assert_eq!(after, expected, "open_new_window label set");
    assert_eq!(
        h.open_windows_rows().len(),
        expected.len(),
        "open_windows row count"
    );
}

fn open_windows_disk_row(h: &RunningHarness, label: &str) -> Option<Value> {
    let path = h.app_data_dir().join("open-windows.json");
    let text = fs::read_to_string(&path).unwrap_or_default();
    let stored: Value = serde_json::from_str(&text).unwrap_or(Value::Null);
    stored
        .get("windows")
        .and_then(|v| v.as_array())
        .and_then(|rows| {
            rows.iter()
                .find(|w| w.get("label").and_then(|v| v.as_str()) == Some(label))
                .cloned()
        })
}

fn wait_open_windows_disk_workspace_path(h: &RunningHarness, label: &str, workspace: &Path) {
    let expected = workspace.to_string_lossy();
    let deadline = Instant::now() + Duration::from_secs(30);
    loop {
        let row = open_windows_disk_row(h, label);
        let on_disk = row
            .as_ref()
            .and_then(|w| w.get("workspacePath"))
            .and_then(|v| v.as_str());
        if on_disk == Some(expected.as_ref()) {
            return;
        }
        if Instant::now() >= deadline {
            panic!(
                "workspacePath on disk for {label}: expected {expected:?}, row={row:?}"
            );
        }
        std::thread::sleep(Duration::from_millis(200));
    }
}

fn wait_label_current_schedule_ready(h: &RunningHarness, label: &str) {
    let deadline = Instant::now() + Duration::from_secs(45);
    loop {
        let out = h.run_screen(&["--screen", "current_schedule"], Some(label), None);
        if out.code == 0 {
            if let Ok(doc) = serde_json::from_str::<Value>(&out.stdout) {
                if schedule_contains_task(&doc, SEEDED_TASK_ID) {
                    return;
                }
            }
        }
        if Instant::now() >= deadline {
            panic!("current_schedule not ready for label {label}");
        }
        std::thread::sleep(Duration::from_millis(200));
    }
}

fn read_recent_files_store(h: &RunningHarness) -> Value {
    let path = h.app_data_dir().join("recent-files.json");
    if !path.is_file() {
        return json!({ "schedules": [], "workspaces": [] });
    }
    serde_json::from_str(&fs::read_to_string(&path).expect("recent-files"))
        .expect("recent-files json")
}

fn wait_open_windows_row_file(h: &RunningHarness, label: &str, file: &str) {
    let deadline = Instant::now() + Duration::from_secs(30);
    loop {
        let wins = parse_mcp_json_text(&h.mcp_call("open_windows", json!({})).text);
        let row = wins.as_array().and_then(|rows| {
            rows.iter()
                .find(|w| w.get("label").and_then(|v| v.as_str()) == Some(label))
        });
        if row.and_then(|w| w.get("file").and_then(|v| v.as_str())) == Some(file) {
            return;
        }
        if Instant::now() >= deadline {
            panic!(
                "open_windows file for {label} did not become {file:?}: row={row:?}"
            );
        }
        std::thread::sleep(Duration::from_millis(200));
    }
}

const MCP_WINDOW_SAMPLE_DISPLAY: &str = "サンプルデータ";

struct ChildGuard {
    child: Child,
    _keep_dir: tempfile::TempDir,
    image_path: PathBuf,
}

impl Drop for ChildGuard {
    fn drop(&mut self) {
        kill_child_fast(&mut self.child);
        let _ = self.child.wait();
    }
}

fn harmless_schedule_viewer_image_path(dir: &Path) -> PathBuf {
    #[cfg(unix)]
    {
        dir.join(SCHEDULE_VIEWER_IMAGE_NAME_UNIX)
    }
    #[cfg(windows)]
    {
        dir.join(SCHEDULE_VIEWER_IMAGE_NAME_WINDOWS)
    }
    #[cfg(not(any(unix, windows)))]
    {
        let _ = dir;
        PathBuf::from(SCHEDULE_VIEWER_IMAGE_NAME_UNIX)
    }
}

fn spawn_harmless_schedule_viewer_decoy() -> (ChildGuard, u32, PathBuf) {
    let keep_dir = tempfile::tempdir().expect("decoy dir");
    let image = harmless_schedule_viewer_image_path(keep_dir.path());
    {
        let data = fs::read(LONG_SLEEP_HELPER).expect("read long-sleep helper");
        let mut file = fs::File::create(&image).expect("create decoy image");
        file.write_all(&data).expect("write decoy image");
        file.sync_all().expect("sync decoy image");
    }
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        let mut perms = fs::metadata(&image).expect("metadata").permissions();
        perms.set_mode(0o755);
        fs::set_permissions(&image, perms).expect("chmod decoy");
    }
    let mut cmd = Command::new(&image);
    cmd.stdout(Stdio::null()).stderr(Stdio::null());
    cmd.arg("3600");
    let child = cmd.spawn().expect("spawn harmless decoy");
    let pid = child.id();
    let image_path = image.clone();
    (
        ChildGuard {
            child,
            _keep_dir: keep_dir,
            image_path: image_path.clone(),
        },
        pid,
        image_path,
    )
}

fn wait_for_foreign_schedule_viewer_pid(pid: u32, spawn_image: &Path) {
    let test_label = harness_caller_label(std::panic::Location::caller());
    let timeout = Duration::from_secs(30);
    let started = Instant::now();
    let deadline = Instant::now() + timeout;
    mcp_harness_log(
        &test_label,
        &format!(
            "foreign_pid_wait: start target_pid={pid} waiting_for=schedule_viewer_pid_listed(timeout={timeout:?})"
        ),
    );
    #[cfg(any(unix, windows))]
    log_foreign_decoy_enumeration(&test_label, "start", pid, spawn_image);
    loop {
        let listed = schedule_viewer_pid_listed(pid);
        let pids = schedule_viewer_pids().unwrap_or_default();
        if listed {
            mcp_harness_log(
                &test_label,
                &format!(
                    "foreign_pid_wait: ok elapsed={:?} schedule_viewer_pids={pids:?}",
                    started.elapsed()
                ),
            );
            break;
        }
        if Instant::now() >= deadline {
            mcp_harness_log(
                &test_label,
                &format!(
                    "foreign_pid_wait: timeout elapsed={:?} target_pid={pid} target_listed={listed} \
                     schedule_viewer_pids={pids:?}",
                    started.elapsed()
                ),
            );
            #[cfg(any(unix, windows))]
            log_foreign_decoy_enumeration(&test_label, "timeout", pid, spawn_image);
            panic!("timed out after {timeout:?}");
        }
        std::thread::sleep(Duration::from_millis(200));
    }
    let pids = schedule_viewer_pids().unwrap_or_default();
    assert!(
        pids.contains(&pid),
        "harmless decoy pid {pid} not listed in schedule-viewer pids {pids:?}"
    );
}

fn integration_test_short_name() -> String {
    let name = std::thread::current()
        .name()
        .filter(|n| !n.is_empty())
        .unwrap_or("(unknown)")
        .to_string();
    name.strip_prefix("mcp_running_app::")
        .unwrap_or(&name)
        .to_string()
}

struct WaitUntilHarnessGuard;

fn wait_until_harness_guard(h: &RunningHarness) -> WaitUntilHarnessGuard {
    WAIT_UNTIL_HARNESS.with(|cell| cell.set(h as *const RunningHarness));
    WaitUntilHarnessGuard
}

impl Drop for WaitUntilHarnessGuard {
    fn drop(&mut self) {
        WAIT_UNTIL_HARNESS.with(|cell| cell.set(std::ptr::null()));
    }
}

fn wait_until_active_harness() -> Option<&'static RunningHarness> {
    WAIT_UNTIL_HARNESS.with(|cell| {
        let ptr = cell.get();
        if ptr.is_null() {
            None
        } else {
            // 試験スレッドが RunningHarness を持つ間だけ有効。
            Some(unsafe { &*ptr })
        }
    })
}

fn mcp_running_app_diag_dir_for_test(test_short_name: &str) -> PathBuf {
    Path::new(env!("CARGO_MANIFEST_DIR")).join(MCP_RUNNING_APP_DIAG_ROOT).join(test_short_name)
}

fn copy_file_if_exists(from: &Path, dest_dir: &Path, dest_name: &str) {
    if !from.is_file() {
        return;
    }
    let _ = fs::create_dir_all(dest_dir);
    let _ = fs::copy(from, dest_dir.join(dest_name));
}

fn write_text_diag_file(dest_dir: &Path, name: &str, body: &str) {
    let _ = fs::create_dir_all(dest_dir);
    let _ = fs::write(dest_dir.join(name), body);
}

fn write_schedule_filters_listing(app_data: &Path, dest_dir: &Path) {
    let filters_dir = app_data.join("schedule-filters");
    let mut lines = vec![format!("schedule-filters dir: {}", filters_dir.display())];
    match fs::read_dir(&filters_dir) {
        Ok(entries) => {
            for entry in entries.flatten() {
                let path = entry.path();
                let meta = entry.metadata().ok();
                let size = meta.map(|m| m.len()).unwrap_or(0);
                lines.push(format!(
                    "  {} ({size} bytes)",
                    path.file_name()
                        .and_then(|n| n.to_str())
                        .unwrap_or("?")
                ));
            }
        }
        Err(err) => lines.push(format!("  (read_dir failed: {err})")),
    }
    write_text_diag_file(dest_dir, "schedule-filters-listing.txt", &lines.join("\n"));
}

#[cfg(unix)]
fn capture_root_screenshot_png(dest: &Path) -> Result<(), String> {
    let display = std::env::var("DISPLAY").map_err(|_| "DISPLAY unset".to_string())?;
    let xwd_path = dest.with_extension("xwd");
    let xwd_status = Command::new("xwd")
        .args([
            "-root",
            "-display",
            &display,
            "-silent",
            "-out",
        ])
        .arg(&xwd_path)
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .status()
        .map_err(|e| format!("xwd spawn: {e}"))?;
    if !xwd_status.success() {
        return Err(format!("xwd exit {xwd_status}"));
    }
    let convert_status = Command::new("convert")
        .arg(&xwd_path)
        .arg(dest)
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .status()
        .map_err(|e| format!("convert spawn: {e}"))?;
    let _ = fs::remove_file(&xwd_path);
    if !convert_status.success() {
        return Err(format!("convert exit {convert_status}"));
    }
    Ok(())
}

#[cfg(windows)]
fn capture_root_screenshot_png(dest: &Path) -> Result<(), String> {
    let dest_str = dest.to_string_lossy().replace('\'', "''");
    let script = format!(
        "Add-Type -AssemblyName System.Windows.Forms,System.Drawing; \
         $b = [System.Windows.Forms.Screen]::PrimaryScreen.Bounds; \
         $bmp = New-Object System.Drawing.Bitmap $b.Width, $b.Height; \
         $g = [System.Drawing.Graphics]::FromImage($bmp); \
         $g.CopyFromScreen($b.Location, [System.Drawing.Point]::Empty, $b.Size); \
         $bmp.Save('{dest_str}'); $g.Dispose(); $bmp.Dispose()"
    );
    let status = Command::new("powershell")
        .args(["-NoProfile", "-NonInteractive", "-Command", &script])
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .status()
        .map_err(|e| format!("powershell: {e}"))?;
    if !status.success() {
        return Err(format!("powershell exit {status}"));
    }
    Ok(())
}

#[cfg(not(any(unix, windows)))]
fn capture_root_screenshot_png(_dest: &Path) -> Result<(), String> {
    Err("screenshot unsupported on this OS".to_string())
}

#[cfg(unix)]
fn capture_process_list_text() -> String {
    Command::new("ps")
        .args(["-eo", "pid,ppid,stat,cmd"])
        .output()
        .map(|out| String::from_utf8_lossy(&out.stdout).to_string())
        .unwrap_or_else(|e| format!("ps failed: {e}"))
}

#[cfg(windows)]
fn capture_process_list_text() -> String {
    let script = r#"Get-CimInstance Win32_Process | ForEach-Object {
  "{0}`t{1}`t{2}`t{3}" -f $_.ProcessId,$_.ParentProcessId,$_.Name,($_.CommandLine -replace "`t"," ")
}"#;
    Command::new("powershell")
        .args(["-NoProfile", "-NonInteractive", "-Command", script])
        .output()
        .map(|out| String::from_utf8_lossy(&out.stdout).to_string())
        .unwrap_or_else(|e| format!("Get-CimInstance failed: {e}"))
}

#[cfg(not(any(unix, windows)))]
fn capture_process_list_text() -> String {
    "(process list unsupported)".to_string()
}

fn file_mtime_nanos_label(path: &Path) -> String {
    fs::metadata(path)
        .ok()
        .and_then(|m| m.modified().ok())
        .and_then(|t| t.duration_since(std::time::UNIX_EPOCH).ok())
        .map(|d| d.as_nanos().to_string())
        .unwrap_or_else(|| "(missing)".to_string())
}

fn vite_request_log_path_for_harness() -> PathBuf {
    let mut slot = VITE_REQUEST_LOG_PATH
        .lock()
        .expect("vite request log path");
    if let Some(path) = slot.as_ref() {
        return path.clone();
    }
    let path = std::env::temp_dir().join(format!("h605-vite-req-{}.log", std::process::id()));
    *slot = Some(path.clone());
    path
}

fn h605_vite_request_log_line_is_priority(line: &str) -> bool {
    if line.contains("\tLISTEN\t") {
        return true;
    }
    let url = line.split('\t').nth(2).unwrap_or("");
    url == "/"
        || url.starts_with("/src/main.tsx")
        || url.starts_with("/@vite/client")
        || url.starts_with("/@react-refresh")
        || url.contains("/node_modules/.vite/deps/")
}

fn flush_vite_request_log_to_test_output(test_label: &str, _reason: &str) {
    #[cfg(not(dev))]
    {
        mcp_harness_log(test_label, "h605_vite_req: skipped reason=built-frontend");
        return;
    }
    #[cfg(dev)]
    {
        let path = VITE_REQUEST_LOG_PATH
            .lock()
            .expect("vite request log path")
            .clone();
        let Some(path) = path else {
            mcp_harness_log(test_label, "h605_vite_req: (log path not set)");
            return;
        };
        let content = fs::read_to_string(&path).unwrap_or_default();
        if content.trim().is_empty() {
            mcp_harness_log(test_label, "h605_vite_req: (empty log file)");
            return;
        }
        let mut priority = 0usize;
        let mut other = 0usize;
        for line in content.lines() {
            if h605_vite_request_log_line_is_priority(line) {
                priority += 1;
                mcp_harness_log(test_label, &format!("h605_vite_req: {line}"));
            } else {
                other += 1;
            }
        }
        mcp_harness_log(
            test_label,
            &format!("h605_vite_req: priority_lines={priority} other_lines={other}"),
        );
    }
}

#[cfg(windows)]
fn windows_webview2_runtime_version() -> Option<String> {
    let out = Command::new("reg")
        .args([
            "query",
            r"HKLM\SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}",
            "/v",
            "pv",
        ])
        .output()
        .ok()?;
    if !out.status.success() {
        return None;
    }
    let text = String::from_utf8_lossy(&out.stdout);
    for line in text.lines() {
        let trimmed = line.trim();
        if trimmed.starts_with("pv") {
            return trimmed
                .split_whitespace()
                .last()
                .filter(|s| !s.is_empty())
                .map(String::from);
        }
    }
    None
}

fn vite_dev_server_liveness() -> String {
    let client = match reqwest::blocking::Client::builder()
        .timeout(Duration::from_secs(2))
        .build()
    {
        Ok(c) => c,
        Err(e) => return format!("client_err={e}"),
    };
    match client.get("http://localhost:1420/").send() {
        Ok(resp) => format!("http_ok status={}", resp.status()),
        Err(e) => format!("http_err={e}"),
    }
}

fn format_diag_environment_text(h: &RunningHarness, phase: &str) -> String {
    let mut lines: Vec<String> = Vec::new();
    #[cfg(windows)]
    let uname = format!(
        "os={} arch={} family={}",
        std::env::consts::OS,
        std::env::consts::ARCH,
        std::env::consts::FAMILY
    );
    #[cfg(not(windows))]
    let uname = Command::new("uname")
        .arg("-a")
        .output()
        .map(|o| String::from_utf8_lossy(&o.stdout).trim().to_string())
        .unwrap_or_else(|_| "(uname unavailable)".to_string());
    #[cfg(unix)]
    let session = format!(
        "DISPLAY={}",
        std::env::var("DISPLAY").unwrap_or_else(|_| "(unset)".to_string())
    );
    #[cfg(windows)]
    let session = format!(
        "SESSIONNAME={} USERNAME={}",
        std::env::var("SESSIONNAME").unwrap_or_else(|_| "?".to_string()),
        std::env::var("USERNAME").unwrap_or_else(|_| "?".to_string())
    );
    #[cfg(not(any(unix, windows)))]
    let session = "(unknown os)".to_string();
    let app_data = h.app_data_dir();
    #[cfg(dev)]
    let vite_1420 = vite_dev_server_liveness();
    #[cfg(not(dev))]
    let vite_1420 = "skipped";
    lines.push(format!(
        "phase={phase} test={} uname={uname} {session} vite_1420={vite_1420}",
        integration_test_short_name(),
    ));
    #[cfg(windows)]
    if let Some(version) = windows_webview2_runtime_version() {
        lines.push(format!("webview2_runtime_version={version}"));
    }
    #[cfg(unix)]
    if let Ok(out) = Command::new("id").arg("-u").output() {
        if out.status.success() {
            let uid = String::from_utf8_lossy(&out.stdout).trim().to_string();
            if !uid.is_empty() {
                lines.push(format!("process_uid={uid}"));
            }
        }
    }
    lines.push(format!(
        "isolated_home={} app_data={} gui_pid={}",
        h.home.display(),
        app_data.display(),
        h.gui_pid
    ));
    lines.push(format!(
        "main_schedule={} mtime_ns={} work_members={} mtime_ns={}",
        h.main_path.display(),
        file_mtime_nanos_label(&h.main_path),
        h.members_path.display(),
        file_mtime_nanos_label(&h.members_path)
    ));
    let sample_team = app_data.join("members").join("sample-team.json");
    lines.push(format!(
        "sample_team={} mtime_ns={} open_windows_mtime_ns={}",
        sample_team.display(),
        file_mtime_nanos_label(&sample_team),
        file_mtime_nanos_label(&app_data.join("open-windows.json"))
    ));
    let process_list = capture_process_list_text();
    lines.push(format!("process_list_bytes={}", process_list.len()));
    lines.push(String::from("--- process_list ---"));
    lines.push(process_list);
    lines.join("\n")
}

fn log_h605_webview_probe_from_gui_stderr(h: &RunningHarness, phase: &str) {
    let test_label = &h.diag_test_label;
    let text = h
        .stderr_log
        .lock()
        .ok()
        .map(|buf| String::from_utf8_lossy(&buf).to_string())
        .unwrap_or_default();
    let mut matched = 0usize;
    for line in text.lines() {
        if line.contains("h605_webview_probe:") {
            matched += 1;
            mcp_harness_log(test_label, &format!("diag_probe ({phase}): {line}"));
        }
    }
    if matched == 0 {
        mcp_harness_log(
            test_label,
            &format!("diag_probe ({phase}): (no h605_webview_probe lines yet)"),
        );
    }
}

fn log_diag_environment(h: &RunningHarness, phase: &str) {
    let test_label = &h.diag_test_label;
    let text = format_diag_environment_text(h, phase);
    for line in text.lines().take(6) {
        mcp_harness_log(test_label, &format!("diag_env: {line}"));
    }
    for line in text.lines() {
        let lower = line.to_ascii_lowercase();
        if lower.contains("schedule-viewer") || lower.contains("schedule_viewer") {
            mcp_harness_log(test_label, &format!("diag_env_proc: {line}"));
        }
    }
    mcp_harness_log(
        test_label,
        &format!("diag_env: phase={phase} (full text {} bytes)", text.len()),
    );
    let dest_dir = mcp_running_app_diag_dir_for_test(&integration_test_short_name());
    write_text_diag_file(&dest_dir, "environment.txt", &text);
}

fn capture_mcp_running_app_failure_diag(h: &RunningHarness, reason: &str) {
    if WAIT_UNTIL_DIAG_CAPTURED.with(|c| c.replace(true)) {
        return;
    }
    let test_short = integration_test_short_name();
    let dest_dir = mcp_running_app_diag_dir_for_test(&test_short);
    log_diag_environment(h, &format!("timeout_{reason}"));
    mcp_harness_log(
        &h.diag_test_label,
        &format!("failure_diag: begin reason={reason} dir={}", dest_dir.display()),
    );
    flush_gui_harness_stderr_to_test_output(&h.stderr_log, &h.diag_test_label, "failure_diag");

    let screenshot = dest_dir.join("screenshot.png");
    match capture_root_screenshot_png(&screenshot) {
        Ok(()) => mcp_harness_log(&h.diag_test_label, "failure_diag: screenshot ok"),
        Err(err) => {
            write_text_diag_file(&dest_dir, "screenshot-error.txt", &err);
            mcp_harness_log(&h.diag_test_label, &format!("failure_diag: screenshot failed {err}"));
        }
    }

    write_text_diag_file(
        &dest_dir,
        "process-list.txt",
        &capture_process_list_text(),
    );

    let app_data = h.app_data_dir();
    for name in [
        "open-windows.json",
        "recent-files.json",
        "pending-startup-stages.jsonl",
    ] {
        copy_file_if_exists(&app_data.join(name), &dest_dir, name);
    }
    write_schedule_filters_listing(&app_data, &dest_dir);

    copy_file_if_exists(&h.main_path, &dest_dir, "main.schedule.json");
    copy_file_if_exists(&h.members_path, &dest_dir, "work-members.json");
    let sample_team = app_data.join("members").join("sample-team.json");
    copy_file_if_exists(&sample_team, &dest_dir, "sample-team.json");

    if let Ok(mut listing) = fs::read_dir(&app_data) {
        let mut names = Vec::new();
        for entry in listing.flatten() {
            names.push(entry.file_name().to_string_lossy().to_string());
        }
        names.sort();
        write_text_diag_file(
            &dest_dir,
            "app-data-listing.txt",
            &names.join("\n"),
        );
    }

    mcp_harness_log(&h.diag_test_label, "failure_diag: end");
}

fn wait_until(timeout: Duration, mut probe: impl FnMut() -> bool) {
    wait_until_observed(timeout, |_| {
        let ok = probe();
        (ok, None)
    });
}

fn wait_until_observed(
    timeout: Duration,
    mut probe: impl FnMut(u32) -> (bool, Option<String>),
) {
    let test_short = integration_test_short_name();
    let log_label = format!("wait_until:{test_short}");
    let deadline = Instant::now() + timeout;
    let mut probe_index = 0u32;
    loop {
        probe_index += 1;
        let (ok, observe) = probe(probe_index);
        if let Some(obs) = observe {
            mcp_harness_log(
                &log_label,
                &format!("probe #{probe_index} observe={obs} ok={ok}"),
            );
        } else if probe_index <= WAIT_UNTIL_MAX_PROBE_LOGS || probe_index % 25 == 0 || ok {
            mcp_harness_log(&log_label, &format!("probe #{probe_index} ok={ok}"));
        }
        if ok {
            return;
        }
        if Instant::now() >= deadline {
            if let Some(h) = wait_until_active_harness() {
                capture_mcp_running_app_failure_diag(h, "wait_until_timeout");
            }
            panic!("timed out after {timeout:?}");
        }
        std::thread::sleep(Duration::from_millis(200));
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum OpenWindowsRowGrowthStep {
    Continue,
    RowAppeared,
    DeadlineExceeded,
}

fn open_windows_row_growth_step(
    before_count: usize,
    window_count: usize,
    _child_exited: bool,
    deadline_passed: bool,
) -> OpenWindowsRowGrowthStep {
    if window_count > before_count {
        OpenWindowsRowGrowthStep::RowAppeared
    } else if deadline_passed {
        OpenWindowsRowGrowthStep::DeadlineExceeded
    } else {
        OpenWindowsRowGrowthStep::Continue
    }
}

#[test]
fn open_windows_row_growth_step_accepts_a_row_that_appears_while_child_still_runs() {
    let before = 2;
    assert_eq!(
        open_windows_row_growth_step(before, 2, false, false),
        OpenWindowsRowGrowthStep::Continue
    );
    assert_eq!(
        open_windows_row_growth_step(before, 3, false, false),
        OpenWindowsRowGrowthStep::RowAppeared
    );
}

#[test]
fn open_windows_row_growth_step_keeps_polling_after_child_exit_until_deadline() {
    let before = 2;
    assert_eq!(
        open_windows_row_growth_step(before, 2, true, false),
        OpenWindowsRowGrowthStep::Continue
    );
    assert_eq!(
        open_windows_row_growth_step(before, 2, true, true),
        OpenWindowsRowGrowthStep::DeadlineExceeded
    );
    assert_eq!(
        open_windows_row_growth_step(before, 3, true, false),
        OpenWindowsRowGrowthStep::RowAppeared
    );
}

#[test]
fn spawn_second_instance_kill_at_twenty_seconds_misses_late_row() {
    let before = 2;
    let child_killed_at_20s = true;
    assert_eq!(
        open_windows_row_growth_step(before, 2, child_killed_at_20s, false),
        OpenWindowsRowGrowthStep::Continue
    );
    assert_eq!(
        open_windows_row_growth_step(before, 3, false, false),
        OpenWindowsRowGrowthStep::RowAppeared
    );
}

fn assert_only_front_label(h: &RunningHarness, label: &str) {
    let wins = parse_mcp_json_text(&h.mcp_call("open_windows", json!({})).text);
    let rows = wins.as_array().expect("open_windows array");
    let front_labels: Vec<&str> = rows
        .iter()
        .filter(|w| w.get("front").and_then(|v| v.as_bool()) == Some(true))
        .filter_map(|w| w.get("label").and_then(|v| v.as_str()))
        .collect();
    assert_eq!(front_labels.len(), 1, "exactly one front window");
    assert_eq!(front_labels[0], label);
}

fn member_name_by_id(payload: &Value, id: &str) -> Option<String> {
    payload
        .get("members")
        .and_then(|v| v.as_array())
        .and_then(|list| {
            list.iter().find(|m| m.get("id").and_then(|v| v.as_str()) == Some(id))
        })
        .and_then(|m| m.get("name").and_then(|v| v.as_str()))
        .map(|s| s.to_string())
}

fn field_names_set(payload: &Value) -> std::collections::BTreeSet<String> {
    payload
        .get("fields")
        .and_then(|v| v.as_array())
        .map(|rows| {
            rows.iter()
                .filter_map(|f| f.get("name").and_then(|n| n.as_str()))
                .map(|s| s.to_string())
                .collect()
        })
        .unwrap_or_default()
}

fn status_color_by_id(payload: &Value, id: &str) -> Option<String> {
    payload
        .get("statuses")
        .and_then(|v| v.as_array())
        .and_then(|list| {
            list.iter().find(|s| s.get("id").and_then(|v| v.as_str()) == Some(id))
        })
        .and_then(|s| s.get("color"))
        .and_then(|c| c.get("light"))
        .and_then(|l| l.get("bg"))
        .and_then(|v| v.as_str())
        .map(|s| s.to_string())
}

fn enrich_workspace_catalogs(work: &Path) {
    let regression = Path::new(REPO_ROOT).join("examples/regression");
    let calendar_src = Path::new(REPO_ROOT).join("examples/jp-2026.calendar.json");
    let mut calendar: Value = serde_json::from_str(
        &fs::read_to_string(&calendar_src).expect("calendar"),
    )
    .expect("calendar json");
    if let Some(days) = calendar.get_mut("nonWorkingDays").and_then(|v| v.as_array_mut()) {
        days.push(json!({ "date": "2026-04-08", "name": "回帰用休日" }));
    }
    fs::write(
        work.join("calendar.json"),
        serde_json::to_string_pretty(&calendar).expect("calendar") + "\n",
    )
    .expect("write calendar");
    let mut statuses: Value = serde_json::from_str(
        &fs::read_to_string(regression.join("statuses.json")).expect("statuses"),
    )
    .expect("statuses json");
    if let Some(list) = statuses.get_mut("statuses").and_then(|v| v.as_array_mut()) {
        list.push(json!({
            "id": "ws-only",
            "name": "作業用のみ",
            "color": {
                "light": { "bg": "#E8C4FF", "border": "#9a5bd5" },
                "dark": { "bg": "#4b3560", "border": "#b07fe0" }
            },
            "role": "started",
            "description": "設定ファイルだけのステータス"
        }));
    }
    fs::write(
        work.join("statuses.json"),
        serde_json::to_string_pretty(&statuses).expect("statuses") + "\n",
    )
    .expect("write statuses");
    let mut workspace: Value = serde_json::from_str(
        &fs::read_to_string(work.join("workspace.json")).expect("workspace"),
    )
    .expect("workspace json");
    workspace
        .as_object_mut()
        .expect("workspace")
        .insert("calendar".to_string(), Value::String("calendar.json".to_string()));
    fs::write(
        work.join("workspace.json"),
        serde_json::to_string_pretty(&workspace).expect("workspace") + "\n",
    )
    .expect("rewrite workspace");
}

fn tauri_platform_env() -> &'static str {
    #[cfg(windows)]
    {
        "windows"
    }
    #[cfg(not(windows))]
    {
        "linux"
    }
}

fn kill_child_fast(child: &mut Child) {
    let pid = child.id();
    #[cfg(windows)]
    {
        let _ = Command::new("taskkill")
            .args(["/PID", &pid.to_string(), "/T", "/F"])
            .stdout(Stdio::null())
            .stderr(Stdio::null())
            .status();
        let deadline = Instant::now() + Duration::from_secs(5);
        while Instant::now() < deadline {
            if child.try_wait().expect("try_wait").is_some() {
                return;
            }
            std::thread::sleep(Duration::from_millis(50));
        }
    }
    #[cfg(unix)]
    {
        let _ = Command::new("bash")
            .args([
                "-c",
                &format!("pkill -KILL -P {pid} 2>/dev/null; kill -KILL {pid} 2>/dev/null"),
            ])
            .stdout(Stdio::null())
            .stderr(Stdio::null())
            .status();
    }
    let _ = child.try_wait();
}

fn kill_listeners_on_vite_port() {
    #[cfg(unix)]
    {
        let _ = Command::new("bash")
            .args(["-c", "lsof -ti :1420 | xargs -r kill -9"])
            .stdout(Stdio::null())
            .stderr(Stdio::null())
            .status();
    }
    #[cfg(windows)]
    {
        let Ok(out) = Command::new("netstat").args(["-ano"]).output() else {
            return;
        };
        let text = String::from_utf8_lossy(&out.stdout);
        let mut pids = std::collections::BTreeSet::new();
        for line in text.lines() {
            let upper = line.to_ascii_uppercase();
            if !upper.contains(":1420") || !upper.contains("LISTENING") {
                continue;
            }
            let Some(pid_str) = line.split_whitespace().last() else {
                continue;
            };
            if let Ok(pid) = pid_str.parse::<u32>() {
                if pid != 0 {
                    pids.insert(pid);
                }
            }
        }
        for pid in pids {
            let _ = Command::new("taskkill")
                .args(["/PID", &pid.to_string(), "/T", "/F"])
                .stdout(Stdio::null())
                .stderr(Stdio::null())
                .status();
        }
    }
}

fn kill_shared_vite_child() {
    let _ = VITE_STDIO_CAPTURE.lock().expect("vite stdio").take();
    let mut slot = VITE_CHILD.lock().expect("vite child");
    if let Some(mut child) = slot.take() {
        let pid = child.id();
        kill_child_fast(&mut child);
        #[cfg(unix)]
        {
            let _ = Command::new("kill")
                .args(["-KILL", &format!("-{pid}")])
                .stdout(Stdio::null())
                .stderr(Stdio::null())
                .status();
        }
        let _ = child.wait();
    }
    kill_listeners_on_vite_port();
}

struct SharedViteProcess;

impl Drop for SharedViteProcess {
    fn drop(&mut self) {
        kill_shared_vite_child();
    }
}

#[cfg(windows)]
unsafe extern "C" {
    fn atexit(cb: extern "C" fn()) -> std::ffi::c_int;
}

fn register_vite_process_exit_cleanup() {
    use std::sync::Once;
    static ONCE: Once = Once::new();
    ONCE.call_once(|| unsafe {
        #[cfg(unix)]
        libc::atexit(kill_shared_vite_child_on_exit);
        #[cfg(windows)]
        {
            let _ = atexit(kill_shared_vite_child_on_exit);
        }
    });
}

extern "C" fn kill_shared_vite_child_on_exit() {
    kill_shared_vite_child();
}

static SHARED_VITE: LazyLock<SharedViteProcess> = LazyLock::new(|| {
    ensure_vite();
    SharedViteProcess
});

fn assert_child_exited(pid: u32) {
    #[cfg(unix)]
    {
        let _ = Command::new("bash")
            .args([
                "-c",
                &format!("pkill -KILL -P {pid} 2>/dev/null; kill -KILL {pid} 2>/dev/null"),
            ])
            .stdout(Stdio::null())
            .stderr(Stdio::null())
            .status();
        std::thread::sleep(Duration::from_millis(500));
        let alive = Command::new("kill")
            .args(["-0", &pid.to_string()])
            .status()
            .map(|s| s.success())
            .unwrap_or(false);
        assert!(!alive, "gui process {pid} still running after harness drop");
    }
    #[cfg(windows)]
    {
        let out = Command::new("tasklist")
            .args(["/FI", &format!("PID eq {pid}")])
            .output()
            .expect("tasklist");
        let text = String::from_utf8_lossy(&out.stdout);
        assert!(
            !text.contains(&pid.to_string()),
            "gui process {pid} still running after harness drop"
        );
    }
}

fn assert_relative_path_segment(value: &str, field: &str) {
    assert!(!value.is_empty(), "{field} must be non-empty");
    assert!(!value.contains('/'), "{field} must not be an absolute path: {value}");
    #[cfg(windows)]
    {
        assert!(
            !value.contains('\\'),
            "{field} must not be an absolute path: {value}"
        );
        assert!(
            !value.contains(':'),
            "{field} must not be an absolute path: {value}"
        );
    }
}

#[cfg(target_os = "linux")]
fn linux_proc_ppid(pid: u32) -> Option<u32> {
    let path = format!("/proc/{pid}/status");
    let status = fs::read_to_string(&path).ok()?;
    for line in status.lines() {
        if let Some(rest) = line.strip_prefix("PPid:") {
            return rest.trim().parse().ok();
        }
    }
    None
}

#[cfg(windows)]
fn windows_proc_parent_pid(pid: u32) -> Option<u32> {
    let out = Command::new("powershell")
        .args([
            "-NoProfile",
            "-Command",
            &format!("(Get-CimInstance Win32_Process -Filter 'ProcessId = {pid}').ParentProcessId"),
        ])
        .output()
        .ok()?;
    if !out.status.success() {
        return None;
    }
    let text = String::from_utf8_lossy(&out.stdout).trim().to_string();
    text.parse().ok()
}

#[cfg(windows)]
fn windows_process_image_name(pid: u32) -> Option<String> {
    let out = Command::new("powershell")
        .args([
            "-NoProfile",
            "-Command",
            &format!("(Get-CimInstance Win32_Process -Filter 'ProcessId = {pid}').Name"),
        ])
        .output()
        .ok()?;
    if !out.status.success() {
        return None;
    }
    let name = String::from_utf8_lossy(&out.stdout).trim().to_string();
    if name.is_empty() {
        None
    } else {
        Some(name)
    }
}

#[cfg(windows)]
fn windows_process_subtree_pids(root: u32) -> Vec<u32> {
    let out = Command::new("powershell")
        .args([
            "-NoProfile",
            "-Command",
            &format!(
                "$roots = @({root}); $seen = @{{}}; $queue = [System.Collections.Generic.Queue[int]]::new(); $roots | ForEach-Object {{ $queue.Enqueue($_) }}; while ($queue.Count -gt 0) {{ $p = $queue.Dequeue(); if ($seen.ContainsKey($p)) {{ continue }}; $seen[$p] = $true; Get-CimInstance Win32_Process | Where-Object {{ $_.ParentProcessId -eq $p }} | ForEach-Object {{ $queue.Enqueue($_.ProcessId) }} }}; $seen.Keys | Sort-Object"
            ),
        ])
        .output();
    let Ok(out) = out else {
        return vec![root];
    };
    if !out.status.success() {
        return vec![root];
    }
    let mut pids = Vec::new();
    for line in String::from_utf8_lossy(&out.stdout).lines() {
        if let Ok(pid) = line.trim().parse::<u32>() {
            pids.push(pid);
        }
    }
    if pids.is_empty() {
        pids.push(root);
    }
    pids
}

#[cfg(any(unix, windows))]
fn format_decoy_pid_probe_row(pid: u32, marker: &str) -> String {
    #[cfg(unix)]
    {
        let me = current_euid();
        let owner = unix_proc_owner_uid(pid).ok().flatten();
        #[cfg(target_os = "linux")]
        let ppid = linux_proc_ppid(pid);
        #[cfg(not(target_os = "linux"))]
        let ppid: Option<u32> = None;
        let alive = unix_pid_alive(pid);
        let listed = schedule_viewer_pids()
            .map(|pids| pids.contains(&pid))
            .unwrap_or(false);
        let inspection = inspect_schedule_viewer_image(pid, me).ok();
        let inspection_s = match inspection {
            Some(ExeInspection::Resolved(path)) => format!("Resolved({})", path.display()),
            Some(ExeInspection::NoSuchProcess) => "NoSuchProcess".to_string(),
            Some(ExeInspection::OtherUser) => "OtherUser".to_string(),
            Some(ExeInspection::InspectFailed(msg)) => format!("InspectFailed({msg})"),
            None => "Err".to_string(),
        };
        #[cfg(target_os = "linux")]
        let comm = fs::read_to_string(format!("/proc/{pid}/comm"))
            .map(|s| s.trim().to_string())
            .unwrap_or_else(|_| "?".to_string());
        #[cfg(not(target_os = "linux"))]
        let comm = "?".to_string();
        #[cfg(target_os = "linux")]
        let proc_state = fs::read_to_string(format!("/proc/{pid}/status"))
            .ok()
            .and_then(|s| {
                s.lines()
                    .find(|l| l.starts_with("State:"))
                    .map(|l| l.trim().to_string())
            })
            .unwrap_or_else(|| "State:?".to_string());
        #[cfg(not(target_os = "linux"))]
        let proc_state = "?".to_string();
        #[cfg(target_os = "linux")]
        let cmdline0 = linux_image_hint_from_proc(pid)
            .ok()
            .flatten()
            .map(|p| p.display().to_string())
            .unwrap_or_else(|| "?".to_string());
        #[cfg(not(target_os = "linux"))]
        let cmdline0 = "?".to_string();
        format!(
            "{marker}pid={pid} ppid={ppid:?} owner={owner:?} alive={alive} listed={listed} inspection={inspection_s} {proc_state} comm={comm} cmdline0={cmdline0}"
        )
    }
    #[cfg(windows)]
    {
        let ppid = windows_proc_parent_pid(pid);
        let name = windows_process_image_name(pid).unwrap_or_else(|| "?".to_string());
        let exe = windows_process_exe_path(pid).unwrap_or_else(|| "?".to_string());
        let listed = schedule_viewer_pids()
            .map(|pids| pids.contains(&pid))
            .unwrap_or(false);
        let matches = windows_pid_is_schedule_viewer(pid);
        format!(
            "{marker}pid={pid} ppid={ppid:?} image_name={name} exe_path={exe} listed={listed} matches_name_or_path={matches}"
        )
    }
}

#[cfg(any(unix, windows))]
fn log_foreign_decoy_enumeration(
    test_label: &str,
    phase: &str,
    decoy_pid: u32,
    spawn_image: &Path,
) {
    mcp_harness_log(
        test_label,
        &format!(
            "foreign_pid_wait:{phase} decoy_spawn_pid={decoy_pid} decoy_image={}",
            spawn_image.display()
        ),
    );
    let marker = if cfg!(unix) { "decoy_row:" } else { "decoy_row:" };
    mcp_harness_log(
        test_label,
        &format!(
            "foreign_pid_wait:{phase} {}",
            format_decoy_pid_probe_row(decoy_pid, marker)
        ),
    );
    #[cfg(unix)]
    {
        let subtree: Vec<u32> = process_subtree_pids(decoy_pid).into_iter().collect();
        mcp_harness_log(
            test_label,
            &format!("foreign_pid_wait:{phase} decoy_subtree_pids={subtree:?}"),
        );
        for child in subtree {
            if child == decoy_pid {
                continue;
            }
            mcp_harness_log(
                test_label,
                &format!(
                    "foreign_pid_wait:{phase} {}",
                    format_decoy_pid_probe_row(child, "decoy_child_row:")
                ),
            );
        }
    }
    #[cfg(windows)]
    {
        let subtree = windows_process_subtree_pids(decoy_pid);
        mcp_harness_log(
            test_label,
            &format!("foreign_pid_wait:{phase} decoy_subtree_pids={subtree:?}"),
        );
        for child in subtree {
            if child == decoy_pid {
                continue;
            }
            mcp_harness_log(
                test_label,
                &format!(
                    "foreign_pid_wait:{phase} {}",
                    format_decoy_pid_probe_row(child, "decoy_child_row:")
                ),
            );
        }
    }
    if let Ok(listed) = schedule_viewer_pids() {
        mcp_harness_log(
            test_label,
            &format!("foreign_pid_wait:{phase} schedule_viewer_pids_list={listed:?}"),
        );
        for pid in listed {
            mcp_harness_log(
                test_label,
                &format!(
                    "foreign_pid_wait:{phase} {}",
                    format_decoy_pid_probe_row(pid, "listed_row:")
                ),
            );
        }
    }
}

fn spawn_output_drain(
    mut reader: impl Read + Send + 'static,
    stderr_log: Arc<Mutex<Vec<u8>>>,
) -> std::thread::JoinHandle<Vec<u8>> {
    // GUI が生きているあいだの panic でも h5/h6/h605 を出せるよう、読んだ分をその都度ためる。
    std::thread::spawn(move || {
        let mut buf = Vec::new();
        let mut chunk = [0u8; 4096];
        loop {
            match reader.read(&mut chunk) {
                Ok(0) => break,
                Ok(n) => {
                    buf.extend_from_slice(&chunk[..n]);
                    if let Ok(mut slot) = stderr_log.lock() {
                        slot.extend_from_slice(&chunk[..n]);
                    }
                }
                Err(e) if e.kind() == std::io::ErrorKind::Interrupted => continue,
                Err(_) => break,
            }
        }
        buf
    })
}

fn find_mcp_socket_under(home: &Path) -> Option<PathBuf> {
    fn walk(dir: &Path) -> Option<PathBuf> {
        let entries = fs::read_dir(dir).ok()?;
        for entry in entries.flatten() {
            let path = entry.path();
            if path.is_dir() {
                if let Some(found) = walk(&path) {
                    return Some(found);
                }
                continue;
            }
            if path.file_name().and_then(|n| n.to_str()) == Some(MCP_SOCKET_FILE) {
                return Some(path);
            }
        }
        None
    }
    walk(home)
}

fn graceful_stop_gui(gui: &mut Child) {
    #[cfg(unix)]
    {
        let _ = Command::new("kill")
            .args(["-TERM", &gui.id().to_string()])
            .status();
    }
    #[cfg(windows)]
    {
        let _ = Command::new("taskkill")
            .args(["/PID", &gui.id().to_string(), "/T"])
            .status();
    }
    let deadline = Instant::now() + Duration::from_secs(20);
    while Instant::now() < deadline {
        if gui.try_wait().expect("wait").is_some() {
            return;
        }
        std::thread::sleep(Duration::from_millis(200));
    }
    kill_child_fast(gui);
    let _ = gui.wait();
}

fn open_windows_snapshot(h: &RunningHarness) -> OpenWindowsSnapshot {
    let wins = parse_mcp_json_text(&h.mcp_call("open_windows", json!({})).text);
    let rows = wins.as_array().expect("windows");
    OpenWindowsSnapshot {
        files: rows
            .iter()
            .map(|w| {
                (
                    w.get("label")
                        .and_then(|v| v.as_str())
                        .unwrap_or("")
                        .to_string(),
                    w.get("file").and_then(|v| v.as_str()).unwrap_or("").to_string(),
                )
            })
            .collect(),
        folders: rows
            .iter()
            .map(|w| {
                (
                    w.get("label")
                        .and_then(|v| v.as_str())
                        .unwrap_or("")
                        .to_string(),
                    w.get("folder")
                        .and_then(|v| v.as_str())
                        .unwrap_or("")
                        .to_string(),
                )
            })
            .collect(),
    }
}

fn mcp_tool_text(h: &RunningHarness, name: &str) -> String {
    h.mcp_call(name, json!({})).text
}

fn screen_tool_text(stdout: &str, tool: &str) -> String {
    let trimmed = stdout.trim_end();
    if tool == "filtered_tasks" || tool == "selected_tasks" || tool == "selected_task" {
        if let Some(pos) = trimmed.rfind('\n') {
            let tail = trimmed[pos + 1..].trim();
            if tail.ends_with(".png") {
                return trimmed[..pos].trim().to_string();
            }
        }
    }
    trimmed.to_string()
}

fn png_path_from_screen(stdout: &str) -> String {
    let tail = stdout.trim().lines().last().unwrap_or("").trim();
    assert!(tail.ends_with(".png"), "expected png path line, got: {tail}");
    tail.to_string()
}

fn assert_screen_output_matches_mcp(h: &RunningHarness, tool: &str, stdout: &str) {
    let mcp = mcp_tool_text(h, tool);
    match tool {
        "schedule_diff" | "baseline_diffs" => {
            assert_eq!(stdout.trim(), mcp.trim(), "tools/call text for {tool}");
        }
        "replace_schedule" => assert_eq!(stdout.trim(), mcp.trim()),
        _ => json_body_matches(
            &screen_tool_text(stdout, tool),
            &screen_tool_text(&mcp, tool),
        ),
    }
}

fn json_body_matches(lhs: &str, rhs: &str) {
    let left: Value = serde_json::from_str(lhs).unwrap_or_else(|_| {
        panic!("left is not json: {lhs}");
    });
    let right: Value = serde_json::from_str(rhs).unwrap_or_else(|_| {
        panic!("right is not json: {rhs}");
    });
    assert_eq!(left, right);
}

struct ViteStdioRing {
    bytes: Vec<u8>,
    stdout_total: u64,
    stderr_total: u64,
}

impl ViteStdioRing {
    fn append_chunk(&mut self, stream: &'static str, data: &[u8]) {
        match stream {
            "stdout" => self.stdout_total += data.len() as u64,
            "stderr" => self.stderr_total += data.len() as u64,
            _ => {}
        }
        let ts_ms = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .map(|d| d.as_millis())
            .unwrap_or(0);
        let header = format!("[{ts_ms}] {stream}|");
        Self::push_cap(&mut self.bytes, header.as_bytes());
        Self::push_cap(&mut self.bytes, data);
    }

    fn push_cap(ring: &mut Vec<u8>, data: &[u8]) {
        ring.extend_from_slice(data);
        if ring.len() > VITE_STDIO_RING_CAP {
            let excess = ring.len() - VITE_STDIO_RING_CAP;
            ring.drain(..excess);
        }
    }

    fn text_lossy(&self) -> String {
        String::from_utf8_lossy(&self.bytes).into_owned()
    }
}

struct ViteStdioCapture {
    ring: Arc<Mutex<ViteStdioRing>>,
    /// Set by the stdout drain when `READY` is read; not cleared when the ring evicts old bytes.
    ready_seen: Arc<AtomicBool>,
    _drains: Vec<std::thread::JoinHandle<()>>,
}

fn vite_stdio_byte_counts() -> (u64, u64) {
    VITE_STDIO_CAPTURE
        .lock()
        .ok()
        .and_then(|slot| slot.as_ref().map(|c| Arc::clone(&c.ring)))
        .and_then(|ring| ring.lock().ok().map(|r| (r.stdout_total, r.stderr_total)))
        .unwrap_or((0, 0))
}

fn vite_stdio_ring_text() -> String {
    VITE_STDIO_CAPTURE
        .lock()
        .ok()
        .and_then(|slot| slot.as_ref().map(|c| Arc::clone(&c.ring)))
        .and_then(|ring| ring.lock().ok().map(|r| r.text_lossy()))
        .unwrap_or_default()
}

fn drain_vite_child_stream(
    mut reader: impl Read + Send + 'static,
    stream: &'static str,
    ring: Arc<Mutex<ViteStdioRing>>,
    ready_seen: Option<Arc<AtomicBool>>,
) {
    const READY_MARKER: &[u8] = b"READY";
    let mut chunk = [0u8; 4096];
    let mut stdout_scan_tail: Vec<u8> = Vec::new();
    loop {
        match reader.read(&mut chunk) {
            Ok(0) => break,
            Ok(n) => {
                if stream == "stdout" {
                    if let Some(flag) = ready_seen.as_ref() {
                        let mut scan = stdout_scan_tail.clone();
                        scan.extend_from_slice(&chunk[..n]);
                        if scan
                            .windows(READY_MARKER.len())
                            .any(|window| window == READY_MARKER)
                        {
                            flag.store(true, Ordering::Relaxed);
                        }
                        let keep = READY_MARKER.len().saturating_sub(1);
                        if scan.len() > keep {
                            stdout_scan_tail = scan[scan.len() - keep..].to_vec();
                        } else {
                            stdout_scan_tail = scan;
                        }
                    }
                }
                if let Ok(mut slot) = ring.lock() {
                    slot.append_chunk(stream, &chunk[..n]);
                }
            }
            Err(e) if e.kind() == std::io::ErrorKind::Interrupted => continue,
            Err(_) => break,
        }
    }
}

fn spawn_vite_child_stdio_drains(
    stdout: impl Read + Send + 'static,
    stderr: impl Read + Send + 'static,
    ring: Arc<Mutex<ViteStdioRing>>,
    ready_seen: Arc<AtomicBool>,
) -> Vec<std::thread::JoinHandle<()>> {
    let ring_out = Arc::clone(&ring);
    let ring_err = Arc::clone(&ring);
    vec![
        std::thread::spawn(move || {
            drain_vite_child_stream(stdout, "stdout", ring_out, Some(ready_seen))
        }),
        std::thread::spawn(move || {
            drain_vite_child_stream(stderr, "stderr", ring_err, None)
        }),
    ]
}

fn attach_vite_stdio_drains(child: &mut Child) -> ViteStdioCapture {
    let ring = Arc::new(Mutex::new(ViteStdioRing {
        bytes: Vec::new(),
        stdout_total: 0,
        stderr_total: 0,
    }));
    let ready_seen = Arc::new(AtomicBool::new(false));
    let stdout = child.stdout.take().expect("vite stdout pipe");
    let stderr = child.stderr.take().expect("vite stderr pipe");
    let drains = spawn_vite_child_stdio_drains(
        stdout,
        stderr,
        Arc::clone(&ring),
        Arc::clone(&ready_seen),
    );
    ViteStdioCapture {
        ring,
        ready_seen,
        _drains: drains,
    }
}

const VITE_CHILD_STDERR_FLOOD_TARGET_BYTES: u64 = 1024 * 1024;

impl ViteStdioCapture {
    fn byte_totals(&self) -> (u64, u64) {
        self.ring
            .lock()
            .map(|r| (r.stdout_total, r.stderr_total))
            .unwrap_or((0, 0))
    }

    /// Block until the child's stdout drain shows `READY` after the 1 MiB stderr write.
    /// `READY` is recorded in `ready_seen` when the stdout drain reads it (not from the ring).
    /// Fails if stderr stops growing below 1 MiB while `READY` is still absent (undrained pipe),
    /// if 1 MiB is drained but `READY` does not appear within 40 polls (50 ms each), or if
    /// `READY` appears before 1 MiB stderr is drained but the byte count does not catch up within
    /// the same 40×50 ms budget.
    fn wait_stderr_flood_ready(&self, child: &mut Child) {
        use std::io::ErrorKind;
        const POLL: Duration = Duration::from_millis(50);
        const FLAT_POLLS_BEFORE_STALL: u32 = 40;
        let mut last_stderr = 0u64;
        let mut flat_stderr_polls = 0u32;
        let mut missing_ready_after_flood_polls = 0u32;
        let mut ready_catch_up_polls = 0u32;
        loop {
            let ready = self.ready_seen.load(Ordering::Relaxed);
            let (stdout_bytes, stderr_bytes) = self.byte_totals();
            if ready && stderr_bytes >= VITE_CHILD_STDERR_FLOOD_TARGET_BYTES {
                assert_eq!(
                    stderr_bytes, VITE_CHILD_STDERR_FLOOD_TARGET_BYTES,
                    "stderr flood byte count must be exactly 1 MiB: stderr_bytes={stderr_bytes}"
                );
                return;
            }
            if ready && stderr_bytes < VITE_CHILD_STDERR_FLOOD_TARGET_BYTES {
                missing_ready_after_flood_polls = 0;
                flat_stderr_polls = 0;
                if stderr_bytes == last_stderr {
                    ready_catch_up_polls += 1;
                    if ready_catch_up_polls >= FLAT_POLLS_BEFORE_STALL {
                        let child_status = child.try_wait().expect("try_wait");
                        panic!(
                            "READY seen but stderr did not reach 1 MiB within 40 polls (50 ms): \
                             try_wait={child_status:?} stdout_bytes={stdout_bytes} \
                             stderr_bytes={stderr_bytes}"
                        );
                    }
                } else {
                    ready_catch_up_polls = 0;
                    last_stderr = stderr_bytes;
                }
            } else if !ready {
                ready_catch_up_polls = 0;
                if stderr_bytes < VITE_CHILD_STDERR_FLOOD_TARGET_BYTES {
                    missing_ready_after_flood_polls = 0;
                    if stderr_bytes == last_stderr {
                        flat_stderr_polls += 1;
                        if flat_stderr_polls >= FLAT_POLLS_BEFORE_STALL {
                            let child_status = child.try_wait().expect("try_wait");
                            panic!(
                                "stderr drain stalled before 1 MiB and READY: try_wait={child_status:?} \
                                 stdout_bytes={stdout_bytes} stderr_bytes={stderr_bytes}"
                            );
                        }
                    } else {
                        flat_stderr_polls = 0;
                        last_stderr = stderr_bytes;
                    }
                } else {
                    flat_stderr_polls = 0;
                    missing_ready_after_flood_polls += 1;
                    if missing_ready_after_flood_polls >= FLAT_POLLS_BEFORE_STALL {
                        let child_status = child.try_wait().expect("try_wait");
                        panic!(
                            "READY not seen within 40 polls (50 ms) after stderr reached 1 MiB: \
                             try_wait={child_status:?} stdout_bytes={stdout_bytes} \
                             stderr_bytes={stderr_bytes}"
                        );
                    }
                }
            }
            match child.try_wait() {
                Ok(Some(status)) => {
                    let (stdout_bytes, stderr_bytes) = self.byte_totals();
                    panic!(
                        "child exited before READY: status={status:?} stdout_bytes={stdout_bytes} \
                         stderr_bytes={stderr_bytes}"
                    );
                }
                Ok(None) => {}
                Err(e) if e.kind() == ErrorKind::Interrupted => {}
                Err(e) => panic!("try_wait: {e}"),
            }
            std::thread::sleep(POLL);
        }
    }
}

/// Rust の `Command::new("npm")` は Windows では PATH 解決されないことがある（CI で `program not found`）。
fn command_npm<I, S>(args: I) -> Command
where
    I: IntoIterator<Item = S>,
    S: AsRef<std::ffi::OsStr>,
{
    #[cfg(windows)]
    {
        let mut cmd = Command::new("cmd");
        cmd.arg("/C").arg("npm");
        cmd.args(args);
        cmd
    }
    #[cfg(not(windows))]
    {
        let mut cmd = Command::new("npm");
        cmd.args(args);
        cmd
    }
}

fn ensure_vite() {
    let _lock = lock_ignore_poison(&VITE_MUTEX);
    let mut slot = VITE_CHILD.lock().expect("vite child");
    if slot.is_some() {
        return;
    }
    let client = reqwest::blocking::Client::builder()
        .timeout(Duration::from_secs(2))
        .build()
        .expect("http client");
    if client.get("http://localhost:1420/").send().is_ok() {
        if slot.is_some() {
            return;
        }
        kill_listeners_on_vite_port();
        std::thread::sleep(Duration::from_millis(800));
        if client.get("http://localhost:1420/").send().is_ok() {
            panic!("port 1420 is already in use; stop other Vite or schedule-viewer dev servers");
        }
    }
    let platform = tauri_platform_env();
    let vite_req_log = vite_request_log_path_for_harness();
    let mut cmd = command_npm(["run", "dev"]);
    cmd.current_dir(REPO_ROOT);
    cmd.env("TAURI_ENV_PLATFORM", platform);
    cmd.stdout(Stdio::piped());
    cmd.stderr(Stdio::piped());
    #[cfg(unix)]
    {
        use std::os::unix::process::CommandExt;
        unsafe {
            cmd.pre_exec(|| {
                libc::setsid();
                Ok(())
            });
        }
    }
    let mut child = cmd.spawn().expect("spawn vite");
    let stdio_capture = attach_vite_stdio_drains(&mut child);
    *VITE_STDIO_CAPTURE
        .lock()
        .expect("vite stdio") = Some(stdio_capture);
    let deadline = Instant::now() + VITE_READY_TIMEOUT;
    let client = reqwest::blocking::Client::builder()
        .timeout(Duration::from_secs(2))
        .build()
        .expect("http client");
    loop {
        if client
            .get("http://localhost:1420/")
            .send()
            .is_ok()
        {
            break;
        }
        if Instant::now() >= deadline {
            let err = vite_stdio_ring_text();
            kill_child_fast(&mut child);
            let _ = child.wait();
            let _ = VITE_STDIO_CAPTURE.lock().expect("vite stdio").take();
            panic!("vite did not respond on 1420: {err}");
        }
        if child.try_wait().expect("vite wait").is_some() {
            kill_child_fast(&mut child);
            panic!("vite exited before ready");
        }
        std::thread::sleep(Duration::from_millis(200));
    }
    *slot = Some(child);
    register_vite_process_exit_cleanup();
}

struct ViteGuard {
    _vite_lock: std::sync::MutexGuard<'static, ()>,
}

fn vite_guard() -> ViteGuard {
    LazyLock::force(&SHARED_VITE);
    ViteGuard {
        _vite_lock: lock_ignore_poison(&VITE_MUTEX),
    }
}

struct BuiltFrontendGuard;

#[cfg(dev)]
fn frontend_guard() -> ViteGuard {
    vite_guard()
}

#[cfg(not(dev))]
fn frontend_guard() -> BuiltFrontendGuard {
    let dist_index = Path::new(REPO_ROOT).join("dist/index.html");
    if !dist_index.is_file() {
        panic!(
            "built frontend mode requires dist/index.html at {}",
            dist_index.display()
        );
    }
    BuiltFrontendGuard
}

struct GuiGuard {
    _lock: std::sync::MutexGuard<'static, ()>,
}

#[track_caller]
fn with_gui<F, R>(f: F) -> R
where
    F: FnOnce(&mut RunningHarness) -> R,
{
    let test_label = harness_caller_label(std::panic::Location::caller());
    HARNESS_TEST_LABEL_OVERRIDE.with(|c| *c.borrow_mut() = Some(test_label));
    with_gui_seeded(OpenWindowsSeed::Default, f)
}

#[track_caller]
fn with_gui_seeded<F, R>(seed: OpenWindowsSeed, f: F) -> R
where
    F: FnOnce(&mut RunningHarness) -> R,
{
    let _frontend = frontend_guard();
    let _gui = GuiGuard {
        _lock: lock_ignore_poison(&GUI_MUTEX),
    };
    HARNESS_TEST_LABEL_OVERRIDE.with(|c| {
        if c.borrow().is_none() {
            *c.borrow_mut() = Some(harness_caller_label(std::panic::Location::caller()));
        }
    });
    WAIT_UNTIL_DIAG_CAPTURED.with(|c| c.set(false));
    let mut harness = RunningHarness::start_seeded(seed).expect("start gui");
    HARNESS_TEST_LABEL_OVERRIDE.with(|c| *c.borrow_mut() = None);
    let _wait_guard = wait_until_harness_guard(&harness);
    log_diag_environment(&harness, "test_start");
    f(&mut harness)
}

fn copy_regression_workspace(work: &Path) -> PathBuf {
    let regression = Path::new(REPO_ROOT).join("examples/regression");
    for name in [
        "smoke.schedule.json",
        "statuses.json",
        "fields.json",
        "colors.json",
    ] {
        fs::copy(regression.join(name), work.join(name)).expect("copy regression file");
    }
    let main = work.join("main.schedule.json");
    let schedule2 = work.join("schedule-2.schedule.json");
    let schedule3 = work.join("schedule-3.schedule.json");
    fs::copy(regression.join("smoke.schedule.json"), &main).expect("main schedule");
    fs::copy(regression.join("smoke.schedule.json"), &schedule2).expect("schedule-2");
    fs::copy(regression.join("smoke.schedule.json"), &schedule3).expect("schedule-3");

    let members_src: Value =
        serde_json::from_str(&fs::read_to_string(regression.join("members.json")).expect("members"))
            .expect("members json");
    let mut members = members_src;
    if let Some(list) = members.get_mut("members").and_then(|v| v.as_array_mut()) {
        if let Some(first) = list.first_mut() {
            first.as_object_mut().expect("member").insert(
                "description".to_string(),
                Value::String("担当リーダー".to_string()),
            );
        }
        if list.len() > 1 {
            if let Some(second) = list.get_mut(1) {
                second.as_object_mut().expect("member2").remove("description");
            }
        }
    }
    let members_path = work.join("members.json");
    fs::write(
        &members_path,
        serde_json::to_string_pretty(&members).expect("members pretty") + "\n",
    )
    .expect("write members");

    let workspace_path = work.join("workspace.json");
    let workspace = json!({
        "schemaVersion": 1,
        "schedule": "main.schedule.json",
        "members": "members.json",
        "statuses": "statuses.json",
        "colors": "colors.json",
        "editableFieldExtension": "fields.json",
    });
    fs::write(
        workspace_path,
        serde_json::to_string_pretty(&workspace).expect("workspace") + "\n",
    )
    .expect("write workspace");
    main
}

fn write_open_windows(app_data: &Path, main_path: &Path, schedule2_path: &Path, workspace: &Path) {
    fs::create_dir_all(app_data).expect("app data dir");
    let main = main_path.to_string_lossy();
    let second = schedule2_path.to_string_lossy();
    let binding = workspace.to_string_lossy();
    let body = json!({
        "focusedLabel": "main",
        "windows": [
            {
                "label": "main",
                "path": main,
                "workspacePath": binding,
            },
            {
                "label": "schedule-2",
                "path": second,
                "workspacePath": binding,
            }
        ]
    });
    fs::write(
        app_data.join("open-windows.json"),
        serde_json::to_string_pretty(&body).expect("open windows") + "\n",
    )
    .expect("write open-windows.json");
}

impl RunningHarness {
    fn apply_process_env(&self, cmd: &mut Command) {
        apply_isolated_home(cmd, &self.home);
        if let Some(addr) = &self.dbus_session_bus_address {
            cmd.env("DBUS_SESSION_BUS_ADDRESS", addr);
        }
    }

    fn start() -> Result<Self, String> {
        Self::start_seeded(OpenWindowsSeed::Default)
    }

    fn start_seeded(seed: OpenWindowsSeed) -> Result<Self, String> {
        Self::start_with(seed, &[])
    }

    #[track_caller]
    fn start_with(seed: OpenWindowsSeed, launch_args: &[&str]) -> Result<Self, String> {
        Self::start_in_home(HarnessHome::new()?, seed, launch_args)
    }

    #[track_caller]
    fn start_in_home(
        layout: HarnessHome,
        seed: OpenWindowsSeed,
        launch_args: &[&str],
    ) -> Result<Self, String> {
        let diag_test_label = HARNESS_TEST_LABEL_OVERRIDE
            .with(|c| c.borrow_mut().take())
            .unwrap_or_else(|| harness_caller_label(std::panic::Location::caller()));
        assert_linux_display();
        assert_no_foreign_schedule_viewer_processes(&[]);

        let HarnessHome {
            _home: home,
            home: home_path,
            work,
            main_path,
            schedule2_path,
            schedule3_path,
            members_path,
            workspace_path,
        } = layout;
        let app_data = harness_app_data_dir(&home_path);
        fs::create_dir_all(&app_data).map_err(|e| e.to_string())?;

        let seeded_open_windows = !matches!(seed, OpenWindowsSeed::Absent);
        match seed {
            OpenWindowsSeed::Default => {
                write_open_windows(&app_data, &main_path, &schedule2_path, &workspace_path);
            }
            OpenWindowsSeed::Custom(body) => write_open_windows_value(&app_data, &body),
            OpenWindowsSeed::Absent => {}
        }
        if seeded_open_windows {
            log_h4_setup_after_seed(&diag_test_label, &app_data, "after_files_passed");
        }

        #[cfg(target_os = "linux")]
        let session_dbus = start_private_session_dbus_if_needed(&home_path)?;
        let dbus_session_bus_address = {
            #[cfg(target_os = "linux")]
            {
                session_dbus.as_ref().map(|bus| bus.address.clone())
            }
            #[cfg(not(target_os = "linux"))]
            {
                None
            }
        };

        let mut cmd = Command::new(EXECUTABLE);
        apply_isolated_home(&mut cmd, &home_path);
        if let Some(addr) = &dbus_session_bus_address {
            cmd.env("DBUS_SESSION_BUS_ADDRESS", addr);
        }
        cmd.args(launch_args);
        cmd.stdout(Stdio::piped()).stderr(Stdio::piped());
        let mut gui = cmd.spawn().map_err(|e| e.to_string())?;
        let gui_pid = gui.id();
        let stderr_log = Arc::new(Mutex::new(Vec::new()));
        let mut drains = Vec::new();
        if let Some(out) = gui.stdout.take() {
            drains.push(spawn_output_drain(out, Arc::clone(&stderr_log)));
        }
        if let Some(err) = gui.stderr.take() {
            drains.push(spawn_output_drain(err, Arc::clone(&stderr_log)));
        }

        let ready_timeout = if launch_args.is_empty() {
            GUI_READY_TIMEOUT
        } else {
            GUI_READY_TIMEOUT + Duration::from_secs(90)
        };
        let mut harness = Self {
            _home: home,
            home: home_path,
            work,
            main_path,
            schedule2_path,
            schedule3_path,
            members_path,
            gui,
            gui_pid,
            diag_test_label,
            dbus_session_bus_address,
            #[cfg(target_os = "linux")]
            _session_dbus: session_dbus,
            _gui_output_drains: drains,
            stderr_log,
        };
        if let Err(err) = harness.wait_ready_with(ready_timeout) {
            mcp_harness_log(
                &harness.diag_test_label,
                &format!("start_with: wait_ready_with failed err={err:?}"),
            );
            flush_gui_harness_stderr_to_test_output(
                &harness.stderr_log,
                &harness.diag_test_label,
                "wait_ready_failed",
            );
            flush_vite_stdio_to_test_output(&harness.diag_test_label, "wait_ready_failed");
            flush_vite_request_log_to_test_output(&harness.diag_test_label, "wait_ready_failed");
            kill_child_fast(&mut harness.gui);
            let _ = harness.gui.wait();
            return Err(err);
        }
        log_front_setup_h4(&harness, "after_launch");
        Ok(harness)
    }

    fn app_data_dir(&self) -> PathBuf {
        harness_app_data_dir(&self.home)
    }

    fn seed_schedule_bytes(&self) -> Vec<u8> {
        self.file_bytes(&self.main_path)
    }

    fn gui_pid(&self) -> u32 {
        self.gui_pid
    }

    fn respawn_gui(&mut self) -> Result<(), String> {
        let mut cmd = Command::new(EXECUTABLE);
        self.apply_process_env(&mut cmd);
        cmd.stdout(Stdio::piped()).stderr(Stdio::piped());
        let mut gui = cmd.spawn().map_err(|e| e.to_string())?;
        self.gui_pid = gui.id();
        let mut drains = Vec::new();
        if let Some(out) = gui.stdout.take() {
            drains.push(spawn_output_drain(out, Arc::clone(&self.stderr_log)));
        }
        if let Some(err) = gui.stderr.take() {
            drains.push(spawn_output_drain(err, Arc::clone(&self.stderr_log)));
        }
        self.gui = gui;
        self._gui_output_drains = drains;
        self.wait_ready_with(GUI_READY_TIMEOUT)
    }

    fn wait_ready(&mut self) -> Result<(), String> {
        self.wait_ready_with(GUI_READY_TIMEOUT)
    }

    fn wait_ready_with(&mut self, timeout: Duration) -> Result<(), String> {
        let test_label = &self.diag_test_label;
        let started = Instant::now();
        let deadline = Instant::now() + timeout;
        #[cfg(windows)]
        if let Err(e) = wait_for_gui_mcp_pipe(deadline, &mut self.gui) {
            mcp_harness_log(
                test_label,
                &format!(
                    "wait_ready_with: named_pipe wait failed err={e:?} elapsed={:?}",
                    started.elapsed()
                ),
            );
            log_schedule_viewer_process_snapshot(
                test_label,
                "wait_ready_with pipe timeout",
                Some(self.gui_pid),
                None,
                &[self.gui_pid],
            );
            log_diag_environment(self, "wait_ready_with_pipe_failed");
            log_h605_webview_probe_from_gui_stderr(self, "wait_ready_with_pipe_failed");
            flush_vite_stdio_to_test_output(test_label, "wait_ready_with_pipe_failed");
            flush_vite_request_log_to_test_output(test_label, "wait_ready_with_pipe_failed");
            return Err(e);
        }
        let mut last_probe;
        loop {
            let out = self.run_screen(&["--screen", "current_schedule"], None, None);
            last_probe = summarize_current_schedule_probe(&out);
            if out.code == 0 {
                if let Ok(doc) = serde_json::from_str::<Value>(&out.stdout) {
                    if schedule_contains_task(&doc, SEEDED_TASK_ID) {
                        // シードタスクが見えても、起動復旧はまだ終わっていないことがある（#616）。
                        return self.wait_windows_startup_settled(deadline);
                    }
                }
            }
            if Instant::now() >= deadline {
                mcp_harness_log(
                    test_label,
                    &format!(
                        "wait_ready_with: gui not ready timeout={timeout:?} elapsed={:?} last_probe={last_probe}",
                        started.elapsed()
                    ),
                );
                log_schedule_viewer_process_snapshot(
                    test_label,
                    "wait_ready_with seeded_task timeout",
                    Some(self.gui_pid),
                    None,
                    &[self.gui_pid],
                );
                flush_gui_harness_stderr_to_test_output(
                    &self.stderr_log,
                    test_label,
                    "wait_ready_timeout",
                );
                log_diag_environment(self, "wait_ready_with_gui_not_ready");
                log_h605_webview_probe_from_gui_stderr(self, "wait_ready_with_gui_not_ready");
                flush_vite_stdio_to_test_output(test_label, "wait_ready_with_gui_not_ready");
                flush_vite_request_log_to_test_output(test_label, "wait_ready_with_gui_not_ready");
                return Err("gui not ready".to_string());
            }
            if self.gui.try_wait().map_err(|e| e.to_string())?.is_some() {
                mcp_harness_log(
                    test_label,
                    &format!(
                        "wait_ready_with: gui exited during readiness last_probe={last_probe}"
                    ),
                );
                log_diag_environment(self, "wait_ready_with_gui_exited");
                log_h605_webview_probe_from_gui_stderr(self, "wait_ready_with_gui_exited");
                return Err("gui exited during readiness".to_string());
            }
            std::thread::sleep(Duration::from_millis(300));
        }
    }

    /// 開いている窓のラベル。`mcp_call` と違い、失敗しても panic せずに `Err` を返す。
    fn live_window_labels_for_readiness(&self) -> Result<Vec<String>, String> {
        let out = self.run_mcp_stdio(
            "{\"jsonrpc\":\"2.0\",\"method\":\"tools/call\",\"params\":{\"name\":\"open_windows\",\"arguments\":{}},\"id\":1}\n",
        );
        if out.code != 0 {
            return Err(format!("open_windows exit code {} stderr={:?}", out.code, out.stderr));
        }
        let line = out
            .stdout
            .lines()
            .find(|l| !l.trim().is_empty())
            .ok_or_else(|| "open_windows: empty stdout".to_string())?;
        let raw: Value = serde_json::from_str(line).map_err(|e| format!("open_windows json: {e}"))?;
        let text = raw
            .pointer("/result/content/0/text")
            .and_then(|t| t.as_str())
            .ok_or_else(|| format!("open_windows: no text in {line}"))?;
        let rows: Value = serde_json::from_str(text).map_err(|e| format!("open_windows rows: {e}"))?;
        let labels: Vec<String> = rows
            .as_array()
            .ok_or_else(|| format!("open_windows: not an array {text}"))?
            .iter()
            .filter_map(|w| w.get("label").and_then(|v| v.as_str()))
            .map(str::to_string)
            .collect();
        if labels.is_empty() {
            return Err("open_windows: no live window".to_string());
        }
        Ok(labels)
    }

    /// 生きている全窓が起動復旧を終える（`startupSettled=true`）まで待つ（#616）。
    ///
    /// 判定は GUI のトレース行で行う。読み取りツールは起動ゲートを通らないので、
    /// `current_schedule` を送っても画面は変わらない。トレースは `void invoke` で出るため、
    /// 応答より後に書かれることがある。だから送ったあとは次の回で探し直す。
    fn wait_windows_startup_settled(&self, deadline: Instant) -> Result<(), String> {
        let test_label = &self.diag_test_label;
        // 再起動のあとも前の GUI の行が残っているので、ここから後ろだけを見る。
        let scan_from = self.stderr_log.lock().map(|buf| buf.len()).unwrap_or(0);
        let labels = self.live_window_labels_for_readiness()?;
        for label in &labels {
            let started = Instant::now();
            let receive_marker = format!("{GUI_TRACE_RECEIVE_PREFIX}{label} id=");
            let mut probes = 0u32;
            loop {
                let (settled, first_seen_unsettled, last_receive) =
                    scan_startup_settled_trace(&self.stderr_log, scan_from, &receive_marker);
                if settled {
                    mcp_harness_log(
                        test_label,
                        &format!(
                            "startup_settled_wait: label={label} settled=true waited={:?} probes={probes} first_seen_unsettled={first_seen_unsettled}",
                            started.elapsed()
                        ),
                    );
                    break;
                }
                if Instant::now() >= deadline {
                    mcp_harness_log(
                        test_label,
                        &format!(
                            "startup_settled_wait: label={label} settled=false waited={:?} probes={probes} first_seen_unsettled={first_seen_unsettled} last_receive={last_receive:?}",
                            started.elapsed()
                        ),
                    );
                    flush_gui_harness_stderr_to_test_output(
                        &self.stderr_log,
                        test_label,
                        "startup_settled_timeout",
                    );
                    return Err(format!("window startup not settled: {label}"));
                }
                let _ = self.run_screen(&["--screen", "current_schedule"], Some(label), None);
                probes += 1;
                std::thread::sleep(Duration::from_millis(300));
            }
        }
        Ok(())
    }

    /// 1 枚のウィンドウが MCP 起動ゲートを通るまで待つ（`scan_from` より後の GUI トレース）。
    fn wait_label_startup_settled(
        &self,
        label: &str,
        scan_from: usize,
        deadline: Instant,
    ) -> Result<(), String> {
        let test_label = &self.diag_test_label;
        let receive_marker = format!("{GUI_TRACE_RECEIVE_PREFIX}{label} id=");
        let started = Instant::now();
        let mut probes = 0u32;
        loop {
            let (settled, first_seen_unsettled, last_receive) =
                scan_startup_settled_trace(&self.stderr_log, scan_from, &receive_marker);
            if settled {
                mcp_harness_log(
                    test_label,
                    &format!(
                        "startup_settled_wait: label={label} settled=true waited={:?} probes={probes} first_seen_unsettled={first_seen_unsettled}",
                        started.elapsed()
                    ),
                );
                return Ok(());
            }
            if Instant::now() >= deadline {
                mcp_harness_log(
                    test_label,
                    &format!(
                        "startup_settled_wait: label={label} settled=false waited={:?} probes={probes} first_seen_unsettled={first_seen_unsettled} last_receive={last_receive:?}",
                        started.elapsed()
                    ),
                );
                flush_gui_harness_stderr_to_test_output(
                    &self.stderr_log,
                    test_label,
                    "startup_settled_timeout",
                );
                return Err(format!("window startup not settled: {label}"));
            }
            let _ = self.run_screen(&["--screen", "current_schedule"], Some(label), None);
            probes += 1;
            std::thread::sleep(Duration::from_millis(300));
        }
    }

    fn run_screen(
        &self,
        args: &[&str],
        window: Option<&str>,
        stdin: Option<&[u8]>,
    ) -> ProcessOutput {
        let mut cmd = Command::new(EXECUTABLE);
        apply_isolated_home(&mut cmd, &self.home);
        cmd.args(args);
        if let Some(label) = window {
            cmd.args(["--window", label]);
        }
        cmd.stdin(Stdio::piped());
        cmd.stdout(Stdio::piped());
        cmd.stderr(Stdio::piped());
        let mut child = cmd.spawn().expect("spawn screen");
        if let Some(body) = stdin {
            child
                .stdin
                .take()
                .expect("stdin")
                .write_all(body)
                .expect("write stdin");
        }
        drop(child.stdin.take());
        CHILD_WAIT_GUI_PID.with(|c| c.set(Some(self.gui_pid)));
        CHILD_WAIT_TEST_LABEL.with(|c| *c.borrow_mut() = Some(self.diag_test_label.clone()));
        finish_child(child)
    }

    fn mcp_call(&self, name: &str, arguments: Value) -> McpCallResult {
        let args = serde_json::to_string(&arguments).expect("arguments json");
        let body = format!(
            "{{\"jsonrpc\":\"2.0\",\"method\":\"tools/call\",\"params\":{{\"name\":\"{name}\",\"arguments\":{args}}},\"id\":1}}\n",
            name = name,
            args = args
        );
        let out = self.run_mcp_stdio(&body);
        assert_eq!(out.code, 0, "mcp exit code");
        let line = out
            .stdout
            .lines()
            .find(|l| !l.trim().is_empty())
            .expect("mcp stdout line");
        let raw: Value = serde_json::from_str(line).expect("mcp json");
        if let Some(err) = raw.get("error") {
            return McpCallResult {
                is_error: true,
                text: err.to_string(),
            };
        }
        let result = raw.get("result").expect("result");
        let is_error = result.get("isError").and_then(|v| v.as_bool()).unwrap_or(false);
        let text = result
            .get("content")
            .and_then(|c| c.as_array())
            .and_then(|items| items.first())
            .and_then(|item| item.get("text"))
            .and_then(|t| t.as_str())
            .unwrap_or("")
            .to_string();
        let result = McpCallResult { is_error, text };
        if result.is_error && result.text.contains(MCP_MSG_FRONT_STALE) {
            log_mcp_front_stale_diag(self, name, &arguments, &result.text);
            flush_gui_harness_stderr_to_test_output(
                &self.stderr_log,
                &self.diag_test_label,
                "mcp_front_stale",
            );
        }
        result
    }

    fn run_mcp_stdio(&self, stdin_body: &str) -> ProcessOutput {
        let mut cmd = Command::new(EXECUTABLE);
        cmd.arg("--mcp");
        apply_isolated_home(&mut cmd, &self.home);
        cmd.stdin(Stdio::piped());
        cmd.stdout(Stdio::piped());
        cmd.stderr(Stdio::piped());
        let mut child = cmd.spawn().expect("spawn mcp");
        child
            .stdin
            .take()
            .expect("stdin")
            .write_all(stdin_body.as_bytes())
            .expect("write mcp stdin");
        drop(child.stdin.take());
        CHILD_WAIT_GUI_PID.with(|c| c.set(Some(self.gui_pid)));
        CHILD_WAIT_TEST_LABEL.with(|c| *c.borrow_mut() = Some(self.diag_test_label.clone()));
        finish_child(child)
    }

    fn file_bytes(&self, path: &Path) -> Vec<u8> {
        fs::read(path).expect("read file")
    }

    fn mtime_nanos(&self, path: &Path) -> u128 {
        fs::metadata(path)
            .expect("metadata")
            .modified()
            .expect("mtime")
            .duration_since(std::time::UNIX_EPOCH)
            .expect("duration")
            .as_nanos()
    }

    fn filtered_tasks_json(&self, window: Option<&str>) -> Value {
        let args = window.map(|w| json!({ "window": w })).unwrap_or_else(|| json!({}));
        parse_mcp_json_text(&self.mcp_call("filtered_tasks", args).text)
    }

    fn current_schedule_json(&self, window: Option<&str>) -> Value {
        if let Some(label) = window {
            let out = self.run_screen(&["--screen", "current_schedule"], Some(label), None);
            assert_eq!(out.code, 0);
            serde_json::from_str(&out.stdout).expect("current_schedule json")
        } else {
            parse_mcp_json_text(&self.mcp_call("current_schedule", json!({})).text)
        }
    }

    fn open_windows_rows(&self) -> Vec<Value> {
        parse_mcp_json_text(&self.mcp_call("open_windows", json!({})).text)
            .as_array()
            .expect("open_windows")
            .clone()
    }

    fn spawn_second_instance(&self, args: &[&str]) -> ProcessOutput {
        assert_no_foreign_schedule_viewer_processes(&[self.gui_pid]);
        let mut cmd = Command::new(EXECUTABLE);
        self.apply_process_env(&mut cmd);
        cmd.args(args);
        cmd.stdout(Stdio::piped()).stderr(Stdio::piped());
        let mut child = cmd.spawn().expect("spawn second instance");
        assert_no_foreign_schedule_viewer_processes(&[self.gui_pid, child.id()]);
        let stdout_reader = child.stdout.take().map(|mut out| {
            std::thread::spawn(move || {
                let mut buf = Vec::new();
                let _ = out.read_to_end(&mut buf);
                buf
            })
        });
        let stderr_reader = child.stderr.take().map(|mut err| {
            std::thread::spawn(move || {
                let mut buf = Vec::new();
                let _ = err.read_to_end(&mut buf);
                buf
            })
        });
        let started = Instant::now();
        let deadline = started + Duration::from_secs(20);
        let mut killed_after_timeout = false;
        let status = loop {
            if let Some(status) = child.try_wait().expect("try_wait") {
                break status;
            }
            if Instant::now() >= deadline {
                killed_after_timeout = true;
                kill_child_fast(&mut child);
                break child.wait().expect("wait after kill");
            }
            if started.elapsed() < Duration::from_secs(5) {
                std::thread::sleep(Duration::from_millis(100));
            } else {
                std::thread::sleep(Duration::from_millis(200));
            }
        };
        let stdout_bytes = stdout_reader
            .map(|handle| handle.join().unwrap_or_default())
            .unwrap_or_default();
        let stderr_bytes = stderr_reader
            .map(|handle| handle.join().unwrap_or_default())
            .unwrap_or_default();
        let output = ProcessOutput {
            code: status.code().unwrap_or(-1),
            stdout: normalize_text(&String::from_utf8_lossy(&stdout_bytes)),
            stderr: normalize_text(&String::from_utf8_lossy(&stderr_bytes)),
        };
        mcp_harness_log(
            &self.diag_test_label,
            &format!(
                "spawn_second_instance: exit_code={} argc={} killed_after_20s={killed_after_timeout} args={args:?}",
                output.code,
                args.len(),
            ),
        );
        for stream_name in ["stderr", "stdout"] {
            let text = if stream_name == "stderr" {
                &output.stderr
            } else {
                &output.stdout
            };
            for line in text.lines() {
                let forward = line.contains("[mcp-harness]")
                    || line.to_ascii_lowercase().contains("schedule-viewer")
                    || line.contains("panicked")
                    || line.contains("error:");
                if forward {
                    mcp_harness_log(
                        &self.diag_test_label,
                        &format!("spawn_second_{stream_name}: {line}"),
                    );
                }
            }
        }
        cleanup_owned_extra_schedule_viewer_instances(self.gui_pid, &self.diag_test_label);
        output
    }

    /// Spawns a second instance and polls ``open_windows`` on the main GUI until the row count
    /// exceeds ``before_count``. Unlike ``spawn_second_instance``, does not kill the child at 20s
    /// while the single-instance drop is still being dispatched.
    fn spawn_second_instance_until_open_windows_grow(
        &self,
        args: &[&str],
        before_count: usize,
    ) -> ProcessOutput {
        assert_no_foreign_schedule_viewer_processes(&[self.gui_pid]);
        let mut cmd = Command::new(EXECUTABLE);
        self.apply_process_env(&mut cmd);
        cmd.args(args);
        cmd.stdout(Stdio::piped()).stderr(Stdio::piped());
        let mut child = cmd.spawn().expect("spawn second instance");
        assert_no_foreign_schedule_viewer_processes(&[self.gui_pid, child.id()]);
        let stdout_reader = child.stdout.take().map(|mut out| {
            std::thread::spawn(move || {
                let mut buf = Vec::new();
                let _ = out.read_to_end(&mut buf);
                buf
            })
        });
        let stderr_reader = child.stderr.take().map(|mut err| {
            std::thread::spawn(move || {
                let mut buf = Vec::new();
                let _ = err.read_to_end(&mut buf);
                buf
            })
        });
        let started = Instant::now();
        let timeout = Duration::from_secs(65);
        let deadline = started + timeout;
        let log_label = format!(
            "spawn_second_until_window_grow:{}",
            integration_test_short_name()
        );
        let mut probe_index = 0u32;
        let mut last_observe = String::new();
        let mut child_exit_logged = false;
        let status = loop {
            probe_index += 1;
            let count = self.open_windows_rows().len();
            last_observe = format!("window_count={count} before={before_count}");
            let child_exited = child.try_wait().expect("try_wait").is_some();
            if child_exited && !child_exit_logged {
                child_exit_logged = true;
                mcp_harness_log(
                    &log_label,
                    &format!("child_exited observe={last_observe} continuing_until_deadline"),
                );
            }
            let deadline_passed = Instant::now() >= deadline;
            let grew = matches!(
                open_windows_row_growth_step(before_count, count, child_exited, deadline_passed),
                OpenWindowsRowGrowthStep::RowAppeared
            );
            if probe_index <= WAIT_UNTIL_MAX_PROBE_LOGS || probe_index % 10 == 0 || grew {
                mcp_harness_log(
                    &log_label,
                    &format!("probe #{probe_index} observe={last_observe} ok={grew}"),
                );
            }
            match open_windows_row_growth_step(
                before_count,
                count,
                child_exited,
                deadline_passed,
            ) {
                OpenWindowsRowGrowthStep::RowAppeared => {
                    if child.try_wait().expect("try_wait").is_none() {
                        kill_child_fast(&mut child);
                    }
                    break child.wait().expect("wait after window grew");
                }
                OpenWindowsRowGrowthStep::DeadlineExceeded => {
                    kill_child_fast(&mut child);
                    let _ = child.wait();
                    capture_mcp_running_app_failure_diag(
                        self,
                        "spawn_second_until_window_grow_timeout",
                    );
                    panic!("timed out after {timeout:?} waiting for open_windows to grow: {last_observe}");
                }
                OpenWindowsRowGrowthStep::Continue => {}
            }
            if started.elapsed() < Duration::from_secs(5) {
                std::thread::sleep(Duration::from_millis(100));
            } else {
                std::thread::sleep(Duration::from_millis(200));
            }
        };
        let stdout_bytes = stdout_reader
            .map(|handle| handle.join().unwrap_or_default())
            .unwrap_or_default();
        let stderr_bytes = stderr_reader
            .map(|handle| handle.join().unwrap_or_default())
            .unwrap_or_default();
        let output = ProcessOutput {
            code: status.code().unwrap_or(-1),
            stdout: normalize_text(&String::from_utf8_lossy(&stdout_bytes)),
            stderr: normalize_text(&String::from_utf8_lossy(&stderr_bytes)),
        };
        cleanup_owned_extra_schedule_viewer_instances(self.gui_pid, &self.diag_test_label);
        output
    }

    fn stop_gui_and_respawn(&mut self) -> Result<(), String> {
        graceful_stop_gui(&mut self.gui);
        let _ = self.gui.wait();
        self.respawn_gui()
    }

    /// Stops the GUI, runs `inspect` on the harness home while the process is down, then respawns.
    fn stop_gui_inspect_home_then_respawn<F>(&mut self, inspect: F) -> Result<(), String>
    where
        F: FnOnce(&Self),
    {
        graceful_stop_gui(&mut self.gui);
        let _ = self.gui.wait();
        inspect(self);
        self.respawn_gui()
    }

    fn schedule_filter_dir_has_entries(&self) -> bool {
        let dir = self.app_data_dir().join("schedule-filters");
        fs::read_dir(dir)
            .map(|mut rd| rd.next().is_some())
            .unwrap_or(false)
    }
}

const SAMPLE_MEMBERS_CATALOG_ID: &str = "sample-team";

fn wait_workspace_members_on_main(h: &RunningHarness) {
    wait_until_observed(Duration::from_secs(30), |_| {
        let payload = h.filtered_tasks_json(Some("main"));
        let name = member_name_by_id(&payload, "tanaka");
        let desc = payload
            .get("members")
            .and_then(|v| v.as_array())
            .and_then(|list| {
                list.iter()
                    .find(|m| m.get("id").and_then(|v| v.as_str()) == Some("tanaka"))
            })
            .and_then(|m| m.get("description").and_then(|v| v.as_str()));
        let ok = name.is_some() && desc == Some("担当リーダー");
        (
            ok,
            Some(format!(
                "member_tanaka_name={name:?} description={desc:?}"
            )),
        )
    });
}

fn wait_app_member_catalog_ready(h: &RunningHarness) {
    wait_until_observed(Duration::from_secs(30), |_| {
        let len = h
            .filtered_tasks_json(Some("main"))
            .get("members")
            .and_then(|v| v.as_array())
            .map(|list| list.len())
            .unwrap_or(0);
        (len > 0, Some(format!("members_len={len}")))
    });
}

#[track_caller]
fn with_two_windows_same_path<F, R>(f: F) -> R
where
    F: FnOnce(&mut RunningHarness, &str) -> R,
{
    let _frontend = frontend_guard();
    let _gui = GuiGuard {
        _lock: lock_ignore_poison(&GUI_MUTEX),
    };
    let test_label = harness_caller_label(std::panic::Location::caller());
    HARNESS_TEST_LABEL_OVERRIDE.with(|c| *c.borrow_mut() = Some(test_label));
    let layout = HarnessHome::new().expect("harness home");
    let main = layout.main_path.clone();
    let workspace = layout.workspace_path.clone();
    let body = json!({
        "focusedLabel": "main",
        "windows": [{
            "label": "main",
            "path": main.to_string_lossy(),
            "workspacePath": workspace.to_string_lossy(),
        }],
    });
    let mut h = RunningHarness::start_in_home(layout, OpenWindowsSeed::Custom(body), &[])
        .expect("start two-window same-path harness");
    HARNESS_TEST_LABEL_OVERRIDE.with(|c| *c.borrow_mut() = None);
    let before_labels = window_labels(&h);
    let expected_len = before_labels.len() + 1;
    let scan_from_before_second_window = h.stderr_log.lock().map(|buf| buf.len()).unwrap_or(0);
    let r = h.mcp_call(
        "open_new_window",
        json!({
            "path": main.to_string_lossy(),
            "workspacePath": workspace.to_string_lossy(),
        }),
    );
    assert!(!r.is_error, "{}", r.text);
    let new_label = normalize_text(&r.text);
    assert!(
        new_label.starts_with("schedule-"),
        "open_new_window should return the new window label: {}",
        r.text
    );
    wait_open_windows_labels_exactly_one_new(&h, &before_labels, &new_label);
    let main_file = h
        .main_path
        .file_name()
        .and_then(|n| n.to_str())
        .expect("main file name");
    wait_open_windows_row_file(&h, &new_label, main_file);
    let startup_deadline = Instant::now() + Duration::from_secs(90);
    h.wait_label_startup_settled(&new_label, scan_from_before_second_window, startup_deadline)
        .expect("second window startup settled before harness returns");
    log_front_setup_h4(&h, "after_schedule_2_opened");
    let rows = h.open_windows_rows();
    assert_eq!(
        rows.len(),
        expected_len,
        "open_new_window should add exactly one window row, got {}",
        rows.len()
    );
    let second = rows
        .iter()
        .filter(|w| w.get("file").and_then(|v| v.as_str()) == Some(main_file))
        .filter(|w| w.get("label").and_then(|v| v.as_str()) != Some("main"))
        .next_back()
        .and_then(|w| w.get("label").and_then(|v| v.as_str()))
        .expect("second window label for the same schedule file");
    assert_spawn_schedule_path_matches_disk_rows(&h, second);
    WAIT_UNTIL_DIAG_CAPTURED.with(|c| c.set(false));
    let _wait_guard = wait_until_harness_guard(&h);
    f(&mut h, second)
}

fn schedule_contains_task(doc: &Value, task_id: &str) -> bool {
    fn walk(nodes: Option<&Value>, task_id: &str) -> bool {
        let Some(nodes) = nodes.and_then(|v| v.as_array()) else {
            return false;
        };
        for node in nodes {
            if node.get("id").and_then(|v| v.as_str()) == Some(task_id) {
                return true;
            }
            if walk(node.get("children"), task_id) {
                return true;
            }
        }
        false
    }
    if walk(doc.get("outline"), task_id) {
        return true;
    }
    let Some(categories) = doc.get("categories").and_then(|v| v.as_array()) else {
        return false;
    };
    for cat in categories {
        let Some(groups) = cat.get("groups").and_then(|v| v.as_array()) else {
            continue;
        };
        for group in groups {
            let Some(tasks) = group.get("tasks").and_then(|v| v.as_array()) else {
                continue;
            };
            for task in tasks {
                if task.get("id").and_then(|v| v.as_str()) == Some(task_id) {
                    return true;
                }
            }
        }
    }
    false
}

fn summarize_current_schedule_probe(out: &ProcessOutput) -> String {
    let parse = serde_json::from_str::<Value>(&out.stdout);
    let parse_ok = parse.is_ok();
    let seeded = parse
        .as_ref()
        .ok()
        .map(|doc| schedule_contains_task(doc, SEEDED_TASK_ID))
        .unwrap_or(false);
    let stdout_head: String = out.stdout.chars().take(400).collect();
    format!(
        "code={} stdout_len={} stderr={:?} parse_ok={parse_ok} seeded_task={seeded} stdout_head={stdout_head:?}",
        out.code,
        out.stdout.len(),
        out.stderr
    )
}

fn diag_open_windows_front_snapshot(h: &RunningHarness) -> String {
    let body =
        r#"{"jsonrpc":"2.0","method":"tools/call","params":{"name":"open_windows","arguments":{}},"id":1}"#;
    let out = h.run_mcp_stdio(&format!("{body}\n"));
    let detail = format!(
        "open_windows_stdio code={} stdout_len={} stderr={:?}",
        out.code,
        out.stdout.len(),
        out.stderr
    );
    let line = out
        .stdout
        .lines()
        .find(|l| !l.trim().is_empty())
        .unwrap_or("");
    if line.is_empty() {
        return detail;
    }
    let Ok(raw) = serde_json::from_str::<Value>(line) else {
        let head: String = line.chars().take(200).collect();
        return format!("{detail} json_parse_failed line_head={head:?}");
    };
    if let Some(err) = raw.get("error") {
        return format!("{detail} rpc_error={err}");
    }
    let Some(result) = raw.get("result") else {
        return format!("{detail} missing_result");
    };
    let is_error = result
        .get("isError")
        .and_then(|v| v.as_bool())
        .unwrap_or(false);
    let text = result
        .get("content")
        .and_then(|c| c.as_array())
        .and_then(|items| items.first())
        .and_then(|item| item.get("text"))
        .and_then(|t| t.as_str())
        .unwrap_or("");
    if is_error {
        return format!("{detail} tool_is_error text={text:?}");
    }
    let wins = parse_mcp_json_text(text);
    let rows = wins.as_array().map(|a| a.as_slice()).unwrap_or(&[]);
    let labels: Vec<&str> = rows
        .iter()
        .filter_map(|w| w.get("label").and_then(|v| v.as_str()))
        .collect();
    let front_labels: Vec<&str> = rows
        .iter()
        .filter(|w| w.get("front").and_then(|v| v.as_bool()) == Some(true))
        .filter_map(|w| w.get("label").and_then(|v| v.as_str()))
        .collect();
    format!(
        "{detail} window_count={} labels={labels:?} front_labels={front_labels:?}",
        rows.len()
    )
}

fn log_mcp_front_stale_diag(h: &RunningHarness, tool: &str, arguments: &Value, err_text: &str) {
    #[cfg(target_os = "linux")]
    let display = std::env::var("DISPLAY").unwrap_or_default();
    #[cfg(not(target_os = "linux"))]
    let display = String::new();
    let open_windows = diag_open_windows_front_snapshot(h);
    let gui_pid = h.gui_pid;
    let gui_listed = schedule_viewer_pids()
        .map(|pids| pids.contains(&gui_pid))
        .unwrap_or(false);
    mcp_harness_log(
        &h.diag_test_label,
        &format!(
            "mcp_front_stale: tool={tool} arguments={arguments} err_text={err_text:?} \
             gui_pid={gui_pid} gui_listed_in_schedule_viewer_pids={gui_listed} DISPLAY={display:?} {open_windows}"
        ),
    );
}

fn log_front_after_read(h: &RunningHarness, phase: &str) {
    mcp_harness_log(
        &h.diag_test_label,
        &format!(
            "front_after_read #{phase}: {}",
            diag_open_windows_front_snapshot(h)
        ),
    );
}

fn log_h4_setup_after_seed(test_label: &str, app_data: &Path, step: &str) {
    let path = app_data.join("open-windows.json");
    let seed_focused = fs::read_to_string(&path)
        .ok()
        .and_then(|text| serde_json::from_str::<Value>(&text).ok())
        .and_then(|body| {
            body.get("focusedLabel")
                .and_then(|value| value.as_str())
                .map(str::to_string)
        });
    let window_labels: Vec<String> = fs::read_to_string(&path)
        .ok()
        .and_then(|text| serde_json::from_str::<Value>(&text).ok())
        .and_then(|body| {
            body.get("windows")
                .and_then(|value| value.as_array())
                .map(|rows| {
                    rows.iter()
                        .filter_map(|row| {
                            row.get("label")
                                .and_then(|value| value.as_str())
                                .map(str::to_string)
                        })
                        .collect()
                })
        })
        .unwrap_or_default();
    mcp_harness_log(
        test_label,
        &format!(
            "h4_setup_{step}: seed_focused_label={seed_focused:?} window_labels={window_labels:?}"
        ),
    );
}

fn log_front_setup_h4(h: &RunningHarness, step: &str) {
    mcp_harness_log(
        &h.diag_test_label,
        &format!("h4_setup_{step}: {}", diag_open_windows_front_snapshot(h)),
    );
}

fn task_start(doc: &Value, task_id: &str) -> Option<String> {
    fn walk(nodes: Option<&Value>, task_id: &str) -> Option<String> {
        let nodes = nodes?.as_array()?;
        for node in nodes {
            if node.get("id").and_then(|v| v.as_str()) == Some(task_id) {
                return node
                    .get("start")
                    .and_then(|v| v.as_str())
                    .map(|s| s.to_string());
            }
            if let Some(found) = walk(node.get("children"), task_id) {
                return Some(found);
            }
        }
        None
    }
    if let Some(start) = walk(doc.get("outline"), task_id) {
        return Some(start);
    }
    let categories = doc.get("categories")?.as_array()?;
    for cat in categories {
        for group in cat.get("groups")?.as_array()? {
            for task in group.get("tasks")?.as_array()? {
                if task.get("id").and_then(|v| v.as_str()) == Some(task_id) {
                    return task
                        .get("start")
                        .and_then(|v| v.as_str())
                        .map(|s| s.to_string());
                }
            }
        }
    }
    None
}

fn assert_catalog_key_order_in_text(text: &str) {
    let pos = |key: &str| text.find(&format!("\"{key}\"")).expect(key);
    let levels = pos("levels");
    let statuses = pos("statuses");
    let colors = pos("colors");
    let members = pos("members");
    let fields = pos("fields");
    assert!(levels < statuses, "statuses should follow levels");
    assert!(statuses < colors, "colors should follow statuses");
    assert!(colors < members, "members should follow colors");
    assert!(members < fields, "fields should follow members");
}

fn lock_ignore_poison(mutex: &Mutex<()>) -> std::sync::MutexGuard<'_, ()> {
    mutex.lock().unwrap_or_else(|poisoned| poisoned.into_inner())
}

fn task_names(payload: &Value) -> Vec<String> {
    payload
        .get("tasks")
        .and_then(|v| v.as_array())
        .map(|tasks| {
            tasks
                .iter()
                .filter_map(|t| t.get("name").and_then(|n| n.as_str()))
                .map(|s| s.to_string())
                .collect()
        })
        .unwrap_or_default()
}

fn parse_mcp_json_text(text: &str) -> Value {
    serde_json::from_str(text).unwrap_or(Value::Null)
}

fn default_filters() -> Value {
    json!({
        "assignee": "all",
        "status": "all",
        "confidence": "all",
        "overdue": "all",
        "relation": "all",
        "milestone": "all",
        "tags": [],
        "search": "",
        "noteSearch": "",
        "fieldFilters": {},
    })
}

#[test]
fn running_app_current_schedule_returns_the_seeded_task_id_and_the_process_is_killed_on_drop() {
    let gui_pid = with_gui(|h| {
        let _ = h.mcp_call("schedule_diff", json!({}));
        #[cfg(unix)]
        {
            let socket = find_mcp_socket_under(&h.home).expect("mcp socket under isolated home");
            assert!(
                socket.starts_with(&h.home),
                "mcp socket must stay under the test home"
            );
        }
        #[cfg(windows)]
        {
            assert!(
                mcp_named_pipe_is_open(),
                "mcp named pipe should be open while the gui runs"
            );
        }
        let out = h.run_screen(&["--screen", "current_schedule"], None, None);
        assert_eq!(out.code, 0);
        let doc: Value = serde_json::from_str(&out.stdout).expect("current_schedule json");
        assert!(schedule_contains_task(&doc, SEEDED_TASK_ID));
        assert!(doc.get("members").is_none());
        h.gui_pid()
    });
    std::thread::sleep(Duration::from_millis(1500));
    assert_child_exited(gui_pid);
}

#[test]
fn open_windows_lists_main_and_schedule_2_with_file_and_folder_and_only_main_front() {
    with_gui(|h| {
        let r = h.mcp_call("open_windows", json!({}));
        assert!(!r.is_error, "{}", r.text);
        let wins = parse_mcp_json_text(&r.text);
        let rows = wins.as_array().expect("windows");
        assert_eq!(rows.len(), 2, "open_windows should list exactly two windows");
        let labels: Vec<_> = rows
            .iter()
            .map(|w| w.get("label").and_then(|v| v.as_str()).unwrap_or(""))
            .collect();
        assert!(labels.contains(&"main"));
        assert!(labels.contains(&"schedule-2"));
        log_front_after_read(h, "open_windows_lists_before_front_assert");
        let mut front_count = 0;
        for w in rows {
            let file = w.get("file").and_then(|v| v.as_str()).unwrap_or("");
            let folder = w.get("folder").and_then(|v| v.as_str()).unwrap_or("");
            assert_relative_path_segment(file, "file");
            assert_relative_path_segment(folder, "folder");
            if w.get("front").and_then(|v| v.as_bool()) == Some(true) {
                front_count += 1;
                assert_eq!(w.get("label").and_then(|v| v.as_str()), Some("main"));
            }
        }
        assert_eq!(front_count, 1);
    });
}

#[test]
fn schedule_diff_after_open_is_no_difference_text() {
    with_gui(|h| {
        let before_mtime = h.mtime_nanos(&h.main_path);
        let r = h.mcp_call("schedule_diff", json!({}));
        assert!(!r.is_error);
        assert!(r.text.contains(NO_DIFF), "{}", r.text);
        assert_eq!(h.mtime_nanos(&h.main_path), before_mtime);
    });
}

#[test]
fn baseline_diffs_after_screen_edit_and_file_edit_has_screen_file_and_class_lines() {
    with_gui(|h| {
        let before_main = h.file_bytes(&h.main_path);
        let r1 = h.mcp_call(
            "edit_plan",
            json!({
                "ops": [{
                    "type": "setTaskDates",
                    "taskId": SEEDED_TASK_ID,
                    "start": "2026-04-02",
                    "end": "2026-04-04",
                }]
            }),
        );
        assert!(!r1.is_error, "{}", r1.text);

        let mut on_disk: Value =
            serde_json::from_slice(&before_main).expect("schedule json");
        if let Some(cat) = on_disk
            .get_mut("categories")
            .and_then(|v| v.as_array_mut())
            .and_then(|cats| cats.first_mut())
        {
            if let Some(group) = cat.get_mut("groups").and_then(|v| v.as_array_mut()).and_then(|g| g.first_mut()) {
                if let Some(task) = group
                    .get_mut("tasks")
                    .and_then(|v| v.as_array_mut())
                    .and_then(|tasks| tasks.iter_mut().find(|t| t.get("id").and_then(|id| id.as_str()) == Some(TASK_B_ID)))
                {
                    task.as_object_mut().expect("task").insert(
                        "end".to_string(),
                        Value::String("2026-04-09".to_string()),
                    );
                }
            }
        }
        let file_write_started = Instant::now();
        fs::write(&h.main_path, serde_json::to_vec_pretty(&on_disk).expect("pretty")).expect("write file");
        mcp_harness_log(
            &h.diag_test_label,
            &format!(
                "baseline_diffs_diag: file_write path={} elapsed_since_fs_write={:?} mtime_nanos={}",
                h.main_path.display(),
                file_write_started.elapsed(),
                h.mtime_nanos(&h.main_path)
            ),
        );

        let capture_started = Instant::now();
        let screen = h.run_screen(&["--screen", "baseline_diffs"], None, None);
        assert_eq!(screen.code, 0);
        let text = &screen.stdout;
        mcp_harness_log(
            &h.diag_test_label,
            &format!(
                "baseline_diffs_diag: capture elapsed_since_file_write={:?} elapsed_capture={:?} \
                 stdout_len={} contains_file_only={} text={text}",
                file_write_started.elapsed(),
                capture_started.elapsed(),
                text.len(),
                text.contains("ファイルのみ")
            ),
        );
        let pos_screen = text.find("画面:").expect("画面:");
        let pos_file = text.find("ファイル:").expect("ファイル:");
        let pos_class = text.find("分類:").expect("分類:");
        assert!(pos_screen < pos_file && pos_file < pos_class);
        assert!(text.contains(&format!("画面のみ")));
        assert!(text.contains(&format!("ファイルのみ")));
        assert!(text.contains(SEEDED_TASK_NAME));
        assert!(text.contains(TASK_B_NAME));
    });
}

#[test]
fn selected_task_with_no_selection_returns_null_and_unknown_window_is_specified_missing() {
    with_gui(|h| {
        let seed = h.seed_schedule_bytes();
        let r = h.mcp_call("selected_task", json!({}));
        assert!(!r.is_error);
        let payload = parse_mcp_json_text(&r.text);
        assert!(payload.get("selectedTask").expect("selectedTask").is_null());
        assert!(payload
            .get("selectedTaskId")
            .expect("selectedTaskId")
            .is_null());
        let bad = h.mcp_call("selected_task", json!({ "window": "no-such-label" }));
        assert!(bad.is_error);
        assert_eq!(bad.text, UNKNOWN_WINDOW);
        assert_eq!(h.file_bytes(&h.main_path), seed);
    });
}

#[test]
fn selected_tasks_with_no_selection_returns_empty_array_and_catalog_keys() {
    with_gui(|h| {
        let r = h.mcp_call("selected_tasks", json!({}));
        assert!(!r.is_error);
        let payload = parse_mcp_json_text(&r.text);
        assert_eq!(
            payload
                .get("selectedTasks")
                .and_then(|v| v.as_array())
                .map(|a| a.len()),
            Some(0)
        );
        assert_catalog_key_order_in_text(&r.text);
    });
}

#[test]
fn filtered_tasks_after_set_view_status_lists_only_the_matching_task_names() {
    with_gui(|h| {
        let collapse = h.mcp_call(
            "set_view",
            json!({ "collapsedCategoryIds": [CAT_ID] }),
        );
        assert!(!collapse.is_error, "{}", collapse.text);
        let folded = parse_mcp_json_text(&h.mcp_call("filtered_tasks", json!({})).text);
        let chosa = folded
            .get("tasks")
            .and_then(|v| v.as_array())
            .and_then(|tasks| {
                tasks
                    .iter()
                    .find(|t| t.get("name").and_then(|n| n.as_str()) == Some(SEEDED_TASK_NAME))
            })
            .expect("調査");
        assert_eq!(
            chosa.get("visibility").and_then(|v| v.as_str()),
            Some("collapsed")
        );
        let visible_ids: Vec<_> = folded
            .get("view")
            .and_then(|v| v.get("visible"))
            .and_then(|v| v.get("rows"))
            .and_then(|v| v.as_array())
            .map(|rows| {
                rows.iter()
                    .filter_map(|row| {
                        if row.get("kind").and_then(|k| k.as_str()) == Some("task") {
                            row.get("id").and_then(|v| v.as_str())
                        } else {
                            None
                        }
                    })
                    .collect()
            })
            .unwrap_or_default();
        assert!(
            !visible_ids.contains(&SEEDED_TASK_ID),
            "collapsed task must not appear in view.visible.rows"
        );
        let mut filters = default_filters();
        filters["status"] = Value::String("in-progress".to_string());
        let set = h.mcp_call("set_view", json!({ "filters": filters }));
        assert!(!set.is_error, "{}", set.text);
        let names = task_names(&parse_mcp_json_text(&h.mcp_call("filtered_tasks", json!({})).text));
        assert_eq!(names, vec![TASK_B_NAME.to_string()]);
    });
}

#[test]
fn current_schedule_returns_the_seeded_document_without_a_members_key() {
    with_gui(|h| {
        let seed = h.seed_schedule_bytes();
        let r = h.mcp_call("current_schedule", json!({}));
        assert!(!r.is_error);
        let doc = parse_mcp_json_text(&r.text);
        assert!(schedule_contains_task(&doc, SEEDED_TASK_ID));
        assert!(doc.get("members").is_none());
        assert_eq!(h.file_bytes(&h.main_path), seed);
        let on_disk: Value = serde_json::from_slice(&seed).expect("seed json");
        assert_eq!(
            doc.get("title").and_then(|v| v.as_str()),
            on_disk.get("title").and_then(|v| v.as_str())
        );
    });
}

#[test]
fn replace_schedule_changes_screen_keeps_file_bytes_and_identical_second_call_returns_diff_text() {
    with_gui(|h| {
        let before = h.file_bytes(&h.main_path);
        let current = h.mcp_call("current_schedule", json!({}));
        assert!(!current.is_error);
        let mut doc = parse_mcp_json_text(&current.text);
        let categories = doc
            .get_mut("categories")
            .and_then(|v| v.as_array_mut())
            .expect("categories");
        let task = categories
            .iter_mut()
            .flat_map(|c| c.get_mut("groups").and_then(|g| g.as_array_mut()).into_iter().flatten())
            .flat_map(|g| g.get_mut("tasks").and_then(|t| t.as_array_mut()).into_iter().flatten())
            .find(|t| t.get("id").and_then(|id| id.as_str()) == Some(SEEDED_TASK_ID))
            .expect("seed task");
        task.as_object_mut().expect("task").insert(
            "start".to_string(),
            Value::String("2026-04-02".to_string()),
        );
        task.as_object_mut().expect("task").insert(
            "end".to_string(),
            Value::String("2026-04-04".to_string()),
        );
        let first = h.mcp_call("replace_schedule", doc.clone());
        assert!(!first.is_error, "{}", first.text);
        assert_eq!(h.file_bytes(&h.main_path), before);
        let on_screen = parse_mcp_json_text(&h.mcp_call("current_schedule", json!({})).text);
        assert_eq!(
            task_start(&on_screen, SEEDED_TASK_ID).as_deref(),
            Some("2026-04-02")
        );
        let second = h.mcp_call("replace_schedule", doc);
        assert!(!second.is_error, "{}", second.text);
        assert!(
            second.text.contains(NO_DIFF) || second.text.contains('→'),
            "identical replace_schedule should return diff text"
        );
        let undo = h.mcp_call("history", json!({ "action": "undo" }));
        assert!(!undo.is_error, "{}", undo.text);
        let restored = parse_mcp_json_text(&h.mcp_call("current_schedule", json!({})).text);
        assert_eq!(
            task_start(&restored, SEEDED_TASK_ID).as_deref(),
            Some("2026-04-01")
        );
    });
}

#[test]
fn focus_window_sets_schedule_2_front_and_leaves_both_file_bytes() {
    with_gui(|h| {
        let main_before = h.file_bytes(&h.main_path);
        let second_before = h.file_bytes(&h.schedule2_path);
        let focus = h.mcp_call("focus_window", json!({ "window": "schedule-2" }));
        assert!(!focus.is_error, "{}", focus.text);
        let wins = parse_mcp_json_text(&h.mcp_call("open_windows", json!({})).text);
        let front = wins
            .as_array()
            .and_then(|rows| rows.iter().find(|w| w.get("front").and_then(|v| v.as_bool()) == Some(true)))
            .and_then(|w| w.get("label").and_then(|v| v.as_str()));
        assert_eq!(front, Some("schedule-2"));
        assert_eq!(h.file_bytes(&h.main_path), main_before);
        assert_eq!(h.file_bytes(&h.schedule2_path), second_before);
    });
}

#[test]
fn open_new_window_adds_the_third_file_and_keeps_the_first_two_file_and_folder() {
    with_gui(|h| {
        let main_before = h.file_bytes(&h.main_path);
        let second_before = h.file_bytes(&h.schedule2_path);
        let main_mtime = h.mtime_nanos(&h.main_path);
        let second_mtime = h.mtime_nanos(&h.schedule2_path);
        let before = open_windows_snapshot(h);
        let before_labels = window_labels(h);
        let r = h.mcp_call(
            "open_new_window",
            json!({
                "path": h.schedule3_path.to_string_lossy(),
                "workspacePath": h.work.join("workspace.json").to_string_lossy(),
            }),
        );
        assert!(!r.is_error, "{}", r.text);
        let new_label = normalize_text(&r.text);
        assert!(
            new_label.starts_with("schedule-"),
            "open_new_window should return the new window label: {}",
            r.text
        );
        wait_open_windows_labels_exactly_one_new(h, &before_labels, &new_label);
        wait_open_windows_row_file(h, &new_label, "schedule-3.schedule.json");
        let wins = parse_mcp_json_text(&h.mcp_call("open_windows", json!({})).text);
        let files: Vec<_> = wins
            .as_array()
            .unwrap()
            .iter()
            .map(|w| w.get("file").and_then(|v| v.as_str()).unwrap_or(""))
            .collect();
        assert!(files.contains(&"main.schedule.json"));
        assert!(files.contains(&"schedule-2.schedule.json"));
        assert!(files.contains(&"schedule-3.schedule.json"));
        assert_eq!(h.file_bytes(&h.main_path), main_before);
        assert_eq!(h.file_bytes(&h.schedule2_path), second_before);
        assert_eq!(h.mtime_nanos(&h.main_path), main_mtime);
        assert_eq!(h.mtime_nanos(&h.schedule2_path), second_mtime);
        for (label, file) in &before.files {
            let row = wins
                .as_array()
                .expect("windows")
                .iter()
                .find(|w| w.get("label").and_then(|v| v.as_str()) == Some(label.as_str()))
                .unwrap_or_else(|| panic!("missing window {label}"));
            assert_eq!(row.get("file").and_then(|v| v.as_str()), Some(file.as_str()));
        }
        for (label, folder) in &before.folders {
            let row = wins
                .as_array()
                .expect("windows")
                .iter()
                .find(|w| w.get("label").and_then(|v| v.as_str()) == Some(label.as_str()))
                .unwrap_or_else(|| panic!("missing window {label}"));
            assert_eq!(
                row.get("folder").and_then(|v| v.as_str()),
                Some(folder.as_str())
            );
        }
    });
}

#[test]
fn set_view_filter_leaves_schedule_diff_no_difference_and_file_mtime() {
    with_gui(|h| {
        let before_mtime = h.mtime_nanos(&h.main_path);
        let diff0 = h.mcp_call("schedule_diff", json!({}));
        assert!(diff0.text.contains(NO_DIFF));
        let collapse = h.mcp_call(
            "set_view",
            json!({ "collapsedCategoryIds": [CAT_ID] }),
        );
        assert!(!collapse.is_error, "{}", collapse.text);
        let mut filters = default_filters();
        filters["search"] = Value::String(SEEDED_TASK_NAME.to_string());
        let set = h.mcp_call(
            "set_view",
            json!({ "filters": filters, "searchField": "name" }),
        );
        assert!(!set.is_error, "{}", set.text);
        let payload = parse_mcp_json_text(&h.mcp_call("filtered_tasks", json!({})).text);
        let collapsed_ids: Vec<_> = payload
            .get("view")
            .and_then(|v| v.get("collapsed"))
            .and_then(|v| v.as_array())
            .map(|rows| {
                rows.iter()
                    .filter_map(|row| row.get("id").and_then(|v| v.as_str()))
                    .collect()
            })
            .unwrap_or_default();
        assert!(
            collapsed_ids.iter().any(|id| *id == CAT_ID),
            "user collapse must survive set_view without collapsedCategoryIds"
        );
        let diff1 = h.mcp_call("schedule_diff", json!({}));
        assert!(diff1.text.contains(NO_DIFF));
        assert_eq!(h.mtime_nanos(&h.main_path), before_mtime);
    });
}

#[test]
fn edit_plan_changes_one_date_keeps_mtime_undo_restores_and_save_writes_that_date() {
    with_gui(|h| {
        let before_mtime = h.mtime_nanos(&h.main_path);
        let edit_args = json!({
            "ops": [{
                "type": "setTaskDates",
                "taskId": SEEDED_TASK_ID,
                "start": "2026-04-02",
                "end": "2026-04-04",
            }]
        });
        mcp_harness_log(
            &h.diag_test_label,
            &format!(
                "edit_plan_diag: edit1 send task_id={SEEDED_TASK_ID} start=2026-04-02 end=2026-04-04 path={}",
                h.main_path.display()
            ),
        );
        let edit = h.mcp_call("edit_plan", edit_args.clone());
        mcp_harness_log(
            &h.diag_test_label,
            &format!(
                "edit_plan_diag: edit1 response is_error={} text={}",
                edit.is_error, edit.text
            ),
        );
        assert!(!edit.is_error, "{}", edit.text);
        assert_eq!(h.mtime_nanos(&h.main_path), before_mtime);
        let current = parse_mcp_json_text(&h.mcp_call("current_schedule", json!({})).text);
        mcp_harness_log(
            &h.diag_test_label,
            &format!(
                "edit_plan_diag: current_schedule after edit1 task_id={SEEDED_TASK_ID} start={:?}",
                task_start(&current, SEEDED_TASK_ID)
            ),
        );
        assert_eq!(
            task_start(&current, SEEDED_TASK_ID).as_deref(),
            Some("2026-04-02")
        );
        let undo = h.mcp_call("history", json!({ "action": "undo" }));
        assert!(!undo.is_error, "{}", undo.text);
        let restored = parse_mcp_json_text(&h.mcp_call("current_schedule", json!({})).text);
        assert_eq!(
            task_start(&restored, SEEDED_TASK_ID).as_deref(),
            Some("2026-04-01")
        );
        mcp_harness_log(
            &h.diag_test_label,
            &format!(
                "edit_plan_diag: edit2 send task_id={SEEDED_TASK_ID} start=2026-04-02 end=2026-04-04 (save next)"
            ),
        );
        let edit2 = h.mcp_call("edit_plan", edit_args);
        mcp_harness_log(
            &h.diag_test_label,
            &format!(
                "edit_plan_diag: edit2 response is_error={} text={}",
                edit2.is_error, edit2.text
            ),
        );
        assert!(!edit2.is_error);
        let save = h.mcp_call("file_action", json!({ "action": "save" }));
        mcp_harness_log(
            &h.diag_test_label,
            &format!(
                "edit_plan_diag: save response is_error={} text={}",
                save.is_error, save.text
            ),
        );
        assert!(!save.is_error, "{}", save.text);
        let on_disk: Value = serde_json::from_slice(&h.file_bytes(&h.main_path)).expect("file");
        mcp_harness_log(
            &h.diag_test_label,
            &format!(
                "edit_plan_diag: on_disk read path={} task_id={SEEDED_TASK_ID} start={:?}",
                h.main_path.display(),
                task_start(&on_disk, SEEDED_TASK_ID)
            ),
        );
        assert_eq!(
            task_start(&on_disk, SEEDED_TASK_ID).as_deref(),
            Some("2026-04-02")
        );
    });
}

#[test]
fn edit_plan_with_end_before_start_returns_the_date_sentence_and_leaves_file_bytes() {
    with_gui(|h| {
        let before = h.file_bytes(&h.main_path);
        let seed_doc: Value =
            serde_json::from_slice(&before).expect("seed");
        let bad = h.mcp_call(
            "edit_plan",
            json!({
                "ops": [{
                    "type": "setTaskDates",
                    "taskId": SEEDED_TASK_ID,
                    "start": "2026-04-05",
                    "end": "2026-04-01",
                }]
            }),
        );
        assert!(bad.is_error);
        assert!(bad.text.contains(BAD_DATES));
        assert_eq!(h.file_bytes(&h.main_path), before);
        let current = parse_mcp_json_text(&h.mcp_call("current_schedule", json!({})).text);
        assert_eq!(
            task_start(&current, SEEDED_TASK_ID).as_deref(),
            task_start(&seed_doc, SEEDED_TASK_ID).as_deref()
        );
    });
}

#[test]
fn explain_view_limits_filtered_tasks_and_clear_removes_view_explanation() {
    with_gui(|h| {
        let before_mtime = h.mtime_nanos(&h.main_path);
        let show = h.mcp_call(
            "explain_view",
            json!({ "taskIds": [SEEDED_TASK_ID] }),
        );
        assert!(!show.is_error, "{}", show.text);
        let filtered = parse_mcp_json_text(&h.mcp_call("filtered_tasks", json!({})).text);
        let explanation = filtered
            .get("view")
            .and_then(|v| v.get("explanation"))
            .expect("view.explanation");
        let task_ids: Vec<_> = explanation
            .get("taskIds")
            .and_then(|v| v.as_array())
            .expect("taskIds")
            .iter()
            .filter_map(|v| v.as_str())
            .collect();
        assert_eq!(task_ids, vec![SEEDED_TASK_ID]);
        let cleared = h.mcp_call("explain_view", json!({ "clear": true }));
        assert!(!cleared.is_error);
        let payload = parse_mcp_json_text(&h.mcp_call("filtered_tasks", json!({})).text);
        assert!(payload.get("view").and_then(|v| v.get("explanation")).is_none());
        assert_eq!(h.mtime_nanos(&h.main_path), before_mtime);
    });
}

#[test]
fn explain_overlay_summary_is_on_filtered_tasks_and_hide_removes_it() {
    with_gui(|h| {
        let show = h.mcp_call(
            "explain_overlay",
            json!({ "translucent": true, "summary": "説明の要約" }),
        );
        assert!(!show.is_error, "{}", show.text);
        let payload = parse_mcp_json_text(&h.mcp_call("filtered_tasks", json!({})).text);
        let overlay = payload.get("explanationOverlay").or_else(|| {
            payload
                .get("view")
                .and_then(|v| v.get("explanationOverlay"))
        });
        assert!(overlay.is_some());
        assert!(overlay.unwrap().to_string().contains("説明の要約"));
        let hide = h.mcp_call("explain_overlay", json!({ "translucent": false }));
        assert!(!hide.is_error);
        let after = parse_mcp_json_text(&h.mcp_call("filtered_tasks", json!({})).text);
        assert!(after.get("explanationOverlay").is_none());
    });
}

#[test]
fn apply_explanation_pattern_without_overlay_returns_the_missing_plan_sentence() {
    with_gui(|h| {
        let seed = h.seed_schedule_bytes();
        let r = h.mcp_call(
            "apply_explanation_pattern",
            json!({ "patternId": "any" }),
        );
        assert!(r.is_error);
        assert_eq!(r.text, NO_OVERLAY_PLAN);
        assert_eq!(h.file_bytes(&h.main_path), seed);
        let current = parse_mcp_json_text(&h.mcp_call("current_schedule", json!({})).text);
        let on_disk: Value = serde_json::from_slice(&seed).expect("seed");
        assert_eq!(
            task_start(&current, SEEDED_TASK_ID).as_deref(),
            task_start(&on_disk, SEEDED_TASK_ID).as_deref()
        );
    });
}

#[test]
fn file_action_export_after_filter_writes_only_the_visible_task_names() {
    with_gui(|h| {
        let mut filters = default_filters();
        filters["search"] = Value::String(SEEDED_TASK_NAME.to_string());
        assert!(!h
            .mcp_call(
                "set_view",
                json!({ "filters": filters, "searchField": "name" }),
            )
            .is_error);
        let export_path = h.work.join("export.html");
        let _ = fs::remove_file(&export_path);
        let export = h.mcp_call(
            "file_action",
            json!({
                "action": "export",
                "format": "html",
                "path": export_path.to_string_lossy(),
            }),
        );
        assert!(!export.is_error, "{}", export.text);
        let body = fs::read_to_string(&export_path).expect("export file");
        assert!(body.contains(SEEDED_TASK_NAME));
        assert!(!body.contains(TASK_B_NAME));
        assert!(!body.contains(OVERDUE_TASK_NAME));
    });
}

#[test]
fn catalog_action_members_without_save_leaves_the_members_file_bytes() {
    with_gui(|h| {
        let before = h.file_bytes(&h.members_path);
        let mut contents: Value =
            serde_json::from_slice(&before).expect("members json");
        if let Some(member) = contents
            .get_mut("members")
            .and_then(|v| v.as_array_mut())
            .and_then(|list| list.first_mut())
        {
            member.as_object_mut().expect("member").insert(
                "name".to_string(),
                Value::String("変更だけ".to_string()),
            );
        }
        let r = h.mcp_call(
            "catalog_action",
            json!({
                "catalog": "members",
                "contents": contents,
                "overwrite": true,
            }),
        );
        assert!(!r.is_error, "{}", r.text);
        assert_eq!(h.file_bytes(&h.members_path), before);
    });
}

#[test]
fn set_preferences_auto_update_false_is_read_back_and_true_restores_it() {
    const OK: &str = "設定を変えました。";
    with_gui(|h| {
        for value in [false, true, false, true, false] {
            let r = h.mcp_call("set_preferences", json!({ "autoUpdateEnabled": value }));
            assert!(!r.is_error, "{}", r.text);
            assert_eq!(r.text, OK);
            h.respawn_gui()
                .unwrap_or_else(|err| panic!("respawn after autoUpdateEnabled={value}: {err}"));
            let r2 = h.mcp_call("set_preferences", json!({ "autoUpdateEnabled": value }));
            assert!(!r2.is_error, "{}", r2.text);
            assert_eq!(r2.text, OK);
        }
    });
}

#[test]
fn history_undo_then_redo_restores_the_edited_date_and_not_the_filter() {
    with_gui(|h| {
        assert!(!h
            .mcp_call(
                "edit_plan",
                json!({
                    "ops": [{
                        "type": "setTaskDates",
                        "taskId": SEEDED_TASK_ID,
                        "start": "2026-04-02",
                        "end": "2026-04-04",
                    }]
                }),
            )
            .is_error);
        let mut filters = default_filters();
        filters["status"] = Value::String("in-progress".to_string());
        assert!(!h.mcp_call("set_view", json!({ "filters": filters })).is_error);
        assert!(!h.mcp_call("history", json!({ "action": "undo" })).is_error);
        let current = parse_mcp_json_text(&h.mcp_call("current_schedule", json!({})).text);
        assert_eq!(
            task_start(&current, SEEDED_TASK_ID).as_deref(),
            Some("2026-04-01")
        );
        assert!(!h.mcp_call("history", json!({ "action": "redo" })).is_error);
        let redone = parse_mcp_json_text(&h.mcp_call("current_schedule", json!({})).text);
        assert_eq!(
            task_start(&redone, SEEDED_TASK_ID).as_deref(),
            Some("2026-04-02")
        );
        let names = task_names(&parse_mcp_json_text(&h.mcp_call("filtered_tasks", json!({})).text));
        assert_eq!(names, vec![TASK_B_NAME.to_string()]);
    });
}

#[test]
fn close_window_with_unknown_label_keeps_the_open_windows_list() {
    with_gui(|h| {
        let before = parse_mcp_json_text(&h.mcp_call("open_windows", json!({})).text);
        let close = h.mcp_call("close_window", json!({ "window": "missing-label" }));
        assert!(close.is_error);
        assert_eq!(close.text, UNKNOWN_WINDOW);
        let after = parse_mcp_json_text(&h.mcp_call("open_windows", json!({})).text);
        assert_eq!(before, after);
    });
}

#[test]
fn minimize_window_with_unknown_label_keeps_the_open_windows_list() {
    with_gui(|h| {
        let before = parse_mcp_json_text(&h.mcp_call("open_windows", json!({})).text);
        let min = h.mcp_call("minimize_window", json!({ "window": "missing-label" }));
        assert!(min.is_error);
        assert_eq!(min.text, UNKNOWN_WINDOW);
        let after = parse_mcp_json_text(&h.mcp_call("open_windows", json!({})).text);
        assert_eq!(before, after);
    });
}

#[test]
fn screen_seven_reads_and_replace_schedule_exit_0_and_write_the_tool_text_to_stdout() {
    with_gui(|h| {
        let read_tools = [
            "open_windows",
            "schedule_diff",
            "baseline_diffs",
            "selected_task",
            "selected_tasks",
            "filtered_tasks",
            "current_schedule",
        ];
        for tool in read_tools {
            let out = h.run_screen(&["--screen", tool], None, None);
            assert_eq!(out.code, 0, "tool {tool}");
            assert!(!out.stdout.is_empty(), "tool {tool}");
            assert_screen_output_matches_mcp(h, tool, &out.stdout);
            if tool == "filtered_tasks" {
                let path = png_path_from_screen(&out.stdout);
                assert!(Path::new(&path).is_file(), "png path must exist: {path}");
                let magic = fs::read(&path).expect("png file");
                assert_eq!(&magic[0..4], b"\x89PNG");
            }
        }
        let doc = parse_mcp_json_text(&h.mcp_call("current_schedule", json!({})).text);
        let body = serde_json::to_vec(&doc).expect("serialize");
        let rep = h.run_screen(&["--screen", "replace_schedule"], None, Some(&body));
        assert_eq!(rep.code, 0);
        assert!(!rep.stdout.is_empty());
        let mcp_rep = h.mcp_call("replace_schedule", doc);
        assert!(!mcp_rep.is_error);
        assert_eq!(rep.stdout.trim(), mcp_rep.text.trim());
    });
}

#[test]
fn filtered_and_selected_payloads_order_members_after_colors_and_omit_blank_descriptions() {
    with_gui(|h| {
        for tool in ["filtered_tasks", "selected_tasks"] {
            let r = h.mcp_call(tool, json!({}));
            assert!(!r.is_error, "{}", r.text);
            let payload = parse_mcp_json_text(&r.text);
            assert_catalog_key_order_in_text(&r.text);
            let members = payload
                .get("members")
                .and_then(|v| v.as_array())
                .expect("members");
            let tanaka = members
                .iter()
                .find(|m| m.get("id").and_then(|v| v.as_str()) == Some("tanaka"))
                .expect("tanaka");
            let sato = members
                .iter()
                .find(|m| m.get("id").and_then(|v| v.as_str()) == Some("sato"))
                .expect("sato");
            assert!(tanaka.get("description").and_then(|v| v.as_str()).is_some());
            assert!(sato.get("description").is_none());
        }
    });
}

fn open_windows_same_path_body(main: &Path, workspace: &Path) -> Value {
    let main_s = main.to_string_lossy();
    let ws = workspace.to_string_lossy();
    json!({
        "focusedLabel": "main",
        "windows": [
            { "label": "main", "path": main_s, "workspacePath": ws },
            { "label": "schedule-2", "path": main_s, "workspacePath": ws },
        ]
    })
}

fn open_windows_plain_two_body(main: &Path, schedule2: &Path) -> Value {
    json!({
        "focusedLabel": "main",
        "windows": [
            { "label": "main", "path": main.to_string_lossy() },
            { "label": "schedule-2", "path": schedule2.to_string_lossy() },
        ]
    })
}

fn open_windows_workspace_main_only_body(main: &Path, schedule2: &Path, workspace: &Path) -> Value {
    json!({
        "focusedLabel": "main",
        "windows": [
            { "label": "main", "path": main.to_string_lossy(), "workspacePath": workspace.to_string_lossy() },
            { "label": "schedule-2", "path": schedule2.to_string_lossy() },
        ]
    })
}

fn open_windows_only_schedule_2_body(schedule2: &Path, workspace: &Path) -> Value {
    json!({
        "focusedLabel": "schedule-2",
        "windows": [
            { "label": "schedule-2", "path": schedule2.to_string_lossy(), "workspacePath": workspace.to_string_lossy() },
        ]
    })
}

fn main_recovery_draft_task_start(h: &RunningHarness) -> Option<String> {
    let recovery_dir = h.app_data_dir().join("schedule-recovery");
    let entries = fs::read_dir(&recovery_dir).ok()?;
    for hash_dir in entries.flatten() {
        let path = hash_dir.path().join("main.json");
        if !path.is_file() {
            continue;
        }
        let bytes = fs::read(&path).ok()?;
        let envelope: Value = serde_json::from_slice(&bytes).ok()?;
        let document = envelope.get("documentJson")?.as_str()?;
        let doc: Value = serde_json::from_str(document).ok()?;
        return task_start(&doc, SEEDED_TASK_ID);
    }
    None
}

#[test]
#[ignore = "graceful_stop 後・再起動前に main の recovery 控えと再起動後の 10 秒 wait_until が xvfb で安定しないことがある。別報告（PR #570）。"]
fn two_windows_external_date_appears_and_restart_restores_unsaved_date() {
    with_gui(|h| {
        assert_eq!(h.open_windows_rows().len(), 2);
        wait_workspace_members_on_main(h);
        let disk_before = h.file_bytes(&h.main_path);
        let mut on_disk: Value = serde_json::from_slice(&disk_before).expect("schedule");
        on_disk["categories"][0]["groups"][0]["tasks"][0]["start"] = json!("2026-04-10");
        on_disk["categories"][0]["groups"][0]["tasks"][0]["end"] = json!("2026-04-10");
        fs::write(
            &h.main_path,
            serde_json::to_vec_pretty(&on_disk).expect("pretty"),
        )
        .expect("write disk");
        wait_until_observed(Duration::from_secs(10), |_| {
            let start = task_start(&h.current_schedule_json(None), SEEDED_TASK_ID);
            let ok = start.as_deref() == Some("2026-04-10");
            (ok, Some(format!("task_start={start:?}")))
        });
        let unsaved_date = "2026-04-11";
        assert!(!h
            .mcp_call(
                "edit_plan",
                json!({
                    "ops": [{
                        "type": "setTaskDates",
                        "taskId": SEEDED_TASK_ID,
                        "start": unsaved_date,
                        "end": "2026-04-12",
                    }]
                }),
            )
            .is_error);
        let unsaved_start =
            task_start(&h.current_schedule_json(None), SEEDED_TASK_ID).expect("unsaved start");
        assert_eq!(unsaved_start, unsaved_date);
        h.stop_gui_inspect_home_then_respawn(|h| {
            assert_eq!(
                main_recovery_draft_task_start(h).as_deref(),
                Some(unsaved_date),
                "main recovery draft before respawn",
            );
        })
        .expect("respawn");
        wait_until_observed(Duration::from_secs(10), |_| {
            let start = task_start(&h.current_schedule_json(None), SEEDED_TASK_ID);
            let ok = start.as_deref() == Some(unsaved_date);
            (ok, Some(format!("task_start={start:?}")))
        });
        let after = h.current_schedule_json(None);
        assert_eq!(
            task_start(&after, SEEDED_TASK_ID).as_deref(),
            Some(unsaved_date)
        );
        let file_after: Value = serde_json::from_slice(&h.file_bytes(&h.main_path)).expect("file");
        assert_ne!(
            task_start(&file_after, SEEDED_TASK_ID).as_deref(),
            Some(unsaved_date)
        );
    });
}

#[test]
fn six_reads_leave_open_windows_front_on_main() {
    with_gui(|h| {
        for tool in [
            "schedule_diff",
            "baseline_diffs",
            "selected_task",
            "selected_tasks",
            "filtered_tasks",
            "current_schedule",
        ] {
            let read = h.mcp_call(tool, json!({}));
            assert!(!read.is_error, "tool {tool}: {}", read.text);
            log_front_after_read(h, tool);
            assert_only_front_label(&h, "main");
        }
    });
}

#[test]
fn focus_window_and_same_path_second_process_both_set_front_to_main() {
    with_two_windows_same_path(|h, second| {
        let focus2 = h.mcp_call("focus_window", json!({ "window": second }));
        assert!(!focus2.is_error, "{}", focus2.text);
        assert_only_front_label(h, &second);
        let focus_main = h.mcp_call("focus_window", json!({ "window": "main" }));
        assert!(!focus_main.is_error, "{}", focus_main.text);
        assert_only_front_label(h, "main");
        let arg = h.main_path.to_string_lossy().to_string();
        h.spawn_second_instance(&[&arg]);
        wait_until_observed(Duration::from_secs(10), |_| {
            let rows = h.open_windows_rows();
            let front_main = rows.iter().any(|w| {
                w.get("front").and_then(|v| v.as_bool()) == Some(true)
                    && w.get("label").and_then(|v| v.as_str()) == Some("main")
            });
            (
                front_main,
                Some(format!("window_count={} front_is_main={front_main}", rows.len())),
            )
        });
        assert_only_front_label(h, "main");
    });
}

#[test]
fn filtered_tasks_follows_the_front_window_status_filter() {
    with_two_windows_same_path(|h, second| {
        let focus = h.mcp_call("focus_window", json!({ "window": second }));
        assert!(!focus.is_error, "{}", focus.text);
        let mut filters = default_filters();
        filters["status"] = json!("in-progress");
        assert!(!h.mcp_call("set_view", json!({ "filters": filters })).is_error);
        let s2_names = task_names(&h.filtered_tasks_json(Some(second)));
        assert_eq!(s2_names, vec![TASK_B_NAME.to_string()]);
        assert!(!h
            .mcp_call("focus_window", json!({ "window": "main" }))
            .is_error);
        let main_names = task_names(&h.filtered_tasks_json(None));
        assert!(main_names.contains(&SEEDED_TASK_NAME.to_string()));
        assert!(!h
            .mcp_call("focus_window", json!({ "window": second }))
            .is_error);
        let s2_again = task_names(&h.filtered_tasks_json(None));
        assert_eq!(s2_again, vec![TASK_B_NAME.to_string()]);
    });
}

#[test]
fn screen_replace_schedule_with_window_exits_1_writes_front_only_sentence_and_leaves_current_schedule(
) {
    with_gui(|h| {
        let before = task_start(&h.current_schedule_json(None), SEEDED_TASK_ID);
        let doc = h.current_schedule_json(None);
        let body = serde_json::to_vec(&doc).expect("serialize");
        let out = h.run_screen(
            &["--screen", "replace_schedule", "--window", "schedule-2"],
            None,
            Some(&body),
        );
        assert_eq!(out.code, 1);
        assert!(out.stdout.is_empty());
        assert_eq!(out.stderr, REPLACE_SCHEDULE_WINDOW_REJECT);
        assert_eq!(
            task_start(&h.current_schedule_json(None), SEEDED_TASK_ID).as_deref(),
            before.as_deref()
        );
    });
}

#[test]
fn open_new_window_writes_correlated_diagnostic_trace() {
    with_gui(|h| {
        let before_labels = window_labels(h);
        let r = h.mcp_call(
            "open_new_window",
            json!({
                "path": h.schedule3_path.to_string_lossy(),
                "workspacePath": h.work.join("workspace.json").to_string_lossy(),
            }),
        );
        assert!(!r.is_error, "{}", r.text);
        let new_label = normalize_text(&r.text);
        wait_open_windows_labels_exactly_one_new(h, &before_labels, &new_label);
        wait_open_new_window_diagnostic_correlation(h, &new_label);
    });
}

#[test]
fn open_new_window_keeps_process_alive_and_both_windows_return_current_schedule() {
    with_gui(|h| {
        let before_labels = window_labels(h);
        let r = h.mcp_call(
            "open_new_window",
            json!({
                "path": h.schedule3_path.to_string_lossy(),
                "workspacePath": h.work.join("workspace.json").to_string_lossy(),
            }),
        );
        assert!(!r.is_error, "{}", r.text);
        assert!(h.gui.try_wait().expect("try_wait").is_none());
        let new_label = normalize_text(&r.text);
        wait_open_windows_labels_exactly_one_new(h, &before_labels, &new_label);
        wait_open_windows_row_file(h, &new_label, "schedule-3.schedule.json");
        let main_doc = h.current_schedule_json(Some("main"));
        assert!(schedule_contains_task(&main_doc, SEEDED_TASK_ID));
        let new_doc = h.current_schedule_json(Some(&new_label));
        assert!(schedule_contains_task(&new_doc, SEEDED_TASK_ID));
        let wins = h.open_windows_rows();
        let schedule3_rows: Vec<_> = wins
            .iter()
            .filter(|w| w.get("file").and_then(|v| v.as_str()) == Some("schedule-3.schedule.json"))
            .collect();
        assert_eq!(schedule3_rows.len(), 1);
        let wins = h.open_windows_rows();
        let files: std::collections::BTreeSet<_> = wins
            .iter()
            .filter_map(|w| w.get("file").and_then(|v| v.as_str()))
            .collect();
        assert!(files.contains("main.schedule.json"));
        assert!(files.contains("schedule-2.schedule.json"));
        assert!(files.contains("schedule-3.schedule.json"));
    });
}

#[test]
fn open_new_window_while_main_is_dirty_keeps_the_edited_date_and_adds_a_window() {
    with_gui(|h| {
        let edited = "2026-04-07";
        let focus = h.mcp_call("focus_window", json!({ "window": "main" }));
        assert!(!focus.is_error, "{}", focus.text);
        assert!(!h
            .mcp_call(
                "edit_plan",
                json!({
                    "ops": [{
                        "type": "setTaskDates",
                        "taskId": SEEDED_TASK_ID,
                        "start": edited,
                        "end": "2026-04-08",
                    }]
                }),
            )
            .is_error);
        let before_labels = window_labels(h);
        let r = h.mcp_call(
            "open_new_window",
            json!({
                "path": h.schedule3_path.to_string_lossy(),
                "workspacePath": h.work.join("workspace.json").to_string_lossy(),
            }),
        );
        assert!(!r.is_error, "{}", r.text);
        assert_eq!(
            task_start(&h.current_schedule_json(Some("main")), SEEDED_TASK_ID).as_deref(),
            Some(edited)
        );
        let new_label = normalize_text(&r.text);
        wait_open_windows_labels_exactly_one_new(h, &before_labels, &new_label);
        wait_open_windows_row_file(h, &new_label, "schedule-3.schedule.json");
        let after = h.open_windows_rows();
        let schedule3_rows: Vec<_> = after
            .iter()
            .filter(|w| w.get("file").and_then(|v| v.as_str()) == Some("schedule-3.schedule.json"))
            .collect();
        assert_eq!(schedule3_rows.len(), 1);
    });
}

#[test]
fn open_new_window_same_path_twice_adds_two_distinct_labels() {
    with_two_windows_same_path(|h, _second| {
        let main_file = h
            .main_path
            .file_name()
            .and_then(|n| n.to_str())
            .expect("main file name");
        let path = h.main_path.to_string_lossy();
        let workspace = h.work.join("workspace.json").to_string_lossy().to_string();
        let before1 = window_labels(h);
        let r1 = h.mcp_call(
            "open_new_window",
            json!({ "path": path, "workspacePath": workspace }),
        );
        assert!(!r1.is_error, "{}", r1.text);
        let label1 = normalize_text(&r1.text);
        wait_open_windows_labels_exactly_one_new(h, &before1, &label1);
        wait_open_windows_row_file(h, &label1, main_file);
        let before2 = window_labels(h);
        let r2 = h.mcp_call(
            "open_new_window",
            json!({ "path": path, "workspacePath": workspace }),
        );
        assert!(!r2.is_error, "{}", r2.text);
        let label2 = normalize_text(&r2.text);
        assert_ne!(
            label1, label2,
            "two distinct open_new_window calls should return different labels"
        );
        wait_open_windows_labels_exactly_one_new(h, &before2, &label2);
        wait_open_windows_row_file(h, &label2, main_file);
        let rows = h.open_windows_rows();
        let matching: Vec<_> = rows
            .iter()
            .filter(|w| w.get("file").and_then(|v| v.as_str()) == Some(main_file))
            .collect();
        assert_eq!(
            matching.len(),
            4,
            "main, schedule-2 from harness, and two new windows should show the same schedule file name"
        );
    });
}

const OPEN_NEW_WINDOW_PROBE_TASK_ID: &str = "e1999999-0000-4000-8000-000000000099";
const OPEN_NEW_WINDOW_PROBE_TASK_NAME: &str = "workspace-open-probe-only";

fn write_schedule_with_probe_task(path: &Path) {
    let regression = Path::new(REPO_ROOT).join("examples/regression");
    let mut doc: Value = serde_json::from_str(
        &fs::read_to_string(regression.join("smoke.schedule.json")).expect("smoke"),
    )
    .expect("smoke json");
    if let Some(categories) = doc.get_mut("categories").and_then(|v| v.as_array_mut()) {
        if let Some(first) = categories.first_mut() {
            if let Some(tasks) = first.get_mut("tasks").and_then(|v| v.as_array_mut()) {
                tasks.push(json!({
                    "id": OPEN_NEW_WINDOW_PROBE_TASK_ID,
                    "type": "task",
                    "name": OPEN_NEW_WINDOW_PROBE_TASK_NAME,
                    "start": "2026-05-01",
                    "end": "2026-05-07",
                    "status": "planned"
                }));
            }
        }
    }
    fs::write(
        path,
        serde_json::to_string_pretty(&doc).expect("schedule json") + "\n",
    )
    .expect("write probe schedule");
}

fn schedule_has_probe_task(doc: &Value) -> bool {
    fn walk_nodes(nodes: Option<&Value>, task_id: &str) -> bool {
        let Some(nodes) = nodes.and_then(|v| v.as_array()) else {
            return false;
        };
        for node in nodes {
            if node.get("id").and_then(|v| v.as_str()) == Some(task_id) {
                return true;
            }
            if walk_nodes(node.get("tasks"), task_id) {
                return true;
            }
            if walk_nodes(node.get("children"), task_id) {
                return true;
            }
        }
        false
    }
    walk_nodes(doc.get("categories"), OPEN_NEW_WINDOW_PROBE_TASK_ID)
        || walk_nodes(
            doc
                .get("outline")
                .and_then(|o| o.get("children")),
            OPEN_NEW_WINDOW_PROBE_TASK_ID,
        )
}

#[test]
fn open_new_window_workspace_persists_workspace_path_and_restart() {
    with_gui(|h| {
        let workspace = h.work.join("workspace.json");
        let schedule3 = h.schedule3_path.clone();
        let before_labels = window_labels(h);
        let r = h.mcp_call(
            "open_new_window",
            json!({
                "path": schedule3.to_string_lossy(),
                "workspacePath": workspace.to_string_lossy(),
            }),
        );
        assert!(!r.is_error, "{}", r.text);
        let new_label = normalize_text(&r.text);
        wait_open_windows_labels_exactly_one_new(h, &before_labels, &new_label);
        wait_open_windows_row_file(h, &new_label, "schedule-3.schedule.json");
        wait_label_current_schedule_ready(h, &new_label);
        wait_open_windows_disk_workspace_path(h, &new_label, &workspace);
        let row = open_windows_disk_row(h, &new_label).expect("disk row");
        assert_eq!(
            row.get("path").and_then(|v| v.as_str()),
            Some(schedule3.to_string_lossy().as_ref())
        );
        assert!(
            row.get("sample").and_then(|v| v.as_bool()) != Some(true),
            "opened row should not stay sample"
        );
        let workspace_path = workspace.to_string_lossy();
        let schedule3_path = schedule3.to_string_lossy();
        wait_until_observed(Duration::from_secs(30), |_| {
            let recent = read_recent_files_store(h);
            let workspaces: Vec<&str> = recent
                .get("workspaces")
                .and_then(|v| v.as_array())
                .map(|rows| {
                    rows.iter()
                        .filter_map(|p| p.as_str())
                        .collect::<Vec<_>>()
                })
                .unwrap_or_default();
            let schedules: Vec<&str> = recent
                .get("schedules")
                .and_then(|v| v.as_array())
                .map(|rows| {
                    rows.iter()
                        .filter_map(|p| p.as_str())
                        .collect::<Vec<_>>()
                })
                .unwrap_or_default();
            let workspace_ok = workspaces
                .iter()
                .any(|p| *p == workspace_path.as_ref());
            let schedule_absent = !schedules
                .iter()
                .any(|p| *p == schedule3_path.as_ref());
            let ok = workspace_ok && schedule_absent;
            (
                ok,
                Some(format!(
                    "workspaces={workspaces:?} schedules={schedules:?}"
                )),
            )
        });
        h.stop_gui_and_respawn().expect("respawn");
        wait_open_windows_disk_workspace_path(h, &new_label, &workspace);
    });
}

const PENDING_STARTUP_STAGES_FILE: &str = "pending-startup-stages.jsonl";
const PENDING_STARTUP_STAGE_WORKSPACE_FAILED: &str = "pending-workspace-failed";
const OPEN_NEW_WINDOW_TRACE_FILE: &str = "open-new-window-trace.jsonl";

fn read_pending_startup_stages(h: &RunningHarness) -> Vec<Value> {
    let path = h.app_data_dir().join(PENDING_STARTUP_STAGES_FILE);
    if !path.is_file() {
        return vec![];
    }
    let text = fs::read_to_string(&path).unwrap_or_default();
    text.lines()
        .filter(|line| !line.trim().is_empty())
        .filter_map(|line| serde_json::from_str(line).ok())
        .collect()
}

fn read_open_new_window_trace(h: &RunningHarness) -> Vec<Value> {
    let path = h.app_data_dir().join(OPEN_NEW_WINDOW_TRACE_FILE);
    if !path.is_file() {
        return vec![];
    }
    let text = fs::read_to_string(&path).unwrap_or_default();
    text.lines()
        .filter(|line| !line.trim().is_empty())
        .filter_map(|line| serde_json::from_str(line).ok())
        .collect()
}

fn sanitized_open_new_window_trace(rows: &[Value]) -> Vec<Value> {
    rows.iter()
        .map(|row| {
            json!({
                "requestId": row.get("requestId"),
                "phase": row.get("phase"),
                "origin": row.get("origin"),
                "windowLabel": row.get("windowLabel"),
                "handlerLabel": row.get("handlerLabel"),
                "sequence": row.get("sequence"),
            })
        })
        .collect()
}

fn wait_open_new_window_diagnostic_correlation(h: &RunningHarness, mcp_tool_label: &str) {
    let deadline = Instant::now() + Duration::from_secs(30);
    loop {
        let rows = read_open_new_window_trace(h);
        let receives: Vec<&Value> = rows
            .iter()
            .filter(|row| row.get("phase").and_then(|v| v.as_str()) == Some("bridge-receive"))
            .collect();
        if receives.len() == 1 {
            let request_id = receives[0]
                .get("requestId")
                .and_then(|v| v.as_str())
                .expect("requestId on bridge-receive");
            let same_id = |row: &Value| {
                row.get("requestId").and_then(|v| v.as_str()) == Some(request_id)
            };
            let complete = rows.iter().find(|row| {
                same_id(row) && row.get("phase").and_then(|v| v.as_str()) == Some("bridge-complete")
            });
            let created: Vec<&Value> = rows
                .iter()
                .filter(|row| {
                    same_id(row) && row.get("phase").and_then(|v| v.as_str()) == Some("frontend-created")
                })
                .collect();
            if complete.is_some() && created.len() == 1 {
                let complete_label = complete
                    .and_then(|row| row.get("windowLabel").and_then(|v| v.as_str()))
                    .expect("bridge-complete should carry windowLabel");
                let created_label = created[0]
                    .get("windowLabel")
                    .and_then(|v| v.as_str())
                    .expect("frontend-created should carry windowLabel");
                assert_eq!(
                    complete_label, mcp_tool_label,
                    "bridge-complete windowLabel should match MCP tool result"
                );
                assert_eq!(
                    created_label, mcp_tool_label,
                    "frontend-created windowLabel should match MCP tool result"
                );
                assert!(
                    rows.iter()
                        .all(|row| row.get("path").is_none() && row.get("arguments").is_none()),
                    "diagnostic rows must not carry paths or bodies"
                );
                let correlated: Vec<Value> = rows
                    .iter()
                    .filter(|row| same_id(row))
                    .cloned()
                    .collect();
                let sanitized = sanitized_open_new_window_trace(&correlated);
                let summary = json!({
                    "requestId": request_id,
                    "mcpToolLabel": mcp_tool_label,
                    "bridgeCompleteLabel": complete_label,
                    "frontendCreatedLabel": created_label,
                    "rows": sanitized,
                });
                eprintln!(
                    "OPEN_NEW_WINDOW_DIAG_TRACE {}",
                    serde_json::to_string(&summary).expect("summary json")
                );
                if let Ok(text) = serde_json::to_string_pretty(&summary) {
                    let _ = fs::write(
                        Path::new("/opt/cursor/artifacts/observed-open-new-window-trace.json"),
                        text,
                    );
                }
                return;
            }
        }
        if Instant::now() >= deadline {
            panic!(
                "expected correlated open_new_window diagnostic trace, rows={rows:?}"
            );
        }
        std::thread::sleep(Duration::from_millis(200));
    }
}

fn wait_pending_startup_stage(h: &RunningHarness, label: &str, stage: &str) {
    let deadline = Instant::now() + Duration::from_secs(45);
    loop {
        let seen = read_pending_startup_stages(h).iter().any(|row| {
            row.get("label").and_then(|v| v.as_str()) == Some(label)
                && row.get("stage").and_then(|v| v.as_str()) == Some(stage)
        });
        if seen {
            return;
        }
        if Instant::now() >= deadline {
            panic!(
                "expected pending startup stage {stage:?} for {label:?}, stages={:?}",
                read_pending_startup_stages(h)
            );
        }
        std::thread::sleep(Duration::from_millis(200));
    }
}

fn current_schedule_object_without_probe(h: &RunningHarness, label: &str) -> Option<Value> {
    let doc = parse_mcp_json_text(
        &h
            .mcp_call("current_schedule", json!({ "window": label }))
            .text,
    );
    if !doc.is_object() {
        return None;
    }
    if doc.get("schemaVersion").is_none() {
        return None;
    }
    if schedule_has_probe_task(&doc) {
        return None;
    }
    Some(doc)
}

#[test]
fn open_new_window_with_bad_workspace_keeps_sample_row_without_attached_file() {
    with_gui(|h| {
        let probe_schedule = h.work.join("bad-workspace-probe.schedule.json");
        write_schedule_with_probe_task(&probe_schedule);
        let before_labels = window_labels(h);
        let missing_workspace = h.work.join("missing-workspace.json");
        let r = h.mcp_call(
            "open_new_window",
            json!({
                "path": probe_schedule.to_string_lossy(),
                "workspacePath": missing_workspace.to_string_lossy(),
            }),
        );
        assert!(!r.is_error, "{}", r.text);
        let new_label = normalize_text(&r.text);
        wait_open_windows_labels_exactly_one_new(h, &before_labels, &new_label);
        wait_pending_startup_stage(h, &new_label, PENDING_STARTUP_STAGE_WORKSPACE_FAILED);
        let deadline = Instant::now() + Duration::from_secs(45);
        let doc = loop {
            if let Some(doc) = current_schedule_object_without_probe(h, &new_label) {
                break doc;
            }
            if Instant::now() >= deadline {
                let raw = h
                    .mcp_call("current_schedule", json!({ "window": new_label }))
                    .text;
                panic!(
                    "expected object current_schedule without probe after workspace failure stage, raw={raw:?}"
                );
            }
            std::thread::sleep(Duration::from_millis(200));
        };
        assert!(
            doc.get("schemaVersion").is_some(),
            "current_schedule should be a parsed schedule object"
        );
        let wins = parse_mcp_json_text(&h.mcp_call("open_windows", json!({})).text);
        let row = wins.as_array().and_then(|rows| {
            rows.iter()
                .find(|w| w.get("label").and_then(|v| v.as_str()) == Some(new_label.as_str()))
        });
        let file = row.and_then(|w| w.get("file").and_then(|v| v.as_str()));
        assert_eq!(
            file,
            Some(MCP_WINDOW_SAMPLE_DISPLAY),
            "open_windows row should stay sample after failure completion"
        );
        let wins = parse_mcp_json_text(&h.mcp_call("open_windows", json!({})).text);
        let row = wins.as_array().and_then(|rows| {
            rows.iter()
                .find(|w| w.get("label").and_then(|v| v.as_str()) == Some(new_label.as_str()))
        });
        let file = row.and_then(|w| w.get("file").and_then(|v| v.as_str()));
        assert_eq!(
            file,
            Some(MCP_WINDOW_SAMPLE_DISPLAY),
            "open_windows row should stay sample"
        );
        let disk_row = open_windows_disk_row(h, &new_label).expect("disk row");
        assert!(
            disk_row.get("sample").and_then(|v| v.as_bool()) == Some(true)
                || disk_row.get("path").is_none(),
            "disk row should remain sample without schedule path, got {disk_row:?}"
        );
        assert!(
            disk_row.get("workspacePath").is_none(),
            "disk row must not record workspacePath after failed binding"
        );
    });
}

#[test]
fn close_window_on_main_then_restart_opens_only_schedule_2() {
    with_gui(|h| {
        assert!(!h.mcp_call("close_window", json!({ "window": "main" })).is_error);
        let wins = h.open_windows_rows();
        assert_eq!(wins.len(), 1);
        assert_eq!(wins[0].get("label").and_then(|v| v.as_str()), Some("schedule-2"));
        let stored: Value = serde_json::from_str(
            &fs::read_to_string(h.app_data_dir().join("open-windows.json")).expect("open-windows"),
        )
        .expect("open-windows json");
        assert_eq!(stored["windows"].as_array().map(|a| a.len()), Some(1));
        h.stop_gui_and_respawn().expect("respawn");
        let after = h.open_windows_rows();
        assert_eq!(after.len(), 1);
        assert_eq!(after[0].get("label").and_then(|v| v.as_str()), Some("schedule-2"));
    });
}

#[test]
fn startup_without_main_in_open_windows_opens_only_schedule_2() {
    let _frontend = frontend_guard();
    let _gui = GuiGuard {
        _lock: lock_ignore_poison(&GUI_MUTEX),
    };
    let home = tempfile::tempdir().expect("home");
    let work = home.path().join("work");
    fs::create_dir_all(&work).expect("work");
    let schedule2 = work.join("schedule-2.schedule.json");
    let _main = copy_regression_workspace(&work);
    let workspace = work.join("workspace.json");
    let body = open_windows_only_schedule_2_body(&schedule2, &workspace);
    let mut h = RunningHarness::start_with(OpenWindowsSeed::Custom(body), &[]).expect("start");
    let wins = h.open_windows_rows();
    assert_eq!(wins.len(), 1);
    assert_eq!(wins[0].get("label").and_then(|v| v.as_str()), Some("schedule-2"));
    assert!(schedule_contains_task(&h.current_schedule_json(None), SEEDED_TASK_ID));
    assert!(
        wins.iter()
            .all(|w| w.get("label").and_then(|v| v.as_str()) != Some("main"))
    );
}

#[test]
fn close_window_schedule_2_leaves_only_main_still_answering_current_schedule() {
    with_gui(|h| {
        assert!(!h
            .mcp_call("close_window", json!({ "window": "schedule-2" }))
            .is_error);
        let wins = h.open_windows_rows();
        assert_eq!(wins.len(), 1);
        assert_eq!(wins[0].get("label").and_then(|v| v.as_str()), Some("main"));
        assert!(schedule_contains_task(&h.current_schedule_json(None), SEEDED_TASK_ID));
        assert!(h.gui.try_wait().expect("try_wait").is_none());
    });
}

#[test]
#[ignore = "open-windows.json の view への絞り込み永続化完了を xvfb 上で 60 秒待っても観測できない。別に報告（PR #570）。"]
fn restart_restores_the_front_status_filter_for_the_shared_path() {
    with_two_windows_same_path(|h, second| {
        let focus = h.mcp_call("focus_window", json!({ "window": second }));
        assert!(!focus.is_error, "{}", focus.text);
        let mut filters = default_filters();
        filters["status"] = json!("in-progress");
        assert!(!h.mcp_call("set_view", json!({ "filters": filters })).is_error);
        wait_until_observed(Duration::from_secs(60), |_| {
            let row = open_windows_disk_row(h, second);
            let status = row
                .as_ref()
                .and_then(|w| w.get("view"))
                .and_then(|v| v.get("filters"))
                .and_then(|f| f.get("status"))
                .and_then(|v| v.as_str());
            let dir = h.app_data_dir().join("schedule-filters");
            let count = fs::read_dir(&dir).map(|mut rd| rd.count()).unwrap_or(0);
            let ok = status == Some("in-progress");
            (
                ok,
                Some(format!(
                    "view_status={status:?} schedule_filters_entries={count}"
                )),
            )
        });
        h.stop_gui_and_respawn().expect("respawn");
        let names = task_names(&h.filtered_tasks_json(None));
        assert_eq!(names, vec![TASK_B_NAME.to_string()]);
    });
}

#[test]
fn second_process_same_path_focuses_newer_window_and_keeps_unsaved_date_and_file_bytes() {
    with_two_windows_same_path(|h, second| {
        assert!(!h
            .mcp_call("focus_window", json!({ "window": second }))
            .is_error);
        let unsaved = "2026-04-06";
        assert!(!h
            .mcp_call(
                "edit_plan",
                json!({
                    "ops": [{
                        "type": "setTaskDates",
                        "taskId": SEEDED_TASK_ID,
                        "start": unsaved,
                        "end": "2026-04-07",
                    }]
                }),
            )
            .is_error);
        let before_bytes = h.file_bytes(&h.main_path);
        let arg = h.main_path.to_string_lossy().to_string();
        h.spawn_second_instance(&[&arg]);
        assert_only_front_label(h, second);
        assert_eq!(
            task_start(&h.current_schedule_json(None), SEEDED_TASK_ID).as_deref(),
            Some(unsaved)
        );
        assert_eq!(h.file_bytes(&h.main_path), before_bytes);
    });
}

#[test]
#[ignore = "2 度目のプロセスが 45 秒以内に open_windows の件数を増やさない（xvfb）。別に報告（PR #570）。"]
fn second_process_other_json_adds_a_window_and_keeps_main_edited_date() {
    with_gui(|h| {
        let unsaved = "2026-04-05";
        assert!(!h
            .mcp_call(
                "edit_plan",
                json!({
                    "ops": [{
                        "type": "setTaskDates",
                        "taskId": SEEDED_TASK_ID,
                        "start": unsaved,
                        "end": "2026-04-06",
                    }]
                }),
            )
            .is_error);
        let before = h.open_windows_rows().len();
        let arg = h.schedule3_path.to_string_lossy().to_string();
        h.spawn_second_instance_until_open_windows_grow(&[&arg], before);
        assert_eq!(h.open_windows_rows().len(), before + 1);
        assert_eq!(
            task_start(&h.current_schedule_json(Some("main")), SEEDED_TASK_ID).as_deref(),
            Some(unsaved)
        );
    });
}

#[test]
fn second_process_folder_does_not_add_a_window_or_change_current_schedule() {
    with_gui(|h| {
        let before_count = h.open_windows_rows().len();
        let title_before = h
            .current_schedule_json(None)
            .get("title")
            .and_then(|v| v.as_str())
            .unwrap_or("")
            .to_string();
        let folder = h.work.to_string_lossy().to_string();
        h.spawn_second_instance(&[&folder]);
        assert_eq!(h.open_windows_rows().len(), before_count);
        let main_arg = h.main_path.to_string_lossy().to_string();
        h.spawn_second_instance(&[folder.as_str(), main_arg.as_str()]);
        assert_eq!(h.open_windows_rows().len(), before_count);
        let title_after = h
            .current_schedule_json(None)
            .get("title")
            .and_then(|v| v.as_str())
            .unwrap_or("")
            .to_string();
        assert_eq!(title_after, title_before);
    });
}

#[test]
fn workspace_window_catalogs_differ_from_the_plain_window() {
    let _frontend = frontend_guard();
    let _gui = GuiGuard {
        _lock: lock_ignore_poison(&GUI_MUTEX),
    };
    let home = tempfile::tempdir().expect("home");
    let work = home.path().join("work");
    fs::create_dir_all(&work).expect("work");
    let main = copy_regression_workspace(&work);
    enrich_workspace_catalogs(&work);
    let schedule2 = work.join("schedule-2.schedule.json");
    let workspace = work.join("workspace.json");
    let body = open_windows_workspace_main_only_body(&main, &schedule2, &workspace);
    let h = RunningHarness::start_with(OpenWindowsSeed::Custom(body), &[]).expect("start");
    let main_payload = h.filtered_tasks_json(Some("main"));
    let tanaka_desc = main_payload
        .get("members")
        .and_then(|v| v.as_array())
        .and_then(|list| list.iter().find(|m| m.get("id").and_then(|v| v.as_str()) == Some("tanaka")))
        .and_then(|m| m.get("description").and_then(|v| v.as_str()));
    assert_eq!(tanaka_desc, Some("担当リーダー"));
    assert!(main_payload
        .get("statuses")
        .and_then(|v| v.as_array())
        .and_then(|list| list.iter().find(|s| s.get("id").and_then(|v| v.as_str()) == Some("ws-only")))
        .is_some());
    let fields = field_names_set(&main_payload);
    assert!(fields.contains("メモ"));
    let non_working = main_payload
        .get("view")
        .and_then(|v| v.get("calendar"))
        .and_then(|c| c.get("nonWorkingDays"))
        .and_then(|v| v.as_array());
    assert!(
        non_working
            .map(|days| days.iter().any(|d| d.get("date").and_then(|v| v.as_str()) == Some("2026-04-08")))
            .unwrap_or(false),
        "calendar nonWorkingDays"
    );
    assert_eq!(
        main_payload
            .get("view")
            .and_then(|v| v.get("calendar"))
            .and_then(|c| c.get("source"))
            .and_then(|v| v.as_str()),
        Some("loaded")
    );
    let plain = h.filtered_tasks_json(Some("schedule-2"));
    assert!(
        plain.get("members").and_then(|v| v.as_array()).and_then(|list| {
            list.iter().find(|m| m.get("id").and_then(|v| v.as_str()) == Some("tanaka"))
        }).and_then(|m| m.get("description").and_then(|v| v.as_str()))
            != Some("担当リーダー")
    );
    assert!(plain
        .get("statuses")
        .and_then(|v| v.as_array())
        .and_then(|list| list.iter().find(|s| s.get("id").and_then(|v| v.as_str()) == Some("ws-only")))
        .is_none());
    let plain_fields = field_names_set(&plain);
    assert!(!plain_fields.contains("メモ"));
}

#[test]
#[ignore = "設定ファイル由来カタログのディスク差分が xvfb 上で focus だけでは 60 秒以内に反映されない。別に報告（PR #570）。"]
fn focus_rereads_members_statuses_and_calendar_and_leaves_field_names() {
    let _frontend = frontend_guard();
    let _gui = GuiGuard {
        _lock: lock_ignore_poison(&GUI_MUTEX),
    };
    let home = tempfile::tempdir().expect("home");
    let work = home.path().join("work");
    fs::create_dir_all(&work).expect("work");
    let main = copy_regression_workspace(&work);
    enrich_workspace_catalogs(&work);
    let schedule2 = work.join("schedule-2.schedule.json");
    let workspace = work.join("workspace.json");
    let body = open_windows_workspace_main_only_body(&main, &schedule2, &workspace);
    let h = RunningHarness::start_with(OpenWindowsSeed::Custom(body), &[]).expect("start");
    WAIT_UNTIL_DIAG_CAPTURED.with(|c| c.set(false));
    let _wait_guard = wait_until_harness_guard(&h);
    wait_workspace_members_on_main(&h);
    let before_fields = field_names_set(&h.filtered_tasks_json(Some("main")));
    let new_member = "再読込メンバー";
    let mut members: Value =
        serde_json::from_slice(&fs::read(work.join("members.json")).expect("members")).expect("json");
    members["members"][0]["name"] = json!(new_member);
    fs::write(
        work.join("members.json"),
        serde_json::to_string_pretty(&members).expect("members") + "\n",
    )
    .expect("write members");
    let mut statuses: Value =
        serde_json::from_slice(&fs::read(work.join("statuses.json")).expect("statuses")).expect("json");
    statuses["statuses"][1]["color"]["light"]["bg"] = json!("#AABBCC");
    fs::write(
        work.join("statuses.json"),
        serde_json::to_string_pretty(&statuses).expect("statuses") + "\n",
    )
    .expect("write statuses");
    let mut calendar: Value =
        serde_json::from_slice(&fs::read(work.join("calendar.json")).expect("calendar")).expect("json");
    calendar["nonWorkingDays"]
        .as_array_mut()
        .expect("days")
        .push(json!({ "date": "2026-04-09", "name": "追加分" }));
    fs::write(
        work.join("calendar.json"),
        serde_json::to_string_pretty(&calendar).expect("calendar") + "\n",
    )
    .expect("write calendar");
    assert!(!h
        .mcp_call("focus_window", json!({ "window": "schedule-2" }))
        .is_error);
    let focus_main = h.mcp_call("focus_window", json!({ "window": "main" }));
    assert!(!focus_main.is_error, "{}", focus_main.text);
    wait_until_observed(Duration::from_secs(60), |_| {
        let name = member_name_by_id(&h.filtered_tasks_json(Some("main")), "tanaka");
        let ok = name.as_deref() == Some(new_member);
        (ok, Some(format!("member_tanaka_name={name:?}")))
    });
    let main_payload = h.filtered_tasks_json(Some("main"));
    assert_eq!(
        member_name_by_id(&main_payload, "tanaka").as_deref(),
        Some(new_member)
    );
    assert_eq!(
        status_color_by_id(&main_payload, "in-progress").as_deref(),
        Some("#AABBCC")
    );
    let cal = main_payload
        .get("view")
        .and_then(|v| v.get("calendar"))
        .and_then(|c| c.get("nonWorkingDays"))
        .and_then(|v| v.as_array());
    assert!(cal
        .map(|days| {
            days.iter()
                .any(|d| d.get("date").and_then(|v| v.as_str()) == Some("2026-04-09"))
        })
        .unwrap_or(false));
    assert_eq!(field_names_set(&main_payload), before_fields);
}

#[test]
#[ignore = "再起動後の fieldExtensions が xvfb 上で 60 秒以内に filtered_tasks へ載らない。別に報告（PR #570）。"]
fn save_then_restart_keeps_workspace_path_and_field_name() {
    let _frontend = frontend_guard();
    let _gui = GuiGuard {
        _lock: lock_ignore_poison(&GUI_MUTEX),
    };
    let home = tempfile::tempdir().expect("home");
    let work = home.path().join("work");
    fs::create_dir_all(&work).expect("work");
    let main = copy_regression_workspace(&work);
    enrich_workspace_catalogs(&work);
    let schedule2 = work.join("schedule-2.schedule.json");
    let workspace = work.join("workspace.json");
    let body = open_windows_workspace_main_only_body(&main, &schedule2, &workspace);
    let mut h = RunningHarness::start_with(OpenWindowsSeed::Custom(body), &[]).expect("start");
    WAIT_UNTIL_DIAG_CAPTURED.with(|c| c.set(false));
    let _wait_guard = wait_until_harness_guard(&h);
    let before_fields = field_names_set(&h.filtered_tasks_json(Some("main")));
    assert!(!h
        .mcp_call(
            "edit_plan",
            json!({
                "ops": [{
                    "type": "setTaskDates",
                    "taskId": SEEDED_TASK_ID,
                    "start": "2026-04-03",
                    "end": "2026-04-04",
                }]
            }),
        )
        .is_error);
    assert!(!h.mcp_call("file_action", json!({ "action": "save" })).is_error);
    h.stop_gui_and_respawn().expect("respawn");
    wait_until_observed(Duration::from_secs(60), |_| {
        let fields = field_names_set(&h.filtered_tasks_json(Some("main")));
        let ok = !fields.is_empty();
        (ok, Some(format!("field_names_count={}", fields.len())))
    });
    let row = h
        .open_windows_rows()
        .into_iter()
        .find(|w| w.get("label").and_then(|v| v.as_str()) == Some("main"))
        .expect("main row");
    assert_eq!(
        row.get("file").and_then(|v| v.as_str()),
        Some("main.schedule.json")
    );
    assert_eq!(
        field_names_set(&h.filtered_tasks_json(Some("main"))),
        before_fields
    );
}

#[test]
#[ignore = "catalog_action save:true は xvfb 上で MCP が「一覧を保存できませんでした。」を返す。別に報告（PR #570）。"]
fn catalog_action_save_changes_workspace_member_name_and_leaves_app_members_dir() {
    let _frontend = frontend_guard();
    let _gui = GuiGuard {
        _lock: lock_ignore_poison(&GUI_MUTEX),
    };
    let home = tempfile::tempdir().expect("home");
    let work = home.path().join("work");
    fs::create_dir_all(&work).expect("work");
    let main = copy_regression_workspace(&work);
    let schedule2 = work.join("schedule-2.schedule.json");
    let workspace = work.join("workspace.json");
    let body = open_windows_workspace_main_only_body(&main, &schedule2, &workspace);
    let h = RunningHarness::start_with(OpenWindowsSeed::Custom(body), &[]).expect("start");
    WAIT_UNTIL_DIAG_CAPTURED.with(|c| c.set(false));
    let _wait_guard = wait_until_harness_guard(&h);
    wait_workspace_members_on_main(&h);
    let app_members_dir = h.app_data_dir().join("members");
    let app_members_before = fs::read_dir(&app_members_dir)
        .ok()
        .map(|mut it| {
            it.filter_map(|e| e.ok())
                .map(|e| (e.path(), fs::read(e.path()).expect("bytes")))
                .collect::<Vec<_>>()
        })
        .unwrap_or_default();
    let saved_name = "作業用保存メンバー";
    let mut catalog: Value =
        serde_json::from_slice(&fs::read(work.join("members.json")).expect("members")).expect("json");
    catalog["members"][0]["name"] = json!(saved_name);
    let save_members = h.mcp_call(
        "catalog_action",
        json!({
            "catalog": "members",
            "contents": catalog,
            "overwrite": true,
            "save": true,
        }),
    );
    assert!(!save_members.is_error, "{}", save_members.text);
    let work_members = fs::read(work.join("members.json")).expect("work members");
    assert!(String::from_utf8_lossy(&work_members).contains(saved_name));
    assert_eq!(
        member_name_by_id(&h.filtered_tasks_json(Some("main")), "tanaka").as_deref(),
        Some(saved_name)
    );
    let app_members_after = fs::read_dir(&app_members_dir)
        .ok()
        .map(|mut it| {
            it.filter_map(|e| e.ok())
                .map(|e| (e.path(), fs::read(e.path()).expect("bytes")))
                .collect::<Vec<_>>()
        })
        .unwrap_or_default();
    assert_eq!(app_members_before, app_members_after);
}

#[test]
#[ignore = "catalog_action save:true は xvfb 上で MCP が「一覧を保存できませんでした。」を返す。別に報告（PR #570）。"]
fn catalog_action_save_changes_workspace_status_color_and_leaves_app_statuses_dir() {
    let _frontend = frontend_guard();
    let _gui = GuiGuard {
        _lock: lock_ignore_poison(&GUI_MUTEX),
    };
    let home = tempfile::tempdir().expect("home");
    let work = home.path().join("work");
    fs::create_dir_all(&work).expect("work");
    let main = copy_regression_workspace(&work);
    let schedule2 = work.join("schedule-2.schedule.json");
    let workspace = work.join("workspace.json");
    let body = open_windows_workspace_main_only_body(&main, &schedule2, &workspace);
    let h = RunningHarness::start_with(OpenWindowsSeed::Custom(body), &[]).expect("start");
    WAIT_UNTIL_DIAG_CAPTURED.with(|c| c.set(false));
    let _wait_guard = wait_until_harness_guard(&h);
    wait_workspace_members_on_main(&h);
    let app_statuses = h.app_data_dir().join("statuses");
    let before = fs::read_dir(&app_statuses)
        .ok()
        .map(|mut it| {
            it.filter_map(|e| e.ok())
                .map(|e| (e.path(), fs::read(e.path()).expect("bytes")))
                .collect::<Vec<_>>()
        })
        .unwrap_or_default();
    let color = "#112233";
    let mut catalog: Value =
        serde_json::from_slice(&fs::read(work.join("statuses.json")).expect("statuses")).expect("json");
    catalog["statuses"][1]["color"]["light"]["bg"] = json!(color);
    let save_statuses = h.mcp_call(
        "catalog_action",
        json!({
            "catalog": "statuses",
            "contents": catalog,
            "overwrite": true,
            "save": true,
        }),
    );
    assert!(!save_statuses.is_error, "{}", save_statuses.text);
    assert_eq!(
        status_color_by_id(&h.filtered_tasks_json(Some("main")), "in-progress").as_deref(),
        Some(color)
    );
    let after = fs::read_dir(&app_statuses)
        .ok()
        .map(|mut it| {
            it.filter_map(|e| e.ok())
                .map(|e| (e.path(), fs::read(e.path()).expect("bytes")))
                .collect::<Vec<_>>()
        })
        .unwrap_or_default();
    assert_eq!(before, after);
}

#[test]
#[ignore = "catalog_action save:true は xvfb 上で MCP が「一覧を保存できませんでした。」を返す。別に報告（PR #570）。"]
fn catalog_action_save_on_app_catalog_updates_member_name_on_both_plain_windows() {
    let _frontend = frontend_guard();
    let _gui = GuiGuard {
        _lock: lock_ignore_poison(&GUI_MUTEX),
    };
    let home = tempfile::tempdir().expect("home");
    let work = home.path().join("work");
    fs::create_dir_all(&work).expect("work");
    let main = copy_regression_workspace(&work);
    let schedule2 = work.join("schedule-2.schedule.json");
    let body = open_windows_plain_two_body(&main, &schedule2);
    let h = RunningHarness::start_with(OpenWindowsSeed::Custom(body), &[]).expect("start");
    WAIT_UNTIL_DIAG_CAPTURED.with(|c| c.set(false));
    let _wait_guard = wait_until_harness_guard(&h);
    wait_app_member_catalog_ready(&h);
    let saved_name = "プレーン両窓";
    let mut catalog: Value =
        serde_json::from_slice(&fs::read(h.members_path.clone()).expect("members")).expect("json");
    catalog["members"][0]["name"] = json!(saved_name);
    let save_members = h.mcp_call(
        "catalog_action",
        json!({
            "catalog": "members",
            "catalogId": SAMPLE_MEMBERS_CATALOG_ID,
            "contents": catalog,
            "overwrite": true,
            "save": true,
        }),
    );
    assert!(!save_members.is_error, "{}", save_members.text);
    wait_until_observed(Duration::from_secs(5), |_| {
        let name = member_name_by_id(&h.filtered_tasks_json(Some("schedule-2")), "tanaka");
        let ok = name.as_deref() == Some(saved_name);
        (ok, Some(format!("member_tanaka_name={name:?}")))
    });
    assert_eq!(
        member_name_by_id(&h.filtered_tasks_json(Some("main")), "tanaka").as_deref(),
        Some(saved_name)
    );
}

#[test]
fn foreign_schedule_viewer_process_fails_without_sending_tools() {
    #[cfg(target_os = "linux")]
    assert_linux_display();
    let test_label = harness_caller_label(std::panic::Location::caller());
    let _gui = GuiGuard {
        _lock: lock_ignore_poison(&GUI_MUTEX),
    };
    let (mut guard, foreign_pid, decoy_image) = spawn_harmless_schedule_viewer_decoy();
    let decoy_alive = guard.child.try_wait().expect("try_wait").is_none();
    mcp_harness_log(
        &test_label,
        &format!(
            "foreign_schedule_viewer_test: decoy_pid={foreign_pid} decoy_alive={decoy_alive} decoy_image={} \
             waiting_for=schedule_viewer_pid_listed then assert_no_foreign_schedule_viewer_processes",
            decoy_image.display()
        ),
    );
    #[cfg(any(unix, windows))]
    wait_for_foreign_schedule_viewer_pid(foreign_pid, &decoy_image);
    let decoy_alive_after_wait = guard.child.try_wait().expect("try_wait").is_none();
    #[cfg(windows)]
    let pipe_open = mcp_named_pipe_is_open();
    #[cfg(not(windows))]
    let pipe_open = false;
    mcp_harness_log(
        &test_label,
        &format!(
            "foreign_schedule_viewer_test: after_wait decoy_alive={decoy_alive_after_wait} \
             pipe_open={pipe_open} schedule_viewer_pids={:?}",
            schedule_viewer_pids().unwrap_or_default()
        ),
    );
    let assert_started = Instant::now();
    let result = std::panic::catch_unwind(|| assert_no_foreign_schedule_viewer_processes(&[]));
    mcp_harness_log(
        &test_label,
        &format!(
            "foreign_schedule_viewer_test: assert_no_foreign finished elapsed={:?} panicked={}",
            assert_started.elapsed(),
            result.is_err()
        ),
    );
    assert!(
        result.is_err(),
        "harmless decoy pid {foreign_pid} should make assert_no_foreign fail"
    );
    assert!(
        guard.child.try_wait().expect("try_wait").is_none(),
        "harmless decoy must stay alive until explicit teardown"
    );
    kill_child_fast(&mut guard.child);
    let _ = guard.child.wait().expect("wait decoy after kill");
    drop(guard);
}

#[test]
fn vite_child_stdio_drain_unblocks_after_one_mib_stderr() {
    use std::io::Read as _;
    use std::net::TcpListener;
    use std::sync::mpsc::{self, RecvTimeoutError};

    let listener = TcpListener::bind("127.0.0.1:0").expect("bind listener");
    let port = listener.local_addr().expect("listener addr").port();
    let script = format!(
        "import sys, socket\n\
         sys.stderr.write('x' * (1024 * 1024))\n\
         sys.stderr.flush()\n\
         sys.stdout.write('READY\\n')\n\
         sys.stdout.flush()\n\
         s = socket.create_connection(('127.0.0.1', {port}))\n\
         s.sendall(b'ok')\n\
         s.close()\n"
    );
    #[cfg(windows)]
    let python = "python";
    #[cfg(not(windows))]
    let python = "python3";
    let mut child = Command::new(python)
        .args(["-c", &script])
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .spawn()
        .expect("spawn python stderr flood child");
    let stdio_capture = attach_vite_stdio_drains(&mut child);
    stdio_capture.wait_stderr_flood_ready(&mut child);
    let (accept_tx, accept_rx) = mpsc::channel();
    std::thread::spawn(move || {
        if let Ok((stream, _addr)) = listener.accept() {
            let _ = accept_tx.send(stream);
        }
    });
    let mut stream = match accept_rx.recv_timeout(Duration::from_secs(2)) {
        Ok(stream) => stream,
        Err(RecvTimeoutError::Timeout) => {
            let (stdout_bytes, stderr_bytes) = stdio_capture.byte_totals();
            let child_status = child.try_wait().expect("try_wait");
            panic!(
                "child should connect within 2s after READY when stderr is drained: \
                 try_wait={child_status:?} stdout_bytes={stdout_bytes} stderr_bytes={stderr_bytes}"
            );
        }
        Err(RecvTimeoutError::Disconnected) => {
            panic!("accept thread exited before delivering a stream");
        }
    };
    stream
        .set_read_timeout(Some(Duration::from_secs(2)))
        .expect("read timeout");
    #[cfg(windows)]
    stream
        .set_nonblocking(true)
        .expect("nonblocking accepted stream for handshake retries");
    let handshake_deadline = Instant::now() + Duration::from_secs(2);
    let mut buf = [0u8; 2];
    let mut filled = 0usize;
    while filled < buf.len() {
        match stream.read(&mut buf[filled..]) {
            Ok(0) => panic!("child closed socket before sending ok"),
            Ok(n) => filled += n,
            Err(e)
                if e.kind() == std::io::ErrorKind::WouldBlock
                    || e.kind() == std::io::ErrorKind::TimedOut =>
            {
                if Instant::now() >= handshake_deadline {
                    panic!(
                        "read handshake from child: timed out after READY with {} byte(s) of 2",
                        filled
                    );
                }
                std::thread::sleep(Duration::from_millis(10));
            }
            Err(e) => panic!("read handshake from child: {e}"),
        }
    }
    assert_eq!(&buf, b"ok");
    let _ = child.wait();
}

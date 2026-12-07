//! Issue #672 diag: Rust-side webview probe after `PageLoadEvent::Finished` (no Tauri invoke).

use std::sync::mpsc;
use std::thread;
use std::time::Duration;

use tauri::{AppHandle, Manager, Runtime};

const PROBE_JS: &str = r#"(function(){
  var root = document.querySelector('#root');
  var payload = {
    readyState: document.readyState,
    href: String(location.href),
    tauriInternals: typeof window.__TAURI_INTERNALS__,
    rootExists: !!root,
    rootChildCount: root ? root.childElementCount : -1,
    booted: !!window.__H605_BOOTED__,
    perfNow: typeof performance !== 'undefined' ? performance.now() : -1
  };
  var s = 'h605probe:' + JSON.stringify(payload);
  try { document.title = s; } catch (e) {}
  return s;
})()"#;

const READ_DOCUMENT_TITLE_JS: &str =
    r#"(function(){ try { return String(document.title); } catch (e) { return String(e); } })()"#;

pub(crate) fn schedule_after_page_finished<R: Runtime>(app: AppHandle<R>, label: String) {
    for (attempt, delay_s) in [(1u32, 3u64), (2, 8)] {
        let app = app.clone();
        let label = label.clone();
        thread::spawn(move || {
            thread::sleep(Duration::from_secs(delay_s));
            run_probe_attempt(&app, &label, attempt);
        });
    }
}

fn run_probe_attempt<R: Runtime>(app: &AppHandle<R>, label: &str, attempt: u32) {
    let label_for_log = label.to_string();
    let app_for_main = app.clone();
    let label = label.to_string();
    let (tx, rx) = mpsc::channel();
    if app
        .run_on_main_thread(move || {
            let out = probe_on_main(&app_for_main, &label, attempt);
            let _ = tx.send(out);
        })
        .is_err()
    {
        eprintln!(
            "[mcp-harness] h605_webview_probe: label={label_for_log} attempt={attempt} eval_ok=false title=(run_on_main_thread_failed) document_title="
        );
    } else {
        let _ = rx.recv();
    }
}

fn probe_on_main<R: Runtime>(
    app: &AppHandle<R>,
    label: &str,
    attempt: u32,
) -> Option<()> {
    let Some(webview) = app.get_webview_window(label) else {
        eprintln!(
            "[mcp-harness] h605_webview_probe: label={label} attempt={attempt} eval_ok=false title=(webview_missing) document_title="
        );
        return None;
    };

    let eval_ok = webview.eval(PROBE_JS).is_ok();
    thread::sleep(Duration::from_millis(300));
    let title = webview
        .title()
        .map(|t| collapse_log_field(&t))
        .unwrap_or_else(|e| format!("(title_err:{e})"));

    let document_title = if eval_ok {
        let (cb_tx, cb_rx) = mpsc::channel();
        let cb_ok = webview
            .eval_with_callback(READ_DOCUMENT_TITLE_JS, move |value| {
                let _ = cb_tx.send(collapse_log_field(&value));
            })
            .is_ok();
        if cb_ok {
            cb_rx
                .recv_timeout(Duration::from_secs(2))
                .unwrap_or_else(|_| "(document_title_timeout)".to_string())
        } else {
            "(document_title_read_err)".to_string()
        }
    } else {
        String::new()
    };

    eprintln!(
        "[mcp-harness] h605_webview_probe: label={label} attempt={attempt} eval_ok={eval_ok} title={title} document_title={document_title}"
    );
    Some(())
}

fn collapse_log_field(s: &str) -> String {
    s.replace('\r', "\\r")
        .replace('\n', "\\n")
        .replace('\t', "\\t")
}
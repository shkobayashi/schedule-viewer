//! Issue #672 diag: Rust-side webview probe after `PageLoadEvent::Finished` (no Tauri invoke).

use std::sync::mpsc::{self, RecvTimeoutError};
use std::thread;
use std::time::Duration;

use tauri::{AppHandle, Manager, Runtime};

const PROBE_JS: &str = r#"(function(){
  var root = document.querySelector('#root');
  var cspMeta = document.querySelector('meta[http-equiv="Content-Security-Policy"]');
  var badRes = [];
  if (typeof performance !== 'undefined' && performance.getEntriesByType) {
    var res = performance.getEntriesByType('resource');
    for (var i = 0; i < res.length && badRes.length < 8; i++) {
      var e = res[i];
      var rs = e.responseStatus;
      if (rs === 0 || rs >= 400) {
        badRes.push({
          name: e.name,
          responseStatus: rs,
          encodedBodySize: e.encodedBodySize
        });
      }
    }
  }
  var loadErrors = window.__H605_LOAD_ERRORS__;
  if (!Array.isArray(loadErrors)) {
    loadErrors = [];
  } else if (loadErrors.length > 8) {
    loadErrors = loadErrors.slice(0, 8);
  }
  var payload = {
    readyState: document.readyState,
    href: String(location.href),
    tauriInternals: typeof window.__TAURI_INTERNALS__,
    rootExists: !!root,
    rootChildCount: root ? root.childElementCount : -1,
    booted: !!window.__H605_BOOTED__,
    htmlBooted: !!window.__H605_HTML__,
    viteErrorOverlay: !!document.querySelector('vite-error-overlay'),
    cspMetaContent: cspMeta ? String(cspMeta.getAttribute('content') || '') : '',
    loadErrors: loadErrors,
    badResources: badRes,
    perfNow: typeof performance !== 'undefined' ? performance.now() : -1
  };
  var s = 'h605probe:' + JSON.stringify(payload);
  try { document.title = s; } catch (e) {}
  return s;
})()"#;

const CALLBACK_WAIT: Duration = Duration::from_secs(5);

enum ProbeCallbackSignal {
    Completed,
    FailedOnMain,
}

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
            dispatch_probe_eval(&app_for_main, &label, attempt, tx);
        })
        .is_err()
    {
        eprintln!(
            "[mcp-harness] h605_webview_probe: label={label_for_log} attempt={attempt} eval_ok=false document_title=(run_on_main_thread_failed)"
        );
        return;
    }

    match rx.recv_timeout(CALLBACK_WAIT) {
        Ok(ProbeCallbackSignal::Completed) | Ok(ProbeCallbackSignal::FailedOnMain) => {}
        Err(RecvTimeoutError::Timeout) => {
            eprintln!(
                "[mcp-harness] h605_webview_probe: label={label_for_log} attempt={attempt} eval_ok=true document_title=(callback_timeout)"
            );
        }
        Err(RecvTimeoutError::Disconnected) => {
            eprintln!(
                "[mcp-harness] h605_webview_probe: label={label_for_log} attempt={attempt} eval_ok=false document_title=(callback_channel_disconnected)"
            );
        }
    }
}

fn dispatch_probe_eval<R: Runtime>(
    app: &AppHandle<R>,
    label: &str,
    attempt: u32,
    tx: mpsc::Sender<ProbeCallbackSignal>,
) {
    let Some(webview) = app.get_webview_window(label) else {
        eprintln!(
            "[mcp-harness] h605_webview_probe: label={label} attempt={attempt} eval_ok=false document_title=(webview_missing)"
        );
        let _ = tx.send(ProbeCallbackSignal::FailedOnMain);
        return;
    };

    let label_for_callback = label.to_string();
    let tx_callback = tx.clone();
    match webview.eval_with_callback(PROBE_JS, move |value| {
        let document_title = collapse_log_field(&value);
        eprintln!(
            "[mcp-harness] h605_webview_probe: label={label_for_callback} attempt={attempt} eval_ok=true document_title={document_title}"
        );
        let _ = tx_callback.send(ProbeCallbackSignal::Completed);
    }) {
        Ok(()) => {}
        Err(err) => {
            eprintln!(
                "[mcp-harness] h605_webview_probe: label={label} attempt={attempt} eval_ok=false document_title=(eval_dispatch_err:{err})"
            );
            let _ = tx.send(ProbeCallbackSignal::FailedOnMain);
        }
    }
}

fn collapse_log_field(s: &str) -> String {
    s.replace('\r', "\\r")
        .replace('\n', "\\n")
        .replace('\t', "\\t")
}
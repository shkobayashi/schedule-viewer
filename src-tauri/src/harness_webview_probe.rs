//! Issue #672 diag: Rust-side webview probe after `PageLoadEvent::Finished` (no Tauri invoke).

use std::sync::mpsc::{self, RecvTimeoutError};
use std::thread;
use std::time::Duration;

use tauri::{AppHandle, Manager, Runtime};

const PROBE_JS: &str = r#"(function(){
  function trunc(v, n) {
    if (v === null || v === undefined) return v;
    var s = String(v);
    return s.length <= n ? s : s.slice(0, n);
  }
  function capArr(a, n) {
    if (!Array.isArray(a)) return [];
    return a.length > n ? a.slice(0, n) : a;
  }
  function mapLoadErrors(list) {
    var out = [];
    for (var i = 0; i < list.length && out.length < 8; i++) {
      var e = list[i];
      if (!e || typeof e !== 'object') continue;
      out.push({
        kind: trunc(e.kind, 40),
        tagName: trunc(e.tagName, 16),
        type: trunc(e.type, 24),
        src: trunc(e.src, 240),
        timeStamp: e.timeStamp,
        message: trunc(e.message, 200),
        filename: trunc(e.filename, 200),
        lineno: e.lineno,
        colno: e.colno,
        errorName: trunc(e.errorName, 80),
        errorMessage: trunc(e.errorMessage, 200),
        errorStack: trunc(e.errorStack, 400),
        blockedURI: trunc(e.blockedURI, 200),
        violatedDirective: trunc(e.violatedDirective, 120),
        scriptSrcs: capArr(e.scriptSrcs, 12)
      });
    }
    return out;
  }
  function mapRefetch(list) {
    var out = [];
    for (var i = 0; i < list.length && out.length < 24; i++) {
      var e = list[i];
      if (!e || typeof e !== 'object') continue;
      out.push({
        url: trunc(e.url, 240),
        status: e.status,
        contentType: trunc(e.contentType, 80),
        byteLength: e.byteLength,
        preview: trunc(e.preview, 80),
        looksLikeHtml: !!e.looksLikeHtml,
        errorName: trunc(e.errorName, 80),
        errorMessage: trunc(e.errorMessage, 120)
      });
    }
    return out;
  }
  function mapSrcResources(list) {
    var out = [];
    for (var i = 0; i < list.length && out.length < 20; i++) {
      var e = list[i];
      if (!e || typeof e !== 'object') continue;
      out.push({
        name: trunc(e.name, 240),
        responseStatus: e.responseStatus,
        transferSize: e.transferSize,
        encodedBodySize: e.encodedBodySize,
        decodedBodySize: e.decodedBodySize,
        nextHopProtocol: trunc(e.nextHopProtocol, 24),
        duration: e.duration
      });
    }
    function resourceTracked(name) {
      if (name.indexOf('main.tsx') >= 0 || name.indexOf('@vite/client') >= 0 || name.indexOf('/src/') >= 0 || name.indexOf('.vite/deps') >= 0) {
        return true;
      }
      if (name.indexOf('/assets/') >= 0) {
        return true;
      }
      try {
        var u = new URL(name, location.href);
        if (u.origin !== location.origin) {
          return false;
        }
        return /\.(js|mjs|cjs|css)(\?|$)/.test(u.pathname);
      } catch (_e) {
        return false;
      }
    }
    if (out.length < 20 && typeof performance !== 'undefined' && performance.getEntriesByType) {
      var res = performance.getEntriesByType('resource');
      for (var j = 0; j < res.length && out.length < 20; j++) {
        var r = res[j];
        var name = r.name || '';
        if (!resourceTracked(name)) {
          continue;
        }
        out.push({
          name: trunc(name, 240),
          responseStatus: r.responseStatus,
          transferSize: r.transferSize,
          encodedBodySize: r.encodedBodySize,
          decodedBodySize: r.decodedBodySize,
          nextHopProtocol: trunc(r.nextHopProtocol || '', 24),
          duration: r.duration
        });
      }
    }
    return out;
  }
  function scriptSrcUrls(maxCount) {
    var urls = [];
    var nodes = document.querySelectorAll('script[src]');
    for (var i = 0; i < nodes.length && urls.length < maxCount; i++) {
      urls.push(trunc(String(nodes[i].src), 240));
    }
    return urls;
  }
  var root = document.querySelector('#root');
  var cspMeta = document.querySelector('meta[http-equiv="Content-Security-Policy"]');
  var badRes = [];
  if (typeof performance !== 'undefined' && performance.getEntriesByType) {
    var res = performance.getEntriesByType('resource');
    for (var i = 0; i < res.length && badRes.length < 12; i++) {
      var e = res[i];
      var rs = e.responseStatus;
      var name = e.name || '';
      var scriptish = /\.(js|tsx?|mjs|cjs)(\?|$)/.test(name) || name.indexOf('.vite/deps') >= 0;
      var keep = rs === 0 || rs >= 400 || rs === 304 || (e.transferSize === 0 && scriptish);
      if (!keep) continue;
      badRes.push({
        name: trunc(name, 240),
        responseStatus: rs,
        encodedBodySize: e.encodedBodySize,
        transferSize: e.transferSize
      });
    }
  }
  var loadErrors = mapLoadErrors(capArr(window.__H605_LOAD_ERRORS__, 8));
  var refetch = mapRefetch(capArr(window.__H605_REFETCH__, 24));
  var srcResources = mapSrcResources(capArr(window.__H605_SRC_RESOURCES__, 20));
  var payload = {
    readyState: document.readyState,
    href: trunc(String(location.href), 240),
    tauriInternals: typeof window.__TAURI_INTERNALS__,
    rootExists: !!root,
    rootChildCount: root ? root.childElementCount : -1,
    booted: !!window.__H605_BOOTED__,
    htmlBooted: !!window.__H605_HTML__,
    viteErrorOverlay: !!document.querySelector('vite-error-overlay'),
    cspMetaContent: trunc(cspMeta ? String(cspMeta.getAttribute('content') || '') : '', 200),
    loadErrors: loadErrors,
    refetch: refetch,
    srcResources: srcResources,
    badResources: badRes,
    scriptSrcs: scriptSrcUrls(12),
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
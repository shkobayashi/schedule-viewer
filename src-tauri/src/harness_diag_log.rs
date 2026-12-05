//! Issue #672: millisecond timestamps for `[mcp-harness]` diagnostics.

use std::path::Path;

pub(crate) fn ts_ms() -> u128 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_millis())
        .unwrap_or(0)
}

pub(crate) fn file_mtime_ns(path: &Path) -> String {
    path.metadata()
        .ok()
        .and_then(|meta| meta.modified().ok())
        .and_then(|t| t.duration_since(std::time::UNIX_EPOCH).ok())
        .map(|d| d.as_nanos().to_string())
        .unwrap_or_else(|| "(none)".to_string())
}

pub(crate) fn trace_cmd_begin(cmd: &str, detail: &str) {
    eprintln!(
        "[mcp-harness] h4_cmd: name={cmd} phase=begin {detail} ts_ms={}",
        ts_ms()
    );
}

pub(crate) fn trace_cmd_end(cmd: &str, ok: bool, detail: &str) {
    eprintln!(
        "[mcp-harness] h4_cmd: name={cmd} phase={} {detail} ts_ms={}",
        if ok { "ok" } else { "err" },
        ts_ms()
    );
}
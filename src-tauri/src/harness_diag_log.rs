//! Issue #672 / #714: millisecond timestamps for `[mcp-harness]` diagnostics.

pub(crate) fn ts_ms() -> u128 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_millis())
        .unwrap_or(0)
}
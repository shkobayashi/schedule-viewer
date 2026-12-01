use std::fs;
use std::io::Write;
use std::path::Path;

pub const CLOSE_TRACE_FILE: &str = "close-trace.jsonl";
const MAX_TRACE_BYTES: u64 = 256 * 1024;
const MAX_LINE_BYTES: usize = 4096;

pub fn validate_close_trace_line(line: &str) -> bool {
    line.starts_with("[mcp-harness]") && !line.contains('\n') && line.len() <= MAX_LINE_BYTES
}

fn trim_trace_file(path: &Path) {
    let Ok(meta) = fs::metadata(path) else {
        return;
    };
    if meta.len() <= MAX_TRACE_BYTES {
        return;
    }
    let Ok(text) = fs::read_to_string(path) else {
        return;
    };
    let keep_from = text.len().saturating_sub((MAX_TRACE_BYTES / 2) as usize);
    let trimmed = if keep_from == 0 {
        text
    } else {
        let rest = &text[keep_from..];
        rest.split_once('\n')
            .map(|(_, tail)| tail.to_string())
            .unwrap_or_else(|| rest.to_string())
    };
    let _ = fs::write(path, trimmed);
}

pub fn try_append_close_trace(app_data: &Path, line: &str) {
    if !validate_close_trace_line(line) {
        return;
    }
    let _ = try_append_close_trace_inner(app_data, line);
}

fn try_append_close_trace_inner(app_data: &Path, line: &str) -> Result<(), ()> {
    fs::create_dir_all(app_data).map_err(|_| ())?;
    let path = app_data.join(CLOSE_TRACE_FILE);
    trim_trace_file(&path);
    let mut text = line.to_string();
    text.push('\n');
    let mut file = fs::OpenOptions::new()
        .create(true)
        .append(true)
        .open(&path)
        .map_err(|_| ())?;
    file.write_all(text.as_bytes()).map_err(|_| ())?;
    Ok(())
}

pub fn emit_close_harness_trace(app_data: Option<&Path>, line: &str) {
    if !validate_close_trace_line(line) {
        return;
    }
    eprintln!("{line}");
    if let Some(dir) = app_data {
        try_append_close_trace(dir, line);
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::sync::atomic::{AtomicU64, Ordering};

    static TRACE_COUNTER: AtomicU64 = AtomicU64::new(0);

    fn temp_app_data() -> std::path::PathBuf {
        let n = TRACE_COUNTER.fetch_add(1, Ordering::Relaxed);
        std::env::temp_dir().join(format!("sv-close-trace-test-{n}"))
    }

    #[test]
    fn rejects_lines_without_prefix() {
        assert!(!validate_close_trace_line("plain log"));
        assert!(validate_close_trace_line(
            "[mcp-harness] h627_close_entry: isDirty=true"
        ));
    }

    #[test]
    fn append_and_read_trace_line() {
        let app_data = temp_app_data();
        let _ = fs::remove_dir_all(&app_data);
        let line = "[mcp-harness] h627_recovery_close: action=write";
        try_append_close_trace(&app_data, line);
        let text = fs::read_to_string(app_data.join(CLOSE_TRACE_FILE)).unwrap();
        assert_eq!(text.trim(), line);
        let _ = fs::remove_dir_all(&app_data);
    }
}
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::collections::HashMap;
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::{mpsc, OnceLock};
use std::thread;
use tauri::webview::PageLoadEvent;
use tauri::{AppHandle, Manager, WebviewUrl, WebviewWindowBuilder};

use crate::harness_diag_log;

use crate::{
    read_utf8, read_utf8_limited, schedule_drop::ExternalDropQueue, write_utf8_atomic,
    MAX_SCHEDULE_BYTES, SCHEDULE_FILE_NOT_FOUND,
};

const OPEN_WINDOWS_FILE: &str = "open-windows.json";
pub const PENDING_STARTUP_STAGES_FILE: &str = "pending-startup-stages.jsonl";
/// 設定ファイルを読み込めませんでした。中のスケジュールは開いていません。
pub const PENDING_STARTUP_STAGE_WORKSPACE_FAILED: &str = "pending-workspace-failed";

pub fn append_pending_startup_stage(
    app_data: &Path,
    label: &str,
    stage: &str,
) -> Result<(), String> {
    fs::create_dir_all(app_data).map_err(|e| format!("アプリデータを準備できません: {}", e))?;
    let path = app_data.join(PENDING_STARTUP_STAGES_FILE);
    let line = serde_json::json!({ "label": label, "stage": stage });
    let mut text = serde_json::to_string(&line).map_err(|e| e.to_string())?;
    text.push('\n');
    use std::io::Write;
    let mut file = fs::OpenOptions::new()
        .create(true)
        .append(true)
        .open(&path)
        .map_err(|e| format!("起動記録を書けません: {}", e))?;
    file.write_all(text.as_bytes())
        .map_err(|e| format!("起動記録を書けません: {}", e))?;
    Ok(())
}
const RECOVERY_DIR: &str = "schedule-recovery";
const FILTER_DIR: &str = "schedule-filters";
const LEGACY_LAST: &str = "last-schedule.json";
const LEGACY_RECOVERY: &str = "schedule-recovery.json";

pub const MAX_FILTER_BYTES: u64 = 64 * 1024;

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq, Eq)]
pub struct OpenWindowEntry {
    pub label: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub path: Option<String>,
    #[serde(
        rename = "workspacePath",
        default,
        skip_serializing_if = "Option::is_none"
    )]
    pub workspace_path: Option<String>,
    #[serde(default, skip_serializing_if = "is_false")]
    pub sample: bool,
}

fn is_false(value: &bool) -> bool {
    !*value
}

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq, Eq)]
pub struct OpenWindowsFile {
    #[serde(rename = "focusedLabel")]
    pub focused_label: String,
    pub windows: Vec<OpenWindowEntry>,
}

#[derive(Clone, Debug, Default)]
pub struct PendingWindowOpen {
    pub path: String,
    pub contents: String,
    pub workspace_path: Option<String>,
}

#[derive(Default)]
pub struct WindowSessionState {
    pub pending_opens: HashMap<String, PendingWindowOpen>,
    pub startup_spawned: bool,
    /// 最近フォーカスした順。末尾が新しい。
    pub focus_order: Vec<String>,
    pub quit_active: bool,
    pub quitting: bool,
    pub quit_labels: Vec<String>,
    pub quit_ready: Vec<String>,
    /// 終了を確定した時点の、パスごとの控えの書き手。
    pub quit_recovery_owners: HashMap<String, String>,
    pub startup_settled_labels: Vec<String>,
    pub startup_auto_update_at_startup: HashMap<String, bool>,
    pub update_check_claimed: bool,
    pub update_active: bool,
    pub update_labels: Vec<String>,
    pub update_ready: Vec<String>,
    pub update_recovery_persisted: Vec<String>,
    pub update_install_label: Option<String>,
    pub updating: bool,
    pub update_recovery_owners: HashMap<String, String>,
    pub application_update_ui_json: Option<String>,
    pub external_drop_queue: ExternalDropQueue,
    /// 起動復旧の確認ダイアログを閉じ、外部ドロップを受け付けられるウィンドウ。
    pub external_drop_ready_labels: Vec<String>,
    /// 起動復旧で窓を作ったあと、全窓の起動が落ち着くまで記録の前面を守る。
    pub startup_focus_hold: Option<StartupFocusHold>,
}

/// 起動復旧で作った窓が、表示や WebView の初期化のときに OS のフォーカスを取っても、
/// 記録の前面（`focusedLabel`）を書き換えないための保留。
#[derive(Clone, Debug)]
pub struct StartupFocusHold {
    pub target: String,
    pub started: std::time::Instant,
}

/// 保留が残ったままにならないための上限。過ぎたら OS のフォーカスをそのまま記録する。
pub const STARTUP_FOCUS_HOLD_LIMIT: std::time::Duration = std::time::Duration::from_secs(30);

/// OS のフォーカスで `label` を記録の前面に書くのを、起動時の保留が止めるとき true。
pub fn startup_focus_hold_blocks(
    hold: Option<&StartupFocusHold>,
    label: &str,
    now: std::time::Instant,
) -> bool {
    let Some(hold) = hold else {
        return false;
    };
    if now.saturating_duration_since(hold.started) >= STARTUP_FOCUS_HOLD_LIMIT {
        return false;
    }
    hold.target != label
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum RecoveryPersist {
    Write,
    Delete,
    Skip,
}

impl RecoveryPersist {
    pub fn as_str(self) -> &'static str {
        match self {
            Self::Write => "write",
            Self::Delete => "delete",
            Self::Skip => "skip",
        }
    }
}

pub fn note_window_focus(state: &mut WindowSessionState, label: &str) {
    state.focus_order.retain(|existing| existing != label);
    state.focus_order.push(label.to_string());
}

pub fn forget_window_focus(state: &mut WindowSessionState, label: &str) {
    state.focus_order.retain(|existing| existing != label);
}

/// `windows` は `(ラベル, パス)`。同じパスでは、最後に前面だったウィンドウを返す。
pub fn recovery_owner_label(
    focus_order_newest_last: &[String],
    windows: &[(String, String)],
    path: &str,
) -> Option<String> {
    for label in focus_order_newest_last.iter().rev() {
        if windows
            .iter()
            .any(|(window, open)| window == label && open == path)
        {
            return Some(label.clone());
        }
    }
    windows
        .iter()
        .find(|(_, open)| open == path)
        .map(|(label, _)| label.clone())
}

pub fn recovery_owners_by_path(
    focus_order_newest_last: &[String],
    windows: &[(String, String)],
) -> HashMap<String, String> {
    let mut owners = HashMap::new();
    for (_, path) in windows {
        if owners.contains_key(path) {
            continue;
        }
        if let Some(label) = recovery_owner_label(focus_order_newest_last, windows, path) {
            owners.insert(path.clone(), label);
        }
    }
    owners
}

pub fn all_webview_windows_listed(app: &AppHandle, labels: &[String]) -> bool {
    let open: Vec<String> = app.webview_windows().keys().cloned().collect();
    if open.is_empty() {
        return false;
    }
    open.iter()
        .all(|label| labels.iter().any(|item| item == label))
}

pub fn all_windows_startup_settled(app: &AppHandle, settled: &[String]) -> bool {
    all_webview_windows_listed(app, settled)
}

pub fn all_windows_external_drop_ready(app: &AppHandle, ready: &[String]) -> bool {
    all_webview_windows_listed(app, ready)
}

pub fn any_startup_auto_update_enabled(
    open_labels: &[String],
    flags: &HashMap<String, bool>,
) -> bool {
    open_labels
        .iter()
        .any(|label| flags.get(label) == Some(&true))
}

pub fn forget_startup_settlement(state: &mut WindowSessionState, label: &str) {
    state
        .startup_settled_labels
        .retain(|existing| existing != label);
    state
        .external_drop_ready_labels
        .retain(|existing| existing != label);
    state.startup_auto_update_at_startup.remove(label);
}

pub fn recovery_live_persist(owner: bool, dirty: bool) -> RecoveryPersist {
    if !owner {
        return RecoveryPersist::Skip;
    }
    if dirty {
        RecoveryPersist::Write
    } else {
        RecoveryPersist::Delete
    }
}

pub fn recovery_close_persist(
    owner: bool,
    other_windows: usize,
    dirty: bool,
    quitting: bool,
    updating: bool,
) -> RecoveryPersist {
    if quitting || updating {
        return recovery_live_persist(owner, dirty);
    }
    if other_windows == 0 {
        return if dirty {
            RecoveryPersist::Write
        } else {
            RecoveryPersist::Delete
        };
    }
    RecoveryPersist::Skip
}

pub(crate) fn sha256_hex(bytes: &[u8]) -> String {
    Sha256::digest(bytes)
        .as_slice()
        .iter()
        .map(|byte| format!("{byte:02x}"))
        .collect()
}

pub fn path_recovery_key(path: &str) -> String {
    sha256_hex(path.as_bytes())
}

pub fn open_windows_path(app_data: &Path) -> PathBuf {
    app_data.join(OPEN_WINDOWS_FILE)
}

pub fn recovery_dir(app_data: &Path) -> PathBuf {
    app_data.join(RECOVERY_DIR)
}

pub fn recovery_path_for(app_data: &Path, schedule_path: &str) -> PathBuf {
    recovery_dir(app_data).join(format!("{}.json", path_recovery_key(schedule_path)))
}

pub fn read_open_windows(app_data: &Path) -> Result<OpenWindowsFile, String> {
    let path = open_windows_path(app_data);
    if !path.is_file() {
        return Ok(OpenWindowsFile {
            focused_label: "main".to_string(),
            windows: vec![OpenWindowEntry {
                label: "main".to_string(),
                path: None,
                workspace_path: None,
                sample: true,
            }],
        });
    }
    let text = read_utf8(&path, MAX_SCHEDULE_BYTES)?;
    serde_json::from_str(&text).map_err(|_| "ウィンドウ一覧の形式が正しくありません。".to_string())
}

fn write_open_windows_traced(
    app_data: &Path,
    file: &OpenWindowsFile,
    op: &str,
    trigger: &str,
) -> Result<(), String> {
    fs::create_dir_all(app_data).map_err(|e| format!("アプリデータを準備できません: {}", e))?;
    let text = serde_json::to_string_pretty(file)
        .map_err(|e| format!("ウィンドウ一覧を保存できません: {}", e))?;
    write_utf8_atomic(&open_windows_path(app_data), &text)?;
    let window_labels: Vec<String> = file.windows.iter().map(|e| e.label.clone()).collect();
    eprintln!(
        "[mcp-harness] h4_open_windows_write: op={op} trigger={trigger} window_labels={window_labels:?} ts_ms={}",
        harness_diag_log::ts_ms()
    );
    Ok(())
}

pub fn dedupe_open_windows(file: OpenWindowsFile) -> OpenWindowsFile {
    let focused = file.focused_label.clone();
    let mut kept: Vec<OpenWindowEntry> = Vec::new();
    let mut path_owner: HashMap<String, String> = HashMap::new();

    for entry in file.windows {
        if entry.sample || entry.path.is_none() {
            kept.push(entry);
            continue;
        }
        let path = entry.path.clone().unwrap_or_default();
        if let Some(owner) = path_owner.get(&path) {
            if entry.label == focused {
                kept.retain(|existing| existing.path.as_deref() != Some(path.as_str()));
                kept.push(entry.clone());
                path_owner.insert(path, entry.label.clone());
            } else if owner != &focused {
                continue;
            }
            continue;
        }
        path_owner.insert(path, entry.label.clone());
        kept.push(entry);
    }

    if kept.is_empty() {
        kept.push(OpenWindowEntry {
            label: "main".to_string(),
            path: None,
            workspace_path: None,
            sample: true,
        });
    }
    let focused_label = if kept.iter().any(|w| w.label == focused) {
        focused
    } else {
        kept[0].label.clone()
    };
    OpenWindowsFile {
        focused_label,
        windows: kept,
    }
}

fn legacy_path_field(text: &str) -> Option<String> {
    let value = serde_json::from_str::<serde_json::Value>(text).ok()?;
    let path = value.get("path").and_then(|item| item.as_str())?;
    let trimmed = path.trim();
    if trimmed.is_empty() {
        None
    } else {
        Some(trimmed.to_string())
    }
}

pub fn migrate_legacy_session(app_data: &Path) -> Result<(), String> {
    if open_windows_path(app_data).is_file() {
        return Ok(());
    }
    fs::create_dir_all(app_data).map_err(|e| format!("アプリデータを準備できません: {}", e))?;
    fs::create_dir_all(recovery_dir(app_data))
        .map_err(|e| format!("アプリデータを準備できません: {}", e))?;

    let last_path = app_data.join(LEGACY_LAST);
    let legacy_recovery = app_data.join(LEGACY_RECOVERY);

    let mut remembered_path = if last_path.is_file() {
        let text = read_utf8(&last_path, MAX_SCHEDULE_BYTES)?;
        legacy_path_field(&text)
    } else {
        None
    };

    if legacy_recovery.is_file() {
        let text = read_utf8_limited(
            &legacy_recovery,
            MAX_SCHEDULE_BYTES,
            "復旧用の控えが大きすぎます（上限 10 MB）",
        )?;
        if let Some(path) = legacy_path_field(&text) {
            if remembered_path.is_none() {
                remembered_path = Some(path.clone());
            }
            let target = recovery_path_for(app_data, &path);
            if !target.exists() {
                write_utf8_atomic(&target, &text)?;
            }
        }
        fs::remove_file(&legacy_recovery)
            .map_err(|e| format!("復旧用の控えを削除できません: {}", e))?;
    }

    let entry = if let Some(path) = remembered_path {
        OpenWindowEntry {
            label: "main".to_string(),
            path: Some(path),
            workspace_path: None,
            sample: false,
        }
    } else {
        OpenWindowEntry {
            label: "main".to_string(),
            path: None,
            workspace_path: None,
            sample: true,
        }
    };

    let file = OpenWindowsFile {
        focused_label: "main".to_string(),
        windows: vec![entry],
    };
    write_open_windows_traced(app_data, &file, "migrate", "migrate_legacy_session")?;

    if last_path.exists() {
        let _ = fs::remove_file(&last_path);
    }
    Ok(())
}

pub fn entry_for_label<'a>(file: &'a OpenWindowsFile, label: &str) -> Option<&'a OpenWindowEntry> {
    file.windows.iter().find(|entry| entry.label == label)
}

/// スケジュールのパスを記録し直すときの設定ファイルのパス。
/// 直接開いたときは常に外す。同じスケジュールパスなら既存の束縛を残す。
pub fn workspace_path_for_schedule_record(
    existing: Option<&OpenWindowEntry>,
    new_schedule_path: &str,
    preserve_workspace_binding: bool,
) -> Option<String> {
    if !preserve_workspace_binding {
        return None;
    }
    let entry = existing?;
    let workspace = entry.workspace_path.as_ref()?;
    if entry.path.as_deref() == Some(new_schedule_path) {
        Some(workspace.clone())
    } else {
        None
    }
}

pub fn upsert_window_path(
    app_data: &Path,
    label: &str,
    path: Option<&str>,
    workspace_path: Option<&str>,
    sample: bool,
) -> Result<(), String> {
    let mut file = read_open_windows(app_data)?;
    if let Some(entry) = file.windows.iter_mut().find(|e| e.label == label) {
        entry.path = path.map(str::to_string);
        entry.workspace_path = workspace_path.map(str::to_string);
        entry.sample = sample && path.is_none();
    } else {
        file.windows.push(OpenWindowEntry {
            label: label.to_string(),
            path: path.map(str::to_string),
            workspace_path: workspace_path.map(str::to_string),
            sample: sample && path.is_none(),
        });
    }
    write_open_windows_traced(app_data, &file, "upsert", "upsert_window_path")
}

pub fn remove_window_label(app_data: &Path, label: &str) -> Result<(), String> {
    let mut file = read_open_windows(app_data)?;
    file.windows.retain(|entry| entry.label != label);
    if file.focused_label == label {
        file.focused_label = file
            .windows
            .first()
            .map(|entry| entry.label.clone())
            .unwrap_or_else(|| "main".to_string());
    }
    if file.windows.is_empty() {
        file.windows.push(OpenWindowEntry {
            label: "main".to_string(),
            path: None,
            workspace_path: None,
            sample: true,
        });
        file.focused_label = "main".to_string();
    }
    write_open_windows_traced(app_data, &file, "remove", "remove_window_label")
}

fn log_focused_label_write(label: &str, trigger: &str) {
    let ts_ms = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_millis())
        .unwrap_or(0);
    eprintln!(
        "[mcp-harness] h5_focused_label_write: label={label} trigger={trigger} ts_ms={ts_ms}"
    );
}

pub fn set_focused_label(app_data: &Path, label: &str, trigger: &str) -> Result<(), String> {
    let mut file = read_open_windows(app_data)?;
    if file.windows.iter().any(|entry| entry.label == label) {
        file.focused_label = label.to_string();
        log_focused_label_write(label, trigger);
        write_open_windows_traced(app_data, &file, "set_focus", trigger)
    } else {
        Ok(())
    }
}

pub fn read_recovery_for_path(
    app_data: &Path,
    schedule_path: &str,
) -> Result<Option<String>, String> {
    let path = recovery_path_for(app_data, schedule_path);
    if !path.is_file() {
        return Ok(None);
    }
    Ok(Some(read_utf8_limited(
        &path,
        MAX_SCHEDULE_BYTES,
        "復旧用の控えが大きすぎます（上限 10 MB）",
    )?))
}

pub fn write_recovery_for_path(
    app_data: &Path,
    schedule_path: &str,
    contents: &str,
) -> Result<(), String> {
    if contents.len() as u64 > MAX_SCHEDULE_BYTES {
        return Err("復旧用の控えが大きすぎます（上限 10 MB）".to_string());
    }
    fs::create_dir_all(recovery_dir(app_data))
        .map_err(|e| format!("アプリデータを準備できません: {}", e))?;
    write_utf8_atomic(&recovery_path_for(app_data, schedule_path), contents)?;
    eprintln!(
        "[mcp-harness] h4_recovery_draft_write: schedule_path={schedule_path} bytes={} ts_ms={}",
        contents.len(),
        harness_diag_log::ts_ms()
    );
    Ok(())
}

pub fn delete_recovery_for_path(app_data: &Path, schedule_path: &str) -> Result<(), String> {
    let path = recovery_path_for(app_data, schedule_path);
    if path.exists() {
        fs::remove_file(&path).map_err(|e| format!("復旧用の控えを削除できません: {}", e))?;
        eprintln!(
            "[mcp-harness] h4_recovery_draft_delete: schedule_path={schedule_path} deleted=true ts_ms={}",
            harness_diag_log::ts_ms()
        );
    } else {
        eprintln!(
            "[mcp-harness] h4_recovery_draft_delete: schedule_path={schedule_path} deleted=false ts_ms={}",
            harness_diag_log::ts_ms()
        );
    }
    Ok(())
}

pub fn filter_dir(app_data: &Path) -> PathBuf {
    app_data.join(FILTER_DIR)
}

pub fn filter_path_for(app_data: &Path, schedule_path: &str) -> PathBuf {
    filter_dir(app_data).join(format!("{}.json", path_recovery_key(schedule_path)))
}

pub fn read_filter_for_path(
    app_data: &Path,
    schedule_path: &str,
) -> Result<Option<String>, String> {
    let path = filter_path_for(app_data, schedule_path);
    if !path.is_file() {
        return Ok(None);
    }
    Ok(Some(read_utf8_limited(
        &path,
        MAX_FILTER_BYTES,
        "絞り込みの記録が大きすぎます（上限 64 KB）",
    )?))
}

pub fn write_filter_for_path(
    app_data: &Path,
    schedule_path: &str,
    contents: &str,
) -> Result<(), String> {
    if contents.len() as u64 > MAX_FILTER_BYTES {
        return Err("絞り込みの記録が大きすぎます（上限 64 KB）".to_string());
    }
    fs::create_dir_all(filter_dir(app_data))
        .map_err(|e| format!("アプリデータを準備できません: {}", e))?;
    write_utf8_atomic(&filter_path_for(app_data, schedule_path), contents)
}

pub fn delete_filter_for_path(app_data: &Path, schedule_path: &str) -> Result<(), String> {
    let path = filter_path_for(app_data, schedule_path);
    if path.exists() {
        fs::remove_file(&path).map_err(|e| format!("絞り込みの記録を削除できません: {}", e))?;
    }
    Ok(())
}

fn next_schedule_window_label_with_live(
    session: &WindowSessionState,
    is_label_live: impl Fn(&str) -> bool,
) -> Result<String, String> {
    let mut index = 2;
    loop {
        let label = format!("schedule-{index}");
        if is_label_live(&label) || session.pending_opens.contains_key(&label) {
            index += 1;
            if index > 10_000 {
                return Err("ウィンドウをこれ以上開けません。".to_string());
            }
            continue;
        }
        return Ok(label);
    }
}

/// ラベル選定と pending 予約を同一 `WindowSessionState` 操作の中で行う。`create_schedule_window` は live 判定を渡して呼ぶ。
pub fn reserve_next_schedule_window_open_with_live(
    session: &mut WindowSessionState,
    is_label_live: impl Fn(&str) -> bool,
    path: String,
    contents: String,
    workspace_path: Option<String>,
) -> Result<String, String> {
    let label = next_schedule_window_label_with_live(session, is_label_live)?;
    store_pending_open(
        session,
        label.clone(),
        path,
        contents,
        workspace_path,
    );
    note_window_focus(session, &label);
    Ok(label)
}

/// `create_schedule_window` が使う。呼び出し側がセッション Mutex を保持していること。
pub fn reserve_next_schedule_window_open(
    app: &AppHandle,
    session: &mut WindowSessionState,
    path: String,
    contents: String,
    workspace_path: Option<String>,
) -> Result<String, String> {
    reserve_next_schedule_window_open_with_live(
        session,
        |label| app.get_webview_window(label).is_some(),
        path,
        contents,
        workspace_path,
    )
}

static MAIN_THREAD_ID: OnceLock<thread::ThreadId> = OnceLock::new();

pub fn note_main_thread() {
    let _ = MAIN_THREAD_ID.set(thread::current().id());
}

fn on_main_thread() -> bool {
    MAIN_THREAD_ID
        .get()
        .is_none_or(|id| *id == thread::current().id())
}

pub fn create_schedule_webview_on_main_thread(
    app: &AppHandle,
    label: &str,
    title: &str,
) -> Result<(), String> {
    let label_owned = label.to_string();
    let title_owned = title.to_string();
    let app = app.clone();
    let build_on_main_thread = move || -> Result<(), String> {
        let (tx, rx) = mpsc::channel();
        let label = label_owned.clone();
        let title = title_owned.clone();
        let app = app.clone();
        app.clone()
            .run_on_main_thread(move || {
                let result = create_schedule_webview(&app, &label, &title, true);
                let _ = tx.send(result);
            })
            .map_err(|e| format!("ウィンドウを開けません: {}", e))?;
        rx.recv().map_err(|_| {
            "ウィンドウを開けません: メインスレッドが応答しませんでした。".to_string()
        })?
    };
    if on_main_thread() {
        thread::spawn(build_on_main_thread).join().map_err(|_| {
            "ウィンドウを開けません: メインスレッドが応答しませんでした。".to_string()
        })?
    } else {
        build_on_main_thread()
    }
}

pub fn should_close_default_main_window(file: &OpenWindowsFile) -> bool {
    let has_main = file.windows.iter().any(|entry| entry.label == "main");
    !has_main && !file.windows.is_empty()
}

pub fn is_transient_main_window(file: &OpenWindowsFile, label: &str) -> bool {
    label == "main" && should_close_default_main_window(file)
}

pub fn should_remove_open_window_label_after_destroy(
    quitting: bool,
    remaining_webviews: usize,
) -> bool {
    !quitting && remaining_webviews >= 1
}

pub const MCP_WINDOW_SAMPLE_DISPLAY: &str = "サンプルデータ";

#[derive(Clone, Debug, Serialize, PartialEq, Eq)]
pub struct McpOpenWindowEntry {
    pub label: String,
    pub file: String,
    pub folder: Option<String>,
    pub front: bool,
}

pub fn schedule_path_basename(path: &str) -> String {
    let parts: Vec<&str> = path.split(['/', '\\']).collect();
    if let Some(last) = parts.last().filter(|segment| !segment.is_empty()) {
        last.to_string()
    } else {
        "schedule.json".to_string()
    }
}

pub fn schedule_path_parent_folder(path: &str) -> Option<String> {
    Path::new(path)
        .parent()
        .and_then(|parent| parent.file_name())
        .map(|name| name.to_string_lossy().into_owned())
}

pub fn build_mcp_open_windows_list(
    file: &OpenWindowsFile,
    live_labels: &[String],
    front_label: &str,
) -> Vec<McpOpenWindowEntry> {
    let live: std::collections::HashSet<&str> =
        live_labels.iter().map(|label| label.as_str()).collect();
    let mut ordered: Vec<String> = Vec::new();
    for entry in &file.windows {
        if live.contains(entry.label.as_str()) && !ordered.contains(&entry.label) {
            ordered.push(entry.label.clone());
        }
    }
    for label in live_labels {
        if !ordered.contains(label) {
            ordered.push(label.clone());
        }
    }
    let by_label: HashMap<&str, &OpenWindowEntry> = file
        .windows
        .iter()
        .map(|entry| (entry.label.as_str(), entry))
        .collect();
    ordered
        .into_iter()
        .map(|label| {
            let (file_name, folder) = match by_label.get(label.as_str()) {
                Some(entry) if entry.sample || entry.path.is_none() => {
                    (MCP_WINDOW_SAMPLE_DISPLAY.to_string(), None)
                }
                Some(entry) if let Some(path) = entry.path.as_deref() => (
                    schedule_path_basename(path),
                    schedule_path_parent_folder(path),
                ),
                _ => (MCP_WINDOW_SAMPLE_DISPLAY.to_string(), None),
            };
            let is_front = label == front_label;
            McpOpenWindowEntry {
                label,
                file: file_name,
                folder,
                front: is_front,
            }
        })
        .collect()
}

pub fn resolve_mcp_screen_window_label(
    recorded_focused: &str,
    live_labels: &[String],
    focus_order_newest_last: &[String],
    os_focused_label: Option<&str>,
) -> Option<String> {
    if live_labels.is_empty() {
        return None;
    }
    let live = |label: &str| live_labels.iter().any(|item| item == label);
    if live(recorded_focused) {
        return Some(recorded_focused.to_string());
    }
    if let Some(label) = os_focused_label {
        if live(label) {
            return Some(label.to_string());
        }
    }
    for label in focus_order_newest_last.iter().rev() {
        if live(label) {
            return Some(label.clone());
        }
    }
    live_labels.first().cloned()
}

/// `override_label` があるときは生きているラベルと一致する場合だけ返す。
pub fn resolve_mcp_screen_window_label_with_override(
    override_label: Option<&str>,
    recorded_focused: &str,
    live_labels: &[String],
    focus_order_newest_last: &[String],
    os_focused_label: Option<&str>,
) -> Result<Option<String>, McpWindowOverrideError> {
    if let Some(label) = override_label {
        if label.is_empty() {
            return Err(McpWindowOverrideError::NotOpen);
        }
        if live_labels.iter().any(|live| live == label) {
            return Ok(Some(label.to_string()));
        }
        return Err(McpWindowOverrideError::NotOpen);
    }
    Ok(resolve_mcp_screen_window_label(
        recorded_focused,
        live_labels,
        focus_order_newest_last,
        os_focused_label,
    ))
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum McpWindowOverrideError {
    NotOpen,
}

/// `focused` が false のとき、窓と WebView は作成時に OS のフォーカスを取らない（起動復旧用）。
pub fn create_schedule_webview(
    app: &AppHandle,
    label: &str,
    title: &str,
    focused: bool,
) -> Result<(), String> {
    if app.get_webview_window(label).is_some() {
        return Err("同じウィンドウが既に開いています。".to_string());
    }
    let label_log = label.to_string();
    WebviewWindowBuilder::new(app, label, WebviewUrl::App("index.html".into()))
        .title(title)
        .inner_size(1100.0, 780.0)
        .focused(focused)
        .on_page_load({
            let label_log = label_log.clone();
            move |_window, payload| {
                let phase = match payload.event() {
                    PageLoadEvent::Started => "load_started",
                    PageLoadEvent::Finished => "load_finished",
                };
                eprintln!(
                    "[mcp-harness] h605_page: label={label_log} phase={phase} ts_ms={}",
                    harness_diag_log::ts_ms()
                );
            }
        })
        .build()
        .map_err(|e| format!("ウィンドウを開けません: {}", e))?;
    eprintln!(
        "[mcp-harness] h605_page: label={label_log} phase=created ts_ms={}",
        harness_diag_log::ts_ms()
    );
    Ok(())
}

pub fn spawn_startup_windows(app: &AppHandle, app_data: &Path) -> Result<(), String> {
    let path_exists = open_windows_path(app_data).is_file();
    eprintln!(
        "[mcp-harness] h4_open_windows_read: path_exists={path_exists} ts_ms={}",
        harness_diag_log::ts_ms()
    );
    let raw = match read_open_windows(app_data) {
        Ok(file) => {
            if path_exists {
                eprintln!(
                    "[mcp-harness] h4_open_windows_read: parsed_ok=true ts_ms={}",
                    harness_diag_log::ts_ms()
                );
            }
            file
        }
        Err(err) => {
            if path_exists {
                eprintln!(
                    "[mcp-harness] h4_open_windows_read: parsed_ok=false ts_ms={}",
                    harness_diag_log::ts_ms()
                );
            }
            return Err(err);
        }
    };
    let file = dedupe_open_windows(raw);
    write_open_windows_traced(app_data, &file, "write", "spawn_startup_windows_dedupe")?;
    let close_default_main = should_close_default_main_window(&file);
    let window_labels: Vec<String> = file.windows.iter().map(|e| e.label.clone()).collect();
    let live_before: Vec<String> = app.webview_windows().keys().cloned().collect();
    let focused_label = file.focused_label.clone();
    eprintln!(
        "[mcp-harness] h4_startup_restore: phase=before_spawn window_labels={window_labels:?} focused_label={focused_label} close_default_main={close_default_main} live_labels={live_before:?}"
    );
    let to_spawn: Vec<&OpenWindowEntry> = file
        .windows
        .iter()
        .filter(|entry| entry.label != "main" && app.get_webview_window(&entry.label).is_none())
        .collect();
    // 作った窓は、イベントループが回り始めてから表示や WebView の初期化で OS のフォーカスを取る。
    // ここで set_focus して記録しても後から上書きされるので、全窓の起動が落ち着くまで保留する。
    if !to_spawn.is_empty() {
        if let Some(session) = app.try_state::<std::sync::Mutex<WindowSessionState>>() {
            session.lock().expect("window session").startup_focus_hold = Some(StartupFocusHold {
                target: focused_label.clone(),
                started: std::time::Instant::now(),
            });
        }
    }
    let mut spawned = Vec::new();
    for entry in to_spawn {
        let take_focus = entry.label == focused_label;
        create_schedule_webview(app, &entry.label, "schedule-viewer", take_focus)?;
        spawned.push(entry.label.clone());
    }
    if close_default_main {
        if let Some(main) = app.get_webview_window("main") {
            let _ = main.close();
        }
    }
    let focus_applied = if let Some(window) = app.get_webview_window(&file.focused_label) {
        window.set_focus().is_ok()
    } else {
        false
    };
    if focus_applied {
        let _ = set_focused_label(app_data, &file.focused_label, "startup_focus");
    }
    let live_after: Vec<String> = app.webview_windows().keys().cloned().collect();
    eprintln!(
        "[mcp-harness] h4_startup_restore: phase=after_spawn spawned={spawned:?} focus_target={focused_label} focus_applied={focus_applied} live_labels={live_after:?}"
    );
    Ok(())
}

#[derive(Serialize)]
pub struct WindowStartupRead {
    pub path: Option<String>,
    #[serde(rename = "workspacePath")]
    pub workspace_path: Option<String>,
    pub sample: bool,
    #[serde(rename = "transientMain")]
    pub transient_main: bool,
    pub contents: Option<String>,
    pub error: Option<String>,
    #[serde(rename = "draftText")]
    pub draft_text: Option<String>,
}

pub fn read_window_startup(app_data: &Path, label: &str) -> Result<WindowStartupRead, String> {
    let file = read_open_windows(app_data)?;
    let transient_main = is_transient_main_window(&file, label);
    let Some(entry) = entry_for_label(&file, label) else {
        return Ok(WindowStartupRead {
            path: None,
            workspace_path: None,
            sample: true,
            transient_main,
            contents: None,
            error: None,
            draft_text: None,
        });
    };
    if entry.sample || entry.path.is_none() {
        return Ok(WindowStartupRead {
            path: None,
            workspace_path: None,
            sample: true,
            transient_main,
            contents: None,
            error: None,
            draft_text: None,
        });
    }
    let workspace_path = entry.workspace_path.clone();
    let path = entry.path.clone().unwrap_or_default();
    let draft_text = read_recovery_for_path(app_data, &path)?;
    let path_buf = PathBuf::from(&path);
    if !path_buf.is_file() {
        return Ok(WindowStartupRead {
            path: Some(path),
            workspace_path,
            sample: false,
            transient_main,
            contents: None,
            error: Some(SCHEDULE_FILE_NOT_FOUND.to_string()),
            draft_text,
        });
    }
    match read_utf8(&path_buf, MAX_SCHEDULE_BYTES) {
        Ok(contents) => Ok(WindowStartupRead {
            path: Some(path),
            workspace_path,
            sample: false,
            transient_main,
            contents: Some(contents),
            error: None,
            draft_text,
        }),
        Err(message) => Ok(WindowStartupRead {
            path: Some(path),
            workspace_path,
            sample: false,
            transient_main,
            contents: None,
            error: Some(message),
            draft_text,
        }),
    }
}

pub fn peek_pending_open(state: &WindowSessionState, label: &str) -> Option<PendingWindowOpen> {
    state.pending_opens.get(label).cloned()
}

pub fn ack_pending_open(state: &mut WindowSessionState, label: &str) {
    state.pending_opens.remove(label);
}

pub fn take_pending_open(state: &mut WindowSessionState, label: &str) -> Option<PendingWindowOpen> {
    state.pending_opens.remove(label)
}

pub fn store_pending_open(
    state: &mut WindowSessionState,
    label: String,
    path: String,
    contents: String,
    workspace_path: Option<String>,
) {
    state.pending_opens.insert(
        label,
        PendingWindowOpen {
            path,
            contents,
            workspace_path,
        },
    );
}

#[cfg(test)]
mod tests {
    use super::*;

    fn hold_for(target: &str, started: std::time::Instant) -> StartupFocusHold {
        StartupFocusHold {
            target: target.to_string(),
            started,
        }
    }

    #[test]
    fn startup_focus_hold_blocks_only_other_labels_within_limit() {
        let started = std::time::Instant::now();
        let hold = hold_for("main", started);
        let soon = started + std::time::Duration::from_secs(1);
        assert!(startup_focus_hold_blocks(Some(&hold), "schedule-2", soon));
        assert!(!startup_focus_hold_blocks(Some(&hold), "main", soon));
    }

    #[test]
    fn startup_focus_hold_follows_target_not_main() {
        let started = std::time::Instant::now();
        let hold = hold_for("schedule-2", started);
        let soon = started + std::time::Duration::from_secs(1);
        assert!(startup_focus_hold_blocks(Some(&hold), "main", soon));
        assert!(!startup_focus_hold_blocks(Some(&hold), "schedule-2", soon));
    }

    #[test]
    fn startup_focus_hold_expires_at_limit() {
        let started = std::time::Instant::now();
        let hold = hold_for("main", started);
        let just_before = started + STARTUP_FOCUS_HOLD_LIMIT - std::time::Duration::from_millis(1);
        assert!(startup_focus_hold_blocks(Some(&hold), "schedule-2", just_before));
        let at_limit = started + STARTUP_FOCUS_HOLD_LIMIT;
        assert!(!startup_focus_hold_blocks(Some(&hold), "schedule-2", at_limit));
    }

    #[test]
    fn no_startup_focus_hold_never_blocks() {
        assert!(!startup_focus_hold_blocks(
            None,
            "schedule-2",
            std::time::Instant::now()
        ));
    }

    #[test]
    fn window_startup_read_serializes_draft_as_draft_text() {
        let value = WindowStartupRead {
            path: Some("/tmp/plan.json".to_string()),
            workspace_path: Some("/tmp/workspace.json".to_string()),
            sample: false,
            transient_main: false,
            contents: Some(r#"{"schemaVersion":8}"#.to_string()),
            error: None,
            draft_text: Some(r#"{"path":"/tmp/plan.json"}"#.to_string()),
        };
        let json: serde_json::Value =
            serde_json::to_value(&value).expect("serialize WindowStartupRead");
        let object = json.as_object().expect("object");
        assert_eq!(object.get("path").and_then(|v| v.as_str()), Some("/tmp/plan.json"));
        assert_eq!(
            object.get("workspacePath").and_then(|v| v.as_str()),
            Some("/tmp/workspace.json"),
        );
        assert_eq!(object.get("sample").and_then(|v| v.as_bool()), Some(false));
        assert_eq!(
            object.get("transientMain").and_then(|v| v.as_bool()),
            Some(false),
        );
        assert_eq!(
            object.get("contents").and_then(|v| v.as_str()),
            Some(r#"{"schemaVersion":8}"#),
        );
        assert!(object.get("error").is_none() || object.get("error") == Some(&serde_json::Value::Null));
        assert_eq!(
            object.get("draftText").and_then(|v| v.as_str()),
            Some(r#"{"path":"/tmp/plan.json"}"#),
        );
        assert!(
            object.get("draft_text").is_none(),
            "draft_text must not appear; frontend reads draftText"
        );
    }

    #[test]
    fn recovery_roundtrip_reads_the_draft_bytes() {
        let app_data = tempfile::tempdir().expect("temp dir");
        let schedule = "/tmp/plan.json";
        let draft = r#"{"schemaVersion":8,"tasks":[]}"#;
        write_recovery_for_path(app_data.path(), schedule, draft).expect("write");
        let read = read_recovery_for_path(app_data.path(), schedule)
            .expect("read")
            .expect("some");
        assert_eq!(read, draft);
    }

    #[test]
    fn delete_recovery_for_path_removes_only_that_draft() {
        let app_data = tempfile::tempdir().expect("temp dir");
        let first = "/tmp/one.json";
        let second = "/tmp/two.json";
        write_recovery_for_path(app_data.path(), first, "one").expect("write one");
        write_recovery_for_path(app_data.path(), second, "two").expect("write two");
        delete_recovery_for_path(app_data.path(), first).expect("delete");
        assert!(read_recovery_for_path(app_data.path(), first)
            .expect("read")
            .is_none());
        assert_eq!(
            read_recovery_for_path(app_data.path(), second)
                .expect("read")
                .as_deref(),
            Some("two")
        );
    }

    #[test]
    fn path_recovery_key_is_stable() {
        assert_eq!(
            path_recovery_key("/tmp/a.json"),
            "f946e9b42fa5a53b72835c49cf5dd290b7530f72057a876b2509de5870d62493",
        );
        assert_ne!(
            path_recovery_key("/tmp/a.json"),
            path_recovery_key("/tmp/b.json"),
        );
    }

    #[test]
    fn filter_path_uses_same_hash_as_recovery() {
        let app_data = std::env::temp_dir().join("schedule-viewer-filter-test");
        let _ = fs::remove_dir_all(&app_data);
        let schedule = "/tmp/plan.json";
        assert_eq!(
            filter_path_for(&app_data, schedule).file_name(),
            recovery_path_for(&app_data, schedule).file_name(),
        );
    }

    #[test]
    fn workspace_path_for_schedule_record_preserves_on_same_path() {
        let entry = OpenWindowEntry {
            label: "main".to_string(),
            path: Some("/tmp/plan.json".to_string()),
            workspace_path: Some("/tmp/workspace.json".to_string()),
            sample: false,
        };
        assert_eq!(
            workspace_path_for_schedule_record(Some(&entry), "/tmp/plan.json", true).as_deref(),
            Some("/tmp/workspace.json"),
        );
    }

    #[test]
    fn workspace_path_for_schedule_record_clears_on_direct_open() {
        let entry = OpenWindowEntry {
            label: "main".to_string(),
            path: Some("/tmp/plan.json".to_string()),
            workspace_path: Some("/tmp/workspace.json".to_string()),
            sample: false,
        };
        assert!(workspace_path_for_schedule_record(Some(&entry), "/tmp/plan.json", false).is_none());
    }

    #[test]
    fn workspace_path_for_schedule_record_clears_on_different_path() {
        let entry = OpenWindowEntry {
            label: "main".to_string(),
            path: Some("/tmp/plan.json".to_string()),
            workspace_path: Some("/tmp/workspace.json".to_string()),
            sample: false,
        };
        assert!(workspace_path_for_schedule_record(Some(&entry), "/tmp/other.json", true).is_none());
    }

    #[test]
    fn upsert_schedule_record_preserves_workspace_path_in_file() {
        let app_data = std::env::temp_dir().join("schedule-viewer-workspace-record-test");
        let _ = fs::remove_dir_all(&app_data);
        let file = OpenWindowsFile {
            focused_label: "main".to_string(),
            windows: vec![OpenWindowEntry {
                label: "main".to_string(),
                path: Some("/tmp/plan.json".to_string()),
                workspace_path: Some("/tmp/workspace.json".to_string()),
                sample: false,
            }],
        };
        write_open_windows_traced(&app_data, &file, "write", "test")
            .expect("write");
        let read = read_open_windows(&app_data).expect("read");
        let existing = entry_for_label(&read, "main");
        let workspace = workspace_path_for_schedule_record(existing, "/tmp/plan.json", true);
        upsert_window_path(
            &app_data,
            "main",
            Some("/tmp/plan.json"),
            workspace.as_deref(),
            false,
        )
        .expect("upsert");
        let read = read_open_windows(&app_data).expect("read again");
        let entry = entry_for_label(&read, "main").expect("entry");
        assert_eq!(
            entry.workspace_path.as_deref(),
            Some("/tmp/workspace.json"),
        );
        let _ = fs::remove_dir_all(&app_data);
    }

    #[test]
    fn take_pending_open_clears_reservation_for_label() {
        let mut state = WindowSessionState::default();
        store_pending_open(
            &mut state,
            "schedule-3".to_string(),
            "/tmp/a.schedule.json".to_string(),
            "{}".to_string(),
            None,
        );
        assert!(state.pending_opens.contains_key("schedule-3"));
        let taken = take_pending_open(&mut state, "schedule-3").expect("pending");
        assert_eq!(taken.path, "/tmp/a.schedule.json");
        assert!(take_pending_open(&mut state, "schedule-3").is_none());
    }

    #[test]
    fn concurrent_reserve_next_schedule_window_open_yields_distinct_labels() {
        use std::collections::HashSet;
        use std::sync::{Arc, Barrier, Mutex};
        use std::thread;

        let state = Arc::new(Mutex::new(WindowSessionState::default()));
        let live_labels: Arc<Mutex<HashSet<String>>> = Arc::new(Mutex::new(HashSet::new()));
        let barrier = Arc::new(Barrier::new(2));
        let mut handles = Vec::new();
        for index in 0..2 {
            let state = Arc::clone(&state);
            let live_labels = Arc::clone(&live_labels);
            let barrier = Arc::clone(&barrier);
            handles.push(thread::spawn(move || {
                barrier.wait();
                let mut guard = state.lock().expect("session lock");
                let label = reserve_next_schedule_window_open_with_live(
                    &mut guard,
                    |candidate| {
                        live_labels
                            .lock()
                            .expect("live labels")
                            .contains(candidate)
                    },
                    format!("/tmp/open-{index}.schedule.json"),
                    "{}".to_string(),
                    None,
                )
                .expect("reserve");
                live_labels.lock().expect("live labels").insert(label.clone());
                label
            }));
        }
        let mut labels = Vec::new();
        for handle in handles {
            labels.push(handle.join().expect("thread"));
        }
        assert_ne!(labels[0], labels[1]);
        let guard = state.lock().expect("session lock");
        assert_eq!(guard.pending_opens.len(), 2);
        assert!(guard.pending_opens.contains_key(&labels[0]));
        assert!(guard.pending_opens.contains_key(&labels[1]));
    }

    #[test]
    fn pending_open_roundtrips_workspace_path() {
        let mut state = WindowSessionState::default();
        store_pending_open(
            &mut state,
            "schedule-2".to_string(),
            "/tmp/plan.json".to_string(),
            "{}".to_string(),
            Some("/tmp/workspace.json".to_string()),
        );
        let taken = take_pending_open(&mut state, "schedule-2").expect("pending");
        assert_eq!(taken.path, "/tmp/plan.json");
        assert_eq!(taken.contents, "{}");
        assert_eq!(taken.workspace_path.as_deref(), Some("/tmp/workspace.json"),);
        assert!(take_pending_open(&mut state, "schedule-2").is_none());
    }

    #[test]
    fn dedupe_keeps_focused_path() {
        let file = OpenWindowsFile {
            focused_label: "schedule-2".to_string(),
            windows: vec![
                OpenWindowEntry {
                    label: "main".to_string(),
                    path: Some("/tmp/plan.json".to_string()),
                    workspace_path: None,
                    sample: false,
                },
                OpenWindowEntry {
                    label: "schedule-2".to_string(),
                    path: Some("/tmp/plan.json".to_string()),
                    workspace_path: None,
                    sample: false,
                },
            ],
        };
        let deduped = dedupe_open_windows(file);
        assert_eq!(deduped.windows.len(), 1);
        assert_eq!(deduped.windows[0].label, "schedule-2");
    }

    #[test]
    fn recovery_owner_is_latest_focused_window_for_path() {
        let windows = vec![
            ("main".to_string(), "/tmp/plan.json".to_string()),
            ("schedule-2".to_string(), "/tmp/plan.json".to_string()),
            ("schedule-3".to_string(), "/tmp/other.json".to_string()),
        ];
        let focus = vec![
            "main".to_string(),
            "schedule-2".to_string(),
            "schedule-3".to_string(),
        ];
        assert_eq!(
            recovery_owner_label(&focus, &windows, "/tmp/plan.json").as_deref(),
            Some("schedule-2"),
        );
    }

    #[test]
    fn recovery_owners_are_fixed_per_path() {
        let windows = vec![
            ("main".to_string(), "/tmp/plan.json".to_string()),
            ("schedule-2".to_string(), "/tmp/plan.json".to_string()),
            ("schedule-3".to_string(), "/tmp/other.json".to_string()),
        ];
        let focus = vec![
            "main".to_string(),
            "schedule-2".to_string(),
            "schedule-3".to_string(),
        ];
        let owners = recovery_owners_by_path(&focus, &windows);
        assert_eq!(
            owners.get("/tmp/plan.json").map(String::as_str),
            Some("schedule-2")
        );
        assert_eq!(
            owners.get("/tmp/other.json").map(String::as_str),
            Some("schedule-3"),
        );
    }

    #[test]
    fn should_close_default_main_when_main_not_recorded() {
        let file = OpenWindowsFile {
            focused_label: "schedule-2".to_string(),
            windows: vec![OpenWindowEntry {
                label: "schedule-2".to_string(),
                path: Some("/tmp/plan.json".to_string()),
                workspace_path: None,
                sample: false,
            }],
        };
        assert!(should_close_default_main_window(&file));
        let with_main = OpenWindowsFile {
            focused_label: "main".to_string(),
            windows: vec![
                OpenWindowEntry {
                    label: "main".to_string(),
                    path: Some("/tmp/plan.json".to_string()),
                    workspace_path: None,
                    sample: false,
                },
                OpenWindowEntry {
                    label: "schedule-2".to_string(),
                    path: Some("/tmp/other.json".to_string()),
                    workspace_path: None,
                    sample: false,
                },
            ],
        };
        assert!(!should_close_default_main_window(&with_main));
    }

    #[test]
    fn transient_main_hides_schedule_body() {
        let file = OpenWindowsFile {
            focused_label: "schedule-2".to_string(),
            windows: vec![OpenWindowEntry {
                label: "schedule-2".to_string(),
                path: Some("/tmp/plan.json".to_string()),
                workspace_path: None,
                sample: false,
            }],
        };
        assert!(is_transient_main_window(&file, "main"));
        assert!(!is_transient_main_window(&file, "schedule-2"));
    }

    #[test]
    fn first_launch_main_is_not_transient() {
        let file = OpenWindowsFile {
            focused_label: "main".to_string(),
            windows: vec![OpenWindowEntry {
                label: "main".to_string(),
                path: None,
                workspace_path: None,
                sample: true,
            }],
        };
        assert!(!is_transient_main_window(&file, "main"));
    }

    #[test]
    fn recorded_sample_main_is_not_transient() {
        let file = OpenWindowsFile {
            focused_label: "main".to_string(),
            windows: vec![OpenWindowEntry {
                label: "main".to_string(),
                path: None,
                workspace_path: None,
                sample: true,
            }],
        };
        assert!(!is_transient_main_window(&file, "main"));
    }

    #[test]
    fn should_remove_label_after_destroy_when_another_window_remains() {
        assert!(should_remove_open_window_label_after_destroy(false, 1));
        assert!(!should_remove_open_window_label_after_destroy(false, 0));
        assert!(!should_remove_open_window_label_after_destroy(true, 1));
    }

    #[test]
    fn build_mcp_open_windows_orders_live_and_sets_front() {
        let file = OpenWindowsFile {
            focused_label: "schedule-2".to_string(),
            windows: vec![
                OpenWindowEntry {
                    label: "main".to_string(),
                    path: Some("/tmp/projects/plan.json".to_string()),
                    workspace_path: None,
                    sample: false,
                },
                OpenWindowEntry {
                    label: "schedule-2".to_string(),
                    path: Some("/tmp/other/roadmap.json".to_string()),
                    workspace_path: None,
                    sample: false,
                },
            ],
        };
        let live = vec!["schedule-2".to_string(), "schedule-3".to_string()];
        let list = build_mcp_open_windows_list(&file, &live, "schedule-2");
        assert_eq!(list.len(), 2);
        assert_eq!(list[0].label, "schedule-2");
        assert_eq!(list[0].file, "roadmap.json");
        assert_eq!(list[0].folder.as_deref(), Some("other"));
        assert!(list[0].front);
        assert_eq!(list[1].label, "schedule-3");
        assert_eq!(list[1].file, MCP_WINDOW_SAMPLE_DISPLAY);
        assert!(!list[1].front);
        let serialized = serde_json::to_string(&list).unwrap();
        assert!(!serialized.contains("/tmp"));
    }

    #[test]
    fn resolve_mcp_label_with_override_absent_matches_front_resolution() {
        let live = vec!["main".to_string(), "schedule-2".to_string()];
        let order = vec!["main".to_string(), "schedule-2".to_string()];
        let recorded = "schedule-2";
        let os = Some("main");
        assert_eq!(
            resolve_mcp_screen_window_label_with_override(None, recorded, &live, &order, os)
                .unwrap()
                .as_deref(),
            resolve_mcp_screen_window_label(recorded, &live, &order, os).as_deref()
        );
    }

    #[test]
    fn build_mcp_open_windows_omits_home_path_segments() {
        let file = OpenWindowsFile {
            focused_label: "main".to_string(),
            windows: vec![OpenWindowEntry {
                label: "main".to_string(),
                path: Some("/Users/alice/docs/plan.json".to_string()),
                workspace_path: None,
                sample: false,
            }],
        };
        let live = vec!["main".to_string()];
        let list = build_mcp_open_windows_list(&file, &live, "main");
        assert_eq!(list[0].file, "plan.json");
        assert_eq!(list[0].folder.as_deref(), Some("docs"));
        let serialized = serde_json::to_string(&list).unwrap();
        assert!(!serialized.contains("/Users"));
        assert!(!serialized.contains("alice"));
    }

    #[test]
    fn resolve_mcp_label_with_override_ignores_front() {
        let live = vec!["main".to_string(), "schedule-2".to_string()];
        let order = vec!["main".to_string(), "schedule-2".to_string()];
        assert_eq!(
            resolve_mcp_screen_window_label_with_override(
                Some("schedule-2"),
                "main",
                &live,
                &order,
                Some("main"),
            )
            .unwrap()
            .as_deref(),
            Some("schedule-2")
        );
        assert_eq!(
            resolve_mcp_screen_window_label_with_override(
                Some("missing"),
                "main",
                &live,
                &order,
                Some("main"),
            )
            .unwrap_err(),
            McpWindowOverrideError::NotOpen
        );
    }

    #[test]
    fn resolve_mcp_label_prefers_recorded_then_os_then_focus_order() {
        let live = vec!["main".to_string(), "schedule-2".to_string()];
        let order = vec!["main".to_string(), "schedule-2".to_string()];
        assert_eq!(
            resolve_mcp_screen_window_label("schedule-2", &live, &order, None).as_deref(),
            Some("schedule-2")
        );
        assert_eq!(
            resolve_mcp_screen_window_label("schedule-9", &live, &order, Some("main")).as_deref(),
            Some("main")
        );
        assert_eq!(
            resolve_mcp_screen_window_label("schedule-9", &live, &order, None).as_deref(),
            Some("schedule-2")
        );
    }

    #[test]
    fn recovery_owner_falls_back_to_first_window() {
        let windows = vec![
            ("schedule-2".to_string(), "/tmp/plan.json".to_string()),
            ("main".to_string(), "/tmp/plan.json".to_string()),
        ];
        assert_eq!(
            recovery_owner_label(&[], &windows, "/tmp/plan.json").as_deref(),
            Some("schedule-2"),
        );
    }

    #[test]
    fn recovery_close_keeps_front_window_only() {
        assert_eq!(
            recovery_close_persist(false, 1, true, false, false),
            RecoveryPersist::Skip,
        );
        assert_eq!(
            recovery_close_persist(true, 1, true, false, false),
            RecoveryPersist::Skip,
        );
        assert_eq!(
            recovery_close_persist(true, 0, true, false, false),
            RecoveryPersist::Write,
        );
        assert_eq!(
            recovery_close_persist(true, 2, false, true, false),
            RecoveryPersist::Delete,
        );
        assert_eq!(
            recovery_close_persist(true, 2, true, false, true),
            RecoveryPersist::Write,
        );
        assert_eq!(recovery_live_persist(false, true), RecoveryPersist::Skip,);
    }

    #[test]
    fn migrate_moves_legacy_files_and_removes_them() {
        let dir =
            std::env::temp_dir().join(format!("schedule-viewer-migrate-{}", std::process::id()));
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).unwrap();
        fs::write(dir.join(LEGACY_LAST), r#"{"path":"/tmp/plan.json"}"#).unwrap();
        let recovery = r#"{"path":"/tmp/plan.json","baselineJson":"b","documentJson":"d"}"#;
        fs::write(dir.join(LEGACY_RECOVERY), recovery).unwrap();

        migrate_legacy_session(&dir).unwrap();

        assert!(!dir.join(LEGACY_LAST).exists());
        assert!(!dir.join(LEGACY_RECOVERY).exists());
        let open = fs::read_to_string(open_windows_path(&dir)).unwrap();
        assert!(open.contains("/tmp/plan.json"));
        let copied = fs::read_to_string(recovery_path_for(&dir, "/tmp/plan.json")).unwrap();
        assert_eq!(copied, recovery);
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn migrate_keeps_unreadable_legacy_recovery() {
        let dir = std::env::temp_dir().join(format!(
            "schedule-viewer-migrate-bad-{}",
            std::process::id()
        ));
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).unwrap();
        fs::write(dir.join(LEGACY_LAST), r#"{"path":"/tmp/plan.json"}"#).unwrap();
        fs::write(dir.join(LEGACY_RECOVERY), [0xff, 0xfe]).unwrap();

        assert!(migrate_legacy_session(&dir).is_err());
        assert!(dir.join(LEGACY_RECOVERY).is_file());
        assert!(dir.join(LEGACY_LAST).is_file());
        assert!(!open_windows_path(&dir).exists());
        let _ = fs::remove_dir_all(&dir);
    }
}

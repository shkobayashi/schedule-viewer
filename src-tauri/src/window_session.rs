use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::collections::HashMap;
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::{mpsc, Mutex, OnceLock};
use std::thread;
use tauri::{AppHandle, Manager, WebviewUrl, WebviewWindowBuilder};

use crate::{
    harness_diag_log, read_utf8, read_utf8_limited, schedule_drop::ExternalDropQueue,
    write_utf8_atomic, MAX_SCHEDULE_BYTES, SCHEDULE_FILE_NOT_FOUND,
};

const OPEN_WINDOWS_FILE: &str = "open-windows.json";

static OPEN_WINDOWS_FILE_MUTEX: OnceLock<Mutex<()>> = OnceLock::new();

fn open_windows_file_mutex() -> &'static Mutex<()> {
    OPEN_WINDOWS_FILE_MUTEX.get_or_init(|| Mutex::new(()))
}

fn lock_open_windows_file() -> std::sync::MutexGuard<'static, ()> {
    open_windows_file_mutex()
        .lock()
        .unwrap_or_else(|poisoned| poisoned.into_inner())
}

/// Read-modify-write on `open-windows.json` under one lock (all writers must use this or the guarded read/write helpers).
pub fn update_open_windows_file<F, T>(app_data: &Path, f: F) -> Result<T, String>
where
    F: FnOnce(&mut OpenWindowsFile) -> Result<T, String>,
{
    let _guard = lock_open_windows_file();
    let mut file = read_open_windows_unlocked(app_data)?;
    let out = f(&mut file)?;
    write_open_windows_unlocked(app_data, &file)?;
    Ok(out)
}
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

const SETTINGS_FILE: &str = "settings.json";

/// ウィンドウごとの絞り込み・折りたたみ・帯の表示。`open-windows.json` の `view` に載せる。
#[derive(Clone, Debug, Serialize, Deserialize, PartialEq, Eq, Default)]
pub struct SidebarColumnsState {
    #[serde(default)]
    pub start: bool,
    #[serde(default)]
    pub end: bool,
    #[serde(default)]
    pub duration: bool,
    #[serde(default)]
    pub progress: bool,
    #[serde(default)]
    pub status: bool,
}

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq, Eq, Default)]
pub struct ExcelColumnsState {
    #[serde(default)]
    pub assignee: bool,
    #[serde(default)]
    pub start: bool,
    #[serde(default)]
    pub end: bool,
    #[serde(default)]
    pub status: bool,
    #[serde(default)]
    pub predecessors: bool,
    #[serde(default)]
    pub progress: bool,
    #[serde(default)]
    pub todos: bool,
    #[serde(default)]
    pub note: bool,
}

fn default_show_lightning() -> bool {
    true
}

fn default_sidebar_width() -> i64 {
    260
}

fn default_display_scale() -> String {
    "1".to_string()
}

fn default_row_density() -> String {
    "comfortable".to_string()
}

fn default_bubble_border_width() -> String {
    "standard".to_string()
}

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq, Eq)]
pub struct WindowDisplayStateRead {
    #[serde(rename = "displayScale")]
    pub display_scale: String,
    #[serde(rename = "rowDensity")]
    pub row_density: String,
    #[serde(rename = "bubbleBorderWidth")]
    pub bubble_border_width: String,
    #[serde(rename = "showLightning")]
    pub show_lightning: bool,
    #[serde(rename = "sidebarColumns")]
    pub sidebar_columns: SidebarColumnsState,
    #[serde(rename = "sidebarWidth")]
    pub sidebar_width: i64,
    #[serde(rename = "excelColumns")]
    pub excel_columns: ExcelColumnsState,
    #[serde(rename = "excelFieldColumns", default)]
    pub excel_field_columns: HashMap<String, bool>,
}

impl Default for WindowDisplayStateRead {
    fn default() -> Self {
        Self {
            display_scale: default_display_scale(),
            row_density: default_row_density(),
            bubble_border_width: default_bubble_border_width(),
            show_lightning: default_show_lightning(),
            sidebar_columns: SidebarColumnsState::default(),
            sidebar_width: default_sidebar_width(),
            excel_columns: ExcelColumnsState {
                assignee: false,
                start: true,
                end: true,
                status: false,
                predecessors: false,
                progress: false,
                todos: false,
                note: true,
            },
            excel_field_columns: HashMap::new(),
        }
    }
}

pub type WindowDisplayStateWrite = WindowDisplayStateRead;

#[derive(Clone, Debug, Deserialize)]
pub struct WindowDisplayMigrationSnapshot {
    #[serde(rename = "displayScale")]
    pub display_scale: String,
    #[serde(rename = "rowDensity")]
    pub row_density: String,
    #[serde(rename = "bubbleBorderWidth")]
    pub bubble_border_width: String,
    #[serde(rename = "showLightning")]
    pub show_lightning: bool,
    #[serde(rename = "sidebarColumns")]
    pub sidebar_columns: SidebarColumnsState,
    #[serde(rename = "sidebarWidth")]
    pub sidebar_width: i64,
    #[serde(rename = "excelColumns")]
    pub excel_columns: ExcelColumnsState,
    #[serde(rename = "excelFieldColumns", default)]
    pub excel_field_columns: HashMap<String, bool>,
}

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq, Eq, Default)]
pub struct WindowViewState {
    #[serde(default)]
    pub filters: serde_json::Value,
    #[serde(rename = "searchField", default)]
    pub search_field: String,
    #[serde(rename = "hiddenMilestoneGroupIds", default)]
    pub hidden_milestone_group_ids: Vec<String>,
    #[serde(rename = "hiddenMilestoneIds", default)]
    pub hidden_milestone_ids: Vec<String>,
    #[serde(rename = "collapsedCategoryIds", default)]
    pub collapsed_category_ids: Vec<String>,
    #[serde(rename = "collapsedGroupIds", default)]
    pub collapsed_group_ids: Vec<String>,
    #[serde(rename = "collapsedBubbleIds", default)]
    pub collapsed_bubble_ids: Vec<String>,
    #[serde(rename = "bubblesHidden", default)]
    pub bubbles_hidden: bool,
}

#[derive(Clone, Debug, Default, Serialize, Deserialize, PartialEq, Eq)]
struct AppSettingsCatalogFallback {
    #[serde(rename = "selectedMembersCatalogId", default)]
    selected_members_catalog_id: Option<String>,
    #[serde(rename = "selectedStatusesCatalogId", default)]
    selected_statuses_catalog_id: Option<String>,
    #[serde(rename = "selectedColorsCatalogId", default)]
    selected_colors_catalog_id: Option<String>,
    #[serde(rename = "selectedFieldExtensionCatalogIds", default)]
    selected_field_extension_catalog_ids: Vec<String>,
}

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq)]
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
    #[serde(
        rename = "memberCatalogId",
        default,
        skip_serializing_if = "skip_double_option"
    )]
    pub member_catalog_id: Option<Option<String>>,
    #[serde(
        rename = "memberCatalogUserSet",
        default,
        skip_serializing_if = "is_false"
    )]
    pub member_catalog_user_set: bool,
    #[serde(
        rename = "statusCatalogId",
        default,
        skip_serializing_if = "skip_double_option"
    )]
    pub status_catalog_id: Option<Option<String>>,
    #[serde(
        rename = "colorCatalogId",
        default,
        skip_serializing_if = "skip_double_option"
    )]
    pub color_catalog_id: Option<Option<String>>,
    #[serde(
        rename = "fieldExtensionCatalogIds",
        default,
        skip_serializing_if = "skip_double_option_vec"
    )]
    pub field_extension_catalog_ids: Option<Option<Vec<String>>>,
    #[serde(
        rename = "calendarCatalogId",
        default,
        skip_serializing_if = "skip_double_option"
    )]
    pub calendar_catalog_id: Option<Option<String>>,
    #[serde(default, skip_serializing_if = "skip_double_option_view")]
    pub view: Option<Option<WindowViewState>>,
    #[serde(rename = "pxPerDay", default, skip_serializing_if = "Option::is_none")]
    pub px_per_day: Option<f64>,
    #[serde(rename = "scrollX", default, skip_serializing_if = "Option::is_none")]
    pub scroll_x: Option<f64>,
    #[serde(rename = "scrollY", default, skip_serializing_if = "Option::is_none")]
    pub scroll_y: Option<f64>,
    #[serde(
        rename = "selectedTaskIds",
        default,
        skip_serializing_if = "skip_double_option_vec"
    )]
    pub selected_task_ids: Option<Option<Vec<String>>>,
    #[serde(
        rename = "lineageTaskId",
        default,
        skip_serializing_if = "skip_double_option"
    )]
    pub lineage_task_id: Option<Option<String>>,
    #[serde(
        rename = "displayScale",
        default,
        skip_serializing_if = "Option::is_none"
    )]
    pub display_scale: Option<String>,
    #[serde(
        rename = "rowDensity",
        default,
        skip_serializing_if = "Option::is_none"
    )]
    pub row_density: Option<String>,
    #[serde(
        rename = "bubbleBorderWidth",
        default,
        skip_serializing_if = "Option::is_none"
    )]
    pub bubble_border_width: Option<String>,
    #[serde(
        rename = "showLightning",
        default,
        skip_serializing_if = "Option::is_none"
    )]
    pub show_lightning: Option<bool>,
    #[serde(
        rename = "sidebarColumns",
        default,
        skip_serializing_if = "Option::is_none"
    )]
    pub sidebar_columns: Option<SidebarColumnsState>,
    #[serde(
        rename = "sidebarWidth",
        default,
        skip_serializing_if = "Option::is_none"
    )]
    pub sidebar_width: Option<i64>,
    #[serde(
        rename = "excelColumns",
        default,
        skip_serializing_if = "Option::is_none"
    )]
    pub excel_columns: Option<ExcelColumnsState>,
    #[serde(
        rename = "excelFieldColumns",
        default,
        skip_serializing_if = "Option::is_none"
    )]
    pub excel_field_columns: Option<HashMap<String, bool>>,
    #[serde(
        rename = "openedFromLabel",
        default,
        skip_serializing_if = "Option::is_none"
    )]
    pub opened_from_label: Option<String>,
}

fn skip_double_option(value: &Option<Option<String>>) -> bool {
    value.is_none()
}

fn skip_double_option_vec(value: &Option<Option<Vec<String>>>) -> bool {
    value.is_none()
}

fn skip_double_option_view(value: &Option<Option<WindowViewState>>) -> bool {
    value.is_none()
}

impl OpenWindowEntry {
    pub fn shell(
        label: String,
        path: Option<String>,
        workspace_path: Option<String>,
        sample: bool,
    ) -> Self {
        Self {
            label,
            path,
            workspace_path,
            sample,
            member_catalog_id: None,
            member_catalog_user_set: false,
            status_catalog_id: None,
            color_catalog_id: None,
            field_extension_catalog_ids: None,
            calendar_catalog_id: None,
            view: None,
            px_per_day: None,
            scroll_x: None,
            scroll_y: None,
            selected_task_ids: None,
            lineage_task_id: None,
            display_scale: None,
            row_density: None,
            bubble_border_width: None,
            show_lightning: None,
            sidebar_columns: None,
            sidebar_width: None,
            excel_columns: None,
            excel_field_columns: None,
            opened_from_label: None,
        }
    }

    pub fn ensure_catalog_keys_materialized(&mut self) {
        if self.member_catalog_id.is_none() {
            self.member_catalog_id = Some(None);
        }
        if self.status_catalog_id.is_none() {
            self.status_catalog_id = Some(None);
        }
        if self.color_catalog_id.is_none() {
            self.color_catalog_id = Some(None);
        }
        if self.field_extension_catalog_ids.is_none() {
            self.field_extension_catalog_ids = Some(None);
        }
        if self.calendar_catalog_id.is_none() {
            self.calendar_catalog_id = Some(None);
        }
    }
}

fn is_false(value: &bool) -> bool {
    !*value
}

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq)]
pub struct OpenWindowsFile {
    #[serde(rename = "focusedLabel")]
    pub focused_label: String,
    #[serde(
        rename = "displayMigrated",
        default,
        skip_serializing_if = "Option::is_none"
    )]
    pub display_migrated: Option<bool>,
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
    pub startup_settled_labels: Vec<String>,
    pub startup_auto_update_at_startup: HashMap<String, bool>,
    pub update_check_claimed: bool,
    pub update_active: bool,
    pub update_labels: Vec<String>,
    pub update_ready: Vec<String>,
    pub update_recovery_persisted: Vec<String>,
    pub update_install_label: Option<String>,
    pub updating: bool,
    pub application_update_ui_json: Option<String>,
    pub external_drop_queue: ExternalDropQueue,
    /// 起動復旧の確認ダイアログを閉じ、外部ドロップを受け付けられるウィンドウ。
    pub external_drop_ready_labels: Vec<String>,
    /// 起動復旧で窓を作ったあと、全窓の起動が落ち着くまで記録の前面を守る。
    pub startup_focus_hold: Option<StartupFocusHold>,
    /// OS 終了前の recovery live flush 中。閉じる経路が Delete しないようにする。
    pub exit_recovery_flush_active: bool,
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

pub fn recovery_live_persist(dirty: bool) -> RecoveryPersist {
    if dirty {
        RecoveryPersist::Write
    } else {
        RecoveryPersist::Delete
    }
}

/// FILE-05: `window_close_quit_equivalent` と同じ。終了依頼中（`quit_active`）と更新依頼中（`update_active`）も含む。
pub fn is_quit_equivalent_window_close(
    application_quitting: bool,
    application_updating: bool,
    quit_active: bool,
    update_active: bool,
) -> bool {
    application_quitting
        || application_updating
        || quit_active
        || update_active
}

pub fn session_quit_equivalent_close(session: &WindowSessionState) -> bool {
    is_quit_equivalent_window_close(
        session.quitting,
        session.updating,
        session.quit_active,
        session.update_active,
    ) || session.exit_recovery_flush_active
}

pub fn recovery_close_persist(
    _other_windows: usize,
    dirty: bool,
    quit_equivalent: bool,
) -> RecoveryPersist {
    if quit_equivalent {
        return recovery_live_persist(dirty);
    }
    RecoveryPersist::Delete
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

pub fn legacy_flat_recovery_path_for(app_data: &Path, schedule_path: &str) -> PathBuf {
    recovery_dir(app_data).join(format!("{}.json", path_recovery_key(schedule_path)))
}

pub fn recovery_path_dir_for_schedule(app_data: &Path, schedule_path: &str) -> PathBuf {
    recovery_dir(app_data).join(path_recovery_key(schedule_path))
}

pub fn validate_recovery_window_label(label: &str) -> Result<(), String> {
    if label.is_empty()
        || label == "."
        || label == ".."
        || label.contains('/')
        || label.contains('\\')
    {
        return Err("復旧用の控えのウィンドウ名が正しくありません。".to_string());
    }
    Ok(())
}

pub fn recovery_path_for_label(
    app_data: &Path,
    schedule_path: &str,
    label: &str,
) -> Result<PathBuf, String> {
    validate_recovery_window_label(label)?;
    Ok(recovery_path_dir_for_schedule(app_data, schedule_path).join(format!("{label}.json")))
}

const LEGACY_CALENDAR_FILE: &str = "calendar.json";
const CALENDARS_DIR: &str = "calendars";

#[derive(Clone, Debug, Default, Deserialize)]
struct AppSettingsCalendarLabel {
    #[serde(rename = "calendarLabel", default)]
    calendar_label: Option<String>,
}

fn sanitize_catalog_id(id: &str) -> Result<String, String> {
    let trimmed = id.trim();
    if trimmed.is_empty() {
        return Err("カタログ名が空です".to_string());
    }
    if trimmed.contains('/') || trimmed.contains('\\') {
        return Err("カタログ名に / や \\ は使えません".to_string());
    }
    Ok(trimmed.to_string())
}

fn calendar_catalog_id_from_label(label: Option<&str>) -> String {
    let Some(raw) = label.map(str::trim).filter(|s| !s.is_empty()) else {
        return "calendar".to_string();
    };
    let base = std::path::Path::new(raw)
        .file_name()
        .and_then(|name| name.to_str())
        .unwrap_or(raw);
    let stem = if let Some(without) = base.strip_suffix(".calendar.json") {
        without
    } else if let Some(without) = base.strip_suffix(".json") {
        without
    } else {
        base
    };
    sanitize_catalog_id(stem).unwrap_or_else(|_| "calendar".to_string())
}

fn calendars_dir(app_data: &Path) -> PathBuf {
    app_data.join(CALENDARS_DIR)
}

fn calendars_dir_has_entries(dir: &Path) -> bool {
    let Ok(mut entries) = fs::read_dir(dir) else {
        return false;
    };
    entries.any(|entry| {
        entry
            .ok()
            .map(|e| e.path().is_file())
            .unwrap_or(false)
    })
}

pub fn write_calendar_catalog_file(
    app_data: &Path,
    catalog_id: &str,
    contents: &str,
    overwrite: bool,
) -> Result<(), String> {
    let id = sanitize_catalog_id(catalog_id)?;
    let dir = calendars_dir(app_data);
    fs::create_dir_all(&dir).map_err(|e| format!("カレンダー一覧を準備できません: {}", e))?;
    let path = dir.join(format!("{id}.json"));
    if path.exists() && !overwrite {
        return Err("同じ名前のカレンダーが既にあります".to_string());
    }
    write_utf8_atomic(&path, contents)
}

/// 旧来の単一 `calendar.json` を `calendars/<id>.json` へ移す。移した id を返す。
pub fn migrate_legacy_calendar_library(app_data: &Path) -> Result<Option<String>, String> {
    let dir = calendars_dir(app_data);
    if calendars_dir_has_entries(&dir) {
        return Ok(None);
    }
    let legacy = app_data.join(LEGACY_CALENDAR_FILE);
    if !legacy.is_file() {
        return Ok(None);
    }
    let settings: AppSettingsCalendarLabel = {
        let path = app_data.join(SETTINGS_FILE);
        if !path.is_file() {
            AppSettingsCalendarLabel::default()
        } else {
            match read_utf8(&path, MAX_SCHEDULE_BYTES) {
                Ok(text) => serde_json::from_str(&text).unwrap_or_default(),
                Err(_) => AppSettingsCalendarLabel::default(),
            }
        }
    };
    let id = calendar_catalog_id_from_label(settings.calendar_label.as_deref());
    fs::create_dir_all(&dir).map_err(|e| format!("カレンダー一覧を準備できません: {}", e))?;
    let dest = dir.join(format!("{id}.json"));
    fs::rename(&legacy, &dest).map_err(|e| format!("カレンダーを移せません: {}", e))?;
    Ok(Some(id))
}

fn calendar_id_from_settings_if_catalog_exists(app_data: &Path) -> Option<String> {
    let path = app_data.join(SETTINGS_FILE);
    if !path.is_file() {
        return None;
    }
    let Ok(text) = read_utf8(&path, MAX_SCHEDULE_BYTES) else {
        return None;
    };
    let settings: AppSettingsCalendarLabel = serde_json::from_str(&text).unwrap_or_default();
    let id = calendar_catalog_id_from_label(settings.calendar_label.as_deref());
    let catalog_path = calendars_dir(app_data).join(format!("{id}.json"));
    if catalog_path.is_file() {
        Some(id)
    } else {
        None
    }
}

fn read_settings_catalog_fallback(app_data: &Path) -> AppSettingsCatalogFallback {
    let path = app_data.join(SETTINGS_FILE);
    if !path.is_file() {
        return AppSettingsCatalogFallback::default();
    }
    let Ok(text) = read_utf8(&path, MAX_SCHEDULE_BYTES) else {
        return AppSettingsCatalogFallback::default();
    };
    serde_json::from_str(&text).unwrap_or_default()
}

fn raw_entry_has_key(raw: &serde_json::Value, key: &str) -> bool {
    raw.get(key).is_some()
}

fn view_from_legacy_filter_file(schedule_path: &str, text: &str) -> Option<WindowViewState> {
    let Ok(data) = serde_json::from_str::<serde_json::Value>(text) else {
        return None;
    };
    let record_path = data.get("path").and_then(|v| v.as_str())?;
    if record_path != schedule_path {
        return None;
    }
    let read_ids = |key: &str| -> Vec<String> {
        data.get(key)
            .and_then(|v| v.as_array())
            .map(|items| {
                items
                    .iter()
                    .filter_map(|v| v.as_str().map(str::to_string))
                    .collect()
            })
            .unwrap_or_default()
    };
    Some(WindowViewState {
        filters: data.get("filters").cloned().unwrap_or(serde_json::json!({})),
        search_field: data
            .get("searchField")
            .and_then(|v| v.as_str())
            .unwrap_or("name")
            .to_string(),
        hidden_milestone_group_ids: read_ids("hiddenMilestoneGroupIds"),
        hidden_milestone_ids: read_ids("hiddenMilestoneIds"),
        collapsed_category_ids: read_ids("collapsedCategoryIds"),
        collapsed_group_ids: read_ids("collapsedGroupIds"),
        collapsed_bubble_ids: read_ids("collapsedBubbleIds"),
        bubbles_hidden: data
            .get("bubblesHidden")
            .and_then(|v| v.as_bool())
            .unwrap_or(false),
    })
}

fn migrate_open_windows_file(
    app_data: &Path,
    file: &mut OpenWindowsFile,
    raw_windows: &[serde_json::Value],
    calendar_default_for_entries: Option<Option<String>>,
) -> Result<bool, String> {
    let fallback = read_settings_catalog_fallback(app_data);
    let mut changed = false;
    for (entry, raw_entry) in file.windows.iter_mut().zip(raw_windows.iter()) {
        if !raw_entry_has_key(raw_entry, "memberCatalogId") {
            entry.member_catalog_id = Some(fallback.selected_members_catalog_id.clone());
            changed = true;
        }
        if !raw_entry_has_key(raw_entry, "statusCatalogId") {
            entry.status_catalog_id = Some(fallback.selected_statuses_catalog_id.clone());
            changed = true;
        }
        if !raw_entry_has_key(raw_entry, "colorCatalogId") {
            entry.color_catalog_id = Some(fallback.selected_colors_catalog_id.clone());
            changed = true;
        }
        if !raw_entry_has_key(raw_entry, "fieldExtensionCatalogIds") {
            let ids = if fallback.selected_field_extension_catalog_ids.is_empty() {
                None
            } else {
                Some(fallback.selected_field_extension_catalog_ids.clone())
            };
            entry.field_extension_catalog_ids = Some(ids);
            changed = true;
        }
        if !raw_entry_has_key(raw_entry, "calendarCatalogId") {
            let default_id = calendar_default_for_entries
                .clone()
                .flatten()
                .or_else(|| calendar_id_from_settings_if_catalog_exists(app_data));
            entry.calendar_catalog_id = Some(default_id);
            changed = true;
        }
        if entry.sample || raw_entry_has_key(raw_entry, "view") {
            continue;
        }
        let Some(schedule_path) = entry.path.as_deref() else {
            continue;
        };
        let legacy = read_filter_for_path(app_data, schedule_path)?;
        entry.view = Some(legacy.as_deref().and_then(|text| {
            view_from_legacy_filter_file(schedule_path, text)
        }));
        changed = true;
    }
    Ok(changed)
}

fn all_non_sample_entries_have_view(file: &OpenWindowsFile) -> bool {
    file.windows
        .iter()
        .filter(|entry| !entry.sample && entry.path.is_some())
        .all(|entry| entry.view.is_some())
}

fn try_delete_legacy_path_filters(app_data: &Path, file: &OpenWindowsFile) -> Result<(), String> {
    if !all_non_sample_entries_have_view(file) {
        return Ok(());
    }
    for entry in &file.windows {
        if entry.sample {
            continue;
        }
        let Some(path) = entry.path.as_deref() else {
            continue;
        };
        let filter_path = filter_path_for(app_data, path);
        if filter_path.exists() {
            fs::remove_file(&filter_path)
                .map_err(|e| format!("絞り込みの記録を削除できません: {}", e))?;
        }
    }
    Ok(())
}

fn read_open_windows_unlocked(app_data: &Path) -> Result<OpenWindowsFile, String> {
    let path = open_windows_path(app_data);
    if !path.is_file() {
        return Ok(OpenWindowsFile {
            focused_label: "main".to_string(),
            display_migrated: None,
            windows: vec![OpenWindowEntry::shell(
                "main".to_string(),
                None,
                None,
                true,
            )],
        });
    }
    let text = read_utf8(&path, MAX_SCHEDULE_BYTES)?;
    let raw: serde_json::Value = serde_json::from_str(&text)
        .map_err(|_| "ウィンドウ一覧の形式が正しくありません。".to_string())?;
    let raw_windows = raw
        .get("windows")
        .and_then(|v| v.as_array())
        .cloned()
        .unwrap_or_default();
    let mut file: OpenWindowsFile = serde_json::from_value(raw)
        .map_err(|_| "ウィンドウ一覧の形式が正しくありません。".to_string())?;
    let migrated_calendar_id = migrate_legacy_calendar_library(app_data)?;
    let calendar_default_for_entries = migrated_calendar_id.map(Some);
    let migrated = migrate_open_windows_file(
        app_data,
        &mut file,
        &raw_windows,
        calendar_default_for_entries,
    )?;
    if migrated {
        for entry in &mut file.windows {
            entry.ensure_catalog_keys_materialized();
            if entry.sample {
                entry.view = None;
            } else if entry.view.is_none() {
                entry.view = Some(None);
            }
        }
        write_open_windows_unlocked(app_data, &file)?;
        let _ = try_delete_legacy_path_filters(app_data, &file);
    }
    Ok(file)
}

pub fn read_open_windows(app_data: &Path) -> Result<OpenWindowsFile, String> {
    let _guard = lock_open_windows_file();
    read_open_windows_unlocked(app_data)
}

fn write_open_windows_unlocked(app_data: &Path, file: &OpenWindowsFile) -> Result<(), String> {
    fs::create_dir_all(app_data).map_err(|e| format!("アプリデータを準備できません: {}", e))?;
    let mut normalized = file.clone();
    for entry in &mut normalized.windows {
        entry.ensure_catalog_keys_materialized();
        if entry.sample {
            entry.view = None;
        } else if entry.view.is_none() {
            entry.view = Some(None);
        }
    }
    let text = serde_json::to_string_pretty(&normalized)
        .map_err(|e| format!("ウィンドウ一覧を保存できません: {}", e))?;
    write_utf8_atomic(&open_windows_path(app_data), &text)?;
    let _ = try_delete_legacy_path_filters(app_data, &normalized);
    Ok(())
}

pub fn write_open_windows(app_data: &Path, file: &OpenWindowsFile) -> Result<(), String> {
    let _guard = lock_open_windows_file();
    write_open_windows_unlocked(app_data, file)
}

fn write_open_windows_traced(
    app_data: &Path,
    file: &OpenWindowsFile,
    op: &str,
    trigger: &str,
) -> Result<(), String> {
    let window_labels: Vec<String> = file.windows.iter().map(|e| e.label.clone()).collect();
    write_open_windows(app_data, file)?;
    eprintln!(
        "[mcp-harness] h4_open_windows_write: op={op} trigger={trigger} window_labels={window_labels:?} ts_ms={}",
        harness_diag_log::ts_ms()
    );
    Ok(())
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
            let target = recovery_path_for_label(app_data, &path, "main")?;
            if let Some(parent) = target.parent() {
                fs::create_dir_all(parent)
                    .map_err(|e| format!("アプリデータを準備できません: {}", e))?;
            }
            if !target.exists() {
                write_utf8_atomic(&target, &text)?;
            }
        }
        fs::remove_file(&legacy_recovery)
            .map_err(|e| format!("復旧用の控えを削除できません: {}", e))?;
    }

    let entry = if let Some(path) = remembered_path {
        OpenWindowEntry::shell("main".to_string(), Some(path), None, false)
    } else {
        OpenWindowEntry::shell("main".to_string(), None, None, true)
    };

    let file = OpenWindowsFile {
        focused_label: "main".to_string(),
        display_migrated: None,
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

pub fn front_window_entry(file: &OpenWindowsFile) -> Option<&OpenWindowEntry> {
    entry_for_label(file, &file.focused_label).or_else(|| file.windows.first())
}

fn entry_lacks_display_keys(entry: &OpenWindowEntry) -> bool {
    entry.display_scale.is_none()
        || entry.row_density.is_none()
        || entry.show_lightning.is_none()
        || entry.sidebar_columns.is_none()
        || entry.sidebar_width.is_none()
        || entry.excel_columns.is_none()
        || entry.excel_field_columns.is_none()
}

fn apply_display_snapshot(
    entry: &mut OpenWindowEntry,
    snapshot: &WindowDisplayMigrationSnapshot,
) {
    entry.display_scale = Some(snapshot.display_scale.clone());
    entry.row_density = Some(snapshot.row_density.clone());
    entry.bubble_border_width = Some(snapshot.bubble_border_width.clone());
    entry.show_lightning = Some(snapshot.show_lightning);
    entry.sidebar_columns = Some(snapshot.sidebar_columns.clone());
    entry.sidebar_width = Some(snapshot.sidebar_width);
    entry.excel_columns = Some(snapshot.excel_columns.clone());
    entry.excel_field_columns = Some(snapshot.excel_field_columns.clone());
}

fn copy_display_fields(source: &OpenWindowEntry, target: &mut OpenWindowEntry) {
    target.display_scale = source.display_scale.clone();
    target.row_density = source.row_density.clone();
    target.bubble_border_width = source.bubble_border_width.clone();
    target.show_lightning = source.show_lightning;
    target.sidebar_columns = source.sidebar_columns.clone();
    target.sidebar_width = source.sidebar_width;
    target.excel_columns = source.excel_columns.clone();
    target.excel_field_columns = source.excel_field_columns.clone();
}

pub fn resolved_display_for_entry(entry: &OpenWindowEntry) -> WindowDisplayStateRead {
    let defaults = WindowDisplayStateRead::default();
    WindowDisplayStateRead {
        display_scale: entry
            .display_scale
            .clone()
            .unwrap_or(defaults.display_scale),
        row_density: entry
            .row_density
            .clone()
            .unwrap_or(defaults.row_density),
        bubble_border_width: entry
            .bubble_border_width
            .clone()
            .unwrap_or(defaults.bubble_border_width),
        show_lightning: entry.show_lightning.unwrap_or(defaults.show_lightning),
        sidebar_columns: entry
            .sidebar_columns
            .clone()
            .unwrap_or_default(),
        sidebar_width: entry.sidebar_width.unwrap_or(defaults.sidebar_width),
        excel_columns: entry
            .excel_columns
            .clone()
            .unwrap_or(defaults.excel_columns),
        excel_field_columns: entry
            .excel_field_columns
            .clone()
            .unwrap_or_default(),
    }
}

pub fn migrate_window_display(
    app_data: &Path,
    snapshot: &WindowDisplayMigrationSnapshot,
) -> Result<(), String> {
    update_open_windows_file(app_data, |file| {
        if file.display_migrated == Some(true) {
            return Ok(());
        }
        for entry in &mut file.windows {
            if entry_lacks_display_keys(entry) {
                apply_display_snapshot(entry, snapshot);
            }
        }
        file.display_migrated = Some(true);
        Ok(())
    })
}

pub fn read_window_display_for_label(
    app_data: &Path,
    label: &str,
) -> Result<WindowDisplayStateRead, String> {
    let file = read_open_windows(app_data)?;
    let Some(entry) = entry_for_label(&file, label) else {
        return Ok(WindowDisplayStateRead::default());
    };
    Ok(resolved_display_for_entry(entry))
}

pub fn write_window_display_for_label(
    app_data: &Path,
    label: &str,
    state: &WindowDisplayStateWrite,
) -> Result<(), String> {
    update_open_windows_file(app_data, |file| {
        let entry = file
            .windows
            .iter_mut()
            .find(|entry| entry.label == label)
            .ok_or_else(|| "ウィンドウ一覧にそのラベルがありません。".to_string())?;
        entry.display_scale = Some(state.display_scale.clone());
        entry.row_density = Some(state.row_density.clone());
        entry.bubble_border_width = Some(state.bubble_border_width.clone());
        entry.show_lightning = Some(state.show_lightning);
        entry.sidebar_columns = Some(state.sidebar_columns.clone());
        entry.sidebar_width = Some(state.sidebar_width);
        entry.excel_columns = Some(state.excel_columns.clone());
        entry.excel_field_columns = Some(state.excel_field_columns.clone());
        Ok(())
    })
}

pub fn copy_catalog_and_view_for_new_window(
    source: &OpenWindowEntry,
    target: &mut OpenWindowEntry,
    opening_workspace: bool,
    same_schedule_path: bool,
) {
    copy_display_fields(source, target);
    if opening_workspace {
        target.member_catalog_id = Some(None);
        target.status_catalog_id = Some(None);
        target.color_catalog_id = Some(None);
        target.field_extension_catalog_ids = Some(None);
        target.calendar_catalog_id = Some(None);
    } else {
        target.member_catalog_id = source.member_catalog_id.clone();
        target.member_catalog_user_set = source.member_catalog_user_set;
        target.status_catalog_id = source.status_catalog_id.clone();
        target.color_catalog_id = source.color_catalog_id.clone();
        target.field_extension_catalog_ids = source.field_extension_catalog_ids.clone();
        target.calendar_catalog_id = source.calendar_catalog_id.clone();
    }
    target.px_per_day = source.px_per_day;
    if target.sample {
        target.view = None;
        target.scroll_x = None;
        target.scroll_y = None;
        target.selected_task_ids = None;
        target.lineage_task_id = None;
        return;
    }
    if same_schedule_path {
        target.view = source.view.clone();
        target.scroll_x = source.scroll_x;
        target.scroll_y = source.scroll_y;
        target.selected_task_ids = source.selected_task_ids.clone();
        target.lineage_task_id = source.lineage_task_id.clone();
    } else {
        target.view = Some(None);
        target.scroll_x = None;
        target.scroll_y = None;
        target.selected_task_ids = Some(None);
        target.lineage_task_id = Some(None);
    }
}

pub fn effective_catalog_id(stored: &Option<Option<String>>) -> Option<String> {
    match stored {
        Some(Some(id)) => Some(id.clone()),
        Some(None) | None => None,
    }
}

pub fn effective_field_extension_catalog_ids(
    stored: &Option<Option<Vec<String>>>,
) -> Vec<String> {
    match stored {
        Some(Some(ids)) => ids.clone(),
        _ => Vec::new(),
    }
}

fn carry_copy_source_for_promotion(
    file: &OpenWindowsFile,
    target_label: &str,
    opened_from_label: Option<&str>,
) -> Option<OpenWindowEntry> {
    if let Some(from_label) = opened_from_label {
        if from_label != target_label {
            return entry_for_label(file, from_label).cloned();
        }
    }
    let front = front_window_entry(file)?;
    if front.label == target_label {
        None
    } else {
        Some(front.clone())
    }
}

pub fn upsert_window_path(
    app_data: &Path,
    label: &str,
    path: Option<&str>,
    workspace_path: Option<&str>,
    sample: bool,
) -> Result<(), String> {
    update_open_windows_file(app_data, |file| {
        let entry_index = file.windows.iter().position(|e| e.label == label);
        let promotion_copy = entry_index.and_then(|index| {
            let row = &file.windows[index];
            if !(row.path.is_none() && path.is_some()) {
                return None;
            }
            let target_label = row.label.clone();
            let opened_from = row.opened_from_label.clone();
            carry_copy_source_for_promotion(file, &target_label, opened_from.as_deref())
                .map(|source| (index, source))
        });
        if let Some(index) = entry_index {
            let entry = &mut file.windows[index];
            let promoting_sample_shell = entry.path.is_none() && path.is_some();
            let path_changed = entry.path.as_deref() != path;
            if promoting_sample_shell {
                if let Some((_, source)) = promotion_copy {
                    entry.sample = false;
                    let same_schedule_path = source.path.as_deref() == path;
                    copy_catalog_and_view_for_new_window(
                        &source,
                        entry,
                        workspace_path.is_some(),
                        same_schedule_path,
                    );
                    entry.opened_from_label = None;
                }
            }
            entry.path = path.map(str::to_string);
            entry.workspace_path = workspace_path.map(str::to_string);
            entry.sample = sample && path.is_none();
            if path_changed && !entry.sample && !promoting_sample_shell {
                entry.view = Some(None);
                entry.scroll_x = None;
                entry.scroll_y = None;
                entry.selected_task_ids = Some(None);
                entry.lineage_task_id = Some(None);
            }
        } else {
            let mut entry = OpenWindowEntry::shell(
                label.to_string(),
                path.map(str::to_string),
                workspace_path.map(str::to_string),
                sample && path.is_none(),
            );
            if let Some(front) = front_window_entry(file).cloned() {
                let same_schedule_path = front.path.as_deref() == path && path.is_some();
                copy_catalog_and_view_for_new_window(
                    &front,
                    &mut entry,
                    workspace_path.is_some(),
                    same_schedule_path,
                );
            }
            if entry.sample && path.is_none() && file.focused_label != label {
                entry.opened_from_label = Some(file.focused_label.clone());
            }
            file.windows.push(entry);
        }
        Ok(())
    })
}

pub fn remove_window_label(app_data: &Path, label: &str) -> Result<(), String> {
    update_open_windows_file(app_data, |file| {
        file.windows.retain(|entry| entry.label != label);
        if file.focused_label == label {
            file.focused_label = file
                .windows
                .first()
                .map(|entry| entry.label.clone())
                .unwrap_or_else(|| "main".to_string());
        }
        if file.windows.is_empty() {
            file.windows.push(OpenWindowEntry::shell(
                "main".to_string(),
                None,
                None,
                true,
            ));
            file.focused_label = "main".to_string();
        }
        Ok(())
    })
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
    update_open_windows_file(app_data, |file| {
        if file.windows.iter().any(|entry| entry.label == label) {
            file.focused_label = label.to_string();
            log_focused_label_write(label, trigger);
        }
        Ok(())
    })
}

pub fn read_recovery_for_label(
    app_data: &Path,
    schedule_path: &str,
    label: &str,
) -> Result<Option<String>, String> {
    let path = recovery_path_for_label(app_data, schedule_path, label)?;
    if !path.is_file() {
        return Ok(None);
    }
    Ok(Some(read_utf8_limited(
        &path,
        MAX_SCHEDULE_BYTES,
        "復旧用の控えが大きすぎます（上限 10 MB）",
    )?))
}

pub fn write_recovery_for_label(
    app_data: &Path,
    schedule_path: &str,
    label: &str,
    contents: &str,
) -> Result<(), String> {
    if contents.len() as u64 > MAX_SCHEDULE_BYTES {
        return Err("復旧用の控えが大きすぎます（上限 10 MB）".to_string());
    }
    let path = recovery_path_for_label(app_data, schedule_path, label)?;
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent)
            .map_err(|e| format!("アプリデータを準備できません: {}", e))?;
    }
    write_utf8_atomic(&path, contents)?;
    eprintln!(
        "[mcp-harness] h4_recovery_draft_write: schedule_path={schedule_path} bytes={} ts_ms={}",
        contents.len(),
        harness_diag_log::ts_ms()
    );
    Ok(())
}

pub fn delete_recovery_for_label(
    app_data: &Path,
    schedule_path: &str,
    label: &str,
) -> Result<(), String> {
    let path = recovery_path_for_label(app_data, schedule_path, label)?;
    if path.is_file() {
        fs::remove_file(&path).map_err(|e| format!("復旧用の控えを削除できません: {}", e))?;
        if let Some(parent) = path.parent() {
            if parent != recovery_dir(app_data)
                && parent
                    .read_dir()
                    .map(|mut items| items.next().is_none())
                    .unwrap_or(false)
            {
                let _ = fs::remove_dir(parent);
            }
        }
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

pub fn any_recovery_exists_for_path(app_data: &Path, schedule_path: &str) -> Result<bool, String> {
    let dir = recovery_path_dir_for_schedule(app_data, schedule_path);
    if !dir.is_dir() {
        let legacy = legacy_flat_recovery_path_for(app_data, schedule_path);
        return Ok(legacy.is_file());
    }
    for entry in fs::read_dir(&dir).map_err(|e| format!("復旧用の控えを読めません: {}", e))? {
        let entry = entry.map_err(|e| format!("復旧用の控えを読めません: {}", e))?;
        if entry.path().extension().is_some_and(|ext| ext == "json") && entry.path().is_file() {
            return Ok(true);
        }
    }
    Ok(false)
}

fn migration_target_label_for_path(file: &OpenWindowsFile, schedule_path: &str) -> Option<String> {
    let rows: Vec<&OpenWindowEntry> = file
        .windows
        .iter()
        .filter(|entry| entry.path.as_deref() == Some(schedule_path))
        .collect();
    if rows.is_empty() {
        return None;
    }
    if rows.len() == 1 {
        return Some(rows[0].label.clone());
    }
    if let Some(focused) = entry_for_label(file, &file.focused_label) {
        if focused.path.as_deref() == Some(schedule_path) {
            return Some(file.focused_label.clone());
        }
    }
    rows.first().map(|entry| entry.label.clone())
}

fn only_sample_main_row(file: &OpenWindowsFile) -> bool {
    file.windows.len() == 1
        && file.windows[0].label == "main"
        && file.windows[0].sample
        && file.windows[0].path.is_none()
}

fn next_free_schedule_label(file: &OpenWindowsFile, app_data: &Path) -> Result<String, String> {
    let open_labels: std::collections::HashSet<&str> = file
        .windows
        .iter()
        .map(|entry| entry.label.as_str())
        .collect();
    let mut index = 2;
    loop {
        let label = format!("schedule-{index}");
        if !open_labels.contains(label.as_str())
            && !label_has_recovery_file(app_data, &label)?
        {
            return Ok(label);
        }
        index += 1;
        if index > 10_000 {
            return Err("ウィンドウをこれ以上開けません。".to_string());
        }
    }
}

/// 起動時に読める下書きへ対応する行を足す。同じラベルの行が既にあれば何もしない。
fn append_recovery_window_row(
    file: &mut OpenWindowsFile,
    label: &str,
    schedule_path: &str,
) -> bool {
    if label == "main" && only_sample_main_row(file) {
        file.windows[0].path = Some(schedule_path.to_string());
        file.windows[0].sample = false;
        return true;
    }
    if file.windows.iter().any(|entry| entry.label == label) {
        return false;
    }
    file.windows.push(OpenWindowEntry::shell(
        label.to_string(),
        Some(schedule_path.to_string()),
        None,
        false,
    ));
    true
}

fn move_recovery_draft_to_label(
    app_data: &Path,
    schedule_path: &str,
    label: &str,
    text: &str,
    from_path: &Path,
) -> Result<(), String> {
    let target = recovery_path_for_label(app_data, schedule_path, label)?;
    if let Some(parent) = target.parent() {
        fs::create_dir_all(parent)
            .map_err(|e| format!("アプリデータを準備できません: {}", e))?;
    }
    if target != from_path {
        if target.exists() {
            return Err("復旧用の控えの移動先が既にあります。".to_string());
        }
        write_utf8_atomic(&target, text)?;
        if from_path.exists() {
            fs::remove_file(from_path)
                .map_err(|e| format!("復旧用の控えを削除できません: {}", e))?;
        }
    }
    Ok(())
}

pub fn label_has_recovery_file(app_data: &Path, label: &str) -> Result<bool, String> {
    let recovery_root = recovery_dir(app_data);
    if !recovery_root.is_dir() {
        return Ok(false);
    }
    for entry in fs::read_dir(&recovery_root).map_err(|e| format!("復旧用の控えを読めません: {}", e))?
    {
        let entry = entry.map_err(|e| format!("復旧用の控えを読めません: {}", e))?;
        let subdir = entry.path();
        if !subdir.is_dir() {
            continue;
        }
        let candidate = subdir.join(format!("{label}.json"));
        if candidate.is_file() {
            return Ok(true);
        }
    }
    Ok(false)
}

/// 新しいスケジュールウィンドウに使えないラベルか（一覧の行または控えファイル）。
pub fn schedule_window_label_blocked_for_new_open(
    app_data: &Path,
    file: &OpenWindowsFile,
    label: &str,
) -> Result<bool, String> {
    Ok(
        file.windows.iter().any(|entry| entry.label == label)
            || label_has_recovery_file(app_data, label)?,
    )
}

/// 旧い 1 パス 1 ファイルの控えをウィンドウラベルごとの配置へ移す。起動のたびに呼ぶ。
pub fn migrate_recovery_to_per_label_layout(app_data: &Path) -> Result<(), String> {
    fs::create_dir_all(recovery_dir(app_data))
        .map_err(|e| format!("アプリデータを準備できません: {}", e))?;
    let mut file = if open_windows_path(app_data).is_file() {
        read_open_windows(app_data)?
    } else {
        OpenWindowsFile {
            focused_label: String::new(),
            display_migrated: None,
            windows: vec![],
        }
    };
    let mut file_dirty = false;

    let recovery_root = recovery_dir(app_data);
    if recovery_root.is_dir() {
        let flat_entries: Vec<PathBuf> = fs::read_dir(&recovery_root)
            .map_err(|e| format!("復旧用の控えを読めません: {}", e))?
            .filter_map(|entry| entry.ok().map(|item| item.path()))
            .filter(|path| path.is_file() && path.extension().is_some_and(|ext| ext == "json"))
            .collect();
        for flat_path in flat_entries {
            let Some(hash) = flat_path
                .file_stem()
                .and_then(|stem| stem.to_str())
                .map(ToString::to_string)
            else {
                continue;
            };
            let text = match read_utf8_limited(
                &flat_path,
                MAX_SCHEDULE_BYTES,
                "復旧用の控えが大きすぎます（上限 10 MB）",
            ) {
                Ok(value) => value,
                Err(_) => continue,
            };
            let Some(schedule_path) = legacy_path_field(&text) else {
                continue;
            };
            if path_recovery_key(&schedule_path) != hash {
                continue;
            }
            let label = if let Some(label) = migration_target_label_for_path(&file, &schedule_path)
            {
                label
            } else {
                let label = next_free_schedule_label(&file, app_data)?;
                move_recovery_draft_to_label(app_data, &schedule_path, &label, &text, &flat_path)?;
                if append_recovery_window_row(&mut file, &label, &schedule_path) {
                    file_dirty = true;
                }
                continue;
            };
            let target = recovery_path_for_label(app_data, &schedule_path, &label)?;
            if let Some(parent) = target.parent() {
                fs::create_dir_all(parent)
                    .map_err(|e| format!("アプリデータを準備できません: {}", e))?;
            }
            if !target.exists() {
                write_utf8_atomic(&target, &text)?;
            }
            fs::remove_file(&flat_path)
                .map_err(|e| format!("復旧用の控えを削除できません: {}", e))?;
        }

        let subdirs: Vec<PathBuf> = fs::read_dir(&recovery_root)
            .map_err(|e| format!("復旧用の控えを読めません: {}", e))?
            .filter_map(|entry| entry.ok().map(|item| item.path()))
            .filter(|path| path.is_dir())
            .collect();
        for subdir in subdirs {
            let mut label_paths: Vec<PathBuf> = fs::read_dir(&subdir)
                .map_err(|e| format!("復旧用の控えを読めません: {}", e))?
                .filter_map(|entry| entry.ok().map(|item| item.path()))
                .filter(|path| path.is_file() && path.extension().is_some_and(|ext| ext == "json"))
                .collect();
            label_paths.sort();
            for label_path in label_paths {
                let Some(label) = label_path
                    .file_stem()
                    .and_then(|stem| stem.to_str())
                    .map(ToString::to_string)
                else {
                    continue;
                };
                let text = match read_utf8_limited(
                    &label_path,
                    MAX_SCHEDULE_BYTES,
                    "復旧用の控えが大きすぎます（上限 10 MB）",
                ) {
                    Ok(value) => value,
                    Err(_) => continue,
                };
                let Some(draft_path) = legacy_path_field(&text) else {
                    continue;
                };
                let label_in_open_windows = file
                    .windows
                    .iter()
                    .any(|entry| entry.label == label);
                if label_in_open_windows {
                    let Some(row) = entry_for_label(&file, &label) else {
                        continue;
                    };
                    match row.path.as_deref() {
                        None => {
                            if label == "main"
                                && only_sample_main_row(&file)
                                && append_recovery_window_row(&mut file, "main", &draft_path)
                            {
                                file_dirty = true;
                            }
                            continue;
                        }
                        Some(row_path) if row_path == draft_path => continue,
                        Some(_) => {}
                    }
                    let new_label = next_free_schedule_label(&file, app_data)?;
                    move_recovery_draft_to_label(
                        app_data,
                        &draft_path,
                        &new_label,
                        &text,
                        &label_path,
                    )?;
                    if append_recovery_window_row(&mut file, &new_label, &draft_path) {
                        file_dirty = true;
                    }
                    continue;
                }
                if append_recovery_window_row(&mut file, &label, &draft_path) {
                    file_dirty = true;
                }
            }
            if subdir
                .read_dir()
                .map(|mut items| items.next().is_none())
                .unwrap_or(false)
            {
                let _ = fs::remove_dir(&subdir);
            }
        }
    }
    if file_dirty {
        write_open_windows(app_data, &file)?;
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

#[cfg(test)]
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

pub fn view_state_to_filter_persistence_json(
    schedule_path: &str,
    view: &WindowViewState,
) -> String {
    serde_json::to_string(&serde_json::json!({
        "version": 2,
        "path": schedule_path,
        "filters": view.filters,
        "searchField": view.search_field,
        "hiddenMilestoneGroupIds": view.hidden_milestone_group_ids,
        "hiddenMilestoneIds": view.hidden_milestone_ids,
        "collapsedCategoryIds": view.collapsed_category_ids,
        "collapsedGroupIds": view.collapsed_group_ids,
        "collapsedBubbleIds": view.collapsed_bubble_ids,
        "bubblesHidden": view.bubbles_hidden,
    }))
    .unwrap_or_else(|_| "{}".to_string())
}

pub fn read_filter_for_window_label(
    app_data: &Path,
    label: &str,
    schedule_path: &str,
) -> Result<Option<String>, String> {
    let file = read_open_windows(app_data)?;
    let Some(entry) = entry_for_label(&file, label) else {
        return read_filter_for_path(app_data, schedule_path);
    };
    match &entry.view {
        Some(Some(view)) => Ok(Some(view_state_to_filter_persistence_json(
            schedule_path,
            view,
        ))),
        Some(None) => Ok(None),
        None => read_filter_for_path(app_data, schedule_path),
    }
}

pub fn write_filter_for_window_label(
    app_data: &Path,
    label: &str,
    _schedule_path: &str,
    contents: &str,
) -> Result<(), String> {
    let value: serde_json::Value = serde_json::from_str(contents)
        .map_err(|_| "絞り込みの記録の形式が正しくありません。".to_string())?;
    let read_ids = |key: &str| -> Vec<String> {
        value
            .get(key)
            .and_then(|v| v.as_array())
            .map(|items| {
                items
                    .iter()
                    .filter_map(|v| v.as_str().map(str::to_string))
                    .collect()
            })
            .unwrap_or_default()
    };
    let view = WindowViewState {
        filters: value
            .get("filters")
            .cloned()
            .unwrap_or(serde_json::json!({})),
        search_field: value
            .get("searchField")
            .and_then(|v| v.as_str())
            .unwrap_or("name")
            .to_string(),
        hidden_milestone_group_ids: read_ids("hiddenMilestoneGroupIds"),
        hidden_milestone_ids: read_ids("hiddenMilestoneIds"),
        collapsed_category_ids: read_ids("collapsedCategoryIds"),
        collapsed_group_ids: read_ids("collapsedGroupIds"),
        collapsed_bubble_ids: read_ids("collapsedBubbleIds"),
        bubbles_hidden: value
            .get("bubblesHidden")
            .and_then(|v| v.as_bool())
            .unwrap_or(false),
    };
    update_open_windows_file(app_data, |file| {
        let entry = file
            .windows
            .iter_mut()
            .find(|entry| entry.label == label)
            .ok_or_else(|| "ウィンドウ一覧にそのラベルがありません。".to_string())?;
        if entry.sample {
            return Ok(());
        }
        entry.view = Some(Some(view));
        Ok(())
    })
}

pub fn clear_filter_for_window_label(app_data: &Path, label: &str) -> Result<(), String> {
    update_open_windows_file(app_data, |file| {
        let Some(entry) = file.windows.iter_mut().find(|entry| entry.label == label) else {
            return Ok(());
        };
        if entry.sample {
            return Ok(());
        }
        entry.view = Some(None);
        Ok(())
    })
}

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq)]
pub struct WindowUiStateRead {
    #[serde(rename = "pxPerDay")]
    pub px_per_day: Option<f64>,
    #[serde(rename = "scrollX")]
    pub scroll_x: Option<f64>,
    #[serde(rename = "scrollY")]
    pub scroll_y: Option<f64>,
    #[serde(rename = "selectedTaskIds")]
    pub selected_task_ids: Vec<String>,
    #[serde(rename = "lineageTaskId")]
    pub lineage_task_id: Option<String>,
}

#[derive(Clone, Debug, Deserialize)]
pub struct WindowUiStateWrite {
    #[serde(rename = "pxPerDay")]
    pub px_per_day: Option<f64>,
    #[serde(rename = "scrollX")]
    pub scroll_x: Option<f64>,
    #[serde(rename = "scrollY")]
    pub scroll_y: Option<f64>,
    #[serde(rename = "selectedTaskIds")]
    pub selected_task_ids: Vec<String>,
    #[serde(rename = "lineageTaskId")]
    pub lineage_task_id: Option<String>,
}

pub fn read_window_ui_for_label(app_data: &Path, label: &str) -> Result<WindowUiStateRead, String> {
    let file = read_open_windows(app_data)?;
    let Some(entry) = entry_for_label(&file, label) else {
        return Ok(WindowUiStateRead {
            px_per_day: None,
            scroll_x: None,
            scroll_y: None,
            selected_task_ids: Vec::new(),
            lineage_task_id: None,
        });
    };
    let selected_task_ids = match &entry.selected_task_ids {
        Some(Some(ids)) => ids.clone(),
        _ => Vec::new(),
    };
    let lineage_task_id = match &entry.lineage_task_id {
        Some(Some(id)) => Some(id.clone()),
        _ => None,
    };
    Ok(WindowUiStateRead {
        px_per_day: entry.px_per_day,
        scroll_x: entry.scroll_x,
        scroll_y: entry.scroll_y,
        selected_task_ids,
        lineage_task_id,
    })
}

pub fn write_window_ui_for_label(
    app_data: &Path,
    label: &str,
    state: &WindowUiStateWrite,
) -> Result<(), String> {
    update_open_windows_file(app_data, |file| {
        let entry = file
            .windows
            .iter_mut()
            .find(|entry| entry.label == label)
            .ok_or_else(|| "ウィンドウ一覧にそのラベルがありません。".to_string())?;
        if entry.sample {
            return Ok(());
        }
        entry.px_per_day = state.px_per_day;
        entry.scroll_x = state.scroll_x;
        entry.scroll_y = state.scroll_y;
        entry.selected_task_ids = Some(if state.selected_task_ids.is_empty() {
            None
        } else {
            Some(state.selected_task_ids.clone())
        });
        entry.lineage_task_id = Some(state.lineage_task_id.clone());
        Ok(())
    })
}

pub fn update_member_catalog_for_label(
    app_data: &Path,
    label: &str,
    catalog_id: Option<String>,
) -> Result<(), String> {
    update_open_windows_file(app_data, |file| {
        let entry = file
            .windows
            .iter_mut()
            .find(|entry| entry.label == label)
            .ok_or_else(|| "ウィンドウ一覧にそのラベルがありません。".to_string())?;
        entry.member_catalog_user_set = true;
        entry.member_catalog_id = Some(catalog_id);
        Ok(())
    })
}

/// 設定ファイルなしの窓でメンバー一覧が未選択のときだけ、渡したカタログ ID を書き込む。
pub fn adopt_member_catalog_if_plain_unset(
    app_data: &Path,
    label: &str,
    catalog_id: &str,
) -> Result<(), String> {
    update_open_windows_file(app_data, |file| {
        let entry = file
            .windows
            .iter_mut()
            .find(|entry| entry.label == label)
            .ok_or_else(|| "ウィンドウ一覧にそのラベルがありません。".to_string())?;
        if entry.workspace_path.is_some() {
            return Ok(());
        }
        if entry.member_catalog_user_set {
            return Ok(());
        }
        if effective_catalog_id(&entry.member_catalog_id).is_some() {
            return Ok(());
        }
        entry.member_catalog_user_set = true;
        entry.member_catalog_id = Some(Some(catalog_id.to_string()));
        Ok(())
    })
}

pub fn update_status_catalog_for_label(
    app_data: &Path,
    label: &str,
    catalog_id: Option<String>,
) -> Result<(), String> {
    update_open_windows_file(app_data, |file| {
        let entry = file
            .windows
            .iter_mut()
            .find(|entry| entry.label == label)
            .ok_or_else(|| "ウィンドウ一覧にそのラベルがありません。".to_string())?;
        entry.status_catalog_id = Some(catalog_id);
        Ok(())
    })
}

pub fn update_color_catalog_for_label(
    app_data: &Path,
    label: &str,
    catalog_id: Option<String>,
) -> Result<(), String> {
    update_open_windows_file(app_data, |file| {
        let entry = file
            .windows
            .iter_mut()
            .find(|entry| entry.label == label)
            .ok_or_else(|| "ウィンドウ一覧にそのラベルがありません。".to_string())?;
        entry.color_catalog_id = Some(catalog_id);
        Ok(())
    })
}

pub fn update_calendar_catalog_for_label(
    app_data: &Path,
    label: &str,
    catalog_id: Option<String>,
) -> Result<(), String> {
    update_open_windows_file(app_data, |file| {
        let entry = file
            .windows
            .iter_mut()
            .find(|entry| entry.label == label)
            .ok_or_else(|| "ウィンドウ一覧にそのラベルがありません。".to_string())?;
        entry.calendar_catalog_id = Some(catalog_id);
        Ok(())
    })
}

pub fn update_field_extension_catalogs_for_label(
    app_data: &Path,
    label: &str,
    catalog_ids: Vec<String>,
) -> Result<(), String> {
    update_open_windows_file(app_data, |file| {
        let entry = file
            .windows
            .iter_mut()
            .find(|entry| entry.label == label)
            .ok_or_else(|| "ウィンドウ一覧にそのラベルがありません。".to_string())?;
        entry.field_extension_catalog_ids = Some(if catalog_ids.is_empty() {
            None
        } else {
            Some(catalog_ids)
        });
        Ok(())
    })
}

pub fn clear_deleted_member_catalog_from_entries(file: &mut OpenWindowsFile, catalog_id: &str) {
    for entry in &mut file.windows {
        if entry.member_catalog_id == Some(Some(catalog_id.to_string())) {
            entry.member_catalog_id = Some(None);
        }
    }
}

pub fn clear_deleted_status_catalog_from_entries(file: &mut OpenWindowsFile, catalog_id: &str) {
    for entry in &mut file.windows {
        if entry.status_catalog_id == Some(Some(catalog_id.to_string())) {
            entry.status_catalog_id = Some(None);
        }
    }
}

pub fn clear_deleted_color_catalog_from_entries(file: &mut OpenWindowsFile, catalog_id: &str) {
    for entry in &mut file.windows {
        if entry.color_catalog_id == Some(Some(catalog_id.to_string())) {
            entry.color_catalog_id = Some(None);
        }
    }
}

pub fn clear_deleted_calendar_catalog_from_entries(
    file: &mut OpenWindowsFile,
    catalog_id: &str,
) {
    for entry in &mut file.windows {
        if entry.calendar_catalog_id == Some(Some(catalog_id.to_string())) {
            entry.calendar_catalog_id = Some(None);
        }
    }
}

pub fn clear_deleted_field_extension_from_entries(file: &mut OpenWindowsFile, catalog_id: &str) {
    for entry in &mut file.windows {
        let Some(Some(ids)) = entry.field_extension_catalog_ids.as_mut() else {
            continue;
        };
        ids.retain(|id| id != catalog_id);
        if ids.is_empty() {
            entry.field_extension_catalog_ids = Some(None);
        }
    }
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
    let app_data = crate::app_data_dir(app)?;
    let open_file = read_open_windows(&app_data)?;
    reserve_next_schedule_window_open_with_live(
        session,
        |label| {
            app.get_webview_window(label).is_some()
                || schedule_window_label_blocked_for_new_open(&app_data, &open_file, label)
                    .unwrap_or(false)
        },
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
    _remaining_webviews: usize,
    recovery_present: bool,
) -> bool {
    !quitting && !recovery_present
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
    WebviewWindowBuilder::new(app, label, WebviewUrl::App("index.html".into()))
        .title(title)
        .inner_size(1100.0, 780.0)
        .focused(focused)
        .build()
        .map_err(|e| format!("ウィンドウを開けません: {}", e))?;
    Ok(())
}

pub fn spawn_startup_windows(app: &AppHandle, app_data: &Path) -> Result<(), String> {
    let file = read_open_windows(app_data)?;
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
    let draft_text = read_recovery_for_label(app_data, &path, label)?;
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

    // feature: MCP-01, WIN-01
    #[test]
    fn startup_focus_hold_blocks_only_other_labels_within_limit() {
        let started = std::time::Instant::now();
        let hold = hold_for("main", started);
        let soon = started + std::time::Duration::from_secs(1);
        assert!(startup_focus_hold_blocks(Some(&hold), "schedule-2", soon));
        assert!(!startup_focus_hold_blocks(Some(&hold), "main", soon));
    }

    // feature: MCP-01, WIN-01
    #[test]
    fn startup_focus_hold_follows_target_not_main() {
        let started = std::time::Instant::now();
        let hold = hold_for("schedule-2", started);
        let soon = started + std::time::Duration::from_secs(1);
        assert!(startup_focus_hold_blocks(Some(&hold), "main", soon));
        assert!(!startup_focus_hold_blocks(Some(&hold), "schedule-2", soon));
    }

    // feature: MCP-01, WIN-01
    #[test]
    fn startup_focus_hold_expires_at_limit() {
        let started = std::time::Instant::now();
        let hold = hold_for("main", started);
        let just_before = started + STARTUP_FOCUS_HOLD_LIMIT - std::time::Duration::from_millis(1);
        assert!(startup_focus_hold_blocks(Some(&hold), "schedule-2", just_before));
        let at_limit = started + STARTUP_FOCUS_HOLD_LIMIT;
        assert!(!startup_focus_hold_blocks(Some(&hold), "schedule-2", at_limit));
    }

    // feature: MCP-01, WIN-01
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
        write_recovery_for_label(app_data.path(), schedule, "main", draft).expect("write");
        let read = read_recovery_for_label(app_data.path(), schedule, "main")
            .expect("read")
            .expect("some");
        assert_eq!(read, draft);
    }

    // feature: FILE-05, SYNC-03
    #[test]
    fn clean_window_deletes_only_its_own_draft() {
        let app_data = tempfile::tempdir().expect("temp dir");
        let schedule = "/tmp/plan.json";
        write_recovery_for_label(app_data.path(), schedule, "main", "main-draft")
            .expect("write main");
        write_recovery_for_label(app_data.path(), schedule, "schedule-2", "back-draft")
            .expect("write schedule-2");
        delete_recovery_for_label(app_data.path(), schedule, "main").expect("delete main");
        assert!(read_recovery_for_label(app_data.path(), schedule, "main")
            .expect("read")
            .is_none());
        assert_eq!(
            read_recovery_for_label(app_data.path(), schedule, "schedule-2")
                .expect("read")
                .as_deref(),
            Some("back-draft")
        );
    }

    // feature: SYNC-03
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

    // feature: SYNC-03
    #[test]
    fn filter_path_uses_same_hash_as_recovery() {
        let app_data = std::env::temp_dir().join("schedule-viewer-filter-test");
        let _ = fs::remove_dir_all(&app_data);
        let schedule = "/tmp/plan.json";
        assert_eq!(
            filter_path_for(&app_data, schedule)
                .file_stem()
                .and_then(|name| name.to_str()),
            Some(path_recovery_key(schedule).as_str()),
        );
    }

    // feature: FILE-10, SYNC-03
    #[test]
    fn workspace_path_for_schedule_record_preserves_on_same_path() {
        let entry = OpenWindowEntry::shell(
            "main".to_string(),
            Some("/tmp/plan.json".to_string()),
            Some("/tmp/workspace.json".to_string()),
            false,
        );
        assert_eq!(
            workspace_path_for_schedule_record(Some(&entry), "/tmp/plan.json", true).as_deref(),
            Some("/tmp/workspace.json"),
        );
    }

    // feature: FILE-10, SYNC-03
    #[test]
    fn workspace_path_for_schedule_record_clears_on_direct_open() {
        let entry = OpenWindowEntry::shell(
            "main".to_string(),
            Some("/tmp/plan.json".to_string()),
            Some("/tmp/workspace.json".to_string()),
            false,
        );
        assert!(workspace_path_for_schedule_record(Some(&entry), "/tmp/plan.json", false).is_none());
    }

    // feature: FILE-10, SYNC-03
    #[test]
    fn workspace_path_for_schedule_record_clears_on_different_path() {
        let entry = OpenWindowEntry::shell(
            "main".to_string(),
            Some("/tmp/plan.json".to_string()),
            Some("/tmp/workspace.json".to_string()),
            false,
        );
        assert!(workspace_path_for_schedule_record(Some(&entry), "/tmp/other.json", true).is_none());
    }

    // feature: FILE-10, SYNC-03
    #[test]
    fn upsert_schedule_record_preserves_workspace_path_in_file() {
        let app_data = std::env::temp_dir().join("schedule-viewer-workspace-record-test");
        let _ = fs::remove_dir_all(&app_data);
        let file = OpenWindowsFile {
            focused_label: "main".to_string(),
            display_migrated: None,
            windows: vec![OpenWindowEntry::shell(
                "main".to_string(),
                Some("/tmp/plan.json".to_string()),
                Some("/tmp/workspace.json".to_string()),
                false,
            )],
        };
        write_open_windows(&app_data, &file).expect("write");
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

    // feature: WIN-01, SYNC-03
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

    // feature: WIN-01, FILE-10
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
    fn startup_restore_keeps_two_windows_on_one_path() {
        let schedule = "/tmp/plan.json";
        let view_a = WindowViewState {
            filters: serde_json::json!({"assignee": "alice"}),
            search_field: "name".to_string(),
            hidden_milestone_group_ids: vec![],
            hidden_milestone_ids: vec![],
            collapsed_category_ids: vec![],
            collapsed_group_ids: vec![],
            collapsed_bubble_ids: vec![],
            bubbles_hidden: false,
        };
        let view_b = WindowViewState {
            filters: serde_json::json!({"assignee": "bob"}),
            search_field: "note".to_string(),
            hidden_milestone_group_ids: vec![],
            hidden_milestone_ids: vec![],
            collapsed_category_ids: vec![],
            collapsed_group_ids: vec![],
            collapsed_bubble_ids: vec![],
            bubbles_hidden: false,
        };
        let app_data = std::env::temp_dir().join(format!(
            "schedule-viewer-startup-dup-{}",
            std::process::id()
        ));
        let _ = fs::remove_dir_all(&app_data);
        fs::create_dir_all(&app_data).unwrap();
        let mut main = OpenWindowEntry::shell(
            "main".to_string(),
            Some(schedule.to_string()),
            None,
            false,
        );
        main.view = Some(Some(view_a));
        let mut second = OpenWindowEntry::shell(
            "schedule-2".to_string(),
            Some(schedule.to_string()),
            None,
            false,
        );
        second.view = Some(Some(view_b));
        let file = OpenWindowsFile {
            focused_label: "main".to_string(),
            display_migrated: None,
            windows: vec![main, second],
        };
        write_open_windows(&app_data, &file).expect("write");
        let read = read_open_windows(&app_data).expect("read");
        assert_eq!(read.windows.len(), 2);
        let a = entry_for_label(&read, "main").expect("main");
        let b = entry_for_label(&read, "schedule-2").expect("schedule-2");
        assert_ne!(a.view, b.view);
        let _ = fs::remove_dir_all(&app_data);
    }

    // feature: SYNC-03, WIN-01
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

    // feature: SYNC-03, WIN-01
    #[test]
    fn should_close_default_main_when_main_not_recorded() {
        let file = OpenWindowsFile {
            focused_label: "schedule-2".to_string(),
            display_migrated: None,
            windows: vec![OpenWindowEntry::shell(
                "schedule-2".to_string(),
                Some("/tmp/plan.json".to_string()),
                None,
                false,
            )],
        };
        assert!(should_close_default_main_window(&file));
        let with_main = OpenWindowsFile {
            focused_label: "main".to_string(),
            display_migrated: None,
            windows: vec![
                OpenWindowEntry::shell(
                    "main".to_string(),
                    Some("/tmp/plan.json".to_string()),
                    None,
                    false,
                ),
                OpenWindowEntry::shell(
                    "schedule-2".to_string(),
                    Some("/tmp/other.json".to_string()),
                    None,
                    false,
                ),
            ],
        };
        assert!(!should_close_default_main_window(&with_main));
    }

    #[test]
    fn transient_main_hides_schedule_body() {
        let file = OpenWindowsFile {
            focused_label: "schedule-2".to_string(),
            display_migrated: None,
            windows: vec![OpenWindowEntry::shell(
                "schedule-2".to_string(),
                Some("/tmp/plan.json".to_string()),
                None,
                false,
            )],
        };
        assert!(is_transient_main_window(&file, "main"));
        assert!(!is_transient_main_window(&file, "schedule-2"));
    }

    #[test]
    fn first_launch_main_is_not_transient() {
        let file = OpenWindowsFile {
            focused_label: "main".to_string(),
            display_migrated: None,
            windows: vec![OpenWindowEntry::shell(
                "main".to_string(),
                None,
                None,
                true,
            )],
        };
        assert!(!is_transient_main_window(&file, "main"));
    }

    #[test]
    fn recorded_sample_main_is_not_transient() {
        let file = OpenWindowsFile {
            focused_label: "main".to_string(),
            display_migrated: None,
            windows: vec![OpenWindowEntry::shell(
                "main".to_string(),
                None,
                None,
                true,
            )],
        };
        assert!(!is_transient_main_window(&file, "main"));
    }

    #[test]
    fn should_remove_label_after_destroy_when_not_quitting() {
        assert!(should_remove_open_window_label_after_destroy(false, 1, false));
        assert!(should_remove_open_window_label_after_destroy(false, 0, false));
        assert!(!should_remove_open_window_label_after_destroy(true, 1, false));
        assert!(!should_remove_open_window_label_after_destroy(true, 0, false));
    }

    // feature: FILE-05, SYNC-03
    #[test]
    fn deliberate_destroy_keeps_the_row_when_a_draft_exists() {
        assert!(!should_remove_open_window_label_after_destroy(false, 1, true));
        assert!(should_remove_open_window_label_after_destroy(false, 1, false));
        assert!(!should_remove_open_window_label_after_destroy(true, 0, false));
        assert!(!should_remove_open_window_label_after_destroy(true, 0, true));
    }

    // feature: FILE-05, SYNC-03
    #[test]
    fn quit_equivalent_close_matches_quitting_and_update_paths() {
        assert!(is_quit_equivalent_window_close(true, false, false, false));
        assert!(is_quit_equivalent_window_close(false, true, false, false));
        assert!(is_quit_equivalent_window_close(false, false, true, false));
        assert!(is_quit_equivalent_window_close(false, false, false, true));
        assert!(!is_quit_equivalent_window_close(false, false, false, false));
    }

    #[test]
    fn exit_recovery_flush_active_is_quit_equivalent_for_close_chain() {
        let mut session = WindowSessionState::default();
        assert!(!session_quit_equivalent_close(&session));
        session.exit_recovery_flush_active = true;
        assert!(session_quit_equivalent_close(&session));
    }

    // feature: FILE-05, SYNC-03
    #[test]
    fn sweep_keeps_draft_for_labels_still_in_open_windows() {
        let app_data = tempfile::tempdir().expect("temp dir");
        let schedule = "/tmp/plan.json";
        let draft = r#"{"path":"/tmp/plan.json","baselineJson":"b","documentJson":"pending-quit"}"#;
        write_open_windows(
            app_data.path(),
            &OpenWindowsFile {
                focused_label: "main".to_string(),
                display_migrated: None,
                windows: vec![OpenWindowEntry::shell(
                    "main".to_string(),
                    Some(schedule.to_string()),
                    None,
                    false,
                )],
            },
        )
        .expect("open windows");
        write_recovery_for_label(app_data.path(), schedule, "main", draft).expect("write");
        migrate_recovery_to_per_label_layout(app_data.path()).expect("sweep");
        assert_eq!(
            read_recovery_for_label(app_data.path(), schedule, "main")
                .expect("read")
                .as_deref(),
            Some(draft),
        );
        let orphan_draft =
            r#"{"path":"/tmp/plan.json","baselineJson":"b","documentJson":"orphan"}"#;
        write_recovery_for_label(app_data.path(), schedule, "schedule-2", orphan_draft)
            .expect("orphan");
        migrate_recovery_to_per_label_layout(app_data.path()).expect("sweep orphan");
        assert_eq!(
            read_recovery_for_label(app_data.path(), schedule, "main")
                .expect("read main")
                .as_deref(),
            Some(draft),
        );
        assert_eq!(
            read_recovery_for_label(app_data.path(), schedule, "schedule-2")
                .expect("read orphan")
                .as_deref(),
            Some(orphan_draft),
        );
        let open = read_open_windows(app_data.path()).expect("open windows after orphan");
        let orphan_row = open
            .windows
            .iter()
            .find(|entry| entry.label == "schedule-2")
            .expect("orphan row");
        assert_eq!(orphan_row.path.as_deref(), Some(schedule));
    }

    // feature: FILE-05, SYNC-03
    #[test]
    fn legacy_flat_draft_without_a_row_is_reattached() {
        let app_data = tempfile::tempdir().expect("temp dir");
        let schedule = "/tmp/plan.json";
        let draft = r#"{"path":"/tmp/plan.json","baselineJson":"b","documentJson":"flat-orphan"}"#;
        write_open_windows(
            app_data.path(),
            &OpenWindowsFile {
                focused_label: "main".to_string(),
                display_migrated: None,
                windows: vec![OpenWindowEntry::shell(
                    "main".to_string(),
                    None,
                    None,
                    true,
                )],
            },
        )
        .expect("open windows");
        let flat = legacy_flat_recovery_path_for(app_data.path(), schedule);
        fs::create_dir_all(flat.parent().expect("recovery root")).expect("recovery dir");
        fs::write(&flat, draft).expect("flat draft");

        migrate_recovery_to_per_label_layout(app_data.path()).expect("migrate");
        assert!(!flat.exists());
        let open = read_open_windows(app_data.path()).expect("open after migrate");
        let attached = open
            .windows
            .iter()
            .find(|entry| entry.path.as_deref() == Some(schedule))
            .expect("row for plan");
        assert_eq!(
            read_recovery_for_label(app_data.path(), schedule, &attached.label)
                .expect("read per-label")
                .as_deref(),
            Some(draft),
        );
        let row_count = open.windows.len();
        migrate_recovery_to_per_label_layout(app_data.path()).expect("migrate again");
        let open_again = read_open_windows(app_data.path()).expect("open after second migrate");
        assert_eq!(open_again.windows.len(), row_count);
    }

    // feature: FILE-05, SYNC-03
    #[test]
    fn unreadable_label_draft_without_a_row_is_left_on_disk() {
        let app_data = tempfile::tempdir().expect("temp dir");
        let schedule = "/tmp/plan.json";
        write_open_windows(
            app_data.path(),
            &OpenWindowsFile {
                focused_label: "main".to_string(),
                display_migrated: None,
                windows: vec![OpenWindowEntry::shell(
                    "main".to_string(),
                    None,
                    None,
                    true,
                )],
            },
        )
        .expect("open windows");
        let label_path =
            recovery_path_for_label(app_data.path(), schedule, "schedule-9").expect("path");
        fs::create_dir_all(label_path.parent().expect("parent")).expect("dir");
        fs::write(&label_path, "not-json").expect("garbage");

        migrate_recovery_to_per_label_layout(app_data.path()).expect("migrate");
        assert!(label_path.is_file());
        let open = read_open_windows(app_data.path()).expect("open windows");
        assert!(
            !open
                .windows
                .iter()
                .any(|entry| entry.label == "schedule-9"),
        );
    }

    // feature: FILE-05, SYNC-03
    #[test]
    fn orphan_draft_whose_label_is_another_paths_row_is_renamed() {
        let app_data = tempfile::tempdir().expect("temp dir");
        let plan = "/tmp/plan.json";
        let other = "/tmp/other.json";
        let draft =
            r#"{"path":"/tmp/plan.json","baselineJson":"b","documentJson":"plan-edits"}"#;
        write_open_windows(
            app_data.path(),
            &OpenWindowsFile {
                focused_label: "schedule-2".to_string(),
                display_migrated: None,
                windows: vec![
                    OpenWindowEntry::shell("main".to_string(), None, None, true),
                    OpenWindowEntry::shell(
                        "schedule-2".to_string(),
                        Some(other.to_string()),
                        None,
                        false,
                    ),
                ],
            },
        )
        .expect("open windows");
        write_recovery_for_label(app_data.path(), plan, "schedule-2", draft).expect("collision draft");

        migrate_recovery_to_per_label_layout(app_data.path()).expect("migrate");
        assert!(
            read_recovery_for_label(app_data.path(), plan, "schedule-2")
                .expect("schedule-2 draft")
                .is_none()
        );
        let open = read_open_windows(app_data.path()).expect("open windows");
        let plan_row = open
            .windows
            .iter()
            .find(|entry| entry.path.as_deref() == Some(plan))
            .expect("plan row");
        assert_ne!(plan_row.label, "schedule-2");
        assert_eq!(
            read_recovery_for_label(app_data.path(), plan, &plan_row.label)
                .expect("renamed draft")
                .as_deref(),
            Some(draft),
        );
        let other_row = entry_for_label(&open, "schedule-2").expect("other row");
        assert_eq!(other_row.path.as_deref(), Some(other));
    }

    #[test]
    fn orphan_main_label_draft_reattaches_sample_main_row() {
        let app_data = tempfile::tempdir().expect("temp dir");
        let schedule = "/tmp/plan.json";
        let draft =
            r#"{"path":"/tmp/plan.json","baselineJson":"b","documentJson":"main-orphan"}"#;
        write_open_windows(
            app_data.path(),
            &OpenWindowsFile {
                focused_label: "main".to_string(),
                display_migrated: None,
                windows: vec![OpenWindowEntry::shell(
                    "main".to_string(),
                    None,
                    None,
                    true,
                )],
            },
        )
        .expect("open windows");
        write_recovery_for_label(app_data.path(), schedule, "main", draft).expect("draft");

        migrate_recovery_to_per_label_layout(app_data.path()).expect("migrate");
        let open = read_open_windows(app_data.path()).expect("open windows");
        assert_eq!(open.windows.len(), 1);
        let main = entry_for_label(&open, "main").expect("main row");
        assert_eq!(main.path.as_deref(), Some(schedule));
        assert!(!main.sample);
        assert_eq!(
            read_recovery_for_label(app_data.path(), schedule, "main")
                .expect("read main draft")
                .as_deref(),
            Some(draft),
        );
    }

    #[test]
    fn move_recovery_draft_to_label_does_not_remove_source_when_target_exists() {
        let app_data = tempfile::tempdir().expect("temp dir");
        let plan = "/tmp/plan.json";
        let kept = r#"{"path":"/tmp/plan.json","baselineJson":"b","documentJson":"schedule-3-kept"}"#;
        let incoming = r#"{"path":"/tmp/plan.json","baselineJson":"b","documentJson":"plan-edits"}"#;
        write_recovery_for_label(app_data.path(), plan, "schedule-3", kept).expect("target draft");
        let from = recovery_path_for_label(app_data.path(), plan, "schedule-2").expect("from path");
        if let Some(parent) = from.parent() {
            std::fs::create_dir_all(parent).expect("parent");
        }
        write_utf8_atomic(&from, incoming).expect("source draft");

        let result = move_recovery_draft_to_label(
            app_data.path(),
            plan,
            "schedule-3",
            incoming,
            &from,
        );
        assert!(result.is_err(), "occupied target must not accept overwrite");
        assert!(from.is_file(), "source draft must remain when target is taken");
        assert_eq!(
            read_recovery_for_label(app_data.path(), plan, "schedule-3")
                .expect("target unchanged")
                .as_deref(),
            Some(kept),
        );
    }

    #[test]
    fn collision_rename_keeps_existing_draft_when_target_label_occupied() {
        let app_data = tempfile::tempdir().expect("temp dir");
        let plan = "/tmp/plan.json";
        let other = "/tmp/other.json";
        let plan_draft =
            r#"{"path":"/tmp/plan.json","baselineJson":"b","documentJson":"plan-edits"}"#;
        let schedule_3_draft = r#"{"path":"/tmp/plan.json","baselineJson":"b","documentJson":"schedule-3-kept"}"#;
        write_open_windows(
            app_data.path(),
            &OpenWindowsFile {
                focused_label: "schedule-2".to_string(),
                display_migrated: None,
                windows: vec![OpenWindowEntry::shell(
                    "schedule-2".to_string(),
                    Some(other.to_string()),
                    None,
                    false,
                )],
            },
        )
        .expect("open windows");
        write_recovery_for_label(app_data.path(), plan, "schedule-3", schedule_3_draft)
            .expect("schedule-3 draft");
        write_recovery_for_label(app_data.path(), plan, "schedule-2", plan_draft)
            .expect("collision draft");

        migrate_recovery_to_per_label_layout(app_data.path()).expect("migrate");
        assert_eq!(
            read_recovery_for_label(app_data.path(), plan, "schedule-3")
                .expect("schedule-3 kept")
                .as_deref(),
            Some(schedule_3_draft),
        );
        assert!(
            read_recovery_for_label(app_data.path(), plan, "schedule-2")
                .expect("schedule-2 plan draft removed")
                .is_none()
        );
        assert_eq!(
            read_recovery_for_label(app_data.path(), plan, "schedule-4")
                .expect("renamed plan draft")
                .as_deref(),
            Some(plan_draft),
        );
        let open = read_open_windows(app_data.path()).expect("open windows");
        assert!(
            open
                .windows
                .iter()
                .any(|entry| entry.label == "schedule-3" && entry.path.as_deref() == Some(plan)),
        );
        assert!(
            open
                .windows
                .iter()
                .any(|entry| entry.label == "schedule-4" && entry.path.as_deref() == Some(plan)),
        );
    }

    // feature: FILE-05, SYNC-03
    #[test]
    fn next_label_skips_a_label_that_still_has_a_draft_file() {
        let app_data = tempfile::tempdir().expect("temp dir");
        let schedule = "/tmp/plan.json";
        let draft = r#"{"path":"/tmp/plan.json","baselineJson":"b","documentJson":"blocked"}"#;
        let open_file = OpenWindowsFile {
            focused_label: "main".to_string(),
            display_migrated: None,
            windows: vec![OpenWindowEntry::shell(
                "main".to_string(),
                None,
                None,
                true,
            )],
        };
        write_open_windows(app_data.path(), &open_file).expect("open windows");
        write_recovery_for_label(app_data.path(), schedule, "schedule-2", draft).expect("draft");
        let mut session = WindowSessionState::default();
        let app_data_path = app_data.path();
        let label = reserve_next_schedule_window_open_with_live(
            &mut session,
            |candidate| {
                schedule_window_label_blocked_for_new_open(app_data_path, &open_file, candidate)
                    .expect("blocked")
            },
            schedule.to_string(),
            "{}".to_string(),
            None,
        )
        .expect("label");
        assert_eq!(label, "schedule-3");
    }

    // feature: MCP-01
    #[test]
    fn build_mcp_open_windows_orders_live_and_sets_front() {
        let file = OpenWindowsFile {
            focused_label: "schedule-2".to_string(),
            display_migrated: None,
            windows: vec![
                OpenWindowEntry::shell(
                    "main".to_string(),
                    Some("/tmp/projects/plan.json".to_string()),
                    None,
                    false,
                ),
                OpenWindowEntry::shell(
                    "schedule-2".to_string(),
                    Some("/tmp/other/roadmap.json".to_string()),
                    None,
                    false,
                ),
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

    // feature: MCP-01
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

    // feature: MCP-01
    #[test]
    fn build_mcp_open_windows_omits_home_path_segments() {
        let file = OpenWindowsFile {
            focused_label: "main".to_string(),
            display_migrated: None,
            windows: vec![OpenWindowEntry::shell(
                "main".to_string(),
                Some("/Users/alice/docs/plan.json".to_string()),
                None,
                false,
            )],
        };
        let live = vec!["main".to_string()];
        let list = build_mcp_open_windows_list(&file, &live, "main");
        assert_eq!(list[0].file, "plan.json");
        assert_eq!(list[0].folder.as_deref(), Some("docs"));
        let serialized = serde_json::to_string(&list).unwrap();
        assert!(!serialized.contains("/Users"));
        assert!(!serialized.contains("alice"));
    }

    // feature: MCP-01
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

    // feature: MCP-01, WIN-01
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

    // feature: SYNC-03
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

    // feature: FILE-05, SYNC-03
    #[test]
    fn quit_writes_each_dirty_window_on_the_same_path() {
        let app_data = tempfile::tempdir().expect("temp dir");
        let schedule = "/tmp/plan.json";
        let main_draft = r#"{"path":"/tmp/plan.json","baselineJson":"b","documentJson":"main-edits"}"#;
        let back_draft =
            r#"{"path":"/tmp/plan.json","baselineJson":"b","documentJson":"back-edits"}"#;

        assert_eq!(
            recovery_close_persist(1, true, true),
            RecoveryPersist::Write,
        );
        write_recovery_for_label(app_data.path(), schedule, "main", main_draft).expect("main");
        write_recovery_for_label(app_data.path(), schedule, "schedule-2", back_draft).expect("back");
        assert_eq!(
            read_recovery_for_label(app_data.path(), schedule, "main")
                .expect("read main")
                .as_deref(),
            Some(main_draft),
        );
        assert_eq!(
            read_recovery_for_label(app_data.path(), schedule, "schedule-2")
                .expect("read back")
                .as_deref(),
            Some(back_draft),
        );

        write_recovery_for_label(app_data.path(), schedule, "main", "stale-main").expect("main");
        write_recovery_for_label(app_data.path(), schedule, "schedule-2", back_draft).expect("back");
        assert_eq!(
            recovery_close_persist(1, false, true),
            RecoveryPersist::Delete,
        );
        delete_recovery_for_label(app_data.path(), schedule, "main").expect("clean main");
        assert!(read_recovery_for_label(app_data.path(), schedule, "main")
            .expect("read main")
            .is_none());
        assert_eq!(
            read_recovery_for_label(app_data.path(), schedule, "schedule-2")
                .expect("read back")
                .as_deref(),
            Some(back_draft),
        );
    }

    // feature: FILE-05, SYNC-03
    #[test]
    fn non_quit_close_drops_that_label_and_leaves_the_sibling() {
        assert_eq!(
            recovery_close_persist(1, true, false),
            RecoveryPersist::Delete,
        );
        assert_eq!(
            recovery_close_persist(0, true, false),
            RecoveryPersist::Delete,
        );
        assert_eq!(
            recovery_close_persist(0, false, false),
            RecoveryPersist::Delete,
        );

        let app_data = tempfile::tempdir().expect("temp dir");
        let schedule = "/tmp/plan.json";
        let main_draft = r#"{"path":"/tmp/plan.json","baselineJson":"b","documentJson":"main-close"}"#;
        let sibling_draft =
            r#"{"path":"/tmp/plan.json","baselineJson":"b","documentJson":"sibling-stays"}"#;
        write_recovery_for_label(app_data.path(), schedule, "main", main_draft).expect("main");
        write_recovery_for_label(app_data.path(), schedule, "schedule-2", sibling_draft)
            .expect("schedule-2");

        delete_recovery_for_label(app_data.path(), schedule, "main").expect("close main");

        assert!(read_recovery_for_label(app_data.path(), schedule, "main")
            .expect("read main")
            .is_none());
        assert_eq!(
            read_recovery_for_label(app_data.path(), schedule, "schedule-2")
                .expect("read sibling")
                .as_deref(),
            Some(sibling_draft),
        );
    }

    // feature: SYNC-03
    #[test]
    fn read_window_startup_returns_the_label_draft() {
        let app_data = tempfile::tempdir().expect("temp dir");
        let schedule = "/tmp/plan.json";
        let draft_main = r#"{"path":"/tmp/plan.json","baselineJson":"b1","documentJson":"d1"}"#;
        let draft_back = r#"{"path":"/tmp/plan.json","baselineJson":"b2","documentJson":"d2"}"#;
        write_open_windows(
            app_data.path(),
            &OpenWindowsFile {
                focused_label: "schedule-2".to_string(),
                display_migrated: None,
                windows: vec![
                    OpenWindowEntry::shell("main".to_string(), Some(schedule.to_string()), None, false),
                    OpenWindowEntry::shell(
                        "schedule-2".to_string(),
                        Some(schedule.to_string()),
                        None,
                        false,
                    ),
                ],
            },
        )
        .expect("open windows");
        write_recovery_for_label(app_data.path(), schedule, "main", draft_main).expect("main");
        write_recovery_for_label(app_data.path(), schedule, "schedule-2", draft_back)
            .expect("schedule-2");

        let main_read = read_window_startup(app_data.path(), "main").expect("main startup");
        let back_read =
            read_window_startup(app_data.path(), "schedule-2").expect("schedule-2 startup");
        assert_eq!(main_read.draft_text.as_deref(), Some(draft_main));
        assert_eq!(back_read.draft_text.as_deref(), Some(draft_back));
    }

    // feature: SYNC-03
    #[test]
    fn migrate_path_file_attaches_to_the_focused_label_only() {
        let app_data = tempfile::tempdir().expect("temp dir");
        let schedule = "/tmp/plan.json";
        let draft = r#"{"path":"/tmp/plan.json","baselineJson":"b","documentJson":"d"}"#;
        write_open_windows(
            app_data.path(),
            &OpenWindowsFile {
                focused_label: "schedule-2".to_string(),
                display_migrated: None,
                windows: vec![
                    OpenWindowEntry::shell("main".to_string(), Some(schedule.to_string()), None, false),
                    OpenWindowEntry::shell(
                        "schedule-2".to_string(),
                        Some(schedule.to_string()),
                        None,
                        false,
                    ),
                ],
            },
        )
        .expect("open windows");
        fs::create_dir_all(recovery_dir(app_data.path())).unwrap();
        let flat = legacy_flat_recovery_path_for(app_data.path(), schedule);
        fs::write(&flat, draft).unwrap();

        migrate_recovery_to_per_label_layout(app_data.path()).expect("migrate");
        assert!(!flat.exists());
        assert_eq!(
            read_recovery_for_label(app_data.path(), schedule, "schedule-2")
                .expect("read back")
                .as_deref(),
            Some(draft)
        );
        assert!(read_recovery_for_label(app_data.path(), schedule, "main")
            .expect("read main")
            .is_none());

        migrate_recovery_to_per_label_layout(app_data.path()).expect("migrate again");
        assert_eq!(
            read_recovery_for_label(app_data.path(), schedule, "schedule-2")
                .expect("read back")
                .as_deref(),
            Some(draft)
        );
        assert!(read_recovery_for_label(app_data.path(), schedule, "main")
            .expect("read main")
            .is_none());
    }

    // feature: SYNC-03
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
        let copied = fs::read_to_string(
            recovery_path_for_label(&dir, "/tmp/plan.json", "main").expect("recovery path"),
        )
        .unwrap();
        assert_eq!(copied, recovery);
        let _ = fs::remove_dir_all(&dir);
    }

    // feature: SYNC-03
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

    #[test]
    fn adopt_member_catalog_if_plain_unset_only_plain_unselected_window() {
        let app_data = std::env::temp_dir().join(format!(
            "schedule-viewer-adopt-member-{}",
            std::process::id()
        ));
        let _ = fs::remove_dir_all(&app_data);
        let mut file = OpenWindowsFile {
            focused_label: "main".to_string(),
            display_migrated: None,
            windows: vec![
                OpenWindowEntry::shell(
                    "main".to_string(),
                    Some("/tmp/a.json".to_string()),
                    None,
                    false,
                ),
                OpenWindowEntry::shell(
                    "schedule-2".to_string(),
                    Some("/tmp/b.json".to_string()),
                    None,
                    false,
                ),
                OpenWindowEntry::shell(
                    "workspace".to_string(),
                    Some("/tmp/c.json".to_string()),
                    Some("/tmp/workspace.json".to_string()),
                    false,
                ),
                OpenWindowEntry::shell(
                    "other".to_string(),
                    Some("/tmp/d.json".to_string()),
                    None,
                    false,
                ),
            ],
        };
        file.windows[0].member_catalog_id = Some(Some("sample-team".to_string()));
        file.windows[3].member_catalog_id = Some(Some("other-team".to_string()));
        write_open_windows(&app_data, &file).expect("write");

        adopt_member_catalog_if_plain_unset(&app_data, "schedule-2", "sample-team").expect("adopt");
        adopt_member_catalog_if_plain_unset(&app_data, "main", "sample-team").expect("main noop");
        adopt_member_catalog_if_plain_unset(&app_data, "workspace", "sample-team")
            .expect("workspace noop");
        adopt_member_catalog_if_plain_unset(&app_data, "other", "sample-team").expect("other noop");

        let read = read_open_windows(&app_data).expect("read");
        assert_eq!(
            effective_catalog_id(&entry_for_label(&read, "schedule-2").unwrap().member_catalog_id)
                .as_deref(),
            Some("sample-team")
        );
        assert_eq!(
            effective_catalog_id(&entry_for_label(&read, "main").unwrap().member_catalog_id)
                .as_deref(),
            Some("sample-team")
        );
        assert!(effective_catalog_id(
            &entry_for_label(&read, "workspace").unwrap().member_catalog_id
        )
        .is_none());
        assert_eq!(
            effective_catalog_id(&entry_for_label(&read, "other").unwrap().member_catalog_id)
                .as_deref(),
            Some("other-team")
        );
        let _ = fs::remove_dir_all(&app_data);
    }

    #[test]
    fn adopt_member_catalog_skips_when_user_cleared_selection() {
        let app_data = std::env::temp_dir().join(format!(
            "schedule-viewer-adopt-user-cleared-{}",
            std::process::id()
        ));
        let _ = fs::remove_dir_all(&app_data);
        let mut file = OpenWindowsFile {
            focused_label: "main".to_string(),
            display_migrated: None,
            windows: vec![OpenWindowEntry::shell(
                "main".to_string(),
                Some("/tmp/a.json".to_string()),
                None,
                false,
            )],
        };
        file.windows[0].member_catalog_user_set = true;
        file.windows[0].member_catalog_id = Some(None);
        write_open_windows(&app_data, &file).expect("write");

        adopt_member_catalog_if_plain_unset(&app_data, "main", "sample-team").expect("adopt");

        let read = read_open_windows(&app_data).expect("read");
        let entry = entry_for_label(&read, "main").expect("main");
        assert!(effective_catalog_id(&entry.member_catalog_id).is_none());
        assert!(entry.member_catalog_user_set);
        let _ = fs::remove_dir_all(&app_data);
    }

    #[test]
    fn adopt_member_catalog_sets_both_plain_windows_when_unset() {
        let app_data = std::env::temp_dir().join(format!(
            "schedule-viewer-adopt-both-plain-{}",
            std::process::id()
        ));
        let _ = fs::remove_dir_all(&app_data);
        let file = OpenWindowsFile {
            focused_label: "main".to_string(),
            display_migrated: None,
            windows: vec![
                OpenWindowEntry::shell(
                    "main".to_string(),
                    Some("/tmp/a.json".to_string()),
                    None,
                    false,
                ),
                OpenWindowEntry::shell(
                    "schedule-2".to_string(),
                    Some("/tmp/b.json".to_string()),
                    None,
                    false,
                ),
            ],
        };
        write_open_windows(&app_data, &file).expect("write");

        adopt_member_catalog_if_plain_unset(&app_data, "main", "sample-team").expect("main");
        adopt_member_catalog_if_plain_unset(&app_data, "schedule-2", "sample-team")
            .expect("schedule-2");

        let read = read_open_windows(&app_data).expect("read");
        for label in ["main", "schedule-2"] {
            let entry = entry_for_label(&read, label).expect(label);
            assert_eq!(
                effective_catalog_id(&entry.member_catalog_id).as_deref(),
                Some("sample-team")
            );
            assert!(entry.member_catalog_user_set);
        }
        let _ = fs::remove_dir_all(&app_data);
    }

    #[test]
    fn open_window_entry_deserializes_without_member_catalog_user_set() {
        let entry: OpenWindowEntry = serde_json::from_str(
            r#"{"label":"main","path":"/tmp/a.json","memberCatalogId":null}"#,
        )
        .expect("deserialize");
        assert!(!entry.member_catalog_user_set);
    }

    #[test]
    fn update_member_catalog_for_label_sets_user_set_flag() {
        let app_data = std::env::temp_dir().join(format!(
            "schedule-viewer-member-user-set-{}",
            std::process::id()
        ));
        let _ = fs::remove_dir_all(&app_data);
        let file = OpenWindowsFile {
            focused_label: "main".to_string(),
            display_migrated: None,
            windows: vec![OpenWindowEntry::shell(
                "main".to_string(),
                Some("/tmp/a.json".to_string()),
                None,
                false,
            )],
        };
        write_open_windows(&app_data, &file).expect("write");

        update_member_catalog_for_label(&app_data, "main", None).expect("clear");
        let cleared = read_open_windows(&app_data).expect("read");
        let entry = entry_for_label(&cleared, "main").expect("main");
        assert!(entry.member_catalog_user_set);
        assert!(effective_catalog_id(&entry.member_catalog_id).is_none());

        update_member_catalog_for_label(&app_data, "main", Some("team".to_string())).expect("set");
        let set = read_open_windows(&app_data).expect("read");
        let entry = entry_for_label(&set, "main").expect("main");
        assert!(entry.member_catalog_user_set);
        assert_eq!(
            effective_catalog_id(&entry.member_catalog_id).as_deref(),
            Some("team")
        );
        let _ = fs::remove_dir_all(&app_data);
    }

    #[test]
    fn member_catalog_selection_is_per_window_label() {
        let app_data =
            std::env::temp_dir().join(format!("schedule-viewer-catalog-{}", std::process::id()));
        let _ = fs::remove_dir_all(&app_data);
        let mut file = OpenWindowsFile {
            focused_label: "main".to_string(),
            display_migrated: None,
            windows: vec![
                OpenWindowEntry::shell("main".to_string(), Some("/tmp/a.json".to_string()), None, false),
                OpenWindowEntry::shell(
                    "schedule-2".to_string(),
                    Some("/tmp/b.json".to_string()),
                    None,
                    false,
                ),
            ],
        };
        file.windows[0].member_catalog_id = Some(Some("team".to_string()));
        file.windows[1].member_catalog_id = Some(Some("other".to_string()));
        write_open_windows(&app_data, &file).expect("write");
        update_member_catalog_for_label(&app_data, "main", Some("solo".to_string())).expect("set");
        let read = read_open_windows(&app_data).expect("read");
        let main = entry_for_label(&read, "main").expect("main");
        let second = entry_for_label(&read, "schedule-2").expect("schedule-2");
        assert!(main.member_catalog_user_set);
        assert_eq!(
            effective_catalog_id(&main.member_catalog_id).as_deref(),
            Some("solo")
        );
        assert_eq!(
            effective_catalog_id(&second.member_catalog_id).as_deref(),
            Some("other")
        );
        let _ = fs::remove_dir_all(&app_data);
    }

    #[test]
    fn filters_on_same_path_are_per_window_label() {
        let app_data =
            std::env::temp_dir().join(format!("schedule-viewer-filter-{}", std::process::id()));
        let _ = fs::remove_dir_all(&app_data);
        let schedule = "/tmp/plan.json";
        let mut file = OpenWindowsFile {
            focused_label: "main".to_string(),
            display_migrated: None,
            windows: vec![
                OpenWindowEntry::shell("main".to_string(), Some(schedule.to_string()), None, false),
                OpenWindowEntry::shell(
                    "schedule-2".to_string(),
                    Some(schedule.to_string()),
                    None,
                    false,
                ),
            ],
        };
        file.windows[0].view = Some(Some(WindowViewState {
            filters: serde_json::json!({"assignee": "alice"}),
            search_field: "name".to_string(),
            hidden_milestone_group_ids: vec![],
            hidden_milestone_ids: vec![],
            collapsed_category_ids: vec![],
            collapsed_group_ids: vec![],
            collapsed_bubble_ids: vec![],
            bubbles_hidden: false,
        }));
        write_open_windows(&app_data, &file).expect("write initial");
        let custom = r#"{"version":2,"path":"/tmp/plan.json","filters":{"assignee":"bob"},"searchField":"name","hiddenMilestoneGroupIds":[],"hiddenMilestoneIds":[],"collapsedCategoryIds":[],"collapsedGroupIds":[]}"#;
        write_filter_for_window_label(&app_data, "main", schedule, custom).expect("write main");
        let second = read_filter_for_window_label(&app_data, "schedule-2", schedule)
            .expect("read schedule-2")
            .unwrap_or_default();
        assert!(!second.contains("bob"));
        let main_text = read_filter_for_window_label(&app_data, "main", schedule)
            .expect("read main")
            .expect("main filter");
        assert!(main_text.contains("bob"));
        let _ = fs::remove_dir_all(&app_data);
    }

    #[test]
    fn new_window_copy_includes_view_from_front_window() {
        let schedule = "/tmp/plan.json";
        let view = WindowViewState {
            filters: serde_json::json!({"assignee": "alice"}),
            search_field: "note".to_string(),
            hidden_milestone_group_ids: vec!["g1".to_string()],
            hidden_milestone_ids: vec![],
            collapsed_category_ids: vec!["c1".to_string()],
            collapsed_group_ids: vec![],
            collapsed_bubble_ids: vec![],
            bubbles_hidden: false,
        };
        let mut front = OpenWindowEntry {
            label: "main".to_string(),
            path: Some(schedule.to_string()),
            workspace_path: None,
            sample: false,
            member_catalog_id: Some(Some("team".to_string())),
            member_catalog_user_set: false,
            status_catalog_id: None,
            color_catalog_id: None,
            field_extension_catalog_ids: None,
            calendar_catalog_id: None,
            view: Some(Some(view.clone())),
            px_per_day: None,
            scroll_x: None,
            scroll_y: None,
            selected_task_ids: None,
            lineage_task_id: None,
            display_scale: None,
            row_density: None,
            bubble_border_width: None,
            show_lightning: None,
            sidebar_columns: None,
            sidebar_width: None,
            excel_columns: None,
            excel_field_columns: None,
            opened_from_label: None,
        };
        let mut target = OpenWindowEntry::shell(
            "schedule-2".to_string(),
            Some(schedule.to_string()),
            None,
            false,
        );
        front.member_catalog_user_set = true;
        copy_catalog_and_view_for_new_window(&front, &mut target, false, true);
        assert_eq!(target.view, Some(Some(view)));
        assert_eq!(
            effective_catalog_id(&target.member_catalog_id).as_deref(),
            Some("team"),
        );
        assert!(target.member_catalog_user_set);
    }

    #[test]
    fn same_window_open_other_schedule_clears_view_but_keeps_catalog() {
        let app_data = std::env::temp_dir().join(format!(
            "schedule-viewer-open-scope-{}",
            std::process::id()
        ));
        let _ = fs::remove_dir_all(&app_data);
        fs::create_dir_all(&app_data).unwrap();
        let file = OpenWindowsFile {
            focused_label: "main".to_string(),
            display_migrated: None,
            windows: vec![OpenWindowEntry {
                label: "main".to_string(),
                path: Some("/tmp/a.json".to_string()),
                workspace_path: None,
                sample: false,
                member_catalog_id: Some(Some("team".to_string())),
                member_catalog_user_set: false,
                status_catalog_id: None,
                color_catalog_id: None,
                field_extension_catalog_ids: None,
                calendar_catalog_id: None,
                view: Some(Some(WindowViewState {
                    filters: serde_json::json!({"assignee": "alice"}),
                    search_field: "note".to_string(),
                    hidden_milestone_group_ids: vec![],
                    hidden_milestone_ids: vec![],
                    collapsed_category_ids: vec!["c1".to_string()],
                    collapsed_group_ids: vec![],
                    collapsed_bubble_ids: vec![],
            bubbles_hidden: false,
                })),
                px_per_day: None,
                scroll_x: None,
                scroll_y: None,
                selected_task_ids: None,
                lineage_task_id: None,
                display_scale: None,
                row_density: None,
                bubble_border_width: None,
                show_lightning: None,
                sidebar_columns: None,
                sidebar_width: None,
                excel_columns: None,
                excel_field_columns: None,
                opened_from_label: None,
            }],
        };
        write_open_windows(&app_data, &file).expect("seed");
        upsert_window_path(&app_data, "main", Some("/tmp/b.json"), None, false)
            .expect("open other schedule");
        let read = read_open_windows(&app_data).expect("read");
        let entry = entry_for_label(&read, "main").expect("main");
        assert_eq!(entry.path.as_deref(), Some("/tmp/b.json"));
        assert_eq!(
            effective_catalog_id(&entry.member_catalog_id).as_deref(),
            Some("team")
        );
        let restored = read_filter_for_window_label(&app_data, "main", "/tmp/b.json")
            .expect("read view")
            .unwrap_or_default();
        assert!(!restored.contains("alice"));
        assert!(!restored.contains("note"));
        let _ = fs::remove_dir_all(&app_data);
    }

    #[test]
    fn new_window_create_then_accept_keeps_view_on_same_path() {
        let app_data = std::env::temp_dir().join(format!(
            "schedule-viewer-new-win-same-{}",
            std::process::id()
        ));
        let _ = fs::remove_dir_all(&app_data);
        fs::create_dir_all(&app_data).unwrap();
        let schedule = "/tmp/plan.json";
        let view = WindowViewState {
            filters: serde_json::json!({"assignee": "alice"}),
            search_field: "note".to_string(),
            hidden_milestone_group_ids: vec![],
            hidden_milestone_ids: vec![],
            collapsed_category_ids: vec!["c1".to_string()],
            collapsed_group_ids: vec![],
            collapsed_bubble_ids: vec![],
            bubbles_hidden: false,
        };
        let mut main = OpenWindowEntry::shell(
            "main".to_string(),
            Some(schedule.to_string()),
            None,
            false,
        );
        main.view = Some(Some(view.clone()));
        main.px_per_day = Some(22.0);
        main.scroll_x = Some(40.0);
        main.scroll_y = Some(80.0);
        main.selected_task_ids = Some(Some(vec!["t1".to_string()]));
        main.lineage_task_id = Some(Some("t1".to_string()));
        write_open_windows(
            &app_data,
            &OpenWindowsFile {
                focused_label: "main".to_string(),
                display_migrated: None,
                windows: vec![main],
            },
        )
        .expect("seed");
        upsert_window_path(&app_data, "schedule-2", None, None, true)
            .expect("create sample shell");
        set_focused_label(&app_data, "schedule-2", "explicit_open_window")
            .expect("focus new window before accept");
        upsert_window_path(&app_data, "schedule-2", Some(schedule), None, false)
            .expect("accept same path");
        let read = read_open_windows(&app_data).expect("read");
        let entry = entry_for_label(&read, "schedule-2").expect("schedule-2");
        assert_eq!(entry.view, Some(Some(view)));
        assert_eq!(entry.px_per_day, Some(22.0));
        assert_eq!(entry.scroll_x, Some(40.0));
        assert_eq!(entry.scroll_y, Some(80.0));
        assert_eq!(
            entry.selected_task_ids,
            Some(Some(vec!["t1".to_string()]))
        );
        assert_eq!(entry.lineage_task_id, Some(Some("t1".to_string())));
        let _ = fs::remove_dir_all(&app_data);
    }

    #[test]
    fn new_window_sample_shell_accept_workspace_clears_catalog_ids() {
        let app_data = std::env::temp_dir().join(format!(
            "schedule-viewer-new-win-ws-{}",
            std::process::id()
        ));
        let _ = fs::remove_dir_all(&app_data);
        fs::create_dir_all(&app_data).unwrap();
        let schedule = "/tmp/plan.json";
        let workspace = "/tmp/project.json";
        let mut main = OpenWindowEntry::shell(
            "main".to_string(),
            Some(schedule.to_string()),
            None,
            false,
        );
        main.member_catalog_id = Some(Some("team".to_string()));
        main.status_catalog_id = Some(Some("builtin".to_string()));
        main.color_catalog_id = Some(Some("palette".to_string()));
        main.field_extension_catalog_ids = Some(Some(vec!["fields".to_string()]));
        write_open_windows(
            &app_data,
            &OpenWindowsFile {
                focused_label: "main".to_string(),
                display_migrated: None,
                windows: vec![main],
            },
        )
        .expect("seed");
        upsert_window_path(&app_data, "schedule-2", None, None, true).expect("sample shell");
        upsert_window_path(&app_data, "schedule-2", Some(schedule), Some(workspace), false)
            .expect("accept workspace open");
        let read = read_open_windows(&app_data).expect("read");
        let entry = entry_for_label(&read, "schedule-2").expect("schedule-2");
        assert_eq!(entry.workspace_path.as_deref(), Some(workspace));
        assert!(effective_catalog_id(&entry.member_catalog_id).is_none());
        assert!(effective_catalog_id(&entry.status_catalog_id).is_none());
        assert!(effective_catalog_id(&entry.color_catalog_id).is_none());
        assert!(effective_field_extension_catalog_ids(&entry.field_extension_catalog_ids).is_empty());
        assert_ne!(
            effective_catalog_id(
                &entry_for_label(&read, "main")
                    .expect("main")
                    .member_catalog_id
            ),
            effective_catalog_id(&entry.member_catalog_id),
            "workspace open must not inherit front member catalog"
        );
        let _ = fs::remove_dir_all(&app_data);
    }

    #[test]
    fn new_window_different_path_does_not_copy_view() {
        let app_data = std::env::temp_dir().join(format!(
            "schedule-viewer-new-win-diff-{}",
            std::process::id()
        ));
        let _ = fs::remove_dir_all(&app_data);
        fs::create_dir_all(&app_data).unwrap();
        let mut main = OpenWindowEntry::shell(
            "main".to_string(),
            Some("/tmp/a.json".to_string()),
            None,
            false,
        );
        main.view = Some(Some(WindowViewState {
            filters: serde_json::json!({"assignee": "alice"}),
            search_field: "note".to_string(),
            hidden_milestone_group_ids: vec![],
            hidden_milestone_ids: vec![],
            collapsed_category_ids: vec![],
            collapsed_group_ids: vec![],
            collapsed_bubble_ids: vec![],
            bubbles_hidden: false,
        }));
        main.px_per_day = Some(30.0);
        write_open_windows(
            &app_data,
            &OpenWindowsFile {
                focused_label: "main".to_string(),
                display_migrated: None,
                windows: vec![main],
            },
        )
        .expect("seed");
        upsert_window_path(&app_data, "schedule-2", Some("/tmp/b.json"), None, false)
            .expect("new window other path");
        let read = read_open_windows(&app_data).expect("read");
        let entry = entry_for_label(&read, "schedule-2").expect("schedule-2");
        assert!(matches!(entry.view.as_ref(), None | Some(None)));
        assert_eq!(entry.px_per_day, Some(30.0));
        assert_eq!(entry.scroll_x, None);
        let _ = fs::remove_dir_all(&app_data);
    }

    #[test]
    fn save_as_path_other_window_keeps_other_label_view() {
        let app_data = std::env::temp_dir().join(format!(
            "schedule-viewer-save-as-dup-{}",
            std::process::id()
        ));
        let _ = fs::remove_dir_all(&app_data);
        fs::create_dir_all(&app_data).unwrap();
        let target = "/tmp/shared.json";
        let mut main = OpenWindowEntry::shell(
            "main".to_string(),
            Some(target.to_string()),
            None,
            false,
        );
        main.view = Some(Some(WindowViewState {
            filters: serde_json::json!({"assignee": "kept"}),
            search_field: "name".to_string(),
            hidden_milestone_group_ids: vec![],
            hidden_milestone_ids: vec![],
            collapsed_category_ids: vec![],
            collapsed_group_ids: vec![],
            collapsed_bubble_ids: vec![],
            bubbles_hidden: false,
        }));
        let mut second = OpenWindowEntry::shell(
            "schedule-2".to_string(),
            Some("/tmp/other.json".to_string()),
            None,
            false,
        );
        second.view = Some(Some(WindowViewState {
            filters: serde_json::json!({"assignee": "cleared"}),
            search_field: "name".to_string(),
            hidden_milestone_group_ids: vec![],
            hidden_milestone_ids: vec![],
            collapsed_category_ids: vec![],
            collapsed_group_ids: vec![],
            collapsed_bubble_ids: vec![],
            bubbles_hidden: false,
        }));
        write_open_windows(
            &app_data,
            &OpenWindowsFile {
                focused_label: "schedule-2".to_string(),
                display_migrated: None,
                windows: vec![main, second],
            },
        )
        .expect("seed");
        upsert_window_path(&app_data, "schedule-2", Some(target), None, false)
            .expect("save as onto shared path");
        let read = read_open_windows(&app_data).expect("read");
        let main_entry = entry_for_label(&read, "main").expect("main");
        let second_entry = entry_for_label(&read, "schedule-2").expect("schedule-2");
        let main_view = main_entry.view.as_ref().and_then(|v| v.as_ref()).unwrap();
        assert!(main_view.filters.to_string().contains("kept"));
        assert!(matches!(second_entry.view.as_ref(), None | Some(None)));
        let _ = fs::remove_dir_all(&app_data);
    }

    #[test]
    fn delete_member_catalog_clears_only_matching_labels() {
        let mut file = OpenWindowsFile {
            focused_label: "main".to_string(),
            display_migrated: None,
            windows: vec![
                OpenWindowEntry::shell("main".to_string(), Some("/tmp/a.json".to_string()), None, false),
                OpenWindowEntry::shell(
                    "schedule-2".to_string(),
                    Some("/tmp/b.json".to_string()),
                    None,
                    false,
                ),
            ],
        };
        file.windows[0].member_catalog_id = Some(Some("team".to_string()));
        file.windows[1].member_catalog_id = Some(Some("other".to_string()));
        clear_deleted_member_catalog_from_entries(&mut file, "team");
        assert_eq!(
            effective_catalog_id(&file.windows[0].member_catalog_id),
            None
        );
        assert_eq!(
            effective_catalog_id(&file.windows[1].member_catalog_id).as_deref(),
            Some("other")
        );
    }

    #[test]
    fn window_ui_state_round_trips_on_one_label() {
        let app_data = std::env::temp_dir().join(format!(
            "schedule-viewer-ui-roundtrip-{}",
            std::process::id()
        ));
        let _ = fs::remove_dir_all(&app_data);
        fs::create_dir_all(&app_data).unwrap();
        write_open_windows(
            &app_data,
            &OpenWindowsFile {
                focused_label: "main".to_string(),
                display_migrated: None,
                windows: vec![OpenWindowEntry::shell(
                    "main".to_string(),
                    Some("/tmp/plan.json".to_string()),
                    None,
                    false,
                )],
            },
        )
        .expect("seed");
        write_window_ui_for_label(
            &app_data,
            "main",
            &WindowUiStateWrite {
                px_per_day: Some(18.0),
                scroll_x: Some(12.0),
                scroll_y: Some(34.0),
                selected_task_ids: vec!["t1".to_string()],
                lineage_task_id: Some("t1".to_string()),
            },
        )
        .expect("write");
        let read = read_window_ui_for_label(&app_data, "main").expect("read");
        assert_eq!(read.px_per_day, Some(18.0));
        assert_eq!(read.scroll_x, Some(12.0));
        assert_eq!(read.scroll_y, Some(34.0));
        assert_eq!(read.selected_task_ids, vec!["t1".to_string()]);
        assert_eq!(read.lineage_task_id.as_deref(), Some("t1"));
        let other = read_window_ui_for_label(&app_data, "schedule-2").expect("other");
        assert!(other.selected_task_ids.is_empty());
        let _ = fs::remove_dir_all(&app_data);
    }

    // feature: SET-01, WIN-01
    #[test]
    fn display_scale_is_per_label() {
        let app_data = std::env::temp_dir().join(format!(
            "schedule-viewer-display-scale-{}",
            std::process::id()
        ));
        let _ = fs::remove_dir_all(&app_data);
        fs::create_dir_all(&app_data).unwrap();
        write_open_windows(
            &app_data,
            &OpenWindowsFile {
                focused_label: "main".to_string(),
                display_migrated: Some(true),
                windows: vec![
                    OpenWindowEntry::shell(
                        "main".to_string(),
                        Some("/tmp/a.json".to_string()),
                        None,
                        false,
                    ),
                    OpenWindowEntry::shell(
                        "schedule-2".to_string(),
                        Some("/tmp/b.json".to_string()),
                        None,
                        false,
                    ),
                ],
            },
        )
        .expect("seed");
        let mut state_main = WindowDisplayStateRead::default();
        state_main.display_scale = "2".to_string();
        let mut state_second = WindowDisplayStateRead::default();
        state_second.display_scale = "1".to_string();
        write_window_display_for_label(&app_data, "main", &state_main).expect("write main");
        write_window_display_for_label(&app_data, "schedule-2", &state_second)
            .expect("write second");
        let read_main = read_window_display_for_label(&app_data, "main").expect("read main");
        let read_second =
            read_window_display_for_label(&app_data, "schedule-2").expect("read second");
        assert_eq!(read_main.display_scale, "2");
        assert_eq!(read_second.display_scale, "1");
        let _ = fs::remove_dir_all(&app_data);
    }

    #[test]
    fn excel_note_column_is_per_label() {
        let app_data = std::env::temp_dir().join(format!(
            "schedule-viewer-excel-note-{}",
            std::process::id()
        ));
        let _ = fs::remove_dir_all(&app_data);
        fs::create_dir_all(&app_data).unwrap();
        write_open_windows(
            &app_data,
            &OpenWindowsFile {
                focused_label: "main".to_string(),
                display_migrated: Some(true),
                windows: vec![
                    OpenWindowEntry::shell(
                        "main".to_string(),
                        Some("/tmp/a.json".to_string()),
                        None,
                        false,
                    ),
                    OpenWindowEntry::shell(
                        "schedule-2".to_string(),
                        Some("/tmp/b.json".to_string()),
                        None,
                        false,
                    ),
                ],
            },
        )
        .expect("seed");
        let mut state_main = WindowDisplayStateWrite::default();
        state_main.excel_columns.note = false;
        let mut state_second = WindowDisplayStateWrite::default();
        state_second.excel_columns.note = true;
        write_window_display_for_label(&app_data, "main", &state_main).expect("write main");
        write_window_display_for_label(&app_data, "schedule-2", &state_second)
            .expect("write second");
        let read_main = read_window_display_for_label(&app_data, "main").expect("read main");
        let read_second =
            read_window_display_for_label(&app_data, "schedule-2").expect("read second");
        assert!(!read_main.excel_columns.note);
        assert!(read_second.excel_columns.note);
        let _ = fs::remove_dir_all(&app_data);
    }

    // feature: SET-01, WIN-01
    #[test]
    fn migrate_display_once() {
        let app_data = std::env::temp_dir().join(format!(
            "schedule-viewer-display-migrate-{}",
            std::process::id()
        ));
        let _ = fs::remove_dir_all(&app_data);
        fs::create_dir_all(&app_data).unwrap();
        write_open_windows(
            &app_data,
            &OpenWindowsFile {
                focused_label: "main".to_string(),
                display_migrated: None,
                windows: vec![OpenWindowEntry::shell(
                    "main".to_string(),
                    Some("/tmp/a.json".to_string()),
                    None,
                    false,
                )],
            },
        )
        .expect("seed");
        let snapshot = WindowDisplayMigrationSnapshot {
            display_scale: "2".to_string(),
            row_density: "comfortable".to_string(),
            bubble_border_width: "standard".to_string(),
            show_lightning: true,
            sidebar_columns: SidebarColumnsState::default(),
            sidebar_width: 260,
            excel_columns: ExcelColumnsState::default(),
            excel_field_columns: HashMap::new(),
        };
        migrate_window_display(&app_data, &snapshot).expect("migrate");
        let read = read_window_display_for_label(&app_data, "main").expect("read");
        assert_eq!(read.display_scale, "2");
        let mut edited = read.clone();
        edited.display_scale = "1".to_string();
        write_window_display_for_label(&app_data, "main", &edited).expect("edit");
        migrate_window_display(&app_data, &snapshot).expect("second migrate");
        let read_again = read_window_display_for_label(&app_data, "main").expect("read again");
        assert_eq!(read_again.display_scale, "1");
        let file = read_open_windows(&app_data).expect("file");
        assert_eq!(file.display_migrated, Some(true));
        let mut before_close = read_again.clone();
        before_close.display_scale = "1.25".to_string();
        write_window_display_for_label(&app_data, "main", &before_close).expect("before close");
        remove_window_label(&app_data, "main").expect("close last");
        let fresh = read_window_display_for_label(&app_data, "main").expect("fresh");
        assert_eq!(fresh.display_scale, "1");
        migrate_window_display(&app_data, &snapshot).expect("migrate after shell");
        let after_shell_migrate =
            read_window_display_for_label(&app_data, "main").expect("after shell migrate");
        assert_eq!(after_shell_migrate.display_scale, "1");
        let _ = fs::remove_dir_all(&app_data);
    }

    // feature: SET-01, WIN-01
    #[test]
    fn new_window_copies_display_onto_a_different_path() {
        let app_data = std::env::temp_dir().join(format!(
            "schedule-viewer-display-copy-{}",
            std::process::id()
        ));
        let _ = fs::remove_dir_all(&app_data);
        fs::create_dir_all(&app_data).unwrap();
        let mut main = OpenWindowEntry::shell(
            "main".to_string(),
            Some("/tmp/a.json".to_string()),
            None,
            false,
        );
        main.display_scale = Some("2".to_string());
        main.sidebar_width = Some(240);
        main.excel_columns = Some(ExcelColumnsState {
            note: false,
            ..ExcelColumnsState::default()
        });
        main.view = Some(Some(WindowViewState {
            filters: serde_json::json!({"assignee": "alice"}),
            search_field: "name".to_string(),
            hidden_milestone_group_ids: vec![],
            hidden_milestone_ids: vec![],
            collapsed_category_ids: vec![],
            collapsed_group_ids: vec![],
            collapsed_bubble_ids: vec![],
            bubbles_hidden: false,
        }));
        write_open_windows(
            &app_data,
            &OpenWindowsFile {
                focused_label: "main".to_string(),
                display_migrated: Some(true),
                windows: vec![main],
            },
        )
        .expect("seed");
        upsert_window_path(&app_data, "schedule-2", Some("/tmp/b.json"), None, false)
            .expect("new window");
        let read =
            read_window_display_for_label(&app_data, "schedule-2").expect("display");
        assert_eq!(read.display_scale, "2");
        assert_eq!(read.sidebar_width, 240);
        assert!(!read.excel_columns.note);
        let file = read_open_windows(&app_data).expect("file");
        let entry = entry_for_label(&file, "schedule-2").expect("entry");
        assert!(matches!(entry.view.as_ref(), None | Some(None)));
        let _ = fs::remove_dir_all(&app_data);
    }

    // feature: SET-01, NAV-06, FILE-03
    #[test]
    fn path_change_keeps_display_fields() {
        let app_data = std::env::temp_dir().join(format!(
            "schedule-viewer-display-path-{}",
            std::process::id()
        ));
        let _ = fs::remove_dir_all(&app_data);
        fs::create_dir_all(&app_data).unwrap();
        let mut main = OpenWindowEntry::shell(
            "main".to_string(),
            Some("/tmp/a.json".to_string()),
            None,
            false,
        );
        main.display_scale = Some("1.5".to_string());
        main.sidebar_width = Some(300);
        main.scroll_x = Some(12.0);
        let mut field_map = HashMap::new();
        field_map.insert("plugin_a_field".to_string(), true);
        main.excel_field_columns = Some(field_map);
        write_open_windows(
            &app_data,
            &OpenWindowsFile {
                focused_label: "main".to_string(),
                display_migrated: Some(true),
                windows: vec![main],
            },
        )
        .expect("seed");
        upsert_window_path(&app_data, "main", Some("/tmp/b.json"), None, false)
            .expect("path change");
        let read = read_window_display_for_label(&app_data, "main").expect("display");
        assert_eq!(read.display_scale, "1.5");
        assert_eq!(read.sidebar_width, 300);
        assert_eq!(
            read.excel_field_columns.get("plugin_a_field"),
            Some(&true)
        );
        let ui = read_window_ui_for_label(&app_data, "main").expect("ui");
        assert_eq!(ui.scroll_x, None);
        let _ = fs::remove_dir_all(&app_data);
    }

    #[test]
    fn explicit_null_member_catalog_does_not_reload_from_settings_fallback() {
        let app_data = std::env::temp_dir().join(format!(
            "schedule-viewer-catalog-null-{}",
            std::process::id()
        ));
        let _ = fs::remove_dir_all(&app_data);
        fs::create_dir_all(&app_data).unwrap();
        fs::write(
            app_data.join(SETTINGS_FILE),
            r#"{"selectedMembersCatalogId":"team"}"#,
        )
        .unwrap();
        let raw = r#"{"focusedLabel":"main","windows":[{"label":"main","path":"/tmp/plan.json","memberCatalogId":null}]}"#;
        fs::write(open_windows_path(&app_data), raw).unwrap();
        let read = read_open_windows(&app_data).expect("read");
        let entry = entry_for_label(&read, "main").expect("entry");
        assert!(effective_catalog_id(&entry.member_catalog_id).is_none());
        let read_again = read_open_windows(&app_data).expect("read again");
        let entry = entry_for_label(&read_again, "main").expect("entry");
        assert!(effective_catalog_id(&entry.member_catalog_id).is_none());
        let _ = fs::remove_dir_all(&app_data);
    }

    // feature: SET-03
    #[test]
    fn import_two_calendars_keeps_both() {
        let app_data =
            std::env::temp_dir().join(format!("schedule-viewer-cal-lib-{}", std::process::id()));
        let _ = fs::remove_dir_all(&app_data);
        fs::create_dir_all(&app_data).unwrap();
        let first = r#"{"schemaVersion":1,"weekends":["sat","sun"],"nonWorkingDays":[],"workingDays":[]}"#;
        let second = r#"{"schemaVersion":1,"weekends":["sat","sun"],"nonWorkingDays":[{"date":"2026-01-01","name":"元日"}],"workingDays":[]}"#;
        write_calendar_catalog_file(&app_data, "jp-2026", first, false).expect("first");
        write_calendar_catalog_file(&app_data, "jp-2027", second, false).expect("second");
        let dir = calendars_dir(&app_data);
        assert!(dir.join("jp-2026.json").is_file());
        assert!(dir.join("jp-2027.json").is_file());
        let kept = read_utf8(&dir.join("jp-2026.json"), MAX_SCHEDULE_BYTES).expect("read a");
        assert!(kept.contains("\"nonWorkingDays\":[]"));
        let added = read_utf8(&dir.join("jp-2027.json"), MAX_SCHEDULE_BYTES).expect("read b");
        assert!(added.contains("元日"));
        let _ = fs::remove_dir_all(&app_data);
    }

    // feature: SET-03b, SET-03c, TC-WIN-03
    #[test]
    fn delete_clears_only_entries_that_selected_it() {
        let app_data =
            std::env::temp_dir().join(format!("schedule-viewer-cal-del-{}", std::process::id()));
        let _ = fs::remove_dir_all(&app_data);
        fs::create_dir_all(&app_data).unwrap();
        let mut file = OpenWindowsFile {
            focused_label: "main".to_string(),
            display_migrated: None,
            windows: vec![
                OpenWindowEntry::shell("main".to_string(), Some("/tmp/a.json".to_string()), None, false),
                OpenWindowEntry::shell(
                    "schedule-2".to_string(),
                    Some("/tmp/b.json".to_string()),
                    None,
                    false,
                ),
            ],
        };
        file.windows[0].calendar_catalog_id = Some(Some("jp-2026".to_string()));
        file.windows[1].calendar_catalog_id = Some(Some("other".to_string()));
        clear_deleted_calendar_catalog_from_entries(&mut file, "jp-2026");
        assert_eq!(
            effective_catalog_id(&file.windows[0].calendar_catalog_id),
            None
        );
        assert_eq!(
            effective_catalog_id(&file.windows[1].calendar_catalog_id).as_deref(),
            Some("other")
        );
        let _ = fs::remove_dir_all(&app_data);
    }

    // feature: SET-03
    #[test]
    fn migrate_root_calendar_once() {
        let app_data =
            std::env::temp_dir().join(format!("schedule-viewer-cal-mig-{}", std::process::id()));
        let _ = fs::remove_dir_all(&app_data);
        fs::create_dir_all(&app_data).unwrap();
        fs::write(app_data.join(LEGACY_CALENDAR_FILE), r#"{"schemaVersion":1}"#).unwrap();
        fs::write(
            app_data.join(SETTINGS_FILE),
            r#"{"calendarLabel":"jp-2026.calendar.json"}"#,
        )
        .unwrap();
        let id = migrate_legacy_calendar_library(&app_data).expect("migrate");
        assert_eq!(id.as_deref(), Some("jp-2026"));
        assert!(!app_data.join(LEGACY_CALENDAR_FILE).exists());
        assert!(calendars_dir(&app_data).join("jp-2026.json").is_file());
        let id_again = migrate_legacy_calendar_library(&app_data).expect("again");
        assert!(id_again.is_none());
        let raw = r#"{"focusedLabel":"main","windows":[{"label":"main","path":"/tmp/plan.json"}]}"#;
        fs::write(open_windows_path(&app_data), raw).unwrap();
        let read = read_open_windows(&app_data).expect("read");
        let entry = entry_for_label(&read, "main").expect("entry");
        assert_eq!(
            effective_catalog_id(&entry.calendar_catalog_id).as_deref(),
            Some("jp-2026")
        );
        fs::write(
            open_windows_path(&app_data),
            r#"{"focusedLabel":"main","windows":[{"label":"main","path":"/tmp/plan.json","calendarCatalogId":null}]}"#,
        )
        .unwrap();
        let read_null = read_open_windows(&app_data).expect("read null");
        let entry = entry_for_label(&read_null, "main").expect("entry");
        assert!(effective_catalog_id(&entry.calendar_catalog_id).is_none());
        let _ = fs::remove_dir_all(&app_data);
    }

    // feature: SET-03
    #[test]
    fn new_window_workspace_does_not_take_the_front_library_calendar() {
        let front = OpenWindowEntry {
            label: "main".to_string(),
            path: Some("/tmp/other.json".to_string()),
            workspace_path: None,
            sample: false,
            member_catalog_id: Some(Some("team".to_string())),
            member_catalog_user_set: false,
            status_catalog_id: None,
            color_catalog_id: None,
            field_extension_catalog_ids: None,
            calendar_catalog_id: Some(Some("jp-2026".to_string())),
            view: None,
            px_per_day: None,
            scroll_x: None,
            scroll_y: None,
            selected_task_ids: None,
            lineage_task_id: None,
            display_scale: None,
            row_density: None,
            bubble_border_width: None,
            show_lightning: None,
            sidebar_columns: None,
            sidebar_width: None,
            excel_columns: None,
            excel_field_columns: None,
            opened_from_label: None,
        };
        let mut workspace_target = OpenWindowEntry::shell(
            "schedule-2".to_string(),
            Some("/tmp/ws.json".to_string()),
            Some("/tmp/proj.json".to_string()),
            false,
        );
        copy_catalog_and_view_for_new_window(&front, &mut workspace_target, true, false);
        assert_eq!(workspace_target.calendar_catalog_id, Some(None));
        let mut unbound_target = OpenWindowEntry::shell(
            "schedule-3".to_string(),
            Some("/tmp/x.json".to_string()),
            None,
            false,
        );
        copy_catalog_and_view_for_new_window(&front, &mut unbound_target, false, false);
        assert_eq!(
            effective_catalog_id(&unbound_target.calendar_catalog_id).as_deref(),
            Some("jp-2026")
        );
        assert_eq!(unbound_target.view, Some(None));
    }
}

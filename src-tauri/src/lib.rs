mod atomic_write_lockers;
mod beta_installer;
mod harness_diag_log;
mod harness_webview_probe;
mod excel_drawing_patch;
mod export_xlsx;
#[cfg(test)]
mod excel_book;
mod dev_fresh_start;
mod file_dialog_filters;
mod json_skills;
mod mcp_app_data;
mod mcp_bridge;
mod mcp_tool_names;
mod open_new_window_diagnostic;
pub mod mcp_stdio;
mod read_screen_skill;
pub mod screen_cli;
mod store_distribution;
mod recent_files;
mod workspace;
mod schedule_drop;
mod field_extension_edit;
mod status_catalog_edit;
mod color_catalog_edit;
mod member_catalog_edit;
mod window_session;
mod exit_recovery_flush;
mod harness_diag_log;

use json_skills::{
    install_json_skills, json_skill_home_dirs, pick_json_skill_folder, uninstall_json_skills,
};
use read_screen_skill::{install_read_screen_skill, uninstall_read_screen_skill};
use serde::{Deserialize, Serialize};
use std::collections::{HashMap, HashSet};
use std::fs;
use std::io::{Read, Write};
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use tauri::webview::PageLoadEvent;
use tauri::{Emitter, EventTarget, Manager};
use tauri::State;
use tauri_plugin_dialog::DialogExt;
use file_dialog_filters::{
    calendar_import_filters, members_import_filters, schedule_open_filters,
    schedule_save_as_filters, workspace_save_filters,
};
use mcp_bridge::{
    cleanup_mcp_socket, mcp_harness_gui_trace, mcp_reply, mcp_screen_listener_ready,
    start_mcp_bridge_server,
    McpBridgeState,
};
use std::sync::Arc;
use field_extension_edit::{
    claim_field_extension_edit, release_all_field_extension_edits_for_label,
    release_field_extension_edit, FieldExtensionEditState,
};
use status_catalog_edit::{
    claim_status_catalog_edit, release_all_status_catalog_edits_for_label,
    release_status_catalog_edit, StatusCatalogEditState,
};
use color_catalog_edit::{
    claim_color_catalog_edit, release_all_color_catalog_edits_for_label,
    release_color_catalog_edit, ColorCatalogEditState,
};
use member_catalog_edit::{
    claim_member_catalog_edit, release_all_member_catalog_edits_for_label,
    release_member_catalog_edit, MemberCatalogEditState,
};
use window_session::{
    all_windows_external_drop_ready, all_windows_startup_settled,
    any_startup_auto_update_enabled,
    clear_deleted_calendar_catalog_from_entries, clear_deleted_color_catalog_from_entries,
    clear_deleted_field_extension_from_entries, clear_deleted_member_catalog_from_entries,
    clear_deleted_status_catalog_from_entries,
    any_recovery_exists_for_path, clear_filter_for_window_label, delete_recovery_for_label,
    effective_catalog_id, effective_field_extension_catalog_ids, forget_startup_settlement,
    forget_window_focus, migrate_legacy_session,
    note_main_thread, note_window_focus, read_open_windows, update_open_windows_file,
    label_has_recovery_file, migrate_recovery_to_per_label_layout, read_filter_for_window_label,
    read_recovery_for_label, recovery_close_persist, recovery_live_persist,
    session_quit_equivalent_close,
    recovery_owner_label, remove_window_label,
    should_remove_open_window_label_after_destroy, set_focused_label, sha256_hex,
    startup_focus_hold_blocks,
    reserve_next_schedule_window_open, spawn_startup_windows, take_pending_open,
    upsert_window_path,
    update_calendar_catalog_for_label, update_color_catalog_for_label,
    write_calendar_catalog_file,
    adopt_member_catalog_if_plain_unset, update_field_extension_catalogs_for_label,
    update_member_catalog_for_label,
    update_status_catalog_for_label, migrate_legacy_calendar_library,
    workspace_path_for_schedule_record, write_filter_for_window_label,
    write_recovery_for_label,
    entry_for_label,
    WindowSessionState,
    OpenWindowEntry, WindowStartupRead,
};

const MAX_SCHEDULE_BYTES: u64 = 10 * 1024 * 1024;

const MAX_HTML_BYTES: u64 = 10 * 1024 * 1024;

const MAX_MEMBERS_BYTES: u64 = 2 * 1024 * 1024;

const MAX_CALENDAR_BYTES: u64 = 2 * 1024 * 1024;

const DISK_HASH_MISMATCH: &str = "DISK_HASH_MISMATCH";

const SCHEDULE_FILE_NOT_FOUND: &str = "SCHEDULE_FILE_NOT_FOUND";

#[derive(Serialize)]
struct OpenScheduleResult {
    path: String,
    contents: String,
}

#[derive(Serialize)]
struct PickedJsonFile {
    name: String,
    contents: String,
}

#[derive(Default)]
struct ScheduleFileState {
    path: Option<PathBuf>,
    content_hash: Option<String>,
}

#[derive(Default)]
struct ScheduleFileStates {
    by_label: HashMap<String, ScheduleFileState>,
}

fn window_label(window: &tauri::Window) -> String {
    window.label().to_string()
}

fn schedule_path_text(path: &Path) -> String {
    path.to_string_lossy().into_owned()
}

fn windows_for_recovery(states: &ScheduleFileStates) -> Vec<(String, String)> {
    let mut windows = Vec::new();
    for (label, state) in &states.by_label {
        if let Some(path) = &state.path {
            windows.push((label.clone(), schedule_path_text(path)));
        }
    }
    windows.sort_by(|left, right| left.0.cmp(&right.0));
    windows
}

fn caller_is_recovery_owner(
    session: &WindowSessionState,
    states: &ScheduleFileStates,
    label: &str,
    path: &str,
) -> bool {
    recovery_owner_label(&session.focus_order, &windows_for_recovery(states), path).as_deref()
        == Some(label)
}

fn other_windows_with_path(states: &ScheduleFileStates, label: &str, path: &str) -> usize {
    states
        .by_label
        .iter()
        .filter(|(other, state)| {
            *other != label
                && state
                    .path
                    .as_ref()
                    .is_some_and(|open| schedule_path_text(open) == path)
        })
        .count()
}

fn any_window_focused(app: &tauri::AppHandle) -> bool {
    app.webview_windows()
        .values()
        .any(|window| window.is_focused().unwrap_or(false))
}

fn hash_contents(contents: &str) -> String {
    sha256_hex(contents.as_bytes())
}

pub(crate) fn schedule_disk_hash_mismatch(disk_contents: &str, expected_hash: &str) -> bool {
    hash_contents(disk_contents) != expected_hash
}

pub(crate) fn blank_schedule_path_error(path: &str) -> Option<&'static str> {
    if path.trim().is_empty() {
        Some("保存先がありません。")
    } else {
        None
    }
}

pub(crate) fn prepare_schedule_export_target(
    path: &str,
    extension: &str,
) -> Result<PathBuf, String> {
    let ext = if extension.eq_ignore_ascii_case("svg") {
        "svg"
    } else {
        "html"
    };
    let target = PathBuf::from(path.trim());
    let file_ext = target
        .extension()
        .and_then(|value| value.to_str())
        .unwrap_or("")
        .to_ascii_lowercase();
    let allowed = if ext == "svg" {
        file_ext == "svg"
    } else {
        file_ext == "html" || file_ext == "htm"
    };
    if !allowed {
        return Err("書き出し先の拡張子が形式と一致しません。".to_string());
    }
    Ok(target)
}

pub(crate) fn prepare_excel_export_target(path: &str) -> Result<PathBuf, String> {
    let target = PathBuf::from(path.trim());
    let file_ext = target
        .extension()
        .and_then(|value| value.to_str())
        .unwrap_or("")
        .to_ascii_lowercase();
    if file_ext != "xlsx" {
        return Err("Excel の書き出し先は .xlsx である必要があります。".to_string());
    }
    Ok(target)
}

pub(crate) fn read_open_schedule<T>(
    states: &Mutex<ScheduleFileStates>,
    label: &str,
    use_contents: impl Fn(&ScheduleFileState, &str, &str) -> Result<T, String>,
) -> Result<T, String> {
    for _ in 0..2 {
        let path = {
            let guard = states.lock().expect("schedule file states");
            let state = guard
                .by_label
                .get(label)
                .ok_or_else(|| "開いているファイルがありません".to_string())?;
            state
                .path
                .as_ref()
                .ok_or_else(|| "開いているファイルがありません".to_string())?
                .clone()
        };
        let contents = read_utf8(&path, MAX_SCHEDULE_BYTES)?;
        let hash = hash_contents(&contents);
        let guard = states.lock().expect("schedule file states");
        let Some(state) = guard.by_label.get(label) else {
            return Err("開いているファイルがありません".to_string());
        };
        if state.path.as_ref() == Some(&path) {
            return use_contents(state, &contents, &hash);
        }
    }
    Err("開いているファイルがありません".to_string())
}

fn too_large_message(max_bytes: u64) -> String {
    if max_bytes == MAX_MEMBERS_BYTES {
        "メンバーファイルが大きすぎます（上限 2 MB）".to_string()
    } else if max_bytes == MAX_CALENDAR_BYTES {
        "カレンダーファイルが大きすぎます（上限 2 MB）".to_string()
    } else {
        "ファイルが大きすぎます（上限 10 MB）".to_string()
    }
}

fn read_utf8(path: &Path, max_bytes: u64) -> Result<String, String> {
    read_utf8_limited(path, max_bytes, &too_large_message(max_bytes))
}

fn read_utf8_limited(path: &Path, max_bytes: u64, too_large: &str) -> Result<String, String> {
    eprintln!(
        "[mcp-harness] h4_file_read: path={} max_bytes={max_bytes} mtime_ns={} phase=begin ts_ms={}",
        path.display(),
        harness_diag_log::file_mtime_ns(path),
        harness_diag_log::ts_ms()
    );
    let file = fs::File::open(path).map_err(|e| {
        eprintln!(
            "[mcp-harness] h4_file_read: path={} phase=open_err err={e} ts_ms={}",
            path.display(),
            harness_diag_log::ts_ms()
        );
        format!("ファイルを読めません: {}", e)
    })?;
    let mut limited = file.take(max_bytes.saturating_add(1));
    let mut bytes = Vec::new();
    limited
        .read_to_end(&mut bytes)
        .map_err(|e| format!("ファイルを読めません: {}", e))?;
    if bytes.len() as u64 > max_bytes {
        eprintln!(
            "[mcp-harness] h4_file_read: path={} phase=too_large bytes={} ts_ms={}",
            path.display(),
            bytes.len(),
            harness_diag_log::ts_ms()
        );
        return Err(too_large.to_string());
    }
    let text = String::from_utf8(bytes).map_err(|_| {
        eprintln!(
            "[mcp-harness] h4_file_read: path={} phase=utf8_err ts_ms={}",
            path.display(),
            harness_diag_log::ts_ms()
        );
        "UTF-8 以外の文字コードのファイルです".to_string()
    })?;
    eprintln!(
        "[mcp-harness] h4_file_read: path={} phase=ok bytes={} mtime_ns={} ts_ms={}",
        path.display(),
        text.len(),
        harness_diag_log::file_mtime_ns(path),
        harness_diag_log::ts_ms()
    );
    Ok(text)
}

pub(crate) fn write_utf8_atomic(path: &Path, contents: &str) -> Result<(), String> {
    let file_name = path
        .file_name()
        .and_then(|n| n.to_str())
        .unwrap_or("?");
    let dest_existed = path.is_file();
    let ts_begin = harness_diag_log::ts_ms();
    eprintln!(
        "[mcp-harness] h4_atomic_write: path={} bytes={} file={file_name} phase=begin dest_existed={dest_existed} mtime_ns={} ts_ms={ts_begin}",
        path.display(),
        contents.len(),
        harness_diag_log::file_mtime_ns(path),
    );
    let parent = path
        .parent()
        .ok_or_else(|| "保存先のパスが不正です".to_string())?;
    if let Err(e) = fs::create_dir_all(parent) {
        log_atomic_write_err(file_name, "create_dir_err", dest_existed, &e);
        return Err(format!("ファイルに書き込めません: {}", e));
    }

    let mut tmp = match tempfile::NamedTempFile::new_in(parent) {
        Ok(file) => file,
        Err(e) => {
            log_atomic_write_err(file_name, "tempfile_err", dest_existed, &e);
            return Err(format!("ファイルに書き込めません: {}", e));
        }
    };
    if let Err(e) = tmp.write_all(contents.as_bytes()) {
        log_atomic_write_err(file_name, "tempfile_err", dest_existed, &e);
        return Err(format!("ファイルに書き込めません: {}", e));
    }
    if let Err(e) = tmp.flush() {
        log_atomic_write_err(file_name, "tempfile_err", dest_existed, &e);
        return Err(format!("ファイルに書き込めません: {}", e));
    }
    if let Err(e) = tmp.as_file().sync_all() {
        log_atomic_write_err(file_name, "tempfile_err", dest_existed, &e);
        return Err(format!("ファイルに書き込めません: {}", e));
    }
    if let Err(e) = tmp.persist(path) {
        log_atomic_write_err(file_name, "persist_err", dest_existed, &e.error);
        if e.error.raw_os_error() == Some(5) {
            atomic_write_lockers::log_path_lockers(path);
        }
        return Err(format!("ファイルに書き込めません: {}", e.error));
    }
    eprintln!(
        "[mcp-harness] h4_atomic_write: path={} bytes={} file={file_name} phase=ok dest_existed={dest_existed} mtime_ns={} ts_ms={}",
        path.display(),
        contents.len(),
        harness_diag_log::file_mtime_ns(path),
        harness_diag_log::ts_ms()
    );
    Ok(())
}

fn log_atomic_write_err(
    file_name: &str,
    phase: &str,
    dest_existed: bool,
    e: &std::io::Error,
) {
    let os_error = e.raw_os_error().map(|n| n.to_string()).unwrap_or_else(|| "none".to_string());
    eprintln!(
        "[mcp-harness] h4_atomic_write: file={file_name} phase={phase} dest_existed={dest_existed} os_error={os_error} ts_ms={}",
        harness_diag_log::ts_ms()
    );
}

pub(crate) fn sanitize_export_filename(name: &str, default_ext: &str) -> String {
    let trimmed = name.trim();
    if trimmed.is_empty() {
        return format!("schedule.{}", default_ext);
    }
    let mut out = String::new();
    for ch in trimmed.chars() {
        if matches!(ch, '/' | '\\' | ':' | '*' | '?' | '"' | '<' | '>' | '|') {
            continue;
        }
        if ch.is_control() {
            continue;
        }
        out.push(ch);
    }
    let base = out.trim_matches(|c: char| c.is_whitespace() || c == '.');
    if base.is_empty() {
        return format!("schedule.{}", default_ext);
    }
    let stem = base.rsplit_once('.').map(|(left, _)| left).unwrap_or(base);
    let reserved = [
        "CON", "PRN", "AUX", "NUL", "COM1", "COM2", "COM3", "COM4", "COM5", "COM6", "COM7", "COM8",
        "COM9", "LPT1", "LPT2", "LPT3", "LPT4", "LPT5", "LPT6", "LPT7", "LPT8", "LPT9",
    ];
    if reserved.contains(&stem.to_ascii_uppercase().as_str()) {
        return format!("schedule.{}", default_ext);
    }
    let suffix = format!(".{}", default_ext);
    let lower = base.to_ascii_lowercase();
    if lower.ends_with(&suffix) {
        base.to_string()
    } else {
        format!("{}{}", base, suffix)
    }
}

/// 別名保存ダイアログの提案名。末尾は `.schedule.json` にそろえる。
pub(crate) fn sanitize_schedule_save_as_filename(name: &str) -> String {
    const SUFFIX: &str = ".schedule.json";
    let mut base = sanitize_export_filename(name, "json");
    let lower = base.to_ascii_lowercase();
    if lower.ends_with(SUFFIX) {
        return base;
    }
    if lower.ends_with(".json") {
        base = base[..base.len() - 5].to_string();
        if base.is_empty() {
            return format!("schedule{SUFFIX}");
        }
    }
    format!("{base}{SUFFIX}")
}

fn is_json_path(path: &Path) -> bool {
    path.extension()
        .and_then(|ext| ext.to_str())
        .map(|ext| ext.eq_ignore_ascii_case("json"))
        .unwrap_or(false)
}

pub(crate) fn require_active_save_path(
    active: Option<&Path>,
    expected: Option<&str>,
) -> Result<PathBuf, String> {
    let active =
        active.ok_or_else(|| "保存先が選ばれていません。別名保存を使ってください。".to_string())?;
    let expected = expected.ok_or_else(|| "保存先のパスが一致しません。".to_string())?;
    if active != Path::new(expected) {
        return Err("保存先のパスが一致しません。ファイルを開き直してください。".to_string());
    }
    Ok(active.to_path_buf())
}

fn record_schedule_open(
    app: &tauri::AppHandle,
    states: &Mutex<ScheduleFileStates>,
    label: &str,
    path: PathBuf,
    contents: &str,
    preserve_workspace_binding: bool,
) -> Result<(), String> {
    let app_data = app_data_dir(app)?;
    let path_text = path.to_string_lossy();
    let file = read_open_windows(&app_data)?;
    let existing = entry_for_label(&file, label);
    let workspace_path = workspace_path_for_schedule_record(
        existing,
        path_text.as_ref(),
        preserve_workspace_binding,
    );
    upsert_window_path(
        &app_data,
        label,
        Some(path_text.as_ref()),
        workspace_path.as_deref(),
        false,
    )?;
    let mut guard = states.lock().expect("schedule file states");
    let state = guard.by_label.entry(label.to_string()).or_default();
    state.path = Some(path);
    state.content_hash = Some(hash_contents(contents));
    Ok(())
}

#[tauri::command]
async fn open_schedule_file(
    window: tauri::Window,
    app: tauri::AppHandle,
    _state: State<'_, Mutex<ScheduleFileStates>>,
    initial_directory: Option<String>,
) -> Result<Option<OpenScheduleResult>, String> {
    let mut picker = app.dialog().file().set_parent(&window);
    for filter in schedule_open_filters() {
        picker = picker.add_filter(&filter.name, &[filter.extension.as_str()]);
    }
    if let Some(directory) = dialog_start_directory(&app, initial_directory.as_deref()) {
        picker = picker.set_directory(directory);
    }
    let path = picker.blocking_pick_file();

    match path {
        Some(file_path) => {
            let path_buf = file_path.into_path().map_err(|e| e.to_string())?;
            let contents = read_utf8(&path_buf, MAX_SCHEDULE_BYTES)?;
            Ok(Some(OpenScheduleResult {
                path: path_buf.to_string_lossy().into_owned(),
                contents,
            }))
        }
        None => Ok(None),
    }
}

#[tauri::command]
fn accept_opened_schedule(
    window: tauri::Window,
    app: tauri::AppHandle,
    state: State<'_, Mutex<ScheduleFileStates>>,
    path: String,
    contents: String,
    preserve_workspace_binding: Option<bool>,
) -> Result<(), String> {
    if contents.len() as u64 > MAX_SCHEDULE_BYTES {
        return Err("ファイルが大きすぎます（上限 10 MB）".to_string());
    }
    record_schedule_open(
        &app,
        state.inner(),
        &window_label(&window),
        PathBuf::from(path),
        &contents,
        preserve_workspace_binding.unwrap_or(false),
    )
}

#[tauri::command]
fn accept_opened_workspace(
    window: tauri::Window,
    app: tauri::AppHandle,
    state: State<'_, Mutex<ScheduleFileStates>>,
    workspace_path: String,
    schedule_path: String,
    schedule_contents: String,
) -> Result<(), String> {
    if schedule_contents.len() as u64 > MAX_SCHEDULE_BYTES {
        return Err("ファイルが大きすぎます（上限 10 MB）".to_string());
    }
    let app_data = app_data_dir(&app)?;
    let label = window_label(&window);
    upsert_window_path(
        &app_data,
        &label,
        Some(&schedule_path),
        Some(&workspace_path),
        false,
    )?;
    let mut guard = state.lock().expect("schedule file states");
    let entry = guard.by_label.entry(label).or_default();
    entry.path = Some(PathBuf::from(schedule_path));
    entry.content_hash = Some(hash_contents(&schedule_contents));
    Ok(())
}

#[tauri::command]
fn read_json_file_limited(path: String, max_bytes: u64) -> Result<String, String> {
    harness_diag_log::trace_cmd_begin(
        "read_json_file_limited",
        &format!("path={path} max_bytes={max_bytes}"),
    );
    let path_buf = PathBuf::from(&path);
    if !path_buf.is_file() {
        harness_diag_log::trace_cmd_end("read_json_file_limited", false, "not_found");
        return Err(SCHEDULE_FILE_NOT_FOUND.to_string());
    }
    match read_utf8(&path_buf, max_bytes) {
        Ok(text) => {
            harness_diag_log::trace_cmd_end(
                "read_json_file_limited",
                true,
                &format!("bytes={}", text.len()),
            );
            Ok(text)
        }
        Err(err) => {
            harness_diag_log::trace_cmd_end("read_json_file_limited", false, &err);
            Err(err)
        }
    }
}

#[derive(Deserialize)]
pub(crate) struct FieldExtensionExportInput {
    #[serde(rename = "fileName")]
    file_name: String,
    contents: String,
}

#[allow(clippy::too_many_arguments)]
fn validate_workspace_bundle_inputs(
    schedule_contents: &str,
    members_contents: Option<&str>,
    calendar_contents: Option<&str>,
    statuses_contents: Option<&str>,
    colors_contents: Option<&str>,
    field_extensions: &[FieldExtensionExportInput],
) -> Result<(), String> {
    if schedule_contents.len() as u64 > MAX_SCHEDULE_BYTES {
        return Err("スケジュールが大きすぎます（上限 10 MB）".to_string());
    }
    if let Some(contents) = members_contents {
        if contents.len() as u64 > MAX_MEMBERS_BYTES {
            return Err("メンバー JSON が大きすぎます（上限 2 MB）".to_string());
        }
    }
    if let Some(contents) = calendar_contents {
        if contents.len() as u64 > MAX_CALENDAR_BYTES {
            return Err("カレンダー JSON が大きすぎます（上限 2 MB）".to_string());
        }
    }
    if let Some(contents) = statuses_contents {
        if contents.len() as u64 > MAX_MEMBERS_BYTES {
            return Err("ステータス JSON が大きすぎます（上限 2 MB）".to_string());
        }
    }
    if let Some(contents) = colors_contents {
        if contents.len() as u64 > MAX_MEMBERS_BYTES {
            return Err("色の一覧 JSON が大きすぎます（上限 2 MB）".to_string());
        }
    }
    for entry in field_extensions {
        if entry.contents.len() as u64 > MAX_MEMBERS_BYTES {
            return Err("拡張項目 JSON が大きすぎます（上限 2 MB）".to_string());
        }
    }
    Ok(())
}

#[allow(clippy::too_many_arguments)]
pub(crate) fn write_workspace_bundle_to_folder(
    folder: &Path,
    schedule_file_name: &str,
    schedule_contents: &str,
    members_file_name: Option<&str>,
    members_contents: Option<&str>,
    calendar_file_name: Option<&str>,
    calendar_contents: Option<&str>,
    statuses_file_name: Option<&str>,
    statuses_contents: Option<&str>,
    colors_file_name: Option<&str>,
    colors_contents: Option<&str>,
    field_extensions: &[FieldExtensionExportInput],
) -> Result<(), String> {
    workspace::ensure_export_folder_ready(folder)?;
    let schedule_name = sanitize_export_filename(schedule_file_name, "json");
    let schedule_path = folder.join(&schedule_name);
    write_utf8_atomic(&schedule_path, schedule_contents)?;
    let mut wrote_any = true;
    let mut used_names = HashSet::from([schedule_name.clone()]);
    let mut workspace = serde_json::json!({
        "schemaVersion": 1,
        "schedule": schedule_name,
    });
    if let (Some(name), Some(contents)) = (members_file_name, members_contents) {
        let members_name = sanitize_export_filename(name, "json");
        used_names.insert(members_name.clone());
        if let Err(error) = write_utf8_atomic(&folder.join(&members_name), contents) {
            return Err(workspace::export_error_with_partial(error, wrote_any));
        }
        wrote_any = true;
        workspace["members"] = serde_json::Value::String(members_name);
    }
    if let (Some(name), Some(contents)) = (calendar_file_name, calendar_contents) {
        let calendar_name = sanitize_export_filename(name, "json");
        used_names.insert(calendar_name.clone());
        if let Err(error) = write_utf8_atomic(&folder.join(&calendar_name), contents) {
            return Err(workspace::export_error_with_partial(error, wrote_any));
        }
        wrote_any = true;
        workspace["calendar"] = serde_json::Value::String(calendar_name);
    }
    if let (Some(name), Some(contents)) = (statuses_file_name, statuses_contents) {
        let statuses_name = sanitize_export_filename(name, "json");
        used_names.insert(statuses_name.clone());
        if let Err(error) = write_utf8_atomic(&folder.join(&statuses_name), contents) {
            return Err(workspace::export_error_with_partial(error, wrote_any));
        }
        wrote_any = true;
        workspace["statuses"] = serde_json::Value::String(statuses_name);
    }
    if let (Some(name), Some(contents)) = (colors_file_name, colors_contents) {
        let colors_name = sanitize_export_filename(name, "json");
        used_names.insert(colors_name.clone());
        if let Err(error) = write_utf8_atomic(&folder.join(&colors_name), contents) {
            return Err(workspace::export_error_with_partial(error, wrote_any));
        }
        wrote_any = true;
        workspace["colors"] = serde_json::Value::String(colors_name);
    }
    let mut field_extension_paths: Vec<String> = Vec::new();
    for entry in field_extensions {
        let extension_name =
            workspace::unique_export_filename(&entry.file_name, "json", &mut used_names);
        if let Err(error) =
            write_utf8_atomic(&folder.join(&extension_name), &entry.contents)
        {
            return Err(workspace::export_error_with_partial(error, wrote_any));
        }
        wrote_any = true;
        field_extension_paths.push(extension_name);
    }
    if !field_extension_paths.is_empty() {
        workspace["fieldExtensions"] = serde_json::json!(field_extension_paths);
    }
    let workspace_text = serde_json::to_string_pretty(&workspace)
        .map_err(|e| format!("JSON を書けません: {}", e))?;
    if let Err(error) =
        write_utf8_atomic(&folder.join("workspace.json"), &format!("{}\n", workspace_text))
    {
        return Err(workspace::export_error_with_partial(error, wrote_any));
    }
    Ok(())
}

#[allow(clippy::too_many_arguments)]
#[tauri::command]
async fn export_workspace_bundle(
    window: tauri::Window,
    schedule_file_name: String,
    schedule_contents: String,
    members_file_name: Option<String>,
    members_contents: Option<String>,
    calendar_file_name: Option<String>,
    calendar_contents: Option<String>,
    statuses_file_name: Option<String>,
    statuses_contents: Option<String>,
    colors_file_name: Option<String>,
    colors_contents: Option<String>,
    field_extensions: Vec<FieldExtensionExportInput>,
) -> Result<(), String> {
    validate_workspace_bundle_inputs(
        &schedule_contents,
        members_contents.as_deref(),
        calendar_contents.as_deref(),
        statuses_contents.as_deref(),
        colors_contents.as_deref(),
        &field_extensions,
    )?;
    let picked = window
        .dialog()
        .file()
        .set_title("書き出し先のフォルダ")
        .set_parent(&window)
        .blocking_pick_folder();
    let folder = match picked {
        Some(file_path) => file_path.into_path().map_err(|e| e.to_string())?,
        None => return Ok(()),
    };
    write_workspace_bundle_to_folder(
        &folder,
        &schedule_file_name,
        &schedule_contents,
        members_file_name.as_deref(),
        members_contents.as_deref(),
        calendar_file_name.as_deref(),
        calendar_contents.as_deref(),
        statuses_file_name.as_deref(),
        statuses_contents.as_deref(),
        colors_file_name.as_deref(),
        colors_contents.as_deref(),
        &field_extensions,
    )
}

#[tauri::command]
async fn pick_workspace_save_path(
    window: tauri::Window,
    app: tauri::AppHandle,
    suggested_name: String,
    directory: Option<String>,
) -> Result<Option<String>, String> {
    let mut picker = app
        .dialog()
        .file()
        .set_parent(&window)
        .set_title("設定ファイルを保存")
        .set_file_name(&suggested_name);
    if let Some(directory) = directory.as_deref() {
        if let Some(dir) = dialog_start_directory(&app, Some(directory)) {
            picker = picker.set_directory(dir);
        }
    }
    for filter in workspace_save_filters() {
        picker = picker.add_filter(&filter.name, &[filter.extension.as_str()]);
    }
    let picked = picker.blocking_save_file();
    let target = match picked {
        Some(file_path) => file_path.into_path().map_err(|e| e.to_string())?,
        None => return Ok(None),
    };
    if !is_json_path(&target) {
        return Err("JSON ファイル以外には保存できません".to_string());
    }
    Ok(Some(target.to_string_lossy().into_owned()))
}

#[tauri::command]
fn save_workspace_at_path(
    workspace_path: String,
    workspace_text: String,
    schedule_path: String,
    copies: Vec<workspace::WorkspaceSaveCopyInput>,
    was_bound: bool,
) -> Result<(), String> {
    let workspace = PathBuf::from(&workspace_path);
    let schedule = PathBuf::from(&schedule_path);
    if !is_json_path(&workspace) {
        return Err("JSON ファイル以外には保存できません".to_string());
    }
    workspace::save_workspace_at_path(
        &workspace,
        &workspace_text,
        &schedule,
        &copies,
        was_bound,
    )
}

#[allow(clippy::too_many_arguments)]
#[tauri::command]
async fn export_workspace_bundle_at_folder(
    folder: String,
    schedule_file_name: String,
    schedule_contents: String,
    members_file_name: Option<String>,
    members_contents: Option<String>,
    calendar_file_name: Option<String>,
    calendar_contents: Option<String>,
    statuses_file_name: Option<String>,
    statuses_contents: Option<String>,
    colors_file_name: Option<String>,
    colors_contents: Option<String>,
    field_extensions: Vec<FieldExtensionExportInput>,
) -> Result<(), String> {
    validate_workspace_bundle_inputs(
        &schedule_contents,
        members_contents.as_deref(),
        calendar_contents.as_deref(),
        statuses_contents.as_deref(),
        colors_contents.as_deref(),
        &field_extensions,
    )?;
    let folder_path = PathBuf::from(folder.trim());
    if folder.trim().is_empty() {
        return Err("書き出し先のフォルダが空です。".to_string());
    }
    write_workspace_bundle_to_folder(
        &folder_path,
        &schedule_file_name,
        &schedule_contents,
        members_file_name.as_deref(),
        members_contents.as_deref(),
        calendar_file_name.as_deref(),
        calendar_contents.as_deref(),
        statuses_file_name.as_deref(),
        statuses_contents.as_deref(),
        colors_file_name.as_deref(),
        colors_contents.as_deref(),
        &field_extensions,
    )
}

#[tauri::command]
fn check_schedule_file_changed(
    window: tauri::Window,
    state: State<'_, Mutex<ScheduleFileStates>>,
) -> Result<bool, String> {
    read_open_schedule(
        state.inner(),
        &window_label(&window),
        |guard, _contents, hash| Ok(guard.content_hash.as_deref() != Some(hash)),
    )
}

#[derive(Serialize)]
struct PollScheduleFileUpdateResult {
    contents: String,
}

#[tauri::command]
fn poll_schedule_file_update(
    window: tauri::Window,
    state: State<'_, Mutex<ScheduleFileStates>>,
) -> Result<Option<PollScheduleFileUpdateResult>, String> {
    let label = window_label(&window);
    read_open_schedule(
        state.inner(),
        &label,
        |guard, contents, hash| {
            if guard.content_hash.as_deref() == Some(hash) {
                eprintln!(
                    "[mcp-harness] h4_poll_schedule_change: label={label} changed=false \
                     stored_hash={:?} disk_hash={hash} ts_ms={}",
                    guard.content_hash,
                    harness_diag_log::ts_ms()
                );
                Ok(None)
            } else {
                eprintln!(
                    "[mcp-harness] h4_poll_schedule_change: label={label} changed=true content_len={} \
                     stored_hash={:?} disk_hash={hash} ts_ms={}",
                    contents.len(),
                    guard.content_hash,
                    harness_diag_log::ts_ms()
                );
                Ok(Some(PollScheduleFileUpdateResult {
                    contents: contents.to_string(),
                }))
            }
        },
    )
}

#[tauri::command]
fn read_open_schedule_file(
    window: tauri::Window,
    state: State<'_, Mutex<ScheduleFileStates>>,
) -> Result<String, String> {
    let label = window_label(&window);
    let guard = state.lock().expect("schedule file states");
    let file_state = guard
        .by_label
        .get(&label)
        .ok_or_else(|| "開いているファイルがありません".to_string())?;
    let path = file_state
        .path
        .as_ref()
        .ok_or_else(|| "開いているファイルがありません".to_string())?;
    read_utf8(path, MAX_SCHEDULE_BYTES)
}

#[tauri::command]
fn acknowledge_schedule_file_contents(
    window: tauri::Window,
    state: State<'_, Mutex<ScheduleFileStates>>,
    contents: String,
) -> Result<(), String> {
    let label = window_label(&window);
    harness_diag_log::trace_cmd_begin(
        "acknowledge_schedule_file_contents",
        &format!("label={label} content_len={}", contents.len()),
    );
    let mut guard = state.lock().expect("schedule file states");
    let file_state = guard
        .by_label
        .get_mut(&label)
        .ok_or_else(|| "開いているファイルがありません".to_string())?;
    if file_state.path.is_none() {
        harness_diag_log::trace_cmd_end(
            "acknowledge_schedule_file_contents",
            false,
            "no_open_path",
        );
        return Err("開いているファイルがありません".to_string());
    }
    let hash = hash_contents(&contents);
    file_state.content_hash = Some(hash.clone());
    harness_diag_log::trace_cmd_end(
        "acknowledge_schedule_file_contents",
        true,
        &format!("hash={hash}"),
    );
    Ok(())
}

#[tauri::command]
async fn save_schedule_file(
    window: tauri::Window,
    state: State<'_, Mutex<ScheduleFileStates>>,
    contents: String,
    save_as: bool,
    suggested_name: String,
    expected_path: Option<String>,
    skip_disk_hash_check: bool,
) -> Result<Option<String>, String> {
    if contents.len() as u64 > MAX_SCHEDULE_BYTES {
        return Err("保存する内容が大きすぎます（上限 10 MB）".to_string());
    }
    let target = if save_as {
        let default_name = sanitize_schedule_save_as_filename(&suggested_name);
        let mut picker = window
            .dialog()
            .file()
            .set_parent(&window)
            .set_file_name(&default_name);
        for filter in schedule_save_as_filters() {
            picker = picker.add_filter(&filter.name, &[filter.extension.as_str()]);
        }
        let picked = picker.blocking_save_file();
        match picked {
            Some(file_path) => file_path.into_path().map_err(|e| e.to_string())?,
            None => return Ok(None),
        }
    } else {
        let guard = state.lock().expect("schedule file states");
        let label = window_label(&window);
        let file_state = guard
            .by_label
            .get(&label)
            .ok_or_else(|| "保存先が選ばれていません。別名保存を使ってください。".to_string())?;
        require_active_save_path(file_state.path.as_deref(), expected_path.as_deref())?
    };

    if !is_json_path(&target) {
        return Err("JSON ファイル以外には保存できません".to_string());
    }

    if !save_as && !skip_disk_hash_check {
        let disk = read_utf8(&target, MAX_SCHEDULE_BYTES)?;
        let guard = state.lock().expect("schedule file states");
        let label = window_label(&window);
        let file_state = guard
            .by_label
            .get(&label)
            .ok_or_else(|| "開いているファイルがありません".to_string())?;
        let expected_hash = file_state
            .content_hash
            .as_ref()
            .ok_or_else(|| "開いているファイルがありません".to_string())?;
        if schedule_disk_hash_mismatch(&disk, expected_hash) {
            return Err(DISK_HASH_MISMATCH.to_string());
        }
    }

    write_utf8_atomic(&target, &contents)?;
    record_schedule_open(
        window.app_handle(),
        state.inner(),
        &window_label(&window),
        target.clone(),
        &contents,
        true,
    )?;
    Ok(Some(target.to_string_lossy().into_owned()))
}

#[tauri::command]
async fn save_schedule_at_path(
    window: tauri::Window,
    state: State<'_, Mutex<ScheduleFileStates>>,
    contents: String,
    path: String,
    skip_disk_hash_check: bool,
) -> Result<String, String> {
    if contents.len() as u64 > MAX_SCHEDULE_BYTES {
        return Err("保存する内容が大きすぎます（上限 10 MB）".to_string());
    }
    if let Some(message) = blank_schedule_path_error(&path) {
        return Err(message.to_string());
    }
    let target = PathBuf::from(path.trim());
    if !is_json_path(&target) {
        return Err("JSON ファイル以外には保存できません".to_string());
    }
    let label = window_label(&window);
    let expected_path = {
        let guard = state.lock().expect("schedule file states");
        guard
            .by_label
            .get(&label)
            .and_then(|file_state| file_state.path.as_ref())
            .map(|p| p.to_string_lossy().into_owned())
    };
    if let Some(expected) = expected_path.as_deref() {
        if expected == path.trim() {
            require_active_save_path(Some(Path::new(expected)), Some(path.trim()))?;
        }
    }
    if !skip_disk_hash_check {
        let disk = read_utf8(&target, MAX_SCHEDULE_BYTES)?;
        let guard = state.lock().expect("schedule file states");
        let file_state = guard
            .by_label
            .get(&label)
            .ok_or_else(|| "開いているファイルがありません".to_string())?;
        let expected_hash = file_state
            .content_hash
            .as_ref()
            .ok_or_else(|| "開いているファイルがありません".to_string())?;
        if schedule_disk_hash_mismatch(&disk, expected_hash) {
            return Err(DISK_HASH_MISMATCH.to_string());
        }
    }
    write_utf8_atomic(&target, &contents)?;
    record_schedule_open(
        window.app_handle(),
        state.inner(),
        &label,
        target.clone(),
        &contents,
        true,
    )?;
    Ok(target.to_string_lossy().into_owned())
}

#[tauri::command]
async fn save_html_file(
    window: tauri::Window,
    app: tauri::AppHandle,
    contents: String,
    suggested_name: String,
    extension: String,
) -> Result<Option<String>, String> {
    if contents.len() as u64 > MAX_HTML_BYTES {
        return Err("保存する内容が大きすぎます（上限 10 MB）".to_string());
    }
    let ext = if extension.eq_ignore_ascii_case("svg") {
        "svg"
    } else {
        "html"
    };
    let default_name = sanitize_export_filename(&suggested_name, ext);
    let (filter_label, filter_exts): (&str, &[&str]) = if ext == "svg" {
        ("SVG", &["svg"])
    } else {
        ("HTML", &["html", "htm"])
    };
    let picked = app
        .dialog()
        .file()
        .set_parent(&window)
        .set_file_name(&default_name)
        .add_filter(filter_label, filter_exts)
        .blocking_save_file();
    let target = match picked {
        Some(file_path) => file_path.into_path().map_err(|e| e.to_string())?,
        None => return Ok(None),
    };
    write_utf8_atomic(&target, &contents)?;
    Ok(Some(target.to_string_lossy().into_owned()))
}

#[tauri::command]
fn write_schedule_export_at_path(path: String, contents: String, extension: String) -> Result<(), String> {
    if contents.len() as u64 > MAX_HTML_BYTES {
        return Err("保存する内容が大きすぎます（上限 10 MB）".to_string());
    }
    let target = prepare_schedule_export_target(&path, &extension)?;
    write_utf8_atomic(&target, &contents)
}

#[tauri::command]
fn write_excel_export_at_path(
    path: String,
    payload: export_xlsx::ExcelExportPayload,
) -> Result<(), String> {
    let bytes = export_xlsx::write_excel_bytes(&payload)?;
    let target = prepare_excel_export_target(&path)?;
    write_bytes_atomic(&target, &bytes)
}

#[tauri::command]
async fn save_statuses_json(
    window: tauri::Window,
    app: tauri::AppHandle,
    contents: String,
    suggested_name: String,
) -> Result<Option<String>, String> {
    if contents.len() as u64 > MAX_MEMBERS_BYTES {
        return Err("保存する内容が大きすぎます（上限 2 MB）".to_string());
    }
    let default_name = sanitize_export_filename(&suggested_name, "json");
    let picked = app
        .dialog()
        .file()
        .set_parent(&window)
        .set_file_name(&default_name)
        .add_filter("JSON", &["json"])
        .blocking_save_file();
    let target = match picked {
        Some(file_path) => file_path.into_path().map_err(|e| e.to_string())?,
        None => return Ok(None),
    };
    write_utf8_atomic(&target, &contents)?;
    Ok(Some(target.to_string_lossy().into_owned()))
}

#[tauri::command]
async fn save_members_json(
    window: tauri::Window,
    app: tauri::AppHandle,
    contents: String,
    suggested_name: String,
) -> Result<Option<String>, String> {
    if contents.len() as u64 > MAX_MEMBERS_BYTES {
        return Err("保存する内容が大きすぎます（上限 2 MB）".to_string());
    }
    let default_name = sanitize_export_filename(&suggested_name, "json");
    let picked = app
        .dialog()
        .file()
        .set_parent(&window)
        .set_file_name(&default_name)
        .add_filter("JSON", &["json"])
        .blocking_save_file();
    let target = match picked {
        Some(file_path) => file_path.into_path().map_err(|e| e.to_string())?,
        None => return Ok(None),
    };
    write_utf8_atomic(&target, &contents)?;
    Ok(Some(target.to_string_lossy().into_owned()))
}

#[tauri::command]
async fn save_colors_json(
    window: tauri::Window,
    app: tauri::AppHandle,
    contents: String,
    suggested_name: String,
) -> Result<Option<String>, String> {
    if contents.len() as u64 > MAX_MEMBERS_BYTES {
        return Err("保存する内容が大きすぎます（上限 2 MB）".to_string());
    }
    let default_name = sanitize_export_filename(&suggested_name, "json");
    let picked = app
        .dialog()
        .file()
        .set_parent(&window)
        .set_file_name(&default_name)
        .add_filter("JSON", &["json"])
        .blocking_save_file();
    let target = match picked {
        Some(file_path) => file_path.into_path().map_err(|e| e.to_string())?,
        None => return Ok(None),
    };
    write_utf8_atomic(&target, &contents)?;
    Ok(Some(target.to_string_lossy().into_owned()))
}

fn broadcast_workspace_reload(app: &tauri::AppHandle, workspace_path: &str) -> Result<(), String> {
    let app_data = app_data_dir(app)?;
    let file = read_open_windows(&app_data)?;
    for entry in &file.windows {
        if entry.workspace_path.as_deref() == Some(workspace_path) {
            if let Some(window) = app.get_webview_window(&entry.label) {
                let ok = window.emit("workspace-reload", workspace_path).is_ok();
                eprintln!(
                    "[mcp-harness] h4_workspace_reload_emit: target_label={} workspace_path={workspace_path} emit_ok={ok} ts_ms={}",
                    entry.label,
                    harness_diag_log::ts_ms()
                );
            }
        }
    }
    Ok(())
}

#[tauri::command]
async fn save_field_extension_json(
    window: tauri::Window,
    app: tauri::AppHandle,
    contents: String,
    suggested_name: String,
) -> Result<Option<String>, String> {
    if contents.len() as u64 > MAX_MEMBERS_BYTES {
        return Err("保存する内容が大きすぎます（上限 2 MB）".to_string());
    }
    let default_name = sanitize_export_filename(&suggested_name, "json");
    let picked = app
        .dialog()
        .file()
        .set_parent(&window)
        .set_file_name(&default_name)
        .add_filter("JSON", &["json"])
        .blocking_save_file();
    let target = match picked {
        Some(file_path) => file_path.into_path().map_err(|e| e.to_string())?,
        None => return Ok(None),
    };
    write_utf8_atomic(&target, &contents)?;
    Ok(Some(target.to_string_lossy().into_owned()))
}

#[tauri::command]
fn write_field_extension_at_path(
    window: tauri::Window,
    app: tauri::AppHandle,
    path: String,
    contents: String,
    workspace_path: Option<String>,
) -> Result<(), String> {
    if contents.len() as u64 > MAX_MEMBERS_BYTES {
        return Err("保存する内容が大きすぎます（上限 2 MB）".to_string());
    }
    let workspace_path = workspace_path
        .as_deref()
        .map(str::trim)
        .filter(|value| !value.is_empty())
        .ok_or_else(|| "設定ファイルで開いていないため保存できません。".to_string())?;
    let app_data = app_data_dir(&app)?;
    let file = read_open_windows(&app_data)?;
    let label = window_label(&window);
    let entry = file
        .windows
        .iter()
        .find(|item| item.label == label)
        .ok_or_else(|| "ウィンドウの記録が見つかりません。".to_string())?;
    let bound_workspace = entry
        .workspace_path
        .as_deref()
        .ok_or_else(|| "設定ファイルで開いていないため保存できません。".to_string())?;
    if bound_workspace.trim() != workspace_path {
        return Err("保存先のパスが一致しません。ファイルを開き直してください。".to_string());
    }
    let workspace_file = PathBuf::from(workspace_path);
    let expected = workspace::read_workspace_editable_field_extension_path(&workspace_file)?
        .ok_or_else(|| "設定ファイルに編集用の拡張がありません。".to_string())?;
    let target = PathBuf::from(path.trim());
    if !target.is_absolute() {
        return Err("保存先のパスが不正です。".to_string());
    }
    if !is_json_path(&target) {
        return Err("JSON ファイル以外には保存できません".to_string());
    }
    if !workspace::paths_denote_same_file(&target, &expected) {
        return Err("保存先のパスが一致しません。ファイルを開き直してください。".to_string());
    }
    write_utf8_atomic(&target, &contents)?;
    broadcast_workspace_reload(&app, workspace_path)?;
    Ok(())
}

fn workspace_file_for_bound_window(
    window: &tauri::Window,
    app: &tauri::AppHandle,
    workspace_path: &str,
) -> Result<PathBuf, String> {
    let workspace_path = workspace_path.trim();
    if workspace_path.is_empty() {
        return Err("設定ファイルで開いていないため保存できません。".to_string());
    }
    let app_data = app_data_dir(app)?;
    let file = read_open_windows(&app_data)?;
    let label = window_label(window);
    let entry = file
        .windows
        .iter()
        .find(|item| item.label == label)
        .ok_or_else(|| "ウィンドウの記録が見つかりません。".to_string())?;
    let bound_workspace = entry
        .workspace_path
        .as_deref()
        .ok_or_else(|| "設定ファイルで開いていないため保存できません。".to_string())?;
    if bound_workspace.trim() != workspace_path {
        return Err("保存先のパスが一致しません。ファイルを開き直してください。".to_string());
    }
    Ok(PathBuf::from(workspace_path))
}

#[tauri::command]
fn create_workspace_editable_field_extension(
    window: tauri::Window,
    app: tauri::AppHandle,
    workspace_path: String,
    relative_file_name: String,
    contents: String,
) -> Result<(), String> {
    if contents.len() as u64 > MAX_MEMBERS_BYTES {
        return Err("保存する内容が大きすぎます（上限 2 MB）".to_string());
    }
    let workspace_file = workspace_file_for_bound_window(&window, &app, &workspace_path)?;
    let relative = relative_file_name.trim();
    if relative.is_empty()
        || relative.contains('/')
        || relative.contains('\\')
        || relative.contains("..")
    {
        return Err("ファイル名が不正です。".to_string());
    }
    if !is_json_path(Path::new(relative)) {
        return Err("JSON ファイル以外には保存できません".to_string());
    }
    if workspace::read_workspace_editable_field_extension_path(&workspace_file)?.is_some() {
        return Err("編集用の拡張は既にあります。".to_string());
    }
    let workspace_json = workspace::read_workspace_json_value(&workspace_file)?;
    if let Some(array) = workspace_json
        .get("fieldExtensions")
        .and_then(|entry| entry.as_array())
    {
        for item in array {
            if let Some(pinned) = item.as_str() {
                if pinned.trim() == relative {
                    return Err(
                        "ピン留めした拡張と同じファイルは編集用に使えません。".to_string(),
                    );
                }
            }
        }
    }
    let parent = workspace_file
        .parent()
        .ok_or_else(|| "設定ファイルのパスが不正です。".to_string())?;
    let target = parent.join(relative);
    if target.exists() {
        return Err("同じ名前のファイルが既にあります。".to_string());
    }
    write_utf8_atomic(&target, &contents)?;
    if let Err(error) =
        workspace::set_workspace_editable_field_extension_relative(&workspace_file, Some(relative))
    {
        let _ = std::fs::remove_file(&target);
        return Err(error);
    }
    broadcast_workspace_reload(&app, workspace_path.trim())?;
    Ok(())
}

#[tauri::command]
fn clear_workspace_editable_field_extension(
    window: tauri::Window,
    app: tauri::AppHandle,
    workspace_path: String,
) -> Result<(), String> {
    let workspace_file = workspace_file_for_bound_window(&window, &app, &workspace_path)?;
    workspace::set_workspace_editable_field_extension_relative(&workspace_file, None)?;
    broadcast_workspace_reload(&app, workspace_path.trim())?;
    Ok(())
}

#[tauri::command]
fn delete_workspace_editable_field_extension(
    window: tauri::Window,
    app: tauri::AppHandle,
    workspace_path: String,
) -> Result<(), String> {
    let workspace_file = workspace_file_for_bound_window(&window, &app, &workspace_path)?;
    let target = workspace::read_workspace_editable_field_extension_path(&workspace_file)?
        .ok_or_else(|| "編集用の拡張はありません。".to_string())?;
    workspace::set_workspace_editable_field_extension_relative(&workspace_file, None)?;
    let remove_result = std::fs::remove_file(&target);
    broadcast_workspace_reload(&app, workspace_path.trim())?;
    if let Err(error) = remove_result {
        return Err(format!("拡張ファイルを消せません: {}", error));
    }
    Ok(())
}

#[tauri::command]
fn write_statuses_at_path(
    window: tauri::Window,
    app: tauri::AppHandle,
    path: String,
    contents: String,
    workspace_path: Option<String>,
) -> Result<(), String> {
    if contents.len() as u64 > MAX_MEMBERS_BYTES {
        return Err("保存する内容が大きすぎます（上限 2 MB）".to_string());
    }
    let workspace_path = workspace_path
        .as_deref()
        .map(str::trim)
        .filter(|value| !value.is_empty())
        .ok_or_else(|| "設定ファイルで開いていないため保存できません。".to_string())?;
    let app_data = app_data_dir(&app)?;
    let file = read_open_windows(&app_data)?;
    let label = window_label(&window);
    let entry = file
        .windows
        .iter()
        .find(|item| item.label == label)
        .ok_or_else(|| "ウィンドウの記録が見つかりません。".to_string())?;
    let bound_workspace = entry
        .workspace_path
        .as_deref()
        .ok_or_else(|| "設定ファイルで開いていないため保存できません。".to_string())?;
    if bound_workspace.trim() != workspace_path {
        return Err("保存先のパスが一致しません。ファイルを開き直してください。".to_string());
    }
    let workspace_file = PathBuf::from(workspace_path);
    let expected = workspace::read_workspace_statuses_path(&workspace_file)?
        .ok_or_else(|| "設定ファイルに statuses がありません。".to_string())?;
    let target = PathBuf::from(path.trim());
    if !target.is_absolute() {
        return Err("保存先のパスが不正です。".to_string());
    }
    if !is_json_path(&target) {
        return Err("JSON ファイル以外には保存できません".to_string());
    }
    if !workspace::paths_denote_same_file(&target, &expected) {
        return Err("保存先のパスが一致しません。ファイルを開き直してください。".to_string());
    }
    write_utf8_atomic(&target, &contents)?;
    broadcast_workspace_reload(&app, workspace_path)?;
    Ok(())
}

#[tauri::command]
fn write_colors_at_path(
    window: tauri::Window,
    app: tauri::AppHandle,
    path: String,
    contents: String,
    workspace_path: Option<String>,
) -> Result<(), String> {
    if contents.len() as u64 > MAX_MEMBERS_BYTES {
        return Err("保存する内容が大きすぎます（上限 2 MB）".to_string());
    }
    let workspace_path = workspace_path
        .as_deref()
        .map(str::trim)
        .filter(|value| !value.is_empty())
        .ok_or_else(|| "設定ファイルで開いていないため保存できません。".to_string())?;
    let app_data = app_data_dir(&app)?;
    let file = read_open_windows(&app_data)?;
    let label = window_label(&window);
    let entry = file
        .windows
        .iter()
        .find(|item| item.label == label)
        .ok_or_else(|| "ウィンドウの記録が見つかりません。".to_string())?;
    let bound_workspace = entry
        .workspace_path
        .as_deref()
        .ok_or_else(|| "設定ファイルで開いていないため保存できません。".to_string())?;
    if bound_workspace.trim() != workspace_path {
        return Err("保存先のパスが一致しません。ファイルを開き直してください。".to_string());
    }
    let workspace_file = PathBuf::from(workspace_path);
    let expected = workspace::read_workspace_colors_path(&workspace_file)?
        .ok_or_else(|| "設定ファイルに colors がありません。".to_string())?;
    let target = PathBuf::from(path.trim());
    if !target.is_absolute() {
        return Err("保存先のパスが不正です。".to_string());
    }
    if !is_json_path(&target) {
        return Err("JSON ファイル以外には保存できません".to_string());
    }
    if !workspace::paths_denote_same_file(&target, &expected) {
        return Err("保存先のパスが一致しません。ファイルを開き直してください。".to_string());
    }
    write_utf8_atomic(&target, &contents)?;
    broadcast_workspace_reload(&app, workspace_path)?;
    Ok(())
}

#[tauri::command]
fn write_members_at_path(
    window: tauri::Window,
    app: tauri::AppHandle,
    path: String,
    contents: String,
    workspace_path: Option<String>,
) -> Result<(), String> {
    if contents.len() as u64 > MAX_MEMBERS_BYTES {
        return Err("保存する内容が大きすぎます（上限 2 MB）".to_string());
    }
    let workspace_path = workspace_path
        .as_deref()
        .map(str::trim)
        .filter(|value| !value.is_empty())
        .ok_or_else(|| "設定ファイルで開いていないため保存できません。".to_string())?;
    let app_data = app_data_dir(&app)?;
    let file = read_open_windows(&app_data)?;
    let label = window_label(&window);
    let entry = file
        .windows
        .iter()
        .find(|item| item.label == label)
        .ok_or_else(|| "ウィンドウの記録が見つかりません。".to_string())?;
    let bound_workspace = entry
        .workspace_path
        .as_deref()
        .ok_or_else(|| "設定ファイルで開いていないため保存できません。".to_string())?;
    if bound_workspace.trim() != workspace_path {
        return Err("保存先のパスが一致しません。ファイルを開き直してください。".to_string());
    }
    let workspace_file = PathBuf::from(workspace_path);
    let expected = workspace::read_workspace_members_path(&workspace_file)?
        .ok_or_else(|| "設定ファイルに members がありません。".to_string())?;
    let target = PathBuf::from(path.trim());
    if !target.is_absolute() {
        return Err("保存先のパスが不正です。".to_string());
    }
    if !is_json_path(&target) {
        return Err("JSON ファイル以外には保存できません".to_string());
    }
    if !workspace::paths_denote_same_file(&target, &expected) {
        return Err("保存先のパスが一致しません。ファイルを開き直してください。".to_string());
    }
    write_utf8_atomic(&target, &contents)?;
    broadcast_workspace_reload(&app, workspace_path)?;
    Ok(())
}

#[tauri::command]
fn create_workspace_colors_catalog(
    window: tauri::Window,
    app: tauri::AppHandle,
    workspace_path: String,
    relative_file_name: String,
    contents: String,
) -> Result<(), String> {
    if contents.len() as u64 > MAX_MEMBERS_BYTES {
        return Err("保存する内容が大きすぎます（上限 2 MB）".to_string());
    }
    let workspace_file = workspace_file_for_bound_window(&window, &app, &workspace_path)?;
    let relative = relative_file_name.trim();
    if relative.is_empty()
        || relative.contains('/')
        || relative.contains('\\')
        || relative.contains("..")
    {
        return Err("ファイル名が不正です。".to_string());
    }
    if !is_json_path(Path::new(relative)) {
        return Err("JSON ファイル以外には保存できません".to_string());
    }
    if workspace::read_workspace_colors_path(&workspace_file)?.is_some() {
        return Err("色の一覧は既にあります。".to_string());
    }
    let parent = workspace_file
        .parent()
        .ok_or_else(|| "設定ファイルのパスが不正です。".to_string())?;
    let target = parent.join(relative);
    if target.exists() {
        return Err("同じ名前のファイルが既にあります。".to_string());
    }
    write_utf8_atomic(&target, &contents)?;
    if let Err(error) = workspace::set_workspace_colors_relative(&workspace_file, Some(relative)) {
        let _ = std::fs::remove_file(&target);
        return Err(error);
    }
    broadcast_workspace_reload(&app, workspace_path.trim())?;
    Ok(())
}

#[tauri::command]
async fn save_excel_export(
    window: tauri::Window,
    app: tauri::AppHandle,
    payload: export_xlsx::ExcelExportPayload,
    suggested_name: String,
) -> Result<Option<String>, String> {
    let bytes = export_xlsx::write_excel_bytes(&payload)?;
    let default_name = sanitize_export_filename(&suggested_name, "xlsx");
    let picked = app
        .dialog()
        .file()
        .set_parent(&window)
        .set_file_name(&default_name)
        .add_filter("Excel", &["xlsx"])
        .blocking_save_file();
    let target = match picked {
        Some(file_path) => file_path.into_path().map_err(|e| e.to_string())?,
        None => return Ok(None),
    };
    write_bytes_atomic(&target, &bytes)?;
    Ok(Some(target.to_string_lossy().into_owned()))
}

fn write_bytes_atomic(target: &Path, bytes: &[u8]) -> Result<(), String> {
    let parent = target
        .parent()
        .ok_or_else(|| "保存先のパスが不正です。".to_string())?;
    fs::create_dir_all(parent).map_err(|e| e.to_string())?;
    let temp = target.with_extension("tmp");
    fs::write(&temp, bytes).map_err(|e| e.to_string())?;
    fs::rename(&temp, target).map_err(|e| e.to_string())?;
    Ok(())
}

#[derive(Serialize, Deserialize, Default)]
struct AppSettingsFile {
    #[serde(rename = "selectedMembersCatalogId", default)]
    selected_members_catalog_id: Option<String>,
    #[serde(rename = "calendarLabel", default)]
    calendar_label: Option<String>,
    #[serde(rename = "selectedStatusesCatalogId", default)]
    selected_statuses_catalog_id: Option<String>,
    #[serde(rename = "selectedColorsCatalogId", default)]
    selected_colors_catalog_id: Option<String>,
    #[serde(rename = "selectedFieldExtensionCatalogIds", default)]
    selected_field_extension_catalog_ids: Vec<String>,
}

#[derive(Serialize)]
struct MemberCatalogEntry {
    id: String,
    label: String,
}

#[derive(Serialize)]
struct MembersSettingsResult {
    #[serde(rename = "selectedCatalogId")]
    selected_catalog_id: Option<String>,
    catalogs: Vec<MemberCatalogEntry>,
}

pub(crate) fn app_data_dir(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    app.path()
        .app_data_dir()
        .map_err(|e| format!("アプリデータ領域を開けません: {}", e))
}

fn members_dir(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    let dir = app_data_dir(app)?.join("members");
    fs::create_dir_all(&dir).map_err(|e| format!("メンバーデータを準備できません: {}", e))?;
    Ok(dir)
}

fn statuses_dir(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    let dir = app_data_dir(app)?.join("statuses");
    fs::create_dir_all(&dir).map_err(|e| format!("ステータスデータを準備できません: {}", e))?;
    Ok(dir)
}

fn colors_dir(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    let dir = app_data_dir(app)?.join("colors");
    fs::create_dir_all(&dir).map_err(|e| format!("色の一覧データを準備できません: {}", e))?;
    Ok(dir)
}

fn field_extensions_dir(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    let dir = app_data_dir(app)?.join("field-extensions");
    fs::create_dir_all(&dir).map_err(|e| format!("拡張項目データを準備できません: {}", e))?;
    Ok(dir)
}

fn settings_path(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    Ok(app_data_dir(app)?.join("settings.json"))
}

fn read_settings(app: &tauri::AppHandle) -> Result<AppSettingsFile, String> {
    let path = settings_path(app)?;
    if !path.exists() {
        return Ok(AppSettingsFile::default());
    }
    let text = read_utf8(&path, MAX_SCHEDULE_BYTES)?;
    serde_json::from_str(&text).map_err(|_| "設定ファイルの形式が正しくありません".to_string())
}

fn write_settings(app: &tauri::AppHandle, settings: &AppSettingsFile) -> Result<(), String> {
    let path = settings_path(app)?;
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(|e| format!("設定を保存できません: {}", e))?;
    }
    let text = serde_json::to_string_pretty(settings)
        .map_err(|e| format!("設定を保存できません: {}", e))?;
    write_utf8_atomic(&path, &text)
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

fn list_catalog_entries(app: &tauri::AppHandle) -> Result<Vec<MemberCatalogEntry>, String> {
    list_catalog_entries_in(&members_dir(app)?)
}

fn list_catalog_entries_in(dir: &Path) -> Result<Vec<MemberCatalogEntry>, String> {
    let mut entries = Vec::new();
    for entry in fs::read_dir(dir).map_err(|e| format!("カタログ一覧を読めません: {}", e))?
    {
        let entry = entry.map_err(|e| format!("カタログ一覧を読めません: {}", e))?;
        let path = entry.path();
        if !path.is_file() {
            continue;
        }
        if path.extension().and_then(|ext| ext.to_str()) != Some("json") {
            continue;
        }
        let stem = path
            .file_stem()
            .and_then(|s| s.to_str())
            .unwrap_or("")
            .to_string();
        if stem.is_empty() {
            continue;
        }
        entries.push(MemberCatalogEntry {
            label: stem.clone(),
            id: stem,
        });
    }
    entries.sort_by(|a, b| a.id.cmp(&b.id));
    Ok(entries)
}

#[tauri::command]
fn get_members_settings(
    app: tauri::AppHandle,
    window: tauri::Window,
) -> Result<MembersSettingsResult, String> {
    let settings = read_settings(&app)?;
    let app_data = app_data_dir(&app)?;
    let file = read_open_windows(&app_data)?;
    let label = window_label(&window);
    let selected_catalog_id = match file.windows.iter().find(|entry| entry.label == label) {
        Some(entry) if entry.member_catalog_id.is_some() => {
            effective_catalog_id(&entry.member_catalog_id)
        }
        _ => settings.selected_members_catalog_id,
    };
    let catalogs = list_catalog_entries(&app)?;
    Ok(MembersSettingsResult {
        selected_catalog_id,
        catalogs,
    })
}

#[tauri::command]
fn read_member_catalog(
    app: tauri::AppHandle,
    catalog_id: String,
) -> Result<Option<String>, String> {
    let id = sanitize_catalog_id(&catalog_id)?;
    let path = members_dir(&app)?.join(format!("{}.json", id));
    if !path.exists() {
        return Ok(None);
    }
    Ok(Some(read_utf8(&path, MAX_MEMBERS_BYTES)?))
}

#[tauri::command]
fn import_member_catalog(
    app: tauri::AppHandle,
    catalog_id: String,
    contents: String,
    overwrite: bool,
) -> Result<(), String> {
    let id = sanitize_catalog_id(&catalog_id)?;
    if contents.len() as u64 > MAX_MEMBERS_BYTES {
        return Err("メンバーファイルが大きすぎます（上限 2 MB）".to_string());
    }
    let path = members_dir(&app)?.join(format!("{}.json", id));
    if path.exists() && !overwrite {
        return Err("同じ名前のカタログが既にあります".to_string());
    }
    write_utf8_atomic(&path, &contents)
}

#[tauri::command]
fn delete_member_catalog(app: tauri::AppHandle, catalog_id: String) -> Result<(), String> {
    let id = sanitize_catalog_id(&catalog_id)?;
    let path = members_dir(&app)?.join(format!("{}.json", id));
    if path.exists() {
        fs::remove_file(&path).map_err(|e| format!("カタログを削除できません: {}", e))?;
    }
    let mut settings = read_settings(&app)?;
    if settings.selected_members_catalog_id.as_deref() == Some(id.as_str()) {
        settings.selected_members_catalog_id = None;
        write_settings(&app, &settings)?;
    }
    let app_data = app_data_dir(&app)?;
    update_open_windows_file(&app_data, |file| {
        clear_deleted_member_catalog_from_entries(file, &id);
        Ok(())
    })?;
    Ok(())
}

#[tauri::command]
fn set_selected_member_catalog(
    app: tauri::AppHandle,
    window: tauri::Window,
    catalog_id: Option<String>,
) -> Result<(), String> {
    let sanitized = match catalog_id {
        None => None,
        Some(id) => Some(sanitize_catalog_id(&id)?),
    };
    let label = window_label(&window);
    update_member_catalog_for_label(&app_data_dir(&app)?, &label, sanitized)
}

#[tauri::command(rename = "adopt_member_catalog_if_plain_unset")]
fn adopt_member_catalog_if_plain_unset_cmd(
    app: tauri::AppHandle,
    window: tauri::Window,
    catalog_id: String,
) -> Result<(), String> {
    let id = sanitize_catalog_id(&catalog_id)?;
    let label = window_label(&window);
    adopt_member_catalog_if_plain_unset(&app_data_dir(&app)?, &label, &id)
}

#[derive(Serialize)]
struct FieldExtensionsSettingsResult {
    #[serde(rename = "selectedCatalogIds")]
    selected_catalog_ids: Vec<String>,
    catalogs: Vec<MemberCatalogEntry>,
}

#[tauri::command]
fn get_field_extensions_settings(
    app: tauri::AppHandle,
    window: tauri::Window,
) -> Result<FieldExtensionsSettingsResult, String> {
    let settings = read_settings(&app)?;
    let app_data = app_data_dir(&app)?;
    let file = read_open_windows(&app_data)?;
    let label = window_label(&window);
    let selected_catalog_ids = match file.windows.iter().find(|entry| entry.label == label) {
        Some(entry) if entry.field_extension_catalog_ids.is_some() => {
            effective_field_extension_catalog_ids(&entry.field_extension_catalog_ids)
        }
        _ => settings.selected_field_extension_catalog_ids,
    };
    let catalogs = list_catalog_entries_in(&field_extensions_dir(&app)?)?;
    Ok(FieldExtensionsSettingsResult {
        selected_catalog_ids,
        catalogs,
    })
}

#[tauri::command]
fn read_field_extension_catalog(
    app: tauri::AppHandle,
    catalog_id: String,
) -> Result<Option<String>, String> {
    let id = sanitize_catalog_id(&catalog_id)?;
    let path = field_extensions_dir(&app)?.join(format!("{}.json", id));
    if !path.exists() {
        return Ok(None);
    }
    Ok(Some(read_utf8(&path, MAX_MEMBERS_BYTES)?))
}

#[tauri::command]
fn import_field_extension_catalog(
    app: tauri::AppHandle,
    catalog_id: String,
    contents: String,
    overwrite: bool,
) -> Result<(), String> {
    let id = sanitize_catalog_id(&catalog_id)?;
    if contents.len() as u64 > MAX_MEMBERS_BYTES {
        return Err("拡張項目ファイルが大きすぎます（上限 2 MB）".to_string());
    }
    let path = field_extensions_dir(&app)?.join(format!("{}.json", id));
    if path.exists() && !overwrite {
        return Err("同じ名前のカタログが既にあります".to_string());
    }
    write_utf8_atomic(&path, &contents)
}

#[tauri::command]
fn delete_field_extension_catalog(
    app: tauri::AppHandle,
    catalog_id: String,
) -> Result<(), String> {
    let id = sanitize_catalog_id(&catalog_id)?;
    let path = field_extensions_dir(&app)?.join(format!("{}.json", id));
    if path.exists() {
        fs::remove_file(&path).map_err(|e| format!("カタログを削除できません: {}", e))?;
    }
    let mut settings = read_settings(&app)?;
    settings
        .selected_field_extension_catalog_ids
        .retain(|entry| entry != &id);
    write_settings(&app, &settings)?;
    let app_data = app_data_dir(&app)?;
    update_open_windows_file(&app_data, |file| {
        clear_deleted_field_extension_from_entries(file, &id);
        Ok(())
    })?;
    Ok(())
}

#[tauri::command]
fn set_selected_field_extension_catalogs(
    app: tauri::AppHandle,
    window: tauri::Window,
    catalog_ids: Vec<String>,
) -> Result<(), String> {
    let mut sanitized = Vec::new();
    for id in catalog_ids {
        sanitized.push(sanitize_catalog_id(&id)?);
    }
    let label = window_label(&window);
    update_field_extension_catalogs_for_label(&app_data_dir(&app)?, &label, sanitized)
}

#[tauri::command]
fn get_statuses_settings(
    app: tauri::AppHandle,
    window: tauri::Window,
) -> Result<MembersSettingsResult, String> {
    let settings = read_settings(&app)?;
    let app_data = app_data_dir(&app)?;
    let file = read_open_windows(&app_data)?;
    let label = window_label(&window);
    let selected_catalog_id = match file.windows.iter().find(|entry| entry.label == label) {
        Some(entry) if entry.status_catalog_id.is_some() => {
            effective_catalog_id(&entry.status_catalog_id)
        }
        _ => settings.selected_statuses_catalog_id,
    };
    let catalogs = list_catalog_entries_in(&statuses_dir(&app)?)?;
    Ok(MembersSettingsResult {
        selected_catalog_id,
        catalogs,
    })
}

#[tauri::command]
fn read_status_catalog(
    app: tauri::AppHandle,
    catalog_id: String,
) -> Result<Option<String>, String> {
    let id = sanitize_catalog_id(&catalog_id)?;
    let path = statuses_dir(&app)?.join(format!("{}.json", id));
    if !path.exists() {
        return Ok(None);
    }
    Ok(Some(read_utf8(&path, MAX_MEMBERS_BYTES)?))
}

#[tauri::command]
fn import_status_catalog(
    app: tauri::AppHandle,
    catalog_id: String,
    contents: String,
    overwrite: bool,
) -> Result<(), String> {
    let id = sanitize_catalog_id(&catalog_id)?;
    if contents.len() as u64 > MAX_MEMBERS_BYTES {
        return Err("ステータスファイルが大きすぎます（上限 2 MB）".to_string());
    }
    let path = statuses_dir(&app)?.join(format!("{}.json", id));
    if path.exists() && !overwrite {
        return Err("同じ名前のカタログが既にあります".to_string());
    }
    write_utf8_atomic(&path, &contents)
}

#[tauri::command]
fn delete_status_catalog(app: tauri::AppHandle, catalog_id: String) -> Result<(), String> {
    let id = sanitize_catalog_id(&catalog_id)?;
    let path = statuses_dir(&app)?.join(format!("{}.json", id));
    if path.exists() {
        fs::remove_file(&path).map_err(|e| format!("カタログを削除できません: {}", e))?;
    }
    let mut settings = read_settings(&app)?;
    if settings.selected_statuses_catalog_id.as_deref() == Some(id.as_str()) {
        settings.selected_statuses_catalog_id = None;
        write_settings(&app, &settings)?;
    }
    let app_data = app_data_dir(&app)?;
    update_open_windows_file(&app_data, |file| {
        clear_deleted_status_catalog_from_entries(file, &id);
        Ok(())
    })?;
    Ok(())
}

#[tauri::command]
fn set_selected_status_catalog(
    app: tauri::AppHandle,
    window: tauri::Window,
    catalog_id: Option<String>,
) -> Result<(), String> {
    let sanitized = match catalog_id {
        None => None,
        Some(id) => Some(sanitize_catalog_id(&id)?),
    };
    let label = window_label(&window);
    update_status_catalog_for_label(&app_data_dir(&app)?, &label, sanitized)
}

#[tauri::command]
fn get_colors_settings(
    app: tauri::AppHandle,
    window: tauri::Window,
) -> Result<MembersSettingsResult, String> {
    let settings = read_settings(&app)?;
    let app_data = app_data_dir(&app)?;
    let file = read_open_windows(&app_data)?;
    let label = window_label(&window);
    let selected_catalog_id = match file.windows.iter().find(|entry| entry.label == label) {
        Some(entry) if entry.color_catalog_id.is_some() => {
            effective_catalog_id(&entry.color_catalog_id)
        }
        _ => settings.selected_colors_catalog_id,
    };
    let catalogs = list_catalog_entries_in(&colors_dir(&app)?)?;
    Ok(MembersSettingsResult {
        selected_catalog_id,
        catalogs,
    })
}

#[tauri::command]
fn read_color_catalog(
    app: tauri::AppHandle,
    catalog_id: String,
) -> Result<Option<String>, String> {
    let id = sanitize_catalog_id(&catalog_id)?;
    let path = colors_dir(&app)?.join(format!("{}.json", id));
    if !path.exists() {
        return Ok(None);
    }
    Ok(Some(read_utf8(&path, MAX_MEMBERS_BYTES)?))
}

#[tauri::command]
fn import_color_catalog(
    app: tauri::AppHandle,
    catalog_id: String,
    contents: String,
    overwrite: bool,
) -> Result<(), String> {
    let id = sanitize_catalog_id(&catalog_id)?;
    if contents.len() as u64 > MAX_MEMBERS_BYTES {
        return Err("色の一覧ファイルが大きすぎます（上限 2 MB）".to_string());
    }
    let path = colors_dir(&app)?.join(format!("{}.json", id));
    if path.exists() && !overwrite {
        return Err("同じ名前のカタログが既にあります".to_string());
    }
    write_utf8_atomic(&path, &contents)
}

#[tauri::command]
fn delete_color_catalog(app: tauri::AppHandle, catalog_id: String) -> Result<(), String> {
    let id = sanitize_catalog_id(&catalog_id)?;
    let path = colors_dir(&app)?.join(format!("{}.json", id));
    if path.exists() {
        fs::remove_file(&path).map_err(|e| format!("カタログを削除できません: {}", e))?;
    }
    let mut settings = read_settings(&app)?;
    if settings.selected_colors_catalog_id.as_deref() == Some(id.as_str()) {
        settings.selected_colors_catalog_id = None;
        write_settings(&app, &settings)?;
    }
    let app_data = app_data_dir(&app)?;
    update_open_windows_file(&app_data, |file| {
        clear_deleted_color_catalog_from_entries(file, &id);
        Ok(())
    })?;
    Ok(())
}

#[tauri::command]
fn set_selected_color_catalog(
    app: tauri::AppHandle,
    window: tauri::Window,
    catalog_id: Option<String>,
) -> Result<(), String> {
    let sanitized = match catalog_id {
        None => None,
        Some(id) => Some(sanitize_catalog_id(&id)?),
    };
    let label = window_label(&window);
    update_color_catalog_for_label(&app_data_dir(&app)?, &label, sanitized)
}

fn calendars_dir(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    Ok(app_data_dir(app)?.join("calendars"))
}


#[tauri::command]
fn read_schedule_recovery(
    app: tauri::AppHandle,
    window: tauri::Window,
    state: State<'_, Mutex<ScheduleFileStates>>,
    path: Option<String>,
) -> Result<Option<String>, String> {
    let schedule_path = match path {
        Some(value) => value,
        None => {
            let label = window_label(&window);
            let guard = state.lock().expect("schedule file states");
            guard
                .by_label
                .get(&label)
                .and_then(|entry| entry.path.as_ref())
                .map(|p| p.to_string_lossy().into_owned())
                .ok_or_else(|| "開いているファイルがありません".to_string())?
        }
    };
    read_recovery_for_label(&app_data_dir(&app)?, &schedule_path, &window_label(&window))
}

#[tauri::command]
fn write_schedule_recovery(
    app: tauri::AppHandle,
    window: tauri::Window,
    _session: State<'_, Mutex<WindowSessionState>>,
    states: State<'_, Mutex<ScheduleFileStates>>,
    contents: String,
) -> Result<(), String> {
    let value: serde_json::Value = serde_json::from_str(&contents)
        .map_err(|_| "復旧用の控えの形式が正しくありません。".to_string())?;
    let path = value
        .get("path")
        .and_then(|value| value.as_str())
        .ok_or_else(|| "復旧用の控えの形式が正しくありません。".to_string())?;
    let label = window_label(&window);
    let states_guard = states.lock().expect("schedule file states");
    let open_path = states_guard
        .by_label
        .get(&label)
        .and_then(|state| state.path.as_ref())
        .map(|open| schedule_path_text(open));
    drop(states_guard);
    if open_path.as_deref() != Some(path) {
        return Ok(());
    }
    write_recovery_for_label(&app_data_dir(&app)?, path, &label, &contents)
}

#[tauri::command]
fn delete_schedule_recovery(
    app: tauri::AppHandle,
    window: tauri::Window,
    _session: State<'_, Mutex<WindowSessionState>>,
    _states: State<'_, Mutex<ScheduleFileStates>>,
    path: String,
) -> Result<(), String> {
    let label = window_label(&window);
    delete_recovery_for_label(&app_data_dir(&app)?, &path, &label)
}

#[tauri::command]
fn release_schedule_recovery(
    app: tauri::AppHandle,
    window: tauri::Window,
    states: State<'_, Mutex<ScheduleFileStates>>,
    path: String,
) -> Result<(), String> {
    let label = window_label(&window);
    let others = {
        let guard = states.lock().expect("schedule file states");
        other_windows_with_path(&guard, &label, &path)
    };
    delete_recovery_for_label(&app_data_dir(&app)?, &path, &label)?;
    if others == 0 {
        return Ok(());
    }
    let payload = RecoveryReconcilePayload { path };
    for (other, webview) in app.webview_windows() {
        if other != label {
            let _ = webview.emit("schedule-filter-reconcile", &payload);
        }
    }
    Ok(())
}

#[tauri::command]
fn read_schedule_filter(
    app: tauri::AppHandle,
    window: tauri::Window,
    state: State<'_, Mutex<ScheduleFileStates>>,
    path: Option<String>,
) -> Result<Option<String>, String> {
    let schedule_path = match path {
        Some(value) => value,
        None => {
            let label = window_label(&window);
            let guard = state.lock().expect("schedule file states");
            guard
                .by_label
                .get(&label)
                .and_then(|entry| entry.path.as_ref())
                .map(|p| p.to_string_lossy().into_owned())
                .ok_or_else(|| "開いているファイルがありません".to_string())?
        }
    };
    read_filter_for_window_label(&app_data_dir(&app)?, &window_label(&window), &schedule_path)
}

#[tauri::command]
fn write_schedule_filter(
    app: tauri::AppHandle,
    window: tauri::Window,
    _session: State<'_, Mutex<WindowSessionState>>,
    _states: State<'_, Mutex<ScheduleFileStates>>,
    contents: String,
) -> Result<(), String> {
    let value: serde_json::Value = serde_json::from_str(&contents)
        .map_err(|_| "絞り込みの記録の形式が正しくありません。".to_string())?;
    let path = value
        .get("path")
        .and_then(|value| value.as_str())
        .ok_or_else(|| "絞り込みの記録の形式が正しくありません。".to_string())?;
    let label = window_label(&window);
    let app_data = app_data_dir(&app)?;
    let result = write_filter_for_window_label(&app_data, &label, path, &contents);
    if result.is_ok() {
        eprintln!(
            "[mcp-harness] h4_filter_write: label={label} wrote=true ts_ms={}",
            harness_diag_log::ts_ms()
        );
    }
    result
}

#[tauri::command]
fn delete_schedule_filter(
    app: tauri::AppHandle,
    window: tauri::Window,
    _session: State<'_, Mutex<WindowSessionState>>,
    _states: State<'_, Mutex<ScheduleFileStates>>,
    path: String,
) -> Result<(), String> {
    let label = window_label(&window);
    let _ = path;
    let result = clear_filter_for_window_label(&app_data_dir(&app)?, &label);
    if result.is_ok() {
        eprintln!(
            "[mcp-harness] h4_filter_delete: label={label} deleted=true ts_ms={}",
            harness_diag_log::ts_ms()
        );
    }
    result
}

#[tauri::command]
fn read_window_ui_state(
    app: tauri::AppHandle,
    window: tauri::Window,
) -> Result<window_session::WindowUiStateRead, String> {
    window_session::read_window_ui_for_label(&app_data_dir(&app)?, &window_label(&window))
}

#[tauri::command]
fn write_window_ui_state(
    app: tauri::AppHandle,
    window: tauri::Window,
    state: window_session::WindowUiStateWrite,
) -> Result<(), String> {
    window_session::write_window_ui_for_label(
        &app_data_dir(&app)?,
        &window_label(&window),
        &state,
    )
}

#[tauri::command]
fn migrate_window_display(
    app: tauri::AppHandle,
    snapshot: window_session::WindowDisplayMigrationSnapshot,
) -> Result<(), String> {
    window_session::migrate_window_display(&app_data_dir(&app)?, &snapshot)
}

#[tauri::command]
fn read_window_display_state(
    app: tauri::AppHandle,
    window: tauri::Window,
) -> Result<window_session::WindowDisplayStateRead, String> {
    window_session::read_window_display_for_label(
        &app_data_dir(&app)?,
        &window_label(&window),
    )
}

#[tauri::command]
fn write_window_display_state(
    app: tauri::AppHandle,
    window: tauri::Window,
    state: window_session::WindowDisplayStateWrite,
) -> Result<(), String> {
    window_session::write_window_display_for_label(
        &app_data_dir(&app)?,
        &window_label(&window),
        &state,
    )
}

#[tauri::command]
fn recovery_live_action(
    window: tauri::Window,
    _session: State<'_, Mutex<WindowSessionState>>,
    states: State<'_, Mutex<ScheduleFileStates>>,
    dirty: bool,
) -> Result<String, String> {
    let label = window_label(&window);
    let states_guard = states.lock().expect("schedule file states");
    let has_path = states_guard
        .by_label
        .get(&label)
        .and_then(|state| state.path.as_ref())
        .is_some();
    if !has_path {
        return Ok(window_session::RecoveryPersist::Skip.as_str().to_string());
    }
    let action = recovery_live_persist(dirty);
    eprintln!(
        "[mcp-harness] h4_recovery_live_action: label={label} dirty={dirty} action={} ts_ms={}",
        action.as_str(),
        harness_diag_log::ts_ms()
    );
    Ok(action.as_str().to_string())
}

#[tauri::command]
fn recovery_close_action(
    window: tauri::Window,
    session: State<'_, Mutex<WindowSessionState>>,
    states: State<'_, Mutex<ScheduleFileStates>>,
    dirty: bool,
) -> Result<String, String> {
    let label = window_label(&window);
    let session_guard = session.lock().expect("window session");
    let states_guard = states.lock().expect("schedule file states");
    let path = states_guard
        .by_label
        .get(&label)
        .and_then(|state| state.path.as_ref())
        .map(|path| schedule_path_text(path));
    let Some(path) = path else {
        return Ok(window_session::RecoveryPersist::Skip.as_str().to_string());
    };
    let others = other_windows_with_path(&states_guard, &label, &path);
    let quit_equivalent = session_quit_equivalent_close(&session_guard);
    let action = recovery_close_persist(others, dirty, quit_equivalent);
    eprintln!(
        "[mcp-harness] h4_recovery_close_action: label={label} dirty={dirty} others={others} \
         quit_equivalent={quit_equivalent} action={} ts_ms={}",
        action.as_str(),
        harness_diag_log::ts_ms()
    );
    Ok(action.as_str().to_string())
}

#[tauri::command]
fn window_close_quit_equivalent(
    session: State<'_, Mutex<WindowSessionState>>,
) -> Result<bool, String> {
    let guard = session.lock().expect("window session");
    Ok(session_quit_equivalent_close(&guard))
}

#[tauri::command]
fn enqueue_external_schedule_paths(
    session: &Mutex<WindowSessionState>,
    paths: Vec<String>,
) {
    if paths.is_empty() {
        eprintln!(
            "[mcp-harness] h4_second_instance_enqueue: paths=[] skipped=empty ts_ms={}",
            harness_diag_log::ts_ms()
        );
        return;
    }
    eprintln!(
        "[mcp-harness] h4_second_instance_enqueue: paths={paths:?} ts_ms={}",
        harness_diag_log::ts_ms()
    );
    let mut guard = session.lock().expect("window session");
    guard.external_drop_queue.enqueue(paths);
}

fn try_dispatch_external_schedule_drop(
    app: &tauri::AppHandle,
    session: &Mutex<WindowSessionState>,
) {
    let app_data = match app_data_dir(app) {
        Ok(dir) => dir,
        Err(err) => {
            eprintln!(
                "[mcp-harness] h4_external_drop_dispatch: skipped=app_data_err err={err} ts_ms={}",
                harness_diag_log::ts_ms()
            );
            return;
        }
    };
    let (batch, focused_label) = {
        let guard = session.lock().expect("window session");
        if !all_windows_startup_settled(app, &guard.startup_settled_labels) {
            eprintln!(
                "[mcp-harness] h4_external_drop_dispatch: skipped=startup_not_settled ts_ms={}",
                harness_diag_log::ts_ms()
            );
            return;
        }
        if !all_windows_external_drop_ready(app, &guard.external_drop_ready_labels) {
            eprintln!(
                "[mcp-harness] h4_external_drop_dispatch: skipped=external_drop_not_ready ts_ms={}",
                harness_diag_log::ts_ms()
            );
            return;
        }
        let batch = guard.external_drop_queue.peek().map(|paths| paths.to_vec());
        let focused_label = read_open_windows(&app_data)
            .map(|file| file.focused_label)
            .unwrap_or_else(|_| "main".to_string());
        (batch, focused_label)
    };
    if let Some(paths) = batch {
        let target_label = if app.get_webview_window(&focused_label).is_some() {
            focused_label.clone()
        } else {
            "main".to_string()
        };
        let paths_log = paths.clone();
        if app.get_webview_window(&target_label).is_some() {
            let emit_ok = app
                .emit_to(
                    EventTarget::window(&target_label),
                    "schedule-external-drop",
                    paths,
                )
                .is_ok();
            eprintln!(
                "[mcp-harness] h4_external_drop_dispatch: focused_label={focused_label} paths={paths_log:?} \
                 target={target_label} emit_ok={emit_ok} ts_ms={}",
                harness_diag_log::ts_ms()
            );
        } else {
            eprintln!(
                "[mcp-harness] h4_external_drop_dispatch: focused_label={focused_label} paths={paths_log:?} \
                 target=(none) emit_ok=false ts_ms={}",
                harness_diag_log::ts_ms()
            );
        }
    } else {
        eprintln!(
            "[mcp-harness] h4_external_drop_dispatch: skipped=empty_queue ts_ms={}",
            harness_diag_log::ts_ms()
        );
    }
}

#[tauri::command]
fn forward_schedule_external_drop(
    app: tauri::AppHandle,
    target_label: String,
    paths: Vec<String>,
) -> Result<(), String> {
    if app.get_webview_window(&target_label).is_none() {
        return Err("ウィンドウが見つかりません。".to_string());
    }
    app.emit_to(
        EventTarget::window(&target_label),
        "schedule-external-drop-target",
        paths,
    )
    .map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
fn ack_external_schedule_drop(
    app: tauri::AppHandle,
    session: State<'_, Mutex<WindowSessionState>>,
) -> Result<(), String> {
    {
        let mut guard = session.lock().expect("window session");
        guard.external_drop_queue.pop_front();
    }
    try_dispatch_external_schedule_drop(&app, session.inner());
    Ok(())
}

#[derive(Serialize)]
struct OpenWindowsSnapshot {
    #[serde(rename = "focusedLabel")]
    focused_label: String,
    windows: Vec<OpenWindowEntry>,
    #[serde(rename = "focusOrder")]
    focus_order: Vec<String>,
}

#[tauri::command]
fn read_open_windows_snapshot(
    app: tauri::AppHandle,
    session: State<'_, Mutex<WindowSessionState>>,
) -> Result<OpenWindowsSnapshot, String> {
    let app_data = app_data_dir(&app)?;
    let file = read_open_windows(&app_data)?;
    let focus_order = session.lock().expect("window session").focus_order.clone();
    Ok(OpenWindowsSnapshot {
        focused_label: file.focused_label,
        windows: file.windows,
        focus_order,
    })
}

#[tauri::command]
fn read_recent_files(app: tauri::AppHandle) -> Result<recent_files::RecentFilesStore, String> {
    let app_data = app_data_dir(&app)?;
    Ok(recent_files::read_recent_files(&app_data))
}

#[tauri::command]
fn record_recent_files(
    app: tauri::AppHandle,
    expected: recent_files::RecentFilesStore,
    next: recent_files::RecentFilesStore,
) -> Result<recent_files::RecentFilesStore, String> {
    let app_data = app_data_dir(&app)?;
    recent_files::record_recent_files(&app_data, expected, next)
}

#[tauri::command]
fn clear_recent_files(app: tauri::AppHandle) -> Result<recent_files::RecentFilesStore, String> {
    let app_data = app_data_dir(&app)?;
    recent_files::clear_recent_files(&app_data)
}

#[tauri::command]
fn read_dropped_schedule_file(path: String) -> Result<String, String> {
    let path_buf = PathBuf::from(&path);
    if !path_buf.is_file() {
        return Err(SCHEDULE_FILE_NOT_FOUND.to_string());
    }
    read_utf8(&path_buf, MAX_SCHEDULE_BYTES)
}

#[tauri::command]
fn read_schedule_file_at_path(app: tauri::AppHandle, path: String) -> Result<String, String> {
    let app_data = app_data_dir(&app)?;
    if !any_recovery_exists_for_path(&app_data, &path)? {
        return Err("復旧用の控えがありません。".to_string());
    }
    let path_buf = PathBuf::from(&path);
    if !path_buf.is_file() {
        return Err(SCHEDULE_FILE_NOT_FOUND.to_string());
    }
    read_utf8(&path_buf, MAX_SCHEDULE_BYTES)
}

#[derive(Serialize)]
struct LastScheduleRead {
    path: String,
    contents: Option<String>,
    error: Option<String>,
}

#[tauri::command]
fn read_window_startup(
    app: tauri::AppHandle,
    window: tauri::Window,
) -> Result<WindowStartupRead, String> {
    let label = window_label(&window);
    harness_diag_log::trace_cmd_begin("read_window_startup", &format!("label={label}"));
    match window_session::read_window_startup(&app_data_dir(&app)?, &label) {
        Ok(read) => {
            harness_diag_log::trace_cmd_end(
                "read_window_startup",
                true,
                &format!(
                    "path={:?} workspace={:?} sample={} error={:?} draft_len={}",
                    read.path,
                    read.workspace_path,
                    read.sample,
                    read.error,
                    read.draft_text.as_ref().map(|t| t.len()).unwrap_or(0)
                ),
            );
            Ok(read)
        }
        Err(err) => {
            harness_diag_log::trace_cmd_end("read_window_startup", false, &err);
            Err(err)
        }
    }
}

#[tauri::command]
fn read_last_schedule_file(
    app: tauri::AppHandle,
    window: tauri::Window,
) -> Result<Option<LastScheduleRead>, String> {
    let startup =
        window_session::read_window_startup(&app_data_dir(&app)?, &window_label(&window))?;
    if startup.sample && startup.path.is_none() {
        return Ok(None);
    }
    let Some(path) = startup.path else {
        return Ok(None);
    };
    Ok(Some(LastScheduleRead {
        path,
        contents: startup.contents,
        error: startup.error,
    }))
}

#[tauri::command]
fn clear_last_schedule_path(app: tauri::AppHandle, window: tauri::Window) -> Result<(), String> {
    let label = window_label(&window);
    let app_data = app_data_dir(&app)?;
    upsert_window_path(&app_data, &label, None, None, true)?;
    Ok(())
}

#[derive(Clone, Serialize)]
struct PendingScheduleWindowOpen {
    label: String,
    path: String,
    contents: String,
    #[serde(rename = "workspacePath")]
    workspace_path: Option<String>,
}

#[tauri::command]
fn take_pending_schedule_window_open(
    window: tauri::Window,
    session: State<'_, Mutex<WindowSessionState>>,
) -> Result<Option<PendingScheduleWindowOpen>, String> {
    let label = window_label(&window);
    let guard = session.lock().expect("window session");
    Ok(
        window_session::peek_pending_open(&guard, &label).map(|pending| PendingScheduleWindowOpen {
            label: label.clone(),
            path: pending.path,
            contents: pending.contents,
            workspace_path: pending.workspace_path,
        }),
    )
}

#[tauri::command]
fn ack_pending_schedule_window_open(
    window: tauri::Window,
    session: State<'_, Mutex<WindowSessionState>>,
) -> Result<(), String> {
    let label = window_label(&window);
    let mut guard = session.lock().expect("window session");
    window_session::ack_pending_open(&mut guard, &label);
    Ok(())
}

#[tauri::command]
fn record_pending_workspace_startup_stage(
    window: tauri::Window,
    app: tauri::AppHandle,
    stage: String,
) -> Result<(), String> {
    if stage != window_session::PENDING_STARTUP_STAGE_WORKSPACE_FAILED {
        return Err("不正なステージです。".to_string());
    }
    let app_data = app_data_dir(&app)?;
    window_session::append_pending_startup_stage(
        &app_data,
        &window_label(&window),
        &stage,
    )
}

#[derive(Deserialize)]
struct OpenNewWindowDiagnosticRecord {
    #[serde(rename = "requestId")]
    request_id: String,
    phase: String,
    origin: String,
    #[serde(rename = "windowLabel", default)]
    window_label: Option<String>,
    #[serde(rename = "handlerLabel", default)]
    handler_label: Option<String>,
    #[serde(default)]
    sequence: Option<u8>,
}

#[tauri::command]
fn record_open_new_window_diagnostic(
    app: tauri::AppHandle,
    record: OpenNewWindowDiagnosticRecord,
) -> Result<(), String> {
    let Ok(app_data) = app_data_dir(&app) else {
        return Ok(());
    };
    open_new_window_diagnostic::try_append_open_new_window_diagnostic(
        &app_data,
        &open_new_window_diagnostic::OpenNewWindowDiagnosticInput {
            request_id: record.request_id,
            phase: record.phase,
            origin: record.origin,
            window_label: record.window_label,
            handler_label: record.handler_label,
            sequence: record.sequence,
        },
    );
    Ok(())
}

#[tauri::command]
async fn create_schedule_window(
    app: tauri::AppHandle,
    session: State<'_, Mutex<WindowSessionState>>,
    _states: State<'_, Mutex<ScheduleFileStates>>,
    path: String,
    contents: String,
    workspace_path: Option<String>,
) -> Result<String, String> {
    eprintln!(
        "[mcp-harness] h4_create_schedule_window: path={path} contents_len={} workspace_path={workspace_path:?} ts_ms={}",
        contents.len(),
        harness_diag_log::ts_ms()
    );
    if contents.len() as u64 > MAX_SCHEDULE_BYTES {
        return Err("ファイルが大きすぎます（上限 10 MB）".to_string());
    }
    let app_data = app_data_dir(&app)?;
    let label = loop {
        let candidate = {
            let mut guard = session.lock().expect("window session");
            reserve_next_schedule_window_open(
                &app,
                &mut guard,
                path.clone(),
                contents.clone(),
                workspace_path.clone(),
            )?
        };
        match window_session::create_schedule_webview_on_main_thread(
            &app,
            &candidate,
            "schedule-viewer",
        ) {
            Ok(()) => {
                if let Err(error) = upsert_window_path(&app_data, &candidate, None, None, true) {
                    let mut guard = session.lock().expect("window session");
                    let _ = take_pending_open(&mut guard, &candidate);
                    forget_window_focus(&mut guard, &candidate);
                    if let Some(window) = app.get_webview_window(&candidate) {
                        let _ = window.close();
                    }
                    return Err(error);
                }
                let emit_app = app.clone();
                let emit_label = candidate.clone();
                let emit_payload = PendingScheduleWindowOpen {
                    label: candidate.clone(),
                    path: path.clone(),
                    contents: contents.clone(),
                    workspace_path: workspace_path.clone(),
                };
                std::thread::spawn(move || {
                    std::thread::sleep(std::time::Duration::from_millis(800));
                    let app_for_main = emit_app.clone();
                    let label_for_main = emit_label.clone();
                    let payload = emit_payload.clone();
                    let _ = emit_app.run_on_main_thread(move || {
                        let _ = app_for_main.emit_to(
                            EventTarget::webview_window(label_for_main),
                            "schedule-pending-open",
                            payload,
                        );
                    });
                });
                break candidate;
            }
            Err(error) if error.contains("同じウィンドウが既に開いています") => {
                let mut guard = session.lock().expect("window session");
                let _ = take_pending_open(&mut guard, &candidate);
                forget_window_focus(&mut guard, &candidate);
                continue;
            }
            Err(error) => {
                eprintln!(
                    "[mcp-harness] h4_create_schedule_window: failed label={candidate} err={error} ts_ms={}",
                    harness_diag_log::ts_ms()
                );
                let mut guard = session.lock().expect("window session");
                let _ = take_pending_open(&mut guard, &candidate);
                forget_window_focus(&mut guard, &candidate);
                return Err(error);
            }
        }
    };
    // 明示の前面変更は、起動時の前面の保留より優先する。
    session.lock().expect("window session").startup_focus_hold = None;
    if let Some(window) = app.get_webview_window(&label) {
        let _ = window.set_focus();
    }
    let _ = set_focused_label(&app_data, &label, "explicit_open_window");
    eprintln!(
        "[mcp-harness] h4_create_schedule_window: ok label={label} ts_ms={}",
        harness_diag_log::ts_ms()
    );
    Ok(label)
}

#[tauri::command]
fn register_window_focus(
    app: tauri::AppHandle,
    window: tauri::Window,
    session: State<'_, Mutex<WindowSessionState>>,
) -> Result<(), String> {
    let label = window_label(&window);
    harness_diag_log::trace_cmd_begin("register_window_focus", &format!("label={label}"));
    let held = {
        let mut guard = session.lock().expect("window session");
        note_window_focus(&mut guard, &label);
        startup_focus_hold_blocks(
            guard.startup_focus_hold.as_ref(),
            &label,
            std::time::Instant::now(),
        )
    };
    if held {
        log_startup_focus_hold_skip(&label, "register_window_focus");
        harness_diag_log::trace_cmd_end(
            "register_window_focus",
            true,
            "skipped_startup_focus_hold",
        );
        return Ok(());
    }
    let app_data = app_data_dir(&app)?;
    match set_focused_label(&app_data, &label, "register_window_focus") {
        Ok(()) => {
            harness_diag_log::trace_cmd_end("register_window_focus", true, &format!("label={label}"));
            Ok(())
        }
        Err(err) => {
            harness_diag_log::trace_cmd_end("register_window_focus", false, &err);
            Err(err)
        }
    }
}

fn log_startup_focus_hold_skip(label: &str, trigger: &str) {
    eprintln!(
        "[mcp-harness] h5_focused_label_skip: label={label} trigger={trigger} reason=startup_focus_hold"
    );
}

/// 全窓の起動が落ち着いたら保留を外し、保留していた前面を OS と記録の両方へ戻す。
fn release_startup_focus_hold_after_settled(
    app: &tauri::AppHandle,
    session: &Mutex<WindowSessionState>,
) {
    let target = {
        let mut guard = session.lock().expect("window session");
        guard.startup_focus_hold.take().map(|hold| hold.target)
    };
    let Some(target) = target else {
        return;
    };
    let focus_applied = app
        .get_webview_window(&target)
        .is_some_and(|window| window.set_focus().is_ok());
    eprintln!(
        "[mcp-harness] h4_startup_restore: phase=focus_hold_released target={target} focus_applied={focus_applied}"
    );
    if let Ok(app_data) = app_data_dir(app) {
        let _ = set_focused_label(&app_data, &target, "startup_focus_settled");
    }
}

#[tauri::command]
fn unregister_window_session(
    app: tauri::AppHandle,
    window: tauri::Window,
    session: State<'_, Mutex<WindowSessionState>>,
    states: State<'_, Mutex<ScheduleFileStates>>,
) -> Result<(), String> {
    let label = window_label(&window);
    harness_diag_log::trace_cmd_begin(
        "unregister_window_session",
        &format!("label={label} live_windows={}", app.webview_windows().len()),
    );
    let app_data = app_data_dir(&app)?;
    let window_count = app.webview_windows().len();
    let (path, was_owner) = {
        let session_guard = session.lock().expect("window session");
        let states_guard = states.lock().expect("schedule file states");
        let path = states_guard
            .by_label
            .get(&label)
            .and_then(|state| state.path.as_ref())
            .map(|open| schedule_path_text(open));
        let was_owner = path.as_ref().is_some_and(|open| {
            caller_is_recovery_owner(&session_guard, &states_guard, &label, open)
        });
        (path, was_owner)
    };
    let quit_equivalent = {
        let session_guard = session.lock().expect("window session");
        session_quit_equivalent_close(&session_guard)
    };
    let recovery_present = label_has_recovery_file(&app_data, &label)?;
    if should_remove_open_window_label_after_destroy(
        quit_equivalent,
        window_count,
        recovery_present,
    ) {
        remove_window_label(&app_data, &label)?;
    }
    {
        let mut session_guard = session.lock().expect("window session");
        forget_startup_settlement(&mut session_guard, &label);
        forget_window_focus(&mut session_guard, &label);
        let _ = take_pending_open(&mut session_guard, &label);
        let mut states_guard = states.lock().expect("schedule file states");
        states_guard.by_label.remove(&label);
    }
    try_finalize_startup_update_check(&app, session.inner());
    if quit_equivalent || window_count <= 1 || !was_owner {
        harness_diag_log::trace_cmd_end(
            "unregister_window_session",
            true,
            &format!(
                "label={label} early_no_reconcile quit_equivalent={quit_equivalent} window_count={window_count} was_owner={was_owner}",
            ),
        );
        return Ok(());
    }
    let Some(path) = path else {
        harness_diag_log::trace_cmd_end(
            "unregister_window_session",
            true,
            &format!("label={label} early_no_path"),
        );
        return Ok(());
    };
    let still_open = {
        let states_guard = states.lock().expect("schedule file states");
        states_guard.by_label.values().any(|state| {
            state
                .path
                .as_ref()
                .is_some_and(|open| schedule_path_text(open) == path)
        })
    };
    if !still_open {
        harness_diag_log::trace_cmd_end(
            "unregister_window_session",
            true,
            &format!("label={label} path={path} still_open=false"),
        );
        return Ok(());
    }
    let payload = RecoveryReconcilePayload { path: path.clone() };
    for (other, webview) in app.webview_windows() {
        if other != label {
            let _ = webview.emit("schedule-filter-reconcile", &payload);
        }
    }
    harness_diag_log::trace_cmd_end(
        "unregister_window_session",
        true,
        &format!("label={label} path={path} reconciled_peers=true"),
    );
    Ok(())
}

#[derive(Clone, Serialize)]
struct RecoveryReconcilePayload {
    path: String,
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct SchedulePeerNoticePayload {
    target_label: String,
    file_name: String,
    status: String,
}

#[tauri::command]
fn emit_schedule_peer_notice(
    app: tauri::AppHandle,
    window: tauri::Window,
    target_label: String,
    file_name: String,
    status: String,
) -> Result<(), String> {
    let origin = window_label(&window);
    let notice = status_notice_text(&status);
    let payload = SchedulePeerNoticePayload {
        target_label: target_label.clone(),
        file_name: file_name.clone(),
        status: status.clone(),
    };
    for (label, webview) in app.webview_windows() {
        if label == origin {
            continue;
        }
        let _ = webview.emit("schedule-peer-notice", &payload);
    }
    if status != "cleared" && !any_window_focused(&app) {
        show_peer_os_notification(&app, file_name, notice.to_string(), target_label);
    }
    Ok(())
}

fn status_notice_text(status: &str) -> &str {
    if status == "applied" {
        "反映した"
    } else {
        "確認待ち"
    }
}

fn show_peer_os_notification(
    app: &tauri::AppHandle,
    title: String,
    body: String,
    target_label: String,
) {
    #[cfg(all(unix, not(target_os = "macos")))]
    {
        show_linux_peer_notification(app.clone(), title, body, target_label);
    }
    #[cfg(not(all(unix, not(target_os = "macos"))))]
    {
        use tauri_plugin_notification::NotificationExt;
        let _ = app
            .notification()
            .builder()
            .title(title)
            .body(body)
            .extra("targetLabel", target_label)
            .show();
    }
}

#[cfg(all(unix, not(target_os = "macos")))]
fn show_linux_peer_notification(
    app: tauri::AppHandle,
    title: String,
    body: String,
    target_label: String,
) {
    let mut notification = notify_rust::Notification::new();
    notification
        .summary(&title)
        .body(&body)
        .action("default", "表示");
    std::thread::spawn(move || {
        let Ok(handle) = notification.show() else {
            return;
        };
        handle.wait_for_action(move |action| {
            if action != "default" {
                return;
            }
            let Some(window) = app.get_webview_window(&target_label) else {
                return;
            };
            let _ = window.unminimize();
            let _ = window.show();
            let _ = window.set_focus();
        });
    });
}

#[tauri::command]
async fn show_schedule_peer_notification(
    app: tauri::AppHandle,
    title: String,
    body: String,
    target_label: String,
) -> Result<(), String> {
    if any_window_focused(&app) {
        return Ok(());
    }
    show_peer_os_notification(&app, title, body, target_label);
    Ok(())
}

#[tauri::command]
fn emit_workspace_reload(
    app: tauri::AppHandle,
    target_label: String,
    workspace_path: String,
) -> Result<(), String> {
    let window = app
        .get_webview_window(&target_label)
        .ok_or_else(|| "ウィンドウが見つかりません。".to_string())?;
    window
        .emit("workspace-reload", workspace_path.clone())
        .map_err(|e| format!("設定ファイルの再読み込みを送れません: {}", e))?;
    eprintln!(
        "[mcp-harness] h4_workspace_reload_emit: target_label={target_label} workspace_path={workspace_path} emit_ok=true ts_ms={}",
        harness_diag_log::ts_ms()
    );
    Ok(())
}

#[tauri::command]
fn focus_schedule_window(
    app: tauri::AppHandle,
    session: State<'_, Mutex<WindowSessionState>>,
    label: String,
) -> Result<(), String> {
    let window = app
        .get_webview_window(&label)
        .ok_or_else(|| "ウィンドウが見つかりません。".to_string())?;
    window
        .set_focus()
        .map_err(|e| format!("ウィンドウを前面に出せません: {}", e))?;
    {
        let mut guard = session.lock().expect("window session");
        note_window_focus(&mut guard, &label);
        // 明示の前面変更は、起動時の前面の保留より優先する。
        guard.startup_focus_hold = None;
    }
    let app_data = app_data_dir(&app)?;
    let file = read_open_windows(&app_data)?;
    let workspace_path = entry_for_label(&file, &label).and_then(|entry| entry.workspace_path.clone());
    if let Some(workspace_path) = workspace_path.as_deref() {
        let _ = window.emit("workspace-reload", workspace_path);
    }
    eprintln!(
        "[mcp-harness] h4_focus_schedule_window: label={label} workspace_path={workspace_path:?} ts_ms={}",
        harness_diag_log::ts_ms()
    );
    Ok(())
}

#[tauri::command]
fn list_open_window_labels(app: tauri::AppHandle) -> Result<Vec<String>, String> {
    Ok(app
        .webview_windows()
        .keys()
        .map(|label| label.to_string())
        .collect())
}

#[tauri::command]
fn close_other_schedule_windows(
    app: tauri::AppHandle,
    window: tauri::Window,
) -> Result<(), String> {
    let origin = window_label(&window);
    for (label, webview) in app.webview_windows() {
        if label != origin {
            let _ = webview.close();
        }
    }
    Ok(())
}

pub(crate) fn choose_open_directory(
    requested: Option<&str>,
    requested_is_dir: bool,
    home: Option<&str>,
) -> Option<String> {
    let requested = requested?;
    if requested_is_dir {
        return Some(requested.to_string());
    }
    home.map(str::to_string)
}

fn dialog_start_directory(app: &tauri::AppHandle, requested: Option<&str>) -> Option<PathBuf> {
    let requested_is_dir = requested
        .map(|value| Path::new(value).is_dir())
        .unwrap_or(false);
    let home = app.path().home_dir().ok();
    let home_text = home
        .as_ref()
        .map(|path| path.to_string_lossy().into_owned());
    choose_open_directory(requested, requested_is_dir, home_text.as_deref()).map(PathBuf::from)
}

#[tauri::command]
fn get_calendars_settings(
    app: tauri::AppHandle,
    window: tauri::Window,
) -> Result<MembersSettingsResult, String> {
    let _ = migrate_legacy_calendar_library(&app_data_dir(&app)?)?;
    let app_data = app_data_dir(&app)?;
    let file = read_open_windows(&app_data)?;
    let label = window_label(&window);
    let selected_catalog_id = match file.windows.iter().find(|entry| entry.label == label) {
        Some(entry) if entry.calendar_catalog_id.is_some() => {
            effective_catalog_id(&entry.calendar_catalog_id)
        }
        _ => None,
    };
    let catalogs = list_catalog_entries_in(&calendars_dir(&app)?)?;
    Ok(MembersSettingsResult {
        selected_catalog_id,
        catalogs,
    })
}

#[tauri::command]
fn read_calendar_catalog(
    app: tauri::AppHandle,
    catalog_id: String,
) -> Result<Option<String>, String> {
    let _ = migrate_legacy_calendar_library(&app_data_dir(&app)?)?;
    let id = sanitize_catalog_id(&catalog_id)?;
    let path = calendars_dir(&app)?.join(format!("{id}.json"));
    if !path.exists() {
        return Ok(None);
    }
    Ok(Some(read_utf8(&path, MAX_CALENDAR_BYTES)?))
}

#[tauri::command]
fn import_calendar_catalog(
    app: tauri::AppHandle,
    catalog_id: String,
    contents: String,
    overwrite: bool,
) -> Result<(), String> {
    let _ = migrate_legacy_calendar_library(&app_data_dir(&app)?)?;
    let id = sanitize_catalog_id(&catalog_id)?;
    if contents.len() as u64 > MAX_CALENDAR_BYTES {
        return Err("カレンダーファイルが大きすぎます（上限 2 MB）".to_string());
    }
    write_calendar_catalog_file(&app_data_dir(&app)?, &id, &contents, overwrite)
}

#[tauri::command]
fn delete_calendar_catalog(app: tauri::AppHandle, catalog_id: String) -> Result<(), String> {
    let _ = migrate_legacy_calendar_library(&app_data_dir(&app)?)?;
    let id = sanitize_catalog_id(&catalog_id)?;
    let path = calendars_dir(&app)?.join(format!("{id}.json"));
    if path.exists() {
        fs::remove_file(&path).map_err(|e| format!("カレンダーを削除できません: {}", e))?;
    }
    let app_data = app_data_dir(&app)?;
    update_open_windows_file(&app_data, |file| {
        clear_deleted_calendar_catalog_from_entries(file, &id);
        Ok(())
    })?;
    Ok(())
}

#[tauri::command]
fn set_selected_calendar_catalog(
    app: tauri::AppHandle,
    window: tauri::Window,
    catalog_id: Option<String>,
) -> Result<(), String> {
    let sanitized = match catalog_id {
        None => None,
        Some(id) => Some(sanitize_catalog_id(&id)?),
    };
    let label = window_label(&window);
    update_calendar_catalog_for_label(&app_data_dir(&app)?, &label, sanitized)
}

#[tauri::command]
async fn save_calendar_json(
    window: tauri::Window,
    app: tauri::AppHandle,
    contents: String,
    suggested_name: String,
) -> Result<Option<String>, String> {
    save_colors_json(window, app, contents, suggested_name).await
}

#[tauri::command]
fn write_calendar_at_path(
    path: String,
    contents: String,
    _workspace_path: Option<String>,
) -> Result<(), String> {
    if contents.len() as u64 > MAX_CALENDAR_BYTES {
        return Err("カレンダーファイルが大きすぎます（上限 2 MB）".to_string());
    }
    write_utf8_atomic(&PathBuf::from(path), &contents)
}

fn picked_json_file_name(path: &Path) -> String {
    path.file_name()
        .and_then(|name| name.to_str())
        .unwrap_or("")
        .to_string()
}

#[tauri::command]
async fn pick_members_json_file(
    window: tauri::Window,
    app: tauri::AppHandle,
) -> Result<Option<PickedJsonFile>, String> {
    let mut picker = app.dialog().file().set_parent(&window);
    for filter in members_import_filters() {
        picker = picker.add_filter(&filter.name, &[filter.extension.as_str()]);
    }
    let path = picker.blocking_pick_file();
    match path {
        Some(file_path) => {
            let path_buf = file_path.into_path().map_err(|e| e.to_string())?;
            let contents = read_utf8(&path_buf, MAX_MEMBERS_BYTES)?;
            Ok(Some(PickedJsonFile {
                name: picked_json_file_name(&path_buf),
                contents,
            }))
        }
        None => Ok(None),
    }
}

#[tauri::command]
async fn pick_calendar_json_file(
    window: tauri::Window,
    app: tauri::AppHandle,
) -> Result<Option<PickedJsonFile>, String> {
    const TOO_LARGE: &str = "カレンダーファイルが大きすぎます（上限 2 MB）";
    let mut picker = app.dialog().file().set_parent(&window);
    for filter in calendar_import_filters() {
        picker = picker.add_filter(&filter.name, &[filter.extension.as_str()]);
    }
    let path = picker.blocking_pick_file();
    match path {
        Some(file_path) => {
            let path_buf = file_path.into_path().map_err(|e| e.to_string())?;
            let contents = read_utf8_limited(&path_buf, MAX_CALENDAR_BYTES, TOO_LARGE)?;
            Ok(Some(PickedJsonFile {
                name: picked_json_file_name(&path_buf),
                contents,
            }))
        }
        None => Ok(None),
    }
}

#[tauri::command]
fn complete_application_exit_recovery_flush(
    app: tauri::AppHandle,
    window: tauri::Window,
) -> Result<(), String> {
    exit_recovery_flush::complete_exit_recovery_flush_for_window(&app, &window);
    Ok(())
}

fn finish_application_quit(
    app: &tauri::AppHandle,
    session: &Mutex<WindowSessionState>,
    _states: &Mutex<ScheduleFileStates>,
) -> bool {
    let labels: Vec<String> = {
        let mut guard = session.lock().expect("window session");
        if !guard.quit_active {
            return false;
        }
        if guard.quit_labels.is_empty()
            || !guard
                .quit_labels
                .iter()
                .all(|label| guard.quit_ready.iter().any(|ready| ready == label))
        {
            return false;
        }
        guard.quit_active = false;
        guard.quitting = true;
        guard.quit_labels.clone()
    };
    for label in labels {
        if let Some(window) = app.get_webview_window(&label) {
            let _ = window.close();
        }
    }
    true
}

#[tauri::command]
fn request_application_quit(
    app: tauri::AppHandle,
    session: State<'_, Mutex<WindowSessionState>>,
) -> Result<(), String> {
    let labels: Vec<String> = app.webview_windows().keys().cloned().collect();
    {
        let mut guard = session.lock().expect("window session");
        guard.quit_active = true;
        guard.quitting = false;
        guard.quit_labels = labels;
        guard.quit_ready.clear();
    }
    for (_, window) in app.webview_windows() {
        let _ = window.emit("application-quit-requested", ());
    }
    Ok(())
}

#[tauri::command]
fn accept_application_quit(
    app: tauri::AppHandle,
    window: tauri::Window,
    session: State<'_, Mutex<WindowSessionState>>,
    states: State<'_, Mutex<ScheduleFileStates>>,
) -> Result<(), String> {
    let label = window_label(&window);
    {
        let mut guard = session.lock().expect("window session");
        if !guard.quit_active || !guard.quit_labels.iter().any(|item| item == &label) {
            return Ok(());
        }
        if !guard.quit_ready.iter().any(|item| item == &label) {
            guard.quit_ready.push(label);
        }
    }
    let _ = finish_application_quit(&app, session.inner(), states.inner());
    Ok(())
}

#[tauri::command]
fn cancel_application_quit(
    app: tauri::AppHandle,
    session: State<'_, Mutex<WindowSessionState>>,
) -> Result<(), String> {
    {
        let mut guard = session.lock().expect("window session");
        guard.quit_active = false;
        guard.quitting = false;
        guard.quit_labels.clear();
        guard.quit_ready.clear();
    }
    for (_, window) in app.webview_windows() {
        let _ = window.emit("application-quit-cancelled", ());
    }
    Ok(())
}

fn try_finalize_startup_update_check(
    app: &tauri::AppHandle,
    session: &Mutex<WindowSessionState>,
) {
    if store_distribution::is_store_distribution() {
        return;
    }
    let should_run = {
        let mut guard = session.lock().expect("window session");
        if guard.update_check_claimed {
            return;
        }
        if !all_windows_startup_settled(app, &guard.startup_settled_labels) {
            return;
        }
        guard.update_check_claimed = true;
        let labels: Vec<String> = app.webview_windows().keys().cloned().collect();
        any_startup_auto_update_enabled(&labels, &guard.startup_auto_update_at_startup)
    };
    if !should_run {
        return;
    }
    let target = app
        .get_webview_window("main")
        .or_else(|| app.webview_windows().values().next().cloned());
    if let Some(window) = target {
        let _ = window.emit("application-run-update-check", ());
    }
}

fn finish_application_update_accept(
    app: &tauri::AppHandle,
    session: &Mutex<WindowSessionState>,
    _states: &Mutex<ScheduleFileStates>,
) -> bool {
    let should_persist = {
        let mut guard = session.lock().expect("window session");
        if !guard.update_active {
            return false;
        }
        if guard.update_labels.is_empty()
            || !guard
                .update_labels
                .iter()
                .all(|label| guard.update_ready.iter().any(|ready| ready == label))
        {
            return false;
        }
        guard.updating = true;
        guard.update_recovery_persisted.clear();
        true
    };
    if !should_persist {
        return false;
    }
    for (_, window) in app.webview_windows() {
        let _ = window.emit("application-update-write-recovery", ());
    }
    true
}

fn finish_application_update_install(
    app: &tauri::AppHandle,
    session: &Mutex<WindowSessionState>,
) -> bool {
    let install_label = {
        let mut guard = session.lock().expect("window session");
        if !guard.updating || guard.update_labels.is_empty() {
            return false;
        }
        if !guard
            .update_labels
            .iter()
            .all(|label| guard.update_recovery_persisted.iter().any(|ready| ready == label))
        {
            return false;
        }
        guard.update_active = false;
        guard.update_install_label.clone()
    };
    if let Some(label) = install_label {
        if let Some(window) = app.get_webview_window(&label) {
            let _ = window.emit("application-update-proceed", ());
            return true;
        }
    }
    false
}

#[derive(Serialize)]
struct StartupSettledResult {
    all_settled: bool,
}

#[tauri::command]
fn report_startup_settled(
    app: tauri::AppHandle,
    window: tauri::Window,
    session: State<'_, Mutex<WindowSessionState>>,
    auto_update_at_startup: bool,
) -> Result<StartupSettledResult, String> {
    let label = window_label(&window);
    harness_diag_log::trace_cmd_begin(
        "report_startup_settled",
        &format!("label={label} auto_update_at_startup={auto_update_at_startup}"),
    );
    let all_settled = {
        let mut guard = session.lock().expect("window session");
        if !guard.startup_settled_labels.iter().any(|item| item == &label) {
            guard.startup_settled_labels.push(label.clone());
        }
        guard
            .startup_auto_update_at_startup
            .insert(label.clone(), auto_update_at_startup);
        all_windows_startup_settled(&app, &guard.startup_settled_labels)
    };
    if all_settled {
        release_startup_focus_hold_after_settled(&app, session.inner());
    }
    try_finalize_startup_update_check(&app, session.inner());
    harness_diag_log::trace_cmd_end(
        "report_startup_settled",
        true,
        &format!("label={label} all_settled={all_settled}"),
    );
    Ok(StartupSettledResult { all_settled })
}

#[tauri::command]
fn report_external_schedule_drop_ready(
    app: tauri::AppHandle,
    window: tauri::Window,
    session: State<'_, Mutex<WindowSessionState>>,
) -> Result<(), String> {
    let label = window_label(&window);
    harness_diag_log::trace_cmd_begin(
        "report_external_schedule_drop_ready",
        &format!("label={label}"),
    );
    {
        let mut guard = session.lock().expect("window session");
        if !guard
            .external_drop_ready_labels
            .iter()
            .any(|item| item == &label)
        {
            guard.external_drop_ready_labels.push(label.clone());
        }
        eprintln!(
            "[mcp-harness] h4_external_drop_ready: label={label} ready_count={} queue_len={} ts_ms={}",
            guard.external_drop_ready_labels.len(),
            guard.external_drop_queue.batch_count(),
            harness_diag_log::ts_ms()
        );
    }
    try_dispatch_external_schedule_drop(&app, session.inner());
    harness_diag_log::trace_cmd_end("report_external_schedule_drop_ready", true, &format!("label={label}"));
    Ok(())
}

fn start_application_update_flow(
    app: &tauri::AppHandle,
    session: &Mutex<WindowSessionState>,
    install_label: String,
) {
    let labels: Vec<String> = app.webview_windows().keys().cloned().collect();
    {
        let mut guard = session.lock().expect("window session");
        guard.update_active = true;
        guard.update_labels = labels;
        guard.update_ready.clear();
        guard.update_install_label = Some(install_label);
    }
    for (_, window) in app.webview_windows() {
        let _ = window.emit("application-update-requested", ());
    }
}

#[tauri::command]
fn request_application_update(
    app: tauri::AppHandle,
    window: tauri::Window,
    session: State<'_, Mutex<WindowSessionState>>,
) -> Result<(), String> {
    let install_label = window_label(&window);
    start_application_update_flow(&app, session.inner(), install_label);
    Ok(())
}

#[tauri::command]
fn begin_application_update_install(
    app: tauri::AppHandle,
    session: State<'_, Mutex<WindowSessionState>>,
    install_label: String,
) -> Result<(), String> {
    if app.get_webview_window(&install_label).is_none() {
        return Err("更新を入れ直すウィンドウがありません。".to_string());
    }
    start_application_update_flow(&app, session.inner(), install_label);
    Ok(())
}

#[tauri::command]
fn accept_application_update(
    app: tauri::AppHandle,
    window: tauri::Window,
    session: State<'_, Mutex<WindowSessionState>>,
    states: State<'_, Mutex<ScheduleFileStates>>,
) -> Result<(), String> {
    let label = window_label(&window);
    {
        let mut guard = session.lock().expect("window session");
        if !guard.update_active || !guard.update_labels.iter().any(|item| item == &label) {
            return Ok(());
        }
        if !guard.update_ready.iter().any(|item| item == &label) {
            guard.update_ready.push(label);
        }
    }
    let _ = finish_application_update_accept(&app, session.inner(), states.inner());
    Ok(())
}

#[tauri::command]
fn complete_application_update_recovery(
    app: tauri::AppHandle,
    window: tauri::Window,
    session: State<'_, Mutex<WindowSessionState>>,
) -> Result<(), String> {
    let label = window_label(&window);
    {
        let mut guard = session.lock().expect("window session");
        if !guard.updating || !guard.update_labels.iter().any(|item| item == &label) {
            return Ok(());
        }
        if !guard
            .update_recovery_persisted
            .iter()
            .any(|item| item == &label)
        {
            guard.update_recovery_persisted.push(label);
        }
    }
    let _ = finish_application_update_install(&app, session.inner());
    Ok(())
}

#[tauri::command]
fn cancel_application_update(
    app: tauri::AppHandle,
    session: State<'_, Mutex<WindowSessionState>>,
) -> Result<(), String> {
    {
        let mut guard = session.lock().expect("window session");
        guard.update_active = false;
        guard.updating = false;
        guard.update_labels.clear();
        guard.update_ready.clear();
        guard.update_recovery_persisted.clear();
        guard.update_install_label = None;
    }
    for (_, window) in app.webview_windows() {
        let _ = window.emit("application-update-cancelled", ());
    }
    Ok(())
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct ApplicationUpdateUiBroadcast {
    phase: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    version: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    message: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    info_ephemeral: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    check_label: Option<String>,
}

#[tauri::command]
fn sync_application_update_ui(
    app: tauri::AppHandle,
    session: State<'_, Mutex<WindowSessionState>>,
    payload: ApplicationUpdateUiBroadcast,
) -> Result<(), String> {
    let json = serde_json::to_string(&payload).map_err(|e| e.to_string())?;
    {
        let mut guard = session.lock().expect("window session");
        guard.application_update_ui_json = Some(json);
    }
    for (_, window) in app.webview_windows() {
        let _ = window.emit("application-update-ui-sync", &payload);
    }
    Ok(())
}

#[tauri::command]
fn read_focused_window_label(app: tauri::AppHandle) -> Result<String, String> {
    let app_data = app_data_dir(&app)?;
    let file = read_open_windows(&app_data)?;
    Ok(file.focused_label)
}

#[tauri::command]
fn is_any_schedule_window_focused(app: tauri::AppHandle) -> bool {
    any_window_focused(&app)
}

#[tauri::command]
fn show_application_update_background_notification(
    app: tauri::AppHandle,
    window: tauri::Window,
    body: String,
) -> Result<(), String> {
    if any_window_focused(&app) {
        return Ok(());
    }
    let label = window_label(&window);
    show_peer_os_notification(&app, "schedule-viewer".to_string(), body, label);
    Ok(())
}

#[tauri::command]
fn fetch_beta_release_tags() -> Result<Vec<String>, String> {
    beta_installer::fetch_beta_release_tags()
}

#[tauri::command]
async fn save_beta_installer(
    window: tauri::Window,
    version: String,
) -> Result<Option<String>, String> {
    if store_distribution::is_store_distribution() {
        return Err("Microsoft Store 版ではベータのインストーラを保存できません。".to_string());
    }
    let default_name = beta_installer::default_installer_file_name(&version)?;
    let picked = window
        .dialog()
        .file()
        .set_parent(&window)
        .set_file_name(&default_name)
        .blocking_save_file();
    let Some(file_path) = picked else {
        return Ok(None);
    };
    let path = file_path.into_path().map_err(|e| e.to_string())?;
    beta_installer::download_beta_installer_to_path(&version, &path)?;
    Ok(Some(path.to_string_lossy().into_owned()))
}

#[tauri::command]
fn get_executable_path() -> Result<String, String> {
    store_distribution::mcp_executable_command_path()
}

#[tauri::command]
fn is_store_distribution() -> bool {
    store_distribution::is_store_distribution()
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, args, _cwd| {
            eprintln!(
                "[mcp-harness] h4_single_instance: args={args:?} ts_ms={}",
                harness_diag_log::ts_ms()
            );
            if let Some(session) = app.try_state::<Mutex<WindowSessionState>>() {
                let paths = schedule_drop::paths_from_single_instance_args(&args);
                eprintln!(
                    "[mcp-harness] h4_single_instance_paths: paths={paths:?} ts_ms={}",
                    harness_diag_log::ts_ms()
                );
                enqueue_external_schedule_paths(session.inner(), paths);
            }
            let file = app
                .path()
                .app_data_dir()
                .ok()
                .and_then(|dir| read_open_windows(&dir).ok());
            let focus_label = file
                .as_ref()
                .map(|value| value.focused_label.clone())
                .unwrap_or_else(|| "main".to_string());
            if let Some(window) = app.get_webview_window(&focus_label) {
                let _ = window.unminimize();
                let _ = window.show();
                let _ = window.set_focus();
            } else if let Some(window) = app.get_webview_window("main") {
                let _ = window.unminimize();
                let _ = window.show();
                let _ = window.set_focus();
            }
            if let Some(session) = app.try_state::<Mutex<WindowSessionState>>() {
                try_dispatch_external_schedule_drop(app, session.inner());
            }
        }))
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_process::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .manage(Mutex::new(ScheduleFileStates::default()))
        .manage(Mutex::new(WindowSessionState::default()))
        .manage(Mutex::new(exit_recovery_flush::ExitRecoveryFlushState::default()))
        .manage(Mutex::new(StatusCatalogEditState::default()))
        .manage(Mutex::new(ColorCatalogEditState::default()))
        .manage(Mutex::new(MemberCatalogEditState::default()))
        .manage(Mutex::new(FieldExtensionEditState::default()))
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_notification::init())
        .setup(|app| {
            note_main_thread();
            let _ = mcp_app_data::migrate_legacy_app_data_if_needed();
            let handle = app.handle().clone();
            if let Ok(dir) = app_data_dir(&handle) {
                let _ = migrate_legacy_session(&dir);
                let _ = migrate_recovery_to_per_label_layout(&dir);
                if dev_fresh_start::fresh_start_requested() {
                    let _ = dev_fresh_start::reset_app_data_for_fresh_start(&dir);
                }
                let bridge = Arc::new(McpBridgeState::new(dir.clone()));
                app.manage(bridge.clone());
                let without_tauri = mcp_app_data::app_data_dir_without_tauri();
                if without_tauri.as_deref() == Some(dir.as_path()) {
                    let _ = start_mcp_bridge_server(handle.clone(), bridge);
                }
                let session = handle.state::<Mutex<WindowSessionState>>();
                let launch_args: Vec<String> = std::env::args().skip(1).collect();
                {
                    let mut guard = session.lock().expect("window session");
                    let paths = schedule_drop::paths_from_launch_args(&launch_args);
                    guard.external_drop_queue.enqueue(paths);
                    if !guard.startup_spawned {
                        guard.startup_spawned = true;
                        drop(guard);
                        let _ = spawn_startup_windows(&handle, &dir);
                    }
                }
            }
            #[cfg(unix)]
            exit_recovery_flush::install_sigterm_pipe_exit_flush(app.handle().clone());
            Ok(())
        })
        .on_window_event(|window, event| {
            match event {
                tauri::WindowEvent::CloseRequested { .. } => {
                    exit_recovery_flush::note_window_close_requested_for_exit_flush(
                        window.app_handle(),
                        window.label(),
                    );
                }
                tauri::WindowEvent::Destroyed => {
                    let app = window.app_handle();
                    let label = window.label().to_string();
                    if let Some(state) = window.try_state::<Arc<McpBridgeState>>() {
                        state.forget_listener(&label);
                        state.bump_generation(&label);
                    }
                    let quit_equivalent = app
                        .try_state::<Mutex<WindowSessionState>>()
                        .map(|session| {
                            let guard = session.lock().expect("window session");
                            session_quit_equivalent_close(&guard)
                        })
                        .unwrap_or(false);
                    let remaining = app.webview_windows().len();
                    if let Ok(app_data) = app_data_dir(app) {
                        let recovery_present = label_has_recovery_file(&app_data, &label)
                            .unwrap_or(true);
                        if should_remove_open_window_label_after_destroy(
                            quit_equivalent,
                            remaining,
                            recovery_present,
                        ) {
                            let _ = remove_window_label(&app_data, &label);
                        }
                    }
                    if let Some(session) = app.try_state::<Mutex<WindowSessionState>>() {
                        let mut guard = session.lock().expect("window session");
                        forget_startup_settlement(&mut guard, &label);
                        forget_window_focus(&mut guard, &label);
                        let _ = take_pending_open(&mut guard, &label);
                        if guard
                            .startup_focus_hold
                            .as_ref()
                            .is_some_and(|hold| hold.target == label)
                        {
                            guard.startup_focus_hold = None;
                        }
                    }
                    if let Some(states) = app.try_state::<Mutex<ScheduleFileStates>>() {
                        states
                            .lock()
                            .expect("schedule file states")
                            .by_label
                            .remove(&label);
                    }
                    if let Some(edit_state) = app.try_state::<Mutex<StatusCatalogEditState>>() {
                        let mut guard = edit_state.lock().expect("status catalog edit");
                        release_all_status_catalog_edits_for_label(&mut guard, &label);
                    }
                    if let Some(edit_state) = app.try_state::<Mutex<ColorCatalogEditState>>() {
                        let mut guard = edit_state.lock().expect("color catalog edit");
                        release_all_color_catalog_edits_for_label(&mut guard, &label);
                    }
                    if let Some(edit_state) = app.try_state::<Mutex<MemberCatalogEditState>>() {
                        let mut guard = edit_state.lock().expect("member catalog edit");
                        release_all_member_catalog_edits_for_label(&mut guard, &label);
                    }
                    if let Some(edit_state) = app.try_state::<Mutex<FieldExtensionEditState>>() {
                        let mut guard = edit_state.lock().expect("field extension edit");
                        release_all_field_extension_edits_for_label(&mut guard, &label);
                    }
                }
                tauri::WindowEvent::Focused(focused) => {
                    let app = window.app_handle();
                    let label = window.label().to_string();
                    if *focused {
                        let held = app
                            .try_state::<Mutex<WindowSessionState>>()
                            .is_some_and(|session| {
                                let mut guard = session.lock().expect("window session");
                                note_window_focus(&mut guard, &label);
                                startup_focus_hold_blocks(
                                    guard.startup_focus_hold.as_ref(),
                                    &label,
                                    std::time::Instant::now(),
                                )
                            });
                        if held {
                            log_startup_focus_hold_skip(&label, "os_focus_event");
                        } else if let Ok(app_data) = app_data_dir(app) {
                            let _ = set_focused_label(&app_data, &label, "os_focus_event");
                        }
                    }
                }
                _ => {}
            }
        })
        .invoke_handler(tauri::generate_handler![
            open_schedule_file,
            accept_opened_schedule,
            accept_opened_workspace,
            read_json_file_limited,
            export_workspace_bundle,
            export_workspace_bundle_at_folder,
            pick_workspace_save_path,
            save_workspace_at_path,
            check_schedule_file_changed,
            poll_schedule_file_update,
            read_open_schedule_file,
            acknowledge_schedule_file_contents,
            save_schedule_file,
            save_schedule_at_path,
            save_html_file,
            write_schedule_export_at_path,
            save_statuses_json,
            save_members_json,
            save_colors_json,
            write_statuses_at_path,
            write_members_at_path,
            write_colors_at_path,
            create_workspace_colors_catalog,
            save_excel_export,
            write_excel_export_at_path,
            get_members_settings,
            read_member_catalog,
            import_member_catalog,
            delete_member_catalog,
            set_selected_member_catalog,
            adopt_member_catalog_if_plain_unset_cmd,
            claim_member_catalog_edit,
            release_member_catalog_edit,
            get_field_extensions_settings,
            read_field_extension_catalog,
            import_field_extension_catalog,
            delete_field_extension_catalog,
            set_selected_field_extension_catalogs,
            save_field_extension_json,
            write_field_extension_at_path,
            create_workspace_editable_field_extension,
            clear_workspace_editable_field_extension,
            delete_workspace_editable_field_extension,
            claim_field_extension_edit,
            release_field_extension_edit,
            get_statuses_settings,
            read_status_catalog,
            import_status_catalog,
            delete_status_catalog,
            set_selected_status_catalog,
            claim_status_catalog_edit,
            release_status_catalog_edit,
            get_colors_settings,
            read_color_catalog,
            import_color_catalog,
            delete_color_catalog,
            set_selected_color_catalog,
            claim_color_catalog_edit,
            release_color_catalog_edit,
            get_calendars_settings,
            read_calendar_catalog,
            import_calendar_catalog,
            delete_calendar_catalog,
            set_selected_calendar_catalog,
            save_calendar_json,
            write_calendar_at_path,
            pick_members_json_file,
            pick_calendar_json_file,
            read_schedule_recovery,
            write_schedule_recovery,
            delete_schedule_recovery,
            release_schedule_recovery,
            read_schedule_filter,
            write_schedule_filter,
            delete_schedule_filter,
            read_window_ui_state,
            write_window_ui_state,
            migrate_window_display,
            read_window_display_state,
            write_window_display_state,
            recovery_live_action,
            recovery_close_action,
            window_close_quit_equivalent,
            read_schedule_file_at_path,
            read_recent_files,
            record_recent_files,
            clear_recent_files,
            read_dropped_schedule_file,
            read_open_windows_snapshot,
            ack_external_schedule_drop,
            forward_schedule_external_drop,
            read_last_schedule_file,
            read_window_startup,
            clear_last_schedule_path,
            create_schedule_window,
            take_pending_schedule_window_open,
            ack_pending_schedule_window_open,
            record_pending_workspace_startup_stage,
            record_open_new_window_diagnostic,
            register_window_focus,
            unregister_window_session,
            emit_schedule_peer_notice,
            show_schedule_peer_notification,
            emit_workspace_reload,
            focus_schedule_window,
            list_open_window_labels,
            close_other_schedule_windows,
            request_application_quit,
            accept_application_quit,
            cancel_application_quit,
            report_startup_settled,
            report_external_schedule_drop_ready,
            request_application_update,
            begin_application_update_install,
            accept_application_update,
            complete_application_update_recovery,
            complete_application_exit_recovery_flush,
            cancel_application_update,
            sync_application_update_ui,
            read_focused_window_label,
            is_any_schedule_window_focused,
            show_application_update_background_notification,
            fetch_beta_release_tags,
            save_beta_installer,
            json_skill_home_dirs,
            pick_json_skill_folder,
            install_json_skills,
            uninstall_json_skills,
            dev_fresh_start::dev_fresh_start_active,
            install_read_screen_skill,
            uninstall_read_screen_skill,
            get_executable_path,
            is_store_distribution,
            mcp_harness_gui_trace,
            mcp_reply,
            mcp_screen_listener_ready,
        ])
        .build(tauri::generate_context!())
        .expect("error while building tauri application")
        .run(|app, event| {
            #[cfg(target_os = "macos")]
            if let tauri::RunEvent::Opened { urls } = &event {
                if let Some(session) = app.try_state::<Mutex<WindowSessionState>>() {
                    let paths = schedule_drop::paths_from_opened_urls(urls);
                    enqueue_external_schedule_paths(session.inner(), paths);
                    try_dispatch_external_schedule_drop(app, session.inner());
                }
            }
            match event {
                tauri::RunEvent::ExitRequested { code, api, .. } => {
                    exit_recovery_flush::handle_run_exit_requested(app, code, &api);
                }
                tauri::RunEvent::Exit => {
                    if let Ok(dir) = app_data_dir(app) {
                        cleanup_mcp_socket(&dir);
                    }
                }
                _ => {}
            }
        });
}

#[cfg(test)]
mod tests {
    use std::path::PathBuf;
    use std::sync::Mutex;

    use super::{
        blank_schedule_path_error, choose_open_directory, hash_contents, prepare_excel_export_target,
        prepare_schedule_export_target, read_open_schedule, read_utf8, require_active_save_path,
        sanitize_catalog_id, sanitize_export_filename, sanitize_schedule_save_as_filename,
        schedule_disk_hash_mismatch,
        write_schedule_export_at_path, write_utf8_atomic, write_workspace_bundle_to_folder,
        FieldExtensionExportInput, ScheduleFileState, ScheduleFileStates,
    };

    #[test]
    fn read_utf8_stops_at_the_byte_limit() {
        let dir = tempfile::tempdir().expect("temp dir");
        let path = dir.path().join("sample.txt");
        std::fs::write(&path, "abcd").expect("write");
        let err = read_utf8(&path, 3).expect_err("over the limit");
        assert!(err.contains("大きすぎます"));
        assert_eq!(read_utf8(&path, 4).expect("within the limit"), "abcd");
    }

    #[test]
    fn sanitize_export_filename_removes_path_separators() {
        assert_eq!(
            sanitize_export_filename("foo/bar.json", "json"),
            "foobar.json",
        );
    }

    #[test]
    fn sanitize_export_filename_uses_default_for_empty() {
        assert_eq!(sanitize_export_filename("  ", "html"), "schedule.html");
    }

    #[test]
    fn sanitize_export_filename_adds_extension() {
        assert_eq!(sanitize_export_filename("plan", "json"), "plan.json");
    }

    #[test]
    fn sanitize_schedule_save_as_filename_appends_schedule_suffix() {
        assert_eq!(
            sanitize_schedule_save_as_filename("計画"),
            "計画.schedule.json",
        );
        assert_eq!(
            sanitize_schedule_save_as_filename("plan"),
            "plan.schedule.json",
        );
    }

    #[test]
    fn sanitize_schedule_save_as_filename_replaces_plain_json_suffix() {
        assert_eq!(
            sanitize_schedule_save_as_filename("plan.json"),
            "plan.schedule.json",
        );
    }

    #[test]
    fn sanitize_schedule_save_as_filename_keeps_existing_schedule_suffix() {
        assert_eq!(
            sanitize_schedule_save_as_filename("plan.schedule.json"),
            "plan.schedule.json",
        );
        assert_eq!(
            sanitize_schedule_save_as_filename("Plan.Schedule.JSON"),
            "Plan.Schedule.JSON",
        );
    }

    #[test]
    fn sanitize_schedule_save_as_filename_uses_default_for_empty() {
        assert_eq!(sanitize_schedule_save_as_filename("  "), "schedule.schedule.json");
    }

    #[test]
    fn require_active_save_path_accepts_matching_path() {
        let active = PathBuf::from("/tmp/plan.json");
        let resolved = require_active_save_path(Some(&active), Some("/tmp/plan.json")).unwrap();
        assert_eq!(resolved, active);
    }

    #[test]
    fn require_active_save_path_rejects_mismatch_and_missing() {
        let active = PathBuf::from("/tmp/a.json");
        assert!(require_active_save_path(Some(&active), Some("/tmp/b.json")).is_err());
        assert!(require_active_save_path(None, Some("/tmp/a.json")).is_err());
        assert!(require_active_save_path(Some(&active), None).is_err());
    }

    #[test]
    fn choose_open_directory_uses_parent_or_home() {
        assert_eq!(choose_open_directory(None, false, Some("/home/me")), None);
        assert_eq!(
            choose_open_directory(Some("/tmp/plans"), true, Some("/home/me")).as_deref(),
            Some("/tmp/plans")
        );
        assert_eq!(
            choose_open_directory(Some("/tmp/missing"), false, Some("/home/me")).as_deref(),
            Some("/home/me")
        );
        assert_eq!(
            choose_open_directory(Some("/tmp/missing"), false, None),
            None
        );
    }

    #[test]
    fn sanitize_catalog_id_rejects_empty_without_period() {
        assert_eq!(
            sanitize_catalog_id("  ").unwrap_err(),
            "カタログ名が空です"
        );
    }

    #[test]
    fn sanitize_catalog_id_rejects_path_separators() {
        assert_eq!(
            sanitize_catalog_id("a/b").unwrap_err(),
            "カタログ名に / や \\ は使えません"
        );
    }

    #[test]
    fn write_utf8_atomic_writes_the_given_json_and_leaves_the_sibling() {
        let dir = tempfile::tempdir().expect("temp dir");
        let sibling = dir.path().join("sibling.json");
        std::fs::write(&sibling, "keep").expect("sibling");
        let target = dir.path().join("plan.json");
        write_utf8_atomic(&target, "{\n}\n").expect("write");
        assert_eq!(std::fs::read_to_string(&target).unwrap(), "{\n}\n");
        assert_eq!(std::fs::read_to_string(&sibling).unwrap(), "keep");
        assert_eq!(
            dir.path()
                .read_dir()
                .unwrap()
                .filter_map(|entry| entry.ok())
                .count(),
            2
        );
    }

    #[test]
    fn blank_schedule_path_error_rejects_empty_and_whitespace() {
        assert_eq!(
            blank_schedule_path_error(""),
            Some("保存先がありません。")
        );
        assert_eq!(
            blank_schedule_path_error("  \t"),
            Some("保存先がありません。")
        );
        assert_eq!(blank_schedule_path_error("/tmp/plan.json"), None);
    }

    #[test]
    fn schedule_disk_hash_mismatch_is_true_when_bytes_differ() {
        let contents = r#"{"schemaVersion":8}"#;
        let hash = hash_contents(contents);
        assert!(!schedule_disk_hash_mismatch(contents, &hash));
        assert!(schedule_disk_hash_mismatch(
            r#"{"schemaVersion":8,"tasks":[]}"#,
            &hash
        ));
    }

    #[test]
    fn write_workspace_bundle_to_folder_omits_builtin_statuses_and_keeps_field_order() {
        let dir = tempfile::tempdir().expect("temp dir");
        let extensions = vec![
            FieldExtensionExportInput {
                file_name: "alpha.fields.json".to_string(),
                contents: "{}\n".to_string(),
            },
            FieldExtensionExportInput {
                file_name: "beta.fields.json".to_string(),
                contents: "{}\n".to_string(),
            },
        ];
        write_workspace_bundle_to_folder(
            dir.path(),
            "plan.json",
            "{}\n",
            Some("members.json"),
            Some("[]\n"),
            Some("calendar.json"),
            Some("[]\n"),
            None,
            None,
            Some("colors.json"),
            Some("[]\n"),
            &extensions,
        )
        .expect("write bundle");
        let workspace = std::fs::read_to_string(dir.path().join("workspace.json")).unwrap();
        assert!(!workspace.contains("\"statuses\""));
        let parsed: serde_json::Value = serde_json::from_str(&workspace).unwrap();
        assert_eq!(parsed["schemaVersion"], 1);
        assert_eq!(parsed["schedule"], "plan.json");
        assert_eq!(parsed["members"], "members.json");
        assert_eq!(parsed["calendar"], "calendar.json");
        assert_eq!(parsed["colors"], "colors.json");
        let paths = parsed["fieldExtensions"]
            .as_array()
            .expect("fieldExtensions");
        assert_eq!(paths.len(), 2);
        assert!(paths[0].as_str().unwrap().contains("alpha"));
        assert!(paths[1].as_str().unwrap().contains("beta"));
    }

    #[test]
    fn write_schedule_export_at_path_rejects_an_empty_path() {
        let err = prepare_schedule_export_target("  ", "html").unwrap_err();
        assert_eq!(err, "書き出し先の拡張子が形式と一致しません。");
        let err = write_schedule_export_at_path(
            "  ".to_string(),
            "<p>ok</p>".to_string(),
            "html".to_string(),
        )
        .unwrap_err();
        assert_eq!(err, "書き出し先の拡張子が形式と一致しません。");
    }

    #[test]
    fn write_excel_export_at_path_rejects_an_empty_path() {
        let err = prepare_excel_export_target("  ").unwrap_err();
        assert_eq!(err, "Excel の書き出し先は .xlsx である必要があります。");
    }

    #[test]
    fn read_open_schedule_returns_new_bytes_after_the_temp_file_is_replaced() {
        let dir = tempfile::tempdir().expect("temp dir");
        let path = dir.path().join("plan.json");
        std::fs::write(&path, "{\"a\":1}").expect("write");
        let mut states = ScheduleFileStates::default();
        states.by_label.insert(
            "main".to_string(),
            ScheduleFileState {
                path: Some(path.clone()),
                content_hash: Some(hash_contents("{\"a\":1}")),
            },
        );
        let mutex = Mutex::new(states);
        let first = read_open_schedule(&mutex, "main", |_state, contents, _hash| {
            Ok(contents.to_string())
        })
        .expect("first read");
        assert_eq!(first, "{\"a\":1}");
        std::fs::write(&path, "{\"b\":2}").expect("replace");
        let second = read_open_schedule(&mutex, "main", |_state, contents, _hash| {
            Ok(contents.to_string())
        })
        .expect("second read");
        assert_eq!(second, "{\"b\":2}");
    }

    #[test]
    fn external_schedule_drop_event_target_matches_window_listener_kind() {
        use serde_json::json;
        use tauri::EventTarget;

        let target = EventTarget::window("main");
        let value = serde_json::to_value(target).expect("serialize EventTarget");
        assert_eq!(
            value,
            json!({
                "kind": "Window",
                "label": "main",
            })
        );
    }
}

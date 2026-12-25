use std::collections::HashSet;
use std::path::{Path, PathBuf};

use super::sanitize_export_filename;

pub const MAX_WORKSPACE_BYTES: u64 = 64 * 1024;

pub const EXPORT_FOLDER_NOT_EMPTY: &str =
    "空のフォルダを選んでください。ファイルは書いていません。";
pub const EXPORT_FOLDER_SYMLINK: &str = "シンボリックリンクのフォルダには書けません。";
pub const EXPORT_PARTIAL_NOTE: &str =
    "それまでに書いたファイルはフォルダに残しています。このウィンドウはアプリの設定のままです。";

fn is_ignorable_export_folder_entry(name: &str) -> bool {
    name == ".DS_Store"
        || name == "Thumbs.db"
        || name == "desktop.ini"
        || name.starts_with(".tmp")
}

pub fn is_export_destination_empty(folder: &Path) -> Result<bool, String> {
    let entries = std::fs::read_dir(folder)
        .map_err(|e| format!("フォルダを確認できません: {}", e))?;
    for entry in entries {
        let entry = entry.map_err(|e| format!("フォルダを確認できません: {}", e))?;
        let name = entry.file_name();
        let name = name.to_string_lossy();
        if is_ignorable_export_folder_entry(name.as_ref()) {
            continue;
        }
        return Ok(false);
    }
    Ok(true)
}

pub fn ensure_export_folder_ready(folder: &Path) -> Result<(), String> {
    let meta = std::fs::symlink_metadata(folder)
        .map_err(|e| format!("フォルダを確認できません: {}", e))?;
    if meta.file_type().is_symlink() {
        return Err(EXPORT_FOLDER_SYMLINK.to_string());
    }
    if !is_export_destination_empty(folder)? {
        return Err(EXPORT_FOLDER_NOT_EMPTY.to_string());
    }
    Ok(())
}

pub fn export_error_with_partial(error: String, wrote_any: bool) -> String {
    if wrote_any {
        format!("{}\n{}", error, EXPORT_PARTIAL_NOTE)
    } else {
        error
    }
}

/// 書き出し先フォルダ内で、既に使っているファイル名と重ならない名前を返す。
pub fn unique_export_filename(
    proposed: &str,
    default_ext: &str,
    used: &mut HashSet<String>,
) -> String {
    let base = sanitize_export_filename(proposed, default_ext);
    if used.insert(base.clone()) {
        return base;
    }
    let (stem, suffix) = if base.ends_with(".fields.json") {
        (
            base.strip_suffix(".fields.json").unwrap_or(&base),
            ".fields.json",
        )
    } else if base.ends_with(".json") {
        (base.strip_suffix(".json").unwrap_or(&base), ".json")
    } else {
        (base.as_str(), "")
    };
    for n in 2.. {
        let candidate = format!("{}-{}{}", stem, n, suffix);
        if used.insert(candidate.clone()) {
            return candidate;
        }
    }
    unreachable!()
}

fn schedule_parent_directory(workspace_file: &Path) -> Option<PathBuf> {
    workspace_file.parent().map(Path::to_path_buf)
}

/// 設定ファイルの親と相対パスを結合する。`..` を許可する。
pub fn resolve_workspace_relative_path(
    workspace_file: &Path,
    relative: &str,
) -> Option<PathBuf> {
    let parent = schedule_parent_directory(workspace_file)?;
    let sep = if workspace_file.to_string_lossy().contains('\\') {
        '\\'
    } else {
        '/'
    };
    let parent_str = parent.to_string_lossy();
    let parent_parts: Vec<&str> = parent_str
        .split(['/', '\\'])
        .filter(|part| !part.is_empty())
        .collect();
    let relative_parts: Vec<&str> = relative
        .split(['/', '\\'])
        .filter(|part| !part.is_empty())
        .collect();
    let mut stack = parent_parts;
    for part in relative_parts {
        if part == "." {
            continue;
        }
        if part == ".." {
            if stack.is_empty() {
                return None;
            }
            stack.pop();
            continue;
        }
        stack.push(part);
    }
    if stack.is_empty() {
        return None;
    }
    let drive_match = regex_drive_prefix(parent_str.as_ref());
    if let Some((drive, _)) = drive_match {
        let rest = if stack.len() > 1 {
            stack[1..].join(&sep.to_string())
        } else {
            String::new()
        };
        if rest.is_empty() {
            return Some(PathBuf::from(format!("{}{}", drive, sep)));
        }
        return Some(PathBuf::from(format!("{}{}{}", drive, sep, rest)));
    }
    if parent_str.starts_with('/') {
        return Some(PathBuf::from(format!("/{}", stack.join("/"))));
    }
    Some(PathBuf::from(stack.join(&sep.to_string())))
}

fn regex_drive_prefix(path: &str) -> Option<(String, String)> {
    if path.len() < 2 {
        return None;
    }
    let bytes = path.as_bytes();
    if !bytes[0].is_ascii_alphabetic() || bytes[1] != b':' {
        return None;
    }
    Some((path[..2].to_string(), path[2..].to_string()))
}

pub fn paths_denote_same_file(left: &Path, right: &Path) -> bool {
    if left == right {
        return true;
    }
    match (left.canonicalize(), right.canonicalize()) {
        (Ok(a), Ok(b)) => a == b,
        _ => false,
    }
}

#[allow(dead_code)]
pub fn read_workspace_field_extension_paths(
    workspace_file: &Path,
) -> Result<Vec<PathBuf>, String> {
    if !workspace_file.is_absolute() {
        return Err("設定ファイルのパスが不正です。".to_string());
    }
    if !workspace_file.is_file() {
        return Err("設定ファイルを開けません。".to_string());
    }
    let text = std::fs::read_to_string(workspace_file)
        .map_err(|e| format!("設定ファイルを開けません: {}", e))?;
    if text.len() as u64 > MAX_WORKSPACE_BYTES {
        return Err("設定ファイルが大きすぎます（上限 64 KB）".to_string());
    }
    let value: serde_json::Value = serde_json::from_str(&text)
        .map_err(|_| "設定ファイルの形式が正しくありません".to_string())?;
    let entries = value
        .get("fieldExtensions")
        .and_then(|entry| entry.as_array())
        .map(|array| {
            array
                .iter()
                .filter_map(|item| item.as_str().map(str::trim))
                .filter(|item| !item.is_empty())
                .collect::<Vec<_>>()
        })
        .unwrap_or_default();
    let mut paths = Vec::new();
    for relative in entries {
        let resolved = resolve_workspace_relative_path(workspace_file, relative)
            .ok_or_else(|| "設定ファイルのパスを解決できません。".to_string())?;
        paths.push(resolved);
    }
    Ok(paths)
}

pub fn read_workspace_editable_field_extension_path(
    workspace_file: &Path,
) -> Result<Option<PathBuf>, String> {
    if !workspace_file.is_absolute() {
        return Err("設定ファイルのパスが不正です。".to_string());
    }
    if !workspace_file.is_file() {
        return Err("設定ファイルを開けません。".to_string());
    }
    let text = std::fs::read_to_string(workspace_file)
        .map_err(|e| format!("設定ファイルを開けません: {}", e))?;
    if text.len() as u64 > MAX_WORKSPACE_BYTES {
        return Err("設定ファイルが大きすぎます（上限 64 KB）".to_string());
    }
    let value: serde_json::Value = serde_json::from_str(&text)
        .map_err(|_| "設定ファイルの形式が正しくありません".to_string())?;
    let relative = value
        .get("editableFieldExtension")
        .and_then(|entry| entry.as_str())
        .map(str::trim)
        .filter(|entry| !entry.is_empty());
    match relative {
        None => Ok(None),
        Some(relative) => resolve_workspace_relative_path(workspace_file, relative)
            .map(Some)
            .ok_or_else(|| "設定ファイルのパスを解決できません。".to_string()),
    }
}

pub fn read_workspace_json_value(workspace_file: &Path) -> Result<serde_json::Value, String> {
    if !workspace_file.is_absolute() {
        return Err("設定ファイルのパスが不正です。".to_string());
    }
    if !workspace_file.is_file() {
        return Err("設定ファイルを開けません。".to_string());
    }
    let text = std::fs::read_to_string(workspace_file)
        .map_err(|e| format!("設定ファイルを開けません: {}", e))?;
    if text.len() as u64 > MAX_WORKSPACE_BYTES {
        return Err("設定ファイルが大きすぎます（上限 64 KB）".to_string());
    }
    serde_json::from_str(&text).map_err(|_| "設定ファイルの形式が正しくありません".to_string())
}

pub fn write_workspace_json_value(
    workspace_file: &Path,
    value: &serde_json::Value,
) -> Result<(), String> {
    let text = serde_json::to_string_pretty(value)
        .map_err(|e| format!("JSON を書けません: {}", e))?;
    super::write_utf8_atomic(workspace_file, &format!("{}\n", text))
}

pub fn set_workspace_editable_field_extension_relative(
    workspace_file: &Path,
    relative: Option<&str>,
) -> Result<(), String> {
    let mut value = read_workspace_json_value(workspace_file)?;
    let object = value
        .as_object_mut()
        .ok_or_else(|| "設定ファイルの形式が正しくありません".to_string())?;
    match relative {
        Some(path) => {
            object.insert(
                "editableFieldExtension".to_string(),
                serde_json::Value::String(path.to_string()),
            );
        }
        None => {
            object.remove("editableFieldExtension");
        }
    }
    write_workspace_json_value(workspace_file, &value)
}

pub fn read_workspace_statuses_path(workspace_file: &Path) -> Result<Option<PathBuf>, String> {
    if !workspace_file.is_absolute() {
        return Err("設定ファイルのパスが不正です。".to_string());
    }
    if !workspace_file.is_file() {
        return Err("設定ファイルを開けません。".to_string());
    }
    let text = std::fs::read_to_string(workspace_file)
        .map_err(|e| format!("設定ファイルを開けません: {}", e))?;
    if text.len() as u64 > MAX_WORKSPACE_BYTES {
        return Err("設定ファイルが大きすぎます（上限 64 KB）".to_string());
    }
    let value: serde_json::Value = serde_json::from_str(&text)
        .map_err(|_| "設定ファイルの形式が正しくありません".to_string())?;
    let relative = value
        .get("statuses")
        .and_then(|entry| entry.as_str())
        .map(str::trim)
        .filter(|entry| !entry.is_empty());
    match relative {
        None => Ok(None),
        Some(relative) => resolve_workspace_relative_path(workspace_file, relative)
            .map(Some)
            .ok_or_else(|| "設定ファイルのパスを解決できません。".to_string()),
    }
}

pub fn read_workspace_colors_path(workspace_file: &Path) -> Result<Option<PathBuf>, String> {
    if !workspace_file.is_absolute() {
        return Err("設定ファイルのパスが不正です。".to_string());
    }
    if !workspace_file.is_file() {
        return Err("設定ファイルを開けません。".to_string());
    }
    let text = std::fs::read_to_string(workspace_file)
        .map_err(|e| format!("設定ファイルを開けません: {}", e))?;
    if text.len() as u64 > MAX_WORKSPACE_BYTES {
        return Err("設定ファイルが大きすぎます（上限 64 KB）".to_string());
    }
    let value: serde_json::Value = serde_json::from_str(&text)
        .map_err(|_| "設定ファイルの形式が正しくありません".to_string())?;
    let relative = value
        .get("colors")
        .and_then(|entry| entry.as_str())
        .map(str::trim)
        .filter(|entry| !entry.is_empty());
    match relative {
        None => Ok(None),
        Some(relative) => resolve_workspace_relative_path(workspace_file, relative)
            .map(Some)
            .ok_or_else(|| "設定ファイルのパスを解決できません。".to_string()),
    }
}

pub fn read_workspace_members_path(workspace_file: &Path) -> Result<Option<PathBuf>, String> {
    if !workspace_file.is_absolute() {
        return Err("設定ファイルのパスが不正です。".to_string());
    }
    if !workspace_file.is_file() {
        return Err("設定ファイルを開けません。".to_string());
    }
    let text = std::fs::read_to_string(workspace_file)
        .map_err(|e| format!("設定ファイルを開けません: {}", e))?;
    if text.len() as u64 > MAX_WORKSPACE_BYTES {
        return Err("設定ファイルが大きすぎます（上限 64 KB）".to_string());
    }
    let value: serde_json::Value = serde_json::from_str(&text)
        .map_err(|_| "設定ファイルの形式が正しくありません".to_string())?;
    let relative = value
        .get("members")
        .and_then(|entry| entry.as_str())
        .map(str::trim)
        .filter(|entry| !entry.is_empty());
    match relative {
        None => Ok(None),
        Some(relative) => resolve_workspace_relative_path(workspace_file, relative)
            .map(Some)
            .ok_or_else(|| "設定ファイルのパスを解決できません。".to_string()),
    }
}

pub const SAVE_WORKSPACE_SYMLINK: &str = "シンボリックリンクの場所には保存できません。";
pub const SAVE_WORKSPACE_SCHEDULE_TARGET: &str =
    "選んだファイルはスケジュールのファイルなので、上書きしません。";
pub const SAVE_WORKSPACE_PARTIAL_UNBOUND: &str =
    "途中まで書いたファイルはそのまま残っています。このウィンドウは設定ファイルでは開いていません。";
pub const SAVE_WORKSPACE_PARTIAL_BOUND: &str =
    "途中まで書いたファイルはそのまま残っています。このウィンドウの設定ファイルは変えていません。";

#[derive(Debug, Clone, serde::Deserialize)]
pub struct WorkspaceSaveCopyInput {
    pub path: String,
    pub contents: String,
}

fn opened_json_looks_like_schedule(value: &serde_json::Value) -> bool {
    let Some(obj) = value.as_object() else {
        return false;
    };
    if obj.contains_key("categories")
        || obj.contains_key("milestones")
        || obj.contains_key("milestoneGroups")
    {
        return true;
    }
    obj.get("schemaVersion")
        .and_then(|entry| entry.as_i64())
        .is_some_and(|version| version >= 3)
}

fn save_target_preflight_symlink(path: &Path) -> Result<(), String> {
    if let Some(parent) = path.parent() {
        if !parent.as_os_str().is_empty() {
            let meta = std::fs::symlink_metadata(parent)
                .map_err(|e| format!("フォルダを確認できません: {}", e))?;
            if meta.file_type().is_symlink() {
                return Err(SAVE_WORKSPACE_SYMLINK.to_string());
            }
        }
    }
    if let Ok(meta) = std::fs::symlink_metadata(path) {
        if meta.file_type().is_symlink() {
            return Err(SAVE_WORKSPACE_SYMLINK.to_string());
        }
    }
    Ok(())
}

pub fn save_workspace_at_path(
    workspace_path: &Path,
    workspace_text: &str,
    schedule_path: &Path,
    copies: &[WorkspaceSaveCopyInput],
    was_bound: bool,
) -> Result<(), String> {
    if workspace_text.len() as u64 > MAX_WORKSPACE_BYTES {
        return Err("設定ファイルが大きすぎます（上限 64 KB）".to_string());
    }
    if paths_denote_same_file(workspace_path, schedule_path) {
        return Err(SAVE_WORKSPACE_SCHEDULE_TARGET.to_string());
    }
    for copy in copies {
        if paths_denote_same_file(Path::new(&copy.path), schedule_path) {
            return Err(SAVE_WORKSPACE_SCHEDULE_TARGET.to_string());
        }
    }
    save_target_preflight_symlink(workspace_path)?;
    for copy in copies {
        save_target_preflight_symlink(Path::new(&copy.path))?;
    }
    if workspace_path.exists() {
        if let Ok(text) = std::fs::read_to_string(workspace_path) {
            if let Ok(value) = serde_json::from_str::<serde_json::Value>(&text) {
                if opened_json_looks_like_schedule(&value) {
                    return Err(SAVE_WORKSPACE_SCHEDULE_TARGET.to_string());
                }
            }
        }
    }
    let partial_note = if was_bound {
        SAVE_WORKSPACE_PARTIAL_BOUND
    } else {
        SAVE_WORKSPACE_PARTIAL_UNBOUND
    };
    let mut wrote_any = false;
    for copy in copies {
        let target = Path::new(&copy.path);
        if let Err(error) = super::write_utf8_atomic(target, &copy.contents) {
            return Err(if wrote_any {
                format!("{}\n{}", error, partial_note)
            } else {
                error
            });
        }
        wrote_any = true;
    }
    if let Err(error) = super::write_utf8_atomic(workspace_path, workspace_text) {
        return Err(if wrote_any {
            format!("{}\n{}", error, partial_note)
        } else {
            error
        });
    }
    Ok(())
}

pub fn set_workspace_colors_relative(
    workspace_file: &Path,
    relative: Option<&str>,
) -> Result<(), String> {
    let mut value = read_workspace_json_value(workspace_file)?;
    let object = value
        .as_object_mut()
        .ok_or_else(|| "設定ファイルの形式が正しくありません".to_string())?;
    match relative {
        Some(path) => {
            object.insert(
                "colors".to_string(),
                serde_json::Value::String(path.to_string()),
            );
        }
        None => {
            object.remove("colors");
        }
    }
    write_workspace_json_value(workspace_file, &value)
}

#[cfg(test)]
mod export_tests {
    use super::*;
    use std::fs;
    use tempfile::tempdir;

    #[test]
    fn rejects_nonempty_export_folder() {
        let dir = tempdir().expect("tempdir");
        fs::write(dir.path().join("plan.json"), "{}").expect("write");
        let err = ensure_export_folder_ready(dir.path()).expect_err("reject");
        assert_eq!(err, EXPORT_FOLDER_NOT_EMPTY);
    }

    #[test]
    fn allows_ds_store_only_folder() {
        let dir = tempdir().expect("tempdir");
        fs::write(dir.path().join(".DS_Store"), "x").expect("write");
        ensure_export_folder_ready(dir.path()).expect("empty enough");
    }

    #[test]
    fn allows_atomic_write_temp_only_folder() {
        let dir = tempdir().expect("tempdir");
        fs::write(dir.path().join(".tmpAlTqLc"), "partial").expect("write");
        ensure_export_folder_ready(dir.path()).expect("empty enough");
    }

    #[cfg(unix)]
    #[test]
    fn rejects_symlink_export_folder() {
        let dir = tempdir().expect("tempdir");
        let target = dir.path().join("real");
        fs::create_dir(&target).expect("mkdir");
        let link = dir.path().join("link");
        std::os::unix::fs::symlink(&target, &link).expect("symlink");
        let err = ensure_export_folder_ready(&link).expect_err("reject");
        assert_eq!(err, EXPORT_FOLDER_SYMLINK);
    }

    #[test]
    fn partial_note_appended_when_requested() {
        let message = export_error_with_partial("失敗".to_string(), true);
        assert!(message.contains(EXPORT_PARTIAL_NOTE));
        let message = export_error_with_partial("失敗".to_string(), false);
        assert!(!message.contains(EXPORT_PARTIAL_NOTE));
    }

    #[test]
    fn unique_export_filename_avoids_collision_with_fields_suffix() {
        let mut used = HashSet::from(["sample.fields.json".to_string()]);
        let name = unique_export_filename("sample.fields.json", "json", &mut used);
        assert_eq!(name, "sample-2.fields.json");
        assert!(used.contains("sample-2.fields.json"));
    }

    #[test]
    fn unique_export_filename_returns_sanitized_first() {
        let mut used = HashSet::new();
        let name = unique_export_filename("risk.fields.json", "json", &mut used);
        assert_eq!(name, "risk.fields.json");
    }

    #[test]
    fn resolves_statuses_path_next_to_workspace() {
        let dir = tempdir().expect("tempdir");
        let workspace = dir.path().join("ws").join("workspace.json");
        fs::create_dir_all(workspace.parent().expect("parent")).expect("mkdir");
        fs::write(&workspace, r#"{"schemaVersion":1,"schedule":"p.json","statuses":"team.statuses.json"}"#)
            .expect("write");
        let statuses = dir.path().join("ws").join("team.statuses.json");
        fs::write(&statuses, "{}").expect("write statuses");
        let resolved =
            read_workspace_statuses_path(&workspace).expect("read").expect("path");
        assert!(paths_denote_same_file(&resolved, &statuses));
    }

    #[test]
    fn resolves_editable_field_extension_path() {
        let dir = tempdir().expect("tempdir");
        let workspace = dir.path().join("workspace.json");
        fs::write(
            &workspace,
            r#"{"schemaVersion":1,"schedule":"p.json","editableFieldExtension":"custom.fields.json"}"#,
        )
        .expect("write");
        let extension = dir.path().join("custom.fields.json");
        fs::write(&extension, "{}").expect("write extension");
        let resolved = read_workspace_editable_field_extension_path(&workspace)
            .expect("read")
            .expect("path");
        assert!(paths_denote_same_file(&resolved, &extension));
    }

    #[test]
    fn set_and_clear_editable_field_extension_relative() {
        let dir = tempdir().expect("tempdir");
        let workspace = dir.path().join("workspace.json");
        fs::write(
            &workspace,
            r#"{"schemaVersion":1,"schedule":"p.json"}"#,
        )
        .expect("write");
        set_workspace_editable_field_extension_relative(&workspace, Some("custom.fields.json"))
            .expect("set");
        let path = read_workspace_editable_field_extension_path(&workspace)
            .expect("read")
            .expect("path");
        assert_eq!(path.file_name().unwrap().to_str(), Some("custom.fields.json"));
        set_workspace_editable_field_extension_relative(&workspace, None).expect("clear");
        assert!(
            read_workspace_editable_field_extension_path(&workspace)
                .expect("read")
                .is_none()
        );
    }

    // feature: FILE-12
    #[test]
    fn save_workspace_at_path_refuses_the_open_schedule_path() {
        let dir = tempdir().expect("tempdir");
        let path = dir.path().join("plan.json");
        let err = save_workspace_at_path(
            &path,
            "{}\n",
            &path,
            &[],
            false,
        )
        .expect_err("reject");
        assert_eq!(err, SAVE_WORKSPACE_SCHEDULE_TARGET);
    }

    // feature: FILE-12
    #[test]
    fn save_workspace_at_path_refuses_a_schedule_json_target() {
        let dir = tempdir().expect("tempdir");
        let target = dir.path().join("workspace.json");
        fs::write(&target, r#"{"schemaVersion":3,"categories":[]}"#).expect("write");
        let schedule = dir.path().join("plan.json");
        let err = save_workspace_at_path(
            &target,
            r#"{"schemaVersion":1,"schedule":"plan.json"}"#,
            &schedule,
            &[],
            false,
        )
        .expect_err("reject");
        assert!(err.contains("選んだファイルはスケジュールのファイルなので、上書きしません。"));
        let unchanged = fs::read_to_string(&target).expect("read");
        assert!(unchanged.contains("categories"));
    }

    // feature: FILE-12
    #[cfg(unix)]
    #[test]
    fn save_workspace_at_path_refuses_a_symlink_parent() {
        let dir = tempdir().expect("tempdir");
        let real = dir.path().join("real");
        fs::create_dir(&real).expect("mkdir");
        let link = dir.path().join("link");
        std::os::unix::fs::symlink(&real, &link).expect("symlink");
        let workspace = link.join("workspace.json");
        let schedule = dir.path().join("plan.json");
        fs::write(&schedule, "{}").expect("schedule");
        let err = save_workspace_at_path(
            &workspace,
            r#"{"schemaVersion":1,"schedule":"../plan.json"}"#,
            &schedule,
            &[],
            false,
        )
        .expect_err("reject");
        assert_eq!(err, SAVE_WORKSPACE_SYMLINK);
    }

    // feature: FILE-12
    #[test]
    fn save_workspace_at_path_refuses_copy_on_schedule_path() {
        let dir = tempdir().expect("tempdir");
        let schedule = dir.path().join("members.json");
        fs::write(&schedule, "{}").expect("schedule");
        let workspace = dir.path().join("workspace.json");
        let copies = vec![WorkspaceSaveCopyInput {
            path: schedule.to_string_lossy().into_owned(),
            contents: "{}\n".to_string(),
        }];
        let err = save_workspace_at_path(
            &workspace,
            r#"{"schemaVersion":1,"schedule":"members.json"}"#,
            &schedule,
            &copies,
            false,
        )
        .expect_err("reject");
        assert_eq!(err, SAVE_WORKSPACE_SCHEDULE_TARGET);
        assert!(!workspace.exists());
    }

    // feature: FILE-12
    #[cfg(unix)]
    #[test]
    fn save_workspace_at_path_preflight_symlink_skips_all_writes() {
        let dir = tempdir().expect("tempdir");
        let schedule = dir.path().join("plan.json");
        fs::write(&schedule, "{}").expect("schedule");
        let real = dir.path().join("real");
        fs::create_dir(&real).expect("mkdir");
        let link = dir.path().join("link");
        std::os::unix::fs::symlink(&real, &link).expect("symlink");
        let members = dir.path().join("members.json");
        let copies = vec![
            WorkspaceSaveCopyInput {
                path: members.to_string_lossy().into_owned(),
                contents: "{}\n".to_string(),
            },
            WorkspaceSaveCopyInput {
                path: link.join("colors.json").to_string_lossy().into_owned(),
                contents: "{}\n".to_string(),
            },
        ];
        let workspace = dir.path().join("workspace.json");
        let err = save_workspace_at_path(
            &workspace,
            r#"{"schemaVersion":1,"schedule":"plan.json"}"#,
            &schedule,
            &copies,
            false,
        )
        .expect_err("reject");
        assert_eq!(err, SAVE_WORKSPACE_SYMLINK);
        assert!(!fs::metadata(&members).is_ok());
        assert!(!workspace.exists());
    }

    // feature: FILE-12
    #[cfg(unix)]
    #[test]
    fn save_workspace_at_path_leaves_a_broken_symlink_in_place() {
        let dir = tempdir().expect("tempdir");
        let schedule = dir.path().join("plan.json");
        fs::write(&schedule, "{}").expect("schedule");
        let missing = dir.path().join("missing.json");
        let link = dir.path().join("workspace.json");
        std::os::unix::fs::symlink(&missing, &link).expect("symlink");
        let err = save_workspace_at_path(
            &link,
            r#"{"schemaVersion":1,"schedule":"plan.json"}"#,
            &schedule,
            &[],
            false,
        )
        .expect_err("reject");
        assert_eq!(err, SAVE_WORKSPACE_SYMLINK);
        assert!(link.symlink_metadata().expect("symlink").file_type().is_symlink());
    }

    // feature: FILE-12
    #[test]
    fn save_workspace_at_path_keeps_written_copies_when_a_later_write_fails() {
        let dir = tempdir().expect("tempdir");
        let schedule = dir.path().join("plan.json");
        fs::write(&schedule, "{}").expect("schedule");
        let members = dir.path().join("members.json");
        let workspace_dir = dir.path().join("subdir");
        fs::create_dir(&workspace_dir).expect("mkdir");
        let copies = vec![WorkspaceSaveCopyInput {
            path: members.to_string_lossy().into_owned(),
            contents: "{}\n".to_string(),
        }];
        let message = save_workspace_at_path(
            &workspace_dir,
            r#"{"schemaVersion":1,"schedule":"plan.json"}"#,
            &schedule,
            &copies,
            false,
        )
        .expect_err("partial");
        assert!(fs::metadata(&members).is_ok());
        assert!(message.contains(SAVE_WORKSPACE_PARTIAL_UNBOUND));
    }

    #[test]
    fn rejects_mismatched_statuses_target() {
        let dir = tempdir().expect("tempdir");
        let workspace = dir.path().join("workspace.json");
        fs::write(
            &workspace,
            r#"{"schemaVersion":1,"schedule":"p.json","statuses":"a.statuses.json"}"#,
        )
        .expect("write");
        let expected = read_workspace_statuses_path(&workspace)
            .expect("read")
            .expect("path");
        let other = dir.path().join("other.statuses.json");
        assert!(!paths_denote_same_file(&other, &expected));
    }
}

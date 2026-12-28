//! OS ファイルダイアログの種類（フィルタ）。rfd は拡張子の前に `*.` を付ける。

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct DialogFilterSpec {
    pub name: String,
    pub extension: String,
}

#[cfg(target_os = "macos")]
fn json_only_filter() -> Vec<DialogFilterSpec> {
    vec![DialogFilterSpec {
        name: "JSON".into(),
        extension: "json".into(),
    }]
}

#[cfg(not(target_os = "macos"))]
fn json_only_filter() -> Vec<DialogFilterSpec> {
    vec![DialogFilterSpec {
        name: "JSON".into(),
        extension: "json".into(),
    }]
}

#[cfg(not(target_os = "macos"))]
fn schedule_then_json_filters() -> Vec<DialogFilterSpec> {
    vec![
        DialogFilterSpec {
            name: "スケジュール".into(),
            extension: "schedule.json".into(),
        },
        DialogFilterSpec {
            name: "JSON".into(),
            extension: "json".into(),
        },
    ]
}

#[cfg(not(target_os = "macos"))]
fn json_then_schedule_filters() -> Vec<DialogFilterSpec> {
    vec![
        DialogFilterSpec {
            name: "JSON".into(),
            extension: "json".into(),
        },
        DialogFilterSpec {
            name: "スケジュール".into(),
            extension: "schedule.json".into(),
        },
    ]
}

/// 「開く」用。`workspace.json` などを種類を切り替えずに開けるよう、JSON を先にする。
#[cfg(not(target_os = "macos"))]
pub fn schedule_open_filters() -> Vec<DialogFilterSpec> {
    json_then_schedule_filters()
}

#[cfg(target_os = "macos")]
pub fn schedule_open_filters() -> Vec<DialogFilterSpec> {
    json_only_filter()
}

/// 「別名保存」用。既定の種類を `schedule.json` にする。
#[cfg(not(target_os = "macos"))]
pub fn schedule_save_as_filters() -> Vec<DialogFilterSpec> {
    schedule_then_json_filters()
}

#[cfg(target_os = "macos")]
pub fn schedule_save_as_filters() -> Vec<DialogFilterSpec> {
    json_only_filter()
}

/// 「設定ファイルを保存」用。macOS / Windows / Linux とも JSON のみ。
pub fn workspace_save_filters() -> Vec<DialogFilterSpec> {
    json_only_filter()
}

#[cfg(not(target_os = "macos"))]
pub fn members_import_filters() -> Vec<DialogFilterSpec> {
    vec![
        DialogFilterSpec {
            name: "members.json".into(),
            extension: "members.json".into(),
        },
        DialogFilterSpec {
            name: "JSON".into(),
            extension: "json".into(),
        },
    ]
}

#[cfg(target_os = "macos")]
pub fn members_import_filters() -> Vec<DialogFilterSpec> {
    json_only_filter()
}

#[cfg(not(target_os = "macos"))]
pub fn calendar_import_filters() -> Vec<DialogFilterSpec> {
    vec![
        DialogFilterSpec {
            name: "calendar.json".into(),
            extension: "calendar.json".into(),
        },
        DialogFilterSpec {
            name: "JSON".into(),
            extension: "json".into(),
        },
    ]
}

#[cfg(target_os = "macos")]
pub fn calendar_import_filters() -> Vec<DialogFilterSpec> {
    json_only_filter()
}

#[cfg(test)]
mod tests {
    use super::*;

    // feature: FILE-03
    #[cfg(not(target_os = "macos"))]
    #[test]
    fn schedule_open_filters_default_to_json_then_schedule_suffix() {
        let filters = schedule_open_filters();
        assert_eq!(filters.len(), 2);
        assert_eq!(filters[0].name, "JSON");
        assert_eq!(filters[0].extension, "json");
        assert_eq!(filters[1].name, "スケジュール");
        assert_eq!(filters[1].extension, "schedule.json");
    }

    // feature: FILE-03
    #[cfg(not(target_os = "macos"))]
    #[test]
    fn schedule_save_as_filters_default_to_schedule_suffix_then_json() {
        let filters = schedule_save_as_filters();
        assert_eq!(filters.len(), 2);
        assert_eq!(filters[0].name, "スケジュール");
        assert_eq!(filters[0].extension, "schedule.json");
        assert_eq!(filters[1].name, "JSON");
        assert_eq!(filters[1].extension, "json");
    }

    #[cfg(not(target_os = "macos"))]
    #[test]
    fn members_filters_default_to_members_suffix_then_json() {
        let filters = members_import_filters();
        assert_eq!(filters.len(), 2);
        assert_eq!(filters[0].name, "members.json");
        assert_eq!(filters[0].extension, "members.json");
        assert_eq!(filters[1].name, "JSON");
        assert_eq!(filters[1].extension, "json");
    }

    #[cfg(not(target_os = "macos"))]
    #[test]
    fn calendar_filters_default_to_calendar_suffix_then_json() {
        let filters = calendar_import_filters();
        assert_eq!(filters.len(), 2);
        assert_eq!(filters[0].name, "calendar.json");
        assert_eq!(filters[0].extension, "calendar.json");
        assert_eq!(filters[1].name, "JSON");
        assert_eq!(filters[1].extension, "json");
    }

    // feature: FILE-03
    #[cfg(target_os = "macos")]
    #[test]
    fn macos_schedule_open_keeps_a_single_json_filter() {
        let filters = schedule_open_filters();
        assert_eq!(filters.len(), 1);
        assert_eq!(filters[0].name, "JSON");
        assert_eq!(filters[0].extension, "json");
    }

    // feature: FILE-03
    #[cfg(target_os = "macos")]
    #[test]
    fn macos_schedule_save_as_keeps_a_single_json_filter() {
        let filters = schedule_save_as_filters();
        assert_eq!(filters.len(), 1);
        assert_eq!(filters[0].name, "JSON");
        assert_eq!(filters[0].extension, "json");
    }

    #[cfg(target_os = "macos")]
    #[test]
    fn macos_other_json_dialogs_keep_a_single_json_filter() {
        for filters in [members_import_filters(), calendar_import_filters()] {
            assert_eq!(filters.len(), 1);
            assert_eq!(filters[0].name, "JSON");
            assert_eq!(filters[0].extension, "json");
        }
    }

    // feature: FILE-12
    #[test]
    fn workspace_save_filters_are_json_only() {
        let filters = workspace_save_filters();
        assert_eq!(filters.len(), 1);
        assert_eq!(filters[0].name, "JSON");
        assert_eq!(filters[0].extension, "json");
    }
}
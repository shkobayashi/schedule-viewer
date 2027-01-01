// 責務: 設定のカレンダー節の文言を返す。
import type { SettingsCatalogSectionKindCopy } from "./settingsCatalogSectionCopy";
import { SETTINGS_CATALOG_SHARED_COPY } from "./settingsCatalogSectionCopy";

export const calendarSettingsCatalogCopy: SettingsCatalogSectionKindCopy = {
  radioGroupName: "calendarCatalog",
  selectedFallback: "未設定（土日を塗る）",
  emptyListMessage: "取り込み済みのカレンダーはありません。",
  selectFailure: "カレンダーを選択できませんでした。",
  deleteFailure: "カレンダーを削除できませんでした。",
  confirmPlacement: "beforeList",
  confirm: {
    ariaLabel: "上書きの確認",
    body: (catalogId) => `「${catalogId}」は既にあります。上書きしますか。`,
    confirmButton: "上書きする",
    cancelButton: "やめる",
  },
  clearSelectionMode: "whenAnyCatalog",
};

export const CALENDAR_SETTINGS_CATALOG_UI = {
  removeButton: "削除",
  removeButtonAriaLabel: (catalogLabel: string) => `${catalogLabel} を削除`,
} as const;

export const CALENDAR_SETTINGS_NOTE =
  "稼働日のカレンダーは、いくつでも取り込めます。どれで塗るかは、ウィンドウごとに選べます。未選択のときは土日を塗ります。タスクの移動と期間は暦日のままです。スケジュール JSON には含めません。";

export { SETTINGS_CATALOG_SHARED_COPY };
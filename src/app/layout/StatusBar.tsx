import {
  CALENDAR_CATALOG_LOAD_FAILURE_STATUS_LABEL,
  COLOR_CATALOG_LOAD_FAILURE_STATUS_LABEL,
  isCalendarsCatalogSelectionClearedNotice,
  FIELD_EXTENSION_CATALOG_LOAD_FAILURE_STATUS_LABEL,
  isColorsCatalogSelectionClearedNotice,
  isFieldExtensionsCatalogSelectionClearedNotice,
  isMembersCatalogSelectionClearedNotice,
  isStatusesCatalogSelectionClearedNotice,
  MEMBER_CATALOG_LOAD_FAILURE_STATUS_LABEL,
  STATUS_CATALOG_LOAD_FAILURE_STATUS_LABEL,
} from "../../features/catalogs/model/catalogSelectionCleared";
import type { GridTier } from "../../core/schedule/timeline";

type StatusBarProps = {
  fileName: string;
  saveStatus: string;
  saveStatusClickable: boolean;
  onSaveStatusClick: () => void;
  membersCatalogLabel: string | null;
  membersCatalogError: string | null;
  statusesCatalogError?: string | null;
  fieldExtensionsCatalogError?: string | null;
  calendarError: string | null;
  colorsCatalogError: string | null;
  tier: GridTier;
  visibleTaskCount: number;
  totalTaskCount: number;
  showDeferredReload: boolean;
  onDeferredReload: () => void;
  onOpenSettingsMembers: () => void;
  onOpenSettingsCalendar: () => void;
  onOpenShortcuts: () => void;
  /** 初回の保存前だけ出すヒント（ピル） */
  saveHint?: string | null;
};

function tierLabel(tier: GridTier): string {
  if (tier === "day") return "日表示";
  if (tier === "week") return "週表示";
  return "月表示";
}

export function StatusBar({
  fileName,
  saveStatus,
  saveStatusClickable,
  onSaveStatusClick,
  membersCatalogLabel,
  membersCatalogError,
  statusesCatalogError = null,
  fieldExtensionsCatalogError = null,
  calendarError,
  colorsCatalogError,
  tier,
  visibleTaskCount,
  totalTaskCount,
  showDeferredReload,
  onDeferredReload,
  onOpenSettingsMembers,
  onOpenSettingsCalendar,
  onOpenShortcuts,
  saveHint = null,
}: StatusBarProps) {
  return (
    <footer className="status-bar" role="contentinfo">
      {saveHint ? (
        <span className="status-bar-first-run-hint" role="note">
          {saveHint}
        </span>
      ) : null}
      <div className="status-bar-group">
        <span className="status-bar-item status-bar-file">{fileName}</span>
        <span className="status-bar-sep" aria-hidden="true">
          ·
        </span>
        {saveStatusClickable ? (
          <button
            type="button"
            className="status-bar-link status-bar-unsaved"
            onClick={onSaveStatusClick}
            title="差分を表示"
          >
            {saveStatus}
          </button>
        ) : (
          <span className="status-bar-item">{saveStatus}</span>
        )}
      </div>
      {showDeferredReload ? (
        <button type="button" className="status-bar-action" onClick={onDeferredReload}>
          ファイルに更新あり — 確認する
        </button>
      ) : null}
      {membersCatalogError ? (
        <button
          type="button"
          className="status-bar-warning"
          title={membersCatalogError}
          onClick={onOpenSettingsMembers}
        >
          {isMembersCatalogSelectionClearedNotice(membersCatalogError)
            ? membersCatalogError
            : MEMBER_CATALOG_LOAD_FAILURE_STATUS_LABEL}
        </button>
      ) : membersCatalogLabel ? (
        <span
          className="status-bar-item status-bar-file"
          title={membersCatalogLabel}
        >
          {membersCatalogLabel}
        </span>
      ) : null}
      {statusesCatalogError ? (
        <span
          className="status-bar-warning"
          role="status"
          title={statusesCatalogError}
        >
          {isStatusesCatalogSelectionClearedNotice(statusesCatalogError)
            ? statusesCatalogError
            : STATUS_CATALOG_LOAD_FAILURE_STATUS_LABEL}
        </span>
      ) : null}
      {fieldExtensionsCatalogError ? (
        <span
          className="status-bar-warning"
          role="status"
          title={fieldExtensionsCatalogError}
        >
          {isFieldExtensionsCatalogSelectionClearedNotice(fieldExtensionsCatalogError)
            ? fieldExtensionsCatalogError
            : FIELD_EXTENSION_CATALOG_LOAD_FAILURE_STATUS_LABEL}
        </span>
      ) : null}
      {calendarError ? (
        <button
          type="button"
          className="status-bar-warning"
          title={calendarError}
          onClick={onOpenSettingsCalendar}
        >
          {isCalendarsCatalogSelectionClearedNotice(calendarError)
            ? calendarError
            : CALENDAR_CATALOG_LOAD_FAILURE_STATUS_LABEL}
        </button>
      ) : null}
      {colorsCatalogError ? (
        <span
          className="status-bar-warning"
          role="status"
          title={colorsCatalogError}
        >
          {isColorsCatalogSelectionClearedNotice(colorsCatalogError)
            ? colorsCatalogError
            : COLOR_CATALOG_LOAD_FAILURE_STATUS_LABEL}
        </span>
      ) : null}
      <span className="status-bar-item">{tierLabel(tier)}</span>
      <span className="status-bar-item status-bar-count">
        {totalTaskCount}件中{visibleTaskCount}件を表示
      </span>
      <button
        type="button"
        className="status-bar-link"
        onClick={onOpenShortcuts}
        title="ショートカット一覧（?、F1）"
      >
        ? ショートカット
      </button>
    </footer>
  );
}

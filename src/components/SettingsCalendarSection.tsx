import { useState } from "react";
import type { AppCalendarSettings } from "../features/catalogs/io/calendarAppData";
import { calendarCatalogIdFromFilename } from "../features/catalogs/model/calendarCatalogId";
import { pickCalendarJsonFile } from "../features/catalogs/io/calendarAppData";
import {
  calendarDocumentToJson,
  defaultWeekendCalendarDocument,
  nextCalendarCatalogId,
} from "../features/catalogs/model/calendarEdit";
import { isCalendarsCatalogSelectionClearedNotice } from "../features/catalogs/model/catalogSelectionCleared";
import {
  formatCalendarValidationErrors,
  validateCalendar,
} from "../core/catalog/validateCalendar";
import {
  CALENDAR_SETTINGS_CATALOG_UI,
  CALENDAR_SETTINGS_NOTE,
  calendarSettingsCatalogCopy,
  SETTINGS_CATALOG_SHARED_COPY,
} from "../features/catalogs/model/settingsCalendarSectionCopy";

export type SettingsCalendarSectionProps = {
  settings: AppCalendarSettings;
  selectedCatalogLabel: string | null;
  loadError: string | null;
  onImport: (catalogId: string, contents: string, overwrite: boolean) => Promise<void>;
  onSelectCatalog: (catalogId: string | null) => Promise<void>;
  onDeleteCatalog: (catalogId: string) => Promise<void>;
  onCreateBlank: (catalogId: string, contents: string) => Promise<void>;
  onCopySelected: (catalogId: string, contents: string) => Promise<void>;
  readSelectedBody: () => Promise<string | null>;
};

/** 設定の「稼働日」欄。一覧の取り込み・選択・削除・新規・コピー。 */
export function SettingsCalendarSection({
  settings,
  selectedCatalogLabel,
  loadError,
  onImport,
  onSelectCatalog,
  onDeleteCatalog,
  onCreateBlank,
  onCopySelected,
  readSelectedBody,
}: SettingsCalendarSectionProps) {
  const kindCopy = calendarSettingsCatalogCopy;
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState<{
    catalogId: string;
    contents: string;
  } | null>(null);

  const run = async (action: () => Promise<void>, failure: string) => {
    setBusy(true);
    setMessage(null);
    try {
      await action();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : failure);
    } finally {
      setBusy(false);
    }
  };

  const runImport = async (
    catalogId: string,
    contents: string,
    overwrite: boolean,
  ) => {
    setBusy(true);
    setMessage(null);
    try {
      await onImport(catalogId, contents, overwrite);
      setMessage(SETTINGS_CATALOG_SHARED_COPY.importSuccess(catalogId));
      setPending(null);
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : SETTINGS_CATALOG_SHARED_COPY.importFailure,
      );
    } finally {
      setBusy(false);
    }
  };

  const handleImportClick = async () => {
    let pick: Awaited<ReturnType<typeof pickCalendarJsonFile>>;
    try {
      pick = await pickCalendarJsonFile();
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : SETTINGS_CATALOG_SHARED_COPY.importFailure,
      );
      return;
    }
    if (!pick) return;
    let data: unknown;
    try {
      data = JSON.parse(pick.contents.replace(/^\uFEFF/, ""));
    } catch {
      setMessage(SETTINGS_CATALOG_SHARED_COPY.invalidJson);
      return;
    }
    const parsed = validateCalendar(data);
    if (!parsed.ok) {
      setMessage(formatCalendarValidationErrors(parsed.errors));
      return;
    }
    const catalogId = calendarCatalogIdFromFilename(pick.name);
    if (settings.catalogs.some((c) => c.id === catalogId)) {
      setPending({ catalogId, contents: pick.contents });
      return;
    }
    await runImport(catalogId, pick.contents, false);
  };

  const handleCreateBlank = () => {
    const ids = settings.catalogs.map((c) => c.id);
    const catalogId = nextCalendarCatalogId(ids);
    const contents = calendarDocumentToJson(defaultWeekendCalendarDocument());
    void run(
      () => onCreateBlank(catalogId, contents),
      "カレンダーを作成できませんでした。",
    );
  };

  const handleCopy = () => {
    if (!settings.selectedCatalogId) return;
    void run(async () => {
      const body = await readSelectedBody();
      if (!body) {
        throw new Error("コピー元のカレンダーを読み込めませんでした。");
      }
      const ids = settings.catalogs.map((c) => c.id);
      const catalogId = nextCalendarCatalogId(ids);
      await onCopySelected(catalogId, body);
    }, "カレンダーをコピーできませんでした。");
  };

  const confirmDialog = pending ? (
    <div
      className="settings-confirm"
      role="alertdialog"
      aria-label={kindCopy.confirm.ariaLabel}
    >
      <p>{kindCopy.confirm.body(pending.catalogId)}</p>
      <div className="settings-actions">
        <button
          type="button"
          className="toolbar-btn"
          disabled={busy}
          onClick={() => void runImport(pending.catalogId, pending.contents, true)}
        >
          {kindCopy.confirm.confirmButton}
        </button>
        <button
          type="button"
          className="toolbar-btn"
          disabled={busy}
          onClick={() => setPending(null)}
        >
          {kindCopy.confirm.cancelButton}
        </button>
      </div>
    </div>
  ) : null;

  const catalogList = (
    <ul className="settings-catalog-list">
      {settings.catalogs.length === 0 ? (
        <li className="muted">{kindCopy.emptyListMessage}</li>
      ) : (
        settings.catalogs.map((catalog) => (
          <li key={catalog.id}>
            <label className="settings-catalog-row">
              <input
                type="radio"
                name={kindCopy.radioGroupName}
                checked={settings.selectedCatalogId === catalog.id}
                disabled={busy}
                onChange={() =>
                  void run(
                    () => onSelectCatalog(catalog.id),
                    kindCopy.selectFailure,
                  )
                }
              />
              <span>{catalog.label}</span>
            </label>
            <button
              type="button"
              className="toolbar-btn"
              disabled={busy}
              aria-label={CALENDAR_SETTINGS_CATALOG_UI.removeButtonAriaLabel(
                catalog.label,
              )}
              onClick={() =>
                void run(
                  () => onDeleteCatalog(catalog.id),
                  kindCopy.deleteFailure,
                )
              }
            >
              {CALENDAR_SETTINGS_CATALOG_UI.removeButton}
            </button>
          </li>
        ))
      )}
    </ul>
  );

  const clearButton =
    settings.catalogs.length > 0 ? (
      <button
        type="button"
        className="toolbar-btn"
        disabled={busy || settings.selectedCatalogId == null}
        onClick={() =>
          void run(
            () => onSelectCatalog(null),
            SETTINGS_CATALOG_SHARED_COPY.clearSelectionFailure,
          )
        }
      >
        {SETTINGS_CATALOG_SHARED_COPY.clearSelection}
      </button>
    ) : null;

  return (
    <>
      <p className="settings-note">{CALENDAR_SETTINGS_NOTE}</p>
      <p className="settings-current">
        {SETTINGS_CATALOG_SHARED_COPY.currentPrefix}
        {selectedCatalogLabel ?? kindCopy.selectedFallback}
      </p>
      {loadError ? (
        <p className="settings-message" role="alert">
          {loadError}
          {!isCalendarsCatalogSelectionClearedNotice(loadError)
            ? " 表示は土日のみに戻しています。"
            : null}
        </p>
      ) : null}
      <div className="settings-actions">
        <button
          type="button"
          className="toolbar-btn"
          disabled={busy}
          onClick={() => void handleImportClick()}
        >
          {SETTINGS_CATALOG_SHARED_COPY.importButton}
        </button>
        <button
          type="button"
          className="toolbar-btn"
          disabled={busy}
          onClick={handleCreateBlank}
        >
          新しいカレンダー
        </button>
        <button
          type="button"
          className="toolbar-btn"
          disabled={busy || !settings.selectedCatalogId}
          onClick={handleCopy}
        >
          コピーして作る
        </button>
      </div>
      {confirmDialog}
      {catalogList}
      {clearButton}
      {message ? (
        <p className="settings-message" role="status">
          {message}
        </p>
      ) : null}
    </>
  );
}
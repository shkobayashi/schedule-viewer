// 責務: 稼働日カレンダーの読み込みと選択状態を保持する。
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  catalogSelectionClearedMessage,
  CALENDAR_CATALOG_LOAD_FAILURE_STATUS_LABEL,
  wasCatalogSelectionCleared,
} from "../model/catalogSelectionCleared";
import type { CalendarDocument } from "../../../core/catalog/calendarTypes";
import {
  deleteCalendarCatalog,
  importCalendarCatalog,
  loadAppCalendarSettings,
  readCalendarCatalog,
  setSelectedCalendarCatalog,
  type AppCalendarSettings,
} from "../io/calendarAppData";

/** 選んだ稼働日カレンダー。未選択のときは null（土日のみ）。 */
export function useAppCalendar(bumpSharedSettingsRevision: () => void) {
  const [settings, setSettings] = useState<AppCalendarSettings>({
    selectedCatalogId: null,
    catalogs: [],
  });
  const [calendar, setCalendar] = useState<CalendarDocument | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const priorSelectedRef = useRef<string | null>(null);
  const clearedNoticeRef = useRef<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const next = await loadAppCalendarSettings();
      const catalogIds = next.catalogs.map((c) => c.id);
      if (
        wasCatalogSelectionCleared(
          priorSelectedRef.current,
          next.selectedCatalogId,
          catalogIds,
        )
      ) {
        clearedNoticeRef.current = catalogSelectionClearedMessage("calendars");
      }
      priorSelectedRef.current = next.selectedCatalogId;
      setSettings(next);
      if (next.selectedCatalogId) {
        try {
          const doc = await readCalendarCatalog(next.selectedCatalogId);
          setCalendar(doc);
          setError(clearedNoticeRef.current);
        } catch (err) {
          clearedNoticeRef.current = null;
          setCalendar(null);
          setError(
            err instanceof Error
              ? err.message
              : CALENDAR_CATALOG_LOAD_FAILURE_STATUS_LABEL,
          );
        }
      } else {
        setCalendar(null);
        setError(clearedNoticeRef.current);
      }
    } catch (err) {
      clearedNoticeRef.current = null;
      setError(
        err instanceof Error
          ? err.message
          : CALENDAR_CATALOG_LOAD_FAILURE_STATUS_LABEL,
      );
      setCalendar(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const selectCatalog = useCallback(
    async (catalogId: string | null) => {
      clearedNoticeRef.current = null;
      await setSelectedCalendarCatalog(catalogId);
      await refresh();
    },
    [refresh],
  );

  const importCatalog = useCallback(
    async (catalogId: string, contents: string, overwrite: boolean) => {
      await importCalendarCatalog(catalogId, contents, overwrite);
      await setSelectedCalendarCatalog(catalogId);
      await refresh();
      bumpSharedSettingsRevision();
    },
    [bumpSharedSettingsRevision, refresh],
  );

  const saveCatalog = useCallback(
    async (catalogId: string, contents: string, overwrite: boolean) => {
      await importCalendarCatalog(catalogId, contents, overwrite);
      await refresh();
      bumpSharedSettingsRevision();
    },
    [bumpSharedSettingsRevision, refresh],
  );

  const removeCatalog = useCallback(
    async (catalogId: string) => {
      await deleteCalendarCatalog(catalogId);
      await refresh();
      bumpSharedSettingsRevision();
    },
    [bumpSharedSettingsRevision, refresh],
  );

  const selectedCatalogLabel = useMemo(() => {
    if (!settings.selectedCatalogId) return null;
    return (
      settings.catalogs.find((c) => c.id === settings.selectedCatalogId)?.label ??
      settings.selectedCatalogId
    );
  }, [settings]);

  return {
    settings,
    calendar,
    label: selectedCatalogLabel,
    selectedCatalogLabel,
    loading,
    error,
    refresh,
    selectCatalog,
    importCatalog,
    saveCatalog,
    removeCatalog,
  };
}
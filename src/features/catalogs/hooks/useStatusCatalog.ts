// 責務: ステータス一覧の読み込みと選択状態を保持する。
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  catalogSelectionClearedMessage,
  wasCatalogSelectionCleared,
} from "../model/catalogSelectionCleared";
import {
  BUILTIN_STATUS_ITEMS,
  BUILTIN_STATUSES,
  type StatusItem,
} from "../../../core/catalog/statusCatalog";
import {
  deleteStatusCatalog,
  importStatusCatalog,
  loadAppStatusesSettings,
  readStatusCatalog,
  seedBuiltinStatusCatalogOnce,
  setSelectedStatusCatalog,
  type AppStatusesSettings,
} from "../io/statusAppData";

export const BUILTIN_STATUS_CATALOG_ID = "standard";

export function builtinStatusesJson(): string {
  return `${JSON.stringify(BUILTIN_STATUSES, null, 2)}\n`;
}

/** 選んだ一覧の項目。選んでいないときと読めないときは、組み込みの三件。 */
export function useStatusCatalog(bumpSharedSettingsRevision: () => void) {
  const [settings, setSettings] = useState<AppStatusesSettings>({
    selectedCatalogId: null,
    catalogs: [],
  });
  const [items, setItems] = useState<readonly StatusItem[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const priorSelectedRef = useRef<string | null>(null);
  const clearedNoticeRef = useRef<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const next = await loadAppStatusesSettings();
      const catalogIds = next.catalogs.map((c) => c.id);
      if (
        wasCatalogSelectionCleared(
          priorSelectedRef.current,
          next.selectedCatalogId,
          catalogIds,
        )
      ) {
        clearedNoticeRef.current = catalogSelectionClearedMessage("statuses");
      }
      priorSelectedRef.current = next.selectedCatalogId;
      setSettings(next);
      if (next.selectedCatalogId) {
        const doc = await readStatusCatalog(next.selectedCatalogId);
        setItems(doc?.statuses ?? null);
      } else {
        setItems(null);
      }
      setError(clearedNoticeRef.current);
    } catch (err) {
      clearedNoticeRef.current = null;
      setError(
        err instanceof Error ? err.message : "ステータスの一覧を読み込めませんでした。",
      );
      setItems(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void (async () => {
      try {
        await seedBuiltinStatusCatalogOnce(
          BUILTIN_STATUS_CATALOG_ID,
          builtinStatusesJson(),
        );
      } catch {
        // 初回の書き込みに失敗しても、組み込みの三件で動く。
      }
      await refresh();
    })();
  }, [refresh]);

  const selectCatalog = useCallback(
    async (catalogId: string | null) => {
      clearedNoticeRef.current = null;
      await setSelectedStatusCatalog(catalogId);
      await refresh();
    },
    [refresh],
  );

  const importCatalog = useCallback(
    async (catalogId: string, contents: string, overwrite: boolean) => {
      await importStatusCatalog(catalogId, contents, overwrite);
      await setSelectedStatusCatalog(catalogId);
      await refresh();
      bumpSharedSettingsRevision();
    },
    [bumpSharedSettingsRevision, refresh],
  );

  const saveCatalog = useCallback(
    async (catalogId: string, contents: string, overwrite: boolean) => {
      await importStatusCatalog(catalogId, contents, overwrite);
      await refresh();
      bumpSharedSettingsRevision();
    },
    [bumpSharedSettingsRevision, refresh],
  );

  const removeCatalog = useCallback(
    async (catalogId: string) => {
      await deleteStatusCatalog(catalogId);
      await refresh();
      bumpSharedSettingsRevision();
    },
    [bumpSharedSettingsRevision, refresh],
  );

  const statuses = useMemo<readonly StatusItem[]>(
    () => items ?? BUILTIN_STATUS_ITEMS,
    [items],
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
    statuses,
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

// 責務: 色一覧の読み込みと選択状態を保持する。
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  catalogSelectionClearedMessage,
  wasCatalogSelectionCleared,
} from "../model/catalogSelectionCleared";
import type { ColorItem } from "../../../core/catalog/colorCatalog";
import {
  deleteColorCatalog,
  importColorCatalog,
  loadAppColorsSettings,
  readColorCatalog,
  setSelectedColorCatalog,
  type AppColorsSettings,
} from "../io/colorAppData";

/** 選んだ一覧の項目。未選択のときは null。 */
export function useColorCatalog(bumpSharedSettingsRevision: () => void) {
  const [settings, setSettings] = useState<AppColorsSettings>({
    selectedCatalogId: null,
    catalogs: [],
  });
  const [items, setItems] = useState<readonly ColorItem[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const priorSelectedRef = useRef<string | null>(null);
  const clearedNoticeRef = useRef<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const next = await loadAppColorsSettings();
      const catalogIds = next.catalogs.map((c) => c.id);
      if (
        wasCatalogSelectionCleared(
          priorSelectedRef.current,
          next.selectedCatalogId,
          catalogIds,
        )
      ) {
        clearedNoticeRef.current = catalogSelectionClearedMessage("colors");
      }
      priorSelectedRef.current = next.selectedCatalogId;
      setSettings(next);
      if (next.selectedCatalogId) {
        const doc = await readColorCatalog(next.selectedCatalogId);
        setItems(doc?.colors ?? null);
      } else {
        setItems(null);
      }
      setError(clearedNoticeRef.current);
    } catch (err) {
      clearedNoticeRef.current = null;
      setError(
        err instanceof Error ? err.message : "色の一覧を読み込めませんでした。",
      );
      setItems(null);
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
      await setSelectedColorCatalog(catalogId);
      await refresh();
    },
    [refresh],
  );

  const importCatalog = useCallback(
    async (catalogId: string, contents: string, overwrite: boolean) => {
      await importColorCatalog(catalogId, contents, overwrite);
      await setSelectedColorCatalog(catalogId);
      await refresh();
      bumpSharedSettingsRevision();
    },
    [bumpSharedSettingsRevision, refresh],
  );

  const saveCatalog = useCallback(
    async (catalogId: string, contents: string, overwrite: boolean) => {
      await importColorCatalog(catalogId, contents, overwrite);
      await refresh();
      bumpSharedSettingsRevision();
    },
    [bumpSharedSettingsRevision, refresh],
  );

  const removeCatalog = useCallback(
    async (catalogId: string) => {
      await deleteColorCatalog(catalogId);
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
    items,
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

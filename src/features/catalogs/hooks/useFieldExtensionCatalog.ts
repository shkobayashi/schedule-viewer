// 責務: 拡張項目カタログの読み込みと選択状態を保持する。
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  catalogSelectionClearedMessage,
  wereFieldExtensionSelectionsCleared,
} from "../model/catalogSelectionCleared";
import type { FieldExtensionDocument } from "../../../core/catalog/fieldExtensionTypes";
import { parseFieldExtensionCatalogText } from "../model/fieldExtensionCatalogText";
import {
  deleteFieldExtensionCatalog,
  importFieldExtensionCatalog,
  loadAppFieldExtensionsSettings,
  readFieldExtensionCatalog,
  setSelectedFieldExtensionCatalogs,
} from "../io/fieldExtensionAppData";
import { mergeExtensionFieldDefs } from "../../../core/catalog/fieldExtensionMerge";

import type { ScheduleFieldDef } from "../../../core/schedule/types";

export function useFieldExtensionCatalog(bumpSharedSettingsRevision: () => void) {
  const [settings, setSettings] = useState({
    selectedCatalogIds: [] as string[],
    catalogs: [] as import("../../../core/catalog/fieldExtensionTypes").FieldExtensionCatalogInfo[],
  });
  const [documents, setDocuments] = useState<FieldExtensionDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const priorSelectedRef = useRef<string[]>([]);
  const clearedNoticeRef = useRef<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const nextSettings = await loadAppFieldExtensionsSettings();
      const catalogIds = nextSettings.catalogs.map((c) => c.id);
      if (
        wereFieldExtensionSelectionsCleared(
          priorSelectedRef.current,
          nextSettings.selectedCatalogIds,
          catalogIds,
        )
      ) {
        clearedNoticeRef.current =
          catalogSelectionClearedMessage("fieldExtensions");
      }
      priorSelectedRef.current = [...nextSettings.selectedCatalogIds];
      setSettings(nextSettings);
      const loaded: FieldExtensionDocument[] = [];
      for (const id of nextSettings.selectedCatalogIds) {
        const doc = await readFieldExtensionCatalog(id);
        if (doc != null) {
          loaded.push(doc);
        }
      }
      setDocuments(loaded);
      setError(clearedNoticeRef.current);
    } catch (err) {
      clearedNoticeRef.current = null;
      setError(
        err instanceof Error
          ? err.message
          : "拡張項目の設定を読み込めませんでした。",
      );
      setDocuments([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const importCatalog = useCallback(
    async (contents: string, overwrite: boolean) => {
      const catalogId = await importFieldExtensionCatalog(contents, overwrite);
      const nextSelected = settings.selectedCatalogIds.includes(catalogId)
        ? settings.selectedCatalogIds
        : [...settings.selectedCatalogIds, catalogId];
      await setSelectedFieldExtensionCatalogs(nextSelected);
      await refresh();
      bumpSharedSettingsRevision();
      return catalogId;
    },
    [bumpSharedSettingsRevision, refresh, settings.selectedCatalogIds],
  );

  const saveCatalog = useCallback(
    async (catalogId: string, contents: string): Promise<string> => {
      const document = parseFieldExtensionCatalogText(contents);
      const nextId = document.id;
      if (nextId !== catalogId) {
        if (settings.catalogs.some((catalog) => catalog.id === nextId)) {
          throw new Error("同じプラグイン ID の拡張が既にあります。");
        }
        await importFieldExtensionCatalog(contents, false);
        await deleteFieldExtensionCatalog(catalogId);
        const nextSelected = settings.selectedCatalogIds.map((id) =>
          id === catalogId ? nextId : id,
        );
        await setSelectedFieldExtensionCatalogs(nextSelected);
      } else {
        await importFieldExtensionCatalog(contents, true);
      }
      await refresh();
      bumpSharedSettingsRevision();
      return nextId;
    },
    [bumpSharedSettingsRevision, refresh, settings.catalogs, settings.selectedCatalogIds],
  );

  const removeCatalog = useCallback(
    async (catalogId: string) => {
      await deleteFieldExtensionCatalog(catalogId);
      await refresh();
      bumpSharedSettingsRevision();
    },
    [bumpSharedSettingsRevision, refresh],
  );

  const setSelectedCatalogIds = useCallback(
    async (catalogIds: string[]) => {
      clearedNoticeRef.current = null;
      await setSelectedFieldExtensionCatalogs(catalogIds);
      await refresh();
    },
    [refresh],
  );

  const extensionFieldDefs = useMemo(
    (): ScheduleFieldDef[] => mergeExtensionFieldDefs(documents),
    [documents],
  );

  const selectedLabels = useMemo(() => {
    return settings.selectedCatalogIds.map((id) => {
      const catalog = settings.catalogs.find((entry) => entry.id === id);
      const doc = documents.find((entry) => entry.id === id);
      return doc?.name ?? catalog?.label ?? id;
    });
  }, [documents, settings.catalogs, settings.selectedCatalogIds]);

  return {
    settings,
    documents,
    extensionFieldDefs,
    selectedLabels,
    loading,
    error,
    refresh,
    importCatalog,
    saveCatalog,
    removeCatalog,
    setSelectedCatalogIds,
  };
}

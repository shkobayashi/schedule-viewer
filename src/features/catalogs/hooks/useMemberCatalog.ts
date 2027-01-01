// 責務: メンバー一覧の読み込みと選択状態を保持する。
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  catalogSelectionClearedMessage,
  MEMBER_CATALOG_LOAD_FAILURE_STATUS_LABEL,
  wasCatalogSelectionCleared,
} from "../model/catalogSelectionCleared";
import type { Member } from "../../../core/catalog/memberTypes";
import {
  deleteMemberCatalog,
  importMemberCatalog,
  loadAppMembersSettings,
  readMemberCatalog,
  setSelectedMemberCatalog,
  type AppMembersSettings,
} from "../io/memberAppData";
import { memberMapFromList } from "../model/assigneeDisplay";

export function useMemberCatalog(bumpSharedSettingsRevision: () => void) {
  const [settings, setSettings] = useState<AppMembersSettings>({
    selectedCatalogId: null,
    catalogs: [],
  });
  const [members, setMembers] = useState<Member[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const priorSelectedRef = useRef<string | null>(null);
  const clearedNoticeRef = useRef<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const nextSettings = await loadAppMembersSettings();
      const catalogIds = nextSettings.catalogs.map((c) => c.id);
      if (
        wasCatalogSelectionCleared(
          priorSelectedRef.current,
          nextSettings.selectedCatalogId,
          catalogIds,
        )
      ) {
        clearedNoticeRef.current = catalogSelectionClearedMessage("members");
      }
      priorSelectedRef.current = nextSettings.selectedCatalogId;
      setSettings(nextSettings);
      if (nextSettings.selectedCatalogId) {
        const doc = await readMemberCatalog(nextSettings.selectedCatalogId);
        setMembers(doc?.members ?? null);
      } else {
        setMembers(null);
      }
      setError(clearedNoticeRef.current);
    } catch (err) {
      clearedNoticeRef.current = null;
      setMembers(null);
      setError(
        err instanceof Error
          ? err.message
          : MEMBER_CATALOG_LOAD_FAILURE_STATUS_LABEL,
      );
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
      await setSelectedMemberCatalog(catalogId);
      await refresh();
    },
    [refresh],
  );

  const importCatalog = useCallback(
    async (catalogId: string, contents: string, overwrite: boolean) => {
      await importMemberCatalog(catalogId, contents, overwrite);
      await setSelectedMemberCatalog(catalogId);
      await refresh();
      bumpSharedSettingsRevision();
    },
    [bumpSharedSettingsRevision, refresh],
  );

  const removeCatalog = useCallback(
    async (catalogId: string) => {
      await deleteMemberCatalog(catalogId);
      await refresh();
      bumpSharedSettingsRevision();
    },
    [bumpSharedSettingsRevision, refresh],
  );

  const saveCatalog = useCallback(
    async (catalogId: string, contents: string, overwrite: boolean) => {
      await importMemberCatalog(catalogId, contents, overwrite);
      await refresh();
      bumpSharedSettingsRevision();
    },
    [bumpSharedSettingsRevision, refresh],
  );

  const memberMap = useMemo(() => memberMapFromList(members), [members]);

  const selectedCatalogLabel = useMemo(() => {
    if (!settings.selectedCatalogId) return null;
    return (
      settings.catalogs.find((c) => c.id === settings.selectedCatalogId)?.label ??
      settings.selectedCatalogId
    );
  }, [settings]);

  return {
    settings,
    members,
    memberMap,
    selectedCatalogLabel,
    loading,
    error,
    refresh,
    selectCatalog,
    importCatalog,
    removeCatalog,
    saveCatalog,
  };
}

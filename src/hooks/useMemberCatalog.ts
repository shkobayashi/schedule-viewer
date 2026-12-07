import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  catalogSelectionClearedMessage,
  MEMBER_CATALOG_LOAD_FAILURE_STATUS_LABEL,
  wasCatalogSelectionCleared,
} from "../model/catalogSelectionCleared";
import type { Member } from "../model/memberTypes";
import {
  deleteMemberCatalog,
  importMemberCatalog,
  loadAppMembersSettings,
  readMemberCatalog,
  setSelectedMemberCatalog,
  type AppMembersSettings,
} from "../model/memberAppData";
import { bumpSharedSettingsRevision } from "../model/sharedSettingsRevision";
import { memberMapFromList } from "../model/assigneeDisplay";
import { traceMcpHarnessDiag } from "../model/mcpHarnessDiag";

export function useMemberCatalog() {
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
        const count = doc?.members?.length ?? 0;
        traceMcpHarnessDiag(
          "member_catalog",
          `refresh catalog=${nextSettings.selectedCatalogId} members_count=${count} catalogs=${nextSettings.catalogs.length}`,
        );
        setMembers(doc?.members ?? null);
      } else {
        traceMcpHarnessDiag(
          "member_catalog",
          `refresh catalog=(none) catalogs=${nextSettings.catalogs.length}`,
        );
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
    [refresh],
  );

  const removeCatalog = useCallback(
    async (catalogId: string) => {
      await deleteMemberCatalog(catalogId);
      await refresh();
      bumpSharedSettingsRevision();
    },
    [refresh],
  );

  const saveCatalog = useCallback(
    async (catalogId: string, contents: string, overwrite: boolean) => {
      await importMemberCatalog(catalogId, contents, overwrite);
      await refresh();
      bumpSharedSettingsRevision();
    },
    [refresh],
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

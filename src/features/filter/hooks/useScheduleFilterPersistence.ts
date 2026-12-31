// 責務: 絞り込みと表示状態をファイルへ保存し、起動時に戻す。

import { useCallback, useEffect, useRef } from "react";
import { listen } from "@tauri-apps/api/event";
import { errorMessage } from "../../../model/errors";
import {
  deleteScheduleFilterViaTauri,
  readScheduleFilterViaTauri,
  writeScheduleFilterViaTauri,
} from "../io/scheduleFilterFile";
import {
  defaultScheduleFilterViewState,
  isDefaultScheduleFilterViewState,
  parseScheduleFilterPersistence,
  pruneContextFromScheduleDocument,
  pruneScheduleFilterViewState,
  serializeScheduleFilterPersistence,
  viewStateFromPersistence,
  type PruneFiltersContext,
  type ScheduleFilterViewState,
} from "../model/scheduleFilterPersistence";
import type { ScheduleDocument } from "../../../core/schedule/types";
import { isTauri } from "../../../model/scheduleFile";
import { scheduleFilterWrite } from "../../../hooks/scheduleFile/browserFileBridge";
import { RECOVERY_DEBOUNCE_MS } from "../../../hooks/scheduleFile/constants";

type UseScheduleFilterPersistenceOptions = {
  filePath: string | null;
  filterViewSnapshot: string;
  startupSettled: boolean;
  memberCatalogSettled: boolean;
  fieldExtensionCatalogSettled: boolean;
  pruneContext: PruneFiltersContext;
  getFilterViewState: () => ScheduleFilterViewState;
  setFilterViewState: (state: ScheduleFilterViewState) => void;
  setErrorMessageText: (message: string | null) => void;
  filePathRef: { current: string | null };
  persistSuppressedRef: { current: boolean };
};

export function useScheduleFilterPersistence({
  filePath,
  filterViewSnapshot,
  startupSettled,
  memberCatalogSettled,
  fieldExtensionCatalogSettled,
  pruneContext,
  getFilterViewState,
  setFilterViewState,
  setErrorMessageText,
  filePathRef,
  persistSuppressedRef,
}: UseScheduleFilterPersistenceOptions) {
  const filterQueueRef = useRef(Promise.resolve());
  const filterEpochRef = useRef(0);
  const filterViewSnapshotRef = useRef("");
  const suppressBaselineSnapshotRef = useRef("");

  const enqueueFilterIo = useCallback((task: () => Promise<void>) => {
    const run = filterQueueRef.current.then(task, task);
    filterQueueRef.current = run.then(
      () => undefined,
      () => undefined,
    );
    return run;
  }, []);

  const clearFilterFile = useCallback(async () => {
    if (!isTauri()) return;
    const path = filePathRef.current;
    if (!path) return;
    filterEpochRef.current += 1;
    const epoch = filterEpochRef.current;
    await enqueueFilterIo(async () => {
      if (filterEpochRef.current !== epoch) return;
      await deleteScheduleFilterViaTauri(path);
    });
  }, [enqueueFilterIo, filePathRef]);

  const writeFilterNow = useCallback(async (viewOverride?: ScheduleFilterViewState) => {
    if (!isTauri()) return;
    const epoch = filterEpochRef.current;
    await enqueueFilterIo(async () => {
      if (filterEpochRef.current !== epoch) return;
      const path = filePathRef.current;
      if (!path) return;
      const view = viewOverride ?? getFilterViewState();
      if (isDefaultScheduleFilterViewState(view, pruneContext.fields)) {
        await deleteScheduleFilterViaTauri(path);
        return;
      }
      const contents = serializeScheduleFilterPersistence(
        path,
        view,
        pruneContext.fields,
      );
      if (
        filterEpochRef.current !== epoch ||
        filePathRef.current !== path
      ) {
        return;
      }
      await writeScheduleFilterViaTauri(contents);
    });
  }, [enqueueFilterIo, filePathRef, getFilterViewState, pruneContext.fields]);

  const syncLiveFilter = useCallback(async (viewOverride?: ScheduleFilterViewState) => {
    if (!isTauri() || !filePathRef.current) return;
    const view = viewOverride ?? getFilterViewState();
    const nonDefault = !isDefaultScheduleFilterViewState(view, pruneContext.fields);
    if (nonDefault) await writeFilterNow(view);
    else await clearFilterFile();
  }, [
    clearFilterFile,
    filePathRef,
    getFilterViewState,
    pruneContext.fields,
    writeFilterNow,
  ]);

  const syncLiveFilterRef = useRef(syncLiveFilter);
  syncLiveFilterRef.current = syncLiveFilter;

  const beginPersistSuppress = useCallback(() => {
    persistSuppressedRef.current = true;
    suppressBaselineSnapshotRef.current = filterViewSnapshotRef.current;
    filterEpochRef.current += 1;
  }, [persistSuppressedRef]);

  const endPersistSuppress = useCallback(
    (restoredView?: ScheduleFilterViewState) => {
      persistSuppressedRef.current = false;
      const snapshotMovedDuringSuppress =
        filterViewSnapshotRef.current !== suppressBaselineSnapshotRef.current;
      const viewForSync = snapshotMovedDuringSuppress
        ? undefined
        : restoredView;
      void syncLiveFilterRef.current(viewForSync).catch((error) => {
        setErrorMessageText(
          errorMessage(error, "絞り込みの記録を保存できませんでした。"),
        );
      });
    },
    [persistSuppressedRef, setErrorMessageText],
  );

  const restoreFiltersForPath = useCallback(
    async (path: string, document: ScheduleDocument): Promise<void> => {
      if (!isTauri()) return;
      beginPersistSuppress();
      let restoredView: ScheduleFilterViewState | undefined;
      try {
        const text = await readScheduleFilterViaTauri(path);
        if (filePathRef.current !== path) return;
        let view: ScheduleFilterViewState;
        if (text == null || text.length === 0) {
          view = defaultScheduleFilterViewState();
        } else {
          const parsed = parseScheduleFilterPersistence(text, path);
          if (!parsed.ok) {
            view = defaultScheduleFilterViewState();
          } else {
            view = viewStateFromPersistence(parsed.data);
          }
        }
        const restoreContext = pruneContextFromScheduleDocument(
          document,
          memberCatalogSettled ? pruneContext.knownMemberIds : new Set(),
          pruneContext.fields,
        );
        const pruned = pruneScheduleFilterViewState(view, restoreContext, {
          pruneAssignee: memberCatalogSettled,
          pruneFieldFilters: fieldExtensionCatalogSettled,
        });
        restoredView = pruned;
        filterViewSnapshotRef.current = JSON.stringify(pruned);
        setFilterViewState(pruned);
      } finally {
        endPersistSuppress(restoredView);
      }
    },
    [
      beginPersistSuppress,
      endPersistSuppress,
      filePathRef,
      memberCatalogSettled,
      fieldExtensionCatalogSettled,
      pruneContext,
      setFilterViewState,
    ],
  );

  useEffect(() => {
    if (!startupSettled || !filePath) return;
    if (filterViewSnapshot === filterViewSnapshotRef.current) return;
    filterViewSnapshotRef.current = filterViewSnapshot;
    if (persistSuppressedRef.current) return;
    return scheduleFilterWrite(isTauri(), filePath, () => {
      void syncLiveFilterRef.current().catch((error) => {
        setErrorMessageText(
          errorMessage(error, "絞り込みの記録を保存できませんでした。"),
        );
      });
    }, RECOVERY_DEBOUNCE_MS);
  }, [
    filePath,
    filterViewSnapshot,
    persistSuppressedRef,
    setErrorMessageText,
    startupSettled,
  ]);

  useEffect(() => {
    if (
      !isTauri() ||
      !memberCatalogSettled ||
      !fieldExtensionCatalogSettled ||
      !startupSettled ||
      !filePath
    ) {
      return;
    }
    const before = getFilterViewState();
    const pruned = pruneScheduleFilterViewState(before, pruneContext, {
      pruneCollapse: false,
    });
    if (JSON.stringify(before) === JSON.stringify(pruned)) return;
    setFilterViewState(pruned);
  }, [
    filePath,
    getFilterViewState,
    memberCatalogSettled,
    fieldExtensionCatalogSettled,
    pruneContext,
    setFilterViewState,
    startupSettled,
  ]);

  useEffect(() => {
    if (!isTauri()) return;
    let unlisten: (() => void) | undefined;
    let cancelled = false;
    void listen<{ path: string }>("schedule-filter-reconcile", (event) => {
      if (event.payload.path !== filePathRef.current) return;
      void syncLiveFilterRef.current().catch((error) => {
        setErrorMessageText(
          errorMessage(error, "絞り込みの記録を保存できませんでした。"),
        );
      });
    }).then((fn) => {
      if (cancelled) {
        fn();
        return;
      }
      unlisten = fn;
    });
    return () => {
      cancelled = true;
      unlisten?.();
    };
  }, [filePathRef, setErrorMessageText]);

  const flushFilterOnClose = useCallback(async () => {
    if (!isTauri() || !filePathRef.current) return;
    const view = getFilterViewState();
    const nonDefault = !isDefaultScheduleFilterViewState(view, pruneContext.fields);
    if (nonDefault) await writeFilterNow();
    else await clearFilterFile();
  }, [
    clearFilterFile,
    filePathRef,
    getFilterViewState,
    pruneContext.fields,
    writeFilterNow,
  ]);

  return {
    restoreFiltersForPath,
    writeFilterNow,
    clearFilterFile,
    syncLiveFilter,
    flushFilterOnClose,
    beginPersistSuppress,
    endPersistSuppress,
  };
}

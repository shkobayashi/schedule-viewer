import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { DocumentSnapshot } from "../core/schedule/history";
import type {
  Category,
  Milestone,
  MilestoneGroup,
  OutlineRoot,
  ScheduleDocument,
  ScheduleLevelDef,
  SpeechBubble,
  TaskConnection,
} from "../core/schedule/types";
import { errorMessage } from "../shared/ui/errorMessage";
import { parseScheduleText } from "../features/schedule-file/model/parseScheduleText";
import { serializeScheduleDocument } from "../features/schedule-file/model/serializeScheduleDocument";
import {
  acceptOpenedScheduleViaTauri,
  clearLastSchedulePathViaTauri,
  openScheduleViaBrowserInput,
  openScheduleViaTauri,
} from "../features/schedule-file/io/scheduleFileIo";
import { SCHEDULE_FILE_NOT_FOUND } from "../features/schedule-file/model/scheduleFileErrors";
import {
  scheduleJsonFilename,
  scheduleParentDirectory,
} from "../features/schedule-file/model/scheduleFileName";
import { useScheduleExternalReload } from "../features/schedule-file/hooks/useScheduleExternalReload";
import { useScheduleRecoveryDraft } from "../features/schedule-file/hooks/useScheduleRecoveryDraft";
import {
  SCHEDULE_SAVE_ERROR_DIALOG_TITLE,
  useScheduleSave,
} from "../features/schedule-file/hooks/useScheduleSave";
import { useScheduleFilterPersistence } from "../features/filter/hooks/useScheduleFilterPersistence";
import { useWindowUiPersistence } from "../features/schedule-file/hooks/useWindowUiPersistence";
import type { ApplyOpenedFileOptions } from "../features/schedule-file/hooks/applyOpenedFileOptions";
import { useScheduleStartupRecovery } from "../features/schedule-file/hooks/useScheduleStartupRecovery";
import {
  shouldPromptDiscardBeforeCloseSample,
  shouldPromptDiscardBeforeOpen,
} from "../features/schedule-file/hooks/scheduleOpenDiscardScope";
import {
  planFileBoundViewOnOpen,
  shouldResetFileBoundViewOnSavePathChange,
} from "../features/settings/model/fileBoundViewCarryOver";
import type { ScheduleFilterViewState } from "../features/filter/model/scheduleFilterPersistence";
import {
  shouldFlushDeferredWorkspaceFocusReload,
  workspaceFocusReloadOnFocus,
} from "../features/workspace/model/workspaceReloadOnWindowFocus";
import { useSchedulePeerNotice } from "./useSchedulePeerNotice";
import {
  isMcpWindowCloseUnregisterWaitActive,
  rejectActiveMcpWindowCloseUnregisterWait,
  rejectMcpWindowCloseUnregisterWait,
  resolveMcpWindowCloseUnregisterWait,
  setMcpWindowCloseFinishDestroy,
  setUnregisterWindowSessionForClose,
} from "../features/window/model/windowCloseCoordination";
import {
  destroyCurrentWindow,
  destroyWindowAfterUnregister,
  listenCurrentWindowCloseRequested,
  unregisterWindowSessionForClose,
} from "../features/window/io/windowCloseIo";
import {
  cancelApplicationUpdateViaTauri,
  completeApplicationUpdateRecoveryViaTauri,
} from "../features/app-update/io/applicationUpdate";
import {
  acceptApplicationQuitViaTauri,
  ackExternalScheduleDropViaTauri,
  ackPendingScheduleWindowOpenViaTauri,
  cancelApplicationQuitViaTauri,
  completeApplicationExitRecoveryFlushViaTauri,
  createScheduleWindowViaTauri,
  emitWorkspaceReloadViaTauri,
  focusScheduleWindowViaTauri,
  forwardScheduleExternalDropViaTauri,
  readDroppedScheduleFileViaTauri,
  readOpenWindowsSnapshotViaTauri,
  readWindowStartupViaTauri,
  recordPendingWorkspaceStartupStageViaTauri,
  recoveryCloseActionViaTauri,
  recoveryLiveActionViaTauri,
  releaseScheduleRecoveryViaTauri,
  takePendingScheduleWindowOpenViaTauri,
  unregisterWindowSessionViaTauri,
  windowCloseQuitEquivalentViaTauri,
  reportExternalScheduleDropReadyViaTauri,
  isTauriRuntime,
  listenTauriEvent,
} from "../features/window/io/windowSessionIo";
import {
  readWindowUiStateViaTauri,
  writeWindowUiStateViaTauri,
} from "../features/window/io/windowUiStateIo";
import {
  CLOSE_CHAIN_BUDGET_MS,
  CLOSE_PROBE_ATTEMPT_MS,
  readQuitEquivalentWithRetry,
  runWithinBudget,
  shouldPromptDiscardBeforeWindowClose,
  withTimeout,
} from "../features/schedule-file/hooks/scheduleWindowCloseIntent";
import { useScheduleDropOpen } from "../features/schedule-file/hooks/useScheduleDropOpen";
import {
  recordRecentScheduleViaTauri,
  recordRecentWorkspaceViaTauri,
} from "../features/schedule-file/io/recentFilesAppData";
import { classifyOpenedJson } from "../features/workspace/model/workspaceJson";
import {
  acceptOpenedWorkspaceViaTauri,
  openWorkspaceFromFile,
  readJsonFileLimitedViaTauri,
  reloadWorkspaceFromDisk,
  type WorkspaceOpened,
} from "../features/workspace/io/workspaceLoad";
import {
  WORKSPACE_DESKTOP_ONLY_DIALOG_TITLE,
  WORKSPACE_DESKTOP_ONLY_MESSAGE,
} from "../features/workspace/model/workspaceBindingDisplay";
import type { WorkspaceWindowBinding } from "../core/catalog/workspaceTypes";
import type { RecentFilesStore } from "../features/schedule-file/model/recentFiles";

export type { ApplyOpenedFileOptions } from "../features/schedule-file/hooks/applyOpenedFileOptions";

async function forceDestroyWindowCap(): Promise<void> {
  try {
    await withTimeout(
      () => destroyCurrentWindow(),
      CLOSE_PROBE_ATTEMPT_MS,
    );
  } catch {
    // swallow — handler must fulfill
  }
}

export type FileStatusTag = "sample" | "saved" | "unsaved";

type UseScheduleFileOptions = {
  title: string;
  categories: Category[];
  milestoneGroups: MilestoneGroup[];
  milestones: Milestone[];
  levels?: ScheduleLevelDef[];
  outline?: OutlineRoot;
  connections?: TaskConnection[] | null;
  bubbles?: SpeechBubble[] | undefined;
  replaceDocument: (
    document: ScheduleDocument,
    options?: { resetFileBoundView?: boolean },
  ) => void;
  applyMergedDocument: (
    document: ScheduleDocument,
  ) => { before: DocumentSnapshot; after: DocumentSnapshot } | null;
  reloadDocumentFromDisk: (document: ScheduleDocument) => void;
  onSchedulePathOpened: (
    ctx: import("../features/window/model/windowUiStateApply").SchedulePathOpenContext,
  ) => void;
  getWindowUiSnapshot: () => import("../features/window/model/windowUiStateTypes").WindowUiStateWrite;
  applyWindowUiState: (
    state: import("../features/window/model/windowUiStateTypes").WindowUiStateRead,
    ctx: { previousPath: string | null; nextPath: string | null },
  ) => void;
  initialBaselineJson: string;
  hasOpenEditDialog: boolean;
  blockDocumentEditsRef: { current: boolean };
  setFilterViewState: (state: ScheduleFilterViewState) => void;
  getFilterViewState: () => ScheduleFilterViewState;
  knownMemberIds: ReadonlySet<string>;
  memberCatalogSettled: boolean;
  fieldExtensionCatalogSettled: boolean;
  extraFieldDefs?: import("../core/schedule/types").ScheduleFieldDef[];
  sidebarReorderDragging: boolean;
  getCanonicalJson?: () => string;
  getDocumentTitle?: () => string;
  onRecentFilesStoreUpdated?: (store: RecentFilesStore) => void;
  onWorkspaceBindingChange?: (binding: WorkspaceWindowBinding | null) => void;
  getWorkspacePath?: () => string | null;
  onScheduleSaved?: () => void;
  /** 別名保存などでパスだけ変わったとき、ファイル結びつきの見方を捨てる */
  resetFileBoundView?: () => void;
  onWindowCloseDisplayPersist?: (options: { quitting: boolean }) => Promise<void>;
};

setUnregisterWindowSessionForClose(unregisterWindowSessionViaTauri);

export function useScheduleFile({
  title,
  categories,
  milestoneGroups,
  milestones,
  levels,
  outline,
  connections,
  bubbles,
  replaceDocument,
  applyMergedDocument,
  reloadDocumentFromDisk,
  onSchedulePathOpened,
  getWindowUiSnapshot,
  applyWindowUiState,
  initialBaselineJson,
  hasOpenEditDialog,
  blockDocumentEditsRef,
  setFilterViewState,
  getFilterViewState,
  knownMemberIds,
  memberCatalogSettled,
  fieldExtensionCatalogSettled,
  extraFieldDefs = [],
  sidebarReorderDragging,
  getCanonicalJson,
  getDocumentTitle,
  onRecentFilesStoreUpdated,
  onWorkspaceBindingChange,
  getWorkspacePath,
  onScheduleSaved,
  resetFileBoundView,
  onWindowCloseDisplayPersist,
}: UseScheduleFileOptions) {
  const [filePath, setFilePath] = useState<string | null>(null);
  const [browserFileLabel, setBrowserFileLabel] = useState<string | null>(null);
  const browserFileLabelRef = useRef<string | null>(null);
  browserFileLabelRef.current = browserFileLabel;
  const [baselineJson, setBaselineJson] = useState(initialBaselineJson);
  const [errorMessageText, setErrorMessageText] = useState<string | null>(null);
  const [errorDialogTitle, setErrorDialogTitle] = useState<string | undefined>(
    undefined,
  );
  const [discardPromptOpen, setDiscardPromptOpen] = useState(false);
  const discardPromptOpenRef = useRef(discardPromptOpen);
  discardPromptOpenRef.current = discardPromptOpen;
  const [pendingOpen, setPendingOpen] = useState(false);
  const pendingDropPathRef = useRef<string | null>(null);
  const pendingRecentPathRef = useRef<string | null>(null);
  const pendingWorkspaceReloadRef = useRef<WorkspaceOpened | null>(null);
  const pendingWorkspaceFocusReloadRef = useRef(false);
  const [closePromptOpen, setClosePromptOpen] = useState(false);
  const [closePromptForUpdate, setClosePromptForUpdate] = useState(false);
  const [fileBusy, setFileBusy] = useState(false);
  const [startupSettled, setStartupSettled] = useState(!isTauriRuntime());
  const startupSettledRef = useRef(startupSettled);
  startupSettledRef.current = startupSettled;
  const [startupContentReady, setStartupContentReady] = useState(!isTauriRuntime());
  const initialDirectoryRef = useRef<string | null>(null);
  const allowCloseRef = useRef(false);

  const completeWindowSessionUnregisterThenDestroy = useCallback(async () => {
    await unregisterWindowSessionForClose();
    if (isMcpWindowCloseUnregisterWaitActive()) {
      resolveMcpWindowCloseUnregisterWait();
      return;
    }
    allowCloseRef.current = true;
    await destroyWindowAfterUnregister();
  }, []);

  const abortWindowCloseChainOnBudgetExceeded = useCallback(async () => {
    if (isMcpWindowCloseUnregisterWaitActive()) {
      rejectMcpWindowCloseUnregisterWait(
        new Error("ウィンドウを閉じる処理が時間内に終わりませんでした。"),
      );
    }
    allowCloseRef.current = true;
    await forceDestroyWindowCap();
  }, []);

  const closeDecisionPendingRef = useRef(false);
  const closePromptOpenRef = useRef(false);
  const requestMissingFileOpenRef = useRef<() => void>(() => {});
  const clearExternalReloadPromptRef = useRef<() => void>(() => {});
  const clearInvalidDiskHashRef = useRef<() => void>(() => {});

  const currentJson = useMemo(() => {
    if (getCanonicalJson) {
      return getCanonicalJson();
    }
    return serializeScheduleDocument(
      title,
      categories,
      milestoneGroups,
      milestones,
      levels,
      outline,
      extraFieldDefs.length > 0 ? [...extraFieldDefs] : undefined,
      connections,
      bubbles,
    );
  }, [
    bubbles,
    categories,
    connections,
    extraFieldDefs,
    getCanonicalJson,
    levels,
    milestoneGroups,
    milestones,
    outline,
    title,
  ]);

  const isDirty = currentJson !== baselineJson;
  const isDirtyRef = useRef(isDirty);
  isDirtyRef.current = isDirty;
  const currentJsonRef = useRef(currentJson);
  currentJsonRef.current = currentJson;
  const filePathRef = useRef(filePath);
  filePathRef.current = filePath;
  const baselineJsonRef = useRef(baselineJson);
  baselineJsonRef.current = baselineJson;
  const hasOpenEditDialogRef = useRef(hasOpenEditDialog);
  hasOpenEditDialogRef.current = hasOpenEditDialog;
  const fileBusyRef = useRef(fileBusy);
  fileBusyRef.current = fileBusy;
  const persistSuppressedRef = useRef(false);
  const getFilterViewStateRef = useRef(getFilterViewState);
  getFilterViewStateRef.current = getFilterViewState;
  const filterViewSnapshot = useMemo(
    () => JSON.stringify(getFilterViewState()),
    [getFilterViewState],
  );
  const getWorkspacePathRef = useRef(getWorkspacePath);
  getWorkspacePathRef.current = getWorkspacePath;

  const pruneContext = useMemo(
    () => ({
      categories,
      milestones,
      milestoneGroups,
      knownMemberIds,
      fields: extraFieldDefs,
      bubbleIds: new Set((bubbles ?? []).map((bubble) => bubble.id)),
    }),
    [
      bubbles,
      categories,
      extraFieldDefs,
      knownMemberIds,
      milestoneGroups,
      milestones,
    ],
  );

  const filterPersistence = useScheduleFilterPersistence({
    filePath,
    filterViewSnapshot,
    startupSettled,
    memberCatalogSettled,
    fieldExtensionCatalogSettled,
    pruneContext,
    getFilterViewState: () => getFilterViewStateRef.current(),
    setFilterViewState,
    setErrorMessageText,
    filePathRef,
    persistSuppressedRef,
  });
  const windowUiPersistence = useWindowUiPersistence({
    filePath,
    startupSettled,
    getWindowUiSnapshot,
    applyWindowUiState: (state) =>
      applyWindowUiState(state, {
        previousPath: filePathRef.current,
        nextPath: filePathRef.current,
      }),
    setErrorMessageText,
    filePathRef,
    windowUiState: {
      readWindowUiStateViaTauri,
      writeWindowUiStateViaTauri,
    },
  });
  const restoreFiltersForPathRef = useRef(filterPersistence.restoreFiltersForPath);
  restoreFiltersForPathRef.current = filterPersistence.restoreFiltersForPath;
  const restoreWindowUiForOpenRef = useRef(
    async (ctx: { previousPath: string | null; nextPath: string | null }) => {
      if (!isTauriRuntime() || !ctx.nextPath) return;
      try {
        const state = await import("../features/window/io/windowUiStateIo").then((m) =>
          m.readWindowUiStateViaTauri(),
        );
        applyWindowUiState(state, ctx);
      } catch (error) {
        setErrorMessageText(
          errorMessage(error, "ウィンドウの表示状態を読み込めませんでした。"),
        );
      }
    },
  );
  restoreWindowUiForOpenRef.current = async (ctx) => {
    if (!isTauriRuntime() || !ctx.nextPath) return;
    try {
      const { readWindowUiStateViaTauri } = await import("../features/window/io/windowUiStateIo");
      const state = await readWindowUiStateViaTauri();
      if (state == null || typeof state !== "object") return;
      applyWindowUiState(state, ctx);
    } catch (error) {
      setErrorMessageText(
        errorMessage(error, "ウィンドウの表示状態を読み込めませんでした。"),
      );
    }
  };
  const flushFilterOnCloseRef = useRef(filterPersistence.flushFilterOnClose);
  flushFilterOnCloseRef.current = filterPersistence.flushFilterOnClose;
  const flushWindowUiOnCloseRef = useRef(windowUiPersistence.flushWindowUiOnClose);
  flushWindowUiOnCloseRef.current = windowUiPersistence.flushWindowUiOnClose;
  const onWindowCloseDisplayPersistRef = useRef(onWindowCloseDisplayPersist);
  onWindowCloseDisplayPersistRef.current = onWindowCloseDisplayPersist;
  const syncLiveFilterRef = useRef(filterPersistence.syncLiveFilter);
  syncLiveFilterRef.current = filterPersistence.syncLiveFilter;

  const reportSaveError = useCallback((message: string) => {
    setErrorDialogTitle(SCHEDULE_SAVE_ERROR_DIALOG_TITLE);
    setErrorMessageText(message);
  }, []);

  const { clearRecoveryDraft, writeRecoveryDraftNow, syncLiveRecovery } =
    useScheduleRecoveryDraft({
    filePath,
    isDirty,
    currentJson,
    setErrorMessageText,
    filePathRef,
    isDirtyRef,
    currentJsonRef,
    baselineJsonRef,
    windowSession: {
      completeApplicationExitRecoveryFlushViaTauri,
      recoveryLiveActionViaTauri,
    },
  });

  const {
    pausePollRef,
    save,
    externalChangeOpen,
    confirmExternalOverwrite,
    confirmExternalSaveAs,
    cancelExternalChange,
  } = useScheduleSave({
    currentJson,
    getCanonicalJson,
    getDocumentTitle,
    title,
    filePath,
    setFilePath,
    setBrowserFileLabel,
    setBaselineJson,
    baselineJsonRef,
    fileBusyRef,
    setFileBusy,
    reportSaveError,
    clearRecoveryDraft,
    clearExternalReloadPromptRef,
    clearInvalidDiskHashRef,
    extraFieldDefs,
    onScheduleSavePathChanged: (previousPath, newPath) => {
      if (previousPath !== newPath) {
        onSchedulePathOpened({ previousPath, nextPath: newPath });
        onWorkspaceBindingChange?.(null);
        if (shouldResetFileBoundViewOnSavePathChange(previousPath, newPath)) {
          resetFileBoundView?.();
        }
      }
    },
    onScheduleSaved,
  });

  const markSavedAtPath = useCallback(
    (canonicalJson: string, path: string) => {
      const previousPath = filePathRef.current;
      setFilePath(path);
      setBrowserFileLabel(null);
      setBaselineJson(canonicalJson);
      baselineJsonRef.current = canonicalJson;
      clearExternalReloadPromptRef.current();
      clearInvalidDiskHashRef.current();
      void clearRecoveryDraft();
      if (previousPath !== path) {
        onSchedulePathOpened({ previousPath, nextPath: path });
        onWorkspaceBindingChange?.(null);
        if (shouldResetFileBoundViewOnSavePathChange(previousPath, path)) {
          resetFileBoundView?.();
        }
      }
    },
    [clearRecoveryDraft, onSchedulePathOpened, onWorkspaceBindingChange, resetFileBoundView],
  );

  const externalChangeOpenRef = useRef(externalChangeOpen);
  externalChangeOpenRef.current = externalChangeOpen;

  const notifyPeersRef = useRef<(status: "applied" | "pending" | "cleared") => void>(
    () => {},
  );
  const closePromptForQuitRef = useRef(false);
  const closePromptForUpdateRef = useRef(false);
  const updatePrepareResolverRef = useRef<((ready: boolean) => void) | null>(
    null,
  );
  const applicationUpdatingRef = useRef(false);
  const quitDiscardedRef = useRef(false);
  const applicationQuitRef = useRef(false);
  const syncLiveRecoveryRef = useRef(syncLiveRecovery);
  syncLiveRecoveryRef.current = syncLiveRecovery;

  const {
    reloadNotice,
    mergeNotice,
    diskUpdatedAgain,
    showDeferredReload,
    externalReloadOpen,
    clearExternalReloadPrompt,
    clearInvalidDiskHash,
    resetPollTracking,
    markMissingFilePrompted,
    setDeferredExternalContents,
    confirmExternalReload,
    keepLocalEditsOnExternalReload,
    requestDeferredConfirm,
    confirmBaselineMerge,
    buildExternalReloadAssessment,
    buildExternalReloadReview,
    buildExternalReloadConflictReview,
    onHistoryUndoApplied,
    onHistoryRedoApplied,
    completeReplaceDuringConflictReload,
  } = useScheduleExternalReload({
    filePath,
    reloadDocumentFromDisk,
    applyMergedDocument,
    setBaselineJson,
    setErrorMessageText,
    baselineJson,
    currentJson,
    baselineJsonRef,
    isDirtyRef,
    hasOpenEditDialogRef,
    fileBusyRef,
    pausePollRef,
    clearRecoveryDraft,
    requestMissingFileOpenRef,
    notifyPeersRef,
    scheduleFieldDefs: extraFieldDefs,
  });

  const externalReloadAssessment = externalReloadOpen
    ? buildExternalReloadAssessment()
    : null;
  const externalReloadReview = externalReloadOpen
    ? buildExternalReloadReview()
    : null;
  const externalReloadConflictReview = externalReloadOpen
    ? buildExternalReloadConflictReview()
    : null;
  clearExternalReloadPromptRef.current = clearExternalReloadPrompt;
  clearInvalidDiskHashRef.current = clearInvalidDiskHash;

  const statusTag: FileStatusTag = useMemo(() => {
    if (isDirty) return "unsaved";
    if (filePath || browserFileLabel) return "saved";
    return "sample";
  }, [browserFileLabel, filePath, isDirty]);

  const statusLabel = useMemo(() => {
    if (reloadNotice) return "ファイルを反映しました";
    if (statusTag === "unsaved") return "未保存";
    if (statusTag === "saved") {
      return scheduleJsonFilename(filePath) ?? browserFileLabel ?? "保存済み";
    }
    return "サンプルデータ";
  }, [browserFileLabel, filePath, reloadNotice, statusTag]);

  const displayFileName = useMemo(
    () => scheduleJsonFilename(filePath) ?? browserFileLabel ?? "サンプルデータ",
    [browserFileLabel, filePath],
  );

  const saveStatusLabel = useMemo(() => {
    if (isDirty) return "未保存";
    if (filePath || browserFileLabel) return "保存済み";
    return "サンプルデータ";
  }, [browserFileLabel, filePath, isDirty]);

  const applyOpenedFile = useCallback(
    async (
      pick: {
        path: string | null;
        displayName?: string | null;
        contents: string;
      },
      options?: ApplyOpenedFileOptions,
    ) => {
      const parsed = parseScheduleText(pick.contents);
      if (!parsed.ok) {
        setErrorMessageText(parsed.message);
        return false;
      }
      const previousPath = filePathRef.current;
      const previousBrowserLabel =
        previousPath == null ? browserFileLabelRef.current : null;
      const viewPlan = planFileBoundViewOnOpen(
        previousPath,
        pick.path,
        options,
      );
      replaceDocument(parsed.document, {
        resetFileBoundView: viewPlan.resetFileBoundView,
      });
      filePathRef.current = pick.path;
      setFilePath(pick.path);
      setBrowserFileLabel(pick.path ? null : (pick.displayName ?? null));
      setBaselineJson(parsed.canonicalJson);
      clearExternalReloadPrompt();
      resetPollTracking();
      baselineJsonRef.current = parsed.canonicalJson;
      onSchedulePathOpened({
        previousPath,
        nextPath: pick.path,
        previousBrowserLabel,
        nextBrowserLabel: pick.path == null ? (pick.displayName ?? null) : null,
      });
      if (pick.path) {
        await restoreWindowUiForOpenRef.current({
          previousPath,
          nextPath: pick.path,
        });
      }
      if (isTauriRuntime() && previousPath && previousPath !== pick.path) {
        void releaseScheduleRecoveryViaTauri(previousPath).catch((error) => {
          setErrorMessageText(
            errorMessage(error, "復旧用の控えを削除できませんでした。"),
          );
        });
      }
      if (viewPlan.restoreFileBoundView && pick.path) {
        await restoreFiltersForPathRef.current(pick.path, parsed.document);
      }
      if (options?.recordRecent && pick.path && isTauriRuntime()) {
        void recordRecentScheduleViaTauri(pick.path)
          .then((store) => onRecentFilesStoreUpdated?.(store))
          .catch(() => {});
      }
      return true;
    },
    [
      baselineJsonRef,
      clearExternalReloadPrompt,
      onSchedulePathOpened,
      onRecentFilesStoreUpdated,
      replaceDocument,
      resetPollTracking,
    ],
  );

  const runOpenFromPath = useCallback(
    async (path: string) => {
      if (fileBusy || !startupSettledRef.current) return;
      setFileBusy(true);
      try {
        const contents = await readDroppedScheduleFileViaTauri(path);
        let data: unknown;
        try {
          data = JSON.parse(contents.replace(/^\uFEFF/, ""));
        } catch {
          setErrorMessageText("JSON の形式が正しくありません。");
          return;
        }
        const kind = classifyOpenedJson(data);
        if (kind === "workspace") {
          const opened = await openWorkspaceFromFile(path, contents);
          if (!opened.ok) {
            setErrorMessageText(opened.message);
            return;
          }
          await acceptOpenedWorkspaceViaTauri(
            path,
            opened.schedulePath,
            opened.scheduleContents,
          );
          onWorkspaceBindingChange?.(opened.binding);
          await applyOpenedFile(
            { path: opened.schedulePath, contents: opened.scheduleContents },
            { recordRecent: false },
          );
          void recordRecentWorkspaceViaTauri(path)
            .then((store) => onRecentFilesStoreUpdated?.(store))
            .catch(() => {});
          return;
        }
        if (kind === "unsupported") {
          setErrorMessageText("スケジュールの JSON を1つだけ開いてください。");
          return;
        }
        onWorkspaceBindingChange?.(null);
        const parsed = parseScheduleText(contents);
        if (!parsed.ok) {
          setErrorMessageText(parsed.message);
          return;
        }
        await acceptOpenedScheduleViaTauri(path, contents);
        await applyOpenedFile(
          { path, contents },
          { recordRecent: true },
        );
      } catch (error) {
        const message = errorMessage(error, "ファイルを開けませんでした。");
        setErrorMessageText(
          message === SCHEDULE_FILE_NOT_FOUND
            ? "ファイルを開けませんでした。"
            : message,
        );
      } finally {
        setFileBusy(false);
      }
    },
    [
      applyOpenedFile,
      fileBusy,
      onRecentFilesStoreUpdated,
      onWorkspaceBindingChange,
    ],
  );

  const beginOpenFromPath = useCallback(
    (path: string) => {
      if (fileBusyRef.current || !startupSettledRef.current) return;
      if (shouldPromptDiscardBeforeOpen(isDirtyRef.current)) {
        pendingRecentPathRef.current = null;
        pendingDropPathRef.current = path;
        setPendingOpen(false);
        setDiscardPromptOpen(true);
        return;
      }
      void runOpenFromPath(path);
    },
    [runOpenFromPath],
  );

  const beginOpenFromDroppedPath = beginOpenFromPath;

  const beginOpenFromRecentPath = useCallback(
    (path: string) => {
      if (fileBusyRef.current || !startupSettledRef.current) return;
      if (shouldPromptDiscardBeforeOpen(isDirtyRef.current)) {
        pendingDropPathRef.current = null;
        pendingRecentPathRef.current = path;
        setPendingOpen(false);
        setDiscardPromptOpen(true);
        return;
      }
      void runOpenFromPath(path);
    },
    [runOpenFromPath],
  );

  const runOpen = useCallback(async () => {
    if (fileBusy || !startupSettledRef.current) return;
    const initialDirectory = initialDirectoryRef.current;
    initialDirectoryRef.current = null;
    setFileBusy(true);
    try {
      const pick = isTauriRuntime()
        ? await openScheduleViaTauri(initialDirectory)
        : await openScheduleViaBrowserInput();
      if (!pick) return;
      let data: unknown;
      try {
        data = JSON.parse(pick.contents.replace(/^\uFEFF/, ""));
      } catch {
        setErrorMessageText("JSON の形式が正しくありません。");
        return;
      }
      const kind = classifyOpenedJson(data);
      if (kind === "workspace") {
        if (!isTauriRuntime() || !pick.path) {
          setErrorDialogTitle(WORKSPACE_DESKTOP_ONLY_DIALOG_TITLE);
          setErrorMessageText(WORKSPACE_DESKTOP_ONLY_MESSAGE);
          return;
        }
        const opened = await openWorkspaceFromFile(pick.path, pick.contents);
        if (!opened.ok) {
          setErrorMessageText(opened.message);
          return;
        }
        await acceptOpenedWorkspaceViaTauri(
          pick.path,
          opened.schedulePath,
          opened.scheduleContents,
        );
        onWorkspaceBindingChange?.(opened.binding);
        await applyOpenedFile(
          { path: opened.schedulePath, contents: opened.scheduleContents },
          { recordRecent: false },
        );
        void recordRecentWorkspaceViaTauri(pick.path)
          .then((store) => onRecentFilesStoreUpdated?.(store))
          .catch(() => {});
        return;
      }
      if (kind === "unsupported") {
        setErrorMessageText("スケジュールの JSON を1つだけ開いてください。");
        return;
      }
      onWorkspaceBindingChange?.(null);
      const parsed = parseScheduleText(pick.contents);
      if (!parsed.ok) {
        setErrorMessageText(parsed.message);
        return;
      }
      if (isTauriRuntime() && pick.path) {
        await acceptOpenedScheduleViaTauri(pick.path, pick.contents);
      }
      await applyOpenedFile(pick, {
        recordRecent: Boolean(isTauriRuntime() && pick.path),
      });
    } catch (error) {
      setErrorMessageText(errorMessage(error, "ファイルを開けませんでした。"));
    } finally {
      setFileBusy(false);
    }
  }, [
    applyOpenedFile,
    fileBusy,
    onRecentFilesStoreUpdated,
    onWorkspaceBindingChange,
  ]);

  const beginOpen = useCallback(
    (initialDirectory: string | null) => {
      if (fileBusyRef.current || !startupSettledRef.current) return;
      initialDirectoryRef.current = initialDirectory;
      if (shouldPromptDiscardBeforeOpen(isDirtyRef.current)) {
        setPendingOpen(true);
        setDiscardPromptOpen(true);
        return;
      }
      void runOpen();
    },
    [runOpen],
  );

  requestMissingFileOpenRef.current = () => {
    const path = filePathRef.current;
    if (!path) return;
    beginOpen(scheduleParentDirectory(path) ?? path);
  };

  const runOpenInNewWindow = useCallback(async () => {
    if (fileBusy || !startupSettledRef.current || !isTauriRuntime()) return;
    const initialDirectory = initialDirectoryRef.current;
    initialDirectoryRef.current = null;
    setFileBusy(true);
    try {
      const pick = await openScheduleViaTauri(initialDirectory);
      if (!pick?.path) return;
      let data: unknown;
      try {
        data = JSON.parse(pick.contents.replace(/^\uFEFF/, ""));
      } catch {
        setErrorMessageText("JSON の形式が正しくありません。");
        return;
      }
      const kind = classifyOpenedJson(data);
      if (kind === "workspace") {
        const opened = await openWorkspaceFromFile(pick.path, pick.contents);
        if (!opened.ok) {
          setErrorMessageText(opened.message);
          return;
        }
        const parsed = parseScheduleText(opened.scheduleContents);
        if (!parsed.ok) {
          setErrorMessageText(parsed.message);
          return;
        }
        await createScheduleWindowViaTauri(
          opened.schedulePath,
          opened.scheduleContents,
          pick.path,
        );
        void recordRecentWorkspaceViaTauri(pick.path)
          .then((store) => onRecentFilesStoreUpdated?.(store))
          .catch(() => {});
        return;
      }
      if (kind === "unsupported") {
        setErrorMessageText("スケジュールの JSON を1つだけ開いてください。");
        return;
      }
      const parsed = parseScheduleText(pick.contents);
      if (!parsed.ok) {
        setErrorMessageText(parsed.message);
        return;
      }
      await createScheduleWindowViaTauri(pick.path, pick.contents);
    } catch (error) {
      setErrorMessageText(
        errorMessage(error, "新しいウィンドウで開けませんでした。"),
      );
    } finally {
      setFileBusy(false);
    }
  }, [fileBusy, onRecentFilesStoreUpdated]);

  const requestOpenInNewWindow = useCallback(() => {
    if (fileBusyRef.current || !isTauriRuntime()) return;
    void runOpenInNewWindow();
  }, [runOpenInNewWindow]);

  const requestOpen = useCallback(() => {
    beginOpen(null);
  }, [beginOpen]);

  const applyWorkspaceOpenResult = useCallback(
    async (opened: WorkspaceOpened) => {
      await acceptOpenedWorkspaceViaTauri(
        opened.binding.workspacePath,
        opened.schedulePath,
        opened.scheduleContents,
      );
      onWorkspaceBindingChange?.(opened.binding);
      await applyOpenedFile(
        { path: opened.schedulePath, contents: opened.scheduleContents },
        { recordRecent: false },
      );
    },
    [applyOpenedFile, onWorkspaceBindingChange],
  );

  const handleWorkspaceBindingReload = useCallback(
    async (workspacePath: string) => {
      pendingWorkspaceFocusReloadRef.current = false;
      const result = await reloadWorkspaceFromDisk(
        workspacePath,
        filePathRef.current,
      );
      if (result.kind === "error") {
        setErrorDialogTitle(undefined);
        setErrorMessageText(result.message);
        return;
      }
      if (result.kind === "bindingOnly") {
        onWorkspaceBindingChange?.(result.binding);
        return;
      }
      if (shouldPromptDiscardBeforeOpen(isDirtyRef.current)) {
        pendingWorkspaceReloadRef.current = result.opened;
        setDiscardPromptOpen(true);
        return;
      }
      await applyWorkspaceOpenResult(result.opened);
    },
    [applyWorkspaceOpenResult, onWorkspaceBindingChange],
  );

  const confirmDiscardAndOpen = useCallback(() => {
    setDiscardPromptOpen(false);
    const workspaceOpened = pendingWorkspaceReloadRef.current;
    if (workspaceOpened) {
      pendingWorkspaceReloadRef.current = null;
      void applyWorkspaceOpenResult(workspaceOpened);
      return;
    }
    const recentPath = pendingRecentPathRef.current;
    if (recentPath) {
      pendingRecentPathRef.current = null;
      void runOpenFromPath(recentPath);
      return;
    }
    const dropPath = pendingDropPathRef.current;
    if (dropPath) {
      pendingDropPathRef.current = null;
      void runOpenFromPath(dropPath);
      return;
    }
    if (!pendingOpen) return;
    setPendingOpen(false);
    void runOpen();
  }, [applyWorkspaceOpenResult, pendingOpen, runOpen, runOpenFromPath]);

  const cancelDiscard = useCallback(() => {
    initialDirectoryRef.current = null;
    pendingDropPathRef.current = null;
    pendingRecentPathRef.current = null;
    pendingWorkspaceReloadRef.current = null;
    setDiscardPromptOpen(false);
    setPendingOpen(false);
  }, []);

  const readAndValidateDroppedPath = useCallback(async (path: string) => {
    try {
      const contents = await readDroppedScheduleFileViaTauri(path);
      let data: unknown;
      try {
        data = JSON.parse(contents.replace(/^\uFEFF/, ""));
      } catch {
        return { ok: false as const, message: "JSON の形式が正しくありません。" };
      }
      const kind = classifyOpenedJson(data);
      if (kind === "workspace") {
        return { ok: true as const, kind: "workspace" as const, contents };
      }
      if (kind === "unsupported") {
        return {
          ok: false as const,
          message: "スケジュールの JSON を1つだけ開いてください。",
        };
      }
      const parsed = parseScheduleText(contents);
      if (!parsed.ok) {
        return { ok: false as const, message: parsed.message };
      }
      return { ok: true as const, kind: "schedule" as const, contents };
    } catch (error) {
      return {
        ok: false as const,
        message: errorMessage(error, "ファイルを開けませんでした。"),
      };
    }
  }, []);

  const openDroppedScheduleInNewWindow = useCallback(
    async (
      path: string,
      contents: string,
      kind: "schedule" | "workspace" = "schedule",
    ) => {
      if (kind === "workspace") {
        const opened = await openWorkspaceFromFile(path, contents);
        if (!opened.ok) {
          setErrorMessageText(opened.message);
          return;
        }
        await createScheduleWindowViaTauri(
          opened.schedulePath,
          opened.scheduleContents,
          path,
        );
        void recordRecentWorkspaceViaTauri(path)
          .then((store) => onRecentFilesStoreUpdated?.(store))
          .catch(() => {});
        return;
      }
      const parsed = parseScheduleText(contents);
      if (!parsed.ok) {
        setErrorMessageText(parsed.message);
        return;
      }
      await createScheduleWindowViaTauri(path, contents);
    },
    [onRecentFilesStoreUpdated],
  );

  const startup = useScheduleStartupRecovery({
    replaceDocument,
    onSchedulePathOpened,
    setFilePath,
    setBrowserFileLabel,
    setBaselineJson,
    setErrorMessageText,
    startupSettledRef,
    setStartupSettled,
    setStartupContentReady,
    filePathRef,
    baselineJsonRef,
    isDirtyRef,
    fileBusyRef,
    blockDocumentEditsRef,
    clearRecoveryDraft,
    clearExternalReloadPrompt,
    clearInvalidDiskHash,
    setDeferredExternalContents,
    markMissingFilePrompted,
    beginOpen,
    applyOpenedFile,
    restoreFiltersForPath: filterPersistence.restoreFiltersForPath,
    restoreWindowUiForOpen: (ctx) => restoreWindowUiForOpenRef.current(ctx),
    onWorkspaceBindingChange,
    windowSession: {
      ackPendingScheduleWindowOpenViaTauri,
      readWindowStartupViaTauri,
      recordPendingWorkspaceStartupStageViaTauri,
      takePendingScheduleWindowOpenViaTauri,
    },
    workspaceLoad: {
      readJsonFileLimitedViaTauri,
      openWorkspaceFromFile,
      acceptOpenedWorkspaceViaTauri,
    },
  });

  useEffect(() => {
    if (import.meta.env.MODE !== "manual-screenshot") return;
    window.__manualScreenshotApplyOpen = async (pick) => {
      const { setManualScreenshotDiskContents } = await import(
        "../../scripts/manual-screenshot/tauri-invoke"
      );
      setManualScreenshotDiskContents(pick.contents);
      await applyOpenedFile(
        { path: pick.path, contents: pick.contents },
        { restoreFilters: false },
      );
    };
    return () => {
      delete window.__manualScreenshotApplyOpen;
    };
  }, [applyOpenedFile]);

  const handleWorkspaceBindingReloadRef = useRef(handleWorkspaceBindingReload);
  handleWorkspaceBindingReloadRef.current = handleWorkspaceBindingReload;

  const peerNotice = useSchedulePeerNotice({
    filePath,
    displayFileName,
    onWindowFocused: () => {
      void syncLiveRecoveryRef.current().catch((error) => {
        setErrorMessageText(
          errorMessage(error, "復旧用の控えを保存できませんでした。"),
        );
      });
      void syncLiveFilterRef.current().catch((error) => {
        setErrorMessageText(
          errorMessage(error, "絞り込みの記録を保存できませんでした。"),
        );
      });
      const workspacePath = getWorkspacePathRef.current?.() ?? null;
      const outcome = workspaceFocusReloadOnFocus({
        startupSettled: startupSettledRef.current,
        workspacePath,
      });
      if (outcome.pendingDeferred) {
        pendingWorkspaceFocusReloadRef.current = true;
      } else {
        pendingWorkspaceFocusReloadRef.current = false;
        if (outcome.reloadNow && workspacePath) {
          void handleWorkspaceBindingReloadRef.current(workspacePath);
        }
      }
    },
  });
  notifyPeersRef.current = peerNotice.notifyPeers;

  useEffect(() => {
    if (!startupSettled) return;
    const workspacePath = getWorkspacePathRef.current?.() ?? null;
    if (
      !shouldFlushDeferredWorkspaceFocusReload(
        pendingWorkspaceFocusReloadRef.current,
        workspacePath,
      )
    ) {
      return;
    }
    void handleWorkspaceBindingReloadRef.current(workspacePath);
  }, [startupSettled]);

  const writeRecoveryDraftNowRef = useRef(writeRecoveryDraftNow);
  writeRecoveryDraftNowRef.current = writeRecoveryDraftNow;
  const clearRecoveryDraftRef = useRef(clearRecoveryDraft);
  clearRecoveryDraftRef.current = clearRecoveryDraft;

  useEffect(() => {
    if (!isTauriRuntime()) return;
    setMcpWindowCloseFinishDestroy(async () => {
      allowCloseRef.current = true;
      await destroyWindowAfterUnregister();
    });
    return () => setMcpWindowCloseFinishDestroy(null);
  }, []);

  useEffect(() => {
    if (isTauriRuntime()) return;
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      if (!isDirty) return;
      event.preventDefault();
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [isDirty]);

  useEffect(() => {
    if (!isTauriRuntime()) return;
    let unlisten: (() => void) | undefined;
    let cancelled = false;
    void listenCurrentWindowCloseRequested(async (event) => {
        let prevented = false;
        const prevent = () => {
          prevented = true;
          event.preventDefault();
        };
        try {
          if (allowCloseRef.current) {
            rejectActiveMcpWindowCloseUnregisterWait();
            return;
          }
          if (applicationUpdatingRef.current) {
            rejectActiveMcpWindowCloseUnregisterWait();
            return;
          }
          if (closeDecisionPendingRef.current) {
            prevent();
            rejectActiveMcpWindowCloseUnregisterWait();
            return;
          }
          closeDecisionPendingRef.current = true;
          try {
            let quitEquivalent: boolean;
            try {
              quitEquivalent = await readQuitEquivalentWithRetry(() =>
                windowCloseQuitEquivalentViaTauri(),
              );
            } catch {
              rejectActiveMcpWindowCloseUnregisterWait();
              allowCloseRef.current = true;
              return;
            }
            if (!filePathRef.current) {
              if (isDirtyRef.current && quitDiscardedRef.current) {
                prevent();
                const ok = await runWithinBudget(
                  [
                    async () => {
                      await clearLastSchedulePathViaTauri();
                      quitDiscardedRef.current = false;
                    },
                    async () => {
                      await onWindowCloseDisplayPersistRef.current?.({
                        quitting: applicationQuitRef.current || quitEquivalent,
                      });
                      await completeWindowSessionUnregisterThenDestroy();
                    },
                  ],
                  CLOSE_CHAIN_BUDGET_MS,
                );
                if (!ok) {
                  await abortWindowCloseChainOnBudgetExceeded();
                }
                return;
              }
              if (
                shouldPromptDiscardBeforeWindowClose(
                  isDirtyRef.current,
                  quitEquivalent,
                )
              ) {
                prevent();
                setClosePromptOpen(true);
                rejectActiveMcpWindowCloseUnregisterWait();
                return;
              }
              if (!startup.startupSettledRef.current) {
                rejectActiveMcpWindowCloseUnregisterWait();
                return;
              }
              prevent();
              const ok = await runWithinBudget(
                [
                  async () => {
                    await clearLastSchedulePathViaTauri();
                  },
                  async () => {
                    await onWindowCloseDisplayPersistRef.current?.({
                      quitting: applicationQuitRef.current || quitEquivalent,
                    });
                    await completeWindowSessionUnregisterThenDestroy();
                  },
                ],
                CLOSE_CHAIN_BUDGET_MS,
              );
              if (!ok) {
                await abortWindowCloseChainOnBudgetExceeded();
              }
              return;
            }
            prevent();
            if (
              shouldPromptDiscardBeforeWindowClose(
                isDirtyRef.current,
                quitEquivalent,
              )
            ) {
              closePromptOpenRef.current = true;
              setClosePromptOpen(true);
              rejectActiveMcpWindowCloseUnregisterWait();
              return;
            }
            const ok = await runWithinBudget(
              [
                async () => {
                  const action = quitEquivalent
                    ? await recoveryLiveActionViaTauri(isDirtyRef.current)
                    : await recoveryCloseActionViaTauri(isDirtyRef.current);
                  if (action === "write") await writeRecoveryDraftNowRef.current();
                  else if (action === "delete")
                    await clearRecoveryDraftRef.current();
                },
                async () => {
                  await flushFilterOnCloseRef.current();
                },
                async () => {
                  await flushWindowUiOnCloseRef.current();
                },
                async () => {
                  await onWindowCloseDisplayPersistRef.current?.({
                    quitting: applicationQuitRef.current || quitEquivalent,
                  });
                },
                async () => {
                  await completeWindowSessionUnregisterThenDestroy();
                },
              ],
              CLOSE_CHAIN_BUDGET_MS,
            );
            if (!ok) {
              await abortWindowCloseChainOnBudgetExceeded();
            }
          } finally {
            closeDecisionPendingRef.current = false;
            closePromptOpenRef.current = false;
          }
        } catch {
          rejectActiveMcpWindowCloseUnregisterWait();
          if (prevented) {
            await abortWindowCloseChainOnBudgetExceeded();
          }
        }
      })
      .then((fn) => {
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
  }, [
    abortWindowCloseChainOnBudgetExceeded,
    completeWindowSessionUnregisterThenDestroy,
    startup.startupSettledRef,
  ]);

  useEffect(() => {
    if (!isTauriRuntime()) return;
    let unlistenQuit: (() => void) | undefined;
    let unlistenCancel: (() => void) | undefined;
    let cancelled = false;
    void listenTauriEvent("application-quit-requested", () => {
      applicationQuitRef.current = true;
      if (
        !filePathRef.current &&
        shouldPromptDiscardBeforeCloseSample(isDirtyRef.current)
      ) {
        closePromptForQuitRef.current = true;
        setClosePromptOpen(true);
        return;
      }
      void acceptApplicationQuitViaTauri();
    }).then((fn) => {
      if (cancelled) {
        fn();
        return;
      }
      unlistenQuit = fn;
    });
    void listenTauriEvent("application-quit-cancelled", () => {
      applicationQuitRef.current = false;
      closePromptForQuitRef.current = false;
      quitDiscardedRef.current = false;
      setClosePromptOpen(false);
    }).then((fn) => {
      if (cancelled) {
        fn();
        return;
      }
      unlistenCancel = fn;
    });
    return () => {
      cancelled = true;
      unlistenQuit?.();
      unlistenCancel?.();
    };
  }, []);

  useEffect(() => {
    if (!isTauriRuntime()) return;
    let unlistenRecovery: (() => void) | undefined;
    let cancelled = false;
    void listenTauriEvent("application-update-write-recovery", () => {
      void (async () => {
        applicationUpdatingRef.current = true;
        try {
          if (filePathRef.current) {
            const action = await recoveryCloseActionViaTauri(isDirtyRef.current);
            if (action === "write") await writeRecoveryDraftNowRef.current();
            else if (action === "delete") await clearRecoveryDraftRef.current();
            await flushFilterOnCloseRef.current();
          }
          await completeApplicationUpdateRecoveryViaTauri();
        } catch (error) {
          applicationUpdatingRef.current = false;
          setErrorMessageText(
            errorMessage(error, "復旧用の控えを保存できませんでした。"),
          );
          void cancelApplicationUpdateViaTauri();
        }
      })();
    }).then((fn) => {
      if (cancelled) {
        fn();
        return;
      }
      unlistenRecovery = fn;
    });
    return () => {
      cancelled = true;
      unlistenRecovery?.();
    };
  }, []);

  const waitForBlockingFileDialogs = useCallback((): Promise<void> => {
    return new Promise((resolve) => {
      const tick = () => {
        if (
          !discardPromptOpenRef.current &&
          !externalChangeOpenRef.current
        ) {
          resolve();
          return;
        }
        window.setTimeout(tick, 50);
      };
      tick();
    });
  }, []);

  const prepareForApplicationUpdate = useCallback(async (): Promise<boolean> => {
    if (!isTauriRuntime()) return false;
    await waitForBlockingFileDialogs();
    if (
      !filePathRef.current &&
      shouldPromptDiscardBeforeCloseSample(isDirtyRef.current)
    ) {
      return await new Promise<boolean>((resolve) => {
        updatePrepareResolverRef.current = resolve;
        closePromptForUpdateRef.current = true;
        setClosePromptForUpdate(true);
        setClosePromptOpen(true);
      });
    }
    return true;
  }, [waitForBlockingFileDialogs]);

  const onUpdatePromptCancel = useCallback(() => {
    applicationUpdatingRef.current = false;
    if (!closePromptForUpdateRef.current) return;
    closePromptForUpdateRef.current = false;
    setClosePromptForUpdate(false);
    setClosePromptOpen(false);
    updatePrepareResolverRef.current?.(false);
    updatePrepareResolverRef.current = null;
  }, []);

  const confirmDiscardAndClose = useCallback(() => {
    setClosePromptOpen(false);
    if (!isTauriRuntime()) return;
    const forUpdate = closePromptForUpdateRef.current;
    const forQuit = closePromptForQuitRef.current;
    closePromptForUpdateRef.current = false;
    setClosePromptForUpdate(false);
    closePromptForQuitRef.current = false;
    void (async () => {
      const steps: Array<() => Promise<void>> = [
        async () => {
          await clearLastSchedulePathViaTauri();
        },
      ];
      if (forUpdate) {
        steps.push(async () => {
          updatePrepareResolverRef.current?.(true);
          updatePrepareResolverRef.current = null;
        });
      } else if (forQuit) {
        steps.push(async () => {
          quitDiscardedRef.current = true;
          await acceptApplicationQuitViaTauri();
        });
      } else if (filePathRef.current) {
        steps.push(
          async () => {
            await clearRecoveryDraftRef.current();
          },
          async () => {
            await flushFilterOnCloseRef.current();
          },
          async () => {
            await flushWindowUiOnCloseRef.current();
          },
          async () => {
            await onWindowCloseDisplayPersistRef.current?.({
              quitting: false,
            });
            await completeWindowSessionUnregisterThenDestroy();
          },
        );
      } else {
        steps.push(async () => {
          await onWindowCloseDisplayPersistRef.current?.({
            quitting: applicationQuitRef.current,
          });
          await completeWindowSessionUnregisterThenDestroy();
        });
      }
      const ok = await runWithinBudget(steps, CLOSE_CHAIN_BUDGET_MS);
      if (!ok) {
        await abortWindowCloseChainOnBudgetExceeded();
      }
    })();
  }, [abortWindowCloseChainOnBudgetExceeded, completeWindowSessionUnregisterThenDestroy]);

  const cancelClose = useCallback(() => {
    setClosePromptOpen(false);
    if (closePromptForUpdateRef.current) {
      closePromptForUpdateRef.current = false;
      setClosePromptForUpdate(false);
      updatePrepareResolverRef.current?.(false);
      updatePrepareResolverRef.current = null;
      void cancelApplicationUpdateViaTauri();
      return;
    }
    if (!closePromptForQuitRef.current) return;
    closePromptForQuitRef.current = false;
    allowCloseRef.current = false;
    void cancelApplicationQuitViaTauri();
  }, []);

  const dismissError = useCallback(() => {
    setErrorMessageText(null);
    setErrorDialogTitle(undefined);
  }, []);

  const showError = useCallback((message: string, title?: string) => {
    setErrorDialogTitle(title);
    setErrorMessageText(message);
  }, []);

  const startupRecoveryDialogOpen =
    startup.recoveryConflictOpen ||
    startup.recoveryInvalidOpen ||
    startup.missingScheduleLabel != null;

  useEffect(() => {
    if (!isTauriRuntime() || !startupSettled || startupRecoveryDialogOpen) return;
    void reportExternalScheduleDropReadyViaTauri();
  }, [startupSettled, startupRecoveryDialogOpen]);

  useScheduleDropOpen({
    dropGate: {
      startupSettled,
      startupRecoveryDialogOpen,
      fileBusy,
      dialogOpen:
        discardPromptOpen ||
        closePromptOpen ||
        externalChangeOpen ||
        externalReloadOpen,
      reorderDragging: sidebarReorderDragging,
    },
    handlers: {
      beginOpenFromDroppedPath,
      openDroppedScheduleInNewWindow,
      setDropErrorMessage: setErrorMessageText,
      readAndValidateDroppedPath,
    },
    windowSession: {
      ackExternalScheduleDropViaTauri,
      emitWorkspaceReloadViaTauri,
      focusScheduleWindowViaTauri,
      forwardScheduleExternalDropViaTauri,
      readOpenWindowsSnapshotViaTauri,
    },
  });

  return {
    filePath,
    getFilePath: () => filePathRef.current,
    getIsDirty: () => isDirtyRef.current,
    displayFileName,
    saveStatusLabel,
    statusLabel,
    reloadNotice,
    mergeNotice,
    diskUpdatedAgain,
    externalReloadAssessment,
    externalReloadReview,
    externalReloadConflictReview,
    showDeferredReload,
    isDirty,
    fileBusy,
    setFileBusy,
    startupSettled,
    startupContentReady,
    errorMessage: errorMessageText,
    errorDialogTitle,
    discardPromptOpen,
    closePromptOpen,
    closePromptForUpdate,
    prepareForApplicationUpdate,
    onUpdatePromptCancel,
    externalChangeOpen,
    externalReloadOpen,
    recoveryConflictOpen: startup.recoveryConflictOpen,
    recoveryConflictLabel: startup.recoveryConflictLabel,
    recoveryConflictMissing: startup.recoveryConflictMissing,
    missingScheduleLabel: startup.missingScheduleLabel,
    recoveryInvalidOpen: startup.recoveryInvalidOpen,
    recoveryInvalidMessage: startup.recoveryInvalidMessage,
    confirmRecoveryOpenDisk: startup.confirmRecoveryOpenDisk,
    confirmRecoveryRestoreEdits: startup.confirmRecoveryRestoreEdits,
    dismissMissingSchedule: startup.dismissMissingSchedule,
    dismissRecoveryInvalid: startup.dismissRecoveryInvalid,
    discardRecoveryDraft: startup.discardRecoveryDraft,
    requestOpen,
    requestOpenFromRecent: beginOpenFromRecentPath,
    requestOpenInNewWindow,
    save,
    confirmDiscardAndOpen,
    cancelDiscard,
    confirmDiscardAndClose,
    cancelClose,
    confirmExternalOverwrite,
    confirmExternalSaveAs,
    cancelExternalChange,
    confirmExternalReload,
    keepLocalEditsOnExternalReload,
    requestDeferredConfirm,
    confirmBaselineMerge,
    onHistoryUndoApplied,
    onHistoryRedoApplied,
    completeReplaceDuringConflictReload,
    dismissError,
    showError,
    handleWorkspaceBindingReload,
    currentJson,
    baselineJson,
    peerNotice,
    markSavedAtPath,
    applyOpenedFile,
  };
}

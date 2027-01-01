// 責務: 起動時に控えと前回のファイルを読み、画面へ戻す。
import { useCallback, useEffect, useRef, useState } from "react";
import type { ApplyOpenedFileOptions } from "./applyOpenedFileOptions";
import type { ScheduleDocument } from "../../../core/schedule/types";
import { errorMessage } from "../../../shared/ui/errorMessage";
import {
  actionIgnoresDraft,
  decideRecoveryStartup,
  parseRecoveryDraft,
} from "../model/scheduleRecovery";
import { isTauri } from "@tauri-apps/api/core";
import {
  acceptOpenedScheduleViaTauri,
  clearLastSchedulePathViaTauri,
  deleteScheduleRecoveryViaTauri,
} from "../io/scheduleFileIo";
import {
  scheduleJsonFilename,
  scheduleParentDirectory,
} from "../model/scheduleFileName";
import { getCurrentWindow } from "@tauri-apps/api/window";
import {
  PENDING_STARTUP_STAGE_WORKSPACE_FAILED,
  type PendingScheduleWindowOpen,
  type WindowStartupRead,
} from "../../window/model/windowSessionTypes";
import { recordRecentWorkspaceViaTauri } from "../io/recentFilesAppData";
import { WORKSPACE_STARTUP_FAILED_MESSAGE } from "../../workspace/model/workspaceBindingDisplay";
import type { WorkspaceWindowBinding } from "../../../core/catalog/workspaceTypes";
import { applyAfterAccept } from "./recoveryApply";

type RecoveryConflictPayload = {
  path: string;
  diskContents: string | null;
  document: ScheduleDocument;
  baselineJson: string;
  missing: boolean;
};

type RecoverySession = {
  path: string;
  document: ScheduleDocument;
  baselineJson: string;
  diskContents: string;
};

type UseScheduleStartupRecoveryOptions = {
  replaceDocument: (document: ScheduleDocument) => void;
  onSchedulePathOpened: (
    ctx: import("../../window/model/windowUiStateApply").SchedulePathOpenContext,
  ) => void;
  setFilePath: (path: string | null) => void;
  setBrowserFileLabel: (label: string | null) => void;
  setBaselineJson: (json: string) => void;
  setErrorMessageText: (message: string | null) => void;
  startupSettledRef: { current: boolean };
  setStartupSettled: (settled: boolean) => void;
  setStartupContentReady: (ready: boolean) => void;
  filePathRef: { current: string | null };
  baselineJsonRef: { current: string };
  isDirtyRef: { current: boolean };
  fileBusyRef: { current: boolean };
  blockDocumentEditsRef: { current: boolean };
  clearRecoveryDraft: () => Promise<void>;
  clearExternalReloadPrompt: () => void;
  clearInvalidDiskHash: () => void;
  setDeferredExternalContents: (contents: string | null) => void;
  markMissingFilePrompted: () => void;
  beginOpen: (initialDirectory: string | null) => void;
  windowSession: {
    ackPendingScheduleWindowOpenViaTauri: () => Promise<void>;
    readWindowStartupViaTauri: () => Promise<WindowStartupRead>;
    recordPendingWorkspaceStartupStageViaTauri: (
      stage: typeof PENDING_STARTUP_STAGE_WORKSPACE_FAILED,
    ) => Promise<void>;
    takePendingScheduleWindowOpenViaTauri: () => Promise<PendingScheduleWindowOpen | null>;
  };
  workspaceLoad: {
    readJsonFileLimitedViaTauri: (
      path: string,
      maxBytes: number,
    ) => Promise<string>;
    openWorkspaceFromFile: (
      workspacePath: string,
      workspaceText: string,
    ) => Promise<
      | {
          ok: true;
          binding: WorkspaceWindowBinding;
          schedulePath: string;
          scheduleContents: string;
        }
      | { ok: false; message: string }
    >;
    acceptOpenedWorkspaceViaTauri: (
      workspacePath: string,
      schedulePath: string,
      scheduleContents: string,
    ) => Promise<void>;
  };
  applyOpenedFile: (
    pick: {
      path: string | null;
      displayName?: string | null;
      contents: string;
    },
    options?: ApplyOpenedFileOptions,
  ) => Promise<boolean>;
  restoreFiltersForPath: (
    path: string,
    document: ScheduleDocument,
  ) => Promise<void>;
  restoreWindowUiForOpen?: (ctx: {
    previousPath: string | null;
    nextPath: string | null;
  }) => Promise<void>;
  onWorkspaceBindingChange?: (binding: WorkspaceWindowBinding | null) => void;
};

export function useScheduleStartupRecovery({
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
  windowSession,
  workspaceLoad,
  applyOpenedFile,
  restoreFiltersForPath,
  restoreWindowUiForOpen,
  onWorkspaceBindingChange,
}: UseScheduleStartupRecoveryOptions) {
  const windowSessionRef = useRef(windowSession);
  windowSessionRef.current = windowSession;
  const workspaceLoadRef = useRef(workspaceLoad);
  workspaceLoadRef.current = workspaceLoad;
  const [recoveryConflictOpen, setRecoveryConflictOpen] = useState(false);
  const [recoveryInvalidOpen, setRecoveryInvalidOpen] = useState(false);
  const [recoveryInvalidMessage, setRecoveryInvalidMessage] = useState<
    string | null
  >(null);
  const [recoveryConflictLabel, setRecoveryConflictLabel] = useState<
    string | null
  >(null);
  const [recoveryConflictMissing, setRecoveryConflictMissing] = useState(false);
  const [missingScheduleLabel, setMissingScheduleLabel] = useState<string | null>(
    null,
  );
  const recoveryConflictRef = useRef<RecoveryConflictPayload | null>(null);
  const recoveryStartupRef = useRef(0);

  const applyRecoverySession = useCallback(
    async (
      session: RecoverySession,
      options?: {
        deferDisk?: boolean;
        abortIfMovedOn?: boolean;
        restoreFilters?: boolean;
        preserveWorkspaceBinding?: boolean;
        onDocumentApplied?: () => void;
      },
    ): Promise<boolean> => {
      const startupId = recoveryStartupRef.current;
      return applyAfterAccept({
        abortIfMovedOn: options?.abortIfMovedOn ?? false,
        movedOn: () =>
          recoveryStartupRef.current !== startupId ||
          filePathRef.current != null ||
          isDirtyRef.current,
        accept: () =>
          acceptOpenedScheduleViaTauri(session.path, session.diskContents, {
            preserveWorkspaceBinding: options?.preserveWorkspaceBinding ?? false,
          }),
        apply: () => {
          replaceDocument(session.document);
          filePathRef.current = session.path;
          setFilePath(session.path);
          setBrowserFileLabel(null);
          setBaselineJson(session.baselineJson);
          baselineJsonRef.current = session.baselineJson;
          clearExternalReloadPrompt();
          clearInvalidDiskHash();
          setDeferredExternalContents(
            options?.deferDisk ? session.diskContents : null,
          );
          options?.onDocumentApplied?.();
          setStartupContentReady(true);
          onSchedulePathOpened({
            previousPath: session.path,
            nextPath: session.path,
          });
          return true;
        },
      }).then(async (applied) => {
        if (!applied) return applied;
        if (options?.restoreFilters) {
          await restoreFiltersForPath(session.path, session.document);
        }
        await restoreWindowUiForOpen?.({
          previousPath: session.path,
          nextPath: session.path,
        });
        return applied;
      });
    },
    [
      baselineJsonRef,
      clearExternalReloadPrompt,
      clearInvalidDiskHash,
      filePathRef,
      isDirtyRef,
      onSchedulePathOpened,
      replaceDocument,
      setBaselineJson,
      setBrowserFileLabel,
      setDeferredExternalContents,
      setFilePath,
      restoreFiltersForPath,
      restoreWindowUiForOpen,
      setStartupContentReady,
    ],
  );

  const applyOpenedFileRef = useRef(applyOpenedFile);
  applyOpenedFileRef.current = applyOpenedFile;
  const onWorkspaceBindingChangeRef = useRef(onWorkspaceBindingChange);
  onWorkspaceBindingChangeRef.current = onWorkspaceBindingChange;

  const restoreWorkspaceBinding = useCallback(
    async (workspacePath: string | null): Promise<boolean> => {
      if (!workspacePath) {
        onWorkspaceBindingChangeRef.current?.(null);
        return true;
      }
      try {
        const text = await workspaceLoadRef.current.readJsonFileLimitedViaTauri(
          workspacePath,
          64 * 1024,
        );
        const opened = await workspaceLoadRef.current.openWorkspaceFromFile(
          workspacePath,
          text,
        );
        if (opened.ok) {
          onWorkspaceBindingChangeRef.current?.(opened.binding);
          return true;
        }
        onWorkspaceBindingChangeRef.current?.(null);
        return false;
      } catch {
        onWorkspaceBindingChangeRef.current?.(null);
        return false;
      }
    },
    [],
  );
  const applyRecoverySessionRef = useRef(applyRecoverySession);
  applyRecoverySessionRef.current = applyRecoverySession;

  useEffect(() => {
    if (!isTauri()) return;
    let cancelled = false;
    const startupId = recoveryStartupRef.current + 1;
    recoveryStartupRef.current = startupId;
    blockDocumentEditsRef.current = true;
    fileBusyRef.current = true;
    startupSettledRef.current = false;
    setStartupSettled(false);
    const releaseStartupBusy = () => {
      if (cancelled || recoveryStartupRef.current !== startupId) return;
      startupSettledRef.current = true;
      setStartupSettled(true);
      blockDocumentEditsRef.current = false;
      fileBusyRef.current = false;
    };
    void (async () => {
      try {
        const pending =
          await windowSessionRef.current.takePendingScheduleWindowOpenViaTauri();
        if (cancelled || recoveryStartupRef.current !== startupId) return;
        if (pending) {
          const windowLabel = await getCurrentWindow().label;
          if (pending.label !== windowLabel) {
            releaseStartupBusy();
            return;
          }
          if (pending.workspacePath) {
            const workspaceStartupOk = await restoreWorkspaceBinding(
              pending.workspacePath,
            );
            if (!workspaceStartupOk) {
              setErrorMessageText(WORKSPACE_STARTUP_FAILED_MESSAGE);
              try {
                await windowSessionRef.current.recordPendingWorkspaceStartupStageViaTauri(
                  PENDING_STARTUP_STAGE_WORKSPACE_FAILED,
                );
              } catch {
                // 観測用。起動処理は続行する。
              }
              try {
                await clearLastSchedulePathViaTauri();
              } catch {
                // open_windows 行の観測を sample に戻す。失敗しても起動は続行する。
              }
              setStartupContentReady(true);
              await windowSessionRef.current.ackPendingScheduleWindowOpenViaTauri();
              releaseStartupBusy();
              return;
            }
            await workspaceLoadRef.current.acceptOpenedWorkspaceViaTauri(
              pending.workspacePath,
              pending.path,
              pending.contents,
            );
            await applyOpenedFileRef.current(
              {
                path: pending.path,
                contents: pending.contents,
              },
              { recordRecent: false, restoreFilters: true },
            );
            void recordRecentWorkspaceViaTauri(pending.workspacePath).catch(
              () => {},
            );
          } else {
            await acceptOpenedScheduleViaTauri(pending.path, pending.contents, {
              preserveWorkspaceBinding: false,
            });
            await applyOpenedFileRef.current(
              {
                path: pending.path,
                contents: pending.contents,
              },
              { recordRecent: true, restoreFilters: true },
            );
          }
          await windowSessionRef.current.ackPendingScheduleWindowOpenViaTauri();
          setStartupContentReady(true);
          releaseStartupBusy();
          return;
        }
        const startup =
          await windowSessionRef.current.readWindowStartupViaTauri();
        if (startup.transientMain) {
          releaseStartupBusy();
          return;
        }
        const preserveWorkspaceBinding = Boolean(startup.workspacePath);
        const workspaceStartupOk = await restoreWorkspaceBinding(
          startup.workspacePath,
        );
        if (startup.workspacePath && !workspaceStartupOk) {
          setErrorMessageText(WORKSPACE_STARTUP_FAILED_MESSAGE);
          setStartupContentReady(true);
          releaseStartupBusy();
          return;
        }
        const last =
          startup.path != null
            ? {
                path: startup.path,
                contents: startup.contents,
                error: startup.error,
              }
            : null;
        const draftText = startup.draftText;
        if (cancelled || recoveryStartupRef.current !== startupId) return;
        if (last == null && (draftText == null || draftText.length === 0)) {
          setStartupContentReady(true);
          releaseStartupBusy();
          return;
        }
        const action = decideRecoveryStartup(
          last?.path ?? null,
          draftText,
          last?.contents ?? null,
          last?.error ?? null,
        );
        if (cancelled || recoveryStartupRef.current !== startupId) return;
        const userMovedOn = filePathRef.current != null || isDirtyRef.current;
        if (action.kind === "none" || userMovedOn) {
          if (action.kind === "none" && !userMovedOn) {
            setStartupContentReady(true);
          }
          releaseStartupBusy();
          return;
        }
        if (actionIgnoresDraft(action)) {
          const path =
            ("path" in action && typeof action.path === "string"
              ? action.path
              : null) ??
            last?.path ??
            (draftText
              ? (() => {
                  const parsed = parseRecoveryDraft(draftText);
                  return parsed.ok ? parsed.draft.path : null;
                })()
              : null);
          if (path) {
            await deleteScheduleRecoveryViaTauri(path);
          }
        }
        if (cancelled || recoveryStartupRef.current !== startupId) return;

        switch (action.kind) {
          case "invalidDraft":
            setRecoveryInvalidMessage(action.message);
            setRecoveryInvalidOpen(true);
            setStartupContentReady(true);
            releaseStartupBusy();
            return;
          case "missingNotice":
            setMissingScheduleLabel(
              scheduleJsonFilename(action.path) ?? action.path,
            );
            setStartupContentReady(true);
            releaseStartupBusy();
            return;
          case "invalidDisk":
            setRecoveryInvalidMessage(
              `${action.message}（${scheduleJsonFilename(action.path) ?? action.path}）`,
            );
            setRecoveryInvalidOpen(true);
            setStartupContentReady(true);
            releaseStartupBusy();
            return;
          case "openSaved": {
            const applied = await applyRecoverySessionRef.current(
              {
                path: action.path,
                document: action.document,
                baselineJson: action.baselineJson,
                diskContents: action.diskContents,
              },
              {
                abortIfMovedOn: true,
                restoreFilters: true,
                preserveWorkspaceBinding,
              },
            );
            if (applied) {
              await clearRecoveryDraft();
            }
            releaseStartupBusy();
            return;
          }
          case "restore":
            await applyRecoverySessionRef.current(
              {
                path: action.path,
                document: action.document,
                baselineJson: action.baselineJson,
                diskContents: action.diskContents,
              },
              {
                abortIfMovedOn: true,
                restoreFilters: true,
                preserveWorkspaceBinding,
              },
            );
            releaseStartupBusy();
            return;
          case "conflict":
            recoveryConflictRef.current = {
              path: action.path,
              diskContents: action.diskContents,
              document: action.document,
              baselineJson: action.draft.baselineJson,
              missing: false,
            };
            setRecoveryConflictMissing(false);
            setRecoveryConflictLabel(
              scheduleJsonFilename(action.path) ?? action.path,
            );
            setRecoveryConflictOpen(true);
            releaseStartupBusy();
            return;
          case "missingWithEdits": {
            const applied = await applyRecoverySessionRef.current(
              {
                path: action.path,
                document: action.document,
                baselineJson: action.baselineJson,
                diskContents: action.baselineJson,
              },
              {
                abortIfMovedOn: true,
                restoreFilters: true,
                preserveWorkspaceBinding,
                onDocumentApplied: () => {
                  markMissingFilePrompted();
                  recoveryConflictRef.current = {
                    path: action.path,
                    diskContents: null,
                    document: action.document,
                    baselineJson: action.baselineJson,
                    missing: true,
                  };
                  setRecoveryConflictMissing(true);
                  setRecoveryConflictLabel(
                    scheduleJsonFilename(action.path) ?? action.path,
                  );
                  setRecoveryConflictOpen(true);
                },
              },
            );
            if (!applied) {
              releaseStartupBusy();
              return;
            }
            releaseStartupBusy();
            return;
          }
        }
      } catch (error) {
        if (!cancelled) {
          setErrorMessageText(
            errorMessage(error, "前回のファイルを読み込めませんでした。"),
          );
          setStartupContentReady(true);
        }
        releaseStartupBusy();
      }
    })();
    return () => {
      cancelled = true;
      if (recoveryStartupRef.current === startupId) {
        blockDocumentEditsRef.current = false;
      }
    };
    // 起動復旧はマウント時に一度だけ走らせる。applyOpenedFile の参照が変わっても再起動しない。
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 起動時のみ
  }, []);

  const dismissRecoveryConflictUi = useCallback(() => {
    setRecoveryConflictOpen(false);
    setRecoveryConflictLabel(null);
    setRecoveryConflictMissing(false);
    recoveryConflictRef.current = null;
  }, []);

  const confirmRecoveryOpenDisk = useCallback(() => {
    const payload = recoveryConflictRef.current;
    if (!payload) return;
    if (payload.missing) {
      dismissRecoveryConflictUi();
      beginOpen(scheduleParentDirectory(payload.path) ?? payload.path);
      return;
    }
    if (payload.diskContents == null) return;
    const diskContents = payload.diskContents;
    const path = payload.path;
    void (async () => {
      try {
        await clearRecoveryDraft();
        await acceptOpenedScheduleViaTauri(path, diskContents);
        dismissRecoveryConflictUi();
        const applied = await applyOpenedFile(
          { path, contents: diskContents },
          { restoreFilters: true },
        );
        if (!applied) {
          setStartupContentReady(true);
        }
      } catch (error) {
        dismissRecoveryConflictUi();
        setErrorMessageText(errorMessage(error, "ファイルを開けませんでした。"));
        setStartupContentReady(true);
      }
    })();
  }, [
    applyOpenedFile,
    beginOpen,
    clearRecoveryDraft,
    dismissRecoveryConflictUi,
    setErrorMessageText,
    setStartupContentReady,
  ]);

  const confirmRecoveryRestoreEdits = useCallback(() => {
    const payload = recoveryConflictRef.current;
    if (!payload || payload.missing) return;
    if (payload.diskContents == null) return;
    const diskContents = payload.diskContents;
    void (async () => {
      try {
        const applied = await applyRecoverySession(
          {
            path: payload.path,
            document: payload.document,
            baselineJson: payload.baselineJson,
            diskContents,
          },
          {
            deferDisk: true,
            restoreFilters: true,
            onDocumentApplied: dismissRecoveryConflictUi,
          },
        );
        if (!applied) {
          dismissRecoveryConflictUi();
          setStartupContentReady(true);
        }
      } catch (error) {
        dismissRecoveryConflictUi();
        setErrorMessageText(
          errorMessage(error, "未保存の編集を戻せませんでした。"),
        );
        setStartupContentReady(true);
      }
    })();
  }, [
    applyRecoverySession,
    dismissRecoveryConflictUi,
    setErrorMessageText,
    setStartupContentReady,
  ]);

  const dismissRecoveryInvalid = useCallback(() => {
    setRecoveryInvalidOpen(false);
  }, []);

  const dismissMissingSchedule = useCallback(() => {
    setMissingScheduleLabel(null);
  }, []);

  const discardRecoveryDraft = useCallback(() => {
    setRecoveryInvalidOpen(false);
    setRecoveryInvalidMessage(null);
    void clearRecoveryDraft().catch((error) => {
      setErrorMessageText(
        errorMessage(error, "復旧用の控えを削除できませんでした。"),
      );
    });
  }, [clearRecoveryDraft, setErrorMessageText]);

  return {
    startupSettledRef,
    recoveryConflictOpen,
    recoveryConflictLabel,
    recoveryConflictMissing,
    missingScheduleLabel,
    recoveryInvalidOpen,
    recoveryInvalidMessage,
    confirmRecoveryOpenDisk,
    confirmRecoveryRestoreEdits,
    dismissMissingSchedule,
    dismissRecoveryInvalid,
    discardRecoveryDraft,
  };
}

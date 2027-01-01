// 責務: スケジュールと作業領域のドロップを受け、開く先を決める。
import { useCallback, useEffect, useRef } from "react";
import { listen } from "@tauri-apps/api/event";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { shouldAttachDesktopFileBridge } from "../model/browserFileBridge";
import { isTauri } from "@tauri-apps/api/core";
import {
  canAcceptScheduleDrop,
  domModalDialogBlocksScheduleDrop,
  type ScheduleDropGateInput,
} from "../model/droppedScheduleOpenGate";
import {
  DROP_SCHEDULE_INVALID_SELECTION,
  DROP_SCHEDULE_UI_BUSY,
} from "../model/droppedScheduleMessages";
import { resolveScheduleExternalDrop } from "../model/droppedScheduleExternalDispatch";
import { classifyDroppedSchedulePaths } from "../model/droppedSchedulePaths";
import {
  routeExternalScheduleDrop,
  routeExternalWorkspaceDrop,
} from "../model/droppedScheduleOpenRoute";
import type { OpenWindowsSnapshot } from "../../window/model/windowSessionTypes";

export type ScheduleDropOpenHandlers = {
  beginOpenFromDroppedPath: (path: string) => void;
  openDroppedScheduleInNewWindow: (
    path: string,
    contents: string,
    kind?: "schedule" | "workspace",
  ) => Promise<void>;
  setDropErrorMessage: (message: string) => void;
  readAndValidateDroppedPath: (
    path: string,
  ) => Promise<
    | { ok: true; kind: "schedule"; contents: string }
    | { ok: true; kind: "workspace"; contents: string }
    | { ok: false; message: string }
  >;
};

export type UseScheduleDropOpenOptions = {
  dropGate: ScheduleDropGateInput;
  handlers: ScheduleDropOpenHandlers;
  windowSession: {
    ackExternalScheduleDropViaTauri: () => Promise<void>;
    emitWorkspaceReloadViaTauri: (
      targetLabel: string,
      workspacePath: string,
    ) => Promise<void>;
    focusScheduleWindowViaTauri: (label: string) => Promise<void>;
    forwardScheduleExternalDropViaTauri: (
      targetLabel: string,
      paths: string[],
    ) => Promise<void>;
    readOpenWindowsSnapshotViaTauri: () => Promise<OpenWindowsSnapshot>;
  };
};

function listenOnThisWindow<T>(
  event: string,
  handler: (event: { payload: T }) => void,
): Promise<() => void> {
  const currentWindow = getCurrentWindow();
  if (typeof currentWindow.listen === "function") {
    return currentWindow.listen<T>(event, handler);
  }
  return listen<T>(event, handler);
}

function effectiveDropGate(gate: ScheduleDropGateInput): ScheduleDropGateInput {
  return {
    ...gate,
    dialogOpen: gate.dialogOpen || domModalDialogBlocksScheduleDrop(),
  };
}

export function useScheduleDropOpen({
  dropGate,
  handlers,
  windowSession,
}: UseScheduleDropOpenOptions) {
  const dropGateRef = useRef(dropGate);
  dropGateRef.current = dropGate;
  const handlersRef = useRef(handlers);
  handlersRef.current = handlers;
  const windowSessionRef = useRef(windowSession);
  windowSessionRef.current = windowSession;
  const processingExternalRef = useRef(false);

  const processExternalPaths = useCallback(
    async (
      paths: string[],
      options: { directOpenInThisWindow: boolean; shouldAck: boolean },
    ) => {
      if (processingExternalRef.current) return;
      processingExternalRef.current = true;
      try {
        const resolution = resolveScheduleExternalDrop(
          dropGateRef.current,
          paths,
          domModalDialogBlocksScheduleDrop(),
        );
        if (resolution.action === "blocked") {
          handlersRef.current.setDropErrorMessage(resolution.message);
          if (options.shouldAck) {
            await windowSessionRef.current.ackExternalScheduleDropViaTauri();
          }
          return;
        }
        if (resolution.action === "ignore") {
          if (options.shouldAck) {
            await windowSessionRef.current.ackExternalScheduleDropViaTauri();
          }
          return;
        }
        if (resolution.action === "invalid") {
          handlersRef.current.setDropErrorMessage(resolution.message);
          if (options.shouldAck) {
            await windowSessionRef.current.ackExternalScheduleDropViaTauri();
          }
          return;
        }

        const readResult = await handlersRef.current.readAndValidateDroppedPath(
          resolution.path,
        );
        if (!readResult.ok) {
          handlersRef.current.setDropErrorMessage(readResult.message);
          if (options.shouldAck) {
            await windowSessionRef.current.ackExternalScheduleDropViaTauri();
          }
          return;
        }

        if (options.directOpenInThisWindow) {
          handlersRef.current.beginOpenFromDroppedPath(resolution.path);
          return;
        }

        const snapshot = await windowSessionRef.current.readOpenWindowsSnapshotViaTauri();
        const selfLabel = getCurrentWindow().label;
        const route =
          readResult.kind === "workspace"
            ? routeExternalWorkspaceDrop(
                resolution.path,
                snapshot.windows,
                snapshot.focusOrder,
              )
            : routeExternalScheduleDrop(
                resolution.path,
                snapshot.windows,
                snapshot.focusOrder,
              );

        if (route.action === "focusExisting") {
          await windowSessionRef.current.focusScheduleWindowViaTauri(route.label);
          if (readResult.kind === "workspace") {
            await windowSessionRef.current.emitWorkspaceReloadViaTauri(
              route.label,
              resolution.path,
            );
          }
          if (options.shouldAck) {
            await windowSessionRef.current.ackExternalScheduleDropViaTauri();
          }
          return;
        }

        if (route.action === "openNewWindow") {
          await handlersRef.current.openDroppedScheduleInNewWindow(
            resolution.path,
            readResult.contents,
            readResult.kind,
          );
          if (options.shouldAck) {
            await windowSessionRef.current.ackExternalScheduleDropViaTauri();
          }
          return;
        }

        if (route.label === selfLabel) {
          handlersRef.current.beginOpenFromDroppedPath(resolution.path);
        } else {
          await windowSessionRef.current.forwardScheduleExternalDropViaTauri(
            route.label,
            paths,
          );
        }
        if (options.shouldAck) {
          await windowSessionRef.current.ackExternalScheduleDropViaTauri();
        }
      } finally {
        processingExternalRef.current = false;
      }
    },
    [],
  );

  const handleWindowDrop = useCallback(async (paths: string[]) => {
    const gate = effectiveDropGate(dropGateRef.current);
    if (!canAcceptScheduleDrop(gate)) {
      handlersRef.current.setDropErrorMessage(DROP_SCHEDULE_UI_BUSY);
      return;
    }
    const classification = classifyDroppedSchedulePaths(paths);
    if (classification.kind === "noFiles") {
      return;
    }
    if (classification.kind === "invalidSelection") {
      handlersRef.current.setDropErrorMessage(DROP_SCHEDULE_INVALID_SELECTION);
      return;
    }
    handlersRef.current.beginOpenFromDroppedPath(classification.path);
  }, []);

  const handleDomDragOver = useCallback((event: DragEvent) => {
    if (!shouldAttachDesktopFileBridge(isTauri())) return;
    event.preventDefault();
  }, []);

  const handleDomWindowDrop = useCallback((event: DragEvent) => {
    if (!shouldAttachDesktopFileBridge(isTauri())) return;
    const fileCount = event.dataTransfer?.files.length ?? 0;
    event.preventDefault();
    if (fileCount === 0) {
      return;
    }
  }, []);

  useEffect(() => {
    if (!shouldAttachDesktopFileBridge(isTauri())) return;
    window.addEventListener("dragover", handleDomDragOver);
    window.addEventListener("drop", handleDomWindowDrop);
    return () => {
      window.removeEventListener("dragover", handleDomDragOver);
      window.removeEventListener("drop", handleDomWindowDrop);
    };
  }, [handleDomDragOver, handleDomWindowDrop]);

  useEffect(() => {
    if (!shouldAttachDesktopFileBridge(isTauri())) return;
    let unlistenDrop: (() => void) | undefined;
    let unlistenExternal: (() => void) | undefined;
    let unlistenTarget: (() => void) | undefined;
    let cancelled = false;
    void getCurrentWindow()
      .onDragDropEvent((event) => {
        if (event.payload.type === "drop") {
          void handleWindowDrop(event.payload.paths);
        }
      })
      .then((fn) => {
        if (cancelled) fn();
        else unlistenDrop = fn;
      });
    void listenOnThisWindow<string[]>("schedule-external-drop", (event) => {
      void processExternalPaths(event.payload, {
        directOpenInThisWindow: false,
        shouldAck: true,
      });
    }).then((fn) => {
      if (cancelled) fn();
      else unlistenExternal = fn;
    });
    void listenOnThisWindow<string[]>("schedule-external-drop-target", (event) => {
      void processExternalPaths(event.payload, {
        directOpenInThisWindow: true,
        shouldAck: false,
      });
    }).then((fn) => {
      if (cancelled) fn();
      else unlistenTarget = fn;
    });
    return () => {
      cancelled = true;
      unlistenDrop?.();
      unlistenExternal?.();
      unlistenTarget?.();
    };
  }, [handleWindowDrop, processExternalPaths]);
}

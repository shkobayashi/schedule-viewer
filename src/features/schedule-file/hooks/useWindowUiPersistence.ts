// 責務: ウィンドウごとの表示状態を保存し、起動時に戻す。
import { useCallback, useEffect, useRef } from "react";
import { errorMessage } from "../../../shared/ui/errorMessage";
import type {
  WindowUiStateRead,
  WindowUiStateWrite,
} from "../../window/model/windowUiStateTypes";
import { isTauri } from "@tauri-apps/api/core";
import { RECOVERY_DEBOUNCE_MS } from "../model/constants";

type UseWindowUiPersistenceOptions = {
  filePath: string | null;
  startupSettled: boolean;
  getWindowUiSnapshot: () => WindowUiStateWrite;
  applyWindowUiState: (state: WindowUiStateRead) => void;
  setErrorMessageText: (message: string | null) => void;
  filePathRef: { current: string | null };
  windowUiState: {
    readWindowUiStateViaTauri: () => Promise<WindowUiStateRead>;
    writeWindowUiStateViaTauri: (state: WindowUiStateWrite) => Promise<void>;
  };
};

export function useWindowUiPersistence({
  filePath,
  startupSettled,
  getWindowUiSnapshot,
  applyWindowUiState,
  setErrorMessageText,
  filePathRef,
  windowUiState,
}: UseWindowUiPersistenceOptions) {
  const windowUiStateRef = useRef(windowUiState);
  windowUiStateRef.current = windowUiState;
  const queueRef = useRef(Promise.resolve());
  const epochRef = useRef(0);
  const snapshotRef = useRef("");

  const enqueue = useCallback((task: () => Promise<void>) => {
    const run = queueRef.current.then(task, task);
    queueRef.current = run.then(
      () => undefined,
      () => undefined,
    );
    return run;
  }, []);

  const writeWindowUiNow = useCallback(async () => {
    if (!isTauri() || !filePathRef.current) return;
    const epoch = epochRef.current;
    const snapshot = JSON.stringify(getWindowUiSnapshot());
    if (snapshot === snapshotRef.current) return;
    await enqueue(async () => {
      if (epochRef.current !== epoch || filePathRef.current == null) return;
      await windowUiStateRef.current.writeWindowUiStateViaTauri(
        getWindowUiSnapshot(),
      );
      snapshotRef.current = snapshot;
    });
  }, [enqueue, filePathRef, getWindowUiSnapshot]);

  const restoreWindowUiForOpen = useCallback(async () => {
    if (!isTauri() || !filePathRef.current) return;
    try {
      const state = await windowUiStateRef.current.readWindowUiStateViaTauri();
      applyWindowUiState(state);
      snapshotRef.current = JSON.stringify({
        pxPerDay: state.pxPerDay ?? 0,
        scrollX: state.scrollX ?? 0,
        scrollY: state.scrollY ?? 0,
        selectedTaskIds: state.selectedTaskIds,
        lineageTaskId: state.lineageTaskId,
      });
    } catch (error) {
      setErrorMessageText(
        errorMessage(error, "ウィンドウの表示状態を読み込めませんでした。"),
      );
    }
  }, [applyWindowUiState, filePathRef, setErrorMessageText]);

  const flushWindowUiOnClose = useCallback(async () => {
    if (!isTauri() || !filePathRef.current) return;
    epochRef.current += 1;
    const epoch = epochRef.current;
    const snapshot = getWindowUiSnapshot();
    await enqueue(async () => {
      if (epochRef.current !== epoch) return;
      await windowUiStateRef.current.writeWindowUiStateViaTauri(snapshot);
    });
  }, [enqueue, filePathRef, getWindowUiSnapshot]);

  useEffect(() => {
    if (!isTauri() || !startupSettled || !filePath) return;
    const timer = window.setTimeout(() => {
      void writeWindowUiNow();
    }, RECOVERY_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [filePath, getWindowUiSnapshot, startupSettled, writeWindowUiNow]);

  return {
    restoreWindowUiForOpen,
    flushWindowUiOnClose,
    writeWindowUiNow,
  };
}
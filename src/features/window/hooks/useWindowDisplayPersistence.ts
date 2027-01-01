// 責務: ウィンドウの表示状態を読み、変更を保存する。
import { useCallback, useEffect, useRef } from "react";
import { errorMessage } from "../../../shared/ui/errorMessage";
import { isTauri } from "@tauri-apps/api/core";
import { setDesktopWindowDisplayCache } from "../model/windowDisplayDesktopBridge";
import {
  DEFAULT_WINDOW_DISPLAY_STATE,
  type WindowDisplayState,
} from "../model/windowDisplayTypes";
import {
  migrateWindowDisplayViaTauri,
  readWindowDisplaySnapshotFromLocalStorage,
  readWindowDisplayStateViaTauri,
  writeWindowDisplayStateViaTauri,
} from "../io/windowDisplayIo";

const DISPLAY_DEBOUNCE_MS = 400;

type UseWindowDisplayPersistenceOptions = {
  getSnapshot: () => WindowDisplayState;
  applySnapshot: (state: WindowDisplayState) => void;
  setErrorMessageText: (message: string | null) => void;
  windowAliveRef: { current: boolean };
};

export function useWindowDisplayPersistence({
  getSnapshot,
  applySnapshot,
  setErrorMessageText,
  windowAliveRef,
}: UseWindowDisplayPersistenceOptions) {
  const queueRef = useRef(Promise.resolve());
  const epochRef = useRef(0);
  const hydratedRef = useRef(false);
  const lastWrittenRef = useRef("");

  const getSnapshotRef = useRef(getSnapshot);
  getSnapshotRef.current = getSnapshot;
  const applySnapshotRef = useRef(applySnapshot);
  applySnapshotRef.current = applySnapshot;
  const setErrorMessageTextRef = useRef(setErrorMessageText);
  setErrorMessageTextRef.current = setErrorMessageText;

  const enqueue = useCallback((task: () => Promise<void>) => {
    const run = queueRef.current.then(task, task);
    queueRef.current = run.then(
      () => undefined,
      () => undefined,
    );
    return run;
  }, []);

  const clearDebounceTimer = useCallback(() => {
    if (debounceTimerRef.current != null) {
      window.clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
  }, []);

  const debounceTimerRef = useRef<number | null>(null);

  const persistNow = useCallback(async () => {
    if (!isTauri() || !windowAliveRef.current || !hydratedRef.current) return;
    const epoch = epochRef.current;
    const snapshot = getSnapshotRef.current();
    const serialized = JSON.stringify(snapshot);
    if (serialized === lastWrittenRef.current) return;
    await enqueue(async () => {
      if (!windowAliveRef.current || epochRef.current !== epoch) return;
      await writeWindowDisplayStateViaTauri(snapshot);
      if (!windowAliveRef.current || epochRef.current !== epoch) return;
      setDesktopWindowDisplayCache(snapshot);
      lastWrittenRef.current = serialized;
    });
  }, [enqueue, windowAliveRef]);

  const schedulePersist = useCallback(() => {
    if (!isTauri() || !hydratedRef.current) return;
    clearDebounceTimer();
    debounceTimerRef.current = window.setTimeout(() => {
      debounceTimerRef.current = null;
      void persistNow();
    }, DISPLAY_DEBOUNCE_MS);
  }, [clearDebounceTimer, persistNow]);

  const flushOnQuit = useCallback(async () => {
    if (!isTauri() || !hydratedRef.current) return;
    clearDebounceTimer();
    epochRef.current += 1;
    const epoch = epochRef.current;
    const snapshot = getSnapshotRef.current();
    const serialized = JSON.stringify(snapshot);
    await enqueue(async () => {
      if (epochRef.current !== epoch) return;
      await writeWindowDisplayStateViaTauri(snapshot);
      if (epochRef.current !== epoch) return;
      setDesktopWindowDisplayCache(snapshot);
      lastWrittenRef.current = serialized;
    });
    await queueRef.current;
  }, [clearDebounceTimer, enqueue]);

  const invalidatePendingWrites = useCallback(async () => {
    epochRef.current += 1;
    clearDebounceTimer();
    await queueRef.current;
  }, [clearDebounceTimer]);

  const cancelPending = useCallback(async () => {
    await invalidatePendingWrites();
  }, [invalidatePendingWrites]);

  useEffect(() => {
    if (!isTauri()) return;
    let cancelled = false;
    void (async () => {
      try {
        const migrationSnapshot = readWindowDisplaySnapshotFromLocalStorage();
        await migrateWindowDisplayViaTauri(migrationSnapshot);
        if (cancelled) return;
        const state = await readWindowDisplayStateViaTauri();
        if (cancelled) return;
        setDesktopWindowDisplayCache(state);
        applySnapshotRef.current(state);
        hydratedRef.current = true;
        lastWrittenRef.current = JSON.stringify(state);
      } catch (error) {
        if (cancelled) return;
        setErrorMessageTextRef.current(
          errorMessage(error, "表示設定を読み込めませんでした。"),
        );
        const defaults = DEFAULT_WINDOW_DISPLAY_STATE;
        // Show defaults in the UI only. Do not set hydrated: a failed read must not
        // persist edits (they would overwrite a good on-disk entry). No automatic
        // retry — only a new mount (e.g. reopening the window) runs this effect again.
        setDesktopWindowDisplayCache(defaults);
        applySnapshotRef.current(defaults);
        hydratedRef.current = false;
        lastWrittenRef.current = "";
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return {
    schedulePersist,
    flushOnQuit,
    cancelPending,
    persistNow,
    invalidatePendingWrites,
  };
}
import { useCallback, useEffect, useRef } from "react";
import { errorMessage } from "../model/errors";
import { isTauri } from "../model/scheduleFile";
import {
  DEFAULT_WINDOW_DISPLAY_STATE,
  migrateWindowDisplayViaTauri,
  readWindowDisplaySnapshotFromLocalStorage,
  readWindowDisplayStateViaTauri,
  setDesktopWindowDisplayCache,
  writeWindowDisplayStateViaTauri,
  type WindowDisplayState,
} from "../model/windowDisplayState";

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

  const enqueue = useCallback((task: () => Promise<void>) => {
    const run = queueRef.current.then(task, task);
    queueRef.current = run.then(
      () => undefined,
      () => undefined,
    );
    return run;
  }, []);

  const persistNow = useCallback(async () => {
    if (!isTauri() || !windowAliveRef.current || !hydratedRef.current) return;
    const epoch = epochRef.current;
    const snapshot = getSnapshot();
    const serialized = JSON.stringify(snapshot);
    if (serialized === lastWrittenRef.current) return;
    await enqueue(async () => {
      if (!windowAliveRef.current || epochRef.current !== epoch) return;
      await writeWindowDisplayStateViaTauri(snapshot);
      setDesktopWindowDisplayCache(snapshot);
      lastWrittenRef.current = serialized;
    });
  }, [enqueue, getSnapshot, windowAliveRef]);

  const debounceTimerRef = useRef<number | null>(null);

  const schedulePersist = useCallback(() => {
    if (!isTauri() || !hydratedRef.current) return;
    if (debounceTimerRef.current != null) {
      window.clearTimeout(debounceTimerRef.current);
    }
    debounceTimerRef.current = window.setTimeout(() => {
      debounceTimerRef.current = null;
      void persistNow();
    }, DISPLAY_DEBOUNCE_MS);
  }, [persistNow]);

  const flushOnQuit = useCallback(async () => {
    if (!isTauri() || !hydratedRef.current) return;
    epochRef.current += 1;
    const snapshot = getSnapshot();
    await writeWindowDisplayStateViaTauri(snapshot);
    setDesktopWindowDisplayCache(snapshot);
    lastWrittenRef.current = JSON.stringify(snapshot);
  }, [getSnapshot]);

  const cancelPending = useCallback(() => {
    epochRef.current += 1;
    if (debounceTimerRef.current != null) {
      window.clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
  }, []);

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
        applySnapshot(state);
        hydratedRef.current = true;
        lastWrittenRef.current = JSON.stringify(state);
      } catch (error) {
        setErrorMessageText(
          errorMessage(error, "表示設定を読み込めませんでした。"),
        );
        setDesktopWindowDisplayCache(DEFAULT_WINDOW_DISPLAY_STATE);
        hydratedRef.current = true;
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [applySnapshot, setErrorMessageText]);

  return {
    schedulePersist,
    flushOnQuit,
    cancelPending,
    persistNow,
  };
}
import { useCallback, useEffect, useRef, useState } from "react";
import { RELOAD_NOTICE_MS } from "../features/schedule-file/model/constants";
import {
  currentWindowLabel,
  emitSchedulePeerNoticeViaTauri,
  focusScheduleWindowViaTauri,
  isTauriRuntime,
  listenCurrentWindowFocusChanged,
  listenTauriEvent,
  registerWindowFocusViaTauri,
} from "../features/window/io/windowSessionIo";
import type { SchedulePeerNotice } from "../features/window/model/windowSessionTypes";

declare global {
  interface Window {
    __manualScreenshotShowPeerNotice?: () => void;
    __manualScreenshotHidePeerNotice?: () => void;
    __manualScreenshotApplyOpen?: (pick: {
      path: string;
      contents: string;
    }) => Promise<void>;
    __manualScreenshotShowExplainOverlay?: () => void;
  }
}

export type ActivePeerNotice = {
  fileName: string;
  status: SchedulePeerNotice["status"];
  targetLabel: string;
};

type UseSchedulePeerNoticeOptions = {
  filePath: string | null;
  displayFileName: string;
  onWindowFocused?: () => void;
};

export function useSchedulePeerNotice({
  filePath,
  displayFileName,
  onWindowFocused,
}: UseSchedulePeerNoticeOptions) {
  const [peerNotice, setPeerNotice] = useState<ActivePeerNotice | null>(null);
  const selfLabelRef = useRef(isTauriRuntime() ? currentWindowLabel() : "main");
  const onWindowFocusedRef = useRef(onWindowFocused);
  onWindowFocusedRef.current = onWindowFocused;

  useEffect(() => {
    if (!isTauriRuntime()) return;
    let disposed = false;
    let unlisten: (() => void) | undefined;
    void listenCurrentWindowFocusChanged((focused) => {
        if (!focused) return;
        void registerWindowFocusViaTauri()
          .then(() => {
            onWindowFocusedRef.current?.();
          })
          .catch(() => undefined);
      })
      .then((fn) => {
        if (disposed) fn();
        else unlisten = fn;
      });
    return () => {
      disposed = true;
      unlisten?.();
    };
  }, []);

  useEffect(() => {
    if (!isTauriRuntime()) return;
    let disposed = false;
    let unlisten: (() => void) | undefined;
    void listenTauriEvent<SchedulePeerNotice>("schedule-peer-notice", (event) => {
      const payload = event.payload;
      if (payload.status === "cleared") {
        setPeerNotice((current) =>
          current?.targetLabel === payload.targetLabel ? null : current,
        );
        return;
      }
      if (payload.targetLabel === selfLabelRef.current) {
        return;
      }
      if (payload.status !== "applied" && payload.status !== "pending") {
        return;
      }
      setPeerNotice({
        fileName: payload.fileName,
        status: payload.status,
        targetLabel: payload.targetLabel,
      });
    }).then((fn) => {
      if (disposed) fn();
      else unlisten = fn;
    });
    return () => {
      disposed = true;
      unlisten?.();
    };
  }, []);

  const notifyPeers = useCallback(
    async (status: SchedulePeerNotice["status"]) => {
      if (!isTauriRuntime() || !filePath) return;
      const label = selfLabelRef.current;
      const fileName = displayFileName;
      await emitSchedulePeerNoticeViaTauri(label, fileName, status);
    },
    [displayFileName, filePath],
  );

  const dismissPeerNotice = useCallback(() => {
    setPeerNotice(null);
  }, []);

  useEffect(() => {
    if (peerNotice?.status !== "applied") return;
    const timer = window.setTimeout(() => {
      setPeerNotice(null);
    }, RELOAD_NOTICE_MS);
    return () => window.clearTimeout(timer);
  }, [peerNotice]);

  const focusPeerTarget = useCallback(async () => {
    if (!peerNotice) return;
    const status = peerNotice.status;
    await focusScheduleWindowViaTauri(peerNotice.targetLabel);
    if (status === "applied") setPeerNotice(null);
  }, [peerNotice]);

  useEffect(() => {
    if (import.meta.env.MODE !== "manual-screenshot") return;
    window.__manualScreenshotShowPeerNotice = () => {
      setPeerNotice({
        fileName: "AI活用PoC推進プロジェクト.json",
        status: "pending",
        targetLabel: "schedule-window-2",
      });
    };
    window.__manualScreenshotHidePeerNotice = () => {
      setPeerNotice(null);
    };
    return () => {
      delete window.__manualScreenshotShowPeerNotice;
      delete window.__manualScreenshotHidePeerNotice;
    };
  }, []);

  return {
    peerNotice,
    notifyPeers,
    dismissPeerNotice,
    focusPeerTarget,
  };
}

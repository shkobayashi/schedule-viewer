// 責務: macOS のアプリメニューを載せ、最新の実行先を渡す。

import { useEffect, useRef } from "react";
import type { RecentFilesStore } from "../../schedule-file/model/recentFiles";
import {
  installMacOSAppMenu,
  type MacOSAppMenuHandlers,
} from "../io/macOSAppMenuIo";

export function useMacOSAppMenu(
  handlers: MacOSAppMenuHandlers,
  recentFilesStore: RecentFilesStore,
  bubblesHidden = false,
): void {
  const handlersRef = useRef(handlers);
  handlersRef.current = handlers;
  const bubblesHiddenRef = useRef(bubblesHidden);
  bubblesHiddenRef.current = bubblesHidden;

  useEffect(() => {
    return installMacOSAppMenu(
      () => handlersRef.current,
      recentFilesStore,
      () => bubblesHiddenRef.current,
    );
  }, [recentFilesStore, bubblesHidden]);
}

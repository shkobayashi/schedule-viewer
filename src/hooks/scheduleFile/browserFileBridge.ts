import { traceMcpHarnessDiag } from "../../model/mcpHarnessDiag";

/** ブラウザではファイルの監視もドロップの購読も始めない。 */
export function shouldAttachDesktopFileBridge(tauri: boolean): boolean {
  return tauri;
}

export function scheduleFilePoll(
  tauri: boolean,
  filePath: string | null,
  tick: () => void,
  intervalMs: number,
): () => void {
  if (!shouldAttachDesktopFileBridge(tauri) || filePath == null) {
    return () => undefined;
  }
  traceMcpHarnessDiag(
    "timer",
    `phase=poll_start interval_ms=${intervalMs} path=${filePath}`,
  );
  const id = window.setInterval(tick, intervalMs);
  return () => {
    traceMcpHarnessDiag(
      "timer",
      `phase=poll_stop interval_ms=${intervalMs} path=${filePath}`,
    );
    window.clearInterval(id);
  };
}

export function scheduleFilterWrite(
  tauri: boolean,
  filePath: string | null,
  write: () => void,
  delayMs: number,
): () => void {
  if (!shouldAttachDesktopFileBridge(tauri) || filePath == null) {
    return () => undefined;
  }
  traceMcpHarnessDiag(
    "timer",
    `phase=filter_debounce_start delay_ms=${delayMs} path=${filePath}`,
  );
  const id = window.setTimeout(() => {
    traceMcpHarnessDiag(
      "timer",
      `phase=filter_debounce_fire delay_ms=${delayMs} path=${filePath}`,
    );
    write();
  }, delayMs);
  return () => {
    traceMcpHarnessDiag(
      "timer",
      `phase=filter_debounce_cancel delay_ms=${delayMs} path=${filePath}`,
    );
    window.clearTimeout(id);
  };
}

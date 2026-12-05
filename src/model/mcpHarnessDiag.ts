import { invoke } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { isTauri } from "./scheduleFile";

/** Issue #672 diag branch: stderr `[mcp-harness]` via `mcp_harness_gui_trace` (h605_gui_*). */
export function traceMcpHarnessDiag(phase: string, detail: string): void {
  if (!isTauri()) return;
  const label = getCurrentWindow().label;
  void invoke("mcp_harness_gui_trace", { label, phase, detail }).catch(() => {});
}
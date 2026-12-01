import { invoke, isTauri } from "@tauri-apps/api/core";

/** stderr と app-data の close-trace.jsonl に同じ行を書く（1 行は `[mcp-harness]` で始める）。 */
export function traceCloseHarness(line: string): void {
  if (!isTauri()) return;
  void invoke("mcp_harness_close_trace", { line }).catch(() => {});
}
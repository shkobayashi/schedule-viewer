import { invoke as tauriInvoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { getCurrentWindow } from "@tauri-apps/api/window";
import type { UnlistenFn } from "@tauri-apps/api/event";
import { isTauri } from "./scheduleFile";

const MAX_DETAIL_CHARS = 1200;
const LARGE_FIELD_KEYS = new Set([
  "contents",
  "documentJson",
  "baselineJson",
  "body",
  "json",
  "text",
  "scheduleContents",
  "workspaceText",
]);

function truncate(text: string, max = MAX_DETAIL_CHARS): string {
  if (text.length <= max) return text;
  return `${text.slice(0, max)}…(+${text.length - max})`;
}

function summarizeScalar(value: unknown): string {
  if (value === null) return "null";
  if (value === undefined) return "undefined";
  if (typeof value === "string") {
    return `str(len=${value.length})`;
  }
  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
  if (Array.isArray(value)) {
    return `arr(len=${value.length})`;
  }
  if (typeof value === "object") {
    const keys = Object.keys(value as object);
    return `obj(keys=${keys.slice(0, 12).join(",")}${keys.length > 12 ? ",…" : ""})`;
  }
  return typeof value;
}

export function summarizeForHarnessDiag(value: unknown): string {
  if (value === null || value === undefined) {
    return summarizeScalar(value);
  }
  if (typeof value === "string") {
    return `str(len=${value.length})`;
  }
  if (typeof value !== "object") {
    return summarizeScalar(value);
  }
  if (Array.isArray(value)) {
    return `arr(len=${value.length})`;
  }
  const record = value as Record<string, unknown>;
  const parts: string[] = [];
  for (const [key, val] of Object.entries(record)) {
    if (LARGE_FIELD_KEYS.has(key) && typeof val === "string") {
      parts.push(`${key}=str(len=${val.length})`);
    } else if (key === "path" || key === "workspacePath" || key === "targetLabel") {
      parts.push(`${key}=${String(val)}`);
    } else {
      parts.push(`${key}=${summarizeScalar(val)}`);
    }
  }
  return truncate(`{${parts.join(" ")}}`);
}

/** Issue #672 diag branch: stderr `[mcp-harness]` via `mcp_harness_gui_trace` (h605_gui_*). */
export function traceMcpHarnessDiag(phase: string, detail: string): void {
  if (!isTauri()) return;
  const label = getCurrentWindow().label;
  void tauriInvoke("mcp_harness_gui_trace", {
    label,
    phase,
    detail: truncate(detail),
  }).catch((error) => {
    console.error("[mcp-harness] trace failed", phase, error);
  });
}

export function traceMcpHarnessSwallowed(
  phase: string,
  detail: string,
  error: unknown,
): void {
  const message =
    error instanceof Error ? error.message : String(error ?? "unknown");
  traceMcpHarnessDiag(phase, `${detail} swallowed_err=${truncate(message, 400)}`);
}

export async function invokeHarnessDiag<T>(
  cmd: string,
  args?: Record<string, unknown>,
): Promise<T> {
  const argsSummary =
    args == null ? "(none)" : summarizeForHarnessDiag(args);
  traceMcpHarnessDiag("invoke", `cmd=${cmd} phase=begin args=${argsSummary}`);
  try {
    const result = await tauriInvoke<T>(cmd, args);
    traceMcpHarnessDiag(
      "invoke",
      `cmd=${cmd} phase=ok result=${summarizeForHarnessDiag(result)}`,
    );
    return result;
  } catch (error) {
    traceMcpHarnessSwallowed("invoke", `cmd=${cmd} phase=err`, error);
    throw error;
  }
}

export async function listenHarnessDiag<T>(
  event: string,
  handler: (event: { payload: T }) => void,
  options?: Parameters<typeof listen<T>>[2],
): Promise<UnlistenFn> {
  traceMcpHarnessDiag("event", `phase=listen_register name=${event}`);
  return listen<T>(event, (ev) => {
    traceMcpHarnessDiag(
      "event",
      `phase=recv name=${event} payload=${summarizeForHarnessDiag(ev.payload)}`,
    );
    handler(ev);
  }, options);
}
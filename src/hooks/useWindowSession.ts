import { isTauri } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";

type McpCloseUnregisterWait = {
  resolve: () => void;
  reject: (error: Error) => void;
};

let mcpCloseUnregisterWait: McpCloseUnregisterWait | null = null;
let mcpFinishDestroy: (() => Promise<void>) | null = null;
let unregisterWindowSession: (() => Promise<void>) | null = null;

export function setUnregisterWindowSessionForClose(
  fn: (() => Promise<void>) | null,
): void {
  unregisterWindowSession = fn;
}

export function setMcpWindowCloseFinishDestroy(
  fn: (() => Promise<void>) | null,
): void {
  mcpFinishDestroy = fn;
}

/** Begins waiting for `onCloseRequested` to finish unregister after an MCP `close_window`. */
export function beginMcpWindowCloseUnregisterWait(): Promise<void> {
  if (mcpCloseUnregisterWait) {
    return Promise.reject(
      new Error("MCP window close unregister wait already active."),
    );
  }
  return new Promise<void>((resolve, reject) => {
    mcpCloseUnregisterWait = { resolve, reject };
  });
}

export function isMcpWindowCloseUnregisterWaitActive(): boolean {
  return mcpCloseUnregisterWait !== null;
}

export function resolveMcpWindowCloseUnregisterWait(): void {
  mcpCloseUnregisterWait?.resolve();
  mcpCloseUnregisterWait = null;
}

export function rejectMcpWindowCloseUnregisterWait(error: Error): void {
  mcpCloseUnregisterWait?.reject(error);
  mcpCloseUnregisterWait = null;
}

export const MCP_CLOSE_ABORTED_BEFORE_UNREGISTER =
  "ウィンドウを閉じる処理が登録解除に進む前に中断されました。";

/** Settles an MCP `close_window` wait when `onCloseRequested` returns before unregister. */
export function rejectActiveMcpWindowCloseUnregisterWait(
  message: string = MCP_CLOSE_ABORTED_BEFORE_UNREGISTER,
): void {
  if (!isMcpWindowCloseUnregisterWaitActive()) return;
  rejectMcpWindowCloseUnregisterWait(new Error(message));
}

/** Test-only reset so MCP close coordination does not leak across cases. */
export function resetMcpWindowCloseCoordinationForTest(): void {
  mcpCloseUnregisterWait = null;
  mcpFinishDestroy = null;
}

export async function finishWindowDestroyAfterMcpReply(): Promise<void> {
  if (!mcpFinishDestroy) return;
  await mcpFinishDestroy();
}

export async function unregisterWindowSessionForClose(): Promise<void> {
  if (!isTauri()) return;
  if (!unregisterWindowSession) {
    throw new Error("ウィンドウの登録解除が組み立てから渡されていません。");
  }
  await unregisterWindowSession();
}

export async function destroyWindowAfterUnregister(): Promise<void> {
  if (!isTauri()) return;
  await getCurrentWindow().close();
}

export async function finalizeWindowClose(): Promise<void> {
  await unregisterWindowSessionForClose();
  await destroyWindowAfterUnregister();
}
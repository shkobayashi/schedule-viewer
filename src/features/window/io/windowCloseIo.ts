// 責務: 閉じるときの登録解除と、登録解除後のウィンドウ破棄を行う。
import { isTauri } from "@tauri-apps/api/core";
import {
  getCurrentWindow,
  type CloseRequestedEvent,
} from "@tauri-apps/api/window";
import { getUnregisterWindowSessionForClose } from "../model/windowCloseCoordination";

export function listenCurrentWindowCloseRequested(
  handler: (event: CloseRequestedEvent) => void | Promise<void>,
): Promise<() => void> {
  return getCurrentWindow().onCloseRequested(handler);
}

export async function destroyCurrentWindow(): Promise<void> {
  await getCurrentWindow().destroy();
}

export async function unregisterWindowSessionForClose(): Promise<void> {
  if (!isTauri()) return;
  const unregisterWindowSession = getUnregisterWindowSessionForClose();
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

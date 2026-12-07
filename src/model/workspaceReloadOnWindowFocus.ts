/** ウィンドウのフォーカス時に workspace バインディングを読み直すか。起動復旧前は読み直さない。 */
export function shouldReloadWorkspaceBindingOnWindowFocus(
  startupSettled: boolean,
  workspacePath: string | null,
): workspacePath is string {
  return startupSettled && workspacePath != null;
}

export type WorkspaceFocusReloadOnFocus = {
  pendingDeferred: boolean;
  reloadNow: boolean;
};

/** フォーカス時の workspace 再読込: 即時、起動後に繰り越し、または何もしない。 */
export function workspaceFocusReloadOnFocus(input: {
  startupSettled: boolean;
  workspacePath: string | null;
}): WorkspaceFocusReloadOnFocus {
  if (input.workspacePath == null) {
    return { pendingDeferred: false, reloadNow: false };
  }
  if (input.startupSettled) {
    return { pendingDeferred: false, reloadNow: true };
  }
  return { pendingDeferred: true, reloadNow: false };
}

/** 起動復旧が終わったとき、繰り越したフォーカスに対して一度だけ読み直す。 */
export function shouldFlushDeferredWorkspaceFocusReload(
  pendingDeferred: boolean,
  workspacePath: string | null,
): workspacePath is string {
  return pendingDeferred && workspacePath != null;
}
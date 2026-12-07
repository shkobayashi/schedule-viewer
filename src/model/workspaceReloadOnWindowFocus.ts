/** ウィンドウのフォーカス時に workspace バインディングを読み直すか。起動復旧前は読み直さない。 */
export function shouldReloadWorkspaceBindingOnWindowFocus(
  startupSettled: boolean,
  workspacePath: string | null,
): workspacePath is string {
  return startupSettled && workspacePath != null;
}
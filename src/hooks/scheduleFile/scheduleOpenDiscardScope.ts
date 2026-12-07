/** FILE-01 / FILE-05: discard prompts are tied to schedule diff only (not window-level view). */
export function shouldPromptDiscardBeforeOpen(isScheduleDirty: boolean): boolean {
  return isScheduleDirty;
}

export function shouldPromptDiscardBeforeCloseSample(
  isScheduleDirty: boolean,
): boolean {
  return isScheduleDirty;
}
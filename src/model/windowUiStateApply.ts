/** Path context when applying persisted scroll / selection / lineage (Issue #634). */

export type WindowUiPathContext = {
  previousPath: string | null;
  nextPath: string | null;
};

/** True when file-bound UI from storage should apply (same path or first paint with null previous). */
export function fileBoundWindowUiRestores(ctx: WindowUiPathContext): boolean {
  const pathChanged =
    ctx.previousPath !== null &&
    ctx.nextPath !== null &&
    ctx.previousPath !== ctx.nextPath;
  return !pathChanged;
}

export function scrollAfterWindowUiRestore(
  stored: { scrollX: number; scrollY: number },
  ctx: WindowUiPathContext,
): { scrollX: number; scrollY: number } {
  if (fileBoundWindowUiRestores(ctx)) {
    return { scrollX: stored.scrollX, scrollY: stored.scrollY };
  }
  return { scrollX: 0, scrollY: 0 };
}
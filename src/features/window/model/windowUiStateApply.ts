// 責務: ファイルを開いたときのスクロールと選択の戻し方を決める。
/** Path context when applying persisted scroll / selection / lineage (Issue #634). */

export type WindowUiPathContext = {
  previousPath: string | null;
  nextPath: string | null;
};

export type SchedulePathOpenContext = WindowUiPathContext & {
  /** ブラウザで path が null のときの表示名（開く前） */
  previousBrowserLabel?: string | null;
  /** ブラウザで path が null のときの表示名（開いたあと） */
  nextBrowserLabel?: string | null;
};

/** 別ファイルを開いたときだけタイムラインの open epoch を進める（FILE-01）。 */
export function shouldBumpTimelinePathEpochOnOpen(
  ctx: SchedulePathOpenContext,
): boolean {
  if (ctx.previousPath !== ctx.nextPath) return true;
  if (ctx.nextPath != null) return false;
  return (ctx.previousBrowserLabel ?? null) !== (ctx.nextBrowserLabel ?? null);
}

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
// 責務: ファイルに結びつく見方を、同じパスのときだけ引き継ぐ計画を返す。
/** ファイルに結びつく見方を、同じパスのときだけ引き継ぐ（Issue #634 まとめ）。 */

export type FileBoundViewOpenOptions = {
  /** 起動復旧・新しいウィンドウなど、エントリから見方を戻す */
  restoreFilters?: boolean;
  /** {@link restoreFilters} と同じ意味の明示名 */
  restoreFileBoundView?: boolean;
  /** 強制して見方を初期化（通常はパスが変わったときだけ） */
  resetFileBoundView?: boolean;
};

export type FileBoundViewOpenPlan = {
  resetFileBoundView: boolean;
  restoreFileBoundView: boolean;
};

export function planFileBoundViewOnOpen(
  previousPath: string | null,
  nextPath: string | null,
  options?: FileBoundViewOpenOptions,
): FileBoundViewOpenPlan {
  if (options?.resetFileBoundView === true) {
    return {
      resetFileBoundView: true,
      restoreFileBoundView: false,
    };
  }
  const restoreRequested =
    options?.restoreFilters === true || options?.restoreFileBoundView === true;
  if (restoreRequested) {
    return { resetFileBoundView: false, restoreFileBoundView: true };
  }
  if (options?.resetFileBoundView === false) {
    return { resetFileBoundView: false, restoreFileBoundView: Boolean(nextPath) };
  }
  const pathChanged =
    previousPath !== null &&
    nextPath !== null &&
    previousPath !== nextPath;
  if (pathChanged) {
    return { resetFileBoundView: true, restoreFileBoundView: false };
  }
  if (previousPath === null && nextPath !== null) {
    return { resetFileBoundView: true, restoreFileBoundView: false };
  }
  if (previousPath !== null && nextPath !== null && previousPath === nextPath) {
    return { resetFileBoundView: false, restoreFileBoundView: true };
  }
  return { resetFileBoundView: true, restoreFileBoundView: false };
}

export function shouldResetFileBoundViewOnSavePathChange(
  previousPath: string | null,
  newPath: string | null,
): boolean {
  return (
    previousPath !== null &&
    newPath !== null &&
    previousPath !== newPath
  );
}
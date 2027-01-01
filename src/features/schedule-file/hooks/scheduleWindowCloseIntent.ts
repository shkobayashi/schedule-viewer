// 責務: ウィンドウを閉じるとき、終了相当かと破棄確認が要るかを判定する。
/**
 * FILE-05（2026-12-07 方針 B）: 意図的な1枚閉じで未保存なら破棄確認を出す。
 * 終了相当（確認なし・控えを書く・行を残す）かどうかの正本は Rust の
 * `window_close_quit_equivalent`（`quit_active` / `quitting` / `update_active` / `updating`）。
 * このモジュールは同じ式の単体テスト用。
 */

export type WindowCloseIntentInput = {
  applicationQuitting: boolean;
  applicationUpdating: boolean;
  quitActive: boolean;
  updateActive: boolean;
};

/** Rust `session_quit_equivalent_close` と同じ論理。 */
export function isQuitEquivalentWindowClose(
  input: WindowCloseIntentInput,
): boolean {
  return (
    input.applicationQuitting ||
    input.applicationUpdating ||
    input.quitActive ||
    input.updateActive
  );
}

export function shouldPromptDiscardBeforeWindowClose(
  isScheduleDirty: boolean,
  quitEquivalent: boolean,
): boolean {
  if (!isScheduleDirty) return false;
  return !quitEquivalent;
}

export const CLOSE_PROBE_ATTEMPTS = 3;
export const CLOSE_PROBE_ATTEMPT_MS = 400;
export const CLOSE_CHAIN_BUDGET_MS = 1000;

export function withTimeout<T>(
  work: Promise<T> | (() => Promise<T>),
  ms: number,
): Promise<T> {
  const promise = typeof work === "function" ? work() : work;
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error("timeout"));
    }, ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error: unknown) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

export async function readQuitEquivalentWithRetry(
  read: () => Promise<boolean>,
): Promise<boolean> {
  for (let attempt = 0; attempt < CLOSE_PROBE_ATTEMPTS; attempt++) {
    try {
      return await withTimeout(read(), CLOSE_PROBE_ATTEMPT_MS);
    } catch {
      // next attempt immediately
    }
  }
  throw new Error("window_close_quit_equivalent failed");
}

export async function runWithinBudget(
  steps: ReadonlyArray<() => Promise<void>>,
  budgetMs: number,
): Promise<boolean> {
  const deadline = Date.now() + budgetMs;
  for (const step of steps) {
    const remaining = deadline - Date.now();
    if (remaining <= 0) {
      return false;
    }
    try {
      await withTimeout(step(), remaining);
    } catch {
      return false;
    }
  }
  return true;
}
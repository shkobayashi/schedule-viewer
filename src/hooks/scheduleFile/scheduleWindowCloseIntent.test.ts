import { afterEach, describe, expect, it, vi } from "vitest";
import {
  CLOSE_PROBE_ATTEMPT_MS,
  isQuitEquivalentWindowClose,
  readQuitEquivalentWithRetry,
  shouldPromptDiscardBeforeWindowClose,
  withTimeout,
  type WindowCloseIntentInput,
} from "./scheduleWindowCloseIntent";

const deliberate: WindowCloseIntentInput = {
  applicationQuitting: false,
  applicationUpdating: false,
  quitActive: false,
  updateActive: false,
};

describe("isQuitEquivalentWindowClose", () => {
  // feature: FILE-05
  it("is true when quitting or updating has finished on the session", () => {
    expect(
      isQuitEquivalentWindowClose({ ...deliberate, applicationQuitting: true }),
    ).toBe(true);
    expect(
      isQuitEquivalentWindowClose({ ...deliberate, applicationUpdating: true }),
    ).toBe(true);
  });

  // feature: FILE-05
  it("is true while quit or update is pending before Rust sets quitting or updating", () => {
    expect(isQuitEquivalentWindowClose({ ...deliberate, quitActive: true })).toBe(
      true,
    );
    expect(
      isQuitEquivalentWindowClose({ ...deliberate, updateActive: true }),
    ).toBe(true);
  });

  // feature: FILE-05
  it("is false for a deliberate single close", () => {
    expect(isQuitEquivalentWindowClose(deliberate)).toBe(false);
  });
});

describe("shouldPromptDiscardBeforeWindowClose", () => {
  // feature: FILE-05
  it("prompts on a deliberate dirty close", () => {
    expect(shouldPromptDiscardBeforeWindowClose(true, false)).toBe(true);
  });

  // feature: FILE-05
  it("does not prompt when clean", () => {
    expect(shouldPromptDiscardBeforeWindowClose(false, false)).toBe(false);
  });

  // feature: FILE-05
  it("does not prompt when quit-equivalent", () => {
    expect(shouldPromptDiscardBeforeWindowClose(true, true)).toBe(false);
  });
});

describe("window close probe helpers", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("readQuitEquivalentWithRetry succeeds after one rejection", async () => {
    let calls = 0;
    const result = await readQuitEquivalentWithRetry(async () => {
      calls += 1;
      if (calls === 1) throw new Error("fail");
      return false;
    });
    expect(result).toBe(false);
    expect(calls).toBe(2);
  });

  it("readQuitEquivalentWithRetry throws after three fast rejections", async () => {
    let calls = 0;
    await expect(
      readQuitEquivalentWithRetry(async () => {
        calls += 1;
        throw new Error("fail");
      }),
    ).rejects.toThrow();
    expect(calls).toBe(3);
  });

  it("withTimeout rejects a hang at CLOSE_PROBE_ATTEMPT_MS", async () => {
    vi.useFakeTimers();
    const work = new Promise<boolean>(() => {});
    const rejection = expect(
      withTimeout(work, CLOSE_PROBE_ATTEMPT_MS),
    ).rejects.toThrow();
    await vi.advanceTimersByTimeAsync(CLOSE_PROBE_ATTEMPT_MS);
    await rejection;
  });
});
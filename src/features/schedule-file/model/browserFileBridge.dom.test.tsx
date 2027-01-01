import { afterEach, describe, expect, it, vi } from "vitest";
import {
  scheduleFilePoll,
  scheduleFilterWrite,
  shouldAttachDesktopFileBridge,
} from "./browserFileBridge";

describe("browserFileBridge", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  // feature: FILE-08
  it("does not attach the desktop bridge in the browser", () => {
    expect(shouldAttachDesktopFileBridge(false)).toBe(false);
    expect(shouldAttachDesktopFileBridge(true)).toBe(true);
  });

  // feature: SYNC-01
  it("starts poll and filter write only on desktop with a path", () => {
    vi.useFakeTimers();
    const tick = vi.fn();
    const write = vi.fn();
    const stopIdlePoll = scheduleFilePoll(false, "/tmp/plan.json", tick, 1500);
    const stopIdleWrite = scheduleFilterWrite(false, "/tmp/plan.json", write, 1000);
    vi.advanceTimersByTime(2000);
    expect(tick).not.toHaveBeenCalled();
    expect(write).not.toHaveBeenCalled();
    stopIdlePoll();
    stopIdleWrite();

    const stopPoll = scheduleFilePoll(true, "/tmp/plan.json", tick, 1500);
    const stopWrite = scheduleFilterWrite(true, "/tmp/plan.json", write, 1000);
    vi.advanceTimersByTime(1500);
    expect(tick).toHaveBeenCalledTimes(1);
    expect(write).toHaveBeenCalledTimes(1);
    stopPoll();
    stopWrite();
  });
});

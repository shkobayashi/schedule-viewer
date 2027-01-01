import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  canCompareScheduleDiffOnDisk,
  readOpenScheduleFileForDiff,
} from "./scheduleDiffFileRead";

const tauri = vi.hoisted(() => ({
  isTauri: true,
}));

vi.mock("@tauri-apps/api/core", () => ({
  isTauri: () => tauri.isTauri,
}));

describe("scheduleDiffFileRead", () => {
  beforeEach(() => {
    tauri.isTauri = true;
  });

  // feature: FILE-07
  it("allows disk compare only on Tauri or manual-screenshot", () => {
    tauri.isTauri = false;
    expect(canCompareScheduleDiffOnDisk()).toBe(false);
    tauri.isTauri = true;
    expect(canCompareScheduleDiffOnDisk()).toBe(true);
  });

  // feature: FILE-07
  it("reads the open file through the passed function", async () => {
    const readOpenFile = vi.fn(async () => "{\"title\":\"計画\"}");
    await expect(readOpenScheduleFileForDiff(readOpenFile)).resolves.toBe(
      "{\"title\":\"計画\"}",
    );
    expect(readOpenFile).toHaveBeenCalledTimes(1);
  });
});

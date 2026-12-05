import { describe, expect, it } from "vitest";
import {
  fileBoundWindowUiRestores,
  scrollAfterWindowUiRestore,
} from "./windowUiStateApply";

describe("windowUiStateApply", () => {
  it("restores scroll and selection when previousPath is null (new window first paint)", () => {
    expect(
      fileBoundWindowUiRestores({ previousPath: null, nextPath: "/tmp/a.json" }),
    ).toBe(true);
    expect(
      scrollAfterWindowUiRestore(
        { scrollX: 44, scrollY: 12 },
        { previousPath: null, nextPath: "/tmp/a.json" },
      ),
    ).toEqual({ scrollX: 44, scrollY: 12 });
  });

  it("zeros scroll when both paths are set and differ", () => {
    expect(
      fileBoundWindowUiRestores({
        previousPath: "/tmp/a.json",
        nextPath: "/tmp/b.json",
      }),
    ).toBe(false);
    expect(
      scrollAfterWindowUiRestore(
        { scrollX: 44, scrollY: 12 },
        { previousPath: "/tmp/a.json", nextPath: "/tmp/b.json" },
      ),
    ).toEqual({ scrollX: 0, scrollY: 0 });
  });

  it("keeps scroll on same-path reopen", () => {
    expect(
      scrollAfterWindowUiRestore(
        { scrollX: 30, scrollY: 5 },
        { previousPath: "/tmp/a.json", nextPath: "/tmp/a.json" },
      ),
    ).toEqual({ scrollX: 30, scrollY: 5 });
  });
});
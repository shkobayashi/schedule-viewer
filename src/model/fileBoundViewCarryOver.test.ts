import { describe, expect, it } from "vitest";
import {
  planFileBoundViewOnOpen,
  shouldResetFileBoundViewOnSavePathChange,
} from "./fileBoundViewCarryOver";

const A = "/proj/a.json";
const B = "/proj/b.json";

describe("planFileBoundViewOnOpen — open another file in the same window", () => {
  it("resets file-bound view when the path changes", () => {
    expect(planFileBoundViewOnOpen(A, B)).toEqual({
      resetFileBoundView: true,
      restoreFileBoundView: false,
    });
  });
});

describe("planFileBoundViewOnOpen — reopen the same file", () => {
  it("restores file-bound view from the window entry", () => {
    expect(planFileBoundViewOnOpen(A, A)).toEqual({
      resetFileBoundView: false,
      restoreFileBoundView: true,
    });
  });
});

describe("planFileBoundViewOnOpen — Save As (path change after save)", () => {
  it("uses the same rule as opening another file", () => {
    expect(shouldResetFileBoundViewOnSavePathChange(A, B)).toBe(true);
    expect(planFileBoundViewOnOpen(A, B)).toMatchObject({
      resetFileBoundView: true,
    });
  });
});

describe("planFileBoundViewOnOpen — external reflect / same path", () => {
  it("does not plan a reset when paths stay equal", () => {
    expect(planFileBoundViewOnOpen(A, A).resetFileBoundView).toBe(false);
  });
});

describe("planFileBoundViewOnOpen — new window (front copy)", () => {
  it("restores when restoreFilters is set (pending / copied entry)", () => {
    expect(
      planFileBoundViewOnOpen(null, A, { restoreFilters: true }),
    ).toEqual({
      resetFileBoundView: false,
      restoreFileBoundView: true,
    });
  });

  it("restores same-file new window when opening an already-tracked path", () => {
    expect(planFileBoundViewOnOpen(A, A, { restoreFilters: true })).toEqual({
      resetFileBoundView: false,
      restoreFileBoundView: true,
    });
  });
});
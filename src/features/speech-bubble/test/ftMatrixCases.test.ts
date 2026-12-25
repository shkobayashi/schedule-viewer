import { describe, expect, it } from "vitest";

import { ftMatrixCases, SPEECH_BUBBLE_PLACES } from "./ftMatrixCases";

const FULL_FT_MATRIX_KEY = "FULL_FT_MATRIX";

function saveFullFtMatrixEnv(): string | undefined {
  return process.env[FULL_FT_MATRIX_KEY];
}

function restoreFullFtMatrixEnv(previous: string | undefined): void {
  if (previous === undefined) {
    delete process.env[FULL_FT_MATRIX_KEY];
  } else {
    process.env[FULL_FT_MATRIX_KEY] = previous;
  }
}

describe("ftMatrixCases", () => {
  // feature: EDIT-24
  it("ftMatrixCases_defaultKeepsSidebarAndBarOnly", () => {
    const previous = saveFullFtMatrixEnv();
    delete process.env[FULL_FT_MATRIX_KEY];
    try {
      const cases = SPEECH_BUBBLE_PLACES.map((place) => ({
        name: `case-${place}`,
        place,
      }));
      const result = ftMatrixCases(cases);
      expect(result.map((r) => r.name)).toEqual([
        "case-sidebar",
        "case-bar",
      ]);
      expect(result.map((r) => r.place)).toEqual(["sidebar", "bar"]);
    } finally {
      restoreFullFtMatrixEnv(previous);
    }
  });

  // feature: EDIT-24
  it("ftMatrixCases_fullEnvReturnsAllFivePlaces", () => {
    const previous = saveFullFtMatrixEnv();
    process.env[FULL_FT_MATRIX_KEY] = "1";
    try {
      const cases = SPEECH_BUBBLE_PLACES.map((place) => [
        `tuple-${place}`,
        place,
      ] as const);
      const result = ftMatrixCases(cases);
      expect(result.map((r) => r[0])).toEqual([
        "tuple-sidebar",
        "tuple-bar",
        "tuple-milestone",
        "tuple-predecessor",
        "tuple-connection",
      ]);
      expect(result.map((r) => r[1])).toEqual([...SPEECH_BUBBLE_PLACES]);
    } finally {
      restoreFullFtMatrixEnv(previous);
    }
  });

  // feature: EDIT-24
  it("ftMatrixCases_compoundTableKeepsAllNonPlaceAxesOnSidebarAndBar", () => {
    const previous = saveFullFtMatrixEnv();
    delete process.env[FULL_FT_MATRIX_KEY];
    try {
      const edge = ["left", "right", "top"] as const;
      const cases = SPEECH_BUBBLE_PLACES.flatMap((place) =>
        edge.map((e) => ({
          title: `${place}-${e}`,
          place,
          edge: e,
        })),
      );
      const result = ftMatrixCases(cases);
      expect(result.map((r) => r.title)).toEqual([
        "sidebar-left",
        "sidebar-right",
        "sidebar-top",
        "bar-left",
        "bar-right",
        "bar-top",
      ]);
      expect(result.map((r) => r.place)).toEqual([
        "sidebar",
        "sidebar",
        "sidebar",
        "bar",
        "bar",
        "bar",
      ]);
      expect(result.map((r) => r.edge)).toEqual([
        "left",
        "right",
        "top",
        "left",
        "right",
        "top",
      ]);
    } finally {
      restoreFullFtMatrixEnv(previous);
    }
  });

  // feature: EDIT-24
  it("ftMatrixCases_tableWithoutPlacesReturnsAllRows", () => {
    const previous = saveFullFtMatrixEnv();
    delete process.env[FULL_FT_MATRIX_KEY];
    try {
      const cases = [
        { name: "defaults-a", kind: "task" },
        { name: "defaults-b", kind: "group" },
        { name: "defaults-c", kind: "milestone" },
      ] as const;
      const result = ftMatrixCases(cases);
      expect(result.map((r) => r.name)).toEqual([
        "defaults-a",
        "defaults-b",
        "defaults-c",
      ]);
    } finally {
      restoreFullFtMatrixEnv(previous);
    }
  });

  // feature: EDIT-24
  it("ftMatrixCases_objectRowsUsePlaceField", () => {
    const previous = saveFullFtMatrixEnv();
    delete process.env[FULL_FT_MATRIX_KEY];
    try {
      const cases = [
        { label: "obj-sidebar", place: "sidebar" as const },
        { label: "obj-bar", place: "bar" as const },
        { label: "obj-milestone", place: "milestone" as const },
        { label: "obj-no-place", kind: "chart" },
      ];
      const result = ftMatrixCases(cases);
      expect(result.map((r) => r.label)).toEqual([
        "obj-sidebar",
        "obj-bar",
        "obj-no-place",
      ]);
      expect(
        result.map((r) => ("place" in r ? r.place : undefined)),
      ).toEqual(["sidebar", "bar", undefined]);
    } finally {
      restoreFullFtMatrixEnv(previous);
    }
  });
});
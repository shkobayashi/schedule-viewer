import { describe, expect, it } from "vitest";
import { classifyDroppedSchedulePaths } from "./droppedSchedulePaths";

describe("classifyDroppedSchedulePaths", () => {
  // feature: FILE-08, WIN-04
  it("accepts a single json path", () => {
    expect(classifyDroppedSchedulePaths(["/tmp/a.json"])).toEqual({
      kind: "singleJson",
      path: "/tmp/a.json",
    });
  });

  // feature: FILE-08, WIN-04
  it("accepts json extension case-insensitively", () => {
    expect(classifyDroppedSchedulePaths(["C:\\data\\A.JSON"])).toEqual({
      kind: "singleJson",
      path: "C:\\data\\A.JSON",
    });
  });

  // feature: FILE-08, WIN-04
  it("rejects two json files", () => {
    expect(classifyDroppedSchedulePaths(["/a.json", "/b.json"]).kind).toBe(
      "invalidSelection",
    );
  });

  // feature: FILE-08, WIN-04
  it("rejects a non-json file", () => {
    expect(classifyDroppedSchedulePaths(["/a.txt"]).kind).toBe(
      "invalidSelection",
    );
  });

  // feature: FILE-08, WIN-04
  it("rejects json with an extra path", () => {
    expect(
      classifyDroppedSchedulePaths(["/a.json", "/folder"]).kind,
    ).toBe("invalidSelection");
  });

  // feature: FILE-08, WIN-04
  it("rejects a folder path only", () => {
    expect(classifyDroppedSchedulePaths(["/tmp/folder"]).kind).toBe(
      "invalidSelection",
    );
  });

  // feature: FILE-08
  it("noFiles when paths are empty or only blank strings", () => {
    expect(classifyDroppedSchedulePaths([])).toEqual({ kind: "noFiles" });
    expect(classifyDroppedSchedulePaths([""])).toEqual({ kind: "noFiles" });
    expect(classifyDroppedSchedulePaths(["", ""])).toEqual({ kind: "noFiles" });
  });
});

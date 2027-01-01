import { describe, expect, it } from "vitest";
import { stripUtf8Bom } from "./stripUtf8Bom";

describe("stripUtf8Bom", () => {
  // feature: SET-02
  it("drops a leading BOM and leaves other text unchanged", () => {
    expect(stripUtf8Bom("\uFEFF{\"a\":1}")).toBe('{"a":1}');
    expect(stripUtf8Bom('{"a":1}')).toBe('{"a":1}');
  });
});

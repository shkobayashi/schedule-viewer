import { describe, expect, it } from "vitest";
import { readSplitAppCss } from "../../../test/readSplitAppCss";

describe("speechBubbleFill guard", () => {
  // feature: EDIT-24
  it("speechBubbleFill_guardRejectsFillOnBody", () => {
    const appCss = readSplitAppCss();
    expect(appCss.includes("sidebar-bubble--custom-fill")).toBe(false);
    const bodyRuleStart = appCss.indexOf(".sidebar-bubble-body {");
    expect(bodyRuleStart).toBeGreaterThanOrEqual(0);
    const bodyRuleEnd = appCss.indexOf("}", bodyRuleStart);
    expect(bodyRuleEnd).toBeGreaterThan(bodyRuleStart);
    const bodyRule = appCss.slice(bodyRuleStart, bodyRuleEnd + 1);
    expect(bodyRule.includes("width: 100%")).toBe(true);
    expect(bodyRule.includes("background: transparent")).toBe(true);
    expect(bodyRule.includes("8px")).toBe(false);
  });
});
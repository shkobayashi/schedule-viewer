import { describe, expect, it } from "vitest";
import { readSplitAppCss } from "../../../test/readSplitAppCss";

describe("speechBubbleCollapseClearance guard", () => {
  // feature: EDIT-24
  it("speechBubbleCollapseClearance_cssRightPadClearsToggle", () => {
    const appCss = readSplitAppCss();
    const bodyRuleStart = appCss.indexOf(".sidebar-bubble-body {");
    expect(bodyRuleStart).toBeGreaterThanOrEqual(0);
    const bodyRuleEnd = appCss.indexOf("}", bodyRuleStart);
    const bodyRule = appCss.slice(bodyRuleStart, bodyRuleEnd + 1);
    expect(bodyRule.includes("24px")).toBe(true);
    expect(bodyRule.includes("width: 100%")).toBe(true);

    const textareaRuleStart = appCss.indexOf(".sidebar-bubble-textarea {");
    expect(textareaRuleStart).toBeGreaterThanOrEqual(0);
    const textareaRuleEnd = appCss.indexOf("}", textareaRuleStart);
    const textareaRule = appCss.slice(textareaRuleStart, textareaRuleEnd + 1);
    expect(textareaRule.includes("24px")).toBe(true);

    const toggleRuleStart = appCss.indexOf(".sidebar-bubble-toggle {");
    expect(toggleRuleStart).toBeGreaterThanOrEqual(0);
    const toggleRuleEnd = appCss.indexOf("}", toggleRuleStart);
    const toggleRule = appCss.slice(toggleRuleStart, toggleRuleEnd + 1);
    expect(toggleRule.includes("right: calc(4px * var(--s, 1))")).toBe(true);
    expect(toggleRule.includes("width: calc(18px * var(--s, 1))")).toBe(true);
  });
});
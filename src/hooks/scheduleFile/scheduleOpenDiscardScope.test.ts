import { describe, expect, it } from "vitest";
import {
  shouldPromptDiscardBeforeCloseSample,
  shouldPromptDiscardBeforeOpen,
} from "./scheduleOpenDiscardScope";

describe("schedule open/close discard scope", () => {
  it("does not prompt when only window-level settings differ", () => {
    expect(shouldPromptDiscardBeforeOpen(false)).toBe(false);
    expect(shouldPromptDiscardBeforeCloseSample(false)).toBe(false);
  });

  it("prompts when schedule JSON differs from baseline", () => {
    expect(shouldPromptDiscardBeforeOpen(true)).toBe(true);
    expect(shouldPromptDiscardBeforeCloseSample(true)).toBe(true);
  });
});
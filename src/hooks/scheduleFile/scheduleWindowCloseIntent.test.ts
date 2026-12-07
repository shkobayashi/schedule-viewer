import { describe, expect, it } from "vitest";
import {
  isQuitEquivalentWindowClose,
  shouldPromptDiscardBeforeWindowClose,
  type WindowCloseIntentInput,
} from "./scheduleWindowCloseIntent";

const deliberate: WindowCloseIntentInput = {
  applicationQuitting: false,
  applicationUpdating: false,
  quitActive: false,
  updateActive: false,
};

describe("isQuitEquivalentWindowClose", () => {
  it("is true when quitting or updating has finished on the session", () => {
    expect(
      isQuitEquivalentWindowClose({ ...deliberate, applicationQuitting: true }),
    ).toBe(true);
    expect(
      isQuitEquivalentWindowClose({ ...deliberate, applicationUpdating: true }),
    ).toBe(true);
  });

  it("is true while quit or update is pending before Rust sets quitting or updating", () => {
    expect(isQuitEquivalentWindowClose({ ...deliberate, quitActive: true })).toBe(
      true,
    );
    expect(
      isQuitEquivalentWindowClose({ ...deliberate, updateActive: true }),
    ).toBe(true);
  });

  it("is false for a deliberate single close", () => {
    expect(isQuitEquivalentWindowClose(deliberate)).toBe(false);
  });
});

describe("shouldPromptDiscardBeforeWindowClose", () => {
  it("prompts on a deliberate dirty close", () => {
    expect(shouldPromptDiscardBeforeWindowClose(true, false)).toBe(true);
  });

  it("does not prompt when clean", () => {
    expect(shouldPromptDiscardBeforeWindowClose(false, false)).toBe(false);
  });

  it("does not prompt when quit-equivalent", () => {
    expect(shouldPromptDiscardBeforeWindowClose(true, true)).toBe(false);
  });
});
import { describe, expect, it } from "vitest";
import {
  isQuitEquivalentWindowClose,
  shouldPromptDiscardBeforeWindowClose,
  type WindowCloseIntentInput,
} from "./scheduleWindowCloseIntent";

const deliberate: WindowCloseIntentInput = {
  applicationQuitting: false,
  applicationUpdating: false,
};

describe("isQuitEquivalentWindowClose (FILE-05 option B)", () => {
  it("is true only when the app is quitting", () => {
    expect(
      isQuitEquivalentWindowClose({ ...deliberate, applicationQuitting: true }),
    ).toBe(true);
  });

  it("is true only when an update install is persisting recovery", () => {
    expect(
      isQuitEquivalentWindowClose({ ...deliberate, applicationUpdating: true }),
    ).toBe(true);
  });

  it("is false for a deliberate single close regardless of platform or window count", () => {
    expect(isQuitEquivalentWindowClose(deliberate)).toBe(false);
  });
});

describe("shouldPromptDiscardBeforeWindowClose", () => {
  it("prompts on every deliberate dirty close", () => {
    expect(shouldPromptDiscardBeforeWindowClose(true, deliberate)).toBe(true);
  });

  it("does not prompt when clean", () => {
    expect(shouldPromptDiscardBeforeWindowClose(false, deliberate)).toBe(false);
  });

  it("does not prompt when quitting", () => {
    expect(
      shouldPromptDiscardBeforeWindowClose(true, {
        ...deliberate,
        applicationQuitting: true,
      }),
    ).toBe(false);
  });

  it("does not prompt when updating", () => {
    expect(
      shouldPromptDiscardBeforeWindowClose(true, {
        ...deliberate,
        applicationUpdating: true,
      }),
    ).toBe(false);
  });
});
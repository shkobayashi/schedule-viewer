import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { SpeechBubblePointerTraceSettings } from "./SpeechBubblePointerTraceSettings";
import {
  getSpeechBubblePointerTraceEnabled,
  resetSpeechBubblePointerTraceForTests,
} from "../model/speechBubblePointerTrace";

describe("SpeechBubblePointerTraceSettings", () => {
  beforeEach(() => {
    resetSpeechBubblePointerTraceForTests();
  });

  it("pointer trace settings checkbox starts off", async () => {
    const user = userEvent.setup();
    render(<SpeechBubblePointerTraceSettings />);

    const checkbox = screen.getByRole("checkbox", {
      name: "ポインター操作を記録する",
    });
    expect(checkbox).not.toBeChecked();

    await user.click(checkbox);

    expect(getSpeechBubblePointerTraceEnabled()).toBe(true);
    expect(checkbox).toBeChecked();
  });
});
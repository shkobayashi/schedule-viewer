export type SpeechBubbleClickDecision = "none" | "select" | "start-edit";

export function speechBubbleClickDecision(input: {
  target: EventTarget | null;
  clickCount: number;
  linkMode: boolean;
}): SpeechBubbleClickDecision {
  void input.target;
  if (input.clickCount >= 2) {
    return "start-edit";
  }
  if (input.clickCount === 1) {
    return input.linkMode ? "none" : "select";
  }
  return "none";
}
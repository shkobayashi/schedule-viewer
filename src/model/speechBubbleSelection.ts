import { BUBBLE_MOVE_THRESHOLD_PX } from "./speechBubbleGesture";

export type SpeechBubbleSelectionRegion =
  | "edge"
  | "body"
  | "text"
  | "tail"
  | "collapseToggle"
  | "outside";

export type SpeechBubbleSelectionAction = "none" | "select-single";

const SELECTABLE_REGIONS: ReadonlySet<SpeechBubbleSelectionRegion> = new Set([
  "edge",
  "body",
  "text",
  "tail",
]);

export function speechBubbleSelectionAction(input: {
  phase: "down" | "move" | "up" | "click";
  button: number;
  wasSelectedAtDown: boolean;
  region: SpeechBubbleSelectionRegion;
  distancePx: number;
  linkMode: boolean;
  modifiers: { shift: boolean; ctrl: boolean; meta: boolean };
}): SpeechBubbleSelectionAction {
  void input.modifiers;

  if (input.phase === "down") {
    return "none";
  }

  if (input.phase === "click") {
    return input.linkMode ? "none" : "select-single";
  }

  if (input.linkMode) {
    return "none";
  }

  if (input.button !== 0) {
    return "none";
  }
  if (input.wasSelectedAtDown) {
    return "none";
  }
  if (!SELECTABLE_REGIONS.has(input.region)) {
    return "none";
  }
  if (input.phase === "move") {
    return input.distancePx >= BUBBLE_MOVE_THRESHOLD_PX ? "select-single" : "none";
  }
  return input.distancePx < BUBBLE_MOVE_THRESHOLD_PX ? "select-single" : "none";
}
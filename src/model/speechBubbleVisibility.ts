import { visibleSpeechBubbleOrder } from "./bubbles";
import type { SpeechBubble, VisibleRow } from "./types";

export function visibleSpeechBubbleCount(
  bubbles: readonly SpeechBubble[] | undefined,
  visibleRows: readonly VisibleRow[],
  bubblesHidden: boolean,
): number {
  if (bubblesHidden) return 0;
  return visibleSpeechBubbleOrder(bubbles, visibleRows).length;
}

export function speechBubblesForExport(
  bubbles: readonly SpeechBubble[] | undefined,
  bubblesHidden: boolean,
): readonly SpeechBubble[] | undefined {
  if (bubblesHidden || bubbles == null || bubbles.length === 0) return undefined;
  return bubbles;
}
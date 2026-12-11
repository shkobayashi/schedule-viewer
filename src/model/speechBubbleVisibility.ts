import {
  visibleSpeechBubbleIdSet,
  visibleSpeechBubbleOrder,
} from "./bubbles";
import type { SidebarBubbleLayoutEnv } from "./bubbleLayout";
import type { SpeechBubble, VisibleRow } from "./types";

export function visibleSpeechBubbleCount(
  bubbles: readonly SpeechBubble[] | undefined,
  env: SidebarBubbleLayoutEnv,
  visibleRows: readonly VisibleRow[],
): number {
  if (env.bubblesHidden) return 0;
  const visibleIds = visibleSpeechBubbleIdSet(bubbles, env);
  return visibleSpeechBubbleOrder(bubbles, visibleIds, visibleRows).length;
}

export function speechBubblesForExport(
  bubbles: readonly SpeechBubble[] | undefined,
  env: SidebarBubbleLayoutEnv,
  visibleRows: readonly VisibleRow[],
): readonly SpeechBubble[] {
  if (env.bubblesHidden || bubbles == null) return [];
  const visibleIds = visibleSpeechBubbleIdSet(bubbles, env);
  const order = visibleSpeechBubbleOrder(bubbles, visibleIds, visibleRows);
  const byId = new Map(bubbles.map((bubble) => [bubble.id, bubble]));
  return order
    .map((id) => byId.get(id))
    .filter((bubble): bubble is SpeechBubble => bubble != null);
}
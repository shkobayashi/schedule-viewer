// 責務: いま画面に出ている吹き出しと、書き出し対象の吹き出しを選ぶ。

import { visibleSpeechBubbleOrder } from "./bubbles";
import {
  layoutVisibleSidebarBubblePaints,
  type SidebarBubbleLayoutEnv,
} from "./bubbleLayout";
import {
  layoutVisibleChartBarBubblePaints,
  type ChartBarBubbleLayoutEnv,
} from "./chartBarBubbleLayout";
import {
  layoutVisibleChartMilestoneBubblePaints,
  type ChartMilestoneBubbleLayoutEnv,
} from "./chartMilestoneBubbleLayout";
import {
  layoutVisibleChartLinkBubblePaints,
  type ChartLinkBubbleLayoutEnv,
} from "./chartLinkBubbleLayout";
import type {
  ScheduleId,
  SpeechBubble,
} from "../../../core/schedule/types";
import type { VisibleRow } from "../../row/model/visibleRow";

export function visibleSpeechBubbleIdSet(
  bubbles: readonly SpeechBubble[] | undefined,
  env: SidebarBubbleLayoutEnv,
  chartEnv?: ChartBarBubbleLayoutEnv,
  chartMilestoneEnv?: ChartMilestoneBubbleLayoutEnv,
  chartLinkEnv?: ChartLinkBubbleLayoutEnv,
): ReadonlySet<ScheduleId> {
  const ids = new Set(layoutVisibleSidebarBubblePaints(bubbles, env).keys());
  if (chartEnv != null) {
    for (const id of layoutVisibleChartBarBubblePaints(bubbles, chartEnv).keys()) {
      ids.add(id);
    }
  }
  if (chartMilestoneEnv != null) {
    for (const id of layoutVisibleChartMilestoneBubblePaints(
      bubbles,
      chartMilestoneEnv,
    ).keys()) {
      ids.add(id);
    }
  }
  if (chartLinkEnv != null) {
    for (const id of layoutVisibleChartLinkBubblePaints(bubbles, chartLinkEnv).keys()) {
      ids.add(id);
    }
  }
  return ids;
}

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
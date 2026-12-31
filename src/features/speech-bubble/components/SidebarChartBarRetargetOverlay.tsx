// 責務: 左一覧から棒へ付け替えるときの候補表示を重ねる。

import { EXPLANATION_OVERLAY_CAPTURE_ATTR } from "../../mcp/model/captureMainForMcp";
import { chartRetargetCandidateStyle } from "../model/chartBubbleRetarget";
import type { BubbleSnapAnchor } from "../model/bubbleSnapAnchor";

type SidebarChartBarRetargetOverlayProps = {
  active: boolean;
  candidates: readonly BubbleSnapAnchor[];
  highlight: BubbleSnapAnchor | null;
  uiScale: number;
};

export function SidebarChartBarRetargetOverlay({
  active,
  candidates,
  highlight,
  uiScale,
}: SidebarChartBarRetargetOverlayProps) {
  if (!active) return null;

  return (
    <div
      className="sidebar-chart-bar-retarget-overlay"
      aria-hidden
    >
      {candidates.map((anchor) => {
        const isActive =
          highlight != null && highlight.key === anchor.key;
        const pos = chartRetargetCandidateStyle(anchor.x, anchor.y, uiScale);
        return (
          <div
            key={anchor.key}
            className={`sidebar-bubble-retarget-candidate${
              isActive ? " active" : ""
            }`}
            {...anchor.dataset}
            {...{ [EXPLANATION_OVERLAY_CAPTURE_ATTR]: "" }}
            style={pos}
          />
        );
      })}
    </div>
  );
}
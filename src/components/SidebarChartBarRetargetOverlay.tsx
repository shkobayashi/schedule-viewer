import { EXPLANATION_OVERLAY_CAPTURE_ATTR } from "../model/captureMainForMcp";
import {
  chartRetargetCandidateStyle,
  type ChartBarRetargetCandidate,
} from "../model/chartBubbleRetarget";

type SidebarChartBarRetargetOverlayProps = {
  active: boolean;
  candidates: readonly ChartBarRetargetCandidate[];
  highlight: ChartBarRetargetCandidate | null;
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
      {candidates.map((candidate) => {
        const key = `bar-${candidate.taskId}-${candidate.side}`;
        const isActive =
          highlight != null &&
          highlight.taskId === candidate.taskId &&
          highlight.side === candidate.side;
        const pos = chartRetargetCandidateStyle(
          candidate.x,
          candidate.y,
          uiScale,
        );
        return (
          <div
            key={key}
            className={`sidebar-bubble-retarget-candidate${
              isActive ? " active" : ""
            }`}
            data-retarget-bar-id={candidate.taskId}
            data-retarget-side={candidate.side}
            {...{ [EXPLANATION_OVERLAY_CAPTURE_ATTR]: "" }}
            style={pos}
          />
        );
      })}
    </div>
  );
}
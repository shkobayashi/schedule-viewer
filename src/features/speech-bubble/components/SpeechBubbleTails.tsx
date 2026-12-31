// 責務: 吹き出しの尾の線を描く。

import type { ScheduleId } from "../../../core/schedule/types";

export type SpeechBubbleTailPaint = {
  bubble: { id: ScheduleId };
  anchorPoint: { x: number; y: number };
  tailEnd: { x: number; y: number };
};

type SpeechBubbleTailsProps = {
  paintLayouts: readonly SpeechBubbleTailPaint[];
  collapsedBubbleIds: ReadonlySet<ScheduleId>;
  keyPrefix: string;
  tailStrokeWidth?: number;
};

export function SpeechBubbleTails({
  paintLayouts,
  collapsedBubbleIds,
  keyPrefix,
  tailStrokeWidth = 1.5,
}: SpeechBubbleTailsProps) {
  return (
    <svg className="sidebar-bubbles-tails" aria-hidden>
      {paintLayouts.map((layout) => {
        if (collapsedBubbleIds.has(layout.bubble.id)) return null;
        return (
          <line
            key={`${keyPrefix}${layout.bubble.id}`}
            x1={layout.anchorPoint.x}
            y1={layout.anchorPoint.y}
            x2={layout.tailEnd.x}
            y2={layout.tailEnd.y}
            className="sidebar-bubble-tail"
            strokeWidth={tailStrokeWidth}
            style={{
              strokeWidth: `${tailStrokeWidth}px`,
              pointerEvents: "none",
            }}
          />
        );
      })}
    </svg>
  );
}
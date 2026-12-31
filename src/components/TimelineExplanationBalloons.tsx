import type {
  ExplanationBalloonLayout,
  ExplanationBubbleFrameLayout,
} from "../features/explain/model/explainOverlayLayout";
import {
  explanationMarkHaloStroke,
  explanationMarkRingDashStyle,
} from "../features/explain/model/explanationMarkColor";

type TimelineExplanationBalloonsProps = {
  balloons: readonly ExplanationBalloonLayout[];
  bubbleFrames?: readonly ExplanationBubbleFrameLayout[];
};

export function TimelineExplanationBalloons({
  balloons,
  bubbleFrames = [],
}: TimelineExplanationBalloonsProps) {
  const visibleBalloons = balloons.filter((b) => b.visible);
  const visibleFrames = bubbleFrames.filter((frame) => frame.visible);
  if (visibleBalloons.length === 0 && visibleFrames.length === 0) return null;

  return (
    <div className="explanation-balloons-host" data-explanation-overlay="" aria-hidden>
      {visibleFrames.map((frame) => {
        const halo =
          frame.color != null ? explanationMarkHaloStroke(frame.color) : null;
        const ring = explanationMarkRingDashStyle(frame.kind);
        const stroke =
          frame.color ??
          (frame.kind === "change"
            ? "var(--explanation-mark-change-ring)"
            : "var(--explanation-mark-ask-ring)");
        const boxShadow =
          halo != null ? `0 0 0 1px ${halo}` : undefined;
        return (
          <div
            key={`bubble-frame-${frame.markIndex}`}
            className={`explanation-bubble-mark-frame explanation-bubble-mark-frame--${frame.kind}`}
            data-explanation-overlay=""
            data-explanation-bubble-mark=""
            style={{
              left: frame.left,
              top: frame.top,
              width: frame.width,
              height: frame.height,
              outlineStyle: ring.outlineStyle,
              outlineColor: stroke,
              boxShadow,
            }}
          />
        );
      })}
      {visibleBalloons.map((balloon) => {
        const halo =
          balloon.color != null
            ? explanationMarkHaloStroke(balloon.color)
            : null;
        const accentStyle =
          balloon.color != null
            ? {
                borderColor: balloon.color,
                boxShadow: `0 0 0 1px ${halo}, var(--menu-shadow)`,
              }
            : undefined;
        const numberStyle =
          balloon.color != null && balloon.number != null
            ? {
                color: balloon.color,
                textShadow: `0 0 1px ${halo}, 0 0 1px ${halo}`,
              }
            : undefined;
        return (
          <div
            key={`balloon-${balloon.markIndex}`}
            className={`explanation-balloon explanation-balloon--${balloon.placement}`}
            data-explanation-overlay=""
            style={{
              left: balloon.left,
              top: balloon.top,
              maxWidth: balloon.maxWidth,
              ...accentStyle,
            }}
          >
            {balloon.number != null ? (
              <span
                className="explanation-balloon-number"
                style={numberStyle}
              >
                {balloon.number}
              </span>
            ) : null}
            <span className="explanation-balloon-label">{balloon.label}</span>
          </div>
        );
      })}
    </div>
  );
}

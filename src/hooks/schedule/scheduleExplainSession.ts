import type { ExplanationOverlayState } from "../../features/explain/model/explainOverlay";
import type { ExplanationViewState } from "../../features/explain/model/explainView";

export function shouldClearExplanationOnHumanViewChange(
  explanationView: ExplanationViewState | null,
  explanationOverlay: ExplanationOverlayState | null,
): boolean {
  return (
    explanationView != null || explanationOverlay?.translucent === true
  );
}

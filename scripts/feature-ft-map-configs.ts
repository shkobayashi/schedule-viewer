/**
 * 機能ごとの ft-map 検査・生成設定。
 */
import type { FeatureFtMapConfig } from "./feature-ft-map.ts"; // type-only（循環回避）

export const SPEECH_BUBBLE_OUTSIDE_MAIN_FT_FILES = [
  "src/model/exportHtml.test.ts",
  "src/model/exportExcel.test.ts",
  "src/model/explainOverlayLayout.test.ts",
  "src/hooks/appKeyboard.test.ts",
  "src/hooks/schedule/useScheduleFilters.explainBubbleCollapse.test.ts",
  "src/features/speech-bubble/model/chartBubbleRetarget.test.ts",
  "src/features/speech-bubble/model/chartMilestoneBubbleLayout.test.ts",
  "src/features/speech-bubble/model/speechBubbleContextMenu.test.ts",
  "src/features/speech-bubble/model/speechBubbleVisibility.test.ts",
] as const;

const SPEECH_BUBBLE_OUTSIDE_MAIN_FT_DOC_CHECKS: FeatureFtMapConfig["outsideMainFtDocChecks"] = [
  { rel: "src/features/speech-bubble/AGENTS.md", needles: ["機能外でも主 FT として走査する試験"] },
  { rel: "src/features/speech-bubble/docs/testing.md", needles: ["機能外でも主 FT として走査する試験"] },
  { rel: "docs/architecture-principles.md", needles: ["機能外でも主 FT として走査する"] },
  {
    rel: "docs/development.md",
    needles: ["npm run generate:speech-bubble-ft-map", "npm run check:speech-bubble-ft-map"],
  },
  { rel: "docs/test-spec.md", needles: ["吹き出し FT 対応表"] },
  { rel: "docs/agents-doc-update-map.md", needles: ["機能外の主 FT 9 ファイル"] },
];

export const speechBubbleFtMapConfig: FeatureFtMapConfig = {
  featureId: "speech-bubble",
  specUnitsRel: "src/features/speech-bubble/docs/spec-units.json",
  ftMapRel: "src/features/speech-bubble/docs/ft-map.md",
  featureTestsDir: "src/features/speech-bubble/feature-tests",
  guardsDirRel: "src/features/speech-bubble/guards",
  outsideMainFtFiles: SPEECH_BUBBLE_OUTSIDE_MAIN_FT_FILES,
  outsideMainFtDocChecks: SPEECH_BUBBLE_OUTSIDE_MAIN_FT_DOC_CHECKS,
  generateNpmScript: "generate:speech-bubble-ft-map",
  checkNpmScript: "check:speech-bubble-ft-map",
  testingMdRel: "testing.md",
  validateFivePlaces: true,
  successLogLabel: "speech-bubble ft-map OK",
  parseFailureLabel: "speech-bubble ft-map parse failed",
};

const configsByFeatureId = new Map<string, FeatureFtMapConfig>([
  [speechBubbleFtMapConfig.featureId, speechBubbleFtMapConfig],
]);

export function getFeatureFtMapConfig(featureId: string): FeatureFtMapConfig | undefined {
  return configsByFeatureId.get(featureId);
}

export function listConfiguredFeatureIds(): string[] {
  return [...configsByFeatureId.keys()].sort();
}
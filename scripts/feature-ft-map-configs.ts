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

export const MILESTONE_OUTSIDE_MAIN_FT_FILES = [
  "src/features/milestone/model/excelMilestone.test.ts",
  "src/features/milestone/model/milestoneBandLayout.test.ts",
  "src/features/milestone/model/milestoneField.test.ts",
  "src/features/milestone/model/milestoneHoverLabel.test.ts",
  "src/features/milestone/model/milestones.test.ts",
  "src/features/milestone/model/timelineBodyGuideMilestones.test.ts",
] as const;

const MILESTONE_OUTSIDE_MAIN_FT_DOC_CHECKS: FeatureFtMapConfig["outsideMainFtDocChecks"] = [
  {
    rel: "src/features/milestone/AGENTS.md",
    needles: ["`feature-tests/` の外でも主 FT として走査する試験"],
  },
  {
    rel: "src/features/milestone/docs/testing.md",
    needles: ["`feature-tests/` の外でも主 FT として走査する試験"],
  },
  { rel: "docs/architecture-principles.md", needles: ["マイルストンでも **実装済み**"] },
  {
    rel: "docs/development.md",
    needles: ["npm run generate:feature-ft-map", "npm run check:feature-ft-map"],
  },
  { rel: "docs/test-spec.md", needles: ["マイルストン FT 対応表"] },
  {
    rel: "docs/agents-doc-update-map.md",
    needles: ["`feature-tests/` 外の主 FT 6 ファイル"],
  },
];

export const milestoneFtMapConfig: FeatureFtMapConfig = {
  featureId: "milestone",
  specUnitsRel: "src/features/milestone/docs/spec-units.json",
  ftMapRel: "src/features/milestone/docs/ft-map.md",
  featureTestsDir: "src/features/milestone/feature-tests",
  guardsDirRel: "src/features/milestone/guards",
  outsideMainFtFiles: MILESTONE_OUTSIDE_MAIN_FT_FILES,
  outsideMainFtDocChecks: MILESTONE_OUTSIDE_MAIN_FT_DOC_CHECKS,
  generateNpmScript: "generate:feature-ft-map",
  checkNpmScript: "check:feature-ft-map",
  testingMdRel: "testing.md",
  validateFivePlaces: false,
  successLogLabel: "milestone ft-map OK",
  parseFailureLabel: "milestone ft-map parse failed",
};

export const ROW_OUTSIDE_MAIN_FT_FILES = [
  "src/features/row/model/rows.test.ts",
  "src/features/row/model/stickyRows.test.ts",
  "src/features/row/model/taskOrder.test.ts",
  "src/features/row/model/groupOrder.test.ts",
  "src/features/row/model/categoryOrder.test.ts",
  "src/features/row/model/outlineTaskOrder.test.ts",
  "src/features/row/model/reorderDragBlock.test.ts",
  "src/features/row/hooks/useStickyRowLayout.test.ts",
  "src/features/row/hooks/useSidebarRowReorder.test.ts",
] as const;

const ROW_OUTSIDE_MAIN_FT_DOC_CHECKS: FeatureFtMapConfig["outsideMainFtDocChecks"] = [
  {
    rel: "src/features/row/AGENTS.md",
    needles: ["`feature-tests/` の外でも主 FT として走査する試験"],
  },
  {
    rel: "src/features/row/docs/testing.md",
    needles: ["`feature-tests/` の外でも主 FT として走査する試験"],
  },
  { rel: "docs/architecture-principles.md", needles: ["行でも **実装済み**"] },
  {
    rel: "docs/development.md",
    needles: ["npm run generate:feature-ft-map", "npm run check:feature-ft-map"],
  },
  { rel: "docs/test-spec.md", needles: ["行 FT 対応表"] },
  {
    rel: "docs/agents-doc-update-map.md",
    needles: ["`feature-tests/` 外の主 FT 9 ファイル"],
  },
];

export const rowFtMapConfig: FeatureFtMapConfig = {
  featureId: "row",
  specUnitsRel: "src/features/row/docs/spec-units.json",
  ftMapRel: "src/features/row/docs/ft-map.md",
  featureTestsDir: "src/features/row/feature-tests",
  guardsDirRel: "src/features/row/guards",
  outsideMainFtFiles: ROW_OUTSIDE_MAIN_FT_FILES,
  outsideMainFtDocChecks: ROW_OUTSIDE_MAIN_FT_DOC_CHECKS,
  generateNpmScript: "generate:feature-ft-map",
  checkNpmScript: "check:feature-ft-map",
  testingMdRel: "testing.md",
  validateFivePlaces: false,
  successLogLabel: "row ft-map OK",
  parseFailureLabel: "row ft-map parse failed",
};

export const BAR_OUTSIDE_MAIN_FT_FILES = [
  "src/features/bar/components/TimelineTaskBar.dom.test.tsx",
  "src/features/bar/components/TimelineResizeHandles.dom.test.tsx",
  "src/features/bar/model/taskBarLayout.test.ts",
  "src/features/bar/model/dragDates.test.ts",
  "src/features/bar/hooks/useTimelineTaskBarMove.test.ts",
  "src/features/bar/model/timelineDragDateChipMetrics.test.ts",
  "src/features/bar/components/TimelineDragDateLabels.dom.test.tsx",
  "src/features/bar/hooks/useTimelineDragDates.test.ts",
  "src/features/bar/components/TimelineBarResizeHandlePair.dom.test.tsx",
  "src/features/bar/model/timelineBarResize.test.ts",
  "src/features/bar/hooks/useTimelineBarResize.test.ts",
  "src/features/bar/components/timelineBarResizeHit.test.ts",
  "src/features/bar/model/timelineVisibleBarObstacles.test.ts",
] as const;

const BAR_OUTSIDE_MAIN_FT_DOC_CHECKS: FeatureFtMapConfig["outsideMainFtDocChecks"] = [
  {
    rel: "src/features/bar/AGENTS.md",
    needles: ["`feature-tests/` の外でも主 FT として走査する試験"],
  },
  {
    rel: "src/features/bar/docs/testing.md",
    needles: ["`feature-tests/` の外でも主 FT として走査する試験"],
  },
  { rel: "docs/architecture-principles.md", needles: ["タスク棒でも **実装済み**"] },
  {
    rel: "docs/development.md",
    needles: ["npm run generate:feature-ft-map", "npm run check:feature-ft-map"],
  },
  { rel: "docs/test-spec.md", needles: ["タスク棒 FT 対応表"] },
  {
    rel: "docs/agents-doc-update-map.md",
    needles: ["`feature-tests/` 外の主 FT 13 ファイル"],
  },
];

export const barFtMapConfig: FeatureFtMapConfig = {
  featureId: "bar",
  specUnitsRel: "src/features/bar/docs/spec-units.json",
  ftMapRel: "src/features/bar/docs/ft-map.md",
  featureTestsDir: "src/features/bar/feature-tests",
  guardsDirRel: "src/features/bar/guards",
  outsideMainFtFiles: BAR_OUTSIDE_MAIN_FT_FILES,
  outsideMainFtDocChecks: BAR_OUTSIDE_MAIN_FT_DOC_CHECKS,
  generateNpmScript: "generate:feature-ft-map",
  checkNpmScript: "check:feature-ft-map",
  testingMdRel: "testing.md",
  validateFivePlaces: false,
  successLogLabel: "bar ft-map OK",
  parseFailureLabel: "bar ft-map parse failed",
};

export const SIDEBAR_OUTSIDE_MAIN_FT_FILES = [
  "src/features/sidebar/components/Sidebar.dom.test.tsx",
  "src/features/sidebar/components/Sidebar.chrome.dom.test.tsx",
  "src/features/sidebar/hooks/useSidebarWidthResize.dom.test.tsx",
  "src/features/sidebar/hooks/useSidebarWheel.dom.test.tsx",
  "src/features/sidebar/model/visibleRows.test.ts",
  "src/features/sidebar/model/columnChars.test.ts",
] as const;

const SIDEBAR_OUTSIDE_MAIN_FT_DOC_CHECKS: FeatureFtMapConfig["outsideMainFtDocChecks"] = [
  {
    rel: "src/features/sidebar/AGENTS.md",
    needles: ["`feature-tests/` の外でも主 FT として走査する試験"],
  },
  {
    rel: "src/features/sidebar/docs/testing.md",
    needles: ["`feature-tests/` の外でも主 FT として走査する試験"],
  },
  { rel: "docs/architecture-principles.md", needles: ["左一覧でも **実装済み**"] },
  {
    rel: "docs/development.md",
    needles: ["npm run generate:feature-ft-map", "npm run check:feature-ft-map"],
  },
  { rel: "docs/test-spec.md", needles: ["左一覧 FT 対応表"] },
  {
    rel: "docs/agents-doc-update-map.md",
    needles: ["左一覧の仕様単位"],
  },
];

export const sidebarFtMapConfig: FeatureFtMapConfig = {
  featureId: "sidebar",
  specUnitsRel: "src/features/sidebar/docs/spec-units.json",
  ftMapRel: "src/features/sidebar/docs/ft-map.md",
  featureTestsDir: "src/features/sidebar/feature-tests",
  guardsDirRel: "src/features/sidebar/guards",
  outsideMainFtFiles: SIDEBAR_OUTSIDE_MAIN_FT_FILES,
  outsideMainFtDocChecks: SIDEBAR_OUTSIDE_MAIN_FT_DOC_CHECKS,
  generateNpmScript: "generate:feature-ft-map",
  checkNpmScript: "check:feature-ft-map",
  testingMdRel: "testing.md",
  validateFivePlaces: false,
  successLogLabel: "sidebar ft-map OK",
  parseFailureLabel: "sidebar ft-map parse failed",
};

export const SUMMARY_BAR_OUTSIDE_MAIN_FT_FILES = [
  "src/features/summary-bar/model/summary.test.ts",
  "src/features/summary-bar/model/htmlSummaryBar.test.ts",
  "src/features/summary-bar/model/excelSummaryBar.test.ts",
  "src/features/summary-bar/components/TimelineSummaryBar.dom.test.tsx",
] as const;

const SUMMARY_BAR_OUTSIDE_MAIN_FT_DOC_CHECKS: FeatureFtMapConfig["outsideMainFtDocChecks"] = [
  {
    rel: "src/features/summary-bar/AGENTS.md",
    needles: ["`feature-tests/` の外でも主 FT として走査する試験"],
  },
  {
    rel: "src/features/summary-bar/docs/testing.md",
    needles: ["`feature-tests/` の外でも主 FT として走査する試験"],
  },
  { rel: "docs/architecture-principles.md", needles: ["親バーでも **実装済み**"] },
  {
    rel: "docs/development.md",
    needles: ["npm run generate:feature-ft-map", "npm run check:feature-ft-map"],
  },
  { rel: "docs/test-spec.md", needles: ["親バー FT 対応表"] },
  {
    rel: "docs/agents-doc-update-map.md",
    needles: ["`feature-tests/` 外の主 FT 4 ファイル"],
  },
];

export const summaryBarFtMapConfig: FeatureFtMapConfig = {
  featureId: "summary-bar",
  specUnitsRel: "src/features/summary-bar/docs/spec-units.json",
  ftMapRel: "src/features/summary-bar/docs/ft-map.md",
  featureTestsDir: "src/features/summary-bar/feature-tests",
  guardsDirRel: "src/features/summary-bar/guards",
  outsideMainFtFiles: SUMMARY_BAR_OUTSIDE_MAIN_FT_FILES,
  outsideMainFtDocChecks: SUMMARY_BAR_OUTSIDE_MAIN_FT_DOC_CHECKS,
  generateNpmScript: "generate:feature-ft-map",
  checkNpmScript: "check:feature-ft-map",
  testingMdRel: "testing.md",
  validateFivePlaces: false,
  successLogLabel: "summary-bar ft-map OK",
  parseFailureLabel: "summary-bar ft-map parse failed",
};

export const LIGHTNING_LINE_OUTSIDE_MAIN_FT_FILES = [
  "src/features/lightning-line/model/lightningDate.test.ts",
  "src/features/lightning-line/model/lightningPolyline.test.ts",
  "src/features/lightning-line/model/htmlLightning.test.ts",
  "src/features/lightning-line/model/excelLightning.test.ts",
  "src/features/lightning-line/components/TimelineLightningLine.dom.test.tsx",
] as const;

const LIGHTNING_LINE_OUTSIDE_MAIN_FT_DOC_CHECKS: FeatureFtMapConfig["outsideMainFtDocChecks"] =
  [
    {
      rel: "src/features/lightning-line/AGENTS.md",
      needles: ["`feature-tests/` の外でも主 FT として走査する試験"],
    },
    {
      rel: "src/features/lightning-line/docs/testing.md",
      needles: ["`feature-tests/` の外でも主 FT として走査する試験"],
    },
    { rel: "docs/architecture-principles.md", needles: ["イナズマ線でも **実装済み**"] },
    {
      rel: "docs/development.md",
      needles: ["npm run generate:feature-ft-map", "npm run check:feature-ft-map"],
    },
    { rel: "docs/test-spec.md", needles: ["イナズマ線 FT 対応表"] },
    {
      rel: "docs/agents-doc-update-map.md",
      needles: ["`feature-tests/` 外の主 FT 5 ファイル"],
    },
  ];

export const lightningLineFtMapConfig: FeatureFtMapConfig = {
  featureId: "lightning-line",
  specUnitsRel: "src/features/lightning-line/docs/spec-units.json",
  ftMapRel: "src/features/lightning-line/docs/ft-map.md",
  featureTestsDir: "src/features/lightning-line/feature-tests",
  guardsDirRel: "src/features/lightning-line/guards",
  outsideMainFtFiles: LIGHTNING_LINE_OUTSIDE_MAIN_FT_FILES,
  outsideMainFtDocChecks: LIGHTNING_LINE_OUTSIDE_MAIN_FT_DOC_CHECKS,
  generateNpmScript: "generate:feature-ft-map",
  checkNpmScript: "check:feature-ft-map",
  testingMdRel: "testing.md",
  validateFivePlaces: false,
  successLogLabel: "lightning-line ft-map OK",
  parseFailureLabel: "lightning-line ft-map parse failed",
};

export const DEPENDENCY_LINE_OUTSIDE_MAIN_FT_FILES = [
  "src/features/dependency-line/model/dependencyGraph.test.ts",
  "src/features/dependency-line/model/dependencyLineGeometry.test.ts",
  "src/features/dependency-line/model/timelineLinkPolylines.test.ts",
  "src/features/dependency-line/model/timelineLinkPreviewPoints.test.ts",
  "src/features/dependency-line/model/timelineLinkPointerClick.test.ts",
  "src/features/dependency-line/model/htmlDependencyLine.test.ts",
  "src/features/dependency-line/model/excelConnector.test.ts",
  "src/features/dependency-line/components/TimelinePredecessorLinks.dom.test.tsx",
  "src/features/dependency-line/model/connectionGraph.test.ts",
  "src/features/dependency-line/model/connectionArcGeometry.test.ts",
  "src/features/dependency-line/model/connectionArcLabelLayout.test.ts",
  "src/features/dependency-line/model/timelinePreparedConnectionArcs.test.ts",
  "src/features/dependency-line/model/excelConnectionCurve.test.ts",
  "src/features/dependency-line/model/connectionScheduleDiff.test.ts",
  "src/features/dependency-line/components/TimelineConnectionArcs.dom.test.tsx",
  "src/features/dependency-line/components/AddConnectionDialog.test.tsx",
] as const;

const DEPENDENCY_LINE_OUTSIDE_MAIN_FT_DOC_CHECKS: FeatureFtMapConfig["outsideMainFtDocChecks"] =
  [
    {
      rel: "src/features/dependency-line/AGENTS.md",
      needles: ["`feature-tests/` の外でも主 FT として走査する試験"],
    },
    {
      rel: "src/features/dependency-line/docs/testing.md",
      needles: ["`feature-tests/` の外でも主 FT として走査する試験"],
    },
    {
      rel: "docs/architecture-principles.md",
      needles: ["前後（VIEW-08）と繋がり（VIEW-15）の依存線でも **実装済み**"],
    },
    {
      rel: "docs/development.md",
      needles: ["npm run generate:feature-ft-map", "npm run check:feature-ft-map"],
    },
    {
      rel: "docs/test-spec.md",
      needles: ["前後（VIEW-08）と繋がり（VIEW-15）の依存線 FT 対応表"],
    },
    {
      rel: "docs/agents-doc-update-map.md",
      needles: ["`feature-tests/` 外の主 FT 16 ファイル"],
    },
  ];

export const dependencyLineFtMapConfig: FeatureFtMapConfig = {
  featureId: "dependency-line",
  specUnitsRel: "src/features/dependency-line/docs/spec-units.json",
  ftMapRel: "src/features/dependency-line/docs/ft-map.md",
  featureTestsDir: "src/features/dependency-line/feature-tests",
  guardsDirRel: "src/features/dependency-line/guards",
  outsideMainFtFiles: DEPENDENCY_LINE_OUTSIDE_MAIN_FT_FILES,
  outsideMainFtDocChecks: DEPENDENCY_LINE_OUTSIDE_MAIN_FT_DOC_CHECKS,
  generateNpmScript: "generate:feature-ft-map",
  checkNpmScript: "check:feature-ft-map",
  testingMdRel: "testing.md",
  validateFivePlaces: false,
  successLogLabel: "dependency-line ft-map OK",
  parseFailureLabel: "dependency-line ft-map parse failed",
};

const configsByFeatureId = new Map<string, FeatureFtMapConfig>([
  [speechBubbleFtMapConfig.featureId, speechBubbleFtMapConfig],
  [milestoneFtMapConfig.featureId, milestoneFtMapConfig],
  [rowFtMapConfig.featureId, rowFtMapConfig],
  [barFtMapConfig.featureId, barFtMapConfig],
  [sidebarFtMapConfig.featureId, sidebarFtMapConfig],
  [summaryBarFtMapConfig.featureId, summaryBarFtMapConfig],
  [lightningLineFtMapConfig.featureId, lightningLineFtMapConfig],
  [dependencyLineFtMapConfig.featureId, dependencyLineFtMapConfig],
]);

export function getFeatureFtMapConfig(featureId: string): FeatureFtMapConfig | undefined {
  return configsByFeatureId.get(featureId);
}

export function listConfiguredFeatureIds(): string[] {
  return [...configsByFeatureId.keys()].sort();
}
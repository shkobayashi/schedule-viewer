import js from "@eslint/js";
import globals from "globals";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";
import tseslint from "typescript-eslint";
import speechBubble from "./scripts/eslint-rules/speech-bubble/index.js";
import chartSpace from "./scripts/eslint-rules/chart-space/index.js";

/** 機能外から import してよい speech-bubble モジュール（拡張子なし・パスは features/speech-bubble/ 以降） */
const speechBubblePublicImportPath =
  "(?:model/bubbles|model/bubbleLayout|model/bubbleLinkTarget|model/bubbleSnapAnchor|model/bubbleScheduleDiff|model/baselineDiffsBubbles|model/chartBarBubbleLayout|model/chartMilestoneBubbleLayout|model/chartLinkBubbleLayout|model/chartBubbleRetarget|model/exportSpeechBubble|model/speechBubbleSelection|model/speechBubbleVisibility|components/SidebarBubbles|components/ChartBarBubbles|components/ChartMilestoneBubbles|components/ChartLinkBubbles|components/SidebarChartBarRetargetOverlay|components/SpeechBubblePointerTraceSettings|hooks/useSpeechBubblePointerTrace|hooks/useSpeechBubbleDragInteractionLock|operations/speechBubbleAddMenu|test/expectExpandedBubbleBorderWidths)";

/** 機能外から import してよい milestone モジュール（拡張子なし・パスは features/milestone/ 以降） */
const milestonePublicImportPath =
  "(?:model/milestones|model/milestoneBandLayout|model/milestoneBandY|model/milestoneField|model/milestoneHoverLabel|model/milestoneDateChip|model/excelMilestone|model/timelineBodyGuideMilestones|components/MilestoneBand|components/MilestoneHoverOverlay|components/MilestoneDateChipOverlay|components/MilestoneAddDialog|components/MilestoneEditDialog|components/DeleteMilestoneDialog|components/MilestoneField|hooks/useTimelineMilestoneHover)";

/** 他機能から import してよい speech-bubble の公開 model のみ */
const speechBubblePublicModelImportPath =
  "(?:model/bubbles|model/bubbleLayout|model/bubbleLinkTarget|model/bubbleSnapAnchor|model/bubbleScheduleDiff|model/baselineDiffsBubbles|model/chartBarBubbleLayout|model/chartMilestoneBubbleLayout|model/chartLinkBubbleLayout|model/chartBubbleRetarget|model/exportSpeechBubble|model/speechBubbleSelection|model/speechBubbleVisibility)";

/** 他機能から import してよい milestone の公開 model のみ */
const milestonePublicModelImportPath =
  "(?:model/milestones|model/milestoneBandLayout|model/milestoneBandY|model/milestoneField|model/milestoneHoverLabel|model/milestoneDateChip|model/excelMilestone|model/timelineBodyGuideMilestones)";

/** 機能外から import してよい row モジュール（拡張子なし・パスは features/row/ 以降） */
const rowPublicImportPath =
  "(?:model/rows|model/stickyRows|model/taskOrder|model/groupOrder|model/categoryOrder|model/outlineTaskOrder|model/reorderDragBlock|components/TimelineStickyParentRows|hooks/useStickyRowLayout|hooks/useSidebarRowReorder)";

/** 他機能から import してよい row の公開 model のみ */
const rowPublicModelImportPath =
  "(?:model/rows|model/stickyRows|model/taskOrder|model/groupOrder|model/categoryOrder|model/outlineTaskOrder|model/reorderDragBlock)";

/** 機能外から import してよい bar モジュール（拡張子なし・パスは features/bar/ 以降） */
const barPublicImportPath =
  "(?:model/dragDates|model/timelineDragCommit|model/timelineDragDatePreviews|model/timelineDragDateChipMetrics|model/timelineVisibleBarObstacles|model/excelBar|model/taskBarLayout|hooks/useTimelineDragDates|components/TimelineTaskBar|components/TimelineResizeHandles|components/TimelineDragDateLabels|components/timelineBarResizeHit)";

/** 他機能から import してよい bar の公開 model のみ */
const barPublicModelImportPath =
  "(?:model/dragDates|model/timelineDragCommit|model/timelineDragDatePreviews|model/timelineDragDateChipMetrics|model/timelineVisibleBarObstacles|model/excelBar|model/taskBarLayout)";

/** 機能外から features/<feature>/ へ import するときの no-restricted-imports パターン */
function featureExternalImportPattern(featureSlug, publicImportPath, message) {
  return {
    regex: `features/${featureSlug}/(?!(?:${publicImportPath})(?:\\.tsx?)?$).+`,
    message,
  };
}

/**
 * クロス機能 import の no-restricted-imports パターン。
 * 相対 `../../<feature>/...` と `features/<feature>/...` のどちらもパスセグメント `<feature>/` で検出する。
 */
function featureCrossFeatureImportPattern(
  featureSlug,
  publicModelImportPath,
  message,
) {
  return {
    regex: `(?:^|/)(?:features/)?${featureSlug}/(?!(?:${publicModelImportPath})(?:\\.tsx?)?$).+`,
    message,
  };
}

const speechBubbleExternalImportPattern = featureExternalImportPattern(
  "speech-bubble",
  speechBubblePublicImportPath,
  "features/speech-bubble の公開モジュール以外は機能外から import しない（一覧の正は eslint.config.js）",
);

const milestoneExternalImportPattern = featureExternalImportPattern(
  "milestone",
  milestonePublicImportPath,
  "features/milestone の公開モジュール以外は機能外から import しない（一覧の正は eslint.config.js）",
);

const milestoneCrossFeatureImportPattern = featureCrossFeatureImportPattern(
  "milestone",
  milestonePublicModelImportPath,
  "他機能から milestone/ を import するときは公開 model/ のみ（hooks/・components/ は不可。一覧の正は eslint.config.js）",
);

const speechBubbleCrossFeatureImportPattern = featureCrossFeatureImportPattern(
  "speech-bubble",
  speechBubblePublicModelImportPath,
  "他機能から speech-bubble/ を import するときは公開 model/ のみ（hooks/・components/ は不可。一覧の正は eslint.config.js）",
);

const rowExternalImportPattern = featureExternalImportPattern(
  "row",
  rowPublicImportPath,
  "features/row の公開モジュール以外は機能外から import しない（一覧の正は eslint.config.js）",
);

const rowCrossFeatureImportPattern = featureCrossFeatureImportPattern(
  "row",
  rowPublicModelImportPath,
  "他機能から row/ を import するときは公開 model/ のみ（hooks/・components/ は不可。一覧の正は eslint.config.js）",
);

const barExternalImportPattern = featureExternalImportPattern(
  "bar",
  barPublicImportPath,
  "features/bar の公開モジュール以外は機能外から import しない（一覧の正は eslint.config.js）",
);

const barCrossFeatureImportPattern = featureCrossFeatureImportPattern(
  "bar",
  barPublicModelImportPath,
  "他機能から bar/ を import するときは公開 model/ のみ（hooks/・components/ は不可。一覧の正は eslint.config.js）",
);

/** 機能外から import してよい sidebar モジュール（拡張子なし・パスは features/sidebar/ 以降） */
const sidebarPublicImportPath = "(?:components/Sidebar)";

/** 他機能から import してよい sidebar の公開 model のみ */
const sidebarPublicModelImportPath = "(?:model/__no_public_model__)";

const sidebarExternalImportPattern = featureExternalImportPattern(
  "sidebar",
  sidebarPublicImportPath,
  "features/sidebar の公開モジュール以外は機能外から import しない（一覧の正は eslint.config.js）",
);

const sidebarCrossFeatureImportPattern = featureCrossFeatureImportPattern(
  "sidebar",
  sidebarPublicModelImportPath,
  "他機能から sidebar/ を import するときは公開 model/ のみ（hooks/・components/ は不可。一覧の正は eslint.config.js）",
);

/** 機能外から import してよい summary-bar モジュール（拡張子なし・パスは features/summary-bar/ 以降） */
const summaryBarPublicImportPath =
  "(?:model/summary|model/excelSummaryBar|model/htmlSummaryBar|components/TimelineSummaryBar)";

/** 他機能から import してよい summary-bar の公開 model のみ */
const summaryBarPublicModelImportPath =
  "(?:model/summary|model/excelSummaryBar|model/htmlSummaryBar)";

const summaryBarExternalImportPattern = featureExternalImportPattern(
  "summary-bar",
  summaryBarPublicImportPath,
  "features/summary-bar の公開モジュール以外は機能外から import しない（一覧の正は eslint.config.js）",
);

const summaryBarCrossFeatureImportPattern = featureCrossFeatureImportPattern(
  "summary-bar",
  summaryBarPublicModelImportPath,
  "他機能から summary-bar/ を import するときは公開 model/ のみ（hooks/・components/ は不可。一覧の正は eslint.config.js）",
);

/** 機能外から import してよい lightning-line モジュール（拡張子なし・パスは features/lightning-line/ 以降） */
const lightningLinePublicImportPath =
  "(?:model/lightningDate|model/lightningPolyline|model/excelLightning|model/htmlLightning|components/TimelineLightningLine)";

/** 他機能から import してよい lightning-line の公開 model のみ */
const lightningLinePublicModelImportPath =
  "(?:model/lightningDate|model/lightningPolyline|model/excelLightning|model/htmlLightning)";

const lightningLineExternalImportPattern = featureExternalImportPattern(
  "lightning-line",
  lightningLinePublicImportPath,
  "features/lightning-line の公開モジュール以外は機能外から import しない（一覧の正は eslint.config.js）",
);

const lightningLineCrossFeatureImportPattern = featureCrossFeatureImportPattern(
  "lightning-line",
  lightningLinePublicModelImportPath,
  "他機能から lightning-line/ を import するときは公開 model/ のみ（hooks/・components/ は不可。一覧の正は eslint.config.js）",
);

/** 機能外から import してよい dependency-line モジュール（拡張子なし・パスは features/dependency-line/ 以降） */
const dependencyLinePublicImportPath =
  "(?:model/connectionGraph|model/connectionArcGeometry|model/connectionArcLabelLayout|model/dependencyGraph|model/dependencyLineGeometry|model/htmlDependencyLine|model/timelineLinkPolylines|model/timelineLinkPreviewPoints|model/timelineLinkPointerClick|model/excelConnector|model/timelinePreparedConnectionArcs|model/excelConnectionCurve|model/connectionScheduleDiff|model/baselineDiffsConnections|model/chartLinkMode|components/TimelinePredecessorLinks|components/TimelineConnectionArcs|components/AddConnectionDialog|components/TaskConnectionSection|hooks/useTimelineLinkGesture)";

/** 他機能から import してよい dependency-line の公開 model のみ */
const dependencyLinePublicModelImportPath =
  "(?:model/connectionGraph|model/connectionArcGeometry|model/connectionArcLabelLayout|model/dependencyGraph|model/dependencyLineGeometry|model/htmlDependencyLine|model/timelineLinkPolylines|model/timelineLinkPreviewPoints|model/timelineLinkPointerClick|model/excelConnector|model/timelinePreparedConnectionArcs|model/excelConnectionCurve|model/connectionScheduleDiff|model/baselineDiffsConnections|model/chartLinkMode)";

const dependencyLineExternalImportPattern = featureExternalImportPattern(
  "dependency-line",
  dependencyLinePublicImportPath,
  "features/dependency-line の公開モジュール以外は機能外から import しない（一覧の正は eslint.config.js）",
);

const dependencyLineCrossFeatureImportPattern = featureCrossFeatureImportPattern(
  "dependency-line",
  dependencyLinePublicModelImportPath,
  "他機能から dependency-line/ を import するときは公開 model/ のみ（hooks/・components/ は不可。一覧の正は eslint.config.js）",
);

/** 機能外から import してよい filter モジュール（拡張子なし・パスは features/filter/ 以降） */
const filterPublicImportPath =
  "(?:model/taskFilters|model/fieldFilters|model/fieldFiltersTypes|model/filterChips|model/scheduleFilterPersistence|model/dependencies|io/scheduleFilterFile|components/FilterPanel|components/ActiveFilterBar|components/assigneeFilterOption|hooks/useScheduleFilters|hooks/useScheduleLineage|hooks/useScheduleFilterPersistence)";

/** 他機能から import してよい filter の公開 model のみ */
const filterPublicModelImportPath =
  "(?:model/taskFilters|model/fieldFilters|model/fieldFiltersTypes|model/filterChips|model/scheduleFilterPersistence|model/dependencies)";

const filterExternalImportPattern = featureExternalImportPattern(
  "filter",
  filterPublicImportPath,
  "features/filter の公開モジュール以外は機能外から import しない（一覧の正は eslint.config.js）",
);

const filterCrossFeatureImportPattern = featureCrossFeatureImportPattern(
  "filter",
  filterPublicModelImportPath,
  "他機能から filter/ を import するときは公開 model/ のみ（hooks/・components/・io/ は不可。一覧の正は eslint.config.js）",
);

/** 機能外から import してよい diff モジュール（拡張子なし・パスは features/diff/ 以降） */
const diffPublicImportPath =
  "(?:model/scheduleDiff|model/scheduleDiffEntry|model/scheduleDiffLoad|model/baselineDiffs|model/baselineDiffsLoad|model/baselineDiffsClassification|model/baselineMerge|model/baselineMergeDeferred|model/baselineMergeReview|model/diffNavigation|model/diffStripVisibility|components/DiffStrip)";

/** 他機能から import してよい diff の公開 model のみ */
const diffPublicModelImportPath =
  "(?:model/scheduleDiff|model/scheduleDiffEntry|model/scheduleDiffLoad|model/baselineDiffs|model/baselineDiffsLoad|model/baselineDiffsClassification|model/baselineMerge|model/baselineMergeDeferred|model/baselineMergeReview|model/diffNavigation|model/diffStripVisibility)";

const diffExternalImportPattern = featureExternalImportPattern(
  "diff",
  diffPublicImportPath,
  "features/diff の公開モジュール以外は機能外から import しない（一覧の正は eslint.config.js）",
);

const diffCrossFeatureImportPattern = featureCrossFeatureImportPattern(
  "diff",
  diffPublicModelImportPath,
  "他機能から diff/ を import するときは公開 model/ のみ（hooks/・components/・io/ は不可。一覧の正は eslint.config.js）",
);

/** 機能外から import してよい export モジュール（拡張子なし・パスは features/export/ 以降） */
const exportPublicImportPath =
  "(?:model/exportHtml|model/exportExcel|model/exportView|model/exportFilename|model/excelExportColumns|model/excelTimeColumns|model/excelExportTypes|io/scheduleExportFile|io/excelExportColumnsStore|components/ExportFormatDialog)";

/** 他機能から import してよい export の公開 model のみ */
const exportPublicModelImportPath =
  "(?:model/exportHtml|model/exportExcel|model/exportView|model/exportFilename|model/excelExportColumns|model/excelTimeColumns|model/excelExportTypes)";

const exportExternalImportPattern = featureExternalImportPattern(
  "export",
  exportPublicImportPath,
  "features/export の公開モジュール以外は機能外から import しない（一覧の正は eslint.config.js）",
);

const exportCrossFeatureImportPattern = featureCrossFeatureImportPattern(
  "export",
  exportPublicModelImportPath,
  "他機能から export/ を import するときは公開 model/ のみ（hooks/・components/・io/ は不可。一覧の正は eslint.config.js）",
);

/** 機能外から import してよい explain モジュール（拡張子なし・パスは features/explain/ 以降） */
const explainPublicImportPath =
  "(?:model/explainOverlay|model/explainView|model/explainOverlayLayout|model/explainOverlayPatterns|model/explainOverlayTrialVisible|model/explanationMarkColor|model/explanationKonvaCapture|model/timelineExplainLiveAnchorsRef|model/timelineExplanationBandProps|model/timelineExplanationTrialIds|hooks/useScheduleExplain|hooks/useTimelineExplanationLayers|components/ExplanationKonvaVeil|components/TimelineExplanationBalloons|components/TimelineBodyExplanationLayers|components/TimelineMilestoneExplanationBalloons)";

/** 他機能から import してよい explain の公開 model のみ */
const explainPublicModelImportPath =
  "(?:model/explainOverlay|model/explainView|model/explainOverlayLayout|model/explainOverlayPatterns|model/explainOverlayTrialVisible|model/explanationMarkColor|model/explanationKonvaCapture|model/timelineExplainLiveAnchorsRef|model/timelineExplanationBandProps|model/timelineExplanationTrialIds)";

const explainExternalImportPattern = featureExternalImportPattern(
  "explain",
  explainPublicImportPath,
  "features/explain の公開モジュール以外は機能外から import しない（一覧の正は eslint.config.js）",
);

const explainCrossFeatureImportPattern = featureCrossFeatureImportPattern(
  "explain",
  explainPublicModelImportPath,
  "他機能から explain/ を import するときは公開 model/ のみ（hooks/・components/・io/ は不可。一覧の正は eslint.config.js）",
);

/** 機能外から import してよい mcp モジュール（拡張子なし・パスは features/mcp/ 以降） */
const mcpPublicImportPath =
  "(?:model/screenContext|model/mcpVisible|model/mcpScreenBridgeSnap|model/captureMainForMcp|model/mcpEditPlan|model/mcpSetView|model/replaceSchedule|model/mcpOperationGate|model/mcpCalendarAction|model/mcpCatalogAction|model/mcpActionExecutor|hooks/useMcpScreenBridge|hooks/useMcpActionExecutor|io/mcpRegistration|io/readScreenSkill)";

/** 他機能から import してよい mcp の公開 model のみ */
const mcpPublicModelImportPath =
  "(?:model/screenContext|model/mcpVisible|model/mcpScreenBridgeSnap|model/captureMainForMcp|model/mcpEditPlan|model/mcpSetView|model/replaceSchedule|model/mcpOperationGate|model/mcpCalendarAction|model/mcpCatalogAction|model/mcpActionExecutor)";

const mcpExternalImportPattern = featureExternalImportPattern(
  "mcp",
  mcpPublicImportPath,
  "features/mcp の公開モジュール以外は機能外から import しない（一覧の正は eslint.config.js）",
);

const mcpCrossFeatureImportPattern = featureCrossFeatureImportPattern(
  "mcp",
  mcpPublicModelImportPath,
  "他機能から mcp/ を import するときは公開 model/ のみ（hooks/・components/・io/ は不可。一覧の正は eslint.config.js）",
);



/** src/shared が src/shared 以外のアプリモジュールを import しない。パッケージは対象外 */
const sharedOutsideImportMessage =
  "src/shared は src/shared 以外を import しない（internal-spec「コードの境界」）";

/** src/shared 直下と date / design / ui、chart-space 直下。`../../` 以上で shared を出る */
const sharedOutsideImportPattern = {
  regex: "^(?:\\.\\./){2,}|^src/(?!shared(?:/|$))",
  message: sharedOutsideImportMessage,
};

/**
 * chart-space model。`../../date` は shared 内。
 * hooks / components / operations は既存制限に任せ、同じ import を二重に出さない。
 */
const sharedChartSpaceModelOutsideImportPattern = {
  regex:
    "^(?:\\.\\./){3,}(?!(?:hooks|components|operations)(?:/|$))|^src/(?!shared(?:/|$))",
  message: sharedOutsideImportMessage,
};

/**
 * chart-space components。`../../date` は shared 内。
 * hooks / components / operations と src/model は既存制限に任せ、同じ import を二重に出さない。
 */
const sharedChartSpaceComponentsOutsideImportPattern = {
  regex:
    "^(?:\\.\\./){3,}(?!(?:hooks|components|operations|model)(?:/|$))|^src/(?!shared(?:/|$))",
  message: sharedOutsideImportMessage,
};

/** src/core が src/core と src/shared 以外のアプリモジュールを import しない。パッケージは対象外 */
const coreOutsideImportMessage =
  "src/core は src/core と src/shared 以外を import しない（internal-spec「コードの境界」）";

/**
 * src/core 直下。`../shared` は shared。`../core` は core。
 * `../` で core と shared を出る。
 */
const coreRootOutsideImportPattern = {
  regex:
    "^(?:\\.\\./)(?!(?:shared|core)(?:/|$))|^(?:\\.\\./){2,}|^src/(?!(?:core|shared)(?:/|$))",
  message: coreOutsideImportMessage,
};

/**
 * schedule / catalog / validation 直下。
 * `../../shared` は shared。`../../` で core と shared を出る。
 */
const coreOutsideImportPattern = {
  regex:
    "^(?:\\.\\./){2}(?!shared(?:/|$))|^(?:\\.\\./){3,}|^src/(?!(?:core|shared)(?:/|$))",
  message: coreOutsideImportMessage,
};

/**
 * validation/generated。`../../../shared` は shared。
 * `../../../` で core と shared を出る。
 */
const coreValidationGeneratedOutsideImportPattern = {
  regex:
    "^(?:\\.\\./){3}(?!shared(?:/|$))|^(?:\\.\\./){4,}|^src/(?!(?:core|shared)(?:/|$))",
  message: coreOutsideImportMessage,
};

/** 共有層が機能の hooks / components / operations を import しない */
const sharedLayerFeatureUiImportGroup = [
  "../features/*/hooks",
  "../features/*/hooks/**",
  "../features/*/components",
  "../features/*/components/**",
  "../features/*/operations",
  "../features/*/operations/**",
  "../../features/*/hooks",
  "../../features/*/hooks/**",
  "../../features/*/components",
  "../../features/*/components/**",
  "../../features/*/operations",
  "../../features/*/operations/**",
  "../../../features/*/hooks",
  "../../../features/*/hooks/**",
  "../../../features/*/components",
  "../../../features/*/components/**",
  "../../../features/*/operations",
  "../../../features/*/operations/**",
];

export default tseslint.config(
  { ignores: ["dist", "src-tauri", "mockup", ".cursor"] },
  {
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    files: ["**/*.{ts,tsx}"],
    languageOptions: {
      ecmaVersion: 2022,
      globals: globals.browser,
    },
    plugins: {
      "react-hooks": reactHooks,
      "react-refresh": reactRefresh,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      "react-hooks/set-state-in-effect": "off",
      "react-hooks/refs": "off",
      "react-hooks/immutability": "off",
      "react-refresh/only-export-components": [
        "warn",
        { allowConstantExport: true },
      ],
    },
  },
  {
    files: ["src/model/**/*.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: sharedLayerFeatureUiImportGroup,
              message:
                "model は hooks / components / operations を import しない（internal-spec「段 8 の自動検査」）",
            },
            {
              group: [
                "../hooks",
                "../hooks/**",
                "../components",
                "../components/**",
                "../operations",
                "../operations/**",
                "../../hooks",
                "../../hooks/**",
                "../../components",
                "../../components/**",
                "../../operations",
                "../../operations/**",
              ],
              message:
                "model は hooks / components / operations を import しない（internal-spec「段 8 の自動検査」）",
            },
            speechBubbleExternalImportPattern,
            milestoneExternalImportPattern,
            rowExternalImportPattern,
            barExternalImportPattern,
            sidebarExternalImportPattern,
            summaryBarExternalImportPattern,
            lightningLineExternalImportPattern,
            dependencyLineExternalImportPattern,
            filterExternalImportPattern,
            diffExternalImportPattern,
            exportExternalImportPattern,
            explainExternalImportPattern,
            mcpExternalImportPattern,
          ],
        },
      ],
    },
  },
  {
    files: ["src/shared/chart-space/model/**/*.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: sharedLayerFeatureUiImportGroup,
              message:
                "chart-space model は hooks / components / operations を import しない（internal-spec「段 8 の自動検査」）",
            },
            {
              group: [
                "../hooks",
                "../hooks/**",
                "../components",
                "../components/**",
                "../operations",
                "../operations/**",
                "../../hooks",
                "../../hooks/**",
                "../../components",
                "../../components/**",
                "../../operations",
                "../../operations/**",
                "../../../hooks",
                "../../../hooks/**",
                "../../../components",
                "../../../components/**",
                "../../../operations",
                "../../../operations/**",
              ],
              message:
                "chart-space model は hooks / components / operations を import しない（internal-spec「段 8 の自動検査」）",
            },
            sharedChartSpaceModelOutsideImportPattern,
          ],
        },
      ],
    },
  },
  {
    files: ["src/shared/chart-space/components/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: sharedLayerFeatureUiImportGroup,
              message:
                "chart-space components は hooks / components / operations を import しない（internal-spec「段 8 の自動検査」）",
            },
            {
              group: [
                "../hooks",
                "../hooks/**",
                "../components",
                "../components/**",
                "../operations",
                "../operations/**",
                "../../hooks",
                "../../hooks/**",
                "../../components",
                "../../components/**",
                "../../operations",
                "../../operations/**",
                "../../../hooks",
                "../../../hooks/**",
                "../../../components",
                "../../../components/**",
                "../../../operations",
                "../../../operations/**",
                "../../../model",
                "../../../model/**",
              ],
              message:
                "chart-space components は hooks / components / operations と src/model を import しない（internal-spec「段 8 の自動検査」）",
            },
            sharedChartSpaceComponentsOutsideImportPattern,
          ],
        },
      ],
    },
  },
  {
    files: [
      "src/shared/*.{ts,tsx}",
      "src/shared/date/**/*.{ts,tsx}",
      "src/shared/design/**/*.{ts,tsx}",
      "src/shared/ui/**/*.{ts,tsx}",
      "src/shared/chart-space/*.{ts,tsx}",
    ],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [sharedOutsideImportPattern],
        },
      ],
    },
  },
  {
    files: ["src/core/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [coreRootOutsideImportPattern],
        },
      ],
    },
  },
  {
    files: [
      "src/core/schedule/**/*.{ts,tsx}",
      "src/core/catalog/**/*.{ts,tsx}",
      "src/core/validation/*.{ts,tsx}",
    ],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [coreOutsideImportPattern],
        },
      ],
    },
  },
  {
    files: ["src/core/validation/generated/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [coreValidationGeneratedOutsideImportPattern],
        },
      ],
    },
  },
  {
    files: ["src/hooks/**/*.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: [
                "../components",
                "../components/**",
                "../../components",
                "../../components/**",
                "../../../components",
                "../../../components/**",
                "../features/*/components",
                "../features/*/components/**",
                "../../features/*/components",
                "../../features/*/components/**",
                "../../../features/*/components",
                "../../../features/*/components/**",
              ],
              message:
                "hooks は components を import しない（internal-spec「段 8 の自動検査」）",
            },
            speechBubbleExternalImportPattern,
            milestoneExternalImportPattern,
            rowExternalImportPattern,
            barExternalImportPattern,
            sidebarExternalImportPattern,
            summaryBarExternalImportPattern,
            lightningLineExternalImportPattern,
            dependencyLineExternalImportPattern,
            filterExternalImportPattern,
            diffExternalImportPattern,
            exportExternalImportPattern,
            explainExternalImportPattern,
            mcpExternalImportPattern,
          ],
        },
      ],
    },
  },
  {
    files: ["src/operations/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: [
                "../hooks",
                "../hooks/**",
                "../components",
                "../components/**",
                "../../hooks",
                "../../hooks/**",
                "../../components",
                "../../components/**",
                "../features/*/hooks",
                "../features/*/hooks/**",
                "../features/*/components",
                "../features/*/components/**",
                "../../features/*/hooks",
                "../../features/*/hooks/**",
                "../../features/*/components",
                "../../features/*/components/**",
              ],
              message:
                "operations は hooks / components を import しない（internal-spec「コードの境界」）",
            },
            speechBubbleExternalImportPattern,
            milestoneExternalImportPattern,
            rowExternalImportPattern,
            barExternalImportPattern,
            sidebarExternalImportPattern,
            summaryBarExternalImportPattern,
            lightningLineExternalImportPattern,
            dependencyLineExternalImportPattern,
            filterExternalImportPattern,
            diffExternalImportPattern,
            exportExternalImportPattern,
            explainExternalImportPattern,
            mcpExternalImportPattern,
          ],
        },
      ],
    },
  },
  {
    files: [
      "src/components/**/*.{ts,tsx}",
      "src/*.{ts,tsx}",
      "src/test/**/*.{ts,tsx}",
      "src/hooks/**/*.tsx",
      "e2e/**/*.{ts,tsx}",
    ],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            speechBubbleExternalImportPattern,
            milestoneExternalImportPattern,
            rowExternalImportPattern,
            barExternalImportPattern,
            sidebarExternalImportPattern,
            summaryBarExternalImportPattern,
            lightningLineExternalImportPattern,
            dependencyLineExternalImportPattern,
            filterExternalImportPattern,
            diffExternalImportPattern,
            exportExternalImportPattern,
            explainExternalImportPattern,
            mcpExternalImportPattern,
          ],
        },
      ],
    },
  },
  {
    files: ["src/features/speech-bubble/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            milestoneCrossFeatureImportPattern,
            rowCrossFeatureImportPattern,
            barCrossFeatureImportPattern,
            sidebarCrossFeatureImportPattern,
            summaryBarCrossFeatureImportPattern,
            lightningLineCrossFeatureImportPattern,
            dependencyLineCrossFeatureImportPattern,
            filterCrossFeatureImportPattern,
            diffCrossFeatureImportPattern,
            exportCrossFeatureImportPattern,
            explainCrossFeatureImportPattern,
            mcpCrossFeatureImportPattern,
          ],
        },
      ],
    },
  },
  {
    files: ["src/features/milestone/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            speechBubbleCrossFeatureImportPattern,
            rowCrossFeatureImportPattern,
            barCrossFeatureImportPattern,
            sidebarCrossFeatureImportPattern,
            summaryBarCrossFeatureImportPattern,
            lightningLineCrossFeatureImportPattern,
            dependencyLineCrossFeatureImportPattern,
            filterCrossFeatureImportPattern,
            diffCrossFeatureImportPattern,
            exportCrossFeatureImportPattern,
            explainCrossFeatureImportPattern,
            mcpCrossFeatureImportPattern,
          ],
        },
      ],
    },
  },
  {
    files: ["src/features/row/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            speechBubbleCrossFeatureImportPattern,
            milestoneCrossFeatureImportPattern,
            barCrossFeatureImportPattern,
            sidebarCrossFeatureImportPattern,
            summaryBarCrossFeatureImportPattern,
            lightningLineCrossFeatureImportPattern,
            dependencyLineCrossFeatureImportPattern,
            filterCrossFeatureImportPattern,
            diffCrossFeatureImportPattern,
            exportCrossFeatureImportPattern,
            explainCrossFeatureImportPattern,
            mcpCrossFeatureImportPattern,
          ],
        },
      ],
    },
  },
  {
    files: ["src/features/bar/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            speechBubbleCrossFeatureImportPattern,
            milestoneCrossFeatureImportPattern,
            rowCrossFeatureImportPattern,
            sidebarCrossFeatureImportPattern,
            summaryBarCrossFeatureImportPattern,
            lightningLineCrossFeatureImportPattern,
            dependencyLineCrossFeatureImportPattern,
            filterCrossFeatureImportPattern,
            diffCrossFeatureImportPattern,
            exportCrossFeatureImportPattern,
            explainCrossFeatureImportPattern,
            mcpCrossFeatureImportPattern,
          ],
        },
      ],
    },
  },
  {
    files: ["src/features/sidebar/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            speechBubbleCrossFeatureImportPattern,
            milestoneCrossFeatureImportPattern,
            barCrossFeatureImportPattern,
            rowCrossFeatureImportPattern,
            summaryBarCrossFeatureImportPattern,
            lightningLineCrossFeatureImportPattern,
            dependencyLineCrossFeatureImportPattern,
            filterCrossFeatureImportPattern,
            diffCrossFeatureImportPattern,
            exportCrossFeatureImportPattern,
            explainCrossFeatureImportPattern,
            mcpCrossFeatureImportPattern,
          ],
        },
      ],
    },
  },
  {
    files: ["src/features/summary-bar/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            speechBubbleCrossFeatureImportPattern,
            milestoneCrossFeatureImportPattern,
            barCrossFeatureImportPattern,
            rowCrossFeatureImportPattern,
            sidebarCrossFeatureImportPattern,
            lightningLineCrossFeatureImportPattern,
            dependencyLineCrossFeatureImportPattern,
            filterCrossFeatureImportPattern,
            diffCrossFeatureImportPattern,
            exportCrossFeatureImportPattern,
            explainCrossFeatureImportPattern,
            mcpCrossFeatureImportPattern,
          ],
        },
      ],
    },
  },
  {
    files: ["src/features/lightning-line/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            speechBubbleCrossFeatureImportPattern,
            milestoneCrossFeatureImportPattern,
            barCrossFeatureImportPattern,
            rowCrossFeatureImportPattern,
            sidebarCrossFeatureImportPattern,
            summaryBarCrossFeatureImportPattern,
            dependencyLineCrossFeatureImportPattern,
            filterCrossFeatureImportPattern,
            diffCrossFeatureImportPattern,
            exportCrossFeatureImportPattern,
            explainCrossFeatureImportPattern,
            mcpCrossFeatureImportPattern,
          ],
        },
      ],
    },
  },
  {
    files: ["src/features/dependency-line/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            speechBubbleCrossFeatureImportPattern,
            milestoneCrossFeatureImportPattern,
            barCrossFeatureImportPattern,
            rowCrossFeatureImportPattern,
            sidebarCrossFeatureImportPattern,
            summaryBarCrossFeatureImportPattern,
            lightningLineCrossFeatureImportPattern,
            filterCrossFeatureImportPattern,
            diffCrossFeatureImportPattern,
            exportCrossFeatureImportPattern,
            explainCrossFeatureImportPattern,
            mcpCrossFeatureImportPattern,
          ],
        },
      ],
    },
  },
  {
    files: ["src/features/filter/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            speechBubbleCrossFeatureImportPattern,
            milestoneCrossFeatureImportPattern,
            barCrossFeatureImportPattern,
            rowCrossFeatureImportPattern,
            sidebarCrossFeatureImportPattern,
            summaryBarCrossFeatureImportPattern,
            lightningLineCrossFeatureImportPattern,
            dependencyLineCrossFeatureImportPattern,
            diffCrossFeatureImportPattern,
            exportCrossFeatureImportPattern,
            explainCrossFeatureImportPattern,
            mcpCrossFeatureImportPattern,
          ],
        },
      ],
    },
  },
  {
    files: ["src/features/diff/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            speechBubbleCrossFeatureImportPattern,
            milestoneCrossFeatureImportPattern,
            barCrossFeatureImportPattern,
            rowCrossFeatureImportPattern,
            sidebarCrossFeatureImportPattern,
            summaryBarCrossFeatureImportPattern,
            lightningLineCrossFeatureImportPattern,
            dependencyLineCrossFeatureImportPattern,
            filterCrossFeatureImportPattern,
            exportCrossFeatureImportPattern,
            explainCrossFeatureImportPattern,
            mcpCrossFeatureImportPattern,
          ],
        },
      ],
    },
  },
  {
    files: ["src/features/export/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            speechBubbleCrossFeatureImportPattern,
            milestoneCrossFeatureImportPattern,
            barCrossFeatureImportPattern,
            rowCrossFeatureImportPattern,
            sidebarCrossFeatureImportPattern,
            summaryBarCrossFeatureImportPattern,
            lightningLineCrossFeatureImportPattern,
            dependencyLineCrossFeatureImportPattern,
            filterCrossFeatureImportPattern,
            diffCrossFeatureImportPattern,
            explainCrossFeatureImportPattern,
            mcpCrossFeatureImportPattern,
          ],
        },
      ],
    },
  },
  {
    files: ["src/features/explain/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            speechBubbleCrossFeatureImportPattern,
            milestoneCrossFeatureImportPattern,
            barCrossFeatureImportPattern,
            rowCrossFeatureImportPattern,
            sidebarCrossFeatureImportPattern,
            summaryBarCrossFeatureImportPattern,
            lightningLineCrossFeatureImportPattern,
            dependencyLineCrossFeatureImportPattern,
            filterCrossFeatureImportPattern,
            diffCrossFeatureImportPattern,
            exportCrossFeatureImportPattern,
            mcpCrossFeatureImportPattern,
          ],
        },
      ],
    },
  },
  {
    files: ["src/features/mcp/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            speechBubbleCrossFeatureImportPattern,
            milestoneCrossFeatureImportPattern,
            barCrossFeatureImportPattern,
            rowCrossFeatureImportPattern,
            sidebarCrossFeatureImportPattern,
            summaryBarCrossFeatureImportPattern,
            lightningLineCrossFeatureImportPattern,
            dependencyLineCrossFeatureImportPattern,
            filterCrossFeatureImportPattern,
            diffCrossFeatureImportPattern,
            exportCrossFeatureImportPattern,
            explainCrossFeatureImportPattern,
          ],
        },
      ],
    },
  },
  {
    files: ["src/features/bar/**/*.{ts,tsx}"],
    plugins: {
      "chart-space": chartSpace,
    },
    rules: {
      "chart-space/no-scroll-x-math-outside-helper": "error",
      "chart-space/no-scroll-y-math-outside-helper": "error",
      "chart-space/no-ui-scale-for-coords": "error",
      "chart-space/no-read-css-scale": "error",
      "chart-space/no-header-height-literal": "error",
      "chart-space/no-milestone-header-constants": "error",
      "chart-space/no-px-per-day-date-math": "error",
      "chart-space/no-chart-get-bounding-client-rect": "error",
      "chart-space/no-konva-get-absolute-position": "error",
      "chart-space/no-dom-chart-header-height": "error",
      "chart-space/no-milestone-offset-y-math-outside-helper": "error",
    },
  },
  {
    files: ["src/features/summary-bar/**/*.{ts,tsx}"],
    plugins: {
      "chart-space": chartSpace,
    },
    rules: {
      "chart-space/no-scroll-x-math-outside-helper": "error",
      "chart-space/no-scroll-y-math-outside-helper": "error",
      "chart-space/no-ui-scale-for-coords": "error",
      "chart-space/no-read-css-scale": "error",
      "chart-space/no-header-height-literal": "error",
      "chart-space/no-milestone-header-constants": "error",
      "chart-space/no-px-per-day-date-math": "error",
      "chart-space/no-chart-get-bounding-client-rect": "error",
      "chart-space/no-konva-get-absolute-position": "error",
      "chart-space/no-dom-chart-header-height": "error",
      "chart-space/no-milestone-offset-y-math-outside-helper": "error",
    },
  },
  {
    files: ["src/features/lightning-line/**/*.{ts,tsx}"],
    plugins: {
      "chart-space": chartSpace,
    },
    rules: {
      "chart-space/no-scroll-x-math-outside-helper": "error",
      "chart-space/no-scroll-y-math-outside-helper": "error",
      "chart-space/no-ui-scale-for-coords": "error",
      "chart-space/no-read-css-scale": "error",
      "chart-space/no-header-height-literal": "error",
      "chart-space/no-milestone-header-constants": "error",
      "chart-space/no-px-per-day-date-math": "error",
      "chart-space/no-chart-get-bounding-client-rect": "error",
      "chart-space/no-konva-get-absolute-position": "error",
      "chart-space/no-dom-chart-header-height": "error",
      "chart-space/no-milestone-offset-y-math-outside-helper": "error",
    },
  },
  {
    files: ["src/features/dependency-line/**/*.{ts,tsx}"],
    plugins: {
      "chart-space": chartSpace,
    },
    rules: {
      "chart-space/no-scroll-x-math-outside-helper": "error",
      "chart-space/no-scroll-y-math-outside-helper": "error",
      "chart-space/no-ui-scale-for-coords": "error",
      "chart-space/no-read-css-scale": "error",
      "chart-space/no-header-height-literal": "error",
      "chart-space/no-milestone-header-constants": "error",
      "chart-space/no-px-per-day-date-math": "error",
      "chart-space/no-chart-get-bounding-client-rect": "error",
      "chart-space/no-konva-get-absolute-position": "error",
      "chart-space/no-dom-chart-header-height": "error",
      "chart-space/no-milestone-offset-y-math-outside-helper": "error",
    },
  },
  {
    files: ["src/features/row/**/*.{ts,tsx}"],
    plugins: {
      "chart-space": chartSpace,
    },
    rules: {
      "chart-space/no-scroll-y-math-outside-helper": "error",
    },
  },
  {
    files: ["src/features/sidebar/**/*.{ts,tsx}"],
    plugins: {
      "chart-space": chartSpace,
    },
    rules: {
      "chart-space/no-scroll-y-math-outside-helper": "error",
    },
  },
  {
    files: ["src/features/*/model/**/*.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: [
                "../hooks",
                "../hooks/**",
                "../components",
                "../components/**",
                "../operations",
                "../operations/**",
                "../../hooks",
                "../../hooks/**",
                "../../components",
                "../../components/**",
                "../../operations",
                "../../operations/**",
                "../../../hooks",
                "../../../hooks/**",
                "../../../components",
                "../../../components/**",
                "../../../operations",
                "../../../operations/**",
              ],
              message:
                "機能 model は hooks / components / operations（機能・共有）を import しない（internal-spec「段 8 の自動検査」）",
            },
            milestoneCrossFeatureImportPattern,
            speechBubbleCrossFeatureImportPattern,
            rowCrossFeatureImportPattern,
            barCrossFeatureImportPattern,
            sidebarCrossFeatureImportPattern,
            summaryBarCrossFeatureImportPattern,
            lightningLineCrossFeatureImportPattern,
            dependencyLineCrossFeatureImportPattern,
            filterCrossFeatureImportPattern,
            diffCrossFeatureImportPattern,
            exportCrossFeatureImportPattern,
            explainCrossFeatureImportPattern,
            mcpCrossFeatureImportPattern,
          ],
        },
      ],
    },
  },
  {
    files: ["src/features/*/hooks/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: [
                "../components",
                "../components/**",
                "../../components",
                "../../components/**",
                "../../../components",
                "../../../components/**",
              ],
              message:
                "機能 hooks は components を import しない（internal-spec「段 8 の自動検査」）",
            },
            milestoneCrossFeatureImportPattern,
            speechBubbleCrossFeatureImportPattern,
            rowCrossFeatureImportPattern,
            barCrossFeatureImportPattern,
            sidebarCrossFeatureImportPattern,
            summaryBarCrossFeatureImportPattern,
            lightningLineCrossFeatureImportPattern,
            dependencyLineCrossFeatureImportPattern,
            filterCrossFeatureImportPattern,
            diffCrossFeatureImportPattern,
            exportCrossFeatureImportPattern,
            explainCrossFeatureImportPattern,
            mcpCrossFeatureImportPattern,
          ],
        },
      ],
    },
  },
  {
    files: ["src/features/*/operations/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: [
                "../hooks",
                "../hooks/**",
                "../components",
                "../components/**",
                "../../hooks",
                "../../hooks/**",
                "../../components",
                "../../components/**",
                "../../../hooks",
                "../../../hooks/**",
                "../../../components",
                "../../../components/**",
              ],
              message:
                "機能 operations は hooks / components（機能・共有）を import しない（internal-spec「コードの境界」）",
            },
            milestoneCrossFeatureImportPattern,
            speechBubbleCrossFeatureImportPattern,
            rowCrossFeatureImportPattern,
            barCrossFeatureImportPattern,
            sidebarCrossFeatureImportPattern,
            summaryBarCrossFeatureImportPattern,
            lightningLineCrossFeatureImportPattern,
            dependencyLineCrossFeatureImportPattern,
            filterCrossFeatureImportPattern,
            diffCrossFeatureImportPattern,
            exportCrossFeatureImportPattern,
            explainCrossFeatureImportPattern,
            mcpCrossFeatureImportPattern,
          ],
        },
      ],
    },
  },
  {
    files: ["scripts/eslint-rules/speech-bubble/**/*.js"],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: "module",
      globals: globals.node,
    },
    rules: {
      ...js.configs.recommended.rules,
    },
  },
  {
    files: ["scripts/eslint-speech-bubble-guards.test.mjs"],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: "module",
      globals: globals.node,
    },
    rules: {
      ...js.configs.recommended.rules,
    },
  },
  {
    files: ["scripts/eslint-rules/chart-space/**/*.js"],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: "module",
      globals: globals.node,
    },
    rules: {
      ...js.configs.recommended.rules,
    },
  },
  {
    files: ["scripts/eslint-chart-space-guards.test.mjs"],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: "module",
      globals: globals.node,
    },
    rules: {
      ...js.configs.recommended.rules,
    },
  },
  {
    files: [
      "src/shared/chart-space/**/*.{ts,tsx}",
      "src/features/milestone/**/*.{ts,tsx}",
    ],
    plugins: {
      "chart-space": chartSpace,
    },
    rules: {
      "chart-space/no-scroll-x-math-outside-helper": "error",
      "chart-space/no-ui-scale-for-coords": "error",
      "chart-space/no-read-css-scale": "error",
      "chart-space/no-header-height-literal": "error",
      "chart-space/no-milestone-header-constants": "error",
      "chart-space/no-px-per-day-date-math": "error",
      "chart-space/no-chart-get-bounding-client-rect": "error",
      "chart-space/no-konva-get-absolute-position": "error",
      "chart-space/no-dom-chart-header-height": "error",
      "chart-space/no-milestone-offset-y-math-outside-helper": "error",
    },
  },
  {
    files: [
      "src/features/speech-bubble/model/bubbleSnapAnchor.ts",
      "src/features/speech-bubble/model/chartBubbleRetarget.ts",
      "src/features/speech-bubble/components/ChartBubbleRetargetChrome.tsx",
      "src/features/speech-bubble/components/SidebarBubbles.tsx",
      "src/features/speech-bubble/operations/speechBubbleAddMenu.ts",
    ],
    plugins: {
      "speech-bubble": speechBubble,
    },
    rules: {
      "speech-bubble/no-snap-kind-branch": "error",
    },
  },
  {
    files: [
      "src/features/speech-bubble/model/bubbleLayout.ts",
      "src/features/speech-bubble/model/chartLinkBubbleLayout.ts",
      "src/features/speech-bubble/model/chartMilestoneBubbleLayout.ts",
      "src/features/speech-bubble/model/chartBarBubbleLayout.ts",
      "src/features/speech-bubble/model/chartBubbleRetarget.ts",
      "src/features/speech-bubble/components/ChartMilestoneBubbles.tsx",
      "src/features/speech-bubble/components/ChartBarBubbles.tsx",
      "src/features/speech-bubble/components/ChartLinkBubbles.tsx",
    ],
    plugins: {
      "chart-space": chartSpace,
    },
    rules: {
      "chart-space/no-scroll-x-math-outside-helper": "error",
      "chart-space/no-scroll-y-math-outside-helper": "error",
      "chart-space/no-px-per-day-date-math": "error",
    },
  },
  {
    files: [
      "src/features/speech-bubble/model/chartBarBubbleLayout.ts",
      "src/features/speech-bubble/components/ChartBubbleRetargetChrome.tsx",
      "src/features/speech-bubble/hooks/useChartBubbleRetargetDrag.ts",
      "src/features/speech-bubble/hooks/useSidebarBubbleRetarget.ts",
    ],
    plugins: {
      "chart-space": chartSpace,
    },
    rules: {
      "chart-space/no-chart-get-bounding-client-rect": "error",
    },
  },
  {
    files: ["src/App.tsx"],
    plugins: {
      "speech-bubble": speechBubble,
    },
    rules: {
      "speech-bubble/no-scroll-x-math-outside-helper": "error",
    },
  },
  {
    files: [
      "src/features/speech-bubble/components/SpeechBubbleBox.tsx",
      "src/features/speech-bubble/components/SidebarBubbles.tsx",
      "src/features/speech-bubble/components/SpeechBubbleLayer.tsx",
      "src/features/speech-bubble/components/SpeechBubblePaintedBoxes.tsx",
    ],
    plugins: {
      "speech-bubble": speechBubble,
    },
    rules: {
      "speech-bubble/no-fill-on-body": "error",
    },
  },
);

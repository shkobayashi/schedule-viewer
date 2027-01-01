import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, it } from "node:test";
import { ESLint, RuleTester } from "eslint";
import tseslint from "typescript-eslint";
import noScrollXMathOutsideHelper from "./eslint-rules/chart-space/no-scroll-x-math-outside-helper.js";
import noScrollYMathOutsideHelper from "./eslint-rules/chart-space/no-scroll-y-math-outside-helper.js";
import noUiScaleForCoords from "./eslint-rules/chart-space/no-ui-scale-for-coords.js";
import noReadCssScale from "./eslint-rules/chart-space/no-read-css-scale.js";
import noHeaderHeightLiteral from "./eslint-rules/chart-space/no-header-height-literal.js";
import noMilestoneHeaderConstants from "./eslint-rules/chart-space/no-milestone-header-constants.js";
import noPxPerDayDateMath from "./eslint-rules/chart-space/no-px-per-day-date-math.js";
import noChartGetBoundingClientRect from "./eslint-rules/chart-space/no-chart-get-bounding-client-rect.js";
import noKonvaGetAbsolutePosition from "./eslint-rules/chart-space/no-konva-get-absolute-position.js";
import noDomChartHeaderHeight from "./eslint-rules/chart-space/no-dom-chart-header-height.js";
import noMilestoneOffsetYMathOutsideHelper from "./eslint-rules/chart-space/no-milestone-offset-y-math-outside-helper.js";

const repoRootResolved = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);

const ruleTester = new RuleTester({
  languageOptions: {
    parser: tseslint.parser,
    parserOptions: {
      ecmaVersion: 2022,
      sourceType: "module",
      ecmaFeatures: { jsx: true },
    },
  },
});

const milestoneBandFile = "src/features/milestone/components/MilestoneBand.tsx";
const chartDomOverlayFile = "src/shared/chart-space/components/ChartDomOverlay.tsx";
const chartScrollMapFile = "src/shared/chart-space/model/chartScrollMap.ts";
const chartScrollFile = "src/shared/chart-space/model/chartScroll.ts";
const chartDateScaleFile = "src/shared/chart-space/model/chartDateScale.ts";
const milestoneFieldFile = "src/features/milestone/components/MilestoneField.tsx";
const milestoneHoverOverlayFile =
  "src/features/milestone/components/MilestoneHoverOverlay.tsx";
const lockKonvaFile = "src/shared/chart-space/components/lockKonvaDragAxis.ts";
const milestoneBandLayoutFile =
  "src/features/milestone/model/milestoneBandLayout.ts";
const timelineFile = "src/app/layout/Timeline.tsx";
const chartBarBubbleLayoutFile =
  "src/features/speech-bubble/model/chartBarBubbleLayout.ts";
const bubbleLayoutFile = "src/features/speech-bubble/model/bubbleLayout.ts";
const chartBarBubblesFile =
  "src/features/speech-bubble/components/ChartBarBubbles.tsx";
const chartVerticalMapFile =
  "src/shared/chart-space/model/chartVerticalMap.ts";
const chartBubbleViewportFile =
  "src/features/speech-bubble/model/chartBubbleViewport.ts";
const chartBarBubbleLayoutTestFile =
  "src/features/speech-bubble/model/chartBarBubbleLayout.test.ts";
const speechBubbleChartSpaceGuardFiles = [
  bubbleLayoutFile,
  chartBarBubbleLayoutFile,
  "src/features/speech-bubble/model/chartLinkBubbleLayout.ts",
  "src/features/speech-bubble/model/chartMilestoneBubbleLayout.ts",
  "src/features/speech-bubble/model/chartBubbleRetarget.ts",
  "src/features/speech-bubble/components/ChartMilestoneBubbles.tsx",
  "src/features/speech-bubble/components/ChartBarBubbles.tsx",
  "src/features/speech-bubble/components/ChartLinkBubbles.tsx",
];

const appTsxFile = "src/app/App.tsx";
const stickyRowsFile = "src/features/row/model/stickyRows.ts";
const stickyRowsTestFile = "src/features/row/model/stickyRows.test.ts";
const sidebarFile = "src/features/sidebar/components/Sidebar.tsx";
const sidebarVisibleRowsFile = "src/features/sidebar/model/visibleRows.ts";
const sidebarVisibleRowsTestFile =
  "src/features/sidebar/model/visibleRows.test.ts";
const timelineChartBodyStageFile =
  "src/app/layout/timeline/TimelineChartBodyStage.tsx";
const barUseTimelineBarResizeFile =
  "src/features/bar/hooks/useTimelineBarResize.ts";
const barDragDatesFile = "src/features/bar/model/dragDates.ts";
const barDragDatesTestFile = "src/features/bar/model/dragDates.test.ts";
const summaryBarSummaryFile = "src/features/summary-bar/model/summary.ts";
const summaryBarSummaryTestFile =
  "src/features/summary-bar/model/summary.test.ts";
const lightningLinePolylineFile =
  "src/features/lightning-line/model/lightningPolyline.ts";
const dependencyLineHtmlFile =
  "src/features/dependency-line/model/htmlDependencyLine.ts";

const barProductionTargets = [
  "src/features/bar/components/TimelineBarResizeHandlePair.tsx",
  "src/features/bar/components/timelineBarResizeHit.ts",
  "src/features/bar/components/TimelineDragDateLabels.tsx",
  "src/features/bar/components/TimelineResizeHandles.tsx",
  "src/features/bar/components/TimelineTaskBar.tsx",
  barUseTimelineBarResizeFile,
  "src/features/bar/hooks/useTimelineDragDates.ts",
  "src/features/bar/hooks/useTimelineTaskBarMove.ts",
  barDragDatesFile,
  "src/features/bar/model/excelBar.ts",
  "src/features/bar/model/taskBarLayout.ts",
  "src/features/bar/model/timelineBarResize.ts",
  "src/features/bar/model/timelineDragCommit.ts",
  "src/features/bar/model/timelineDragDateChipMetrics.ts",
  "src/features/bar/model/timelineDragDatePreviews.ts",
  "src/features/bar/model/timelineVisibleBarObstacles.ts",
];

describe("chart-space eslint rules (RuleTester)", () => {
  ruleTester.run(
    "no-milestone-offset-y-math-outside-helper",
    noMilestoneOffsetYMathOutsideHelper,
    {
      valid: [
        {
          code: "milestoneGroupLocalYToBandStageY(localY, block.offsetY);",
          filename: milestoneHoverOverlayFile,
        },
        {
          code: "offsetY += height;",
          filename: milestoneBandLayoutFile,
        },
      ],
      invalid: [
        {
          code: "const y = block.offsetY + lane * milestoneLaneHeight;",
          filename: milestoneHoverOverlayFile,
          errors: [{ messageId: "forbidden" }],
        },
        {
          code: "const oy = block.offsetY; const y = oy + 1;",
          filename: milestoneHoverOverlayFile,
          errors: [{ messageId: "forbidden" }],
        },
        {
          code: "const oy = offsetY; oy += 1;",
          filename: milestoneHoverOverlayFile,
          errors: [{ messageId: "forbidden" }],
        },
      ],
    },
  );

  ruleTester.run("no-scroll-y-math-outside-helper", noScrollYMathOutsideHelper, {
    valid: [
      {
        code: "contentYToViewportY(contentY, scrollY);",
        filename: chartVerticalMapFile,
      },
      {
        code: "contentYToViewportY(row.y, scrollY);",
        filename: bubbleLayoutFile,
      },
      {
        code: "viewportYToContentY(viewY, scrollY);",
        filename: bubbleLayoutFile,
      },
      {
        code: "const o = { scrollY: params.scrollY };",
        filename: bubbleLayoutFile,
      },
      {
        code: "const o = { scrollY };",
        filename: bubbleLayoutFile,
      },
      {
        code: "const o = { scrollY: options.scrollY ?? 0 };",
        filename: bubbleLayoutFile,
      },
      {
        code: "foo(scrollY);",
        filename: bubbleLayoutFile,
      },
      {
        code: "foo(scrollY ?? 0);",
        filename: bubbleLayoutFile,
      },
      {
        code: "contentYToViewportY(row.y, scrollY ?? 0);",
        filename: bubbleLayoutFile,
      },
      {
        code: "useMemo(() => 0, [scrollY]);",
        filename: bubbleLayoutFile,
      },
      {
        code: "useCallback(() => 0, [scrollY]);",
        filename: bubbleLayoutFile,
      },
      {
        code: "useEffect(() => {}, [scrollY]);",
        filename: bubbleLayoutFile,
      },
      {
        code: "function f(params: { scrollY: number }) { const { scrollY } = params; return contentYToViewportY(1, scrollY); }",
        filename: bubbleLayoutFile,
      },
      {
        code: "function ChartBarBubbles({ scrollY }: { scrollY: number }) { return contentYToViewportY(1, scrollY); }",
        filename: chartBarBubblesFile,
      },
      {
        code: "const el = <Foo scrollY={scrollY} />;",
        filename: chartBarBubblesFile,
      },
    ],
    invalid: [
      {
        code: "const a = row.y - scrollY;",
        filename: bubbleLayoutFile,
        errors: [{ messageId: "forbidden" }],
      },
      {
        code: "const sy = scrollY; const a = y - sy;",
        filename: bubbleLayoutFile,
        errors: [{ messageId: "forbidden" }],
      },
      {
        code: "const a = row.y - env.scrollY;",
        filename: chartBarBubbleLayoutFile,
        errors: [{ messageId: "forbidden" }],
      },
      {
        code: "y += scrollY;",
        filename: bubbleLayoutFile,
        errors: [{ messageId: "forbidden" }],
      },
      {
        code: "y -= scrollY;",
        filename: bubbleLayoutFile,
        errors: [{ messageId: "forbidden" }],
      },
      {
        code: "function f({ scrollY: sy }) { return y - sy; }",
        filename: bubbleLayoutFile,
        errors: [{ messageId: "forbidden" }],
      },
      {
        code: "const sy = scrollY as number; const a = y - sy;",
        filename: bubbleLayoutFile,
        errors: [{ messageId: "forbidden" }],
      },
      {
        code: "const a = y - env['scrollY'];",
        filename: bubbleLayoutFile,
        errors: [{ messageId: "forbidden" }],
      },
      {
        code: "((a,b)=>a-b).bind(null)(y, scrollY);",
        filename: bubbleLayoutFile,
        errors: [{ messageId: "forbidden" }],
      },
      {
        code: "const a = scrollY ?? other;",
        filename: bubbleLayoutFile,
        errors: [{ messageId: "forbidden" }],
      },
      {
        code: "const a = (scrollY ?? 0) + 1;",
        filename: bubbleLayoutFile,
        errors: [{ messageId: "forbidden" }],
      },
      {
        code: "useMemo(() => 0, [scrollY + 1]);",
        filename: bubbleLayoutFile,
        errors: [{ messageId: "forbidden" }],
      },
    ],
  });

  ruleTester.run("no-scroll-x-math-outside-helper", noScrollXMathOutsideHelper, {
    valid: [
      {
        code: "contentXToViewportX(x, scrollX);",
        filename: chartDomOverlayFile,
      },
      {
        code: "const a = x + scrollX;",
        filename: chartScrollMapFile,
      },
      {
        code: "const viewRight = scrollX + chartWidth;",
        filename: chartScrollFile,
      },
    ],
    invalid: [
      {
        code: "const viewRight = scrollX + chartWidth;",
        filename: milestoneBandFile,
        errors: [{ messageId: "forbidden" }],
      },
      {
        code: "const a = x + scrollX;",
        filename: milestoneBandFile,
        errors: [{ messageId: "forbidden" }],
      },
      {
        code: "const scrollX = 0; const sx = scrollX; const a = x - sx;",
        filename: milestoneBandFile,
        errors: [{ messageId: "forbidden" }],
      },
      {
        code: "const sx = space.scrollX; const a = x + sx;",
        filename: milestoneBandFile,
        errors: [{ messageId: "forbidden" }],
      },
    ],
  });

  ruleTester.run("no-ui-scale-for-coords", noUiScaleForCoords, {
    valid: [
      {
        code: "const headerHeight = scaledChartHeaderHeight(uiScale);",
        filename: chartDateScaleFile,
      },
    ],
    invalid: [
      {
        code: "const h = uiScale * 40;",
        filename: milestoneBandFile,
        errors: [{ messageId: "forbidden" }],
      },
      {
        code: 'const scale = space["uiScale"]; const h = scale * 2;',
        filename: milestoneBandFile,
        errors: [{ messageId: "forbidden" }],
      },
    ],
  });

  ruleTester.run("no-read-css-scale", noReadCssScale, {
    valid: [
      {
        code: 'const scale = space.uiScale;',
        filename: chartDomOverlayFile,
      },
    ],
    invalid: [
      {
        code: 'el.style.getPropertyValue("--s");',
        filename: milestoneBandFile,
        errors: [{ messageId: "forbidden" }],
      },
    ],
  });

  ruleTester.run("no-header-height-literal", noHeaderHeightLiteral, {
    valid: [
      {
        code: "if (x > width + margin) return null;",
        filename: milestoneBandFile,
      },
      {
        code: "export const CHART_HEADER_HEIGHT = 40;",
        filename: "src/shared/chart-space/model/chartLayoutTokens.ts",
      },
    ],
    invalid: [
      {
        code: "const top = 40 + bandY;",
        filename: milestoneBandFile,
        errors: [{ messageId: "forbidden" }],
      },
      {
        code: "const top = bandY + 48;",
        filename: milestoneBandFile,
        errors: [{ messageId: "forbidden" }],
      },
      {
        code: "const top = centerY + 40;",
        filename: milestoneBandFile,
        errors: [{ messageId: "forbidden" }],
      },
      {
        code: "const h = 40;",
        filename: milestoneBandFile,
        errors: [{ messageId: "forbidden" }],
      },
      {
        code: "const h = 48;",
        filename: milestoneBandFile,
        errors: [{ messageId: "forbidden" }],
      },
      {
        code: "if (x > width + 40) return null;",
        filename: milestoneBandFile,
        errors: [{ messageId: "forbidden" }],
      },
      {
        code: "const h = 40; const top = bandY + h;",
        filename: milestoneBandFile,
        errors: [{ messageId: "forbidden" }],
      },
      {
        code: "const h = 48; const top = h + bandY;",
        filename: milestoneBandFile,
        errors: [{ messageId: "forbidden" }],
      },
      {
        code: "let h = 0; h = 40; const top = bandY + h;",
        filename: milestoneBandFile,
        errors: [{ messageId: "forbidden" }],
      },
    ],
  });

  ruleTester.run("no-milestone-header-constants", noMilestoneHeaderConstants, {
    valid: [
      {
        code: "export const CHART_HEADER_HEIGHT = 40;",
        filename: "src/shared/chart-space/model/chartLayoutTokens.ts",
      },
    ],
    invalid: [
      {
        code: "const y = bandY + CHART_HEADER_HEIGHT;",
        filename: milestoneBandLayoutFile,
        errors: [{ messageId: "forbidden" }],
      },
      {
        code: "const h = CHART_HEADER_HEIGHT; const y = bandY + h;",
        filename: milestoneBandLayoutFile,
        errors: [
          { messageId: "forbidden" },
          { messageId: "forbidden" },
        ],
      },
    ],
  });

  ruleTester.run("no-px-per-day-date-math", noPxPerDayDateMath, {
    valid: [
      {
        code: "const dayWidth = Math.max(pxPerDay, 0.5);",
        filename: milestoneBandLayoutFile,
      },
      {
        code: "dateToContentX(ORIGIN, date, pxPerDay);",
        filename: milestoneBandLayoutFile,
      },
      {
        code: "chartPxToDays(diamondSize / 2, pxPerDay);",
        filename: milestoneBandLayoutFile,
      },
    ],
    invalid: [
      {
        code: "const x = day * pxPerDay;",
        filename: milestoneBandLayoutFile,
        errors: [{ messageId: "multiply" }],
      },
      {
        code: "const d = Math.round(deltaPx / pxPerDay);",
        filename: milestoneBandLayoutFile,
        errors: [{ messageId: "divide" }],
      },
      {
        code: "const dayWidth = pxPerDay; const d = deltaPx / dayWidth;",
        filename: milestoneBandLayoutFile,
        errors: [{ messageId: "divide" }],
      },
      {
        code: "const w = space.pxPerDay; const x = day * w;",
        filename: milestoneBandLayoutFile,
        errors: [{ messageId: "multiply" }],
      },
      {
        code: "const half = pxPerDay / 2;",
        filename: milestoneBandLayoutFile,
        errors: [{ messageId: "divide" }],
      },
      {
        code: "const w = pxPerDay + 0; const d = deltaPx / w;",
        filename: milestoneBandLayoutFile,
        errors: [{ messageId: "divide" }],
      },
    ],
  });

  ruleTester.run("no-chart-get-bounding-client-rect", noChartGetBoundingClientRect, {
    valid: [
      {
        code: "const r = list.getBoundingClientRect();",
        filename: milestoneFieldFile,
      },
    ],
    invalid: [
      {
        code: "const r = stage.container().getBoundingClientRect();",
        filename: milestoneBandFile,
        errors: [{ messageId: "forbidden" }],
      },
      {
        code: "const readRect = stage.container().getBoundingClientRect.bind(stage.container());",
        filename: milestoneBandFile,
        errors: [{ messageId: "forbidden" }],
      },
      {
        code: "let readRect = () => null; readRect = stage.container().getBoundingClientRect.bind(stage.container());",
        filename: milestoneBandFile,
        errors: [{ messageId: "forbidden" }],
      },
      {
        code: "const r = stage.container()['getBoundingClientRect']();",
        filename: milestoneBandFile,
        errors: [{ messageId: "forbidden" }],
      },
      {
        code: "const r = stage.container()[`getBoundingClientRect`]();",
        filename: milestoneBandFile,
        errors: [{ messageId: "forbidden" }],
      },
    ],
  });

  ruleTester.run("no-konva-get-absolute-position", noKonvaGetAbsolutePosition, {
    valid: [
      {
        code: "return { x: pos.x, y: node.getAbsolutePosition().y };",
        filename: lockKonvaFile,
      },
    ],
    invalid: [
      {
        code: "const p = node.getAbsolutePosition();",
        filename: milestoneBandFile,
        errors: [{ messageId: "forbidden" }],
      },
      {
        code: "const readAbs = node.getAbsolutePosition;",
        filename: milestoneBandFile,
        errors: [{ messageId: "forbidden" }],
      },
      {
        code: "const readAbs = node.getAbsolutePosition.bind(node);",
        filename: milestoneBandFile,
        errors: [{ messageId: "forbidden" }],
      },
      {
        code: "const p = node['getAbsolutePosition']();",
        filename: milestoneBandFile,
        errors: [{ messageId: "forbidden" }],
      },
    ],
  });

  ruleTester.run("no-dom-chart-header-height", noDomChartHeaderHeight, {
    valid: [
      {
        code: "const h = window.innerHeight - labelTop;",
        filename: milestoneHoverOverlayFile,
      },
      {
        code: "const h = space.headerHeight + hover.labelTopY;",
        filename: milestoneHoverOverlayFile,
      },
    ],
    invalid: [
      {
        code: 'style.getPropertyValue("--chart-header-height");',
        filename: milestoneBandFile,
        errors: [{ messageId: "forbidden" }],
      },
    ],
  });
});

describe("chart-space eslint rules (eslint.config.js file globs)", () => {
  const eslint = new ESLint({ cwd: repoRootResolved });

  /**
   * @param {Awaited<ReturnType<ESLint["lintText"]>>} results
   * @param {string} ruleId
   */
  function ruleErrors(results, ruleId) {
    return results.flatMap((r) =>
      r.messages.filter((m) => m.ruleId === ruleId),
    );
  }

  /** @param {Awaited<ReturnType<ESLint["lintText"]>>} results */
  function allChartSpaceErrors(results) {
    return results.flatMap((r) =>
      r.messages.filter((m) => m.ruleId?.startsWith("chart-space/")),
    );
  }

  /**
   * @param {string} rel
   */
  async function assertProductionFileZeroChartSpaceErrors(rel) {
    const abs = path.join(repoRootResolved, rel);
    const source = readFileSync(abs, "utf8");
    const results = await eslint.lintText(source, { filePath: abs });
    assert.equal(
      allChartSpaceErrors(results).length,
      0,
      `${rel}: ${allChartSpaceErrors(results).map((e) => e.message).join("; ")}`,
    );
  }

  it("runs scroll rule on milestone band production file", async () => {
    const results = await eslint.lintText("const a = x + scrollX;", {
      filePath: path.join(repoRootResolved, milestoneBandFile),
    });
    assert.ok(
      ruleErrors(results, "chart-space/no-scroll-x-math-outside-helper").length >=
        1,
    );
  });

  it("does not run scroll rule on Timeline.tsx", async () => {
    const results = await eslint.lintText("const a = x + scrollX;", {
      filePath: path.join(repoRootResolved, timelineFile),
    });
    assert.equal(
      ruleErrors(results, "chart-space/no-scroll-x-math-outside-helper").length,
      0,
    );
  });

  it("does not run chart-space scroll-y rule on Timeline.tsx", async () => {
    const results = await eslint.lintText("const a = y - scrollY;", {
      filePath: path.join(repoRootResolved, timelineFile),
    });
    assert.equal(
      ruleErrors(results, "chart-space/no-scroll-y-math-outside-helper").length,
      0,
    );
  });

  it("runs chart-space scroll-y rule on src/features/row/model/stickyRows.ts", async () => {
    const results = await eslint.lintText("const a = y - scrollY;", {
      filePath: path.join(repoRootResolved, stickyRowsFile),
    });
    assert.ok(
      ruleErrors(results, "chart-space/no-scroll-y-math-outside-helper").length >=
        1,
    );
  });

  it("does not run chart-space scroll-y rule on src/features/row/model/stickyRows.test.ts", async () => {
    const results = await eslint.lintText("const a = y - scrollY;", {
      filePath: path.join(repoRootResolved, stickyRowsTestFile),
    });
    assert.equal(
      ruleErrors(results, "chart-space/no-scroll-y-math-outside-helper").length,
      0,
    );
  });

  it("runs chart-space scroll-y rule on src/features/sidebar/components/Sidebar.tsx", async () => {
    const results = await eslint.lintText("const a = y - scrollY;", {
      filePath: path.join(repoRootResolved, sidebarFile),
    });
    assert.ok(
      ruleErrors(results, "chart-space/no-scroll-y-math-outside-helper").length >=
        1,
    );
  });

  it("runs chart-space scroll-y rule on src/features/sidebar/model/visibleRows.ts", async () => {
    const results = await eslint.lintText("const a = y - scrollY;", {
      filePath: path.join(repoRootResolved, sidebarVisibleRowsFile),
    });
    assert.ok(
      ruleErrors(results, "chart-space/no-scroll-y-math-outside-helper").length >=
        1,
    );
  });

  it("does not run chart-space scroll-y rule on src/features/sidebar/model/visibleRows.test.ts", async () => {
    const results = await eslint.lintText("const a = y - scrollY;", {
      filePath: path.join(repoRootResolved, sidebarVisibleRowsTestFile),
    });
    assert.equal(
      ruleErrors(results, "chart-space/no-scroll-y-math-outside-helper").length,
      0,
    );
  });

  it(
    "does not run chart-space scroll-y rule on src/app/layout/timeline/TimelineChartBodyStage.tsx",
    async () => {
      const results = await eslint.lintText("const a = y - scrollY;", {
        filePath: path.join(repoRootResolved, timelineChartBodyStageFile),
      });
      assert.equal(
        ruleErrors(results, "chart-space/no-scroll-y-math-outside-helper")
          .length,
        0,
      );
    },
  );

  for (const rel of speechBubbleChartSpaceGuardFiles) {
    it(`runs chart-space scroll-y rule on ${rel}`, async () => {
      const filePath = path.join(repoRootResolved, rel);
      const scrollYResults = await eslint.lintText("const a = y - scrollY;", {
        filePath,
      });
      assert.ok(
        ruleErrors(scrollYResults, "chart-space/no-scroll-y-math-outside-helper")
          .length >= 1,
      );
    });
  }

  async function assertGetBoundingClientRectRuleOn(rel) {
    const filePath = path.join(repoRootResolved, rel);
    const results = await eslint.lintText("const r = stage.getBoundingClientRect();", {
      filePath,
    });
    assert.ok(
      ruleErrors(results, "chart-space/no-chart-get-bounding-client-rect").length >= 1,
    );
  }

  it("runs chart-space getBoundingClientRect rule on src/features/speech-bubble/model/chartBarBubbleLayout.ts", async () => {
    await assertGetBoundingClientRectRuleOn(chartBarBubbleLayoutFile);
  });

  it("runs chart-space getBoundingClientRect rule on src/features/speech-bubble/components/ChartBubbleRetargetChrome.tsx", async () => {
    await assertGetBoundingClientRectRuleOn(
      "src/features/speech-bubble/components/ChartBubbleRetargetChrome.tsx",
    );
  });

  it("runs chart-space getBoundingClientRect rule on src/features/speech-bubble/hooks/useChartBubbleRetargetDrag.ts", async () => {
    await assertGetBoundingClientRectRuleOn(
      "src/features/speech-bubble/hooks/useChartBubbleRetargetDrag.ts",
    );
  });

  it("runs chart-space getBoundingClientRect rule on src/features/speech-bubble/hooks/useSidebarBubbleRetarget.ts", async () => {
    await assertGetBoundingClientRectRuleOn(
      "src/features/speech-bubble/hooks/useSidebarBubbleRetarget.ts",
    );
  });

  it("does not run chart-space getBoundingClientRect rule on src/app/App.tsx", async () => {
    const results = await eslint.lintText("const r = stage.getBoundingClientRect();", {
      filePath: path.join(repoRootResolved, appTsxFile),
    });
    assert.equal(
      ruleErrors(results, "chart-space/no-chart-get-bounding-client-rect").length,
      0,
    );
  });

  for (const rel of speechBubbleChartSpaceGuardFiles) {
    // feature: EDIT-24
    it(`runs chart-space scroll and px-per-day rules on ${rel}`, async () => {
      const filePath = path.join(repoRootResolved, rel);
      const scrollResults = await eslint.lintText("const a = x + scrollX;", {
        filePath,
      });
      assert.ok(
        ruleErrors(scrollResults, "chart-space/no-scroll-x-math-outside-helper")
          .length >= 1,
      );
      const pxResults = await eslint.lintText("const x = day * pxPerDay;", {
        filePath,
      });
      assert.ok(
        ruleErrors(pxResults, "chart-space/no-px-per-day-date-math").length >= 1,
      );
    });
  }

  // feature: EDIT-24
  it("does not run chart-space scroll rule on chartBubbleViewport.ts source", async () => {
    const viewportPath = path.join(repoRootResolved, chartBubbleViewportFile);
    const source = readFileSync(viewportPath, "utf8");
    const results = await eslint.lintText(source, { filePath: viewportPath });
    assert.equal(
      ruleErrors(results, "chart-space/no-scroll-x-math-outside-helper").length,
      0,
    );
  });

  // feature: EDIT-24
  it("does not run chart-space guards on speech-bubble layout test files", async () => {
    const results = await eslint.lintText("const a = x + scrollX;", {
      filePath: path.join(repoRootResolved, chartBarBubbleLayoutTestFile),
    });
    assert.equal(
      ruleErrors(results, "chart-space/no-scroll-x-math-outside-helper").length,
      0,
    );
    assert.equal(
      ruleErrors(results, "chart-space/no-px-per-day-date-math").length,
      0,
    );
  });

  // feature: EDIT-03
  it(
    "runs chart-space getAbsolutePosition rule on src/features/bar/hooks/useTimelineBarResize.ts",
    async () => {
      const filePath = path.join(repoRootResolved, barUseTimelineBarResizeFile);
      const snippetResults = await eslint.lintText(
        "const p = node.getAbsolutePosition();",
        { filePath },
      );
      assert.ok(
        ruleErrors(snippetResults, "chart-space/no-konva-get-absolute-position")
          .length >= 1,
      );
      await assertProductionFileZeroChartSpaceErrors(barUseTimelineBarResizeFile);
    },
  );

  // feature: VIEW-03
  it(
    "runs chart-space px-per-day rule on src/features/summary-bar/model/summary.ts",
    async () => {
      const filePath = path.join(repoRootResolved, summaryBarSummaryFile);
      const snippetResults = await eslint.lintText("const d = dx / pxPerDay;", {
        filePath,
      });
      assert.ok(
        ruleErrors(snippetResults, "chart-space/no-px-per-day-date-math")
          .length >= 1,
      );
      await assertProductionFileZeroChartSpaceErrors(summaryBarSummaryFile);
    },
  );

  // feature: VIEW-03
  it(
    "runs chart-space scroll-y rule on src/features/summary-bar/model/summary.ts",
    async () => {
      const filePath = path.join(repoRootResolved, summaryBarSummaryFile);
      const snippetResults = await eslint.lintText("const y = rowY - scrollY;", {
        filePath,
      });
      assert.ok(
        ruleErrors(snippetResults, "chart-space/no-scroll-y-math-outside-helper")
          .length >= 1,
      );
      await assertProductionFileZeroChartSpaceErrors(summaryBarSummaryFile);
    },
  );

  // feature: VIEW-07
  it(
    "runs chart-space scroll-y rule on src/features/lightning-line/model/lightningPolyline.ts",
    async () => {
      const filePath = path.join(repoRootResolved, lightningLinePolylineFile);
      const snippetResults = await eslint.lintText("const y = rowY - scrollY;", {
        filePath,
      });
      assert.ok(
        ruleErrors(snippetResults, "chart-space/no-scroll-y-math-outside-helper")
          .length >= 1,
      );
      await assertProductionFileZeroChartSpaceErrors(lightningLinePolylineFile);
    },
  );

  // feature: VIEW-08
  it(
    "runs chart-space scroll-y rule on src/features/dependency-line/model/htmlDependencyLine.ts",
    async () => {
      const filePath = path.join(repoRootResolved, dependencyLineHtmlFile);
      const snippetResults = await eslint.lintText("const y = rowY - scrollY;", {
        filePath,
      });
      assert.ok(
        ruleErrors(snippetResults, "chart-space/no-scroll-y-math-outside-helper")
          .length >= 1,
      );
      await assertProductionFileZeroChartSpaceErrors(dependencyLineHtmlFile);
    },
  );

  // feature: VIEW-03
  it(
    "does not run chart-space guards on src/features/summary-bar/model/summary.test.ts",
    async () => {
      const prodPath = path.join(repoRootResolved, summaryBarSummaryFile);
      const pxProd = await eslint.lintText("const d = dx / pxPerDay;", {
        filePath: prodPath,
      });
      assert.ok(
        ruleErrors(pxProd, "chart-space/no-px-per-day-date-math").length >= 1,
      );
      const scrollYProd = await eslint.lintText("const y = rowY - scrollY;", {
        filePath: prodPath,
      });
      assert.ok(
        ruleErrors(scrollYProd, "chart-space/no-scroll-y-math-outside-helper")
          .length >= 1,
      );

      const testPath = path.join(repoRootResolved, summaryBarSummaryTestFile);
      const pxTest = await eslint.lintText("const d = dx / pxPerDay;", {
        filePath: testPath,
      });
      assert.equal(
        ruleErrors(pxTest, "chart-space/no-px-per-day-date-math").length,
        0,
      );
      const scrollYTest = await eslint.lintText("const y = rowY - scrollY;", {
        filePath: testPath,
      });
      assert.equal(
        ruleErrors(scrollYTest, "chart-space/no-scroll-y-math-outside-helper")
          .length,
        0,
      );
    },
  );

  // feature: EDIT-02
  it("runs chart-space px-per-day rule on src/features/bar/model/dragDates.ts", async () => {
    const filePath = path.join(repoRootResolved, barDragDatesFile);
    const snippetResults = await eslint.lintText("const d = dx / pxPerDay;", {
      filePath,
    });
    assert.ok(
      ruleErrors(snippetResults, "chart-space/no-px-per-day-date-math").length >=
        1,
    );
    await assertProductionFileZeroChartSpaceErrors(barDragDatesFile);
  });

  // feature: EDIT-02
  it("runs chart-space scroll-y rule on src/features/bar/model/dragDates.ts", async () => {
    const filePath = path.join(repoRootResolved, barDragDatesFile);
    const snippetResults = await eslint.lintText("const y = rowY - scrollY;", {
      filePath,
    });
    assert.ok(
      ruleErrors(snippetResults, "chart-space/no-scroll-y-math-outside-helper")
        .length >= 1,
    );
    await assertProductionFileZeroChartSpaceErrors(barDragDatesFile);
  });

  // feature: EDIT-02
  it(
    "does not run chart-space guards on src/features/bar/model/dragDates.test.ts",
    async () => {
      const prodDragPath = path.join(repoRootResolved, barDragDatesFile);
      const pxProd = await eslint.lintText("const d = dx / pxPerDay;", {
        filePath: prodDragPath,
      });
      assert.ok(
        ruleErrors(pxProd, "chart-space/no-px-per-day-date-math").length >= 1,
      );
      const scrollYProd = await eslint.lintText("const y = rowY - scrollY;", {
        filePath: prodDragPath,
      });
      assert.ok(
        ruleErrors(scrollYProd, "chart-space/no-scroll-y-math-outside-helper")
          .length >= 1,
      );
      const resizePath = path.join(
        repoRootResolved,
        barUseTimelineBarResizeFile,
      );
      const absProd = await eslint.lintText(
        "const p = node.getAbsolutePosition();",
        { filePath: resizePath },
      );
      assert.ok(
        ruleErrors(absProd, "chart-space/no-konva-get-absolute-position")
          .length >= 1,
      );

      const testPath = path.join(repoRootResolved, barDragDatesTestFile);
      const pxTest = await eslint.lintText("const d = dx / pxPerDay;", {
        filePath: testPath,
      });
      assert.equal(
        ruleErrors(pxTest, "chart-space/no-px-per-day-date-math").length,
        0,
      );
      const scrollYTest = await eslint.lintText("const y = rowY - scrollY;", {
        filePath: testPath,
      });
      assert.equal(
        ruleErrors(scrollYTest, "chart-space/no-scroll-y-math-outside-helper")
          .length,
        0,
      );
      const absTest = await eslint.lintText(
        "const p = node.getAbsolutePosition();",
        { filePath: testPath },
      );
      assert.equal(
        ruleErrors(absTest, "chart-space/no-konva-get-absolute-position").length,
        0,
      );
    },
  );

  // feature: EDIT-02
  it("does not run chart-space bar rules on Timeline.tsx", async () => {
    const prodDragPath = path.join(repoRootResolved, barDragDatesFile);
    const pxProd = await eslint.lintText("const d = dx / pxPerDay;", {
      filePath: prodDragPath,
    });
    assert.ok(
      ruleErrors(pxProd, "chart-space/no-px-per-day-date-math").length >= 1,
    );

    const timelinePath = path.join(repoRootResolved, timelineFile);
    const pxTimeline = await eslint.lintText("const d = dx / pxPerDay;", {
      filePath: timelinePath,
    });
    assert.equal(
      ruleErrors(pxTimeline, "chart-space/no-px-per-day-date-math").length,
      0,
    );
    const scrollYTimeline = await eslint.lintText("const y = rowY - scrollY;", {
      filePath: timelinePath,
    });
    assert.equal(
      ruleErrors(scrollYTimeline, "chart-space/no-scroll-y-math-outside-helper")
        .length,
      0,
    );
    const absTimeline = await eslint.lintText(
      "const p = node.getAbsolutePosition();",
      { filePath: timelinePath },
    );
    assert.equal(
      ruleErrors(absTimeline, "chart-space/no-konva-get-absolute-position")
        .length,
      0,
    );
  });

  it("does not run chart-space guards on chart-space test files", async () => {
    const testPath = path.join(
      repoRootResolved,
      "src/shared/chart-space/model/chartScrollMap.test.ts",
    );
    const results = await eslint.lintText("const a = x + scrollX;", {
      filePath: testPath,
    });
    assert.equal(
      ruleErrors(results, "chart-space/no-scroll-x-math-outside-helper").length,
      0,
    );
  });

  const productionTargets = [
    milestoneBandFile,
    chartDomOverlayFile,
    milestoneBandLayoutFile,
    milestoneHoverOverlayFile,
    milestoneFieldFile,
    "src/shared/chart-space/components/ChartSpaceProvider.tsx",
    "src/features/milestone/model/milestoneHoverLabel.ts",
    ...speechBubbleChartSpaceGuardFiles,
    stickyRowsFile,
    sidebarFile,
    sidebarVisibleRowsFile,
    "src/features/row/model/rows.ts",
    "src/features/row/model/taskOrder.ts",
    "src/features/row/model/groupOrder.ts",
    "src/features/row/model/categoryOrder.ts",
    "src/features/row/model/outlineTaskOrder.ts",
    "src/features/row/model/reorderDragBlock.ts",
    "src/features/row/components/TimelineStickyParentRows.tsx",
    "src/features/row/hooks/useStickyRowLayout.ts",
    "src/features/row/hooks/useSidebarRowReorder.ts",
    ...barProductionTargets,
  ];

  it("current repository guard targets have zero chart-space rule errors", async () => {
    for (const rel of productionTargets) {
      const abs = path.join(repoRootResolved, rel);
      const source = readFileSync(abs, "utf8");
      const results = await eslint.lintText(source, { filePath: abs });
      const chartErrors = results.flatMap((r) =>
        r.messages.filter((m) => m.ruleId?.startsWith("chart-space/")),
      );
      assert.equal(
        chartErrors.length,
        0,
        `${rel}: ${chartErrors.map((e) => e.message).join("; ")}`,
      );
    }
  });
});
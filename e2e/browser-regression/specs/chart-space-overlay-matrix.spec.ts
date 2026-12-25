import { expect, test, type Page } from "playwright/test";
import fullRegressionSchedule from "../../../examples/regression/full.schedule.json" with {
  type: "json",
};
import {
  SPEECH_BUBBLE_DEFAULT_DX,
  SPEECH_BUBBLE_DEFAULT_DY,
  SPEECH_BUBBLE_DEFAULT_WIDTH,
} from "../../../src/features/speech-bubble/model/bubbles.ts";
import { daysBetween, fmtShort, parseDate } from "../../../src/model/dates.ts";
import { dragDateChipSize } from "../../../src/model/dragDates.ts";
import { timelineDragDateChipMetrics } from "../../../src/model/timelineDragDateChipMetrics.ts";
import chipNamesSchedule from "../fixtures/chart-space-milestone-chip-names.schedule.json" with {
  type: "json",
};
import { computeTimelineRange, taskBarWidthPx } from "../../../src/model/timeline.ts";
import {
  type ChartSpaceMatrixCell,
  type ChartSpaceMatrixTarget,
  CHART_SPACE_MATRIX_TARGETS,
  forEachChartSpaceMatrixCell,
} from "../helpers/chartSpaceMatrix.ts";
import {
  type ChartScreenRect,
  readBubbleTailAnchorClient,
  readDomScreenRect,
  readKonvaMilestoneDiamondScreenRect,
  readKonvaTaskBarScreenRect,
} from "../helpers/chartScreenRect.ts";
import {
  pointerOnMilestoneDiamond,
  readBarBoxForTask,
  requireKonva,
} from "../helpers/konvaUi.ts";
import {
  clickUndoOnce,
  cancelTaskBarDrag,
  dragFromClientPoint,
  selectTaskByName,
} from "../helpers/drag.ts";
import { wheelShiftHorizontalOnChart } from "../helpers/nav.ts";
import { ensureKonvaProbed } from "../helpers/probeSetup.ts";
import { readDisplayScaleFactor, setDisplayScale } from "../helpers/settings.ts";
import {
  bootNormalPage,
  dismissBlockingUi,
  fullSchedulePath,
  chartSpaceMilestoneMatrixSchedulePath,
  chartSpaceMilestoneChipNamesSchedulePath,
  openScheduleFile,
  readChartScrollXProbe,
  readHeaderGridSpacing,
  readMovableHeaderClientX,
  waitForFitToWidthSettled,
  waitForTitle,
} from "../helpers/session.ts";
import {
  CHART_LAYER_Z_INDEX_BAND_HOVER,
  forEachPlaygroundMilestoneMatrixCell,
  hoverTruncatedMilestoneLabel,
  isoDatePlusDays,
  expectedHoverOverlayScreenRect,
  expectedMilestoneDiamondScreenRect,
  scrollPlaygroundMilestoneAfter,
  preparePlaygroundMilestoneCell,
  ensurePlaygroundBandLabelTruncatedInLayout,
  readPlaygroundDayViewHorizontalMetrics,
  readPlaygroundKonvaMilestoneDiamondScreenRect,
  expectedMilestoneDateChipScreenRectForHover,
  expectedMilestoneDateChipScreenRectForDrag,
  hoverPlaygroundMilestoneDiamondForDateChip,
  holdPlaygroundMilestoneDiamondDragForDateChip,
  releasePlaygroundMilestoneDiamondDrag,
  milestoneDateChipDragDeltaPx,
  independentMilestoneDiamondTopBandStageY,
  independentMilestoneDateChipClampedTimelineLeft,
  independentMilestoneDateChipTypography,
  PLAYGROUND_TIMELINE_START,
  ensurePlaygroundMilestoneInView,
  scrollPlaygroundUntilMilestoneDateChipClamped,
  milestoneBandViewportX,
  readMilestoneDateChipDomScreenRect,
  expectMilestoneDateChipScreenEdgesMatch,
  pointerOnPlaygroundMilestoneDiamond,
  pointerOnPlaygroundMilestoneDiamondByBandGeometry,
  pointerOnPlaygroundMilestoneDiamondKonva,
} from "../helpers/chartSpaceMilestoneMatrix.ts";

const CHART_BAR_OVERLAY = ".chart-bar-bubbles-overlay";
const CHART_MILESTONE_OVERLAY = ".chart-milestone-bubbles-overlay";
const SCROLL_AFTER_MIN_DELTA = 48;
const DRAG_DELTA_X = 24;
const LAYOUT_BAR_HEIGHT = 20;

const REGRESSION_TIMELINE_RANGE = computeTimelineRange(
  fullRegressionSchedule.categories,
  fullRegressionSchedule.milestones,
  "2026-12-24",
);
const REGRESSION_TIMELINE_START = REGRESSION_TIMELINE_RANGE.timelineStart;

const MATRIX_BAR_TASK_DATES: Record<
  string,
  { id: string; start: string; end: string }
> = {
  調査: {
    id: "e1000001-0000-4000-8000-000000000001",
    start: "2026-04-01",
    end: "2026-04-03",
  },
  設計: {
    id: "e1000001-0000-4000-8000-000000000002",
    start: "2026-04-04",
    end: "2026-04-08",
  },
};

const KONVA_STAGE_COLLECTOR = `(() => {
  const globalKonva = window.Konva;
  if (globalKonva && globalKonva.stages && globalKonva.stages.length) {
    return globalKonva.stages;
  }
  const stages = [];
  for (const canvas of document.querySelectorAll("canvas")) {
    if (canvas.konvaStage) stages.push(canvas.konvaStage);
    const internal = canvas._canvas;
    const fromInternal = internal && (internal.getStage ? internal.getStage() : internal.stage);
    if (fromInternal) stages.push(fromInternal);
  }
  return stages;
})()`;

type TargetBubble = {
  bubbleId: string;
  attachSide: string;
  overlaySelector: string;
};

const targetBubbles = new Map<string, TargetBubble>();

function overlayForTarget(target: ChartSpaceMatrixTarget): string {
  return target.kind === "bar" ? CHART_BAR_OVERLAY : CHART_MILESTONE_OVERLAY;
}

function bubbleDomSelector(overlaySelector: string, bubbleId: string): string {
  return `${overlaySelector} .sidebar-bubble[data-bubble-id="${bubbleId}"]`;
}

function bubbleRootSelector(overlaySelector: string): string {
  return `${overlaySelector} .sidebar-bubble[data-bubble-id]`;
}

function inferAttachSide(
  anchor: { x: number; y: number },
  target: ChartScreenRect,
): string {
  if (anchor.x === target.right) return "right";
  if (anchor.x === target.left) return "left";
  if (anchor.y === target.top) return "top";
  if (anchor.y === target.bottom) return "bottom";
  throw new Error(
    `attach side not on milestone edge: anchor ${anchor.x},${anchor.y} target ${target.left},${target.top},${target.right},${target.bottom}`,
  );
}

async function readTargetScreenRect(
  page: Page,
  target: ChartSpaceMatrixTarget,
): Promise<ChartScreenRect> {
  if (target.kind === "bar") {
    return readKonvaTaskBarScreenRect(page, target.taskName);
  }
  return readKonvaMilestoneDiamondScreenRect(page, target.milestoneName);
}

function targetCenter(rect: ChartScreenRect): { x: number; y: number } {
  return {
    x: Math.round((rect.left + rect.right) / 2),
    y: Math.round((rect.top + rect.bottom) / 2),
  };
}

type DayViewHorizontalMetrics = {
  pxPerDay: number;
  scrollX: number;
  bodyStageLeft: number;
};

type DayViewHeaderColumnProbe = {
  lineViewportX: number;
  lineClientX: number;
  month: number;
  day: number;
};

async function readDayViewHeaderColumnProbe(page: Page): Promise<{
  dayColumns: DayViewHeaderColumnProbe[];
  bodyStageLeft: number;
}> {
  return page.evaluate((collector) => {
    let bodyStageLeft = 0;
    const dayColumns: DayViewHeaderColumnProbe[] = [];
    const stages = eval(collector) as Array<{
      container?: () => HTMLElement | null;
      find: (selector: string) => Array<{
        text?: () => string;
        x?: () => number;
      }>;
    }>;
    for (const stage of stages) {
      const container = stage.container?.();
      if (!(container instanceof HTMLElement)) continue;
      if (container.closest(".timeline-header")) {
        const stageRect = container.getBoundingClientRect();
        for (const node of stage.find("Text")) {
          const text = node.text?.() ?? "";
          const match = text.match(/^(\d+)\/(\d+)\s/);
          if (!match) continue;
          const lineViewportX = (node.x?.() ?? 0) - 2;
          dayColumns.push({
            lineViewportX,
            lineClientX: stageRect.left + lineViewportX,
            month: Number(match[1]),
            day: Number(match[2]),
          });
        }
      }
      if (container.closest(".timeline-body")) {
        bodyStageLeft = container.getBoundingClientRect().left;
      }
    }
    if (dayColumns.length < 2) {
      throw new Error("day view header columns unavailable");
    }
    dayColumns.sort((a, b) => a.lineClientX - b.lineClientX);
    return { dayColumns, bodyStageLeft };
  }, KONVA_STAGE_COLLECTOR);
}

function pxPerDayFromHeaderClientColumns(columns: DayViewHeaderColumnProbe[]): number {
  const clientDeltas: number[] = [];
  for (let index = 1; index < columns.length; index += 1) {
    const delta = columns[index].lineClientX - columns[index - 1].lineClientX;
    if (delta > 0) clientDeltas.push(delta);
  }
  if (clientDeltas.length === 0) {
    throw new Error("day view pxPerDay could not be read from header");
  }
  clientDeltas.sort((a, b) => a - b);
  return clientDeltas[Math.floor(clientDeltas.length / 2)]!;
}

function scrollXFromHeaderColumns(
  timelineStart: Date,
  pxPerDay: number,
  columns: DayViewHeaderColumnProbe[],
): number {
  let year = 2026;
  let previousDate: Date | null = null;
  const scrollCandidates: number[] = [];
  for (const column of columns) {
    let date = new Date(Date.UTC(year, column.month - 1, column.day));
    if (previousDate != null && date.getTime() <= previousDate.getTime()) {
      year += 1;
      date = new Date(Date.UTC(year, column.month - 1, column.day));
    }
    previousDate = date;
    const contentX = daysBetween(timelineStart, date) * pxPerDay;
    scrollCandidates.push(contentX - column.lineViewportX);
  }
  scrollCandidates.sort((a, b) => a - b);
  return scrollCandidates[Math.floor(scrollCandidates.length / 2)]!;
}

async function readDayViewHorizontalMetrics(
  page: Page,
  timelineStart: Date,
): Promise<DayViewHorizontalMetrics> {
  const probe = await readDayViewHeaderColumnProbe(page);
  const pxPerDayFromGrid = await readHeaderGridSpacing(page);
  const pxPerDayFromHeader = pxPerDayFromHeaderClientColumns(probe.dayColumns);
  const pxPerDay = pxPerDayFromGrid ?? pxPerDayFromHeader;
  const scrollX = scrollXFromHeaderColumns(
    timelineStart,
    pxPerDay,
    probe.dayColumns,
  );
  return { pxPerDay, scrollX, bodyStageLeft: probe.bodyStageLeft };
}

async function readChartTaskRowScreenRect(
  page: Page,
  taskId: string,
): Promise<ChartScreenRect> {
  const box = await page.evaluate((id) => {
    const body = document.querySelector(".timeline-body");
    if (!(body instanceof HTMLElement)) {
      throw new Error("timeline-body missing");
    }
    const rowEl = document.querySelector(`.sidebar-row.task[data-task-id="${id}"]`);
    if (!(rowEl instanceof HTMLElement)) {
      throw new Error(`matrix bar task row missing: ${id}`);
    }
    const raw = body.getAttribute("data-timeline-task-anchors");
    if (raw == null) {
      throw new Error("data-timeline-task-anchors missing");
    }
    const anchors = JSON.parse(raw) as Array<{ id: string; y: number }>;
    const anchor = anchors.find((entry) => entry.id === id);
    if (anchor == null) {
      throw new Error(`timeline live anchor missing: ${id}`);
    }
    const rowHeight = rowEl.getBoundingClientRect().height;
    const bodyRect = body.getBoundingClientRect();
    const rowCenterY = bodyRect.top + anchor.y;
    const top = rowCenterY - rowHeight / 2;
    const bottom = rowCenterY + rowHeight / 2;
    const rowBox = rowEl.getBoundingClientRect();
    return {
      left: rowBox.left,
      top,
      right: rowBox.right,
      bottom,
    };
  }, taskId);
  return toChartScreenRect(box);
}

function toChartScreenRect(box: {
  left: number;
  top: number;
  right: number;
  bottom: number;
}): ChartScreenRect {
  const left = Math.round(box.left);
  const top = Math.round(box.top);
  const right = Math.round(box.right);
  const bottom = Math.round(box.bottom);
  return {
    left,
    top,
    right,
    bottom,
    width: right - left,
    height: bottom - top,
  };
}

function matrixBarVerticalEdgesFromRow(
  rowRect: ChartScreenRect,
  uiScale: number,
): { top: number; bottom: number } {
  const barHeight = Math.round(LAYOUT_BAR_HEIGHT * uiScale);
  const rowCenterY = rowRect.top + rowRect.height / 2;
  const top = Math.round(rowCenterY - barHeight / 2);
  return { top, bottom: top + barHeight };
}

function expectedBarScreenRect(input: {
  timelineStart: Date;
  start: string;
  end: string;
  pxPerDay: number;
  scrollX: number;
  bodyStageLeft: number;
  rowRect: ChartScreenRect;
  verticalEdges: { top: number; bottom: number };
  uiScale: number;
  dragDeltaX: number;
}): ChartScreenRect {
  const top = input.verticalEdges.top;
  const bottom = input.verticalEdges.bottom;
  const startDate = parseDate(input.start);
  const dateToContentX = (d: Date) =>
    daysBetween(input.timelineStart, d) * input.pxPerDay;
  const contentLeft = dateToContentX(startDate);
  const barWidth = taskBarWidthPx(
    { start: input.start, end: input.end },
    dateToContentX,
    input.pxPerDay,
  );
  const viewportLeft = contentLeft - input.scrollX + input.dragDeltaX;
  const left = Math.round(input.bodyStageLeft + viewportLeft);
  const right = Math.round(left + barWidth);
  return {
    left,
    top,
    right,
    bottom,
    width: right - left,
    height: bottom - top,
  };
}

async function readExpectedBarScreenRect(
  page: Page,
  taskName: string,
  uiScale: number,
  dragDeltaX: number,
): Promise<ChartScreenRect> {
  const dates = MATRIX_BAR_TASK_DATES[taskName];
  if (dates == null) {
    throw new Error(`matrix bar task dates missing: ${taskName}`);
  }
  const metrics = await readDayViewHorizontalMetrics(page, REGRESSION_TIMELINE_START);
  const rowRect = await readChartTaskRowScreenRect(page, dates.id);
  const verticalEdges = matrixBarVerticalEdgesFromRow(rowRect, uiScale);
  return expectedBarScreenRect({
    timelineStart: REGRESSION_TIMELINE_START,
    start: dates.start,
    end: dates.end,
    pxPerDay: metrics.pxPerDay,
    scrollX: metrics.scrollX,
    bodyStageLeft: metrics.bodyStageLeft,
    rowRect,
    verticalEdges,
    uiScale,
    dragDeltaX,
  });
}

async function readMilestoneDiamondGeometricSize(
  page: Page,
  milestoneName: string,
): Promise<{ width: number; height: number; center: { x: number; y: number } }> {
  const geometry = await readMilestoneDiamondGeometryClientRect(page, milestoneName);
  return {
    width: geometry.width,
    height: geometry.height,
    center: {
      x: geometry.left + Math.floor((geometry.width - 1) / 2),
      y: geometry.top + Math.floor((geometry.height - 1) / 2),
    },
  };
}

async function readMilestoneDiamondGeometryClientRect(
  page: Page,
  milestoneName: string,
): Promise<{
  left: number;
  top: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
}> {
  return page.evaluate(
    ({ label, collector }) => {
      const stages = eval(collector) as Array<{
        container?: () => HTMLElement | null;
        find: (selector: string) => Array<{
          sides?: () => number;
          radius?: () => number;
          getAbsolutePosition?: () => { x: number; y: number };
          text?: () => string;
        }>;
      }>;
      for (const stage of stages) {
        const container = stage.container?.();
        if (!(container instanceof HTMLElement)) continue;
        if (!container.closest(".milestone-band")) continue;
        const stageRect = container.getBoundingClientRect();
        const diamonds = stage.find("RegularPolygon");
        const texts = stage.find("Text");
        const labelIndex = texts.findIndex((node) => {
          const text = node.text?.() ?? "";
          return text === label || text.includes(label);
        });
        if (labelIndex < 0) continue;
        const text = texts[labelIndex]!;
        const textPos = text.getAbsolutePosition?.() ?? { x: 0, y: 0 };
        let best: {
          dist: number;
          centerX: number;
          centerY: number;
          radius: number;
        } | null = null;
        for (const diamond of diamonds) {
          if ((diamond.sides?.() ?? 0) !== 4) continue;
          const pos = diamond.getAbsolutePosition?.() ?? { x: 0, y: 0 };
          const dist = Math.hypot(pos.x - textPos.x, pos.y - textPos.y);
          const radius = diamond.radius?.() ?? 0;
          const candidate = {
            dist,
            centerX: stageRect.left + pos.x,
            centerY: stageRect.top + pos.y,
            radius,
          };
          if (!best || candidate.dist < best.dist) best = candidate;
        }
        if (!best) continue;
        const left = Math.round(best.centerX - best.radius);
        const right = Math.round(best.centerX + best.radius);
        const top = Math.round(best.centerY - best.radius);
        const bottom = Math.round(best.centerY + best.radius);
        return {
          left,
          top,
          right,
          bottom,
          width: right - left,
          height: bottom - top,
        };
      }
      throw new Error(`Konva milestone diamond not found for ${label}`);
    },
    {
      label: milestoneName,
      collector: `(() => {
  const globalKonva = window.Konva;
  if (globalKonva && globalKonva.stages && globalKonva.stages.length) {
    return globalKonva.stages;
  }
  const stages = [];
  for (const canvas of document.querySelectorAll("canvas")) {
    if (canvas.konvaStage) stages.push(canvas.konvaStage);
    const internal = canvas._canvas;
    const fromInternal = internal && (internal.getStage ? internal.getStage() : internal.stage);
    if (fromInternal) stages.push(fromInternal);
  }
  return stages;
})()`,
    },
  );
}

async function readHorizontalScrollProbe(page: Page): Promise<number | null> {
  return (await readMovableHeaderClientX(page)) ?? (await readChartScrollXProbe(page));
}

async function ensureSpeechBubblesShown(page: Page): Promise<void> {
  const btn = page.locator(".toolbar-row-actions").getByRole("button", { name: "吹き出し" });
  const active = await btn.evaluate((el) => el.classList.contains("active"));
  if (!active) {
    await btn.click();
    await expect(btn).toHaveClass(/active/);
  }
}

async function waitForTargetBubbleDom(
  page: Page,
  bubble: TargetBubble,
  target?: ChartSpaceMatrixTarget,
): Promise<void> {
  let tries = 0;
  await expect
    .poll(
      async () => {
        const count = await page.locator(
          bubbleDomSelector(bubble.overlaySelector, bubble.bubbleId),
        ).count();
        if (count > 0) return count;
        if (target?.kind === "milestone") {
          if (tries % 4 === 3) {
            await wheelShiftHorizontalOnChart(page, tries % 2 === 0 ? 280 : -280);
          }
          const diamond = await pointerOnMilestoneDiamond(page, target.milestoneName);
          if (diamond) {
            await page.mouse.move(diamond.x, diamond.y);
            await page.mouse.click(diamond.x, diamond.y);
          }
        }
        tries += 1;
        return 0;
      },
      { timeout: 60_000 },
    )
    .toBeGreaterThan(0);
}

async function ensureChartBubbleOverlayVisible(
  page: Page,
  target: ChartSpaceMatrixTarget,
  bubble: TargetBubble,
): Promise<void> {
  if (
    (await page.locator(bubbleDomSelector(bubble.overlaySelector, bubble.bubbleId)).count()) >
    0
  ) {
    return;
  }
  await ensureDayViewToday(page, target);
  if (target.kind === "bar") {
    const row = page.locator(".sidebar-row.task", { hasText: target.taskName }).first();
    await row.scrollIntoViewIfNeeded();
    await row.dispatchEvent("click");
    await expect
      .poll(
        async () => {
          try {
            const rect = await readKonvaTaskBarScreenRect(page, target.taskName);
            return rect.width > 0 && rect.height > 0;
          } catch {
            return false;
          }
        },
        { timeout: 30_000 },
      )
      .toBe(true);
    const barRect = await readKonvaTaskBarScreenRect(page, target.taskName);
    const barCenter = targetCenter(barRect);
    await page.mouse.move(barCenter.x, barCenter.y);
    await page.mouse.click(barCenter.x, barCenter.y);
  } else {
    await expect
      .poll(async () => pointerOnMilestoneDiamond(page, target.milestoneName))
      .not.toBeNull();
    const diamond = await pointerOnMilestoneDiamond(page, target.milestoneName);
    if (!diamond) {
      throw new Error(`milestone diamond missing: ${target.milestoneName}`);
    }
    await page.mouse.move(diamond.x, diamond.y);
    await page.mouse.click(diamond.x, diamond.y);
  }
  await waitForTargetBubbleDom(page, bubble, target);
}

async function nudgeChartHorizontally(page: Page, steps: number): Promise<void> {
  await page.locator(".timeline-body").click({ force: true, timeout: 5_000 });
  const mod = process.platform === "darwin" ? "Meta" : "Control";
  for (let i = 0; i < steps; i += 1) {
    await page.keyboard.press(`${mod}+ArrowLeft`);
  }
}

async function scrollChartHorizontallyAfter(
  page: Page,
  target: ChartSpaceMatrixTarget,
  bubble: TargetBubble,
): Promise<void> {
  const targetBefore = await readTargetScreenRect(page, target);
  const scrollProbeBefore = await readHorizontalScrollProbe(page);
  await page.locator(".timeline-body").click({ force: true, timeout: 5_000 });
  const wheelDeltas = [400, -400, 250, -250, 600, -600] as const;
  let wheelAttempts = 0;
  await expect
    .poll(
      async () => {
        if (wheelAttempts % 4 === 3) {
          await nudgeChartHorizontally(page, 3);
        } else {
          const delta = wheelDeltas[wheelAttempts % wheelDeltas.length]!;
          await wheelShiftHorizontalOnChart(page, delta);
        }
        wheelAttempts += 1;
        if (
          (await page.locator(bubbleDomSelector(bubble.overlaySelector, bubble.bubbleId)).count()) ===
          0
        ) {
          return false;
        }
        let targetAfter: ChartScreenRect;
        try {
          targetAfter = await readTargetScreenRect(page, target);
        } catch {
          return false;
        }
        const targetShift = Math.abs(targetAfter.left - targetBefore.left);
        if (targetShift >= SCROLL_AFTER_MIN_DELTA) return true;
        if (scrollProbeBefore != null) {
          const scrollAfter = await readHorizontalScrollProbe(page);
          if (
            scrollAfter != null &&
            Math.abs(scrollAfter - scrollProbeBefore) >= SCROLL_AFTER_MIN_DELTA
          ) {
            return true;
          }
        }
        return false;
      },
      { timeout: 60_000 },
    )
    .toBe(true);
  await pollTargetVisible(page, target);
  await waitForTargetBubbleDom(page, bubble, target);
}

async function ensureDayViewToday(page: Page, target?: ChartSpaceMatrixTarget): Promise<void> {
  await page
    .getByRole("group", { name: "表示の切り替え" })
    .getByRole("button", { name: "日", exact: true })
    .click();
  await page.getByRole("button", { name: "今日" }).click();
  if (target?.kind === "bar") {
    await page
      .locator(".sidebar-row.task", { hasText: target.taskName })
      .first()
      .scrollIntoViewIfNeeded();
  }
}

async function pollTargetVisible(page: Page, target: ChartSpaceMatrixTarget): Promise<void> {
  await expect
    .poll(
      async () => {
        if (target.kind === "bar") {
          try {
            const rect = await readKonvaTaskBarScreenRect(page, target.taskName);
            return rect.width > 0 && rect.height > 0;
          } catch {
            return false;
          }
        }
        return (await pointerOnMilestoneDiamond(page, target.milestoneName)) != null;
      },
      { timeout: 15_000 },
    )
    .toBe(true);
}

async function addBarBubble(page: Page, taskName: string, expectedCount: number): Promise<void> {
  const bar = await readBarBoxForTask(page, taskName);
  await page.mouse.click(bar.right - 4, bar.centerY, { button: "right" });
  await page.locator(".context-menu").waitFor({ state: "visible" });
  await page
    .locator(".context-menu [role='menuitem']", { hasText: "吹き出しを追加" })
    .click();
  await expect(page.locator(bubbleRootSelector(CHART_BAR_OVERLAY))).toHaveCount(expectedCount);
  await page.keyboard.press("Escape");
}

async function addMilestoneBubble(
  page: Page,
  milestoneName: string,
  expectedCount: number,
): Promise<void> {
  await expect
    .poll(async () => pointerOnMilestoneDiamond(page, milestoneName))
    .not.toBeNull();
  const diamond = await pointerOnMilestoneDiamond(page, milestoneName);
  if (!diamond) {
    throw new Error(`milestone diamond missing: ${milestoneName}`);
  }
  await page.mouse.click(diamond.x, diamond.y, { button: "right" });
  await page.locator(".context-menu").waitFor({ state: "visible" });
  await page
    .locator(".context-menu [role='menuitem']", { hasText: "吹き出しを追加" })
    .click();
  await expect(page.locator(bubbleRootSelector(CHART_MILESTONE_OVERLAY))).toHaveCount(
    expectedCount,
  );
  await page.keyboard.press("Escape");
}

async function ensureTargetBubbles(page: Page): Promise<void> {
  targetBubbles.clear();
  const setupOrder = [
    ...CHART_SPACE_MATRIX_TARGETS.filter((entry) => entry.kind === "milestone"),
    ...CHART_SPACE_MATRIX_TARGETS.filter((entry) => entry.kind === "bar"),
  ];
  for (const target of setupOrder) {
    const overlaySelector = overlayForTarget(target);
    const beforeCount = await page.locator(bubbleRootSelector(overlaySelector)).count();
    if (target.kind === "bar") {
      await addBarBubble(page, target.taskName, beforeCount + 1);
    } else {
      await addMilestoneBubble(page, target.milestoneName, beforeCount + 1);
    }
    const bubble = page.locator(bubbleRootSelector(overlaySelector)).nth(beforeCount);
    await expect(bubble).toHaveAttribute("data-bubble-id", /.+/);
    const bubbleId = await bubble.getAttribute("data-bubble-id");
    if (bubbleId == null) {
      throw new Error(`bubble id missing for ${target.id}`);
    }
    let attachSide = await bubble.getAttribute("data-attach-side");
    if (attachSide == null && target.kind === "milestone") {
      await expect
        .poll(async () =>
          readBubbleTailAnchorClient(page, overlaySelector, bubbleId).then(() => true),
        )
        .toBe(true);
      const anchor = await readBubbleTailAnchorClient(page, overlaySelector, bubbleId);
      const diamondRect = await readKonvaMilestoneDiamondScreenRect(
        page,
        target.milestoneName,
      );
      attachSide = inferAttachSide(anchor, diamondRect);
    }
    if (attachSide == null) {
      throw new Error(`attach side missing for ${target.id}`);
    }
    targetBubbles.set(target.id, { bubbleId, attachSide, overlaySelector });
  }
}

function primaryEdgeDelta(
  attachSide: string,
  anchor: { x: number; y: number },
  target: ChartScreenRect,
): number {
  switch (attachSide) {
    case "right":
      return anchor.x - target.right;
    case "left":
      return anchor.x - target.left;
    case "top":
      return anchor.y - target.top;
    case "bottom":
      return anchor.y - target.bottom;
    default:
      throw new Error(`unknown attach side: ${attachSide}`);
  }
}

async function waitForBubbleTailAnchor(
  page: Page,
  bubble: TargetBubble,
): Promise<void> {
  await expect
    .poll(
      async () => {
        try {
          await readBubbleTailAnchorClient(
            page,
            bubble.overlaySelector,
            bubble.bubbleId,
          );
          return true;
        } catch {
          return false;
        }
      },
      { timeout: 15_000 },
    )
    .toBe(true);
}

async function readMeasurement(
  page: Page,
  target: ChartSpaceMatrixTarget,
  bubble: TargetBubble,
): Promise<{ anchor: { x: number; y: number }; target: ChartScreenRect }> {
  const anchor = await readBubbleTailAnchorClient(
    page,
    bubble.overlaySelector,
    bubble.bubbleId,
  );
  const targetRect = await readTargetScreenRect(page, target);
  return { anchor, target: targetRect };
}

function assertAttachOnEdge(
  attachSide: string,
  anchor: { x: number; y: number },
  target: ChartScreenRect,
): void {
  switch (attachSide) {
    case "right":
      expect(anchor.x).toBe(target.right);
      break;
    case "left":
      expect(anchor.x).toBe(target.left);
      break;
    case "top":
      expect(anchor.y).toBe(target.top);
      break;
    case "bottom":
      expect(anchor.y).toBe(target.bottom);
      break;
    default:
      throw new Error(`unknown attach side: ${attachSide}`);
  }
}

function assertAnchorWithinBar(
  anchor: { x: number; y: number },
  bar: ChartScreenRect,
): void {
  expect(anchor.x).toBeGreaterThanOrEqual(bar.left);
  expect(anchor.x).toBeLessThanOrEqual(bar.right);
  expect(anchor.y).toBeGreaterThanOrEqual(bar.top);
  expect(anchor.y).toBeLessThanOrEqual(bar.bottom);
}

async function assertBubbleDefaultLayout(
  page: Page,
  overlaySelector: string,
  bubbleId: string,
  anchor: { x: number; y: number },
  uiScale: number,
): Promise<void> {
  const bubbleRect = await readDomScreenRect(page, bubbleDomSelector(overlaySelector, bubbleId));
  expect(bubbleRect.left).toBe(anchor.x + SPEECH_BUBBLE_DEFAULT_DX * uiScale);
  expect(bubbleRect.top).toBe(anchor.y + SPEECH_BUBBLE_DEFAULT_DY * uiScale);
  expect(bubbleRect.width).toBe(SPEECH_BUBBLE_DEFAULT_WIDTH * uiScale);
}

async function waitForDragGeometryStable(
  page: Page,
  target: ChartSpaceMatrixTarget,
  bubble: TargetBubble,
): Promise<void> {
  let lastKey = "";
  let streak = 0;
  await expect.poll(async () => {
    const sample = await readMeasurement(page, target, bubble);
    const key = [
      sample.anchor.x,
      sample.anchor.y,
      sample.target.left,
      sample.target.top,
      sample.target.right,
      sample.target.bottom,
    ].join(",");
    if (key === lastKey) {
      streak += 1;
    } else {
      lastKey = key;
      streak = 1;
    }
    return streak;
  }, { timeout: 60_000 }).toBeGreaterThanOrEqual(2);
}

async function performGesture(
  page: Page,
  cell: ChartSpaceMatrixCell,
  target: ChartSpaceMatrixTarget,
  bubble: TargetBubble,
  targetRect: ChartScreenRect,
): Promise<void> {
  let gestureRect = targetRect;
  if (cell.gesture === "drag" && target.kind === "bar") {
    await selectTaskByName(page, target.taskName);
    gestureRect = await readTargetScreenRect(page, target);
  }
  const center = targetCenter(gestureRect);
  if (cell.gesture === "hover") {
    await page.mouse.move(center.x, center.y);
    return;
  }
  await page.mouse.move(center.x, center.y);
  await page.mouse.down();
  await page.mouse.move(center.x + DRAG_DELTA_X, center.y, { steps: 4 });
  await waitForDragGeometryStable(page, target, bubble);
}

async function releaseDragIfNeeded(page: Page, gesture: ChartSpaceMatrixCell["gesture"]): Promise<void> {
  if (gesture !== "drag") return;
  await page.keyboard.press("Escape");
  await page.mouse.up();
}

test.beforeAll(async ({ browser }) => {
  await ensureKonvaProbed(browser);
});

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await bootNormalPage(page, 5173, { clearLocalStorage: true });
  await openScheduleFile(page, fullSchedulePath);
  await waitForTitle(page, "回帰の詳細");
  await page.locator(".timeline-body").waitFor({ state: "visible" });
});

test("keeps chart bubble tail anchors on bar and diamond attach points across the chart-space matrix", async ({
  page,
}) => {
  test.setTimeout(300_000);
  requireKonva();

  await ensureDayViewToday(page);
  await ensureSpeechBubblesShown(page);
  await ensureTargetBubbles(page);

  let activeScale = "1";
  let previousScroll: ChartSpaceMatrixCell["scroll"] | null = null;
  const edgeByCombo = new Map<string, { before?: number; after?: number }>();

  await forEachChartSpaceMatrixCell(async (cell) => {
    const bubble = targetBubbles.get(cell.target.id);
    if (!bubble) {
      throw new Error(`bubble missing for ${cell.target.id}`);
    }

    if (cell.scale.scale !== activeScale) {
      await page.keyboard.press("Escape");
      await page.mouse.up();
      await setDisplayScale(page, cell.scale.scale);
      activeScale = cell.scale.scale;
      await dismissBlockingUi(page);
      await expect
        .poll(async () => readDisplayScaleFactor(page), { timeout: 15_000 })
        .toBe(String(cell.scale.uiScale));
      await ensureDayViewToday(page, cell.target);
      await ensureSpeechBubblesShown(page);
      await expect
        .poll(async () => page.locator(".timeline-body canvas").count(), { timeout: 15_000 })
        .toBeGreaterThan(0);
      await ensureChartBubbleOverlayVisible(page, cell.target, bubble);
    }

    if (cell.scroll === "before") {
      if (previousScroll === "after") {
        await ensureDayViewToday(page, cell.target);
        await ensureChartBubbleOverlayVisible(page, cell.target, bubble);
      }
    } else {
      await scrollChartHorizontallyAfter(page, cell.target, bubble);
    }
    previousScroll = cell.scroll;

    await ensureChartBubbleOverlayVisible(page, cell.target, bubble);

    const targetRect = await readTargetScreenRect(page, cell.target);
    await performGesture(page, cell, cell.target, bubble, targetRect);
    await waitForBubbleTailAnchor(page, bubble);

    const { anchor, target: measuredTarget } = await readMeasurement(page, cell.target, bubble);

    assertAttachOnEdge(bubble.attachSide, anchor, measuredTarget);
    if (cell.target.kind === "bar") {
      assertAnchorWithinBar(anchor, measuredTarget);
      const dragDeltaX = cell.gesture === "drag" ? DRAG_DELTA_X : 0;
      const expectedBar = await readExpectedBarScreenRect(
        page,
        cell.target.taskName,
        cell.scale.uiScale,
        dragDeltaX,
      );
      expect(measuredTarget.left).toBe(expectedBar.left);
      expect(measuredTarget.top).toBe(expectedBar.top);
      expect(measuredTarget.right).toBe(expectedBar.right);
      expect(measuredTarget.bottom).toBe(expectedBar.bottom);
    }
    if (cell.target.kind === "milestone") {
      const pointer = await pointerOnMilestoneDiamond(page, cell.target.milestoneName);
      if (!pointer) {
        throw new Error(`milestone diamond missing: ${cell.target.milestoneName}`);
      }
      const geometryRect = await readMilestoneDiamondGeometryClientRect(
        page,
        cell.target.milestoneName,
      );
      const geometric = await readMilestoneDiamondGeometricSize(
        page,
        cell.target.milestoneName,
      );
      expect(measuredTarget.width).toBe(geometric.width);
      expect(measuredTarget.height).toBe(geometric.height);
      expect(measuredTarget.left).toBe(geometryRect.left);
      expect(measuredTarget.top).toBe(geometryRect.top);
      expect(measuredTarget.right).toBe(geometryRect.right);
      expect(measuredTarget.bottom).toBe(geometryRect.bottom);
      const measuredCenter = targetCenter(measuredTarget);
      const geometryCenter = targetCenter(geometryRect);
      expect(measuredCenter.x).toBe(geometryCenter.x);
      expect(measuredCenter.y).toBe(geometryCenter.y);
      const pointerX = Math.round(pointer.x);
      const pointerY = Math.round(pointer.y);
      expect(pointerX).toBeGreaterThanOrEqual(measuredTarget.left);
      expect(pointerX).toBeLessThanOrEqual(measuredTarget.right);
      expect(pointerY).toBeGreaterThanOrEqual(measuredTarget.top);
      expect(pointerY).toBeLessThanOrEqual(measuredTarget.bottom);
    }

    await assertBubbleDefaultLayout(
      page,
      bubble.overlaySelector,
      bubble.bubbleId,
      anchor,
      cell.scale.uiScale,
    );

    const comboKey = `${cell.target.id}|${cell.gesture}|${cell.scale.scale}`;
    const edgeDelta = primaryEdgeDelta(bubble.attachSide, anchor, measuredTarget);
    const entry = edgeByCombo.get(comboKey) ?? {};
    entry[cell.scroll] = edgeDelta;
    edgeByCombo.set(comboKey, entry);

    await releaseDragIfNeeded(page, cell.gesture);

    if (cell.scroll === "after") {
      await ensureDayViewToday(page, cell.target);
      await ensureChartBubbleOverlayVisible(page, cell.target, bubble);
    }
  });

  for (const [comboKey, edges] of edgeByCombo) {
    expect(edges.before, `before scroll edge for ${comboKey}`).toBeDefined();
    expect(edges.after, `after scroll edge for ${comboKey}`).toBeDefined();
    expect(edges.before).toBe(edges.after);
  }
});

test.describe("playground milestone chart-space matrix", () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await bootNormalPage(page, 5173, { clearLocalStorage: true });
    await openScheduleFile(page, chartSpaceMilestoneMatrixSchedulePath);
    await waitForTitle(page, "AI活用PoC推進プロジェクト（playground）");
    await page.locator(".timeline-body").waitFor({ state: "visible" });
    await page
      .getByRole("group", { name: "表示の切り替え" })
      .getByRole("button", { name: "日", exact: true })
      .click();
  });

  // 行列対象: 事業部長承認（経営会議付議前の前提確認）、セキュリティレビュー通過（脆弱性対応完了）、要件確定（スコープ・受入条件の合意）
  test("matches milestone hover overlay screen edges to independent band geometry across the playground matrix", async ({
    page,
  }) => {
    test.setTimeout(600_000);
    requireKonva();

    let activeScale = "1";

    await forEachPlaygroundMilestoneMatrixCell(async (cell) => {
      if (cell.scale.scale !== activeScale) {
        await setDisplayScale(page, cell.scale.scale);
        activeScale = cell.scale.scale;
        await dismissBlockingUi(page);
        await expect
          .poll(async () => readDisplayScaleFactor(page), { timeout: 15_000 })
          .toBe(String(cell.scale.uiScale));
      }

      await preparePlaygroundMilestoneCell(page, cell.target.milestoneName);
      if (cell.scroll === "after") {
        await scrollPlaygroundMilestoneAfter(page, cell.target.milestoneName);
      }
      await ensurePlaygroundBandLabelTruncatedInLayout(
        page,
        cell.target.milestoneName,
        cell.scale.uiScale,
      );
      const hoverMetrics = await hoverTruncatedMilestoneLabel(
        page,
        cell.target.milestoneName,
        cell.scale.uiScale,
        { skipDayViewReset: true },
      );
      const pxPerDay = hoverMetrics.pxPerDay;
      const scrollX = (await readPlaygroundDayViewHorizontalMetrics(page)).scrollX;
      await expect(page.locator(".milestone-hover-overlay")).toBeVisible({
        timeout: 10_000,
      });
      const overlayRect = await readDomScreenRect(page, ".milestone-hover-overlay");
      const expected = await expectedHoverOverlayScreenRect(
        page,
        cell.target.milestoneName,
        cell.scale.uiScale,
        pxPerDay,
        scrollX,
      );

      expect(overlayRect.left).toBe(expected.left);
      expect(overlayRect.top).toBe(expected.top);
      expect(overlayRect.right).toBe(expected.right);
      expect(overlayRect.bottom).toBe(expected.bottom);

      const diamondRect = await readPlaygroundKonvaMilestoneDiamondScreenRect(
        page,
        cell.target.milestoneName,
        pxPerDay,
        cell.scale.uiScale,
      );
      if (diamondRect == null) {
        throw new Error(`konva milestone diamond missing: ${cell.target.milestoneName}`);
      }
      const expectedDiamond = await expectedMilestoneDiamondScreenRect(
        page,
        cell.target.milestoneName,
        cell.scale.uiScale,
        pxPerDay,
        scrollX,
      );
      expect(diamondRect.left).toBe(expectedDiamond.left);
      expect(diamondRect.top).toBe(expectedDiamond.top);
      expect(diamondRect.right).toBe(expectedDiamond.right);
      expect(diamondRect.bottom).toBe(expectedDiamond.bottom);

      const zIndex = await page.locator(".milestone-hover-overlay").evaluate((el) => {
        return Number(getComputedStyle(el).zIndex);
      });
      expect(zIndex).toBe(CHART_LAYER_Z_INDEX_BAND_HOVER);

      await page.mouse.move(0, 0);
      await expect(page.locator(".milestone-hover-overlay")).toHaveCount(0);
    });
  });

  const DATE_DRAG_ROWS = [
    { scale: "1" as const, uiScale: 1, milestoneName: "事業部長承認（経営会議付議前の前提確認）" },
    { scale: "2" as const, uiScale: 2, milestoneName: "事業部長承認（経営会議付議前の前提確認）" },
    { scale: "1" as const, uiScale: 1, milestoneName: "要件確定（スコープ・受入条件の合意）" },
    { scale: "2" as const, uiScale: 2, milestoneName: "要件確定（スコープ・受入条件の合意）" },
  ] as const;

  test("shifts playground milestone dates by three days after a horizontal diamond drag at 100 and 200 percent", async ({
    page,
  }) => {
    test.setTimeout(180_000);
    requireKonva();

    for (const [rowIndex, row] of DATE_DRAG_ROWS.entries()) {
      if (rowIndex > 0) {
        await page.keyboard.press("Escape");
        await dismissBlockingUi(page);
      }
      await setDisplayScale(page, row.scale);
      await dismissBlockingUi(page);
      await expect
        .poll(async () => readDisplayScaleFactor(page), { timeout: 15_000 })
        .toBe(String(row.uiScale));

      await preparePlaygroundMilestoneCell(page, row.milestoneName);

      const pxPerDay = await readHeaderGridSpacing(page);
      if (pxPerDay == null) {
        throw new Error("pxPerDay missing from header grid");
      }
      const dragPx = Math.round(3 * pxPerDay);

      const readRowDiamondRect = async (): Promise<ChartScreenRect> => {
        const px =
          (await readHeaderGridSpacing(page)) ??
          (await readPlaygroundDayViewHorizontalMetrics(page)).pxPerDay;
        const rect = await readPlaygroundKonvaMilestoneDiamondScreenRect(
          page,
          row.milestoneName,
          px,
          row.uiScale,
        );
        if (rect == null) {
          throw new Error(`konva milestone diamond missing: ${row.milestoneName}`);
        }
        return rect;
      };

      const openMilestoneEditDialog = async (): Promise<void> => {
        const rect = await readRowDiamondRect();
        const cx = Math.round((rect.left + rect.right) / 2);
        const cy = Math.round((rect.top + rect.bottom) / 2);
        await page.keyboard.press("Escape");
        await page.locator(".timeline-body").click({ force: true, timeout: 5_000 });
        await page.mouse.click(cx, cy, { clickCount: 2, delay: 80 });
        const dialog = page.getByRole("dialog", { name: "マイルストン編集" });
        await expect(dialog).toBeVisible({ timeout: 15_000 });
      };

      const readDateFromDialog = async (reprepare: boolean): Promise<string> => {
        if (reprepare) {
          await preparePlaygroundMilestoneCell(page, row.milestoneName);
        }
        await openMilestoneEditDialog();
        const dialog = page.getByRole("dialog", { name: "マイルストン編集" });
        const value = await dialog.locator("#milestoneDate").inputValue();
        await page.keyboard.press("Escape");
        await expect(dialog).toHaveCount(0);
        return value;
      };

      const beforeDate = await readDateFromDialog(true);
      const dragRect = await readRowDiamondRect();
      const dragCx = Math.round((dragRect.left + dragRect.right) / 2);
      const dragCy = Math.round((dragRect.top + dragRect.bottom) / 2);
      await page.locator(".timeline-body").click({ force: true, timeout: 5_000 });
      await page.mouse.move(dragCx, dragCy);
      await page.mouse.down();
      await page.mouse.move(dragCx + dragPx, dragCy, { steps: 16 });
      await page.mouse.up();

      await preparePlaygroundMilestoneCell(page, row.milestoneName, {
        skipViewReset: true,
        preserveHorizontalScroll: true,
      });
      const afterDate = await readDateFromDialog(false);
      expect(afterDate).toBe(isoDatePlusDays(beforeDate, 3));
    }
  });

  async function pointerOnPlaygroundTaskBarForDateChip(
    page: Page,
    taskName: string,
    maxBarHeight: number,
  ): Promise<{ x: number; y: number }> {
    await selectTaskByName(page, taskName);
    const row = page.locator(".sidebar-row.task", { hasText: taskName }).first();
    const taskId = await row.getAttribute("data-task-id");
    const pointer = await page.evaluate(
      ({ name, id, maxHeight, collector }) => {
        const rowEl = id
          ? document.querySelector(`[data-task-id="${id}"]`)
          : [...document.querySelectorAll(".sidebar-row.task")].find((el) =>
              el.textContent?.includes(name),
            );
        if (!rowEl) return null;
        const rowRect = rowEl.getBoundingClientRect();
        const targetY = rowRect.top + rowRect.height / 2;
        const stages = eval(collector) as Array<{
          container?: () => HTMLElement | null;
          find: (selector: string) => Array<{
            x?: () => number;
            y?: () => number;
            width?: () => number;
            height?: () => number;
            getAbsoluteTransform?: () => {
              point: (pt: { x: number; y: number }) => { x: number; y: number };
            };
          }>;
        }>;
        for (const stage of stages) {
          const container = stage.container?.();
          if (!(container instanceof HTMLElement)) continue;
          if (!container.closest(".timeline-body")) continue;
          const stageRect = container.getBoundingClientRect();
          let best: { dist: number; width: number; x: number; y: number } | null = null;
          for (const rect of stage.find("Rect")) {
            const w = rect.width?.() ?? 0;
            const h = rect.height?.() ?? 0;
            if (w < 12 || h < 4 || h > maxHeight) continue;
            const mid = rect.getAbsoluteTransform?.().point({ x: w / 2, y: h / 2 }) ?? {
              x: (rect.x?.() ?? 0) + w / 2,
              y: (rect.y?.() ?? 0) + h / 2,
            };
            const clientY = stageRect.top + mid.y;
            const dist = Math.abs(clientY - targetY);
            if (dist > maxHeight) continue;
            const candidate = {
              dist,
              width: w,
              x: stageRect.left + mid.x,
              y: clientY,
            };
            if (
              !best ||
              candidate.width > best.width ||
              (candidate.width === best.width && candidate.dist < best.dist)
            ) {
              best = candidate;
            }
          }
          if (best) return { x: best.x, y: best.y };
        }
        return null;
      },
      { name: taskName, id: taskId, maxHeight: maxBarHeight, collector: KONVA_STAGE_COLLECTOR },
    );
    if (pointer == null) {
      throw new Error(`Konva bar not found for ${taskName} (max height ${maxBarHeight})`);
    }
    return pointer;
  }

  async function readKonvaDragDateChipTexts(page: Page): Promise<string[]> {
    return page.evaluate(
      ({ collector }) => {
        const out: string[] = [];
        const stages = eval(collector) as Array<{
          container?: () => HTMLElement | null;
          find: (selector: string) => Array<{
            text?: () => string;
            name?: () => string;
          }>;
        }>;
        for (const stage of stages) {
          const container = stage.container?.();
          if (!(container instanceof HTMLElement)) continue;
          if (!container.closest(".timeline-body")) continue;
          for (const node of stage.find("Text")) {
            if (node.name?.() !== "drag-date") continue;
            const nodeText = node.text?.() ?? "";
            if (nodeText.length > 0) out.push(nodeText);
          }
        }
        return out;
      },
      { collector: KONVA_STAGE_COLLECTOR },
    );
  }

  async function readKonvaDragDateChipBoxes(
    page: Page,
  ): Promise<ChartScreenRect[]> {
    return page.evaluate(
      ({ collector }) => {
        const out: Array<{
          left: number;
          top: number;
          right: number;
          bottom: number;
        }> = [];
        const stages = eval(collector) as Array<{
          container?: () => HTMLElement | null;
          find: (selector: string) => Array<{
            text?: () => string;
            name?: () => string;
            getClientRect?: (config?: {
              skipStroke?: boolean;
              skipShadow?: boolean;
            }) => { x: number; y: number; width: number; height: number };
          }>;
        }>;
        for (const stage of stages) {
          const container = stage.container?.();
          if (!(container instanceof HTMLElement)) continue;
          if (!container.closest(".timeline-body")) continue;
          const stageRect = container.getBoundingClientRect();
          for (const node of stage.find("Text")) {
            if (node.name?.() !== "drag-date") continue;
            const rect = node.getClientRect?.({
              skipStroke: true,
              skipShadow: true,
            }) ?? { x: 0, y: 0, width: 0, height: 0 };
            const left = stageRect.left + rect.x;
            const top = stageRect.top + rect.y;
            out.push({
              left,
              top,
              right: left + rect.width,
              bottom: top + rect.height,
            });
          }
        }
        return out;
      },
      { collector: KONVA_STAGE_COLLECTOR },
    ).then((boxes) => boxes.map((box) => toChartScreenRect(box)));
  }

  test("matches milestone date chip edges to independent geometry across hover and drag playground matrix", async ({
    page,
  }) => {
    test.setTimeout(900_000);
    requireKonva();

    let activeScale = "1";

    await forEachPlaygroundMilestoneMatrixCell(async (cell) => {
      if (cell.scale.scale !== activeScale) {
        await setDisplayScale(page, cell.scale.scale);
        activeScale = cell.scale.scale;
        await dismissBlockingUi(page);
        await expect
          .poll(async () => readDisplayScaleFactor(page), { timeout: 15_000 })
          .toBe(String(cell.scale.uiScale));
      }

      await preparePlaygroundMilestoneCell(page, cell.target.milestoneName);
      if (cell.scroll === "after") {
        await scrollPlaygroundMilestoneAfter(page, cell.target.milestoneName);
        await preparePlaygroundMilestoneCell(page, cell.target.milestoneName, {
          skipViewReset: true,
          preserveHorizontalScroll: true,
        });
      }

      const metrics = await readPlaygroundDayViewHorizontalMetrics(page);
      const scrollX = metrics.scrollX;
      const pxPerDay = metrics.pxPerDay;

      const diamondPointer = await pointerOnPlaygroundMilestoneDiamondByBandGeometry(
        page,
        cell.target.milestoneName,
        pxPerDay,
        cell.scale.uiScale,
        scrollX,
      );
      await page.mouse.move(diamondPointer.x, diamondPointer.y);
        await expect
          .poll(async () => page.locator(".milestone-date-chip").count(), {
            timeout: 15_000,
          })
          .toBeGreaterThan(0);
        const chipRect = await readMilestoneDateChipDomScreenRect(page);
        const expected = await expectedMilestoneDateChipScreenRectForHover(
          page,
          cell.target.milestoneName,
          cell.scale.uiScale,
          pxPerDay,
          scrollX,
        );
        expectMilestoneDateChipScreenEdgesMatch(chipRect, expected);

        if (cell.target.id === "first-segment" && cell.scroll === "before") {
          const timelineBox = await page.locator(".timeline").boundingBox();
          if (timelineBox == null) {
            throw new Error("timeline box missing for header overflow check");
          }
          const headerBottomClient = Math.round(timelineBox.y + cell.scale.headerHeight);
          if (expected.top < headerBottomClient) {
            expect(chipRect.top).toBeLessThan(headerBottomClient);
          } else {
            expect(expected.top).toBeGreaterThanOrEqual(headerBottomClient);
            expect(chipRect.top).toBeGreaterThanOrEqual(headerBottomClient);
          }
        }

        await page.mouse.move(0, 0);
      await expect
        .poll(async () => page.locator(".milestone-date-chip").count())
        .toBe(0);

      const dragPx = milestoneDateChipDragDeltaPx(pxPerDay);
      const held = await holdPlaygroundMilestoneDiamondDragForDateChip(
        page,
        cell.target.milestoneName,
        cell.scale.uiScale,
        dragPx,
      );
      const dragChipRect = await readMilestoneDateChipDomScreenRect(page);
      const dragExpected = await expectedMilestoneDateChipScreenRectForDrag({
        page,
        milestoneName: cell.target.milestoneName,
        uiScale: cell.scale.uiScale,
        pxPerDay,
        scrollX,
        startViewportX: held.startViewportX,
        currentViewportX: held.currentViewportX,
      });
      expectMilestoneDateChipScreenEdgesMatch(dragChipRect, dragExpected);
      await releasePlaygroundMilestoneDiamondDrag(page);
      await clickUndoOnce(page);
    });
  });

  test("clamps milestone date chip at chart left and right with independent left", async ({
    page,
  }) => {
    test.setTimeout(120_000);
    requireKonva();
  const milestoneName = "本番リリース（全社展開開始・運用移管）";
    await preparePlaygroundMilestoneCell(page, milestoneName);

    const leftClamp = await scrollPlaygroundUntilMilestoneDateChipClamped(
      page,
      "事業部長承認（経営会議付議前の前提確認）",
      "left",
    );
    await preparePlaygroundMilestoneCell(page, "事業部長承認（経営会議付議前の前提確認）", {
      skipViewReset: true,
      preserveHorizontalScroll: true,
    });
    await hoverPlaygroundMilestoneDiamondForDateChip(
      page,
      "事業部長承認（経営会議付議前の前提確認）",
      leftClamp.pxPerDay,
      leftClamp.uiScale,
    );
    const leftChip = await readDomScreenRect(page, ".milestone-date-chip");
    const leftExpected = await expectedMilestoneDateChipScreenRectForHover(
      page,
      "事業部長承認（経営会議付議前の前提確認）",
      leftClamp.uiScale,
      leftClamp.pxPerDay,
      leftClamp.scrollX,
    );
    expectMilestoneDateChipScreenEdgesMatch(leftChip, leftExpected);
    const leftChipLabel = (
      await page.locator(".milestone-date-chip-label").innerText()
    ).trim();
    expect(leftChipLabel).toBe(fmtShort(parseDate("2026-09-22")));
    const leftMetrics = await readPlaygroundDayViewHorizontalMetrics(page);
    const leftHeader = await page
      .locator(".timeline-header")
      .evaluate((el) => Math.round(el.getBoundingClientRect().height));
    const leftTypography = independentMilestoneDateChipTypography(leftHeader);
    const leftMilestone = { date: "2026-09-22" };
    const leftSize = dragDateChipSize(
      fmtShort(parseDate(leftMilestone.date)),
      leftTypography.dateFontSize,
      leftTypography.datePadX,
      leftTypography.datePadY,
    );
    const leftDiamond = await readPlaygroundKonvaMilestoneDiamondScreenRect(
      page,
      "事業部長承認（経営会議付議前の前提確認）",
      leftMetrics.pxPerDay,
      leftClamp.uiScale,
    );
    if (leftDiamond == null) {
      throw new Error("left clamp diamond missing");
    }
    const leftTimeline = await page.locator(".timeline").boundingBox();
    if (leftTimeline == null) {
      throw new Error("timeline box missing for left clamp");
    }
    const leftCenterViewportX = Math.round(
      (leftDiamond.left + leftDiamond.right) / 2 - leftTimeline.x,
    );
    const leftUnclamped = leftCenterViewportX - leftSize.width / 2;
    const leftChartWidth = Math.round(leftTimeline.width);
    const leftClamped = independentMilestoneDateChipClampedTimelineLeft(
      leftCenterViewportX,
      leftSize.width,
      leftChartWidth,
    );
    expect(leftUnclamped).toBeLessThan(leftSize.width / 2);
    expect(leftClamped).toBe(
      independentMilestoneDateChipClampedTimelineLeft(
        leftCenterViewportX,
        leftSize.width,
        leftChartWidth,
      ),
    );

    await page.mouse.move(0, 0);
    await expect
      .poll(async () => page.locator(".milestone-date-chip").count())
      .toBe(0);
    await page.locator(".timeline-body").click({ force: true, timeout: 5_000 });
    await page.getByRole("button", { name: "今日" }).click();
    await ensurePlaygroundMilestoneInView(page, milestoneName);
    const rightClamp = await scrollPlaygroundUntilMilestoneDateChipClamped(
      page,
      milestoneName,
      "right",
    );
    await hoverPlaygroundMilestoneDiamondForDateChip(
      page,
      milestoneName,
      rightClamp.pxPerDay,
      rightClamp.uiScale,
    );
    const rightChip = await readDomScreenRect(page, ".milestone-date-chip");
    const rightExpected = await expectedMilestoneDateChipScreenRectForHover(
      page,
      milestoneName,
      rightClamp.uiScale,
      rightClamp.pxPerDay,
      rightClamp.scrollX,
    );
    expectMilestoneDateChipScreenEdgesMatch(rightChip, rightExpected);
    const rightChipLabel = (
      await page.locator(".milestone-date-chip-label").innerText()
    ).trim();
    expect(rightChipLabel).toBe(fmtShort(parseDate("2026-12-21")));
    const rightTimeline = await page.locator(".timeline").boundingBox();
    if (rightTimeline == null) {
      throw new Error("timeline box missing for right clamp");
    }
    const rightHeader = await page
      .locator(".timeline-header")
      .evaluate((el) => Math.round(el.getBoundingClientRect().height));
    const rightTypography = independentMilestoneDateChipTypography(rightHeader);
    const rightMilestoneDate = "2026-12-21";
    const rightSize = dragDateChipSize(
      fmtShort(parseDate(rightMilestoneDate)),
      rightTypography.dateFontSize,
      rightTypography.datePadX,
      rightTypography.datePadY,
    );
    const rightChartWidth = Math.round(rightTimeline.width);
    const rightPxPerDay =
      (await readHeaderGridSpacing(page)) ?? rightClamp.pxPerDay;
    const rightCenterViewportX = milestoneBandViewportX(
      rightMilestoneDate,
      rightPxPerDay,
      rightClamp.scrollX,
    );
    const rightUnclampedCenterEdge = rightCenterViewportX + rightSize.width / 2;
    expect(rightUnclampedCenterEdge).toBeGreaterThan(rightChartWidth);
    const rightClampedTimelineLeft = independentMilestoneDateChipClampedTimelineLeft(
      rightCenterViewportX,
      rightSize.width,
      rightChartWidth,
    );
    expect(rightClampedTimelineLeft).toBe(rightChartWidth - rightSize.width);
    expect(Math.round(rightChip.left - rightTimeline.x)).toBe(rightClampedTimelineLeft);
  });

  test("shows date chip after horizontal drag starts and hides it after drop without restoring hover", async ({
    page,
  }) => {
    requireKonva();
    const milestoneName = "要件確定（スコープ・受入条件の合意）";
    await preparePlaygroundMilestoneCell(page, milestoneName);
    const metrics = await readPlaygroundDayViewHorizontalMetrics(page);
    const pointer = await pointerOnPlaygroundMilestoneDiamondKonva(
      page,
      milestoneName,
      metrics.pxPerDay,
      1,
    );
    if (pointer == null) {
      throw new Error("milestone diamond missing");
    }
    await page.mouse.move(pointer.x, pointer.y);
    await page.mouse.down();
    await page.mouse.move(pointer.x + 6, pointer.y, { steps: 4 });
    await expect
      .poll(async () => page.locator(".milestone-date-chip").count(), { timeout: 10_000 })
      .toBeGreaterThan(0);
    await page.mouse.up();
    await expect
      .poll(async () => page.locator(".milestone-date-chip").count(), { timeout: 10_000 })
      .toBe(0);
    await expect(page.locator(".milestone-hover-overlay")).toHaveCount(0);
  });

  test("does not show milestone date chip on zero-day click or in link draw mode", async ({
    page,
  }) => {
    requireKonva();
    const milestoneName = "セキュリティレビュー通過（脆弱性対応完了）";
    await preparePlaygroundMilestoneCell(page, milestoneName);
    const metrics = await readPlaygroundDayViewHorizontalMetrics(page);
    const pointer = await pointerOnPlaygroundMilestoneDiamondKonva(
      page,
      milestoneName,
      metrics.pxPerDay,
      1,
    );
    if (pointer == null) {
      throw new Error("milestone diamond missing");
    }
    await page.mouse.move(pointer.x, pointer.y);
    await page.mouse.down();
    await page.mouse.up();
    await page.mouse.move(0, 0);
    await expect
      .poll(async () => page.locator(".milestone-date-chip").count(), { timeout: 8_000 })
      .toBe(0);

    await page.mouse.move(0, 0);
    await expect
      .poll(async () => page.locator(".milestone-date-chip").count(), { timeout: 3_000 })
      .toBe(0);
    await page
      .locator(".sidebar-row.task", { hasText: "要件定義書作成" })
      .first()
      .click();
    await page.getByRole("button", { name: "線を引く", exact: true }).click();
    await expect(page.locator(".timeline-body.linking")).toBeVisible({ timeout: 10_000 });
    await page.mouse.move(pointer.x, pointer.y);
    await expect
      .poll(async () => page.locator(".milestone-date-chip").count(), { timeout: 10_000 })
      .toBe(0);
  });

  test("matches milestone date chip size to task bar drag date chip at 200 percent display scale", async ({
    page,
  }) => {
    test.setTimeout(120_000);
    requireKonva();
    await page.setViewportSize({ width: 1680, height: 900 });
    await setDisplayScale(page, "2");
    await dismissBlockingUi(page);
    await expect
      .poll(async () => readDisplayScaleFactor(page), { timeout: 15_000 })
      .toBe("2");

    const milestoneName = "事業部長承認（経営会議付議前の前提確認）";
    await page
      .getByRole("group", { name: "表示の切り替え" })
      .getByRole("button", { name: "日", exact: true })
      .click();
    await preparePlaygroundMilestoneCell(page, milestoneName);
    const metrics = await readPlaygroundDayViewHorizontalMetrics(page);
    await hoverPlaygroundMilestoneDiamondForDateChip(
      page,
      milestoneName,
      metrics.pxPerDay,
      2,
    );
    const milestoneChip = await readDomScreenRect(page, ".milestone-date-chip");
    const labelText = (await page.locator(".milestone-date-chip-label").innerText()).trim();
    await page.mouse.move(0, 0);
    await expect
      .poll(async () => page.locator(".milestone-date-chip").count())
      .toBe(0);

    await page.keyboard.press("Escape");
    await page
      .locator(".sidebar-row.task", { hasText: "要件定義書作成" })
      .first()
      .scrollIntoViewIfNeeded();
    await wheelShiftHorizontalOnChart(page, -280);

    const headerPx = await page
      .locator(".timeline-header")
      .evaluate((el) => Math.round(el.getBoundingClientRect().height));
    const taskTypography = timelineDragDateChipMetrics(headerPx);
    const taskChipSize = dragDateChipSize(
      labelText,
      taskTypography.dateFontSize,
      taskTypography.datePadX,
      taskTypography.datePadY,
    );
    expect(milestoneChip.width).toBe(taskChipSize.width);
    expect(milestoneChip.height).toBe(taskChipSize.height);

    const findKonvaDragDateChipMatchingMilestone = async (): Promise<ChartScreenRect | null> => {
      const boxes = await readKonvaDragDateChipBoxes(page);
      const match = boxes.find(
        (box) =>
          box.width === milestoneChip.width && box.height === milestoneChip.height,
      );
      return match ?? null;
    };

    const maxDragPx = Math.max(200, Math.round(metrics.pxPerDay * 14));
    let taskChip: ChartScreenRect | null = null;
    const tryDragForTaskChip = async (originX: number, originY: number): Promise<boolean> => {
      for (let dragPx = 12; dragPx <= maxDragPx; dragPx += 8) {
        await page.mouse.move(originX + dragPx, originY, { steps: 6 });
        taskChip = await findKonvaDragDateChipMatchingMilestone();
        if (taskChip != null) return true;
      }
      for (let dragPx = 12; dragPx <= maxDragPx; dragPx += 8) {
        await page.mouse.move(originX - dragPx, originY, { steps: 6 });
        taskChip = await findKonvaDragDateChipMatchingMilestone();
        if (taskChip != null) return true;
      }
      return false;
    };

    const barBox = await readBarBoxForTask(page, "要件定義書作成", { maxBarHeight: 56 });
    const barOrigin = { x: barBox.centerX, y: barBox.centerY };
    await dragFromClientPoint(page, barOrigin.x, barOrigin.y, 40);
    await expect
      .poll(async () => (await readKonvaDragDateChipTexts(page)).length, {
        timeout: 15_000,
      })
      .toBeGreaterThan(0);
    let matched = await tryDragForTaskChip(barOrigin.x, barOrigin.y);
    if (!matched) {
      await page.mouse.up();
      await wheelShiftHorizontalOnChart(page, 320);
      const barRetryBox = await readBarBoxForTask(page, "要件定義書作成", {
        maxBarHeight: 56,
      });
      const barRetryOrigin = { x: barRetryBox.centerX, y: barRetryBox.centerY };
      await dragFromClientPoint(page, barRetryOrigin.x, barRetryOrigin.y, 40);
      await expect
        .poll(async () => (await readKonvaDragDateChipTexts(page)).length, {
          timeout: 15_000,
        })
        .toBeGreaterThan(0);
      matched = await tryDragForTaskChip(barRetryOrigin.x, barRetryOrigin.y);
    }
    if (taskChip == null) {
      const dragDateCount = (await readKonvaDragDateChipBoxes(page)).length;
      const seenTexts = await readKonvaDragDateChipTexts(page);
      throw new Error(
        `Konva drag-date chip with milestone chip size missing at 200% scale (drag-date nodes: ${dragDateCount}, saw: ${seenTexts.join(", ") || "none"})`,
      );
    }
    expect(milestoneChip.width).toBe(taskChip.width);
    expect(milestoneChip.height).toBe(taskChip.height);
    await cancelTaskBarDrag(page);
  });

  test("matches milestone drag date chip label to committed milestone date on drop", async ({
    page,
  }) => {
    test.setTimeout(120_000);
    requireKonva();
    const milestoneName = "要件確定（スコープ・受入条件の合意）";
    await preparePlaygroundMilestoneCell(page, milestoneName);
    const metrics = await readPlaygroundDayViewHorizontalMetrics(page);
    const dragPx = milestoneDateChipDragDeltaPx(metrics.pxPerDay);
    const held = await holdPlaygroundMilestoneDiamondDragForDateChip(
      page,
      milestoneName,
      1,
      dragPx,
    );
    const chipText = held.chipLabelText;
    await releasePlaygroundMilestoneDiamondDrag(page);

    const openDialog = async (): Promise<string> => {
      const rect = await readPlaygroundKonvaMilestoneDiamondScreenRect(
        page,
        milestoneName,
        metrics.pxPerDay,
        1,
      );
      if (rect == null) {
        throw new Error("diamond missing after drop");
      }
      const cx = Math.round((rect.left + rect.right) / 2);
      const cy = Math.round((rect.top + rect.bottom) / 2);
      await page.keyboard.press("Escape");
      await page.locator(".timeline-body").click({ force: true, timeout: 5_000 });
      await page.mouse.click(cx, cy, { clickCount: 2, delay: 80 });
      const dialog = page.getByRole("dialog", { name: "マイルストン編集" });
      await expect(dialog).toBeVisible({ timeout: 15_000 });
      const value = await dialog.locator("#milestoneDate").inputValue();
      await page.keyboard.press("Escape");
      await expect(dialog).toHaveCount(0);
      return value;
    };

    const afterDate = await openDialog();
    expect(fmtShort(parseDate(afterDate))).toBe(chipText);
    await clickUndoOnce(page);
  });
});

const CHIP_NAMES_TIMELINE_START = computeTimelineRange(
  chipNamesSchedule.categories ?? [],
  chipNamesSchedule.milestones,
  "2026-12-24",
  chipNamesSchedule.outline,
).timelineStart;

async function pointerOnChipNamesMilestoneDiamondByBandLabel(
  page: Page,
  bandLabel: string,
): Promise<{ x: number; y: number }> {
  return page.evaluate(
    ({ bandLabel: label, collector }) => {
      const stages = eval(collector) as Array<{
        container?: () => HTMLElement | null;
        find: (selector: string) => Array<{
          sides?: () => number;
          getAbsolutePosition?: () => { x: number; y: number };
          text?: () => string;
        }>;
      }>;
      for (const stage of stages) {
        const container = stage.container?.();
        if (!(container instanceof HTMLElement)) continue;
        if (!container.closest(".milestone-band")) continue;
        const stageRect = container.getBoundingClientRect();
        const texts = stage.find("Text");
        const labelIndex = texts.findIndex((node) => (node.text?.() ?? "") === label);
        if (labelIndex < 0) continue;
        const textPos = texts[labelIndex]!.getAbsolutePosition?.() ?? { x: 0, y: 0 };
        let best: { dist: number; x: number; y: number } | null = null;
        for (const diamond of stage.find("RegularPolygon")) {
          if ((diamond.sides?.() ?? 0) !== 4) continue;
          const pos = diamond.getAbsolutePosition?.() ?? { x: 0, y: 0 };
          const dist = Math.hypot(pos.x - textPos.x, pos.y - textPos.y);
          const candidate = {
            dist,
            x: stageRect.left + pos.x,
            y: stageRect.top + pos.y,
          };
          if (!best || candidate.dist < best.dist) best = candidate;
        }
        if (best == null) {
          throw new Error(`chip-names diamond missing for label: ${label}`);
        }
        return { x: Math.round(best.x), y: Math.round(best.y) };
      }
      throw new Error(`chip-names band label missing: ${label}`);
    },
    { bandLabel, collector: KONVA_STAGE_COLLECTOR },
  );
}

async function prepareChipNamesMilestoneDateInView(
  page: Page,
  isoDate: string,
): Promise<void> {
  await page.getByRole("button", { name: "全体", exact: true }).click();
  await page.locator(".timeline-body").waitFor({ state: "visible" });
  const mod = process.platform === "darwin" ? "Meta" : "Control";
  await expect
    .poll(
      async () => {
        try {
          const pointer = await pointerOnChipNamesMilestoneDiamondByDate(page, isoDate);
          const timeline = await page.locator(".timeline").boundingBox();
          const band = await page.locator(".milestone-band").boundingBox();
          if (timeline == null || band == null || pointer == null) {
            return false;
          }
          return (
            pointer.x >= timeline.x + 8 &&
            pointer.x <= timeline.x + timeline.width - 8 &&
            pointer.y >= band.y + 8 &&
            pointer.y <= band.y + band.height - 8
          );
        } catch {
          return false;
        }
      },
      { timeout: 90_000 },
    )
    .toBe(true);
  const metrics = await readPlaygroundDayViewHorizontalMetrics(page);
  const targetViewportX =
    daysBetween(CHIP_NAMES_TIMELINE_START, parseDate(isoDate)) * metrics.pxPerDay -
    metrics.scrollX;
  const body = await page.locator(".timeline-body").boundingBox();
  if (body == null) return;
  await page.locator(".timeline-body").click({ force: true });
  if (targetViewportX < 72) {
    for (let step = 0; step < 4; step += 1) {
      await page.keyboard.press(`${mod}+ArrowLeft`);
    }
  } else if (targetViewportX > body.width - 72) {
    for (let step = 0; step < 4; step += 1) {
      await page.keyboard.press(`${mod}+ArrowRight`);
    }
  }
}

test.describe("playground milestone date chip names fixture", () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await bootNormalPage(page, 5173, { clearLocalStorage: true });
    await openScheduleFile(page, chartSpaceMilestoneChipNamesSchedulePath);
    await waitForTitle(page, "AI活用PoC推進プロジェクト（playground）");
    await page.locator(".timeline-body").waitFor({ state: "visible" });
    await page
      .getByRole("group", { name: "表示の切り替え" })
      .getByRole("button", { name: "日", exact: true })
      .click();
  });

  test("shows milestone hover date chip for short and visually empty names", async ({ page }) => {
    requireKonva();
    await page.getByRole("button", { name: "全体", exact: true }).click();
    await expect
      .poll(
        async () => {
          try {
            const pointer = await pointerOnChipNamesMilestoneDiamondByBandLabel(page, "短名");
            const timeline = await page.locator(".timeline").boundingBox();
            if (timeline == null) return false;
            return (
              pointer.x >= timeline.x + 8 &&
              pointer.x <= timeline.x + timeline.width - 8
            );
          } catch {
            return false;
          }
        },
        { timeout: 90_000 },
      )
      .toBe(true);
    const shortPointer = await pointerOnChipNamesMilestoneDiamondByBandLabel(page, "短名");
    await page.mouse.move(shortPointer.x, shortPointer.y);
    await expect
      .poll(async () => page.locator(".milestone-date-chip").count(), { timeout: 15_000 })
      .toBeGreaterThan(0);
    const shortText = await page.locator(".milestone-date-chip-label").innerText();
    expect(shortText).toBe(fmtShort(parseDate("2026-08-15")));

    await page.mouse.move(0, 0);
    await expect
      .poll(
        async () => {
          try {
            const pointer = await pointerOnChipNamesMilestoneDiamondByBandLabel(page, "\u200b");
            const timeline = await page.locator(".timeline").boundingBox();
            if (timeline == null) return false;
            return (
              pointer.x >= timeline.x + 8 &&
              pointer.x <= timeline.x + timeline.width - 8
            );
          } catch {
            return false;
          }
        },
        { timeout: 90_000 },
      )
      .toBe(true);
    const emptyPointer = await pointerOnChipNamesMilestoneDiamondByBandLabel(page, "\u200b");
    await page.mouse.move(emptyPointer.x, emptyPointer.y);
    await expect
      .poll(async () => page.locator(".milestone-date-chip").count(), { timeout: 15_000 })
      .toBeGreaterThan(0);
    const emptyText = await page.locator(".milestone-date-chip-label").innerText();
    expect(emptyText).toBe(fmtShort(parseDate("2026-08-16")));
  });
});
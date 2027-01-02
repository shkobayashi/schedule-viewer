import { expect, type Page } from "playwright/test";
import chartSpaceMilestoneMatrixFixture from "../fixtures/chart-space-milestone-matrix.schedule.json" with {
  type: "json",
};
import {
  fmtShort,
  parseDate,
} from "../../../src/shared/date/dates.ts";
import {
  addDays,
  daysBetween,
} from "../../../src/shared/date/utcDays.ts";
import { dragDateChipSize } from "../../../src/shared/chart-space/model/dragDateChipSize.ts";
import { computeTimelineRange } from "../../../src/core/schedule/timeline.ts";
import { monthHeaderLabelWidth } from "../../../src/shared/chart-space/model/monthHeader.ts";
import {
  layoutMilestoneBand,
  MILESTONE_LABEL_GAP,
} from "../../../src/features/milestone/model/milestoneBandLayout.ts";
import { CHART_LAYER_Z_INDEX_BAND_HOVER } from "../../../src/shared/chart-space/model/chartLayers.ts";
import type { ChartScreenRect } from "./chartScreenRect.ts";
import { dragSidebarResizer, wheelShiftHorizontalOnChart } from "./nav.ts";
import {
  readHeaderGridSpacing,
  readMovableHeaderClientX,
  waitForFitToWidthSettled,
} from "./session.ts";

export const PLAYGROUND_MATRIX_MILESTONES = [
  {
    id: "first-segment",
    milestoneName: "事業部長承認（経営会議付議前の前提確認）",
  },
  {
    id: "later-lane",
    milestoneName: "セキュリティレビュー通過（脆弱性対応完了）",
  },
  {
    id: "later-group",
    milestoneName: "要件確定（スコープ・受入条件の合意）",
  },
] as const;

export const PLAYGROUND_MATRIX_SCALES = [
  { scale: "1", uiScale: 1, headerHeight: 40 },
  { scale: "2", uiScale: 2, headerHeight: 80 },
] as const;

export const PLAYGROUND_MATRIX_SCROLLS = ["before", "after"] as const;

export const PLAYGROUND_MATRIX_CHIP_OPERATIONS = ["hover", "drag"] as const;

export const PLAYGROUND_MATRIX_SHORT_NAME_MILESTONE = "短名";


export type PlaygroundMatrixMilestone = (typeof PLAYGROUND_MATRIX_MILESTONES)[number];
export type PlaygroundMatrixScale = (typeof PLAYGROUND_MATRIX_SCALES)[number];
export type PlaygroundMatrixScroll = (typeof PLAYGROUND_MATRIX_SCROLLS)[number];
export type PlaygroundMatrixChipOperation =
  (typeof PLAYGROUND_MATRIX_CHIP_OPERATIONS)[number];

export type PlaygroundMilestoneMatrixCell = {
  target: PlaygroundMatrixMilestone;
  scale: PlaygroundMatrixScale;
  scroll: PlaygroundMatrixScroll;
};

export type PlaygroundMilestoneDateChipMatrixCell = PlaygroundMilestoneMatrixCell & {
  operation: PlaygroundMatrixChipOperation;
};

export const PLAYGROUND_TIMELINE_RANGE = computeTimelineRange(
  chartSpaceMilestoneMatrixFixture.categories ?? [],
  chartSpaceMilestoneMatrixFixture.milestones,
  "2026-12-24",
  chartSpaceMilestoneMatrixFixture.outline,
);
export const PLAYGROUND_TIMELINE_START = PLAYGROUND_TIMELINE_RANGE.timelineStart;
const SCROLL_AFTER_MIN_DELTA = 48;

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

const LINE_HEIGHT_FACTOR = 1.25;

export function playgroundMilestoneBandLabelTexts(
  milestoneName: string,
  pxPerDay: number,
  uiScale: number,
): readonly [fullName: string, displayLabel: string] {
  const milestone = milestoneRecordByName(milestoneName);
  const displayLabel =
    bandLayoutForPlayground(pxPerDay, uiScale).displayLabels.get(milestone.id) ??
    milestone.name;
  return [milestone.name, displayLabel];
}

export function milestoneBandKonvaTextMatches(
  text: string,
  fullName: string,
  displayLabel: string,
): boolean {
  if (text === fullName || text === displayLabel) {
    return true;
  }
  if (!text.endsWith("…")) {
    return false;
  }
  const prefix = text.slice(0, -1);
  if (prefix.length < 2) {
    return false;
  }
  return fullName.startsWith(prefix) && displayLabel.startsWith(prefix);
}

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

async function readTimelineBodyScrollXFromDom(page: Page): Promise<number> {
  const raw = await page.locator(".timeline-body").getAttribute("data-timeline-scroll-x");
  if (raw == null) {
    throw new Error("data-timeline-scroll-x missing on .timeline-body");
  }
  const scrollX = Number(raw);
  if (!Number.isFinite(scrollX)) {
    throw new Error("data-timeline-scroll-x on .timeline-body is not a finite number");
  }
  return scrollX;
}

export async function readPlaygroundDayViewHorizontalMetrics(page: Page): Promise<{
  pxPerDay: number;
  scrollX: number;
  bodyStageLeft: number;
}> {
  const scrollX = await readTimelineBodyScrollXFromDom(page);
  try {
    const probe = await readDayViewHeaderColumnProbe(page);
    const pxPerDayFromGrid = await readHeaderGridSpacing(page);
    const pxPerDayFromHeader = pxPerDayFromHeaderClientColumns(probe.dayColumns);
    const pxPerDay = pxPerDayFromGrid ?? pxPerDayFromHeader;
    return { pxPerDay, scrollX, bodyStageLeft: probe.bodyStageLeft };
  } catch {
    const pxPerDay = (await readHeaderGridSpacing(page)) ?? 40;
    const bodyStageLeft = await page
      .locator(".timeline-body")
      .evaluate((el) => Math.round(el.getBoundingClientRect().left));
    return {
      pxPerDay,
      scrollX,
      bodyStageLeft,
    };
  }
}

async function readVisibleDayDates(page: Page): Promise<Date[]> {
  const probe = await readDayViewHeaderColumnProbe(page);
  let year = 2026;
  let previousDate: Date | null = null;
  const dates: Date[] = [];
  for (const column of probe.dayColumns) {
    let date = new Date(Date.UTC(year, column.month - 1, column.day));
    if (previousDate != null && date.getTime() <= previousDate.getTime()) {
      year += 1;
      date = new Date(Date.UTC(year, column.month - 1, column.day));
    }
    previousDate = date;
    dates.push(date);
  }
  return dates;
}

async function isMilestoneDiamondInChartViewport(
  page: Page,
  rect: ChartScreenRect,
): Promise<boolean> {
  const timeline = await page.locator(".timeline").boundingBox();
  const band = await page.locator(".milestone-band").boundingBox();
  if (timeline == null || band == null) {
    return false;
  }
  const centerX = Math.round((rect.left + rect.right) / 2);
  const centerY = Math.round((rect.top + rect.bottom) / 2);
  const margin = 4;
  return (
    centerX >= timeline.x + margin &&
    centerX <= timeline.x + timeline.width - margin &&
    centerY >= band.y + margin &&
    centerY <= band.y + band.height - margin
  );
}

export async function readStrictMilestoneBandKonvaLabelText(
  page: Page,
  milestoneName: string,
  pxPerDay: number,
  uiScale: number,
): Promise<string | null> {
  const [fullName, displayLabel] = playgroundMilestoneBandLabelTexts(
    milestoneName,
    pxPerDay,
    uiScale,
  );
  return page.evaluate(
    ({ fullName, displayLabel, collector }) => {
      const matches = (text: string): boolean => {
        if (text === fullName || text === displayLabel) return true;
        if (!text.endsWith("…")) return false;
        const prefix = text.slice(0, -1);
        if (prefix.length < 2) return false;
        return fullName.startsWith(prefix) && displayLabel.startsWith(prefix);
      };
      const stages = eval(collector) as Array<{
        container?: () => HTMLElement | null;
        find: (selector: string) => Array<{ text?: () => string }>;
      }>;
      for (const stage of stages) {
        const container = stage.container?.();
        if (!(container instanceof HTMLElement)) continue;
        if (!container.closest(".milestone-band")) continue;
        for (const node of stage.find("Text")) {
          const text = node.text?.() ?? "";
          if (matches(text)) {
            return text;
          }
        }
      }
      return null;
    },
    { fullName, displayLabel, collector: KONVA_STAGE_COLLECTOR },
  );
}

export async function pointerOnPlaygroundMilestoneBandLabelHoverPoint(
  page: Page,
  milestoneName: string,
  pxPerDay: number,
  uiScale: number,
): Promise<{ x: number; y: number; text: string } | null> {
  const [fullName, displayLabel] = playgroundMilestoneBandLabelTexts(
    milestoneName,
    pxPerDay,
    uiScale,
  );
  return page.evaluate(
    ({ fullName, displayLabel, collector }) => {
      const matches = (text: string): boolean => {
        if (text === fullName || text === displayLabel) return true;
        if (!text.endsWith("…")) return false;
        const prefix = text.slice(0, -1);
        if (prefix.length < 2) return false;
        return fullName.startsWith(prefix) && displayLabel.startsWith(prefix);
      };
      const stages = eval(collector) as Array<{
        container?: () => HTMLElement | null;
        find: (selector: string) => Array<{
          text?: () => string;
          getClientRect?: (config?: {
            skipStroke?: boolean;
            skipShadow?: boolean;
          }) => { x: number; y: number; width: number; height: number };
        }>;
      }>;
      for (const stage of stages) {
        const container = stage.container?.();
        if (!(container instanceof HTMLElement)) continue;
        if (!container.closest(".milestone-band")) continue;
        const stageRect = container.getBoundingClientRect();
        for (const node of stage.find("Text")) {
          const text = node.text?.() ?? "";
          if (!matches(text)) continue;
          const rect = node.getClientRect?.({
            skipStroke: true,
            skipShadow: true,
          }) ?? { x: 0, y: 0, width: 0, height: 0 };
          const hoverText =
            displayLabel.includes("…") && displayLabel !== fullName ? displayLabel : text;
          return {
            x: Math.round(stageRect.left + rect.x + Math.max(1, rect.width - 2)),
            y: Math.round(stageRect.top + rect.y + rect.height / 2),
            text: hoverText,
          };
        }
      }
      return null;
    },
    { fullName, displayLabel, collector: KONVA_STAGE_COLLECTOR },
  );
}

export async function pointerOnPlaygroundMilestoneBandLabelForMilestone(
  page: Page,
  milestoneName: string,
  pxPerDay: number,
  uiScale: number,
): Promise<{ x: number; y: number; text: string } | null> {
  const [fullName, displayLabel] = playgroundMilestoneBandLabelTexts(
    milestoneName,
    pxPerDay,
    uiScale,
  );
  return page.evaluate(
    ({ fullName, displayLabel, collector }) => {
      const matches = (text: string): boolean => {
        if (text === fullName || text === displayLabel) return true;
        if (!text.endsWith("…")) return false;
        const prefix = text.slice(0, -1);
        if (prefix.length < 2) return false;
        return fullName.startsWith(prefix) && displayLabel.startsWith(prefix);
      };
      const stages = eval(collector) as Array<{
        container?: () => HTMLElement | null;
        find: (selector: string) => Array<{
          text?: () => string;
          getClientRect?: (config?: {
            skipStroke?: boolean;
            skipShadow?: boolean;
          }) => { x: number; y: number; width: number; height: number };
        }>;
      }>;
      for (const stage of stages) {
        const container = stage.container?.();
        if (!(container instanceof HTMLElement)) continue;
        if (!container.closest(".milestone-band")) continue;
        const stageRect = container.getBoundingClientRect();
        for (const node of stage.find("Text")) {
          const text = node.text?.() ?? "";
          if (!matches(text)) continue;
          const rect = node.getClientRect?.({
            skipStroke: true,
            skipShadow: true,
          }) ?? { x: 0, y: 0, width: 0, height: 0 };
          return {
            x: Math.round(stageRect.left + rect.x + rect.width / 2),
            y: Math.round(stageRect.top + rect.y + rect.height / 2),
            text,
          };
        }
      }
      return null;
    },
    { fullName, displayLabel, collector: KONVA_STAGE_COLLECTOR },
  );
}

export async function pointerOnPlaygroundMilestoneBandLabel(
  page: Page,
  bandLabelText: string,
): Promise<{ x: number; y: number } | null> {
  return page.evaluate(
    ({ label, collector }) => {
      const stages = eval(collector) as Array<{
        container?: () => HTMLElement | null;
        find: (selector: string) => Array<{
          text?: () => string;
          getClientRect?: (config?: {
            skipStroke?: boolean;
            skipShadow?: boolean;
          }) => { x: number; y: number; width: number; height: number };
        }>;
      }>;
      for (const stage of stages) {
        const container = stage.container?.();
        if (!(container instanceof HTMLElement)) continue;
        if (!container.closest(".milestone-band")) continue;
        const stageRect = container.getBoundingClientRect();
        for (const node of stage.find("Text")) {
          const text = node.text?.() ?? "";
          if (text !== label) continue;
          const rect = node.getClientRect?.({
            skipStroke: true,
            skipShadow: true,
          }) ?? { x: 0, y: 0, width: 0, height: 0 };
          return {
            x: Math.round(stageRect.left + rect.x + rect.width / 2),
            y: Math.round(stageRect.top + rect.y + rect.height / 2),
          };
        }
      }
      return null;
    },
    { label: bandLabelText, collector: KONVA_STAGE_COLLECTOR },
  );
}

export async function readPlaygroundKonvaMilestoneDiamondScreenRect(
  page: Page,
  milestoneName: string,
  pxPerDay: number,
  uiScale: number,
): Promise<ChartScreenRect | null> {
  const [fullName, displayLabel] = playgroundMilestoneBandLabelTexts(
    milestoneName,
    pxPerDay,
    uiScale,
  );
  const box = await page.evaluate(
    ({ fullName, displayLabel, collector }) => {
      const matches = (text: string): boolean => {
        if (text === fullName) return true;
        if (displayLabel !== "" && text === displayLabel) return true;
        if (!text.endsWith("…")) return false;
        const prefix = text.slice(0, -1);
        if (prefix.length < 2) return false;
        return fullName.startsWith(prefix) && (displayLabel === "" || displayLabel.startsWith(prefix));
      };
      const stages = eval(collector) as Array<{
        container?: () => HTMLElement | null;
        find: (selector: string) => Array<{
          sides?: () => number;
          getAbsolutePosition?: () => { x: number; y: number };
          getClientRect?: (config?: {
            skipStroke?: boolean;
            skipShadow?: boolean;
          }) => { x: number; y: number; width: number; height: number };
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
          return matches(text);
        });
        if (labelIndex < 0) continue;
        const text = texts[labelIndex]!;
        const textPos = text.getAbsolutePosition?.() ?? { x: 0, y: 0 };
        let best: {
          dist: number;
          left: number;
          top: number;
          right: number;
          bottom: number;
        } | null = null;
        for (const diamond of diamonds) {
          if ((diamond.sides?.() ?? 0) !== 4) continue;
          const pos = diamond.getAbsolutePosition?.() ?? { x: 0, y: 0 };
          const dist = Math.hypot(pos.x - textPos.x, pos.y - textPos.y);
          const clientRect = diamond.getClientRect?.({
            skipStroke: true,
            skipShadow: true,
          }) ?? { x: 0, y: 0, width: 0, height: 0 };
          const left = stageRect.left + clientRect.x;
          const top = stageRect.top + clientRect.y;
          const right = stageRect.left + clientRect.x + clientRect.width;
          const bottom = stageRect.top + clientRect.y + clientRect.height;
          const candidate = { dist, left, top, right, bottom };
          if (!best || candidate.dist < best.dist) best = candidate;
        }
        if (best) {
          return {
            left: best.left,
            top: best.top,
            right: best.right,
            bottom: best.bottom,
          };
        }
      }
      return null;
    },
    { fullName, displayLabel, collector: KONVA_STAGE_COLLECTOR },
  );
  if (box == null) {
    if (displayLabel === "" && fullName !== "") {
      return readPlaygroundKonvaMilestoneDiamondScreenRectByBandGeometry(
        page,
        milestoneName,
        pxPerDay,
        uiScale,
      );
    }
    return null;
  }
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

async function readPlaygroundKonvaMilestoneDiamondScreenRectByBandGeometry(
  page: Page,
  milestoneName: string,
  pxPerDay: number,
  uiScale: number,
): Promise<ChartScreenRect | null> {
  const milestone = milestoneRecordByName(milestoneName);
  const scrollX = await readTimelineBodyScrollXFromDom(page);
  const targetViewportX = milestoneBandViewportX(milestone.date, pxPerDay, scrollX);
  const targetBandY = playgroundMilestoneLayoutCenterY(milestoneName, pxPerDay, uiScale);
  const maxDist = milestoneTypography(uiScale).diamondSize;
  const box = await page.evaluate(
    ({ targetX, targetY, maxDistPx, collector }) => {
      const stages = eval(collector) as Array<{
        container?: () => HTMLElement | null;
        find: (selector: string) => Array<{
          sides?: () => number;
          text?: () => string;
          getAbsolutePosition?: () => { x: number; y: number };
          getClientRect?: (config?: {
            skipStroke?: boolean;
            skipShadow?: boolean;
          }) => { x: number; y: number; width: number; height: number };
        }>;
      }>;
      const candidates: Array<{
        dist: number;
        left: number;
        top: number;
        right: number;
        bottom: number;
      }> = [];
      let stageWidth = 0;
      for (const stage of stages) {
        const container = stage.container?.();
        if (!(container instanceof HTMLElement)) continue;
        if (!container.closest(".milestone-band")) continue;
        const stageRect = container.getBoundingClientRect();
        stageWidth = stageRect.width;
        const diamonds = stage.find("RegularPolygon").filter(
          (diamond) => (diamond.sides?.() ?? 0) === 4,
        );
        for (const textNode of stage.find("Text")) {
          if ((textNode.text?.() ?? "") !== "") continue;
          const textPos = textNode.getAbsolutePosition?.() ?? { x: 0, y: 0 };
          let nearest: {
            dist: number;
            pos: { x: number; y: number };
            clientRect: { x: number; y: number; width: number; height: number };
          } | null = null;
          for (const diamond of diamonds) {
            const pos = diamond.getAbsolutePosition?.() ?? { x: 0, y: 0 };
            const dist = Math.hypot(pos.x - textPos.x, pos.y - textPos.y);
            const clientRect = diamond.getClientRect?.({
              skipStroke: true,
              skipShadow: true,
            }) ?? { x: 0, y: 0, width: 0, height: 0 };
            if (nearest == null || dist < nearest.dist) {
              nearest = { dist, pos, clientRect };
            }
          }
          if (nearest == null) continue;
          if (Math.abs(nearest.pos.y - targetY) > maxDistPx) continue;
          candidates.push({
            dist: Math.hypot(nearest.pos.x - targetX, nearest.pos.y - targetY),
            left: stageRect.left + nearest.clientRect.x,
            top: stageRect.top + nearest.clientRect.y,
            right: stageRect.left + nearest.clientRect.x + nearest.clientRect.width,
            bottom: stageRect.top + nearest.clientRect.y + nearest.clientRect.height,
          });
        }
      }
      const near = candidates.filter((candidate) => candidate.dist <= maxDistPx);
      const pool =
        near.length > 0
          ? near
          : targetX >= -maxDistPx &&
              targetX <= stageWidth + maxDistPx &&
              candidates.length === 1
            ? candidates
            : [];
      let best: (typeof candidates)[number] | null = null;
      for (const candidate of pool) {
        if (best == null || candidate.dist < best.dist) best = candidate;
      }
      if (best == null) return null;
      return {
        left: best.left,
        top: best.top,
        right: best.right,
        bottom: best.bottom,
      };
    },
    {
      targetX: targetViewportX,
      targetY: targetBandY,
      maxDistPx: maxDist,
      collector: KONVA_STAGE_COLLECTOR,
    },
  );
  if (box == null) {
    return null;
  }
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

export async function pointerOnPlaygroundMilestoneDiamondKonva(
  page: Page,
  milestoneName: string,
  pxPerDay: number,
  uiScale: number,
): Promise<{ x: number; y: number } | null> {
  const rect = await readPlaygroundKonvaMilestoneDiamondScreenRect(
    page,
    milestoneName,
    pxPerDay,
    uiScale,
  );
  if (rect == null) {
    return null;
  }
  return {
    x: Math.round((rect.left + rect.right) / 2),
    y: Math.round((rect.top + rect.bottom) / 2),
  };
}

async function focusTimelineBodyForChartPan(page: Page): Promise<void> {
  const body = page.locator(".timeline-body");
  const box = await body.boundingBox();
  if (box == null) {
    throw new Error("timeline body missing for chart pan");
  }
  const x = Math.round(box.x + Math.min(48, Math.max(8, box.width * 0.25)));
  const y = Math.round(box.y + Math.min(48, Math.max(8, box.height * 0.35)));
  await page.mouse.click(x, y);
}

async function nudgeChartTowardPlaygroundMilestoneDate(
  page: Page,
  milestoneName: string,
): Promise<void> {
  await focusTimelineBodyForChartPan(page);
  const milestone = milestoneRecordByName(milestoneName);
  const targetDate = parseDate(milestone.date);
  const mod = process.platform === "darwin" ? "Meta" : "Control";
  let visibleDates: Date[];
  try {
    visibleDates = await readVisibleDayDates(page);
  } catch {
    await resetPlaygroundDayViewScroll(page);
    await wheelShiftHorizontalOnChart(page, 420);
    return;
  }
  if (visibleDates.length === 0) {
    await wheelShiftHorizontalOnChart(page, 420);
    return;
  }
  const minVisible = visibleDates[0]!;
  const maxVisible = visibleDates[visibleDates.length - 1]!;
  if (targetDate.getTime() < minVisible.getTime()) {
    const dayGap = daysBetween(targetDate, minVisible);
    const steps = Math.min(48, Math.max(1, Math.ceil(dayGap / 2)));
    for (let step = 0; step < steps; step += 1) {
      await page.keyboard.press(`${mod}+ArrowLeft`);
    }
    return;
  }
  if (targetDate.getTime() > maxVisible.getTime()) {
    const dayGap = daysBetween(maxVisible, targetDate);
    const steps = Math.min(48, Math.max(1, Math.ceil(dayGap / 2)));
    for (let step = 0; step < steps; step += 1) {
      await page.keyboard.press(`${mod}+ArrowRight`);
    }
    return;
  }
  const metrics = await readPlaygroundDayViewHorizontalMetrics(page);
  const contentX = daysBetween(PLAYGROUND_TIMELINE_START, targetDate) * metrics.pxPerDay;
  const expectedClientX = Math.round(metrics.bodyStageLeft + contentX - metrics.scrollX);
  const body = await page.locator(".timeline-body").boundingBox();
  if (body == null) {
    await wheelShiftHorizontalOnChart(page, 320);
    return;
  }
  const margin = 72;
  if (expectedClientX < body.x + margin) {
    await page.keyboard.press(`${mod}+ArrowLeft`);
    await page.keyboard.press(`${mod}+ArrowLeft`);
  } else if (expectedClientX > body.x + body.width - margin) {
    await page.keyboard.press(`${mod}+ArrowRight`);
    await page.keyboard.press(`${mod}+ArrowRight`);
  } else {
    await wheelShiftHorizontalOnChart(page, 180);
  }
}

function charWidth(ch: string, fontSize: number): number {
  return ch.charCodeAt(0) > 0xff ? fontSize : fontSize * 0.62;
}

function wrapHoverLines(text: string, maxWidth: number, fontSize: number): string[] {
  if (maxWidth <= 0) return [];
  const lines: string[] = [];
  let current = "";
  let currentWidth = 0;
  for (const ch of text) {
    const chW = charWidth(ch, fontSize);
    if (current.length > 0 && currentWidth + chW > maxWidth) {
      lines.push(current);
      current = ch;
      currentWidth = chW;
    } else {
      current += ch;
      currentWidth += chW;
    }
  }
  if (current.length > 0) lines.push(current);
  return lines;
}

function truncateLastHoverLine(line: string, maxWidth: number, fontSize: number): string {
  const ellipsis = "…";
  const ellipsisWidth = monthHeaderLabelWidth(ellipsis, fontSize);
  let width = 0;
  let out = "";
  for (const ch of line) {
    const chW = charWidth(ch, fontSize);
    if (width + chW + ellipsisWidth > maxWidth) break;
    out += ch;
    width += chW;
  }
  return out.length > 0 ? `${out}${ellipsis}` : ellipsis;
}

export function independentHoverLabelLayout(input: {
  fullName: string;
  fontSize: number;
  anchorX: number;
  labelTopY: number;
  chartWidth: number;
  maxHeightPx: number;
}): { leftPx: number; topPx: number; widthPx: number; heightPx: number } {
  const lineHeight = input.fontSize * LINE_HEIGHT_FACTOR;
  const fullWidth = monthHeaderLabelWidth(input.fullName, input.fontSize);
  const blockWidth = Math.min(fullWidth, input.chartWidth);
  let left = input.anchorX;
  if (left + blockWidth > input.chartWidth) {
    left = Math.max(0, input.chartWidth - blockWidth);
  }
  const wrapWidth = Math.max(1, Math.min(blockWidth, input.chartWidth - left));

  let lines = wrapHoverLines(input.fullName, wrapWidth, input.fontSize);
  const maxLines = Math.max(1, Math.floor(input.maxHeightPx / lineHeight));
  if (lines.length > maxLines) {
    lines = lines.slice(0, maxLines);
    lines[maxLines - 1] = truncateLastHoverLine(
      lines[maxLines - 1]!,
      wrapWidth,
      input.fontSize,
    );
  }

  return {
    leftPx: left,
    topPx: input.labelTopY,
    widthPx: wrapWidth,
    heightPx: lines.length * lineHeight,
  };
}

export function playgroundMilestoneLayoutCenterY(
  milestoneName: string,
  pxPerDay: number,
  uiScale: number,
): number {
  const milestone = milestoneRecordByName(milestoneName);
  const bandLayout = bandLayoutForPlayground(pxPerDay, uiScale);
  const centerY = bandLayout.centerYById.get(milestone.id);
  if (centerY == null) {
    throw new Error(`band centerY missing for ${milestoneName}`);
  }
  return centerY;
}

function milestoneRecordByName(name: string) {
  const milestone = chartSpaceMilestoneMatrixFixture.milestones.find((entry) => entry.name === name);
  if (milestone == null) {
    throw new Error(`chart-space milestone matrix fixture milestone missing: ${name}`);
  }
  return milestone;
}

export function bandLayoutForPlayground(pxPerDay: number, uiScale: number) {
  const fontSize = Math.round(11 * uiScale);
  const diamondSize = Math.max(8, Math.round(11 * uiScale));
  const laneHeight = Math.round(26 * uiScale);
  const visibleGroupIds = new Set(
    chartSpaceMilestoneMatrixFixture.milestoneGroups.map((group) => group.id),
  );
  return layoutMilestoneBand(
    chartSpaceMilestoneMatrixFixture.milestoneGroups,
    chartSpaceMilestoneMatrixFixture.milestones,
    visibleGroupIds,
    pxPerDay,
    fontSize,
    diamondSize,
    laneHeight,
    "screen",
  );
}

export function milestoneTypography(uiScale: number): {
  fontSize: number;
  diamondSize: number;
  laneHeight: number;
  radius: number;
} {
  const fontSize = Math.round(11 * uiScale);
  const diamondSize = Math.max(8, Math.round(11 * uiScale));
  const laneHeight = Math.round(26 * uiScale);
  return {
    fontSize,
    diamondSize,
    laneHeight,
    radius: diamondSize / 2,
  };
}

async function readTimelineChartWidth(page: Page): Promise<number> {
  return page.locator(".timeline").evaluate((el) => Math.round(el.getBoundingClientRect().width));
}

async function readTimelineOriginClient(page: Page): Promise<{ left: number; top: number }> {
  return page.locator(".timeline").evaluate((el) => {
    const rect = el.getBoundingClientRect();
    return { left: Math.round(rect.left), top: Math.round(rect.top) };
  });
}

async function readBandHostTopClient(page: Page): Promise<number> {
  return page
    .locator(".timeline-milestone-band-host")
    .evaluate((el) => Math.round(el.getBoundingClientRect().top));
}

async function readRoundedHeaderHeight(page: Page): Promise<number> {
  return page
    .locator(".timeline-header")
    .evaluate((el) => Math.round(el.getBoundingClientRect().height));
}

async function readMilestoneBandStageOrigin(page: Page): Promise<{ left: number; top: number }> {
  return page.evaluate((collector) => {
    const stages = eval(collector) as Array<{
      container?: () => HTMLElement | null;
    }>;
    for (const stage of stages) {
      const container = stage.container?.();
      if (!(container instanceof HTMLElement)) continue;
      if (!container.closest(".milestone-band")) continue;
      const rect = container.getBoundingClientRect();
      return { left: Math.round(rect.left), top: Math.round(rect.top) };
    }
    throw new Error("milestone band konva stage missing");
  }, KONVA_STAGE_COLLECTOR);
}

export function milestoneBandViewportX(
  milestoneDate: string,
  pxPerDay: number,
  scrollX: number,
): number {
  return daysBetween(PLAYGROUND_TIMELINE_START, parseDate(milestoneDate)) * pxPerDay - scrollX;
}

export async function expectedMilestoneDiamondScreenRect(
  page: Page,
  milestoneName: string,
  uiScale: number,
  pxPerDay: number,
  scrollX: number,
): Promise<ChartScreenRect> {
  const milestone = milestoneRecordByName(milestoneName);
  const typography = milestoneTypography(uiScale);
  const bandLayout = bandLayoutForPlayground(pxPerDay, uiScale);
  const centerY = bandLayout.centerYById.get(milestone.id);
  if (centerY == null) {
    throw new Error(`band centerY missing for ${milestoneName}`);
  }
  const viewportX = milestoneBandViewportX(milestone.date, pxPerDay, scrollX);
  const stageOrigin = await readMilestoneBandStageOrigin(page);
  const centerScreenX = stageOrigin.left + viewportX;
  const centerScreenY = stageOrigin.top + centerY;
  const left = Math.round(centerScreenX - typography.radius);
  const top = Math.round(centerScreenY - typography.radius);
  const right = Math.round(centerScreenX + typography.radius);
  const bottom = Math.round(centerScreenY + typography.radius);
  return {
    left,
    top,
    right,
    bottom,
    width: right - left,
    height: bottom - top,
  };
}

async function readMaxHoverHeightPx(
  page: Page,
  headerHeight: number,
  labelTopY: number,
  fontSize: number,
): Promise<number> {
  return page.evaluate(
    ({ headerHeightPx, labelTopYBand, fontSizePx }) => {
      const labelTopScreen = headerHeightPx + labelTopYBand;
      return Math.max(fontSizePx * 1.25, window.innerHeight - labelTopScreen - 8);
    },
    { headerHeightPx: headerHeight, labelTopYBand: labelTopY, fontSizePx: fontSize },
  );
}

export async function readDiamondBandViewportCenter(
  page: Page,
  milestoneName: string,
  pxPerDay: number,
  uiScale: number,
  _scrollX: number,
): Promise<{ x: number; y: number; radius: number }> {
  const [fullName, displayLabel] = playgroundMilestoneBandLabelTexts(
    milestoneName,
    pxPerDay,
    uiScale,
  );
  const { radius } = milestoneTypography(uiScale);
  const fromKonva = await page.evaluate(
    ({ fullName, displayLabel, radiusPx, collector }) => {
      const matches = (text: string): boolean => {
        if (text === fullName || text === displayLabel) return true;
        if (!text.endsWith("…")) return false;
        const prefix = text.slice(0, -1);
        if (prefix.length < 2) return false;
        return fullName.startsWith(prefix) && displayLabel.startsWith(prefix);
      };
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
        const texts = stage.find("Text");
        const labelIndex = texts.findIndex((node) => {
          const text = node.text?.() ?? "";
          return matches(text);
        });
        if (labelIndex < 0) continue;
        const textPos = texts[labelIndex]!.getAbsolutePosition?.() ?? { x: 0, y: 0 };
        const diamonds = stage.find("RegularPolygon");
        let best: { dist: number; x: number; y: number } | null = null;
        for (const diamond of diamonds) {
          if ((diamond.sides?.() ?? 0) !== 4) continue;
          const pos = diamond.getAbsolutePosition?.() ?? { x: 0, y: 0 };
          const dist = Math.hypot(pos.x - textPos.x, pos.y - textPos.y);
          const candidate = { dist, x: pos.x, y: pos.y };
          if (!best || candidate.dist < best.dist) best = candidate;
        }
        if (best) {
          return { x: best.x, y: best.y, radius: radiusPx };
        }
      }
      return null;
    },
    { fullName, displayLabel, radiusPx: radius, collector: KONVA_STAGE_COLLECTOR },
  );
  if (fromKonva != null) {
    return fromKonva;
  }
  const pointer = await pointerOnPlaygroundMilestoneDiamond(
    page,
    milestoneName,
    pxPerDay,
    uiScale,
    _scrollX,
  );
  if (pointer == null) {
    throw new Error(`milestone band diamond missing: ${milestoneName}`);
  }
  return page.evaluate(
    ({ clientX, clientY, radiusPx }) => {
      const host = document.querySelector(".milestone-band");
      const stageEl =
        host instanceof HTMLElement
          ? (host.querySelector(".konvajs-content") ?? host.querySelector("canvas"))
          : null;
      if (!(stageEl instanceof HTMLElement)) {
        throw new Error("milestone band stage missing");
      }
      const stageRect = stageEl.getBoundingClientRect();
      return {
        x: clientX - stageRect.left,
        y: clientY - stageRect.top,
        radius: radiusPx,
      };
    },
    { clientX: pointer.x, clientY: pointer.y, radiusPx: radius },
  );
}

export function truncatedBandLabelForMilestone(
  milestoneName: string,
  pxPerDay: number,
  uiScale: number,
): string {
  const milestone = milestoneRecordByName(milestoneName);
  const bandLayout = bandLayoutForPlayground(pxPerDay, uiScale);
  const displayLabel = bandLayout.displayLabels.get(milestone.id) ?? milestone.name;
  if (displayLabel === milestone.name) {
    throw new Error(`expected truncated band label for hover: ${milestoneName}`);
  }
  return displayLabel;
}

async function readUiScaleFromPage(page: Page): Promise<number> {
  return page.evaluate(() => {
    const raw = getComputedStyle(document.documentElement).getPropertyValue("--s").trim();
    return Number(raw) || 1;
  });
}

export async function readPlaygroundMilestoneDiamondScreenRect(
  page: Page,
  milestoneName: string,
  pxPerDay: number,
  uiScale: number,
  scrollX: number,
): Promise<ChartScreenRect> {
  const pointer = await pointerOnPlaygroundMilestoneDiamond(
    page,
    milestoneName,
    pxPerDay,
    uiScale,
    scrollX,
  );
  if (pointer == null) {
    throw new Error(`playground milestone diamond missing: ${milestoneName}`);
  }
  const { radius } = milestoneTypography(uiScale);
  const left = Math.round(pointer.x - radius);
  const top = Math.round(pointer.y - radius);
  const right = Math.round(pointer.x + radius);
  const bottom = Math.round(pointer.y + radius);
  return {
    left,
    top,
    right,
    bottom,
    width: right - left,
    height: bottom - top,
  };
}

export async function pointerOnPlaygroundMilestoneDiamond(
  page: Page,
  milestoneName: string,
  pxPerDay: number,
  uiScale: number,
  scrollX: number,
): Promise<{ x: number; y: number } | null> {
  const konvaPointer = await pointerOnPlaygroundMilestoneDiamondKonva(
    page,
    milestoneName,
    pxPerDay,
    uiScale,
  );
  if (konvaPointer != null) {
    return konvaPointer;
  }
  const milestone = milestoneRecordByName(milestoneName);
  const bandLayout = bandLayoutForPlayground(pxPerDay, uiScale);
  const centerY = bandLayout.centerYById.get(milestone.id);
  if (centerY == null) {
    return null;
  }
  const date = parseDate(milestone.date);
  const viewportX = daysBetween(PLAYGROUND_TIMELINE_START, date) * pxPerDay - scrollX;
  return page.evaluate(
    ({ targetX, targetY, collector }) => {
      const stages = eval(collector) as Array<{
        container?: () => HTMLElement | null;
        find: (selector: string) => Array<{
          sides?: () => number;
          getAbsolutePosition?: () => { x: number; y: number };
        }>;
      }>;
      let best: { dist: number; x: number; y: number } | null = null;
      for (const stage of stages) {
        const container = stage.container?.();
        if (!(container instanceof HTMLElement)) continue;
        if (!container.closest(".milestone-band")) continue;
        const stageRect = container.getBoundingClientRect();
        for (const diamond of stage.find("RegularPolygon")) {
          if ((diamond.sides?.() ?? 0) !== 4) continue;
          const pos = diamond.getAbsolutePosition?.() ?? { x: 0, y: 0 };
          if (Math.abs(pos.y - targetY) > 2) continue;
          const dist = Math.abs(pos.x - targetX);
          const candidate = {
            dist,
            x: stageRect.left + pos.x,
            y: stageRect.top + pos.y,
          };
          if (!best || candidate.dist < best.dist) best = candidate;
        }
      }
      return best;
    },
    {
      targetX: viewportX,
      targetY: centerY,
      collector: KONVA_STAGE_COLLECTOR,
    },
  );
}

export async function resetPlaygroundDayViewScroll(page: Page): Promise<void> {
  await page
    .getByRole("group", { name: "表示の切り替え" })
    .getByRole("button", { name: "日", exact: true })
    .click();
}

export async function preparePlaygroundMilestoneCell(
  page: Page,
  milestoneName: string,
  options: {
    preserveHorizontalScroll?: boolean;
    skipViewReset?: boolean;
    skipNudge?: boolean;
  } = {},
): Promise<void> {
  if (!options.preserveHorizontalScroll && !options.skipViewReset) {
    await resetPlaygroundDayViewScroll(page);
  }
  let nudgeCount = 0;
  let fitApplied = false;
  await expect
    .poll(
      async () => {
        const pxPerDay = (await readHeaderGridSpacing(page)) ?? 40;
        const uiScale = await readUiScaleFromPage(page);
        const rect = await readPlaygroundKonvaMilestoneDiamondScreenRect(
          page,
          milestoneName,
          pxPerDay,
          uiScale,
        );
        if (rect != null && (await isMilestoneDiamondInChartViewport(page, rect))) {
          return true;
        }
        if (options.skipNudge) {
          return false;
        }
        if (!fitApplied && nudgeCount >= 20) {
          await page.getByRole("button", { name: "全体", exact: true }).click();
          if (await page.locator(".timeline-body").isVisible().catch(() => false)) {
            await waitForFitToWidthSettled(page);
          }
          fitApplied = true;
          await resetPlaygroundDayViewScroll(page);
          nudgeCount = 0;
          return false;
        }
        await nudgeChartTowardPlaygroundMilestoneDate(page, milestoneName);
        nudgeCount += 1;
        return false;
      },
      { timeout: 120_000 },
    )
    .toBe(true);
}

export async function scrollPlaygroundMilestoneAfter(
  page: Page,
  milestoneName: string,
): Promise<void> {
  const pxPerDay = (await readHeaderGridSpacing(page)) ?? 40;
  const uiScale = await readUiScaleFromPage(page);
  const before = await readPlaygroundKonvaMilestoneDiamondScreenRect(
    page,
    milestoneName,
    pxPerDay,
    uiScale,
  );
  if (before == null) {
    throw new Error(`konva milestone diamond missing before scroll: ${milestoneName}`);
  }
  let scrollXContentBefore: number | null;
  try {
    scrollXContentBefore = (await readPlaygroundDayViewHorizontalMetrics(page)).scrollX;
  } catch {
    scrollXContentBefore = null;
  }
  const headerClientBefore = await readMovableHeaderClientX(page);
  const mod = process.platform === "darwin" ? "Meta" : "Control";
  await focusTimelineBodyForChartPan(page);
  const wheelDeltas = [400, -400, 280, -280, 520, -520] as const;
  for (let attempt = 0; attempt < 32; attempt += 1) {
    if (attempt % 3 === 2) {
      for (let step = 0; step < 4; step += 1) {
        await page.keyboard.press(`${mod}+ArrowRight`);
      }
    } else {
      await wheelShiftHorizontalOnChart(page, wheelDeltas[attempt % wheelDeltas.length]!);
    }
    const after = await readPlaygroundKonvaMilestoneDiamondScreenRect(
      page,
      milestoneName,
      pxPerDay,
      uiScale,
    );
    if (after != null && Math.abs(after.left - before.left) >= SCROLL_AFTER_MIN_DELTA) {
      return;
    }
    if (scrollXContentBefore != null) {
      try {
        const scrollAfter = (await readPlaygroundDayViewHorizontalMetrics(page)).scrollX;
        if (Math.abs(scrollAfter - scrollXContentBefore) >= SCROLL_AFTER_MIN_DELTA) {
          return;
        }
      } catch {
        // day header temporarily unreadable while zoom tier changes
      }
    }
    const headerClientAfter = await readMovableHeaderClientX(page);
    if (
      headerClientBefore != null &&
      headerClientAfter != null &&
      Math.abs(headerClientAfter - headerClientBefore) >= SCROLL_AFTER_MIN_DELTA
    ) {
      return;
    }
  }
  throw new Error(`milestone did not shift ${SCROLL_AFTER_MIN_DELTA}px after scroll: ${milestoneName}`);
}

export async function expectedHoverOverlayScreenRect(
  page: Page,
  milestoneName: string,
  uiScale: number,
  pxPerDay: number,
  scrollX: number,
): Promise<ChartScreenRect> {
  const milestone = milestoneRecordByName(milestoneName);
  const typography = milestoneTypography(uiScale);
  const bandLayout = bandLayoutForPlayground(pxPerDay, uiScale);
  const displayLabel = bandLayout.displayLabels.get(milestone.id) ?? milestone.name;
  const konvaLabel = await readStrictMilestoneBandKonvaLabelText(
    page,
    milestoneName,
    pxPerDay,
    uiScale,
  );
  const bandShowsTruncation =
    (konvaLabel != null && bandLabelHidesFullName(milestone.name, konvaLabel)) ||
    bandLabelHidesFullName(milestone.name, displayLabel);
  if (!bandShowsTruncation) {
    throw new Error(`expected truncated band label for hover: ${milestoneName}`);
  }

  const centerY = bandLayout.centerYById.get(milestone.id);
  if (centerY == null) {
    throw new Error(`band centerY missing for ${milestoneName}`);
  }

  const viewportX = milestoneBandViewportX(milestone.date, pxPerDay, scrollX);
  const labelX = viewportX + typography.radius + MILESTONE_LABEL_GAP;
  const labelTopY = centerY - typography.fontSize / 2;

  const headerHeight = await readRoundedHeaderHeight(page);
  if (headerHeight !== PLAYGROUND_MATRIX_SCALES.find((s) => s.uiScale === uiScale)?.headerHeight) {
    throw new Error(
      `header height mismatch at uiScale ${uiScale}: ${headerHeight}`,
    );
  }

  const chartWidth = await readTimelineChartWidth(page);
  const maxHeightPx = await readMaxHoverHeightPx(
    page,
    headerHeight,
    labelTopY,
    typography.fontSize,
  );
  const labelLayout = independentHoverLabelLayout({
    fullName: milestone.name,
    fontSize: typography.fontSize,
    anchorX: labelX,
    labelTopY,
    chartWidth,
    maxHeightPx,
  });

  const timeline = await readTimelineOriginClient(page);
  const overlayLeft = labelLayout.leftPx;
  const overlayTop = Math.max(headerHeight + labelLayout.topPx, headerHeight);
  const overlayRight = overlayLeft + labelLayout.widthPx;
  const overlayBottom = overlayTop + labelLayout.heightPx;

  return {
    left: Math.round(timeline.left + overlayLeft),
    top: Math.round(timeline.top + overlayTop),
    right: Math.round(timeline.left + overlayRight),
    bottom: Math.round(timeline.top + overlayBottom),
    width: Math.round(labelLayout.widthPx),
    height: Math.round(labelLayout.heightPx),
  };
}

export async function expectedDiamondScreenTop(
  page: Page,
  milestoneName: string,
  uiScale: number,
  pxPerDay: number,
): Promise<number> {
  const milestone = milestoneRecordByName(milestoneName);
  const typography = milestoneTypography(uiScale);
  const bandLayout = bandLayoutForPlayground(pxPerDay, uiScale);
  const centerY = bandLayout.centerYById.get(milestone.id);
  if (centerY == null) {
    throw new Error(`band centerY missing for ${milestoneName}`);
  }
  const bandHostTop = await readBandHostTopClient(page);
  const headerHeight = await readRoundedHeaderHeight(page);
  const timeline = await readTimelineOriginClient(page);
  const expectedBandHostTop = timeline.top + headerHeight;
  if (bandHostTop !== expectedBandHostTop) {
    throw new Error(`band host top ${bandHostTop} expected ${expectedBandHostTop}`);
  }
  return Math.round(bandHostTop + centerY - typography.radius);
}

export async function readOverlayZIndex(page: Page): Promise<number> {
  return page.locator(".milestone-hover-overlay").evaluate((el) => {
    const z = getComputedStyle(el).zIndex;
    const parsed = Number(z);
    if (!Number.isFinite(parsed)) {
      throw new Error(`overlay z-index is not numeric: ${z}`);
    }
    return parsed;
  });
}

export { CHART_LAYER_Z_INDEX_BAND_HOVER };

export async function forEachPlaygroundMilestoneMatrixCell(
  run: (cell: PlaygroundMilestoneMatrixCell) => void | Promise<void>,
): Promise<void> {
  for (const target of PLAYGROUND_MATRIX_MILESTONES) {
    for (const scale of PLAYGROUND_MATRIX_SCALES) {
      for (const scroll of PLAYGROUND_MATRIX_SCROLLS) {
        await run({ target, scale, scroll });
      }
    }
  }
}

async function zoomChartPxPerDayOut(
  page: Page,
  options: { waitForTier?: boolean } = {},
): Promise<void> {
  const mod = process.platform === "darwin" ? "Meta" : "Control";
  const before = (await readHeaderGridSpacing(page)) ?? 40;
  await focusTimelineBodyForChartPan(page);
  const wheelDeltas = [-560, 560, -720, 720] as const;
  for (const delta of wheelDeltas) {
    await page.keyboard.down(mod);
    await page.mouse.wheel(0, delta);
    await page.mouse.wheel(0, delta);
    await page.keyboard.up(mod);
    const after = await readHeaderGridSpacing(page);
    if (after != null && after < before) {
      return;
    }
  }
  if (options.waitForTier === false) {
    return;
  }
  try {
    await expect
      .poll(async () => {
        const after = await readHeaderGridSpacing(page);
        return after != null && after < before;
      }, { timeout: 8_000 })
      .toBe(true);
  } catch {
    // Already at the widest day tier for this view; truncation may come from layout only.
  }
}

function isTruncatedBandLabel(fullName: string, bandText: string): boolean {
  return bandText.includes("…") && bandText !== fullName;
}

function bandLabelHidesFullName(fullName: string, bandText: string): boolean {
  if (fullName === "") return false;
  if (bandText === "") return true;
  return isTruncatedBandLabel(fullName, bandText);
}

export function playgroundLayoutBandLabelTruncatedAtPx(
  milestoneName: string,
  pxPerDay: number,
  uiScale: number,
): boolean {
  const [fullName, displayLabel] = playgroundMilestoneBandLabelTexts(
    milestoneName,
    pxPerDay,
    uiScale,
  );
  return bandLabelHidesFullName(fullName, displayLabel);
}

export async function ensurePlaygroundBandLabelTruncatedInLayout(
  page: Page,
  milestoneName: string,
  uiScale: number,
): Promise<number> {
  const tierGroup = page.getByRole("group", { name: "表示の切り替え" });
  for (const tier of ["日", "週", "月"] as const) {
    await tierGroup.getByRole("button", { name: tier, exact: true }).click();
    const pxPerDay = (await readHeaderGridSpacing(page)) ?? 40;
    if (playgroundLayoutBandLabelTruncatedAtPx(milestoneName, pxPerDay, uiScale)) {
      return pxPerDay;
    }
  }
  let lastPxPerDay = (await readHeaderGridSpacing(page)) ?? 40;
  await tierGroup.getByRole("button", { name: "日", exact: true }).click();
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const pxPerDay = (await readHeaderGridSpacing(page)) ?? lastPxPerDay;
    lastPxPerDay = pxPerDay;
    if (playgroundLayoutBandLabelTruncatedAtPx(milestoneName, pxPerDay, uiScale)) {
      return pxPerDay;
    }
    const fullName = milestoneRecordByName(milestoneName).name;
    const konvaLabel = await readStrictMilestoneBandKonvaLabelText(
      page,
      milestoneName,
      pxPerDay,
      uiScale,
    );
    if (konvaLabel != null && bandLabelHidesFullName(fullName, konvaLabel)) {
      return pxPerDay;
    }
    await zoomChartPxPerDayOut(page);
  }
  throw new Error(
    `hover label not truncated at pxPerDay ${lastPxPerDay} for ${milestoneName}`,
  );
}

export async function resolvePlaygroundTruncatedBandLabel(
  page: Page,
  milestoneName: string,
  uiScale: number,
): Promise<{ pxPerDay: number; truncated: string }> {
  await resetPlaygroundDayViewScroll(page);
  const timelineWidth = await page
    .locator(".timeline")
    .evaluate((el) => Math.round(el.getBoundingClientRect().width));
  if (timelineWidth > 820) {
    await dragSidebarResizer(page, timelineWidth - 820);
  }
  const fullName = milestoneRecordByName(milestoneName).name;
  let lastPxPerDay = 40;
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const pxPerDay = (await readHeaderGridSpacing(page)) ?? lastPxPerDay;
    lastPxPerDay = pxPerDay;
    const konvaLabel = await readStrictMilestoneBandKonvaLabelText(
      page,
      milestoneName,
      pxPerDay,
      uiScale,
    );
    if (konvaLabel != null && bandLabelHidesFullName(fullName, konvaLabel)) {
      return { pxPerDay, truncated: konvaLabel };
    }
    const [, layoutDisplay] = playgroundMilestoneBandLabelTexts(
      milestoneName,
      pxPerDay,
      uiScale,
    );
    if (bandLabelHidesFullName(fullName, layoutDisplay)) {
      return { pxPerDay, truncated: layoutDisplay };
    }
    await zoomChartPxPerDayOut(page);
  }
  throw new Error(
    `hover label not truncated at pxPerDay ${lastPxPerDay} for ${milestoneName}`,
  );
}

export async function ensurePlaygroundMilestoneInView(
  page: Page,
  milestoneName: string,
): Promise<void> {
  await expect
    .poll(
      async () => {
        const pxPerDay = (await readHeaderGridSpacing(page)) ?? 40;
        const uiScale = await readUiScaleFromPage(page);
        const rect = await readPlaygroundKonvaMilestoneDiamondScreenRect(
          page,
          milestoneName,
          pxPerDay,
          uiScale,
        );
        if (rect != null && (await isMilestoneDiamondInChartViewport(page, rect))) {
          return true;
        }
        await nudgeChartTowardPlaygroundMilestoneDate(page, milestoneName);
        return false;
      },
      { timeout: 60_000 },
    )
    .toBe(true);
}

export async function hoverTruncatedMilestoneLabel(
  page: Page,
  milestoneName: string,
  uiScale: number,
  options: { skipDayViewReset?: boolean } = {},
): Promise<{ pxPerDay: number }> {
  if (!options.skipDayViewReset) {
    await resetPlaygroundDayViewScroll(page);
  }
  await preparePlaygroundMilestoneCell(page, milestoneName, {
    preserveHorizontalScroll: options.skipDayViewReset === true,
    skipViewReset: options.skipDayViewReset === true,
  });
  const fullName = milestoneRecordByName(milestoneName).name;
  await preparePlaygroundMilestoneCell(page, milestoneName, {
    skipViewReset: true,
    preserveHorizontalScroll: options.skipDayViewReset === true,
  });
  const pxForLabel = (await readHeaderGridSpacing(page)) ?? 40;
  const [, layoutDisplayLabel] = playgroundMilestoneBandLabelTexts(
    milestoneName,
    pxForLabel,
    uiScale,
  );
  if (layoutDisplayLabel === "" && fullName !== "") {
    const scrollX = await readTimelineBodyScrollXFromDom(page);
    const diamondPointer = await pointerOnPlaygroundMilestoneDiamondByBandGeometry(
      page,
      milestoneName,
      pxForLabel,
      uiScale,
      scrollX,
    );
    await page.mouse.move(diamondPointer.x, diamondPointer.y);
    await expectHoveredMilestoneDateChip(page, milestoneName);
    await expect
      .poll(async () => page.locator(".milestone-hover-overlay").count(), {
        timeout: 15_000,
      })
      .toBeGreaterThan(0);
    return { pxPerDay: pxForLabel };
  }
  const canvasLabel = await readStrictMilestoneBandKonvaLabelText(
    page,
    milestoneName,
    pxForLabel,
    uiScale,
  );
  let labelPointer: { x: number; y: number; text: string } | null = null;
  if (canvasLabel != null && isTruncatedBandLabel(fullName, canvasLabel)) {
    labelPointer = await pointerOnPlaygroundMilestoneBandLabelForMilestone(
      page,
      milestoneName,
      pxForLabel,
      uiScale,
    );
  }
  if (labelPointer == null) {
    labelPointer = await pointerOnPlaygroundMilestoneBandLabelHoverPoint(
      page,
      milestoneName,
      pxForLabel,
      uiScale,
    );
  }
  if (labelPointer == null) {
    throw new Error(`milestone band label pointer missing: ${milestoneName}`);
  }
  if (
    !isTruncatedBandLabel(fullName, labelPointer.text) &&
    !isTruncatedBandLabel(fullName, layoutDisplayLabel)
  ) {
    throw new Error(`expected truncated band label on canvas for hover: ${milestoneName}`);
  }
  await page.mouse.move(labelPointer.x, labelPointer.y);
  await expectHoveredMilestoneDateChip(page, milestoneName);
  await expect
    .poll(async () => page.locator(".milestone-hover-overlay").count(), {
      timeout: 15_000,
    })
    .toBeGreaterThan(0);
  return { pxPerDay: pxForLabel };
}

async function expectHoveredMilestoneDateChip(
  page: Page,
  milestoneName: string,
): Promise<void> {
  const expectedChip = playgroundMilestoneSavedDateChipLabel(milestoneName);
  await expect
    .poll(
      async () => {
        const chip = page.locator(".milestone-date-chip-label");
        if ((await chip.count()) === 0) return "";
        return (await chip.innerText()).trim();
      },
      { timeout: 15_000 },
    )
    .toBe(expectedChip);
}

export function isoDatePlusDays(iso: string, days: number): string {
  return addDays(parseDate(iso), days).toISOString().slice(0, 10);
}

const MILESTONE_DATE_CHIP_DRAG_DELTA_DAYS = 3;

/** 日付チップと帯ドラッグ日付の gap（`timelineDragDateChipMetrics` と同じ式、overlay 関数は使わない）。 */
export function independentMilestoneDateChipGap(headerHeight: number): number {
  return Math.max(4, Math.round((4 * headerHeight) / 40));
}

export function independentMilestoneDateChipTypography(headerHeight: number): {
  dateFontSize: number;
  datePadX: number;
  datePadY: number;
  gap: number;
} {
  const scale = headerHeight / 40;
  return {
    dateFontSize: Math.max(8, Math.round(11 * scale)),
    datePadX: Math.max(3, Math.round(4 * scale)),
    datePadY: Math.max(1, Math.round(2 * scale)),
    gap: independentMilestoneDateChipGap(headerHeight),
  };
}

/** ひし形上端の帯 Stage y（`milestoneDiamondTopY` は呼ばない）。 */
export function independentMilestoneDiamondTopBandStageY(
  milestoneName: string,
  pxPerDay: number,
  uiScale: number,
): number {
  const centerY = playgroundMilestoneLayoutCenterY(milestoneName, pxPerDay, uiScale);
  const { diamondSize } = milestoneTypography(uiScale);
  return centerY - diamondSize / 2;
}

export function independentMilestoneDragDeltaDays(
  startViewportX: number,
  endViewportX: number,
  pxPerDay: number,
  scrollX: number,
): number {
  const dateAtViewportX = (viewportX: number): Date =>
    addDays(PLAYGROUND_TIMELINE_START, (viewportX + scrollX) / pxPerDay);
  return daysBetween(
    dateAtViewportX(startViewportX),
    dateAtViewportX(endViewportX),
  );
}

/** ドラッグ中の日付チップ表示文字（本番の resolve 系は使わない）。 */
export function independentMilestoneDragChipLabelText(
  milestoneName: string,
  startViewportX: number,
  currentViewportX: number,
  pxPerDay: number,
  scrollX: number,
): string {
  const milestone = milestoneRecordByName(milestoneName);
  const deltaDays = independentMilestoneDragDeltaDays(
    startViewportX,
    currentViewportX,
    pxPerDay,
    scrollX,
  );
  return fmtShort(addDays(parseDate(milestone.date), deltaDays));
}

export function playgroundMilestoneSavedDateChipLabel(milestoneName: string): string {
  return fmtShort(parseDate(milestoneRecordByName(milestoneName).date));
}

/** 日付チップの横位置をチャート幅へ clamp した `.timeline` 内の left（独立期待値）。 */
export function independentMilestoneDateChipClampedTimelineLeft(
  centerViewportX: number,
  chipWidth: number,
  chartWidth: number,
): number {
  const unclamped = centerViewportX - chipWidth / 2;
  const maxLeft = Math.max(0, chartWidth - chipWidth);
  return Math.max(0, Math.min(unclamped, maxLeft));
}

export function independentMilestoneDateChipTimelineRect(input: {
  centerViewportX: number;
  diamondTopBandStageY: number;
  text: string;
  headerHeight: number;
  chartWidth: number;
}): ChartScreenRect {
  const typography = independentMilestoneDateChipTypography(input.headerHeight);
  const size = dragDateChipSize(
    input.text,
    typography.dateFontSize,
    typography.datePadX,
    typography.datePadY,
  );
  const anchorTimelineY = input.headerHeight + input.diamondTopBandStageY;
  const left = independentMilestoneDateChipClampedTimelineLeft(
    input.centerViewportX,
    size.width,
    input.chartWidth,
  );
  const top = anchorTimelineY - size.height - typography.gap;
  const right = left + size.width;
  const bottom = top + size.height;
  return {
    left,
    top,
    right,
    bottom,
    width: size.width,
    height: size.height,
  };
}

export async function expectedMilestoneDateChipScreenRectForHover(
  page: Page,
  milestoneName: string,
  uiScale: number,
  pxPerDay: number,
  scrollX: number,
): Promise<ChartScreenRect> {
  const milestone = milestoneRecordByName(milestoneName);
  const text = fmtShort(parseDate(milestone.date));
  const resolvedScrollX = await readTimelineBodyScrollXFromDom(page);
  const resolvedPxPerDay = pxPerDay;
  const headerHeight = await readRoundedHeaderHeight(page);
  const chartWidth = await readTimelineChartWidth(page);
  const diamondTop = independentMilestoneDiamondTopBandStageY(
    milestoneName,
    pxPerDay,
    uiScale,
  );
  const timeline = await readTimelineOriginClient(page);
  void scrollX;
  const centerViewportX = milestoneBandViewportX(
    milestone.date,
    resolvedPxPerDay,
    resolvedScrollX,
  );
  const layout = independentMilestoneDateChipTimelineRect({
    centerViewportX,
    diamondTopBandStageY: diamondTop,
    text,
    headerHeight,
    chartWidth,
  });
  return milestoneDateChipScreenRectFromTimelineLayout(timeline, layout);
}

export async function expectedMilestoneDateChipScreenRectForDrag(input: {
  page: Page;
  milestoneName: string;
  uiScale: number;
  pxPerDay: number;
  scrollX: number;
  startViewportX: number;
  currentViewportX: number;
}): Promise<ChartScreenRect> {
  const milestone = milestoneRecordByName(input.milestoneName);
  const centerViewportX = await readMilestoneDiamondKonvaViewportX(
    input.page,
    input.milestoneName,
    input.pxPerDay,
    input.uiScale,
  );
  const delta = independentMilestoneDragDeltaDays(
    input.startViewportX,
    centerViewportX,
    input.pxPerDay,
    input.scrollX,
  );
  const text = fmtShort(addDays(parseDate(milestone.date), delta));
  const headerHeight = await readRoundedHeaderHeight(input.page);
  const chartWidth = await readTimelineChartWidth(input.page);
  const diamondTop = independentMilestoneDiamondTopBandStageY(
    input.milestoneName,
    input.pxPerDay,
    input.uiScale,
  );
  const timeline = await readTimelineOriginClient(input.page);
  const layout = independentMilestoneDateChipTimelineRect({
    centerViewportX,
    diamondTopBandStageY: diamondTop,
    text,
    headerHeight,
    chartWidth,
  });
  return milestoneDateChipScreenRectFromTimelineLayout(timeline, layout);
}

export function expectMilestoneDateChipScreenEdgesMatch(
  chip: ChartScreenRect,
  expected: ChartScreenRect,
): void {
  expect(chip.left).toBe(expected.left);
  expect(chip.right).toBe(expected.right);
  expect(chip.top).toBe(expected.top);
  expect(chip.bottom).toBe(expected.bottom);
}

export async function readMilestoneDateChipDomScreenRect(
  page: Page,
): Promise<ChartScreenRect> {
  const box = await page.evaluate(() => {
    const el = document.querySelector(".milestone-date-chip");
    if (!(el instanceof HTMLElement)) {
      throw new Error("milestone-date-chip missing");
    }
    const rect = el.getBoundingClientRect();
    return {
      left: rect.left,
      top: rect.top,
      right: rect.right,
      bottom: rect.bottom,
    };
  });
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

function milestoneDateChipScreenRectFromTimelineLayout(
  timeline: { left: number; top: number },
  layout: ChartScreenRect,
): ChartScreenRect {
  const left = Math.round(timeline.left + layout.left);
  const top = Math.round(timeline.top + layout.top);
  const right = Math.round(timeline.left + layout.left + layout.width);
  const bottom = Math.round(timeline.top + layout.top + layout.height);
  return {
    left,
    top,
    right,
    bottom,
    width: layout.width,
    height: layout.height,
  };
}

export async function readMilestoneDiamondKonvaViewportX(
  page: Page,
  milestoneName: string,
  pxPerDay: number,
  uiScale: number,
): Promise<number> {
  const scrollX = await readTimelineBodyScrollXFromDom(page);
  const center = await readDiamondBandViewportCenter(
    page,
    milestoneName,
    pxPerDay,
    uiScale,
    scrollX,
  );
  return center.x;
}

export async function pointerOnPlaygroundMilestoneDiamondByBandGeometry(
  page: Page,
  milestoneName: string,
  pxPerDay: number,
  uiScale: number,
  scrollX: number,
): Promise<{ x: number; y: number }> {
  const milestone = milestoneRecordByName(milestoneName);
  const targetViewportX = milestoneBandViewportX(milestone.date, pxPerDay, scrollX);
  const targetBandY = playgroundMilestoneLayoutCenterY(milestoneName, pxPerDay, uiScale);
  const maxDist = milestoneTypography(uiScale).diamondSize;
  return page.evaluate(
    ({ targetX, targetY, maxDistPx, collector }) => {
      const stages = eval(collector) as Array<{
        container?: () => HTMLElement | null;
        find: (selector: string) => Array<{
          sides?: () => number;
          getAbsolutePosition?: () => { x: number; y: number };
        }>;
      }>;
      let best: { dist: number; x: number; y: number } | null = null;
      for (const stage of stages) {
        const container = stage.container?.();
        if (!(container instanceof HTMLElement)) continue;
        if (!container.closest(".milestone-band")) continue;
        const stageRect = container.getBoundingClientRect();
        for (const diamond of stage.find("RegularPolygon")) {
          if ((diamond.sides?.() ?? 0) !== 4) continue;
          const pos = diamond.getAbsolutePosition?.() ?? { x: 0, y: 0 };
          const dist = Math.hypot(pos.x - targetX, pos.y - targetY);
          const candidate = {
            dist,
            x: stageRect.left + pos.x,
            y: stageRect.top + pos.y,
          };
          if (!best || candidate.dist < best.dist) best = candidate;
        }
      }
      if (best == null || best.dist > maxDistPx) {
        throw new Error("milestone diamond missing for band geometry pointer");
      }
      return { x: Math.round(best.x), y: Math.round(best.y) };
    },
    {
      targetX: targetViewportX,
      targetY: targetBandY,
      maxDistPx: maxDist,
      collector: KONVA_STAGE_COLLECTOR,
    },
  );
}

export async function hoverPlaygroundMilestoneDiamondForDateChip(
  page: Page,
  milestoneName: string,
  pxPerDay: number,
  uiScale: number,
): Promise<void> {
  const resolvedUiScale = await readUiScaleFromPage(page);
  if (resolvedUiScale !== uiScale) {
    throw new Error(`uiScale mismatch: page ${resolvedUiScale} expected ${uiScale}`);
  }
  const px = (await readHeaderGridSpacing(page)) ?? pxPerDay;
  const scrollX = await readTimelineBodyScrollXFromDom(page);
  const pointer = await pointerOnPlaygroundMilestoneDiamondByBandGeometry(
    page,
    milestoneName,
    px,
    uiScale,
    scrollX,
  );
  await page.mouse.move(pointer.x, pointer.y);
  await expect
    .poll(async () => page.locator(".milestone-date-chip").count(), {
      timeout: 15_000,
    })
    .toBeGreaterThan(0);
}

export async function holdPlaygroundMilestoneDiamondDragForDateChip(
  page: Page,
  milestoneName: string,
  uiScale: number,
  dragDeltaPx: number,
): Promise<{
  startViewportX: number;
  currentViewportX: number;
  chipLabelText: string;
}> {
  const pxPerDay =
    (await readHeaderGridSpacing(page)) ??
    (await readPlaygroundDayViewHorizontalMetrics(page)).pxPerDay;
  const scrollX = await readTimelineBodyScrollXFromDom(page);
  const startViewportX = milestoneBandViewportX(
    milestoneRecordByName(milestoneName).date,
    pxPerDay,
    scrollX,
  );
  const pointer = await pointerOnPlaygroundMilestoneDiamondByBandGeometry(
    page,
    milestoneName,
    pxPerDay,
    uiScale,
    scrollX,
  );
  await page.locator(".timeline-body").click({ force: true, timeout: 5_000 });
  await page.mouse.move(pointer.x, pointer.y);
  await page.mouse.down();
  await page.mouse.move(pointer.x + dragDeltaPx, pointer.y, { steps: 12 });
  let chipLabelText = "";
  await expect
    .poll(async () => {
      const chip = page.locator(".milestone-date-chip");
      if ((await chip.count()) === 0) return false;
      chipLabelText = (await chip.locator(".milestone-date-chip-label").innerText()).trim();
      return chipLabelText.length > 0;
    }, { timeout: 15_000 })
    .toBe(true);
  const currentViewportX = await readMilestoneDiamondKonvaViewportX(
    page,
    milestoneName,
    pxPerDay,
    uiScale,
  );
  return { startViewportX, currentViewportX, chipLabelText };
}

export async function releasePlaygroundMilestoneDiamondDrag(page: Page): Promise<void> {
  await page.mouse.up();
  await expect
    .poll(async () => page.locator(".milestone-date-chip").count(), { timeout: 10_000 })
    .toBe(0);
}

export function milestoneDateChipDragDeltaPx(pxPerDay: number): number {
  return Math.round(MILESTONE_DATE_CHIP_DRAG_DELTA_DAYS * pxPerDay);
}

export async function scrollPlaygroundUntilMilestoneDateChipClamped(
  page: Page,
  milestoneName: string,
  edge: "left" | "right",
): Promise<{ pxPerDay: number; uiScale: number; scrollX: number }> {
  const uiScale = await readUiScaleFromPage(page);
  const headerHeight = await readRoundedHeaderHeight(page);
  const chartWidth = await readTimelineChartWidth(page);
  const milestone = milestoneRecordByName(milestoneName);
  const mod = process.platform === "darwin" ? "Meta" : "Control";
  await focusTimelineBodyForChartPan(page);
  for (let step = 0; step < 240; step += 1) {
    const metrics = await readPlaygroundDayViewHorizontalMetrics(page);
    const typography = independentMilestoneDateChipTypography(headerHeight);
    const size = dragDateChipSize(
      fmtShort(parseDate(milestone.date)),
      typography.dateFontSize,
      typography.datePadX,
      typography.datePadY,
    );
    const centerViewportX = milestoneBandViewportX(
      milestone.date,
      metrics.pxPerDay,
      metrics.scrollX,
    );
    const unclampedLeft = centerViewportX - size.width / 2;
    const clampedLeft = independentMilestoneDateChipClampedTimelineLeft(
      centerViewportX,
      size.width,
      chartWidth,
    );
    const maxClampLeft = Math.max(0, chartWidth - size.width);
    const diamondScreen = await readPlaygroundKonvaMilestoneDiamondScreenRect(
      page,
      milestoneName,
      metrics.pxPerDay,
      uiScale,
    );
    if (
      edge === "left" &&
      diamondScreen != null &&
      clampedLeft === 0 &&
      unclampedLeft < 0
    ) {
      return {
        pxPerDay: metrics.pxPerDay,
        uiScale,
        scrollX: metrics.scrollX,
      };
    }
    const timelineBox = await page.locator(".timeline").boundingBox();
    const diamondInChart =
      diamondScreen != null &&
      timelineBox != null &&
      (await isMilestoneDiamondInChartViewport(page, diamondScreen));
    if (
      edge === "right" &&
      diamondInChart &&
      clampedLeft === maxClampLeft &&
      centerViewportX + size.width / 2 > chartWidth
    ) {
      const scrollX = await readTimelineBodyScrollXFromDom(page);
      return {
        pxPerDay: metrics.pxPerDay,
        uiScale,
        scrollX,
      };
    }
    if (edge === "right") {
      if (diamondScreen == null) {
        await wheelShiftHorizontalOnChart(page, 400);
        continue;
      }
      if (!diamondInChart) {
        await nudgeChartTowardPlaygroundMilestoneDate(page, milestoneName);
        continue;
      }
      await focusTimelineBodyForChartPan(page);
      await wheelShiftHorizontalOnChart(page, -520);
      if (step % 2 === 1) {
        for (let key = 0; key < 6; key += 1) {
          await page.keyboard.press(`${mod}+ArrowLeft`);
        }
      }
      continue;
    }
    if (diamondScreen == null) {
      await wheelShiftHorizontalOnChart(page, -400);
      continue;
    }
    await wheelShiftHorizontalOnChart(page, -520);
    if (step % 3 === 2) {
      for (let key = 0; key < 6; key += 1) {
        await page.keyboard.press(`${mod}+ArrowLeft`);
      }
    }
  }
  throw new Error(`milestone date chip ${edge} clamp not reached: ${milestoneName}`);
}

export async function forEachPlaygroundMilestoneDateChipMatrixCell(
  run: (cell: PlaygroundMilestoneDateChipMatrixCell) => void | Promise<void>,
): Promise<void> {
  for (const target of PLAYGROUND_MATRIX_MILESTONES) {
    for (const scale of PLAYGROUND_MATRIX_SCALES) {
      for (const scroll of PLAYGROUND_MATRIX_SCROLLS) {
        for (const operation of PLAYGROUND_MATRIX_CHIP_OPERATIONS) {
          await run({ target, scale, scroll, operation });
        }
      }
    }
  }
}
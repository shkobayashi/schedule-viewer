import type { Page } from "playwright/test";
import playgroundSchedule from "../../../examples/playground.schedule.json" with {
  type: "json",
};
import { addDays, daysBetween, parseDate } from "../../../src/model/dates.ts";
import { computeTimelineRange } from "../../../src/model/timeline.ts";
import { monthHeaderLabelWidth } from "../../../src/model/monthHeader.ts";
import {
  layoutMilestoneBand,
  MILESTONE_LABEL_GAP,
} from "../../../src/features/milestone/model/milestoneBandLayout.ts";
import { CHART_LAYER_Z_INDEX_BAND_HOVER } from "../../../src/shared/chart-space/model/chartLayers.ts";
import type { ChartScreenRect } from "./chartScreenRect.ts";
import { expect } from "playwright/test";
import { wheelShiftHorizontalOnChart } from "./nav.ts";
import { readChartScrollXProbe, readHeaderGridSpacing, waitForFitToWidthSettled } from "./session.ts";
import {
  pointerOnMilestoneDiamond,
  pointerOnMilestoneLabel,
  readMilestoneBandKonvaLabelText,
} from "./konvaUi.ts";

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

export type PlaygroundMatrixMilestone = (typeof PLAYGROUND_MATRIX_MILESTONES)[number];
export type PlaygroundMatrixScale = (typeof PLAYGROUND_MATRIX_SCALES)[number];
export type PlaygroundMatrixScroll = (typeof PLAYGROUND_MATRIX_SCROLLS)[number];

export type PlaygroundMilestoneMatrixCell = {
  target: PlaygroundMatrixMilestone;
  scale: PlaygroundMatrixScale;
  scroll: PlaygroundMatrixScroll;
};

export const PLAYGROUND_TIMELINE_RANGE = computeTimelineRange(
  playgroundSchedule.categories ?? [],
  playgroundSchedule.milestones,
  "2026-12-24",
);
export const PLAYGROUND_TIMELINE_START = PLAYGROUND_TIMELINE_RANGE.timelineStart;
const SCROLL_AFTER_MIN_DELTA = 48;

const LINE_HEIGHT_FACTOR = 1.25;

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
  const milestone = playgroundSchedule.milestones.find((entry) => entry.name === name);
  if (milestone == null) {
    throw new Error(`playground milestone missing: ${name}`);
  }
  return milestone;
}

export function bandLayoutForPlayground(pxPerDay: number, uiScale: number) {
  const fontSize = Math.round(11 * uiScale);
  const diamondSize = Math.max(8, Math.round(11 * uiScale));
  const laneHeight = Math.round(26 * uiScale);
  const visibleGroupIds = new Set(playgroundSchedule.milestoneGroups.map((group) => group.id));
  return layoutMilestoneBand(
    playgroundSchedule.milestoneGroups,
    playgroundSchedule.milestones,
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
  scrollX: number,
): Promise<{ x: number; y: number; radius: number }> {
  const pointer = await pointerOnPlaygroundMilestoneDiamond(
    page,
    milestoneName,
    pxPerDay,
    uiScale,
    scrollX,
  );
  if (pointer == null) {
    throw new Error(`milestone band diamond missing: ${milestoneName}`);
  }
  const { radius } = milestoneTypography(uiScale);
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
  const byLabel = await pointerOnMilestoneDiamond(page, milestoneName);
  if (byLabel != null) {
    return byLabel;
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

export async function resetPlaygroundDayViewScroll(page: Page): Promise<void> {
  await page
    .getByRole("group", { name: "表示の切り替え" })
    .getByRole("button", { name: "日", exact: true })
    .click();
}

export async function preparePlaygroundMilestoneCell(
  page: Page,
  milestoneName: string,
): Promise<void> {
  await resetPlaygroundDayViewScroll(page);
  const wheelDeltas = [-500, -620, -400, 360, -360, 420, -420, 500, 620] as const;
  let attempt = 0;
  let fitApplied = false;
  await expect
    .poll(
      async () => {
        const pxPerDay = (await readHeaderGridSpacing(page)) ?? 40;
        const uiScale = await readUiScaleFromPage(page);
        const scrollX = (await readChartScrollXProbe(page)) ?? 0;
        const konvaPointer = await pointerOnMilestoneDiamond(page, milestoneName);
        if (konvaPointer != null) {
          return true;
        }
        const pointer = await pointerOnPlaygroundMilestoneDiamond(
          page,
          milestoneName,
          pxPerDay,
          uiScale,
          scrollX,
        );
        if (pointer != null) {
          return true;
        }
        if (!fitApplied && attempt >= 8) {
          await page.getByRole("button", { name: "全体", exact: true }).click();
          await waitForFitToWidthSettled(page);
          fitApplied = true;
          await resetPlaygroundDayViewScroll(page);
          attempt = 0;
          return false;
        }
        await wheelShiftHorizontalOnChart(
          page,
          wheelDeltas[attempt % wheelDeltas.length]!,
        );
        attempt += 1;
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
  const scrollX = (await readChartScrollXProbe(page)) ?? 0;
  const before = await readPlaygroundMilestoneDiamondScreenRect(
    page,
    milestoneName,
    pxPerDay,
    uiScale,
    scrollX,
  );
  const wheelDeltas = [400, -400, 280, -280, 520, -520] as const;
  for (let attempt = 0; attempt < 24; attempt += 1) {
    await wheelShiftHorizontalOnChart(page, wheelDeltas[attempt % wheelDeltas.length]!);
    const afterScrollX = (await readChartScrollXProbe(page)) ?? scrollX;
    let after: ChartScreenRect;
    try {
      after = await readPlaygroundMilestoneDiamondScreenRect(
        page,
        milestoneName,
        pxPerDay,
        uiScale,
        afterScrollX,
      );
    } catch {
      continue;
    }
    if (Math.abs(after.left - before.left) >= SCROLL_AFTER_MIN_DELTA) {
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
  const konvaLabel = await readMilestoneBandKonvaLabelText(page, milestoneName);
  const bandShowsTruncation =
    konvaLabel != null &&
    konvaLabel.includes("…") &&
    konvaLabel !== milestone.name;
  if (
    !bandShowsTruncation &&
    (displayLabel === milestone.name || !displayLabel.includes("…"))
  ) {
    throw new Error(`expected truncated band label for hover: ${milestoneName}`);
  }

  const centerY = bandLayout.centerYById.get(milestone.id);
  if (centerY == null) {
    throw new Error(`band centerY missing for ${milestoneName}`);
  }

  const center = await readDiamondBandViewportCenter(
    page,
    milestoneName,
    pxPerDay,
    uiScale,
    scrollX,
  );
  expectBandCenterMatchesLayout(center.y, centerY);
  const labelX = center.x + center.radius + MILESTONE_LABEL_GAP;
  const labelTopY = center.y - typography.fontSize / 2;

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

function expectBandCenterMatchesLayout(centerY: number, layoutCenterY: number): void {
  if (Math.round(centerY) !== Math.round(layoutCenterY)) {
    throw new Error(
      `band center y ${centerY} does not match layout ${layoutCenterY}`,
    );
  }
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

async function zoomChartPxPerDayOut(page: Page): Promise<void> {
  const mod = process.platform === "darwin" ? "Meta" : "Control";
  const target = page.locator(".timeline-body").first();
  const box = await target.boundingBox();
  if (box == null) {
    throw new Error("timeline body missing for chart zoom");
  }
  const before = (await readHeaderGridSpacing(page)) ?? 40;
  await page.mouse.move(box.x + box.width * 0.55, box.y + box.height * 0.35);
  await page.keyboard.down(mod);
  await page.mouse.wheel(0, 360);
  await page.keyboard.up(mod);
  await expect
    .poll(async () => readHeaderGridSpacing(page), { timeout: 8_000 })
    .not.toBe(before);
}

function isTruncatedBandLabel(fullName: string, bandText: string): boolean {
  return bandText.includes("…") && bandText !== fullName;
}

export async function resolvePlaygroundTruncatedBandLabel(
  page: Page,
  milestoneName: string,
  uiScale: number,
): Promise<{ pxPerDay: number; truncated: string }> {
  const fullName = milestoneRecordByName(milestoneName).name;
  let lastPxPerDay = 40;
  for (let attempt = 0; attempt < 32; attempt += 1) {
    const pxPerDay = (await readHeaderGridSpacing(page)) ?? lastPxPerDay;
    lastPxPerDay = pxPerDay;
    const konvaLabel = await readMilestoneBandKonvaLabelText(page, milestoneName);
    if (konvaLabel != null && isTruncatedBandLabel(fullName, konvaLabel)) {
      return { pxPerDay, truncated: konvaLabel };
    }
    try {
      const truncated = truncatedBandLabelForMilestone(milestoneName, pxPerDay, uiScale);
      if (isTruncatedBandLabel(fullName, truncated)) {
        return { pxPerDay, truncated };
      }
    } catch {
      // layout says full label — zoom out and retry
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
        const konva = await pointerOnMilestoneDiamond(page, milestoneName);
        if (konva != null) {
          return true;
        }
        const pxPerDay = (await readHeaderGridSpacing(page)) ?? 40;
        const uiScale = await readUiScaleFromPage(page);
        const scrollX = (await readChartScrollXProbe(page)) ?? 0;
        const fallback = await pointerOnPlaygroundMilestoneDiamond(
          page,
          milestoneName,
          pxPerDay,
          uiScale,
          scrollX,
        );
        return fallback != null;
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
  const { pxPerDay, truncated } = await resolvePlaygroundTruncatedBandLabel(
    page,
    milestoneName,
    uiScale,
  );
  await preparePlaygroundMilestoneCell(page, milestoneName);
  await ensurePlaygroundMilestoneInView(page, milestoneName);
  const bandLabel =
    (await readMilestoneBandKonvaLabelText(page, milestoneName)) ?? truncated;
  const pointer =
    (await pointerOnMilestoneDiamond(page, milestoneName)) ??
    (await pointerOnMilestoneLabel(page, bandLabel));
  if (pointer == null) {
    throw new Error(`milestone pointer missing: ${milestoneName}`);
  }
  await page.mouse.move(pointer.x, pointer.y);
  await expect
    .poll(async () => page.locator(".milestone-hover-overlay").count(), {
      timeout: 15_000,
    })
    .toBeGreaterThan(0);
  return { pxPerDay };
}

export function isoDatePlusDays(iso: string, days: number): string {
  return addDays(parseDate(iso), days).toISOString().slice(0, 10);
}
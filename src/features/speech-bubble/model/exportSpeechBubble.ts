// 責務: HTML・SVG・Excel 書き出し用に、吹き出しの図形と文字を組み立てる。

import {
  chartBarBubbleLayoutEnvForExport,
  layoutVisibleChartBarBubblePaints,
} from "./chartBarBubbleLayout";
import {
  chartMilestoneBubbleLayoutEnvForExport,
  layoutVisibleChartMilestoneBubblePaints,
} from "./chartMilestoneBubbleLayout";
import {
  buildExportLinkPolylines,
  chartLinkBubbleLayoutEnvForExport,
  chartLinkSpeechBubbles,
  layoutVisibleChartLinkBubblePaints,
} from "./chartLinkBubbleLayout";
import {
  layoutVisibleSidebarBubblePaints,
  sidebarBubbleDisplayBox,
  type SidebarBubbleLayoutEnv,
  type SidebarBubblePaintLayout,
  SIDEBAR_BUBBLE_COLLAPSED_MARKER_SIZE,
} from "./bubbleLayout";
import {
  resolveBubbleAnchorRowId,
  speechBubbleFontSizePx,
  speechBubblePickerColor,
  visibleSpeechBubbleOrder,
} from "./bubbles";
import { estimateChartTextWidth } from "../../bar/model/chartTextMetrics";
import type {
  ExcelExportSpeechBubbleLeader,
  ExcelExportSpeechBubbleShape,
} from "../../export/model/excelExportTypes";
import type { ExcelTimeColumn } from "../../export/model/excelTimeColumns";
import { mapChartDateXToExcelDateAreaX } from "../../bar/model/excelBar";
import type { GridTier } from "../../../core/schedule/timeline";
import { paletteFor, type ResolvedColorScheme } from "../../../shared/design/palette";
import type { DependencyLink } from "../../dependency-line/model/dependencyGraph";
import type {
  Milestone,
  ScheduleId,
  SpeechBubble,
  TaskConnection,
} from "../../../core/schedule/types";
import type { VisibleRow } from "../../row/model/visibleRow";

/** `ScheduleExportInput` のうち吹き出し描画に使う欄（exportHtml への依存を避ける）。 */
export type SpeechBubbleExportInput = {
  visibleRows: VisibleRow[];
  headerHeight: number;
  milestoneBandHeight: number;
  rowHeight: number;
  labelScale: number;
  colorScheme: ResolvedColorScheme;
  bubbles?: readonly SpeechBubble[];
  bubblesHidden?: boolean;
  collapsedBubbleIds?: ReadonlySet<ScheduleId>;
  /** タスクバー吹き出しの書き出し位置（`ScheduleExportInput` と同じ）。 */
  pxPerDay?: number;
  barHeight?: number;
  timelineStart?: Date;
  milestoneBandLayout?: import("../../milestone/model/milestoneBandLayout").MilestoneBandLayout;
  milestones?: readonly Milestone[];
  milestoneDiamondSize?: number;
  links?: readonly DependencyLink[];
  connections?: readonly TaskConnection[];
};

export type ExportSpeechBubblePaint = SidebarBubblePaintLayout & {
  collapsed: boolean;
  displayBox: ReturnType<typeof sidebarBubbleDisplayBox>;
};

function escapeHtmlText(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function estimateExportBubbleHeight(bubble: SpeechBubble): number {
  const fontPx = speechBubbleFontSizePx(bubble);
  const padY = 8;
  const horizontalPad = 8;
  const contentWidth = Math.max(1, bubble.width - horizontalPad);
  const textWidth = estimateChartTextWidth(bubble.text, fontPx);
  const lines = Math.max(1, Math.ceil(textWidth / contentWidth));
  const minHeight = 24;
  return Math.max(minHeight, padY + lines * fontPx * 1.35);
}

function exportBubbleLayoutEnv(
  input: SpeechBubbleExportInput,
  labelWidth: number,
): SidebarBubbleLayoutEnv {
  const bodyTop = input.headerHeight + input.milestoneBandHeight;
  const rows = input.visibleRows.map((row) => ({
    ...row,
    y: bodyTop + row.y,
  }));
  return {
    rows,
    scrollY: 0,
    viewportHeight: 10_000_000,
    rowHeight: input.rowHeight,
    hiddenIndexes: [],
    stickyDraws: [],
    sidebarWidth: labelWidth,
    scale: 1,
    collapsedBubbleIds: input.collapsedBubbleIds ?? new Set<ScheduleId>(),
    bubblesHidden: input.bubblesHidden ?? false,
    measuredHeightFor: estimateExportBubbleHeight,
  };
}

export function collectExportSpeechBubbleLayouts(
  input: SpeechBubbleExportInput,
  labelWidth: number,
): ExportSpeechBubblePaint[] {
  if (input.bubblesHidden) return [];
  const bubbles = input.bubbles;
  if (bubbles == null || bubbles.length === 0) return [];

  const env = exportBubbleLayoutEnv(input, labelWidth);
  const paintMap = layoutVisibleSidebarBubblePaints(bubbles, env);
  if (
    input.pxPerDay != null &&
    input.barHeight != null &&
    input.timelineStart != null
  ) {
    const chartEnv = chartBarBubbleLayoutEnvForExport({
      ...input,
      pxPerDay: input.pxPerDay,
      barHeight: input.barHeight,
      timelineStart: input.timelineStart,
      labelWidth,
    });
    for (const [id, paint] of layoutVisibleChartBarBubblePaints(
      bubbles,
      chartEnv,
    )) {
      paintMap.set(id, paint);
    }
    if (
      input.milestoneBandLayout != null &&
      input.milestoneDiamondSize != null &&
      (input.milestones?.length ?? 0) > 0 &&
      input.milestoneBandHeight > 0
    ) {
      const milestoneEnv = chartMilestoneBubbleLayoutEnvForExport({
        visibleRows: input.visibleRows,
        headerHeight: input.headerHeight,
        milestoneBandHeight: input.milestoneBandHeight,
        milestoneBandLayout: input.milestoneBandLayout,
        milestones: input.milestones ?? [],
        pxPerDay: input.pxPerDay,
        timelineStart: input.timelineStart,
        diamondSize: input.milestoneDiamondSize,
        collapsedBubbleIds: input.collapsedBubbleIds,
        bubblesHidden: input.bubblesHidden,
        measuredHeightFor: estimateExportBubbleHeight,
      });
      for (const [id, paint] of layoutVisibleChartMilestoneBubblePaints(
        bubbles,
        milestoneEnv,
      )) {
        const shifted: typeof paint = {
          ...paint,
          anchorPoint: {
            x: paint.anchorPoint.x,
            y: paint.anchorPoint.y + input.headerHeight,
          },
          tailEnd: {
            x: paint.tailEnd.x,
            y: paint.tailEnd.y + input.headerHeight,
          },
          box: {
            ...paint.box,
            top: paint.box.top + input.headerHeight,
          },
        };
        paintMap.set(id, shifted);
      }
    }
    if (
      (input.links != null && input.links.length > 0) ||
      (input.connections != null && input.connections.length > 0)
    ) {
      const linkPolylines = buildExportLinkPolylines({
        visibleRows: input.visibleRows,
        headerHeight: input.headerHeight,
        milestoneBandHeight: input.milestoneBandHeight,
        rowHeight: input.rowHeight,
        barHeight: input.barHeight,
        pxPerDay: input.pxPerDay,
        timelineStart: input.timelineStart,
        links: input.links ?? [],
        connections: input.connections,
      });
      const linkEnv = chartLinkBubbleLayoutEnvForExport({
        linkPolylines,
        collapsedBubbleIds: input.collapsedBubbleIds,
        bubblesHidden: input.bubblesHidden,
        measuredHeightFor: estimateExportBubbleHeight,
      });
      for (const [id, paint] of layoutVisibleChartLinkBubblePaints(
        chartLinkSpeechBubbles(bubbles),
        linkEnv,
      )) {
        const shifted: typeof paint = {
          ...paint,
          anchorPoint: {
            x: paint.anchorPoint.x,
            y: paint.anchorPoint.y + input.headerHeight,
          },
          tailEnd: {
            x: paint.tailEnd.x,
            y: paint.tailEnd.y + input.headerHeight,
          },
          box: {
            ...paint.box,
            top: paint.box.top + input.headerHeight,
          },
        };
        paintMap.set(id, shifted);
      }
    }
  }
  const visibleIds = new Set(paintMap.keys());
  const order = visibleSpeechBubbleOrder(bubbles, visibleIds, env.rows);
  if (order.length === 0) return [];
  const collapsed = input.collapsedBubbleIds ?? new Set<ScheduleId>();
  const scale = 1;
  const paints: ExportSpeechBubblePaint[] = [];

  for (const id of order) {
    const layout = paintMap.get(id);
    if (layout == null) continue;
    const isCollapsed = collapsed.has(id);
    paints.push({
      ...layout,
      collapsed: isCollapsed,
      displayBox: sidebarBubbleDisplayBox(layout, isCollapsed, scale),
    });
  }
  return paints;
}

/** 一覧列の右端（チャート左端）を原点にした書き出し用の横座標。 */
function exportBubbleSheetX(x: number, labelWidth: number): number {
  return labelWidth + x;
}

function bubbleColors(
  bubble: SpeechBubble,
  colorScheme: ResolvedColorScheme,
): { fill: string; text: string; border: string } {
  const { css } = paletteFor(colorScheme);
  return {
    fill: speechBubblePickerColor(bubble, "fill", colorScheme),
    text: speechBubblePickerColor(bubble, "textColor", colorScheme),
    border: css.speechBubbleBorder,
  };
}

function wrapBubbleText(
  text: string,
  maxWidth: number,
  fontSize: number,
): string[] {
  if (!text) return [""];
  const lines: string[] = [];
  let line = "";
  for (const ch of text) {
    if (ch === "\n") {
      lines.push(line);
      line = "";
      continue;
    }
    const next = line + ch;
    if (line && estimateChartTextWidth(next, fontSize) > maxWidth) {
      lines.push(line);
      line = ch;
    } else {
      line = next;
    }
  }
  if (line.length > 0 || lines.length === 0) lines.push(line);
  return lines;
}

export function renderExportSpeechBubblesHtml(
  input: SpeechBubbleExportInput,
  labelWidth: number,
  sheetHeight: number,
): string {
  const layouts = collectExportSpeechBubbleLayouts(input, labelWidth);
  if (layouts.length === 0) return "";
  const parts = [
    `<div class="export-bubbles-overlay" style="position:absolute;left:0;top:0;width:100%;height:${sheetHeight}px;pointer-events:none">`,
    `<svg class="export-bubbles-tails" width="100%" height="${sheetHeight}" style="position:absolute;left:0;top:0" aria-hidden="true">`,
  ];
  for (const paint of layouts) {
    if (paint.collapsed) continue;
    const { anchorPoint, tailEnd } = paint;
    const border = bubbleColors(paint.bubble, input.colorScheme).border;
    parts.push(
      `<line x1="${exportBubbleSheetX(anchorPoint.x, labelWidth)}" y1="${anchorPoint.y}" x2="${exportBubbleSheetX(tailEnd.x, labelWidth)}" y2="${tailEnd.y}" stroke="${border}" stroke-width="1.5"/>`,
    );
  }
  parts.push("</svg>");
  for (const paint of layouts) {
    const { bubble, displayBox, collapsed } = paint;
    const colors = bubbleColors(bubble, input.colorScheme);
    const sheetLeft = exportBubbleSheetX(displayBox.left, labelWidth);
    if (collapsed) {
      parts.push(
        `<div class="export-bubble export-bubble-collapsed" style="position:absolute;left:${sheetLeft}px;top:${displayBox.top}px;width:${displayBox.width}px;height:${displayBox.height}px;box-sizing:border-box;background:${colors.fill};color:${colors.text};border:1px solid ${colors.border};display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:400">+</div>`,
      );
      continue;
    }
    const fontPx = speechBubbleFontSizePx(bubble);
    const fontWeight = bubble.bold === true ? 700 : 400;
    const textHtml = escapeHtmlText(bubble.text).replace(/\n/g, "<br/>");
    parts.push(
      `<div class="export-bubble" style="position:absolute;left:${sheetLeft}px;top:${displayBox.top}px;width:${displayBox.width}px;height:${displayBox.height}px;box-sizing:border-box;padding:4px;background:${colors.fill};color:${colors.text};border:1px solid ${colors.border};border-radius:4px;font-size:${fontPx}px;font-weight:${fontWeight};line-height:1.35;white-space:pre-wrap;overflow:hidden">${textHtml}</div>`,
    );
  }
  parts.push("</div>");
  return parts.join("\n        ");
}

function n(value: number): string {
  const rounded = Math.round(value * 100) / 100;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(2);
}

function escapeXmlText(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

export function renderExportSpeechBubblesSvg(
  input: SpeechBubbleExportInput,
  labelWidth: number,
  sheetHeight: number,
): string {
  void sheetHeight;
  const layouts = collectExportSpeechBubbleLayouts(input, labelWidth);
  if (layouts.length === 0) return "";
  const marks: string[] = [];
  for (const paint of layouts) {
    if (!paint.collapsed) {
      const border = bubbleColors(paint.bubble, input.colorScheme).border;
      marks.push(
        `<line x1="${n(exportBubbleSheetX(paint.anchorPoint.x, labelWidth))}" y1="${n(paint.anchorPoint.y)}" x2="${n(exportBubbleSheetX(paint.tailEnd.x, labelWidth))}" y2="${n(paint.tailEnd.y)}" stroke="${border}" stroke-width="1.5"/>`,
      );
    }
    const { bubble, displayBox, collapsed } = paint;
    const colors = bubbleColors(bubble, input.colorScheme);
    const sheetLeft = exportBubbleSheetX(displayBox.left, labelWidth);
    if (collapsed) {
      marks.push(
        `<rect x="${n(sheetLeft)}" y="${n(displayBox.top)}" width="${n(displayBox.width)}" height="${n(displayBox.height)}" fill="${colors.fill}" stroke="${colors.border}" stroke-width="1"/>`,
        `<text x="${n(sheetLeft + displayBox.width / 2)}" y="${n(displayBox.top + displayBox.height / 2)}" fill="${colors.text}" font-size="12" font-weight="400" text-anchor="middle" dominant-baseline="central">+</text>`,
      );
      continue;
    }
    const fontPx = speechBubbleFontSizePx(bubble);
    const fontWeight = bubble.bold === true ? 700 : 400;
    marks.push(
      `<rect x="${n(sheetLeft)}" y="${n(displayBox.top)}" width="${n(displayBox.width)}" height="${n(displayBox.height)}" rx="4" fill="${colors.fill}" stroke="${colors.border}" stroke-width="1"/>`,
    );
    const pad = 4;
    const innerWidth = Math.max(1, displayBox.width - 8);
    const textLines = wrapBubbleText(bubble.text, innerWidth, fontPx);
    let y = displayBox.top + pad + fontPx;
    for (const line of textLines) {
      marks.push(
        `<text x="${n(sheetLeft + pad)}" y="${n(y)}" fill="${colors.text}" font-size="${fontPx}" font-weight="${fontWeight}">${escapeXmlText(line)}</text>`,
      );
      y += fontPx * 1.35;
    }
  }
  return `<g class="export-speech-bubbles">${marks.join("\n    ")}</g>`;
}

export function exportSpeechBubbleFontSizePt(
  bubble: SpeechBubble,
): 9 | 11 | 14 {
  if (bubble.fontSize === "sm") return 9;
  if (bubble.fontSize === "lg") return 14;
  return 11;
}

export { SIDEBAR_BUBBLE_COLLAPSED_MARKER_SIZE };

/** Excel 書き出し用の px（非有限は 0 に落とす）。 */
export function finiteExcelPx(value: number): number {
  const rounded = Math.round(value);
  return Number.isFinite(rounded) ? rounded : 0;
}

function finiteExcelSizePx(value: number): number {
  return Math.max(5, finiteExcelPx(value));
}

function speechBubbleRootBubble(
  bubble: SpeechBubble,
  byId: ReadonlyMap<ScheduleId, SpeechBubble>,
): SpeechBubble {
  let current: SpeechBubble = bubble;
  const visited = new Set<ScheduleId>();
  while (current.target.kind === "bubble") {
    if (visited.has(current.id)) return bubble;
    visited.add(current.id);
    const parent = byId.get(current.target.id);
    if (parent == null) return bubble;
    current = parent;
  }
  return current;
}

function speechBubbleRootTarget(
  bubble: SpeechBubble,
  byId: ReadonlyMap<ScheduleId, SpeechBubble>,
): SpeechBubble["target"] | null {
  let current: SpeechBubble = bubble;
  const visited = new Set<ScheduleId>();
  while (current.target.kind === "bubble") {
    if (visited.has(current.id)) return null;
    visited.add(current.id);
    const parent = byId.get(current.target.id);
    if (parent == null) return null;
    current = parent;
  }
  return current.target;
}

function isChartDateBubbleRoot(target: SpeechBubble["target"]): boolean {
  return (
    target.kind === "bar" ||
    target.kind === "milestone" ||
    target.kind === "predecessor" ||
    target.kind === "connection"
  );
}

type ExcelBubbleChartXRemap = {
  timelineStart: Date;
  pxPerDay: number;
  columns: readonly ExcelTimeColumn[];
  tier: GridTier;
  dateColumnWidthPx: number;
};

function excelDateAreaXFromChartX(
  chartX: number,
  anchorChartX: number,
  root: SpeechBubble["target"],
  remap: ExcelBubbleChartXRemap,
): number {
  if (!isChartDateBubbleRoot(root)) return chartX;
  const excelAnchorX = mapChartDateXToExcelDateAreaX(
    anchorChartX,
    remap.timelineStart,
    remap.pxPerDay,
    remap.columns,
    remap.tier,
    remap.dateColumnWidthPx,
  );
  return excelAnchorX + (chartX - anchorChartX);
}

export function buildExcelSpeechBubbleExportParts(
  input: SpeechBubbleExportInput,
  labelWidth: number,
  leftColCount: number,
  rowToBodyRow: ReadonlyMap<ScheduleId, number>,
  milestoneExcelRowByMilestoneId: ReadonlyMap<ScheduleId, number> | undefined,
  excelBubbleChartXRemap: ExcelBubbleChartXRemap | undefined,
): {
  speechBubbleShapes: ExcelExportSpeechBubbleShape[];
  speechBubbleLeaders: ExcelExportSpeechBubbleLeader[];
} {
  const layouts = collectExportSpeechBubbleLayouts(input, labelWidth);
  const layoutByBubbleId = new Map(
    layouts.map((layout) => [layout.bubble.id, layout]),
  );
  const bodyTop = input.headerHeight + input.milestoneBandHeight;
  const speechBubbleShapes: ExcelExportSpeechBubbleShape[] = [];
  const speechBubbleLeaders: ExcelExportSpeechBubbleLeader[] = [];
  const bubbles = input.bubbles ?? [];
  const byId = new Map(bubbles.map((bubble) => [bubble.id, bubble]));

  for (const paint of layouts) {
    const rowId = resolveBubbleAnchorRowId(paint.bubble, byId);
    let bodyRow = rowId != null ? rowToBodyRow.get(rowId) : undefined;
    let rowTop: number;
    if (bodyRow == null && milestoneExcelRowByMilestoneId != null && rowId != null) {
      bodyRow = milestoneExcelRowByMilestoneId.get(rowId);
      if (bodyRow != null) {
        rowTop = input.headerHeight;
      } else {
        continue;
      }
    } else if (bodyRow == null || rowId == null) {
      continue;
    } else {
      const rowIndex = input.visibleRows.findIndex((row) => {
        if (row.type === "task") return row.task.id === rowId;
        return row.id === rowId;
      });
      if (rowIndex < 0) continue;
      const row = input.visibleRows[rowIndex]!;
      rowTop = bodyTop + row.y;
    }
    const colors = bubbleColors(paint.bubble, "light");
    const displayBox = paint.displayBox;
    const root = speechBubbleRootTarget(paint.bubble, byId);
    const rootBubble = speechBubbleRootBubble(paint.bubble, byId);
    const rootLayout = layoutByBubbleId.get(rootBubble.id);
    const anchorChartX = rootLayout?.anchorPoint.x ?? paint.anchorPoint.x;
    const remap =
      root != null &&
      excelBubbleChartXRemap != null &&
      input.timelineStart != null &&
      input.pxPerDay != null
        ? {
            ...excelBubbleChartXRemap,
            remapChart: (chartX: number) =>
              excelDateAreaXFromChartX(
                chartX,
                anchorChartX,
                root,
                excelBubbleChartXRemap,
              ),
          }
        : null;

    const chartLeftX = (chartX: number) =>
      remap != null ? remap.remapChart(chartX) : chartX;

    const xOffsetPx = finiteExcelPx(chartLeftX(displayBox.left));
    speechBubbleShapes.push({
      row: bodyRow,
      anchorCol: leftColCount,
      xOffsetPx,
      yOffsetPx: finiteExcelPx(displayBox.top - rowTop),
      widthPx: finiteExcelSizePx(displayBox.width),
      heightPx: finiteExcelSizePx(displayBox.height),
      fillRgb: colors.fill.replace("#", ""),
      textRgb: colors.text.replace("#", ""),
      borderRgb: colors.border.replace("#", ""),
      text: paint.collapsed ? "+" : paint.bubble.text,
      fontSizePt: paint.collapsed ? 11 : exportSpeechBubbleFontSizePt(paint.bubble),
      bold: paint.collapsed ? false : paint.bubble.bold === true,
      collapsedMarker: paint.collapsed,
    });
    if (paint.collapsed) continue;
    const yOffset = (y: number) => finiteExcelPx(y - rowTop);
    speechBubbleLeaders.push({
      fromRow: bodyRow,
      fromAnchorCol: leftColCount,
      fromXOffsetPx: finiteExcelPx(chartLeftX(paint.anchorPoint.x)),
      fromYOffsetPx: yOffset(paint.anchorPoint.y),
      toRow: bodyRow,
      toAnchorCol: leftColCount,
      toXOffsetPx: finiteExcelPx(chartLeftX(paint.tailEnd.x)),
      toYOffsetPx: yOffset(paint.tailEnd.y),
      strokeRgb: colors.border.replace("#", ""),
    });
  }

  return { speechBubbleShapes, speechBubbleLeaders };
}
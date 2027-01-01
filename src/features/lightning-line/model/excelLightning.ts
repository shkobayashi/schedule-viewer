// 責務: Excel 書き出しで、イナズマ線がオンのときの今日の縦線を組み立てる。
import { dateAreaLeftPx } from "../../bar/model/excelBar";
import { parseDate } from "../../../shared/date/dates";
import type { ExcelTimeColumn } from "../../export/model/excelTimeColumns";
import { paletteFor } from "../../../shared/design/palette";
import type { GridTier } from "../../../core/schedule/timeline";

const lightLightningRgb = paletteFor("light").chart.lightning.replace("#", "");

export type ExcelTodayLineDescriptor = {
  row: number;
  anchorCol: number;
  xOffsetPx: number;
  heightPx: number;
  strokeRgb: string;
};

function shapeAnchorAtDateAreaPx(
  xDateArea: number,
  yDateArea: number,
  leftColCount: number,
  bodyStartRow: number,
  dateColumnWidthPx: number,
  bodyRowHeightPx: number,
): { row: number; anchorCol: number; xOffsetPx: number; yOffsetPx: number } {
  const rowOffset = Math.max(0, Math.floor(yDateArea / bodyRowHeightPx));
  const row = bodyStartRow + rowOffset;
  const yOffsetPx = Math.max(
    0,
    Math.round(yDateArea - rowOffset * bodyRowHeightPx),
  );
  const colOffset = Math.max(0, Math.floor(xDateArea / dateColumnWidthPx));
  const anchorCol = leftColCount + colOffset;
  const xOffsetPx = Math.max(
    0,
    Math.round(xDateArea - colOffset * dateColumnWidthPx),
  );
  return { row, anchorCol, xOffsetPx, yOffsetPx };
}

export function excelTodayLineDescriptor(
  showLightningLine: boolean,
  todayIso: string,
  timelineStart: Date,
  timelineEnd: Date,
  columns: ExcelTimeColumn[],
  tier: GridTier,
  dateColumnWidthPx: number,
  bodyRowHeightPx: number,
  bodyRowCount: number,
  leftColCount: number,
  bodyStartRow: number,
): ExcelTodayLineDescriptor | null {
  if (!showLightningLine || bodyRowCount === 0) return null;
  const todayTime = parseDate(todayIso).getTime();
  const rangeStart = timelineStart.getTime();
  const rangeEnd = timelineEnd.getTime();
  if (todayTime < rangeStart || todayTime >= rangeEnd) return null;

  const x = dateAreaLeftPx(todayIso, columns, tier, dateColumnWidthPx);
  const heightPx = bodyRowCount * bodyRowHeightPx;
  const anchor = shapeAnchorAtDateAreaPx(
    x,
    0,
    leftColCount,
    bodyStartRow,
    dateColumnWidthPx,
    bodyRowHeightPx,
  );
  return {
    row: anchor.row,
    anchorCol: anchor.anchorCol,
    xOffsetPx: anchor.xOffsetPx,
    heightPx,
    strokeRgb: lightLightningRgb,
  };
}
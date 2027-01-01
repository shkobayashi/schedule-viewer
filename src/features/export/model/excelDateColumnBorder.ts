// 責務: Excel の日付列に付ける縦罫線の色を返す。
import type { ChartPalette } from "../../../shared/design/palette";
import type { GridTier } from "../../../core/schedule/timeline";
import type { ExcelTimeColumn } from "./excelTimeColumns";
import { EXCEL_SHEET_BORDER_RGB } from "./excelSheetColors";

export type ExcelTimeColumnWithBorder = ExcelTimeColumn & {
  leftBorderRgb: string;
};

export function excelDateColumnsWithBorders(
  columns: ExcelTimeColumn[],
  tier: GridTier,
  chart: ChartPalette,
): ExcelTimeColumnWithBorder[] {
  void tier;
  void chart;
  return columns.map((column) => ({
    ...column,
    leftBorderRgb: EXCEL_SHEET_BORDER_RGB,
  }));
}

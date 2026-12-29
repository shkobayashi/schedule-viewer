// 責務: 左一覧で描画する見える行の切り出しと、行レイヤの内容の高さを返す。

import type { VisibleRow } from "../../../model/types";

export function visibleSidebarRowEntries(
  rows: VisibleRow[],
  hiddenIndexes: readonly number[],
  rowHeight: number,
  scrollY: number,
  viewportHeight: number,
): { row: VisibleRow; index: number }[] {
  const margin = rowHeight;
  const minY = scrollY - margin;
  const maxY = scrollY + viewportHeight + margin;
  const hidden = new Set(hiddenIndexes);
  return rows
    .map((row, index) => ({ row, index }))
    .filter(({ row, index }) => {
      if (hidden.has(index)) return false;
      return row.y + rowHeight >= minY && row.y <= maxY;
    });
}

export function sidebarContentHeight(rows: VisibleRow[], rowHeight: number): number {
  return rows.reduce((max, row) => Math.max(max, row.y + rowHeight), 0);
}
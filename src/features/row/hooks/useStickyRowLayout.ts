// 責務: 可視行と縦スクロールから、固定見出しの段を組み立てる。

import { useMemo } from "react";
import {
  layoutStickyHeaders,
  type StickyLayout,
} from "../model/stickyRows";
import type { VisibleRow } from "../../../model/types";

export function useStickyRowLayout(input: {
  rows: readonly VisibleRow[];
  scrollY: number;
  rowHeight: number;
  viewportHeight: number;
}): StickyLayout {
  const { rows, scrollY, rowHeight, viewportHeight } = input;
  return useMemo(
    () => layoutStickyHeaders(rows, scrollY, rowHeight, viewportHeight),
    [rows, scrollY, rowHeight, viewportHeight],
  );
}
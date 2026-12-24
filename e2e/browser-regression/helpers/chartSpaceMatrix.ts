export const CHART_SPACE_MATRIX_TARGETS = [
  { id: "first-row", kind: "bar", taskName: "調査" },
  { id: "later-row", kind: "bar", taskName: "設計" },
  { id: "later-group", kind: "milestone", milestoneName: "別グループの節目" },
] as const;

export const CHART_SPACE_MATRIX_GESTURES = ["hover", "drag"] as const;

export const CHART_SPACE_MATRIX_SCALES = [
  { scale: "1", uiScale: 1 },
  { scale: "2", uiScale: 2 },
] as const;

export const CHART_SPACE_MATRIX_SCROLLS = ["before", "after"] as const;

export type ChartSpaceMatrixTarget = (typeof CHART_SPACE_MATRIX_TARGETS)[number];
export type ChartSpaceMatrixGesture = (typeof CHART_SPACE_MATRIX_GESTURES)[number];
export type ChartSpaceMatrixScale = (typeof CHART_SPACE_MATRIX_SCALES)[number];
export type ChartSpaceMatrixScroll = (typeof CHART_SPACE_MATRIX_SCROLLS)[number];

export type ChartSpaceMatrixCell = {
  target: ChartSpaceMatrixTarget;
  gesture: ChartSpaceMatrixGesture;
  scale: ChartSpaceMatrixScale;
  scroll: ChartSpaceMatrixScroll;
};

export async function forEachChartSpaceMatrixCell(
  run: (cell: ChartSpaceMatrixCell) => void | Promise<void>,
): Promise<void> {
  for (const target of CHART_SPACE_MATRIX_TARGETS) {
    for (const gesture of CHART_SPACE_MATRIX_GESTURES) {
      for (const scale of CHART_SPACE_MATRIX_SCALES) {
        for (const scroll of CHART_SPACE_MATRIX_SCROLLS) {
          await run({ target, gesture, scale, scroll });
        }
      }
    }
  }
}
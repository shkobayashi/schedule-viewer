// 責務: chart-space の座標変換試験で共有する入力値を、互いに異なる具体数として export する。

import { addDays } from "../date/utcDays";

const fixtureScalars = {
  pxPerDay: 17,
  scrollX: 101,
  scrollY: 29,
  uiScale: 1.5,
  milestoneBandHeight: 37,
  gap: 11,
  overlayWidth: 42,
  overlayHeight: 18,
  chartWidth: 401,
  viewportAnchorX: 97,
  viewportAnchorY: 19,
  contentAnchorX: 198,
  contentAnchorY: 48,
  dayIndex: 7,
  clientX: 102,
  clientY: 108,
  stageX: 59,
  stageY: 61,
  totalDays: 53,
  visibleWidth: 51,
  marginPx: 34,
  overlayClampLeftAnchorX: 9,
  overlayClampRightAnchorX: 391,
  /** top-left は anchor をそのまま left にするため、左端クランプ用は 0 未満である。 */
  overlayClampTopLeftLeftAnchorX: -7,
} as const;

export const origin = new Date(Date.UTC(2026, 2, 11));

export const pxPerDay = fixtureScalars.pxPerDay;
export const scrollX = fixtureScalars.scrollX;
export const scrollY = fixtureScalars.scrollY;
export const uiScale = fixtureScalars.uiScale;
export const milestoneBandHeight = fixtureScalars.milestoneBandHeight;
export const gap = fixtureScalars.gap;
export const overlayWidth = fixtureScalars.overlayWidth;
export const overlayHeight = fixtureScalars.overlayHeight;
export const chartWidth = fixtureScalars.chartWidth;
export const viewportAnchorX = fixtureScalars.viewportAnchorX;
export const viewportAnchorY = fixtureScalars.viewportAnchorY;
export const contentAnchorX = fixtureScalars.contentAnchorX;
export const contentAnchorY = fixtureScalars.contentAnchorY;
export const dayIndex = fixtureScalars.dayIndex;
export const date = addDays(origin, dayIndex);
export const clientX = fixtureScalars.clientX;
export const clientY = fixtureScalars.clientY;
export const stageX = fixtureScalars.stageX;
export const stageY = fixtureScalars.stageY;
export const totalDays = fixtureScalars.totalDays;
export const visibleWidth = fixtureScalars.visibleWidth;
export const marginPx = fixtureScalars.marginPx;
export const overlayClampLeftAnchorX = fixtureScalars.overlayClampLeftAnchorX;
export const overlayClampRightAnchorX = fixtureScalars.overlayClampRightAnchorX;
export const overlayClampTopLeftLeftAnchorX =
  fixtureScalars.overlayClampTopLeftLeftAnchorX;

/** 日左端（表示 x 18）の直後。uiScale/gap を引くと日が変わる。 */
export const dayIndexLeftAfterViewportX = 18.5;
/** 日右端（表示 x 35 の手前）の直前。uiScale/gap を足すと日が変わる。 */
export const dayIndexRightBeforeViewportX = 34.5;

export const clientRect = {
  left: 43,
  top: 47,
  right: 146,
  bottom: 114,
};
// 責務: timelineStart 原点での暦日とチャート横・縦の内容座標と表示座標、Stage 矩形の変換正本を提供する。

import { addDays, daysBetween } from "../../date/utcDays";
import { scaledChartHeaderHeight } from "./chartLayoutTokens";
import { contentXToViewportX, viewportXToContentX } from "./chartScrollMap";
import {
  contentYToViewportY as contentYToViewportYMap,
  viewportYToContentY as viewportYToContentYMap,
  type ChartStageKind,
  stageYToTimelineY as stageYToTimelineYMap,
} from "./chartVerticalMap";

export function dateToContentX(
  origin: Date,
  date: Date,
  pxPerDay: number,
): number {
  return daysBetween(origin, date) * pxPerDay;
}

export function chartPxToDays(px: number, pxPerDay: number): number {
  return px / Math.max(pxPerDay, 0.5);
}

export function chartDaysToPx(days: number, pxPerDay: number): number {
  return days * pxPerDay;
}

export function dateToViewportX(
  origin: Date,
  date: Date,
  pxPerDay: number,
  scrollX: number,
): number {
  return dateToContentX(origin, date, pxPerDay) - scrollX;
}

export function viewportXToDate(
  origin: Date,
  viewportX: number,
  pxPerDay: number,
  scrollX: number,
): Date {
  return addDays(origin, (viewportX + scrollX) / pxPerDay);
}

export type ChartStageRects = {
  header?: { left: number; top: number };
  band?: { left: number; top: number };
  body?: { left: number; top: number };
};

export type ChartSpace = {
  dateToContentX: (date: Date) => number;
  dateToViewportX: (date: Date) => number;
  viewportXToDate: (viewportX: number) => Date;
  contentXToViewportX: (contentX: number) => number;
  viewportXToContentX: (viewportX: number) => number;
  contentYToViewportY: (contentY: number) => number;
  viewportYToContentY: (viewportY: number) => number;
  stageYToTimelineY: (stage: ChartStageKind, stageY: number) => number;
  readonly headerHeight: number;
  readonly uiScale: number;
  readonly scrollY: number;
  readonly milestoneBandHeight: number;
  readonly stageRects: ChartStageRects | undefined;
};

export function createChartSpace(params: {
  origin: Date;
  pxPerDay: number;
  scrollX: number;
  scrollY?: number;
  uiScale?: number;
  milestoneBandHeight?: number;
  stageRects?: ChartStageRects;
}): ChartSpace {
  const {
    origin,
    pxPerDay,
    scrollX,
    scrollY = 0,
    uiScale = 1,
    milestoneBandHeight = 0,
    stageRects,
  } = params;
  const headerHeight = scaledChartHeaderHeight(uiScale);
  return {
    dateToContentX: (date: Date) => dateToContentX(origin, date, pxPerDay),
    dateToViewportX: (date: Date) =>
      dateToViewportX(origin, date, pxPerDay, scrollX),
    viewportXToDate: (viewportX: number) =>
      viewportXToDate(origin, viewportX, pxPerDay, scrollX),
    contentXToViewportX: (contentX: number) =>
      contentXToViewportX(contentX, scrollX),
    viewportXToContentX: (viewportX: number) =>
      viewportXToContentX(viewportX, scrollX),
    contentYToViewportY: (contentY: number) =>
      contentYToViewportYMap(contentY, scrollY),
    viewportYToContentY: (viewportY: number) =>
      viewportYToContentYMap(viewportY, scrollY),
    stageYToTimelineY: (stage: ChartStageKind, stageY: number) =>
      stageYToTimelineYMap(stage, stageY, headerHeight, milestoneBandHeight),
    headerHeight,
    uiScale,
    scrollY,
    milestoneBandHeight,
    stageRects,
  };
}
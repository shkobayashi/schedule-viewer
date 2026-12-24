// 責務: timelineStart 原点での暦日とチャート横の内容 x・表示 x の変換正本を提供する。

import { addDays, daysBetween } from "../../date/utcDays";
import { contentXToViewportX, viewportXToContentX } from "./chartScrollMap";

export function dateToContentX(
  origin: Date,
  date: Date,
  pxPerDay: number,
): number {
  return daysBetween(origin, date) * pxPerDay;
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

export type ChartSpace = {
  dateToContentX: (date: Date) => number;
  dateToViewportX: (date: Date) => number;
  viewportXToDate: (viewportX: number) => Date;
  contentXToViewportX: (contentX: number) => number;
  viewportXToContentX: (viewportX: number) => number;
};

export function createChartSpace(params: {
  origin: Date;
  pxPerDay: number;
  scrollX: number;
}): ChartSpace {
  const { origin, pxPerDay, scrollX } = params;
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
  };
}
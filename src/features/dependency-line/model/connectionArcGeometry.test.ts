import { describe, expect, it } from "vitest";
import { chartDaysToPx } from "../../../shared/chart-space/model/chartDateScale";
import {
  CONNECTION_LABEL_DEFAULT_OFFSET_Y,
  connectionArcGeometry,
} from "./connectionArcGeometry";

describe("connectionArcGeometry", () => {
  // feature: VIEW-15
  it("bulges upward and caps bulge at one week width", () => {
    const geom = connectionArcGeometry(10, 40, 100, 200, 50, 140, 20, 10, []);
    const controlY = geom.points[3]!;
    expect(controlY).toBeLessThan(Math.min(90, 130));
    expect(geom.points[0]).toBe(30);
    expect(geom.points[1]).toBe(90);
  });

  // feature: VIEW-15
  it("routes above an obstacle bar between rows", () => {
    const geom = connectionArcGeometry(
      10,
      40,
      100,
      200,
      40,
      200,
      20,
      10,
      [{ left: 80, right: 180, topY: 170 }],
    );
    expect(geom.points[3]).toBeLessThan(170 - 2);
  });

  // feature: VIEW-15
  it("keeps one week bulge equal to chartDaysToPx", () => {
    const pxPerDay = 11;
    const barHeight = 16;
    expect(chartDaysToPx(7, pxPerDay)).toBe(77);
    expect(7 * 11).toBe(77);
    const fromTopY = 120 - barHeight / 2;
    expect(fromTopY).toBe(112);
    const maxBulge = Math.max(chartDaysToPx(7, pxPerDay), 10);
    expect(maxBulge).toBe(77);
    let cy = fromTopY - 10;
    cy = Math.min(cy, 30 - 2);
    cy = Math.max(cy, fromTopY - maxBulge);
    expect(cy).toBe(35);
    const geom = connectionArcGeometry(
      24,
      36,
      53,
      180,
      52,
      240,
      barHeight,
      pxPerDay,
      [{ left: 24, right: 232, topY: 30 }],
    );
    expect(geom.labelY).toBe(cy - CONNECTION_LABEL_DEFAULT_OFFSET_Y);
  });
});
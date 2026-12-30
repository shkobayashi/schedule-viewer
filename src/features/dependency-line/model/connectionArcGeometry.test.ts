import { describe, expect, it } from "vitest";
import { chartDaysToPx } from "../../../shared/chart-space/model/chartDateScale";
import { connectionArcGeometry } from "./connectionArcGeometry";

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
    expect(chartDaysToPx(7, 11)).toBe(77);
    expect(7 * 11).toBe(77);
    expect(chartDaysToPx(7, 18)).toBe(126);
    expect(7 * 18).toBe(126);

    const barHeight = 16;
    const obstacles = [{ left: 70, right: 160, topY: 130 }];

    const geom11 = connectionArcGeometry(
      24,
      36,
      120,
      180,
      52,
      240,
      barHeight,
      11,
      obstacles,
    );
    expect(geom11.labelY).toBe(98);
    expect(geom11.points[0]).toBe(42);
    expect(geom11.points[1]).toBe(112);

    const geom18 = connectionArcGeometry(
      24,
      36,
      120,
      180,
      52,
      240,
      barHeight,
      18,
      obstacles,
    );
    expect(geom18.labelY).toBe(98);
  });
});
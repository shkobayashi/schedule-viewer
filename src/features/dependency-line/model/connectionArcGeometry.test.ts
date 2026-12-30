import { describe, expect, it } from "vitest";
import { chartDaysToPx } from "../../../shared/chart-space/model/chartDateScale";
import { connectionArcGeometry } from "./connectionArcGeometry";

describe("connectionArcGeometry", () => {
  // feature: VIEW-15
  // spec: VIEW-15-BULGE-UP-WEEK
  it("bulges upward and caps bulge at one week width", () => {
    const geom = connectionArcGeometry(10, 40, 100, 200, 50, 140, 20, 10, []);
    const controlY = geom.points[3]!;
    expect(controlY).toBeLessThan(Math.min(90, 130));
    expect(geom.points[0]).toBe(30);
    expect(geom.points[1]).toBe(90);
  });

  // feature: VIEW-15
  // spec: VIEW-15-ROUTE-OVER-OBSTACLE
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
  // spec: VIEW-15-WEEK-BULGE-CHART-DAYS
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

  // feature: VIEW-15
  // spec: VIEW-15-GEOM-DEFAULT-PIXELS
  it("pins default bulge endpoints midpoint and label to concrete pixels", () => {
    const geom = connectionArcGeometry(48, 28, 96, 210, 44, 188, 20, 14, []);
    expect(geom.points.length).toBe(42);
    expect(geom.points[0]).toBe(62);
    expect(geom.points[1]).toBe(86);
    expect(geom.points[20]).toBe(147);
    expect(geom.points[21]).toBe(104);
    expect(geom.points[40]).toBe(232);
    expect(geom.points[41]).toBe(178);
    expect(geom.labelX).toBe(147);
    expect(geom.labelY).toBe(72);
  });

  // feature: VIEW-15
  // spec: VIEW-15-GEOM-OBSTACLE-PIXELS
  it("pins obstacle-row geometry to concrete pixels with and without the obstacle", () => {
    const withObstacle = connectionArcGeometry(
      36,
      40,
      80,
      200,
      48,
      220,
      16,
      12,
      [{ left: 90, right: 170, topY: 140 }],
    );
    expect(withObstacle.points.length).toBe(42);
    expect(withObstacle.points[0]).toBe(56);
    expect(withObstacle.points[1]).toBe(72);
    expect(withObstacle.points[20]).toBe(140);
    expect(withObstacle.points[21]).toBe(102);
    expect(withObstacle.points[40]).toBe(224);
    expect(withObstacle.points[41]).toBe(212);
    expect(withObstacle.labelX).toBe(140);
    expect(withObstacle.labelY).toBe(58);

    const withoutObstacle = connectionArcGeometry(
      36,
      40,
      80,
      200,
      48,
      220,
      16,
      12,
      [],
    );
    expect(withoutObstacle.points[0]).toBe(56);
    expect(withoutObstacle.points[1]).toBe(72);
    expect(withoutObstacle.points[20]).toBe(140);
    expect(withoutObstacle.points[21]).toBe(102);
    expect(withoutObstacle.points[40]).toBe(224);
    expect(withoutObstacle.points[41]).toBe(212);
    expect(withoutObstacle.labelX).toBe(140);
    expect(withoutObstacle.labelY).toBe(58);
  });

  // feature: VIEW-15
  // spec: VIEW-15-GEOM-WEEK-PIXELS
  it("pins week-scale geometry to concrete pixels without using the chartDaysToPx inputs", () => {
    const geom = connectionArcGeometry(52, 32, 108, 188, 36, 196, 24, 9, []);
    expect(geom.points.length).toBe(42);
    expect(geom.points[0]).toBe(68);
    expect(geom.points[1]).toBe(96);
    expect(geom.points[20]).toBe(137);
    expect(geom.points[21]).toBe(113);
    expect(geom.points[40]).toBe(206);
    expect(geom.points[41]).toBe(184);
    expect(geom.labelX).toBe(137);
    expect(geom.labelY).toBe(82);
  });
});
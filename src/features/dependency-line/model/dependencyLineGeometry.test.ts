import { describe, expect, it } from "vitest";
import {
  LINK_ARROW_CLEARANCE,
  LINK_BROKEN_STROKE_WIDTH,
  LINK_HIT_DISTANCE,
  LINK_STROKE_WIDTH,
  linkPoints,
  linkRight,
  nearestLinkHit,
  pointOnPolylineAtRatio,
  type LinkPolyline,
} from "./dependencyLineGeometry";

const TASK_A = "00000000-0000-4000-8000-00000000000a";
const TASK_B = "00000000-0000-4000-8000-00000000000b";
const TASK_C = "00000000-0000-4000-8000-00000000000c";

function finalSegment(points: number[]): { fromX: number; toX: number; y: number } {
  const n = points.length;
  return {
    fromX: points[n - 4]!,
    toX: points[n - 2]!,
    y: points[n - 1]!,
  };
}

describe("linkRight", () => {
  // feature: VIEW-08
  // spec: VIEW-08-LINK-RIGHT-WIDE
  it("keeps linkRight at the bar right when the bar is wider than six px", () => {
    expect(linkRight(18, 40)).toBe(40);
  });

  // feature: VIEW-08
  // spec: VIEW-08-LINK-RIGHT-SHORT
  it("extends linkRight six px past the bar left when the bar is shorter", () => {
    expect(linkRight(18, 20)).toBe(24);
  });
});

describe("link stroke widths", () => {
  // feature: VIEW-08
  // spec: VIEW-08-STROKE-WIDTHS
  it("keeps predecessor stroke widths at 1.25 and 1.75", () => {
    expect(LINK_STROKE_WIDTH).toBe(1.25);
    expect(LINK_BROKEN_STROKE_WIDTH).toBe(1.75);
  });
});

describe("linkPoints", () => {
  // feature: VIEW-08
  // spec: VIEW-08-ELBOW-GAP
  it("keeps a right elbow when the gap fits the arrow", () => {
    expect(linkPoints(0, 10, 40, 40)).toEqual([0, 10, 12, 10, 12, 40, 40, 40]);
    expect(linkPoints(0, 80, 50, 80)).toEqual([0, 80, 50, 80]);
  });

  // feature: VIEW-08
  // spec: VIEW-08-APPROACH-LEFT
  it("approaches from the left when the gap is shorter than the arrow", () => {
    const tight = linkPoints(100, 16, 108, 48, 20);
    const end = finalSegment(tight);
    expect(end).toEqual({ fromX: 108 - LINK_ARROW_CLEARANCE, toX: 108, y: 48 });
    expect(end.fromX).toBeLessThan(end.toX);
  });

  // feature: VIEW-08
  // spec: VIEW-08-ROUTE-AROUND
  it("routes around a bar that starts before the predecessor ends", () => {
    const overlap = linkPoints(100, 16, 90, 48, 20);
    const end = finalSegment(overlap);
    expect(end.toX).toBe(90);
    expect(end.fromX).toBe(90 - LINK_ARROW_CLEARANCE);
    expect(end.y).toBe(48);
  });
});

describe("nearestLinkHit", () => {
  const elbow = linkPoints(0, 10, 40, 40);
  const straight = linkPoints(0, 80, 50, 80);
  const links: LinkPolyline[] = [
    { fromId: TASK_A, toId: TASK_B, points: elbow },
    { fromId: TASK_B, toId: TASK_C, points: straight },
  ];

  // feature: EDIT-12
  // spec: EDIT-12-HIT-SEGMENT
  it("hits the segment, the elbow, and the endpoint", () => {
    expect(nearestLinkHit(links, 12, 25)?.toId).toBe(TASK_B);
    expect(nearestLinkHit(links, 12, 10)?.fromId).toBe(TASK_A);
    expect(nearestLinkHit(links, 0, 80)?.toId).toBe(TASK_C);
    expect(nearestLinkHit(links, 50, 80)?.toId).toBe(TASK_C);
  });

  // feature: EDIT-12
  // spec: EDIT-12-HIT-CLOSER
  it("picks the closer line and ignores points outside the threshold", () => {
    expect(nearestLinkHit(links, 12, 10 - (LINK_HIT_DISTANCE - 1))?.toId).toBe(
      TASK_B,
    );
    expect(nearestLinkHit(links, 20, 80)?.toId).toBe(TASK_C);
    expect(nearestLinkHit(links, 20, 80 + LINK_HIT_DISTANCE + 1)).toBeNull();
    expect(nearestLinkHit(links, 200, 200)).toBeNull();
  });
});

describe("pointOnPolylineAtRatio", () => {
  // feature: EDIT-24
  // spec: EDIT-24-POLYLINE-MIDPOINT
  it("returns polyline midpoint at ratio half", () => {
    const points = [0, 0, 100, 0, 100, 100];
    const mid = pointOnPolylineAtRatio(points, 0.5);
    expect(mid).toEqual({ x: 100, y: 0 });
    const bend = pointOnPolylineAtRatio(points, 0.75);
    expect(bend).toEqual({ x: 100, y: 50 });
  });
});
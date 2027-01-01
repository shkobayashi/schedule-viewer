// 責務: 前後の依存線の折れ線座標、当たり、経路上の点を計算する。
import { LAYOUT_BAR_HEIGHT } from "../../settings/model/layoutSizes";
import type { ScheduleId } from "../../../core/schedule/types";

/** 矢印の頭の長さ。画面の Arrow と書き出しの marker と揃える。 */
export const LINK_POINTER_LENGTH = 7;

/** 先行バーの右端。短い棒でも左端から 6px は残す。 */
export function linkRight(x: number, right: number): number {
  return Math.max(x + 6, right);
}

export const LINK_STROKE_WIDTH = 1.25;
export const LINK_BROKEN_STROKE_WIDTH = 1.75;

/** 後続バーの左に残す水平区間。頭がバーに隠れない長さ。 */
export const LINK_ARROW_CLEARANCE = LINK_POINTER_LENGTH + 3;

const LINK_ELBOW = 12;
const LINK_STUB = 8;
const LINK_LANE_GAP = 4;

/**
 * 先行バー右端から後続バー左端への折れ線。
 * 最後の区間は右向きで、頭が後続バーの外に収まる。
 * 右へ出る余地が足りないときは、先行バーの外側を回ってから左端へ入る。
 */
export function linkPoints(
  fromRight: number,
  fromY: number,
  toLeft: number,
  toY: number,
  barHeight = LAYOUT_BAR_HEIGHT,
): number[] {
  const sameRow = Math.abs(fromY - toY) < 1;
  if (toLeft - fromRight >= LINK_ARROW_CLEARANCE) {
    if (sameRow) return [fromRight, fromY, toLeft, toY];
    const elbow = Math.min(fromRight + LINK_ELBOW, toLeft - LINK_ARROW_CLEARANCE);
    if (elbow <= fromRight + 0.5) {
      return [fromRight, fromY, fromRight, toY, toLeft, toY];
    }
    return [fromRight, fromY, elbow, fromY, elbow, toY, toLeft, toY];
  }
  const laneDir = sameRow ? -1 : Math.sign(toY - fromY);
  const laneY = fromY + laneDir * (barHeight / 2 + LINK_LANE_GAP);
  const exitX = fromRight + LINK_STUB;
  const approachX = toLeft - LINK_ARROW_CLEARANCE;
  return [
    fromRight,
    fromY,
    exitX,
    fromY,
    exitX,
    laneY,
    approachX,
    laneY,
    approachX,
    toY,
    toLeft,
    toY,
  ];
}

/** 折れ線または円弧標本の経路長に沿った点（`ratio` 0〜1）。`side` は使わない。 */
export function pointOnPolylineAtRatio(
  points: readonly number[],
  ratio: number,
): { x: number; y: number } | null {
  if (points.length < 4 || !Number.isFinite(ratio)) return null;
  const clamped = Math.max(0, Math.min(1, ratio));
  const segments: { len: number; x1: number; y1: number; x2: number; y2: number }[] =
    [];
  let total = 0;
  for (let i = 2; i < points.length; i += 2) {
    const x1 = points[i - 2]!;
    const y1 = points[i - 1]!;
    const x2 = points[i]!;
    const y2 = points[i + 1]!;
    const len = Math.hypot(x2 - x1, y2 - y1);
    segments.push({ len, x1, y1, x2, y2 });
    total += len;
  }
  if (total === 0) {
    return { x: points[0]!, y: points[1]! };
  }
  let dist = clamped * total;
  for (const seg of segments) {
    if (dist <= seg.len || seg === segments[segments.length - 1]) {
      const t = seg.len === 0 ? 0 : Math.min(1, dist / seg.len);
      return {
        x: seg.x1 + t * (seg.x2 - seg.x1),
        y: seg.y1 + t * (seg.y2 - seg.y1),
      };
    }
    dist -= seg.len;
  }
  const last = segments[segments.length - 1]!;
  return { x: last.x2, y: last.y2 };
}

/** 描いた線より広い当たり。重なったときはこの距離以内で一番近い 1 本。 */
export const LINK_HIT_DISTANCE = 8;

export type LinkPolyline = {
  fromId: ScheduleId;
  toId: ScheduleId;
  points: number[];
  /** 省略時は終わってから始まる前後の線。 */
  kind?: "predecessor" | "connection";
};

function pointToSegmentDistance(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len2 = dx * dx + dy * dy;
  if (len2 === 0) return Math.hypot(px - x1, py - y1);
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / len2));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

export function pointToPolylineDistance(
  px: number,
  py: number,
  points: readonly number[],
): number {
  if (points.length < 4) {
    if (points.length < 2) return Infinity;
    return Math.hypot(px - points[0]!, py - points[1]!);
  }
  let best = Infinity;
  for (let i = 0; i + 3 < points.length; i += 2) {
    const distance = pointToSegmentDistance(
      px,
      py,
      points[i]!,
      points[i + 1]!,
      points[i + 2]!,
      points[i + 3]!,
    );
    if (distance < best) best = distance;
  }
  return best;
}

/** 閾値以内でポインタに一番近い線。無ければ null。 */
export function nearestLinkHit(
  links: readonly LinkPolyline[],
  x: number,
  y: number,
  maxDistance = LINK_HIT_DISTANCE,
): LinkPolyline | null {
  let best: LinkPolyline | null = null;
  let bestDistance = maxDistance;
  for (const link of links) {
    const distance = pointToPolylineDistance(x, y, link.points);
    if (distance < bestDistance || (distance === bestDistance && best == null)) {
      if (distance <= maxDistance) {
        best = link;
        bestDistance = distance;
      }
    }
  }
  return best;
}
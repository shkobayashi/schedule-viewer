// 責務: タスク間繋がり円弧の点列とラベル基準位置の幾何を求める。
import { chartDaysToPx } from "../../../shared/chart-space/model/chartDateScale";

export const CONNECTION_STROKE_WIDTH = 2.25;
export const CONNECTION_HALO_STROKE_WIDTH = 4.75;
export const CONNECTION_LABEL_DEFAULT_OFFSET_Y = 4;

export type ConnectionBarObstacle = {
  left: number;
  right: number;
  topY: number;
};

const CONNECTION_MIN_BULGE_PX = 10;
const CONNECTION_OBSTACLE_GAP_PX = 2;

/** 二次ベジェを折れ線点列に分割する。 */
function sampleQuadraticBezier(
  x0: number,
  y0: number,
  controlX: number,
  controlY: number,
  x1: number,
  y1: number,
  steps = 20,
): number[] {
  const points: number[] = [];
  for (let i = 0; i <= steps; i += 1) {
    const ratio = i / steps;
    const u = 1 - ratio;
    points.push(
      u * u * x0 + 2 * u * ratio * controlX + ratio * ratio * x1,
      u * u * y0 + 2 * u * ratio * controlY + ratio * ratio * y1,
    );
  }
  return points;
}

export type ConnectionArcGeometry = {
  points: number[];
  labelX: number;
  labelY: number;
};

/**
 * 棒の上端中央同士を、上へふくらむ二次ベジェで結ぶ。
 * fromRowCenterY / toRowCenterY は行内のバー中心の y。
 */
export function connectionArcGeometry(
  fromBarLeft: number,
  fromBarWidth: number,
  fromRowCenterY: number,
  toBarLeft: number,
  toBarWidth: number,
  toRowCenterY: number,
  barHeight: number,
  pxPerDay: number,
  obstacles: readonly ConnectionBarObstacle[],
): ConnectionArcGeometry {
  const fromTopY = fromRowCenterY - barHeight / 2;
  const toTopY = toRowCenterY - barHeight / 2;
  const x0 = fromBarLeft + fromBarWidth / 2;
  const y0 = fromTopY;
  const x1 = toBarLeft + toBarWidth / 2;
  const y1 = toTopY;
  const cx = (x0 + x1) / 2;

  const maxBulge = Math.max(chartDaysToPx(7, pxPerDay), CONNECTION_MIN_BULGE_PX);
  const endpointTop = Math.min(fromTopY, toTopY);
  let cy = endpointTop - CONNECTION_MIN_BULGE_PX;

  const spanLeft = Math.min(fromBarLeft, toBarLeft);
  const spanRight = Math.max(
    fromBarLeft + fromBarWidth,
    toBarLeft + toBarWidth,
  );

  for (const obstacle of obstacles) {
    if (obstacle.right < spanLeft || obstacle.left > spanRight) continue;
    const betweenRows =
      obstacle.topY > Math.min(fromTopY, toTopY) &&
      obstacle.topY < Math.max(fromTopY, toTopY);
    if (!betweenRows) continue;
    cy = Math.min(cy, obstacle.topY - CONNECTION_OBSTACLE_GAP_PX);
  }

  cy = Math.max(cy, endpointTop - maxBulge);

  const points = sampleQuadraticBezier(x0, y0, cx, cy, x1, y1);
  return {
    points,
    labelX: cx,
    labelY: cy - CONNECTION_LABEL_DEFAULT_OFFSET_Y,
  };
}
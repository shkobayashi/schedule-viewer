export type MenuObstacleRect = {
  left: number;
  top: number;
  right: number;
  bottom: number;
};

function computeMenuShift(
  left: number,
  top: number,
  width: number,
  height: number,
  margin: number,
  maxRight: number,
  maxBottom: number,
): { x: number; y: number } {
  let dx = 0;
  let dy = 0;
  const right = left + width;
  const bottom = top + height;
  if (right > maxRight) {
    dx = maxRight - right;
  }
  if (bottom > maxBottom) {
    dy = maxBottom - bottom;
  }
  if (left + dx < margin) dx = margin - left;
  if (top + dy < margin) dy = margin - top;
  return { x: dx, y: dy };
}

/** ビューポート内に収めるためのオフセット。 */
export function menuViewportShift(rect: DOMRect, margin = 8): { x: number; y: number } {
  return menuShiftForRect(rect.left, rect.top, rect.width, rect.height, margin);
}

/** 補正前のアンカーとサイズから、ビューポート内に収めるずらしを求める。 */
export function menuShiftForRect(
  left: number,
  top: number,
  width: number,
  height: number,
  margin = 8,
): { x: number; y: number } {
  return computeMenuShift(
    left,
    top,
    width,
    height,
    margin,
    window.innerWidth - margin,
    window.innerHeight - margin,
  );
}

function obstaclesLimitRight(
  top: number,
  height: number,
  obstacles: MenuObstacleRect[],
  margin: number,
  viewportLimit: number,
): number {
  let maxRight = viewportLimit;
  const menuTop = top;
  const menuBottom = top + height;
  for (const obs of obstacles) {
    if (menuBottom <= obs.top + margin || menuTop >= obs.bottom - margin) continue;
    if (obs.left < maxRight) maxRight = Math.min(maxRight, obs.left - margin);
  }
  return maxRight;
}

/** 詳細パネルなど、右側の UI とも重ならないよう、ビューポート内に収めるずらし。 */
export function menuShiftForRectWithObstacles(
  left: number,
  top: number,
  width: number,
  height: number,
  obstacles: MenuObstacleRect[],
  margin = 8,
): { x: number; y: number } {
  const viewportRight = window.innerWidth - margin;
  const viewportBottom = window.innerHeight - margin;
  const maxRight = obstaclesLimitRight(
    top,
    height,
    obstacles,
    margin,
    viewportRight,
  );
  return computeMenuShift(
    left,
    top,
    width,
    height,
    margin,
    maxRight,
    viewportBottom,
  );
}

/** 右クリックメニューが避ける、画面右側のパネル類。 */
export function collectContextMenuObstacles(
  root: ParentNode = document,
): MenuObstacleRect[] {
  const obstacles: MenuObstacleRect[] = [];
  const selectors = [".detail-panel", ".diff-strip:not(.diff-strip--collapsed)"];
  for (const selector of selectors) {
    const el = root.querySelector(selector);
    if (!(el instanceof HTMLElement)) continue;
    const rect = el.getBoundingClientRect();
    if (rect.width < 1 || rect.height < 1) continue;
    obstacles.push({
      left: rect.left,
      top: rect.top,
      right: rect.right,
      bottom: rect.bottom,
    });
  }
  return obstacles;
}

export function anchorBelowRect(anchor: HTMLElement, gap = 4): { left: number; top: number } {
  const rect = anchor.getBoundingClientRect();
  return { left: rect.left, top: rect.bottom + gap };
}

// 責務: 内容 y と表示 y、Stage 上の y をチャート柱の中の位置へ写す。

export function contentYToViewportY(contentY: number, scrollY: number): number {
  return contentY - scrollY;
}

export function viewportYToContentY(viewportY: number, scrollY: number): number {
  return viewportY + scrollY;
}

export type ChartStageKind = "header" | "band" | "body";

export function stageYToTimelineY(
  stage: ChartStageKind,
  stageY: number,
  headerHeight: number,
  milestoneBandHeight: number,
): number {
  switch (stage) {
    case "header":
      return stageY;
    case "band":
      return headerHeight + stageY;
    case "body":
      return headerHeight + milestoneBandHeight + stageY;
  }
}
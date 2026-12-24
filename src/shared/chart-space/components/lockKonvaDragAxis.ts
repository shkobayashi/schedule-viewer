// 責務: Konva の横ドラッグで、返す y をノードの Stage 絶対座標に固定する。

export function lockKonvaDragAxis(
  node: { getAbsolutePosition(): { x: number; y: number } },
  pos: { x: number; y: number },
): { x: number; y: number } {
  return { x: pos.x, y: node.getAbsolutePosition().y };
}
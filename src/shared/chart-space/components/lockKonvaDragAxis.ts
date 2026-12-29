// 責務: Konva の横ドラッグで y を Stage 絶対座標に固定し、ノードの Stage 絶対座標を読み取る。

export function readKonvaAbsolutePosition(node: {
  getAbsolutePosition(): { x: number; y: number };
}): { x: number; y: number } {
  return node.getAbsolutePosition();
}

export function lockKonvaDragAxis(
  node: { getAbsolutePosition(): { x: number; y: number } },
  pos: { x: number; y: number },
): { x: number; y: number } {
  return { x: pos.x, y: node.getAbsolutePosition().y };
}
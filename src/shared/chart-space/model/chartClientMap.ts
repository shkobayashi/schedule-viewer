// 責務: クライアント座標と Stage 相対座標、矩形内外の判定の変換を行う。

export type ClientRectLike = {
  left: number;
  top: number;
  right: number;
  bottom: number;
};

/** クライアント座標を、矩形左上を原点としたオフセットへ。 */
export function clientOffsetInRect(
  clientX: number,
  clientY: number,
  rect: Pick<ClientRectLike, "left" | "top">,
): { x: number; y: number } {
  return { x: clientX - rect.left, y: clientY - rect.top };
}

/** クライアント座標が矩形の内側にあるか。 */
export function clientPointInRect(
  clientX: number,
  clientY: number,
  rect: ClientRectLike,
): boolean {
  return (
    clientX >= rect.left &&
    clientX <= rect.right &&
    clientY >= rect.top &&
    clientY <= rect.bottom
  );
}

/**
 * クライアント座標を、対象 Stage の左上を原点とした Stage 相対へ。
 * 本体 Stage では Stage 相対と表示座標は同じ原点。ヘッダー・帯は原点が違うので、呼び出し側がその Stage の矩形を渡す。
 */
export function clientToStage(
  clientX: number,
  clientY: number,
  stageRect: Pick<ClientRectLike, "left" | "top">,
): { x: number; y: number } {
  return { x: clientX - stageRect.left, y: clientY - stageRect.top };
}

/** Stage 相対座標をクライアント座標へ。 */
export function stageToClient(
  stageX: number,
  stageY: number,
  stageRect: Pick<ClientRectLike, "left" | "top">,
): { x: number; y: number } {
  return { x: stageX + stageRect.left, y: stageY + stageRect.top };
}
// 責務: 日付チップの幅と高さを、表示用の文字サイズから求める。

/**
 * 日付チップの大きさ。チャートのズームは見ない。
 * 呼び出し側が、画面の表示倍率を fontSize と余白に掛けて渡す。
 * 実フォントより少し広く見積もり、地が文字からはみ出さないようにする。
 */
export function dragDateChipSize(
  text: string,
  fontSize: number,
  padX: number,
  padY: number,
): { width: number; height: number } {
  let textWidth = 0;
  for (const ch of text) {
    textWidth += ch.charCodeAt(0) > 0xff ? fontSize : fontSize * 0.62;
  }
  textWidth += fontSize * 0.25;
  return {
    width: Math.ceil(textWidth + padX * 2),
    height: Math.ceil(fontSize + padY * 2),
  };
}
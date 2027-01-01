// 責務: 先頭の UTF-8 BOM を除いた文字列を返す。
export function stripUtf8Bom(text: string): string {
  return text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
}

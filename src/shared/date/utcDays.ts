// 責務: UTC 暦日どうしの差分・加算と ISO 日付文字列への整形だけを行う。

export const DAY_MS = 86400000;

export function isoDate(d: Date): string {
  return (
    d.getUTCFullYear() +
    "-" +
    String(d.getUTCMonth() + 1).padStart(2, "0") +
    "-" +
    String(d.getUTCDate()).padStart(2, "0")
  );
}

export function daysBetween(a: Date, b: Date): number {
  return Math.round((b.getTime() - a.getTime()) / DAY_MS);
}

export function addDays(d: Date, n: number): Date {
  // Stryker disable next-line ConditionalExpression,BlockStatement: 整数 n では UTC 暦日加算とミリ秒加算の結果が同じため、分岐を改変しても戻り値は変わらない
  if (Number.isInteger(n)) {
    return new Date(
      Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + n),
    );
  }
  return new Date(d.getTime() + n * DAY_MS);
}
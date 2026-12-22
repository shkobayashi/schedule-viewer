import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const guardDir = path.dirname(fileURLToPath(import.meta.url));
const modelDir = path.join(guardDir, "../model");
const srcRoot = path.join(guardDir, "../../..");

const layoutFilesToScan = [
  path.join(modelDir, "chartLinkBubbleLayout.ts"),
  path.join(modelDir, "chartMilestoneBubbleLayout.ts"),
  path.join(modelDir, "chartBarBubbleLayout.ts"),
  path.join(modelDir, "chartBubbleRetarget.ts"),
  path.join(srcRoot, "features/speech-bubble/components/ChartMilestoneBubbles.tsx"),
] as const;

const scrollXMathPattern = /(?:scrollX\s*[+-]|[+-]\s*scrollX)/;

/** 文字列リテラル内の // は触らない簡易除去。ガード用。 */
function stripComments(source: string): string {
  let withoutBlock = "";
  let i = 0;
  while (i < source.length) {
    if (source.startsWith("/*", i)) {
      const end = source.indexOf("*/", i + 2);
      i = end === -1 ? source.length : end + 2;
      continue;
    }
    withoutBlock += source[i];
    i += 1;
  }
  return withoutBlock.replace(/\/\/[^\n]*/g, "");
}

function removeChartBubbleViewportXCalls(source: string): string {
  const marker = "chartBubbleViewportX";
  let result = "";
  let i = 0;
  while (i < source.length) {
    const idx = source.indexOf(marker, i);
    if (idx === -1) {
      result += source.slice(i);
      break;
    }
    result += source.slice(i, idx);
    let j = idx + marker.length;
    while (j < source.length && /\s/.test(source[j]!)) j += 1;
    if (source[j] !== "(") {
      result += source.slice(idx, j);
      i = j;
      continue;
    }
    let depth = 0;
    let k = j;
    while (k < source.length) {
      const ch = source[k]!;
      if (ch === "(") depth += 1;
      else if (ch === ")") {
        depth -= 1;
        if (depth === 0) {
          k += 1;
          break;
        }
      }
      k += 1;
    }
    i = k;
  }
  return result;
}

function assertNoScrollXMathOutsideHelper(filePath: string): void {
  const source = stripComments(readFileSync(filePath, "utf8"));
  const body = removeChartBubbleViewportXCalls(source);
  const match = scrollXMathPattern.exec(body);
  if (match) {
    const fileName = path.basename(filePath);
    const before = body.slice(0, match.index ?? 0);
    const line = before.split("\n").length;
    expect.fail(`${fileName}:${line}: scrollX の足し算または引き算`);
  }
}

describe("chartBubbleViewport guard", () => {
  it("chartBubbleViewport_scrollMathOnlyInHelper", () => {
    for (const filePath of layoutFilesToScan) {
      assertNoScrollXMathOutsideHelper(filePath);
    }

    const appPath = path.join(srcRoot, "App.tsx");
    const appSource = readFileSync(appPath, "utf8");
    const plusPattern = /dateToX\(d\)\s*\+\s*scrollX/g;
    const minusPattern = /dateToX\(d\)\s*-\s*scrollX/g;
    const plusCount = [...appSource.matchAll(plusPattern)].length;
    const minusCount = [...appSource.matchAll(minusPattern)].length;
    expect(plusCount, "App.tsx: dateToX(d) + scrollX").toBe(0);
    expect(minusCount, "App.tsx: dateToX(d) - scrollX").toBe(0);
  });
});
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

function cssRuleBlock(css: string, selector: string): string {
  const start = css.indexOf(selector);
  expect(start).toBeGreaterThanOrEqual(0);
  const open = css.indexOf("{", start);
  const close = css.indexOf("}", open);
  expect(close).toBeGreaterThan(open);
  return css.slice(open, close + 1);
}

describe("chartHeaderCss guard", () => {
  it("reads sidebar and timeline header height from the chart header css variable", () => {
    const appCss = readFileSync("src/App.css", "utf8");
    const sidebar = cssRuleBlock(appCss, ".sidebar-header");
    const timeline = cssRuleBlock(appCss, ".timeline-header");
    expect(sidebar).toContain("height: var(--chart-header-height)");
    expect(timeline).toContain("height: var(--chart-header-height)");
    expect(sidebar).not.toContain("calc(40px * var(--s))");
    expect(timeline).not.toContain("calc(40px * var(--s))");
  });

  it("does not keep a 48px layout header height", () => {
    const layoutSizes = readFileSync("src/model/layoutSizes.ts", "utf8");
    expect(layoutSizes).not.toContain("LAYOUT_HEADER_HEIGHT = 48");
  });
});
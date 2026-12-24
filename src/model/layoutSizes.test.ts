import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  LAYOUT_HEADER_HEIGHT,
  LAYOUT_TIMELINE_HEADER_RENDER_HEIGHT,
  timelineHeaderRenderedHeightPx,
} from "./layoutSizes";

describe("layoutSizes", () => {
  it("renders the timeline header at 40 CSS pixels at scale 1", () => {
    expect(timelineHeaderRenderedHeightPx(1)).toBe(40);
  });

  it("renders the timeline header at 80 CSS pixels at scale 2", () => {
    expect(timelineHeaderRenderedHeightPx(2)).toBe(80);
  });

  it("does not use the Konva header height of 48 for the rendered timeline header", () => {
    expect(timelineHeaderRenderedHeightPx(1)).not.toBe(LAYOUT_HEADER_HEIGHT);
    expect(LAYOUT_TIMELINE_HEADER_RENDER_HEIGHT).toBe(40);
  });

  it("keeps App.css timeline header height on the shared render-height variable", () => {
    const appCss = readFileSync("src/App.css", "utf8");
    const rootVar = `--timeline-header-render-height: calc(${LAYOUT_TIMELINE_HEADER_RENDER_HEIGHT}px * var(--s));`;
    expect(appCss.includes(rootVar)).toBe(true);
    expect(LAYOUT_TIMELINE_HEADER_RENDER_HEIGHT).toBe(40);
    expect(rootVar.includes("40px")).toBe(true);

    const ruleStart = appCss.indexOf(".timeline-header {");
    expect(ruleStart).toBeGreaterThanOrEqual(0);
    const ruleEnd = appCss.indexOf("}", ruleStart);
    expect(ruleEnd).toBeGreaterThan(ruleStart);
    const timelineHeaderRule = appCss.slice(ruleStart, ruleEnd + 1);
    expect(timelineHeaderRule.includes("height: var(--timeline-header-render-height);")).toBe(
      true,
    );
    expect(timelineHeaderRule.includes("40px")).toBe(false);
    expect(timelineHeaderRule.includes("48")).toBe(false);

    const appTsx = readFileSync("src/App.tsx", "utf8");
    expect(appTsx.includes("--timeline-header-render-height")).toBe(true);
    expect(appTsx.includes("timelineHeaderRenderedHeightPx")).toBe(true);
  });
});
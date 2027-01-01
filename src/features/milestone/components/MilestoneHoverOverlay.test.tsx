import { readFileSync } from "node:fs";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { ChartPalette } from "../../../shared/design/palette";
import { createChartSpace } from "../../../shared/chart-space/model/chartDateScale";
import {
  CHART_LAYER_BAND_HOVER,
  CHART_LAYER_Z_INDEX_BAND_HOVER,
} from "../../../shared/chart-space/model/chartLayers";
import { layoutChartDomOverlay } from "../../../shared/chart-space/model/chartOverlayLayout";
import { layoutMilestoneHoverLabel } from "../model/milestoneHoverLabel";
import { ChartSpaceProvider } from "../../../shared/chart-space/components/ChartSpaceProvider";
import { MilestoneHoverOverlay } from "./MilestoneHoverOverlay";

const origin = new Date(Date.UTC(2026, 0, 1));

const chart = {
  milestoneDiamond: "#123456",
} as ChartPalette;

function cssRuleBlock(css: string, selector: string): string {
  const start = css.indexOf(selector);
  expect(start).toBeGreaterThanOrEqual(0);
  const open = css.indexOf("{", start);
  const close = css.indexOf("}", open);
  expect(close).toBeGreaterThan(open);
  return css.slice(open, close + 1);
}

describe("MilestoneHoverOverlay", () => {
  // feature: VIEW-04
  it("renders hover overlay at layout left, top, and band hover z-index from chart space", () => {
    Object.defineProperty(window, "innerHeight", {
      configurable: true,
      value: 800,
    });

    const space = createChartSpace({
      origin,
      pxPerDay: 40,
      scrollX: 0,
      uiScale: 1,
      milestoneBandHeight: 52,
    });

    const hover = {
      id: "ms-1",
      fullName: "ホバー全文",
      labelX: 96,
      labelTopY: 14,
    };
    const fontSize = 11;
    const chartWidth = 400;
    const maxHeightPx = Math.max(
      fontSize * 1.25,
      window.innerHeight - (space.headerHeight + hover.labelTopY) - 8,
    );
    const layout = layoutMilestoneHoverLabel({
      fullName: hover.fullName,
      fontSize,
      anchorX: hover.labelX,
      labelTopY: hover.labelTopY,
      chartWidth,
      maxHeightPx,
    });
    const overlayLayout = layoutChartDomOverlay({
      space,
      coordSpace: "viewport",
      stage: "band",
      anchor: { x: layout.leftPx, y: layout.topPx },
      placement: "top-left",
      size: { width: layout.widthPx, height: layout.heightPx },
      chartWidth,
      layer: CHART_LAYER_BAND_HOVER,
    });

    render(
      <ChartSpaceProvider value={space}>
        <MilestoneHoverOverlay
          hover={hover}
          chartWidth={chartWidth}
          fontSize={fontSize}
          chart={chart}
          bandBackground="#abcdef"
        />
      </ChartSpaceProvider>,
    );

    const root = document.querySelector(".milestone-hover-overlay");
    expect(root).not.toBeNull();
    expect(root).toHaveStyle({
      left: `${overlayLayout.left}px`,
      top: "54px",
      width: `${overlayLayout.width}px`,
      height: `${overlayLayout.height}px`,
      zIndex: String(CHART_LAYER_Z_INDEX_BAND_HOVER),
    });
    expect(screen.getByText("ホバー全文")).toBeTruthy();
    expect(space.headerHeight).toBe(40);
    expect(layout.topPx).toBe(14);
    expect(overlayLayout.top).toBe(54);
  });

  // feature: VIEW-04
  it("does not keep bandTopPx in milestone hover or timeline sources", () => {
    const overlaySource = readFileSync(
      "src/features/milestone/components/MilestoneHoverOverlay.tsx",
      "utf8",
    );
    const timelineSource = readFileSync("src/app/layout/Timeline.tsx", "utf8");
    expect(overlaySource).not.toContain("bandTopPx");
    expect(timelineSource).not.toContain("bandTopPx");
  });

  // feature: VIEW-04
  it("does not set z-index on the milestone hover overlay css rule", () => {
    const appCss = readFileSync("src/features/milestone/milestone-3.css", "utf8");
    const block = cssRuleBlock(appCss, ".milestone-hover-overlay");
    expect(block).not.toMatch(/\bz-index\s*:/);
  });
});
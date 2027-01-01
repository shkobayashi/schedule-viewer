import { readFileSync } from "node:fs";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { ChartPalette } from "../../../shared/design/palette";
import { timelineDragDateChipMetrics } from "../../bar/model/timelineDragDateChipMetrics";
import { createChartSpace } from "../../../shared/chart-space/model/chartDateScale";
import {
  CHART_LAYER_BAND_HOVER,
  CHART_LAYER_Z_INDEX_BAND_HOVER,
} from "../../../shared/chart-space/model/chartLayers";
import { layoutChartDomOverlay } from "../../../shared/chart-space/model/chartOverlayLayout";
import { ChartSpaceProvider } from "../../../shared/chart-space/components/ChartSpaceProvider";
import type { MilestoneBandStageY } from "../model/milestoneBandY";
import { milestoneDateChipSize } from "../model/milestoneDateChip";
import { MilestoneDateChipOverlay } from "./MilestoneDateChipOverlay";

const origin = new Date(Date.UTC(2026, 0, 1));

const chart = {
  dragDateFill: "#ffffff",
  dragDateStroke: "#5c6b82",
  textPrimary: "#1a1a1a",
} as ChartPalette;

function cssRuleBlock(css: string, selector: string): string {
  const start = css.indexOf(selector);
  expect(start).toBeGreaterThanOrEqual(0);
  const open = css.indexOf("{", start);
  const close = css.indexOf("}", open);
  expect(close).toBeGreaterThan(open);
  return css.slice(open, close + 1);
}

function bandStageY(value: number): MilestoneBandStageY {
  return value as MilestoneBandStageY;
}

describe("MilestoneDateChipOverlay", () => {
  // feature: VIEW-04, EDIT-07
  it("renders date chip above-center at layout left, top, size, and band hover z-index", () => {
    const space = createChartSpace({
      origin,
      pxPerDay: 40,
      scrollX: 0,
      uiScale: 1,
      milestoneBandHeight: 52,
    });

    const chip = {
      text: "4/1",
      anchorX: 100,
      anchorY: bandStageY(10),
    };
    const fontSize = 11;
    const padX = 4;
    const padY = 2;
    const gap = 4;
    const chartWidth = 400;
    const size = milestoneDateChipSize(chip.text, fontSize, padX, padY);
    const overlayLayout = layoutChartDomOverlay({
      space,
      coordSpace: "viewport",
      stage: "band",
      anchor: { x: chip.anchorX, y: chip.anchorY },
      placement: "above-center",
      allowHeaderOverflow: true,
      gap,
      size,
      chartWidth,
      layer: CHART_LAYER_BAND_HOVER,
    });

    render(
      <ChartSpaceProvider value={space}>
        <MilestoneDateChipOverlay
          chip={chip}
          chartWidth={chartWidth}
          fontSize={fontSize}
          padX={padX}
          padY={padY}
          gap={gap}
          chart={chart}
        />
      </ChartSpaceProvider>,
    );

    const root = document.querySelector(".milestone-date-chip");
    expect(root).not.toBeNull();
    expect(root).toHaveStyle({
      left: `${overlayLayout.left}px`,
      top: `${overlayLayout.top}px`,
      width: `${overlayLayout.width}px`,
      height: `${overlayLayout.height}px`,
      zIndex: String(CHART_LAYER_Z_INDEX_BAND_HOVER),
    });
    expect(overlayLayout.left).toBe(84);
    expect(overlayLayout.top).toBe(31);
    expect(overlayLayout.width).toBe(32);
    expect(overlayLayout.height).toBe(15);
    expect(screen.getByText("4/1")).toBeTruthy();
  });

  // feature: VIEW-04, EDIT-07
  it("allows header overflow so a first-lane chip top may be less than headerHeight", () => {
    const space = createChartSpace({
      origin,
      pxPerDay: 40,
      scrollX: 0,
      uiScale: 1,
      milestoneBandHeight: 52,
    });

    const chip = {
      text: "4/1",
      anchorX: 100,
      anchorY: bandStageY(2),
    };
    const fontSize = 11;
    const padX = 4;
    const padY = 2;
    const gap = 4;
    const chartWidth = 400;
    const size = milestoneDateChipSize(chip.text, fontSize, padX, padY);
    const overlayLayout = layoutChartDomOverlay({
      space,
      coordSpace: "viewport",
      stage: "band",
      anchor: { x: chip.anchorX, y: chip.anchorY },
      placement: "above-center",
      allowHeaderOverflow: true,
      gap,
      size,
      chartWidth,
      layer: CHART_LAYER_BAND_HOVER,
    });

    render(
      <ChartSpaceProvider value={space}>
        <MilestoneDateChipOverlay
          chip={chip}
          chartWidth={chartWidth}
          fontSize={fontSize}
          padX={padX}
          padY={padY}
          gap={gap}
          chart={chart}
        />
      </ChartSpaceProvider>,
    );

    expect(space.headerHeight).toBe(40);
    expect(overlayLayout.top).toBe(23);
    expect(overlayLayout.top).toBeLessThan(space.headerHeight);
    const root = document.querySelector(".milestone-date-chip");
    expect(root).toHaveStyle({ top: "23px" });
  });

  // feature: VIEW-04, EDIT-07
  it("clamps chip left to the chart left edge", () => {
    const space = createChartSpace({
      origin,
      pxPerDay: 40,
      scrollX: 0,
      uiScale: 1,
      milestoneBandHeight: 52,
    });

    const chip = {
      text: "4/1",
      anchorX: 5,
      anchorY: bandStageY(10),
    };
    const fontSize = 11;
    const padX = 4;
    const padY = 2;
    const gap = 0;
    const chartWidth = 200;
    const size = milestoneDateChipSize(chip.text, fontSize, padX, padY);
    const overlayLayout = layoutChartDomOverlay({
      space,
      coordSpace: "viewport",
      stage: "band",
      anchor: { x: chip.anchorX, y: chip.anchorY },
      placement: "above-center",
      allowHeaderOverflow: true,
      gap,
      size,
      chartWidth,
      layer: CHART_LAYER_BAND_HOVER,
    });

    render(
      <ChartSpaceProvider value={space}>
        <MilestoneDateChipOverlay
          chip={chip}
          chartWidth={chartWidth}
          fontSize={fontSize}
          padX={padX}
          padY={padY}
          gap={gap}
          chart={chart}
        />
      </ChartSpaceProvider>,
    );

    expect(overlayLayout.left).toBe(0);
    const root = document.querySelector(".milestone-date-chip");
    expect(root).toHaveStyle({ left: "0px" });
  });

  // feature: VIEW-04, EDIT-07
  it("clamps chip left to the chart right edge", () => {
    const space = createChartSpace({
      origin,
      pxPerDay: 40,
      scrollX: 0,
      uiScale: 1,
      milestoneBandHeight: 52,
    });

    const chip = {
      text: "4/1",
      anchorX: 195,
      anchorY: bandStageY(10),
    };
    const fontSize = 11;
    const padX = 4;
    const padY = 2;
    const gap = 0;
    const chartWidth = 200;
    const size = milestoneDateChipSize(chip.text, fontSize, padX, padY);
    const overlayLayout = layoutChartDomOverlay({
      space,
      coordSpace: "viewport",
      stage: "band",
      anchor: { x: chip.anchorX, y: chip.anchorY },
      placement: "above-center",
      allowHeaderOverflow: true,
      gap,
      size,
      chartWidth,
      layer: CHART_LAYER_BAND_HOVER,
    });

    render(
      <ChartSpaceProvider value={space}>
        <MilestoneDateChipOverlay
          chip={chip}
          chartWidth={chartWidth}
          fontSize={fontSize}
          padX={padX}
          padY={padY}
          gap={gap}
          chart={chart}
        />
      </ChartSpaceProvider>,
    );

    expect(overlayLayout.left).toBe(168);
    const root = document.querySelector(".milestone-date-chip");
    expect(root).toHaveStyle({ left: "168px" });
  });

  // feature: EDIT-07
  it("does not double chip size at uiScale 2 when typography is already scaled", () => {
    const space = createChartSpace({
      origin,
      pxPerDay: 40,
      scrollX: 0,
      uiScale: 2,
      milestoneBandHeight: 52,
    });
    const { dateFontSize, datePadX, datePadY, dateGap } =
      timelineDragDateChipMetrics(space.headerHeight);
    const chip = {
      text: "12/31",
      anchorX: 120,
      anchorY: bandStageY(10),
    };
    const chartWidth = 800;
    const size = milestoneDateChipSize(
      chip.text,
      dateFontSize,
      datePadX,
      datePadY,
    );

    render(
      <ChartSpaceProvider value={space}>
        <MilestoneDateChipOverlay
          chip={chip}
          chartWidth={chartWidth}
          fontSize={dateFontSize}
          padX={datePadX}
          padY={datePadY}
          gap={dateGap}
          chart={chart}
        />
      </ChartSpaceProvider>,
    );

    const root = document.querySelector(".milestone-date-chip");
    expect(root).toHaveStyle({
      width: `${size.width}px`,
      height: `${size.height}px`,
    });
    expect(root).not.toHaveStyle({
      width: `${size.width * 2}px`,
      height: `${size.height * 2}px`,
    });
    expect(dateFontSize).toBe(22);
    expect(size.width).toBe(90);
    expect(size.height).toBe(30);
  });

  // feature: VIEW-04
  it("does not set z-index on the milestone date chip css rule", () => {
    const appCss = readFileSync("src/features/milestone/milestone-3.css", "utf8");
    const block = cssRuleBlock(appCss, ".milestone-date-chip");
    expect(block).not.toMatch(/\bz-index\s*:/);
  });

  // feature: VIEW-04, EDIT-07
  it("renders nothing when chip is null", () => {
    const space = createChartSpace({
      origin,
      pxPerDay: 40,
      scrollX: 0,
      uiScale: 1,
      milestoneBandHeight: 52,
    });

    const chip = {
      text: "4/1",
      anchorX: 100,
      anchorY: bandStageY(10),
    };
    const commonProps = {
      chartWidth: 400,
      fontSize: 11,
      padX: 4,
      padY: 2,
      gap: 4,
      chart,
    };

    const { rerender } = render(
      <ChartSpaceProvider value={space}>
        <MilestoneDateChipOverlay chip={chip} {...commonProps} />
      </ChartSpaceProvider>,
    );

    expect(document.querySelector(".milestone-date-chip")).not.toBeNull();

    rerender(
      <ChartSpaceProvider value={space}>
        <MilestoneDateChipOverlay chip={null} {...commonProps} />
      </ChartSpaceProvider>,
    );

    expect(document.querySelector(".milestone-date-chip")).toBeNull();
  });
});
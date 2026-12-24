import { describe, expect, it } from "vitest";
import { parseDate } from "../../../model/dates";
import { createChartSpace } from "./chartDateScale";
import {
  CHART_LAYER_BAND_HOVER,
  CHART_LAYER_CHART_BUBBLES,
  CHART_LAYER_EXPLAIN_BALLOONS,
  CHART_LAYER_Z_INDEX_BAND_HOVER,
  CHART_LAYER_Z_INDEX_CHART_BUBBLES,
} from "./chartLayers";
import { layoutChartDomOverlay } from "./chartOverlayLayout";

const origin = parseDate("2026-01-01");
const pxPerDay = 40;

function spaceAtUiScale1(scrollX = 0, scrollY = 0, milestoneBandHeight = 52) {
  return createChartSpace({
    origin,
    pxPerDay,
    scrollX,
    scrollY,
    uiScale: 1,
    milestoneBandHeight,
  });
}

describe("chartOverlayLayout", () => {
  it("places an above-center overlay from viewport band coordinates", () => {
    const space = spaceAtUiScale1();
    const layout = layoutChartDomOverlay({
      space,
      coordSpace: "viewport",
      stage: "band",
      anchor: { x: 100, y: 10 },
      placement: "above-center",
      allowHeaderOverflow: true,
      size: { width: 40, height: 20 },
      chartWidth: 400,
      layer: CHART_LAYER_CHART_BUBBLES,
      gap: 0,
    });

    expect(layout.left).toBe(80);
    expect(layout.top).toBe(30);
  });

  it("subtracts scrollX once when coordSpace is content", () => {
    const space = spaceAtUiScale1(80);
    const layout = layoutChartDomOverlay({
      space,
      coordSpace: "content",
      stage: "band",
      anchor: { x: 200, y: 10 },
      placement: "above-center",
      allowHeaderOverflow: true,
      size: { width: 40, height: 20 },
      chartWidth: 400,
      layer: CHART_LAYER_CHART_BUBBLES,
    });

    expect(layout.left).toBe(100);
    expect(layout.left).not.toBe(20);
    expect(space.contentYToViewportY(100)).toBe(100);
    const spaceScrollY = createChartSpace({
      origin,
      pxPerDay,
      scrollX: 0,
      scrollY: 32,
      uiScale: 1,
    });
    expect(spaceScrollY.contentYToViewportY(100)).toBe(68);
  });

  it("does not subtract scrollX when coordSpace is viewport", () => {
    const space = spaceAtUiScale1(80);
    const layout = layoutChartDomOverlay({
      space,
      coordSpace: "viewport",
      stage: "band",
      anchor: { x: 120, y: 10 },
      placement: "above-center",
      allowHeaderOverflow: true,
      size: { width: 40, height: 20 },
      chartWidth: 400,
      layer: CHART_LAYER_CHART_BUBBLES,
    });

    expect(layout.left).toBe(100);
  });

  it("clamps overlay left to the chart edges", () => {
    const space = spaceAtUiScale1();
    const leftEdge = layoutChartDomOverlay({
      space,
      coordSpace: "viewport",
      stage: "band",
      anchor: { x: 5, y: 10 },
      placement: "above-center",
      allowHeaderOverflow: true,
      size: { width: 40, height: 20 },
      chartWidth: 200,
      layer: CHART_LAYER_CHART_BUBBLES,
    });
    const rightEdge = layoutChartDomOverlay({
      space,
      coordSpace: "viewport",
      stage: "band",
      anchor: { x: 195, y: 10 },
      placement: "above-center",
      allowHeaderOverflow: true,
      size: { width: 40, height: 20 },
      chartWidth: 200,
      layer: CHART_LAYER_CHART_BUBBLES,
    });

    expect(leftEdge.left).toBe(0);
    expect(rightEdge.left).toBe(160);
  });

  it("keeps overlay below the header when overflow is not allowed", () => {
    const space = spaceAtUiScale1();
    const layout = layoutChartDomOverlay({
      space,
      coordSpace: "viewport",
      stage: "header",
      anchor: { x: 100, y: 20 },
      placement: "center",
      size: { width: 40, height: 20 },
      chartWidth: 400,
      layer: CHART_LAYER_CHART_BUBBLES,
    });

    expect(layout.top).toBe(40);
  });

  it("allows overlay into the header when overflow is allowed", () => {
    const space = spaceAtUiScale1();
    const layout = layoutChartDomOverlay({
      space,
      coordSpace: "viewport",
      stage: "header",
      anchor: { x: 100, y: 20 },
      placement: "center",
      allowHeaderOverflow: true,
      size: { width: 40, height: 20 },
      chartWidth: 400,
      layer: CHART_LAYER_CHART_BUBBLES,
    });

    expect(layout.top).toBe(10);
  });

  it("uses 80px header at uiScale 2 when clamping", () => {
    const space = createChartSpace({
      origin,
      pxPerDay,
      scrollX: 0,
      uiScale: 2,
      milestoneBandHeight: 52,
    });
    const layout = layoutChartDomOverlay({
      space,
      coordSpace: "viewport",
      stage: "band",
      anchor: { x: 100, y: 10 },
      placement: "above-center",
      size: { width: 40, height: 20 },
      chartWidth: 400,
      layer: CHART_LAYER_CHART_BUBBLES,
      gap: 0,
    });

    expect(layout.top).toBe(80);
    expect(layout.top).not.toBe(40);
    expect(layout.top).not.toBe(30);
  });

  it("does not treat a later group relative y as band absolute y", () => {
    const space = spaceAtUiScale1();
    const withRelativeY = layoutChartDomOverlay({
      space,
      coordSpace: "viewport",
      stage: "band",
      anchor: { x: 100, y: 13 },
      placement: "above-center",
      allowHeaderOverflow: true,
      size: { width: 40, height: 20 },
      chartWidth: 400,
      layer: CHART_LAYER_CHART_BUBBLES,
    });
    const withAbsoluteY = layoutChartDomOverlay({
      space,
      coordSpace: "viewport",
      stage: "band",
      anchor: { x: 100, y: 65 },
      placement: "above-center",
      allowHeaderOverflow: true,
      size: { width: 40, height: 20 },
      chartWidth: 400,
      layer: CHART_LAYER_CHART_BUBBLES,
    });

    expect(withAbsoluteY.top).toBe(85);
    expect(withRelativeY.top).not.toBe(85);
  });

  it("uses explain balloon z-index above chart bubbles", () => {
    const space = spaceAtUiScale1();
    const bubbles = layoutChartDomOverlay({
      space,
      coordSpace: "viewport",
      stage: "band",
      anchor: { x: 100, y: 10 },
      placement: "above-center",
      allowHeaderOverflow: true,
      size: { width: 40, height: 20 },
      chartWidth: 400,
      layer: CHART_LAYER_CHART_BUBBLES,
    });
    const explain = layoutChartDomOverlay({
      space,
      coordSpace: "viewport",
      stage: "band",
      anchor: { x: 100, y: 10 },
      placement: "above-center",
      allowHeaderOverflow: true,
      size: { width: 40, height: 20 },
      chartWidth: 400,
      layer: CHART_LAYER_EXPLAIN_BALLOONS,
    });

    expect(bubbles.zIndex).toBe(4);
    expect(explain.zIndex).toBe(6);
  });

  it("subtracts scrollY once when coordSpace is content", () => {
    const space = createChartSpace({
      origin,
      pxPerDay,
      scrollX: 0,
      scrollY: 32,
      uiScale: 1,
      milestoneBandHeight: 52,
    });
    const layout = layoutChartDomOverlay({
      space,
      coordSpace: "content",
      stage: "band",
      anchor: { x: 100, y: 100 },
      placement: "above-center",
      allowHeaderOverflow: true,
      size: { width: 40, height: 20 },
      chartWidth: 400,
      layer: CHART_LAYER_CHART_BUBBLES,
      gap: 0,
    });

    expect(layout.top).toBe(88);
    expect(layout.top).not.toBe(120);
    expect(layout.top).not.toBe(56);
  });

  it("does not subtract scrollY when coordSpace is viewport", () => {
    const space = createChartSpace({
      origin,
      pxPerDay,
      scrollX: 0,
      scrollY: 32,
      uiScale: 1,
      milestoneBandHeight: 52,
    });
    const layout = layoutChartDomOverlay({
      space,
      coordSpace: "viewport",
      stage: "band",
      anchor: { x: 100, y: 10 },
      placement: "above-center",
      allowHeaderOverflow: true,
      size: { width: 40, height: 20 },
      chartWidth: 400,
      layer: CHART_LAYER_CHART_BUBBLES,
      gap: 0,
    });

    expect(layout.left).toBe(80);
    expect(layout.top).toBe(30);
  });

  it("places an above-center overlay from viewport body coordinates", () => {
    const space = spaceAtUiScale1();
    const layout = layoutChartDomOverlay({
      space,
      coordSpace: "viewport",
      stage: "body",
      anchor: { x: 100, y: 8 },
      placement: "above-center",
      allowHeaderOverflow: true,
      size: { width: 40, height: 20 },
      chartWidth: 400,
      layer: CHART_LAYER_CHART_BUBBLES,
      gap: 0,
    });

    expect(layout.top).toBe(80);
    expect(layout.top).not.toBe(28);
  });

  it("places a below-center overlay with concrete left and top", () => {
    const space = spaceAtUiScale1();
    const layout = layoutChartDomOverlay({
      space,
      coordSpace: "viewport",
      stage: "band",
      anchor: { x: 100, y: 10 },
      placement: "below-center",
      allowHeaderOverflow: true,
      size: { width: 40, height: 20 },
      chartWidth: 400,
      layer: CHART_LAYER_CHART_BUBBLES,
      gap: 0,
    });

    expect(layout.left).toBe(80);
    expect(layout.top).toBe(50);
  });

  it("shifts above-center and below-center top by gap in opposite directions", () => {
    const space = spaceAtUiScale1();
    const gap = 8;
    const shared = {
      space,
      coordSpace: "viewport" as const,
      stage: "band" as const,
      anchor: { x: 100, y: 10 },
      allowHeaderOverflow: true,
      size: { width: 40, height: 20 },
      chartWidth: 400,
      layer: CHART_LAYER_CHART_BUBBLES as typeof CHART_LAYER_CHART_BUBBLES,
      gap,
    };
    const above = layoutChartDomOverlay({
      ...shared,
      placement: "above-center",
    });
    const below = layoutChartDomOverlay({
      ...shared,
      placement: "below-center",
    });

    expect(above.top).toBe(22);
    expect(below.top).toBe(58);
  });

  it("places a top-left overlay without horizontal centering or gap offset", () => {
    const space = spaceAtUiScale1();
    const layout = layoutChartDomOverlay({
      space,
      coordSpace: "viewport",
      stage: "band",
      anchor: { x: 100, y: 10 },
      placement: "top-left",
      allowHeaderOverflow: true,
      size: { width: 40, height: 20 },
      chartWidth: 400,
      layer: CHART_LAYER_CHART_BUBBLES,
      gap: 8,
    });

    expect(layout.left).toBe(100);
    expect(layout.top).toBe(50);
    expect(layout.left).not.toBe(80);
    expect(layout.top).not.toBe(22);
  });

  it("subtracts scrollX once for top-left when coordSpace is content", () => {
    const space = spaceAtUiScale1(80);
    const layout = layoutChartDomOverlay({
      space,
      coordSpace: "content",
      stage: "band",
      anchor: { x: 200, y: 10 },
      placement: "top-left",
      allowHeaderOverflow: true,
      size: { width: 40, height: 20 },
      chartWidth: 400,
      layer: CHART_LAYER_CHART_BUBBLES,
      gap: 8,
    });

    expect(layout.left).toBe(120);
    expect(layout.left).not.toBe(40);
  });

  it("places a center overlay from viewport band coordinates", () => {
    const space = spaceAtUiScale1();
    const layout = layoutChartDomOverlay({
      space,
      coordSpace: "viewport",
      stage: "band",
      anchor: { x: 100, y: 10 },
      placement: "center",
      allowHeaderOverflow: true,
      size: { width: 40, height: 20 },
      chartWidth: 400,
      layer: CHART_LAYER_CHART_BUBBLES,
      gap: 0,
    });

    expect(layout.left).toBe(80);
    expect(layout.top).toBe(40);
  });

  it("keeps content left independent of scrollY when scrollX is applied", () => {
    const space = createChartSpace({
      origin,
      pxPerDay,
      scrollX: 80,
      scrollY: 32,
      uiScale: 1,
      milestoneBandHeight: 52,
    });
    const layout = layoutChartDomOverlay({
      space,
      coordSpace: "content",
      stage: "band",
      anchor: { x: 200, y: 100 },
      placement: "above-center",
      allowHeaderOverflow: true,
      size: { width: 40, height: 20 },
      chartWidth: 400,
      layer: CHART_LAYER_CHART_BUBBLES,
      gap: 0,
    });

    expect(layout.left).toBe(100);
    expect(layout.top).toBe(88);
  });

  it("uses chart bubble z-index on the chart bubble layer", () => {
    const space = spaceAtUiScale1();
    const layout = layoutChartDomOverlay({
      space,
      coordSpace: "viewport",
      stage: "band",
      anchor: { x: 100, y: 10 },
      placement: "above-center",
      allowHeaderOverflow: true,
      size: { width: 40, height: 20 },
      chartWidth: 400,
      layer: CHART_LAYER_CHART_BUBBLES,
    });

    expect(layout.zIndex).toBe(CHART_LAYER_Z_INDEX_CHART_BUBBLES);
  });

  it("leaves horizontal clamp off when anchor sits inside chart width", () => {
    const space = spaceAtUiScale1();
    const layout = layoutChartDomOverlay({
      space,
      coordSpace: "viewport",
      stage: "band",
      anchor: { x: 100, y: 10 },
      placement: "above-center",
      allowHeaderOverflow: true,
      size: { width: 40, height: 20 },
      chartWidth: 400,
      layer: CHART_LAYER_CHART_BUBBLES,
    });

    expect(layout.left).toBe(80);
  });

  it("uses band hover z-index on the band hover layer", () => {
    const space = spaceAtUiScale1();
    const layout = layoutChartDomOverlay({
      space,
      coordSpace: "viewport",
      stage: "band",
      anchor: { x: 100, y: 10 },
      placement: "above-center",
      allowHeaderOverflow: true,
      size: { width: 40, height: 20 },
      chartWidth: 400,
      layer: CHART_LAYER_BAND_HOVER,
    });

    expect(layout.zIndex).toBe(CHART_LAYER_Z_INDEX_BAND_HOVER);
  });

  it("does not clamp band overlay below the header when overflow is allowed", () => {
    const space = spaceAtUiScale1();
    const layout = layoutChartDomOverlay({
      space,
      coordSpace: "viewport",
      stage: "band",
      anchor: { x: 100, y: 50 },
      placement: "above-center",
      allowHeaderOverflow: true,
      size: { width: 40, height: 20 },
      chartWidth: 400,
      layer: CHART_LAYER_CHART_BUBBLES,
      gap: 0,
    });

    expect(layout.top).toBe(70);
    expect(layout.top).not.toBe(40);
  });

  it("keeps clamped left at maxLeft when anchor lands exactly on the right edge", () => {
    const space = spaceAtUiScale1();
    const layout = layoutChartDomOverlay({
      space,
      coordSpace: "viewport",
      stage: "band",
      anchor: { x: 180, y: 10 },
      placement: "above-center",
      allowHeaderOverflow: true,
      size: { width: 40, height: 20 },
      chartWidth: 200,
      layer: CHART_LAYER_CHART_BUBBLES,
    });

    expect(layout.left).toBe(160);
  });

  it("does not multiply overlay size by uiScale", () => {
    const space = createChartSpace({
      origin,
      pxPerDay,
      scrollX: 0,
      uiScale: 2,
    });
    const layout = layoutChartDomOverlay({
      space,
      coordSpace: "viewport",
      stage: "band",
      anchor: { x: 100, y: 10 },
      placement: "above-center",
      allowHeaderOverflow: true,
      size: { width: 40, height: 20 },
      chartWidth: 400,
      layer: CHART_LAYER_CHART_BUBBLES,
    });

    expect(layout.width).toBe(40);
    expect(layout.height).toBe(20);
    expect(layout.width).not.toBe(80);
  });
});
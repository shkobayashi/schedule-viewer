import { render, renderHook, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import * as fixture from "../chartSpaceFixture";
import { createChartSpace } from "../model/chartDateScale";
import { CHART_LAYER_CHART_BUBBLES, CHART_LAYER_EXPLAIN_BALLOONS } from "../model/chartLayers";
import { ChartDomOverlay } from "./ChartDomOverlay";
import { ChartSpaceProvider } from "./ChartSpaceProvider";
import { useChartSpace } from "./useChartSpace";

const origin = new Date(Date.UTC(2026, 0, 1));
const pxPerDay = 40;

function renderOverlay(
  space: ReturnType<typeof createChartSpace>,
  layer: typeof CHART_LAYER_CHART_BUBBLES | typeof CHART_LAYER_EXPLAIN_BALLOONS,
) {
  return render(
    <ChartSpaceProvider value={space}>
      <ChartDomOverlay
        coordSpace="viewport"
        stage="band"
        anchor={{ x: 100, y: 10 }}
        placement="above-center"
        allowHeaderOverflow
        size={{ width: 40, height: 20 }}
        chartWidth={400}
        layer={layer}
      >
        overlay
      </ChartDomOverlay>
    </ChartSpaceProvider>,
  );
}

describe("ChartDomOverlay", () => {
  it("renders overlay at the layout left and top", () => {
    const space = createChartSpace({
      origin,
      pxPerDay,
      scrollX: 0,
      uiScale: 1,
      milestoneBandHeight: 52,
    });
    renderOverlay(space, CHART_LAYER_CHART_BUBBLES);

    const overlay = screen.getByText("overlay");
    expect(overlay.style.left).toBe("80px");
    expect(overlay.style.top).toBe("30px");
  });

  it("sets explain balloon z-index on the overlay root", () => {
    const space = createChartSpace({
      origin,
      pxPerDay,
      scrollX: 0,
      uiScale: 1,
      milestoneBandHeight: 52,
    });
    renderOverlay(space, CHART_LAYER_EXPLAIN_BALLOONS);

    const overlay = screen.getByText("overlay");
    expect(overlay.style.zIndex).toBe("6");
  });

  it("does not mount overlay styles with uiScale multiplied size", () => {
    const space = createChartSpace({
      origin,
      pxPerDay,
      scrollX: 0,
      uiScale: 2,
      milestoneBandHeight: 52,
    });
    renderOverlay(space, CHART_LAYER_CHART_BUBBLES);

    const overlay = screen.getByText("overlay");
    expect(overlay.style.width).toBe("40px");
    expect(overlay.style.height).toBe("20px");
  });

  it("throws when useChartSpace is used outside the provider", () => {
    expect(() => {
      renderHook(() => useChartSpace());
    }).toThrow("useChartSpace must be used within ChartSpaceProvider");
  });

  it("renders overlay styles from the shared fixture as concrete values for viewport and content", () => {
    const {
      origin,
      pxPerDay,
      scrollX,
      scrollY,
      uiScale,
      milestoneBandHeight,
      gap,
      overlayWidth,
      overlayHeight,
      chartWidth,
      viewportAnchorX,
      viewportAnchorY,
      contentAnchorX,
      contentAnchorY,
    } = fixture;

    const space = createChartSpace({
      origin,
      pxPerDay,
      scrollX,
      scrollY,
      uiScale,
      milestoneBandHeight,
    });

    const cases = [
      {
        coordSpace: "viewport" as const,
        anchor: { x: viewportAnchorX, y: viewportAnchorY },
        label: "viewport-overlay",
      },
      {
        coordSpace: "content" as const,
        anchor: { x: contentAnchorX, y: contentAnchorY },
        label: "content-overlay",
      },
    ];

    for (const { coordSpace, anchor, label } of cases) {
      const { unmount } = render(
        <ChartSpaceProvider value={space}>
          <ChartDomOverlay
            coordSpace={coordSpace}
            stage="band"
            anchor={anchor}
            placement="above-center"
            allowHeaderOverflow
            gap={gap}
            size={{ width: overlayWidth, height: overlayHeight }}
            chartWidth={chartWidth}
            layer={CHART_LAYER_CHART_BUBBLES}
          >
            {label}
          </ChartDomOverlay>
        </ChartSpaceProvider>,
      );

      const overlay = screen.getByText(label);
      expect(overlay.style.left).toBe("76px");
      expect(overlay.style.top).toBe("50px");
      expect(overlay.style.width).toBe("42px");
      expect(overlay.style.height).toBe("18px");
      expect(overlay.style.zIndex).toBe("4");
      unmount();
    }
  });
});
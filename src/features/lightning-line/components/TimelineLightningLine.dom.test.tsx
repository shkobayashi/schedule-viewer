// @vitest-environment jsdom
import { render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { paletteFor } from "../../../shared/design/palette";
import { createReactKonvaDomMock } from "../../../test-support/reactKonvaDomMock";
import { TimelineLightningLine } from "./TimelineLightningLine";

vi.mock("react-konva", async () => {
  const { createReactKonvaDomMock: createMock } = await import(
    "../../../test-support/reactKonvaDomMock"
  );
  return createMock();
});

const chart = paletteFor("light").chart;
const lightningPoints = [10, 0, 0, 32, 10, 200];

function renderLightningLine(showLightningLine: boolean) {
  const { Stage, Layer } = createReactKonvaDomMock();
  return render(
    <Stage>
      <Layer>
        <TimelineLightningLine
          showLightningLine={showLightningLine}
          lightningPoints={lightningPoints}
          chart={chart}
        />
      </Layer>
    </Stage>,
  );
}

describe("TimelineLightningLine (DOM)", () => {
  // feature: VIEW-07
  // spec: VIEW-07-DRAW-LINE
  it("draws lightning line with stroke width opacity and points", () => {
    const { container } = renderLightningLine(true);

    const line = container.querySelector('[data-konva-node="Line"]');
    expect(line).not.toBeNull();
    expect(container.querySelectorAll('[data-konva-node="Line"]')).toHaveLength(
      1,
    );

    expect(line).toHaveAttribute("data-konva-stroke", "#E07B20");
    expect(line).toHaveAttribute("data-konva-stroke-width", "1.5");
    expect(line).toHaveAttribute("data-konva-opacity", "0.55");
    expect(line).toHaveAttribute(
      "data-konva-points",
      JSON.stringify([10, 0, 0, 32, 10, 200]),
    );
    expect(line).toHaveAttribute("data-konva-line-join", "round");
    expect(line).toHaveAttribute("data-konva-line-cap", "round");
  });

  // feature: VIEW-07
  // spec: VIEW-07-HIDE-LINE
  it("hides lightning line after showing it with the same points", () => {
    const { container, rerender } = renderLightningLine(true);

    expect(
      container.querySelector('[data-konva-node="Line"]'),
    ).not.toBeNull();

    const { Stage, Layer } = createReactKonvaDomMock();
    rerender(
      <Stage>
        <Layer>
          <TimelineLightningLine
            showLightningLine={false}
            lightningPoints={lightningPoints}
            chart={chart}
          />
        </Layer>
      </Stage>,
    );

    expect(container.querySelector('[data-konva-node="Line"]')).toBeNull();
  });
});

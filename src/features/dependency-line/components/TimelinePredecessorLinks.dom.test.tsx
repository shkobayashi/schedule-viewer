// @vitest-environment jsdom
import { render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { paletteFor } from "../../../shared/design/palette";
import { createReactKonvaDomMock } from "../../../test-support/reactKonvaDomMock";
import type { TimelineLinkPolyline } from "../model/timelineLinkPolylines";
import {
  TimelineLinkPreviewArrow,
  TimelinePredecessorLinks,
} from "./TimelinePredecessorLinks";

vi.mock("react-konva", async () => {
  const { createReactKonvaDomMock: createMock } = await import(
    "../../../test-support/reactKonvaDomMock"
  );
  return createMock();
});

const chart = paletteFor("light").chart;
const fromId = "00000000-0000-4000-8000-00000000000a";
const toId = "00000000-0000-4000-8000-00000000000b";
const okPoints = [22, 18, 34, 18, 34, 46, 80, 46];
const emptyHover = {
  overTask: false,
  overMilestone: false,
  link: null,
  hoverTaskId: null,
} as const;

function renderPredecessorLinks(
  linkPolylines: readonly TimelineLinkPolyline[],
  hover: typeof emptyHover | Parameters<typeof TimelinePredecessorLinks>[0]["hover"] = emptyHover,
) {
  const { Stage, Layer } = createReactKonvaDomMock();
  return render(
    <Stage>
      <Layer>
        <TimelinePredecessorLinks
          linkPolylines={linkPolylines}
          hover={hover}
          chart={chart}
        />
      </Layer>
    </Stage>,
  );
}

function predecessorPolyline(broken: boolean): TimelineLinkPolyline {
  return {
    fromId,
    toId,
    broken,
    points: okPoints,
  };
}

describe("TimelinePredecessorLinks (DOM)", () => {
  // feature: VIEW-08
  // spec: VIEW-08-DRAW-OK
  it("draws predecessor arrow with ok color width points and pointer length", () => {
    const { container } = renderPredecessorLinks([predecessorPolyline(false)]);

    const arrows = container.querySelectorAll('[data-konva-node="Arrow"]');
    expect(arrows).toHaveLength(1);
    const arrow = arrows[0]!;
    expect(arrow).toHaveAttribute("data-konva-stroke", "#8A94A6");
    expect(arrow).toHaveAttribute("data-konva-fill", "#8A94A6");
    expect(arrow).toHaveAttribute("data-konva-stroke-width", "1.25");
    expect(arrow).toHaveAttribute(
      "data-konva-points",
      JSON.stringify(okPoints),
    );
    expect(arrow).toHaveAttribute("data-konva-pointer-length", "7");
    expect(arrow).toHaveAttribute("data-konva-pointer-width", "7");
  });

  // feature: VIEW-08
  // spec: VIEW-08-DRAW-BROKEN
  it("draws broken predecessor arrow with broken color and thicker stroke", () => {
    const { container } = renderPredecessorLinks([predecessorPolyline(true)]);

    const arrow = container.querySelector('[data-konva-node="Arrow"]');
    expect(arrow).not.toBeNull();
    expect(arrow).toHaveAttribute("data-konva-stroke", "#C4351A");
    expect(arrow).toHaveAttribute("data-konva-fill", "#C4351A");
    expect(arrow).toHaveAttribute("data-konva-stroke-width", "1.75");
  });

  // feature: VIEW-08
  // spec: VIEW-08-HOVER-THICKEN
  it("thickens hovered predecessor arrow stroke by 1.5", () => {
    const { container } = renderPredecessorLinks([predecessorPolyline(false)], {
      ...emptyHover,
      link: { fromId, toId, kind: "predecessor" },
    });

    const arrow = container.querySelector('[data-konva-node="Arrow"]');
    expect(arrow).toHaveAttribute("data-konva-stroke-width", "2.75");
  });

  // feature: VIEW-08
  // spec: VIEW-08-SKIP-CONNECTION
  it("skips connection polylines after drawing a predecessor arrow", () => {
    const { container } = renderPredecessorLinks([predecessorPolyline(false)]);
    expect(container.querySelectorAll('[data-konva-node="Arrow"]')).toHaveLength(
      1,
    );

    const { container: connectionOnly } = renderPredecessorLinks([
      {
        fromId,
        toId,
        kind: "connection",
        broken: false,
        points: okPoints,
      },
    ]);
    expect(
      connectionOnly.querySelectorAll('[data-konva-node="Arrow"]'),
    ).toHaveLength(0);
  });

  // feature: EDIT-12
  // spec: EDIT-12-HIDE-PREVIEW
  it("hides preview arrow after showing it with the same points", () => {
    const previewPoints = [40, 20, 52, 20, 52, 36, 100, 36];
    const { Stage, Layer } = createReactKonvaDomMock();
    const { container, rerender } = render(
      <Stage>
        <Layer>
          <TimelineLinkPreviewArrow
            previewPoints={previewPoints}
            chart={chart}
          />
        </Layer>
      </Stage>,
    );

    const shown = container.querySelector('[data-konva-node="Arrow"]');
    expect(shown).not.toBeNull();
    expect(shown).toHaveAttribute("data-konva-stroke", "#8A94A6");
    expect(shown).toHaveAttribute("data-konva-stroke-width", "1.25");

    rerender(
      <Stage>
        <Layer>
          <TimelineLinkPreviewArrow previewPoints={null} chart={chart} />
        </Layer>
      </Stage>,
    );
    expect(container.querySelector('[data-konva-node="Arrow"]')).toBeNull();
  });
});
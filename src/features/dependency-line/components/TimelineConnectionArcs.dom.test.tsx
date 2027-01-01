// @vitest-environment jsdom
import { render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { paletteFor } from "../../../shared/design/palette";
import {
  type KonvaMockDomElement,
} from "../../../test-support/reactKonvaDomMockNodes";
import { createReactKonvaDomMock } from "../../../test-support/reactKonvaDomMock";
import type { PreparedTimelineConnectionArc } from "../model/timelinePreparedConnectionArcs";
import { TimelineConnectionArcs } from "./TimelineConnectionArcs";

vi.mock("react-konva", async () => {
  const { createReactKonvaDomMock: createMock } = await import(
    "../../../test-support/reactKonvaDomMock"
  );
  return createMock();
});

const chart = paletteFor("light").chart;
const taskA = "00000000-0000-4000-8000-0000000000c1";
const taskB = "00000000-0000-4000-8000-0000000000c2";
const arcPoints = [54, 86, 90, 70, 126, 78, 162, 102];
const labelText = "期間が重なる";
const emptyHover = {
  overTask: false,
  overMilestone: false,
  link: null,
  hoverTaskId: null,
} as const;

const timelineArcProps = {
  chart,
  visibleRows: [] as const,
  scrollY: 12,
  rowHeight: 28,
  barHeight: 20,
  bodyHeight: 240,
  dateToX: () => 48,
  pxPerDay: 14,
  tier: "day" as const,
  memberCatalog: null,
  liveAnchors: new Map(),
};

function preparedConnectionArc(): PreparedTimelineConnectionArc {
  return {
    taskA,
    taskB,
    connection: {
      taskIds: [taskA, taskB],
      label: labelText,
    },
    geom: {
      points: arcPoints,
      labelX: 108,
      labelY: 66,
    },
  };
}

function renderConnectionArcs(
  preparedConnectionArcs: readonly PreparedTimelineConnectionArc[],
  hover:
    | typeof emptyHover
    | Parameters<typeof TimelineConnectionArcs>[0]["hover"] = emptyHover,
) {
  const { Stage, Layer } = createReactKonvaDomMock();
  return render(
    <Stage>
      <Layer>
        <TimelineConnectionArcs
          preparedConnectionArcs={preparedConnectionArcs}
          hover={hover}
          {...timelineArcProps}
        />
      </Layer>
    </Stage>,
  );
}

describe("TimelineConnectionArcs (DOM)", () => {
  // feature: VIEW-15
  // spec: VIEW-15-DRAW-ARC
  it("draws connection arc halo stroke and label with connection colors and widths", () => {
    const { container } = renderConnectionArcs([preparedConnectionArc()]);

    const lines = container.querySelectorAll('[data-konva-node="Line"]');
    expect(lines).toHaveLength(2);
    const haloLine = lines[0]!;
    const strokeLine = lines[1]!;
    expect(haloLine).toHaveAttribute("data-konva-stroke", "#ffffff");
    expect(haloLine).toHaveAttribute("data-konva-stroke-width", "4.75");
    expect(haloLine).toHaveAttribute(
      "data-konva-points",
      JSON.stringify(arcPoints),
    );
    expect(strokeLine).toHaveAttribute("data-konva-stroke", "#0369A1");
    expect(strokeLine).toHaveAttribute("data-konva-stroke-width", "2.25");
    expect(strokeLine).toHaveAttribute(
      "data-konva-points",
      JSON.stringify(arcPoints),
    );

    const texts = container.querySelectorAll('[data-konva-node="Text"]');
    expect(texts).toHaveLength(1);
    const label = texts[0]!;
    expect(label).toHaveAttribute("data-konva-fill", "#075985");
    const labelNode = (label as KonvaMockDomElement).konvaMockNode;
    expect(labelNode).toBeDefined();
    expect(labelNode!.x()).toBe(108);

    expect(container.querySelectorAll('[data-konva-node="Arrow"]')).toHaveLength(
      0,
    );
  });

  // feature: VIEW-15
  // spec: VIEW-15-HOVER-THICKEN
  it("thickens hovered connection arc and halo strokes by 1.5", () => {
    const { container } = renderConnectionArcs([preparedConnectionArc()], {
      ...emptyHover,
      link: { fromId: taskA, toId: taskB, kind: "connection" },
    });

    const lines = container.querySelectorAll('[data-konva-node="Line"]');
    expect(lines).toHaveLength(2);
    expect(lines[0]).toHaveAttribute("data-konva-stroke", "#ffffff");
    expect(lines[0]).toHaveAttribute("data-konva-stroke-width", "6.25");
    expect(lines[1]).toHaveAttribute("data-konva-stroke", "#0369A1");
    expect(lines[1]).toHaveAttribute("data-konva-stroke-width", "3.75");
  });

  // feature: VIEW-15
  // spec: VIEW-15-HIDE-AFTER-SHOW
  it("hides connection arcs after showing them with the same prepared arc", () => {
    const prepared = [preparedConnectionArc()];
    const { Stage, Layer } = createReactKonvaDomMock();
    const { container, rerender } = render(
      <Stage>
        <Layer>
          <TimelineConnectionArcs
            preparedConnectionArcs={prepared}
            hover={emptyHover}
            {...timelineArcProps}
          />
        </Layer>
      </Stage>,
    );

    expect(container.querySelectorAll('[data-konva-node="Line"]')).toHaveLength(
      2,
    );
    expect(container.querySelectorAll('[data-konva-node="Text"]')).toHaveLength(
      1,
    );

    rerender(
      <Stage>
        <Layer>
          <TimelineConnectionArcs
            preparedConnectionArcs={[]}
            hover={emptyHover}
            {...timelineArcProps}
          />
        </Layer>
      </Stage>,
    );

    expect(container.querySelectorAll('[data-konva-node="Line"]')).toHaveLength(
      0,
    );
    expect(container.querySelectorAll('[data-konva-node="Text"]')).toHaveLength(
      0,
    );
    expect(
      container.querySelectorAll('[data-konva-node="Arrow"]'),
    ).toHaveLength(0);
  });
});
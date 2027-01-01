// @vitest-environment jsdom
import { render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { paletteFor } from "../../../shared/design/palette";
import type { ScheduleId } from "../../../core/schedule/types";
import { createReactKonvaDomMock } from "../../../test-support/reactKonvaDomMock";
import type { KonvaMockDomElement } from "../../../test-support/reactKonvaDomMockNodes";
import type { DragDatePreview } from "../model/dragDates";
import { TimelineDragDateLabels } from "./TimelineDragDateLabels";

vi.mock("react-konva", async () => {
  const { createReactKonvaDomMock: createMock } = await import(
    "../../../test-support/reactKonvaDomMock"
  );
  return createMock();
});

const TASK_ID = "00000000-0000-4000-8000-000000000001" as ScheduleId;

const preview: DragDatePreview = {
  taskId: TASK_ID,
  kind: "move",
  start: "2026-04-01",
  end: "2026-04-03",
  barLeft: 80,
  barWidth: 160,
  barTop: 90,
};

const chart = paletteFor("light").chart;

function renderDragDateLabels() {
  const { Stage, Layer } = createReactKonvaDomMock();
  return render(
    <Stage>
      <Layer>
        <TimelineDragDateLabels
          preview={preview}
          fontSize={11}
          padX={4}
          padY={2}
          gap={4}
          viewportWidth={400}
          viewportHeight={300}
          barHeight={16}
          obstacles={[]}
          chart={chart}
        />
      </Layer>
    </Stage>,
  );
}

function chipGroups(container: HTMLElement): HTMLElement[] {
  const layer = container.querySelector('[data-konva-node="Layer"]');
  expect(layer).not.toBeNull();
  return [
    ...layer!.querySelectorAll<HTMLElement>(
      ':scope > [data-konva-node="Group"]',
    ),
  ];
}

function chipRect(group: HTMLElement): KonvaMockDomElement {
  const rect = group.querySelector('[data-konva-node="Rect"]');
  expect(rect).not.toBeNull();
  return rect as KonvaMockDomElement;
}

describe("TimelineDragDateLabels (DOM)", () => {
  // feature: EDIT-02
  // spec: EDIT-02-CHIP-DRAW
  it("draws two date chips for a move preview", () => {
    const { container } = renderDragDateLabels();

    const texts = container.querySelectorAll('[data-konva-node="Text"]');
    expect(texts).toHaveLength(2);

    const rects = container.querySelectorAll('[data-konva-node="Rect"]');
    expect(rects.length).toBeGreaterThanOrEqual(2);
  });

  // feature: EDIT-02
  // spec: EDIT-02-CHIP-DRAW
  it("sizes the start chip to width 32 for the short date 4/1", () => {
    const { container } = renderDragDateLabels();

    const texts = container.querySelectorAll('[data-konva-node="Text"]');
    expect(texts).toHaveLength(2);

    const groups = chipGroups(container);
    expect(groups.length).toBeGreaterThanOrEqual(2);
    const startRect = chipRect(groups[0]!);
    expect(startRect).toHaveAttribute("data-konva-width", "32");
  });

  // feature: EDIT-02
  // spec: EDIT-02-CHIP-DRAW
  it("places the start chip at x 64 and the end chip at x 224", () => {
    const { container } = renderDragDateLabels();

    const texts = container.querySelectorAll('[data-konva-node="Text"]');
    expect(texts).toHaveLength(2);

    const groups = chipGroups(container);
    expect(groups).toHaveLength(2);

    const startNode = chipRect(groups[0]!).konvaMockNode;
    const endNode = chipRect(groups[1]!).konvaMockNode;
    expect(startNode).toBeDefined();
    expect(endNode).toBeDefined();

    expect(startNode!.x()).toBe(64);
    expect(endNode!.x()).toBe(224);
  });
});

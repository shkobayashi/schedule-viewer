// @vitest-environment jsdom
import { render } from "@testing-library/react";
import { createRef } from "react";
import { describe, expect, it, vi } from "vitest";
import type Konva from "konva";
import { createReactKonvaDomMock } from "../../../test-support/reactKonvaDomMock";
import { TimelineBarResizeHandlePair } from "./TimelineBarResizeHandlePair";

vi.mock("react-konva", async () => {
  const { createReactKonvaDomMock: createMock } = await import(
    "../../../test-support/reactKonvaDomMock"
  );
  return createMock();
});

describe("TimelineBarResizeHandlePair (DOM)", () => {
  // feature: EDIT-03
  // spec: EDIT-03-HANDLES
  it("draws two draggable resize handles", () => {
    const { Stage, Layer, Group } = createReactKonvaDomMock();
    const leftHandleRef = createRef<Konva.Rect | null>();
    const rightHandleRef = createRef<Konva.Rect | null>();
    const onDragStart = vi.fn(function (this: Konva.Node) {});
    const dragBoundFunc = vi.fn(function (this: Konva.Node, pos: Konva.Vector2d) {
      return pos;
    });
    const onDragMove = vi.fn();
    const onDragEnd = vi.fn();

    const { container } = render(
      <Stage>
        <Layer>
          <Group>
            <TimelineBarResizeHandlePair
              handleY={2.5}
              handleHeight={11}
              barHeight={16}
              barWidth={30}
              fill="rgba(0,0,0,0.001)"
              leftHandleRef={leftHandleRef}
              rightHandleRef={rightHandleRef}
              onLeftDragStart={onDragStart}
              leftDragBoundFunc={dragBoundFunc}
              onLeftDragMove={onDragMove}
              onLeftDragEnd={onDragEnd}
              onRightDragStart={onDragStart}
              rightDragBoundFunc={dragBoundFunc}
              onRightDragMove={onDragMove}
              onRightDragEnd={onDragEnd}
            />
          </Group>
        </Layer>
      </Stage>,
    );

    const layer = container.querySelector('[data-konva-node="Layer"]');
    expect(layer).not.toBeNull();
    const group = layer!.querySelector(':scope > [data-konva-node="Group"]');
    expect(group).not.toBeNull();
    expect(group!.querySelectorAll('[data-konva-draggable="true"]')).toHaveLength(2);
  });
});
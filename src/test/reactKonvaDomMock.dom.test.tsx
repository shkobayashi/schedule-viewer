// @vitest-environment jsdom
import { fireEvent, render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { createReactKonvaDomMock } from "./reactKonvaDomMock";
import type { KonvaMockNode } from "./reactKonvaDomMockNodes";

const { Stage, Layer, Group, Rect } = createReactKonvaDomMock();

describe("createReactKonvaDomMock", () => {
  it("forwards mouse enter click and double click handlers to the DOM", () => {
    const onMouseEnter = vi.fn();
    const onClick = vi.fn();
    const onDblClick = vi.fn();

    const { container } = render(
      <Stage>
        <Group x={42} onMouseEnter={onMouseEnter} onClick={onClick} onDblClick={onDblClick} />
      </Stage>,
    );

    const hit = container.querySelector('[data-konva-node="Group"]');
    expect(hit).not.toBeNull();
    expect(hit).toHaveAttribute("data-konva-node", "Group");

    fireEvent.mouseEnter(hit!);
    expect(onMouseEnter).toHaveBeenCalledTimes(1);
    expect(onMouseEnter.mock.calls[0]![0]).toMatchObject({
      cancelBubble: false,
      evt: expect.any(MouseEvent),
    });
    expect(onMouseEnter.mock.calls[0]![0].target.x()).toBe(42);

    fireEvent.click(hit!);
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(onClick.mock.calls[0]![0].evt).toBeInstanceOf(MouseEvent);

    fireEvent.doubleClick(hit!);
    expect(onDblClick).toHaveBeenCalledTimes(1);
    expect(onDblClick.mock.calls[0]![0].target.x()).toBe(42);
  });

  it("does not forward pointer handlers when listening is false", () => {
    const onClick = vi.fn();
    const onMouseEnter = vi.fn();

    const { container } = render(
      <Stage>
        <Layer>
          <Rect listening={false} onClick={onClick} onMouseEnter={onMouseEnter} />
        </Layer>
      </Stage>,
    );

    const rect = container.querySelector('[data-konva-node="Rect"]');
    expect(rect).not.toBeNull();

    fireEvent.mouseEnter(rect!);
    fireEvent.click(rect!);

    expect(onMouseEnter).not.toHaveBeenCalled();
    expect(onClick).not.toHaveBeenCalled();
  });

  it("does not forward pointer handlers when an ancestor layer is not listening", () => {
    const onClick = vi.fn();

    const { container } = render(
      <Stage>
        <Layer listening={false}>
          <Rect onClick={onClick} />
        </Layer>
      </Stage>,
    );

    const rect = container.querySelector('[data-konva-node="Rect"]');
    expect(rect).not.toBeNull();

    fireEvent.click(rect!);
    expect(onClick).not.toHaveBeenCalled();
  });

  it("forwards drag start move and end from pointer events on a draggable node", () => {
    const onDragStart = vi.fn();
    const onDragMove = vi.fn();
    const onDragEnd = vi.fn();

    const { container } = render(
      <Stage>
        <Group
          draggable
          x={100}
          onDragStart={onDragStart}
          onDragMove={onDragMove}
          onDragEnd={onDragEnd}
        />
      </Stage>,
    );

    const drag = container.querySelector('[data-konva-node="Group"]');
    expect(drag).not.toBeNull();
    expect(drag).toHaveAttribute("data-konva-draggable", "true");

    fireEvent.mouseDown(drag!, { clientX: 200 });
    expect(onDragStart).toHaveBeenCalledTimes(1);
    expect(onDragStart.mock.calls[0]![0].target.x()).toBe(100);

    fireEvent.mouseMove(drag!, { clientX: 260 });
    expect(onDragMove).toHaveBeenCalledTimes(1);
    expect(onDragMove.mock.calls[0]![0].target.x()).toBe(160);

    fireEvent.mouseUp(drag!);
    expect(onDragEnd).toHaveBeenCalledTimes(1);
    expect(onDragMove).toHaveBeenCalledTimes(1);
  });

  // feature: EDIT-03
  it("assigns a Konva-like node with getRelativePointerPosition to a Group ref", () => {
    const groupRef = { current: null as KonvaMockNode | null };

    render(
      <Stage>
        <Layer>
          <Group ref={groupRef} />
        </Layer>
      </Stage>,
    );

    expect(groupRef.current).not.toBeNull();
    expect(groupRef.current!.getRelativePointerPosition!()).toEqual({ x: 0, y: 0 });
  });
});

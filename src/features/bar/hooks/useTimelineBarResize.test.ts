/** @vitest-environment jsdom */
import { act, renderHook } from "@testing-library/react";
import type { MutableRefObject } from "react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import type Konva from "konva";
import { setMcpInProgressGeneration } from "../../mcp/model/mcpInProgressInvalidation";
import type { DragBarGeometry } from "../model/dragDates";
import { useTimelineBarResize } from "./useTimelineBarResize";

const TASK_ID = "00000000-0000-4000-8000-000000000001";
const PX_PER_DAY = 10;
const BAR_Y = 14;
const HANDLE_Y = 2.5;
const HANDLE_WIDTH = 8;

function createKonvaParent() {
  return {
    getAbsolutePosition: () => ({ x: 100, y: 50 }),
  };
}

function createHandle(initialX: number, parent = createKonvaParent()) {
  let xVal = initialX;
  return {
    x(v?: number) {
      if (v !== undefined) {
        xVal = v;
        return this;
      }
      return xVal;
    },
    getParent: () => parent,
    getLayer: () => ({ batchDraw: vi.fn() }),
    stopDrag: vi.fn(),
  };
}

function createGroup(initialX: number) {
  let xVal = initialX;
  return {
    x(v?: number) {
      if (v !== undefined) {
        xVal = v;
        return this;
      }
      return xVal;
    },
  };
}

function renderResizeHook(applyMcpCommitGuard: boolean, initialWidth = 30, groupX = 0) {
  let barWidth = initialWidth;
  const group = createGroup(groupX);
  const groupRef = { current: group as unknown as Konva.Group };
  const onResizeStart = vi.fn();
  const onResizeEnd = vi.fn();
  const onDragGeometry = vi.fn();
  const registerDragCancel = vi.fn();

  const { result, rerender } = renderHook(() =>
    useTimelineBarResize({
      taskId: TASK_ID,
      barY: BAR_Y,
      barX: groupX,
      pxPerDay: PX_PER_DAY,
      handleY: HANDLE_Y,
      groupRef,
      getBarWidth: () => barWidth,
      setBarWidth: (w: number) => {
        barWidth = w;
      },
      applyMcpCommitGuard,
      onResizeStart,
      onResizeEnd,
      onDragGeometry,
      registerDragCancel,
    }),
  );

  const assignHandles = (leftX: number, rightX: number) => {
    const left = createHandle(leftX);
    const right = createHandle(rightX);
    act(() => {
      (
        result.current.leftHandleRef as unknown as MutableRefObject<Konva.Rect | null>
      ).current = left as unknown as Konva.Rect;
      (
        result.current.rightHandleRef as unknown as MutableRefObject<Konva.Rect | null>
      ).current = right as unknown as Konva.Rect;
    });
    return { left, right };
  };

  return {
    result,
    rerender,
    group,
    getBarWidth: () => barWidth,
    onResizeStart,
    onResizeEnd,
    onDragGeometry,
    registerDragCancel,
    assignHandles,
  };
}

function dragMoveEvent(
  target: ReturnType<typeof createHandle>,
): Konva.KonvaEventObject<DragEvent> {
  return { target: target as unknown as Konva.Node } as Konva.KonvaEventObject<DragEvent>;
}

function lastGeometry(
  onDragGeometry: ReturnType<typeof vi.fn>,
): DragBarGeometry | null {
  const calls = onDragGeometry.mock.calls;
  if (calls.length === 0) return null;
  return calls[calls.length - 1]![0] as DragBarGeometry | null;
}

describe("useTimelineBarResize", () => {
  beforeEach(() => {
    setMcpInProgressGeneration(0);
  });

  // feature: EDIT-03
  // spec: EDIT-03-RESIZE-GEOMETRY EDIT-03-RESIZE-COMMIT
  it("commits right resize to width 40 from handle x 36", () => {
    setMcpInProgressGeneration(0);
    const h = renderResizeHook(true);
    const { right } = h.assignHandles(-HANDLE_WIDTH / 2, 30 - HANDLE_WIDTH / 2);

    act(() => {
      h.result.current.onRightDragStart.call(right as unknown as Konva.Node);
    });
    act(() => {
      right.x(36);
      h.result.current.onRightDragMove(dragMoveEvent(right));
    });
    expect(h.result.current.getLiveBarWidth()).toBe(40);

    act(() => {
      h.result.current.onRightDragEnd();
    });
    expect(h.onResizeEnd).toHaveBeenCalledTimes(1);
    expect(h.onResizeEnd).toHaveBeenCalledWith(0, 40);
  });

  // feature: EDIT-03
  it("keeps left handle bound y at parent absolute y 50 plus handleY 2.5", () => {
    const h = renderResizeHook(true);
    const { left } = h.assignHandles(-HANDLE_WIDTH / 2, 30 - HANDLE_WIDTH / 2);

    act(() => {
      h.result.current.onLeftDragStart.call(left as unknown as Konva.Node);
    });
    const bound = h.result.current.leftDragBoundFunc.call(
      left as unknown as Konva.Node,
      { x: 0, y: 0 },
    );
    expect(bound).toBeTypeOf("object");
    expect(bound).toHaveProperty("y");
    expect(bound.y).toBe(52.5);
  });

  // feature: EDIT-03
  // spec: EDIT-03-RESIZE-GEOMETRY
  it("commits left resize to group x -10 from handle x -14", () => {
    const h = renderResizeHook(true);
    const { left } = h.assignHandles(-HANDLE_WIDTH / 2, 30 - HANDLE_WIDTH / 2);

    act(() => {
      h.result.current.onLeftDragStart.call(left as unknown as Konva.Node);
    });
    act(() => {
      left.x(-14);
      h.result.current.onLeftDragMove(dragMoveEvent(left));
    });

    act(() => {
      h.result.current.onLeftDragEnd();
    });
    expect(h.onResizeStart).toHaveBeenCalledTimes(1);
    expect(h.onResizeStart).toHaveBeenCalledWith(-10);
  });

  // feature: EDIT-03
  it("reads live width 40 during unselected right resize", () => {
    const h = renderResizeHook(true);
    const { right } = h.assignHandles(-HANDLE_WIDTH / 2, 30 - HANDLE_WIDTH / 2);

    act(() => {
      h.result.current.onRightDragStart.call(right as unknown as Konva.Node);
    });
    expect(h.result.current.getLiveBarWidth()).toBe(30);

    act(() => {
      right.x(36);
      h.result.current.onRightDragMove(dragMoveEvent(right));
    });
    expect(h.result.current.getLiveBarWidth()).toBe(40);
  });

  // feature: EDIT-03, MCP-01
  // spec: EDIT-03-RESIZE-COMMIT
  it("rejects unselected resize commit after MCP generation advances", () => {
    setMcpInProgressGeneration(2);
    const h = renderResizeHook(true);
    const { right } = h.assignHandles(-HANDLE_WIDTH / 2, 30 - HANDLE_WIDTH / 2);

    act(() => {
      h.result.current.onRightDragStart.call(right as unknown as Konva.Node);
    });
    act(() => {
      right.x(36);
      h.result.current.onRightDragMove(dragMoveEvent(right));
    });
    expect(lastGeometry(h.onDragGeometry)?.barWidth).toBe(40);

    setMcpInProgressGeneration(3);
    act(() => {
      h.result.current.onRightDragEnd();
    });
    expect(h.onResizeEnd).not.toHaveBeenCalled();
    expect(h.getBarWidth()).toBe(30);
  });

  // feature: EDIT-03
  // spec: EDIT-03-RESIZE-COMMIT
  it("still commits selected resize after MCP generation advances", () => {
    setMcpInProgressGeneration(2);
    const h = renderResizeHook(false);
    const { right } = h.assignHandles(-HANDLE_WIDTH / 2, 30 - HANDLE_WIDTH / 2);

    act(() => {
      h.result.current.onRightDragStart.call(right as unknown as Konva.Node);
    });
    act(() => {
      right.x(36);
      h.result.current.onRightDragMove(dragMoveEvent(right));
    });
    setMcpInProgressGeneration(3);
    act(() => {
      h.result.current.onRightDragEnd();
    });
    expect(h.onResizeEnd).toHaveBeenCalledTimes(1);
    expect(h.onResizeEnd).toHaveBeenCalledWith(0, 40);
  });

  // feature: EDIT-03
  // spec: EDIT-03-RESIZE-COMMIT
  it("cancel restores width 30 and does not commit", () => {
    const h = renderResizeHook(true);
    const { right } = h.assignHandles(-HANDLE_WIDTH / 2, 30 - HANDLE_WIDTH / 2);

    act(() => {
      h.result.current.onRightDragStart.call(right as unknown as Konva.Node);
    });
    act(() => {
      right.x(36);
      h.result.current.onRightDragMove(dragMoveEvent(right));
    });
    expect(lastGeometry(h.onDragGeometry)?.barWidth).toBe(40);

    const cancelReg = h.registerDragCancel.mock.calls.find(
      (c) => c[0] != null,
    )?.[0] as (() => void) | undefined;
    expect(cancelReg).toBeTypeOf("function");
    act(() => {
      cancelReg!();
    });
    expect(h.onResizeEnd).not.toHaveBeenCalled();
    expect(h.getBarWidth()).toBe(30);
  });
});
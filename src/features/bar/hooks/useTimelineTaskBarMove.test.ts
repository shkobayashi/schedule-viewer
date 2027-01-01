/** @vitest-environment jsdom */
import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import type Konva from "konva";
import { setMcpInProgressGeneration } from "../../mcp/model/mcpInProgressInvalidation";
import type { DragBarGeometry } from "../model/dragDates";
import type { ScheduleId } from "../../../core/schedule/types";
import { useTimelineTaskBarMove } from "./useTimelineTaskBarMove";

const TASK_A = "00000000-0000-4000-8000-000000000001" as ScheduleId;
const TASK_B = "00000000-0000-4000-8000-000000000002" as ScheduleId;
const BUBBLE_ID = "00000000-0000-4000-8000-000000000099" as ScheduleId;
const PX_PER_DAY = 10;
const BAR_Y = 14;
const BAR_WIDTH = 30;
const POINTER_ID = 1;
const DOWN_X = 100;
const DOWN_Y = 20;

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
    position(pos: { x: number; y: number }) {
      xVal = pos.x;
      void pos.y;
      return this;
    },
    getLayer: () => ({ batchDraw: vi.fn() }),
  };
}

function createCaptureTarget() {
  const captured = new Set<number>();
  return {
    setPointerCapture(id: number) {
      captured.add(id);
    },
    releasePointerCapture(id: number) {
      captured.delete(id);
    },
    hasPointerCapture(id: number) {
      return captured.has(id);
    },
  } as unknown as Element;
}

function pointerEvent(
  type: string,
  clientX: number,
  clientY = DOWN_Y,
): PointerEvent {
  return new PointerEvent(type, {
    bubbles: true,
    clientX,
    clientY,
    pointerId: POINTER_ID,
    button: 0,
  });
}

function konvaPointerDown(
  captureTarget: Element,
  clientX = DOWN_X,
): Konva.KonvaEventObject<PointerEvent> {
  return {
    evt: {
      button: 0,
      pointerId: POINTER_ID,
      clientX,
      clientY: DOWN_Y,
    } as PointerEvent,
    cancelBubble: false,
    target: {
      getStage: () => ({ content: captureTarget }),
    },
  } as unknown as Konva.KonvaEventObject<PointerEvent>;
}

type HookOpts = {
  selectedTaskIds?: ReadonlySet<ScheduleId>;
  selectedBubbleIds?: readonly ScheduleId[];
  selected?: boolean;
};

function renderMoveHook(opts: HookOpts = {}) {
  const group = createGroup(0);
  const groupRef = { current: group as unknown as Konva.Group };
  const captureTarget = createCaptureTarget();
  const selectedTaskIds =
    opts.selectedTaskIds ?? new Set<ScheduleId>([TASK_A]);
  const selectedBubbleIds = opts.selectedBubbleIds ?? [];
  const selected = opts.selected ?? true;

  const onSelect = vi.fn();
  const onDragMoved = vi.fn();
  const onMoveTask = vi.fn();
  const onDragGeometry = vi.fn();
  const registerDragCancel = vi.fn();

  const { result, rerender } = renderHook(
    (p: HookOpts) =>
      useTimelineTaskBarMove({
        taskId: TASK_A,
        barY: BAR_Y,
        barWidth: BAR_WIDTH,
        pxPerDay: PX_PER_DAY,
        groupRef,
        selected: p.selected ?? selected,
        selectedTaskIds: p.selectedTaskIds ?? selectedTaskIds,
        selectedBubbleIds: p.selectedBubbleIds ?? selectedBubbleIds,
        onSelect,
        onDragMoved,
        onMoveTask,
        onDragGeometry,
        registerDragCancel,
      }),
    { initialProps: opts },
  );

  return {
    result,
    rerender,
    group,
    captureTarget,
    onSelect,
    onDragMoved,
    onMoveTask,
    onDragGeometry,
    registerDragCancel,
    selectedTaskIds,
  };
}

function lastGeometry(
  onDragGeometry: ReturnType<typeof vi.fn>,
): DragBarGeometry | null {
  const calls = onDragGeometry.mock.calls;
  if (calls.length === 0) return null;
  return calls[calls.length - 1]![0] as DragBarGeometry | null;
}

describe("useTimelineTaskBarMove", () => {
  beforeEach(() => {
    setMcpInProgressGeneration(0);
  });

  // feature: EDIT-02
  // spec: EDIT-02-MOVE-THRESHOLD
  it("does not start a move after a 7px pointer travel", () => {
    const h = renderMoveHook();
    act(() => {
      h.result.current.onBodyPointerDown(
        konvaPointerDown(h.captureTarget),
      );
    });
    act(() => {
      window.dispatchEvent(pointerEvent("pointermove", 108));
    });
    const geo1 = lastGeometry(h.onDragGeometry);
    expect(geo1?.kind).toBe("move");
    expect(geo1?.barLeft).toBe(0);

    act(() => {
      window.dispatchEvent(pointerEvent("pointerup", 108));
    });

    h.onDragGeometry.mockClear();
    h.onMoveTask.mockClear();

    act(() => {
      h.result.current.onBodyPointerDown(
        konvaPointerDown(h.captureTarget),
      );
    });
    act(() => {
      window.dispatchEvent(pointerEvent("pointermove", 107));
    });
    expect(h.onDragGeometry).not.toHaveBeenCalled();
    act(() => {
      window.dispatchEvent(pointerEvent("pointermove", 120));
    });
    act(() => {
      window.dispatchEvent(pointerEvent("pointerup", 120));
    });
    expect(h.onMoveTask).not.toHaveBeenCalled();
  });

  // feature: EDIT-02
  // spec: EDIT-02-MOVE-COMMIT
  it("commits a 16px move as 2 days and snaps group x to 20", () => {
    const h = renderMoveHook();
    act(() => {
      h.result.current.onBodyPointerDown(
        konvaPointerDown(h.captureTarget, DOWN_X),
      );
    });
    act(() => {
      window.dispatchEvent(pointerEvent("pointermove", 108));
    });
    act(() => {
      window.dispatchEvent(pointerEvent("pointermove", 116));
    });
    expect(lastGeometry(h.onDragGeometry)?.barLeft).toBe(16);
    act(() => {
      window.dispatchEvent(pointerEvent("pointerup", 116));
    });
    expect(h.onMoveTask).toHaveBeenCalledTimes(1);
    expect(h.onMoveTask).toHaveBeenCalledWith(2, [TASK_A]);
    expect(h.group.x()).toBe(20);
  });

  // feature: EDIT-02
  // spec: EDIT-02-MOVE-THRESHOLD
  it("starts a move at 8px and reports barLeft 20 width 30 at clientX 120", () => {
    const h = renderMoveHook();
    act(() => {
      h.result.current.onBodyPointerDown(
        konvaPointerDown(h.captureTarget),
      );
    });
    act(() => {
      window.dispatchEvent(pointerEvent("pointermove", 108));
    });
    act(() => {
      window.dispatchEvent(pointerEvent("pointermove", 120));
    });
    const geo = lastGeometry(h.onDragGeometry);
    expect(geo?.kind).toBe("move");
    expect(geo?.barLeft).toBe(20);
    expect(geo?.barWidth).toBe(30);
  });

  // feature: EDIT-02
  // spec: EDIT-02-MOVE-COMMIT
  it("commits onMoveTask 2 days once on release", () => {
    const h = renderMoveHook();
    act(() => {
      h.result.current.onBodyPointerDown(
        konvaPointerDown(h.captureTarget),
      );
    });
    act(() => {
      window.dispatchEvent(pointerEvent("pointermove", 108));
    });
    act(() => {
      window.dispatchEvent(pointerEvent("pointermove", 120));
    });
    act(() => {
      window.dispatchEvent(pointerEvent("pointerup", 120));
    });
    expect(h.onMoveTask).toHaveBeenCalledTimes(1);
    expect(h.onMoveTask).toHaveBeenCalledWith(2, [TASK_A]);
    expect(h.group.x()).toBe(20);
  });

  // feature: EDIT-02
  // spec: EDIT-02-MOVE-MULTI
  it("passes multi-select ids captured at pointerdown", () => {
    const initialIds = new Set<ScheduleId>([TASK_A, TASK_B]);
    const h = renderMoveHook({ selectedTaskIds: initialIds });
    act(() => {
      h.result.current.onBodyPointerDown(
        konvaPointerDown(h.captureTarget),
      );
    });
    act(() => {
      h.rerender({ selectedTaskIds: new Set<ScheduleId>([TASK_A]) });
    });
    act(() => {
      window.dispatchEvent(pointerEvent("pointermove", 108));
    });
    act(() => {
      window.dispatchEvent(pointerEvent("pointermove", 120));
    });
    act(() => {
      window.dispatchEvent(pointerEvent("pointerup", 120));
    });
    expect(h.onMoveTask).toHaveBeenCalledTimes(1);
    expect(h.onMoveTask).toHaveBeenCalledWith(2, [TASK_A, TASK_B]);
  });

  // feature: EDIT-02
  // spec: EDIT-02-MOVE-BUBBLE
  it("does not start a move when a callout is selected with the task", () => {
    const h = renderMoveHook({ selectedBubbleIds: [] });
    act(() => {
      h.result.current.onBodyPointerDown(
        konvaPointerDown(h.captureTarget),
      );
    });
    act(() => {
      window.dispatchEvent(pointerEvent("pointermove", 108));
    });
    expect(lastGeometry(h.onDragGeometry)?.kind).toBe("move");
    act(() => {
      window.dispatchEvent(pointerEvent("pointerup", 108));
    });
    h.onDragGeometry.mockClear();
    h.onMoveTask.mockClear();

    act(() => {
      h.rerender({
        selectedBubbleIds: [BUBBLE_ID],
        selectedTaskIds: new Set<ScheduleId>([TASK_A]),
      });
    });
    act(() => {
      h.result.current.onBodyPointerDown(
        konvaPointerDown(h.captureTarget),
      );
    });
    act(() => {
      window.dispatchEvent(pointerEvent("pointermove", 108));
    });
    act(() => {
      window.dispatchEvent(pointerEvent("pointerup", 108));
    });
    expect(h.onDragGeometry).not.toHaveBeenCalled();
    expect(h.onMoveTask).not.toHaveBeenCalled();
  });

  // feature: EDIT-02, MCP-01
  // spec: EDIT-02-MOVE-CANCEL-MCP
  it("rejects move commit after MCP generation advances", () => {
    setMcpInProgressGeneration(2);
    const h = renderMoveHook();
    act(() => {
      h.result.current.onBodyPointerDown(
        konvaPointerDown(h.captureTarget),
      );
    });
    act(() => {
      window.dispatchEvent(pointerEvent("pointermove", 108));
    });
    act(() => {
      window.dispatchEvent(pointerEvent("pointermove", 120));
    });
    expect(lastGeometry(h.onDragGeometry)?.barLeft).toBe(20);

    setMcpInProgressGeneration(3);
    act(() => {
      window.dispatchEvent(pointerEvent("pointerup", 120));
    });
    expect(h.onMoveTask).not.toHaveBeenCalled();
    expect(h.group.x()).toBe(0);
  });

  // feature: EDIT-02
  // spec: EDIT-02-MOVE-CANCEL-MCP
  it("cancel restores x 0 and does not commit", () => {
    const h = renderMoveHook();
    act(() => {
      h.result.current.onBodyPointerDown(
        konvaPointerDown(h.captureTarget),
      );
    });
    act(() => {
      window.dispatchEvent(pointerEvent("pointermove", 108));
    });
    act(() => {
      window.dispatchEvent(pointerEvent("pointermove", 120));
    });
    expect(lastGeometry(h.onDragGeometry)?.barLeft).toBe(20);

    const cancelReg = h.registerDragCancel.mock.calls.find(
      (c) => c[0] != null,
    )?.[0] as (() => void) | undefined;
    expect(cancelReg).toBeTypeOf("function");
    act(() => {
      cancelReg!();
    });
    expect(h.onMoveTask).not.toHaveBeenCalled();
    expect(h.group.x()).toBe(0);
  });
});
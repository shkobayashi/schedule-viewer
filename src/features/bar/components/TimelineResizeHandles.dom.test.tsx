// @vitest-environment jsdom
import { fireEvent, render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { parseDate } from "../../../shared/date/dates";
import { paletteFor } from "../../../shared/design/palette";
import type {
  ScheduleId,
  Task,
} from "../../../core/schedule/types";
import { createReactKonvaDomMock } from "../../../test-support/reactKonvaDomMock";
import type { KonvaMockDomElement } from "../../../test-support/reactKonvaDomMockNodes";
import { TimelineResizeHandles } from "./TimelineResizeHandles";

vi.mock("react-konva", async () => {
  const { createReactKonvaDomMock: createMock } = await import(
    "../../../test-support/reactKonvaDomMock"
  );
  return createMock();
});

const TASK_A_ID = "00000000-0000-4000-8000-000000000001" as ScheduleId;

const PX_PER_DAY = 10;
const Y = 10;
const ROW_HEIGHT = 24;
const BAR_HEIGHT = 16;
const chart = paletteFor("light").chart;

const dateToX = (d: Date) =>
  ((d.getTime() - parseDate("2026-04-01").getTime()) / 86_400_000) * PX_PER_DAY;

const taskA: Task = {
  id: TASK_A_ID,
  name: "A",
  start: "2026-04-01",
  end: "2026-04-03",
  assigneeIds: [],
  status: "in-progress",
  progress: 0,
  confidence: "committed",
  predecessors: [],
  milestoneId: null,
};

function overlayBarWrap(container: HTMLElement): HTMLElement {
  const layer = container.querySelector('[data-konva-node="Layer"]');
  expect(layer).not.toBeNull();
  const wrap = layer!.querySelector(':scope > [data-konva-node="Group"]');
  expect(wrap).not.toBeNull();
  return wrap as HTMLElement;
}

function renderResizeHandles(
  overrides: Partial<Parameters<typeof TimelineResizeHandles>[0]> = {},
) {
  const { Stage, Layer } = createReactKonvaDomMock();
  const props: Parameters<typeof TimelineResizeHandles>[0] = {
    task: taskA,
    y: Y,
    rowHeight: ROW_HEIGHT,
    barHeight: BAR_HEIGHT,
    pxPerDay: PX_PER_DAY,
    dateToX,
    onResizeStart: vi.fn(),
    onResizeEnd: vi.fn(),
    onDragGeometry: vi.fn(),
    registerDragCancel: vi.fn(),
    chart,
    ...overrides,
  };
  return render(
    <Stage>
      <Layer>
        <TimelineResizeHandles {...props} />
      </Layer>
    </Stage>,
  );
}

describe("TimelineResizeHandles (DOM)", () => {
  // feature: EDIT-03
  // spec: EDIT-03-HANDLES
  it("draws two visible resize handles for the selected overlay", () => {
    const { container } = renderResizeHandles();
    const wrap = overlayBarWrap(container);
    expect(wrap.querySelectorAll('[data-konva-draggable="true"]')).toHaveLength(2);
  });

  // feature: VIEW-02, EDIT-03
  // spec: VIEW-02-OVERLAY-RECT
  it("places the overlay group at x 10 and the hidden background at width 30 after two handles are present", () => {
    const taskOffsetDates: Task = {
      ...taskA,
      start: "2026-04-02",
      end: "2026-04-04",
    };
    const { container } = renderResizeHandles({ task: taskOffsetDates, y: 18 });
    const wrap = overlayBarWrap(container);
    expect(wrap.querySelectorAll('[data-konva-draggable="true"]')).toHaveLength(2);
    const groupNode = (wrap as KonvaMockDomElement).konvaMockNode;
    expect(groupNode).toBeDefined();
    expect(groupNode!.x()).toBe(10);
    const hiddenBackground = wrap.querySelector('[data-konva-node="Rect"]');
    expect(hiddenBackground).not.toBeNull();
    expect(hiddenBackground).toHaveAttribute("data-konva-width", "30");
  });

  // feature: EDIT-03
  // spec: EDIT-03-OVERLAY-MENU
  it("opens the overlay context menu at the pointer after handles are present", () => {
    const onTaskContextMenu = vi.fn();
    const { container } = renderResizeHandles({ onTaskContextMenu });
    const wrap = overlayBarWrap(container);
    expect(wrap.querySelectorAll('[data-konva-draggable="true"]')).toHaveLength(2);

    const groupNode = (wrap as KonvaMockDomElement).konvaMockNode;
    expect(groupNode).toBeDefined();
    groupNode!.getRelativePointerPosition = () => ({ x: 12, y: 8 });

    fireEvent.contextMenu(wrap, { clientX: 40, clientY: 50 });

    expect(onTaskContextMenu).toHaveBeenCalledTimes(1);
    expect(onTaskContextMenu).toHaveBeenCalledWith(40, 50);
  });

  // feature: EDIT-03
  // spec: EDIT-03-PROGRESS-SYNC
  it("syncs overlay progress fill width on right-handle drag and cancel", () => {
    const taskWithProgress: Task = { ...taskA, progress: 50 };
    let dragCancel: (() => void) | null = null;
    const registerDragCancel = vi.fn((cancel: (() => void) | null) => {
      dragCancel = cancel;
    });
    const { container } = renderResizeHandles({
      task: taskWithProgress,
      registerDragCancel,
    });
    const wrap = overlayBarWrap(container);
    const rects = wrap.querySelectorAll('[data-konva-node="Rect"]');
    expect(rects.length).toBeGreaterThanOrEqual(2);
    const fillRect = rects[1]!;
    expect(fillRect).toHaveAttribute("data-konva-width", "15");

    const draggables = wrap.querySelectorAll('[data-konva-draggable="true"]');
    const rightHandle = draggables[1]!;
    fireEvent.mouseDown(rightHandle, { clientX: 200 });
    fireEvent.mouseMove(rightHandle, { clientX: 210 });
    expect(fillRect).toHaveAttribute("data-konva-width", "20");

    expect(dragCancel).not.toBeNull();
    dragCancel!();
    expect(fillRect).toHaveAttribute("data-konva-width", "15");
  });
});
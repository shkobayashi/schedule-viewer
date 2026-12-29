// @vitest-environment jsdom
import { fireEvent, render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { parseDate } from "../../../model/dates";
import { paletteFor } from "../../../model/palette";
import { BUILTIN_STATUS_ITEMS } from "../../../model/statusCatalog";
import type { Milestone, ScheduleId, Task } from "../../../model/types";
import { createReactKonvaDomMock } from "../../../test/reactKonvaDomMock";
import type { KonvaMockDomElement } from "../../../test/reactKonvaDomMockNodes";
import { TimelineTaskBar } from "./TimelineTaskBar";

vi.mock("react-konva", async () => {
  const { createReactKonvaDomMock: createMock } = await import(
    "../../../test/reactKonvaDomMock"
  );
  return createMock();
});

const TASK_A_ID = "00000000-0000-4000-8000-000000000001" as ScheduleId;
const TASK_B_ID = "00000000-0000-4000-8000-000000000002" as ScheduleId;

const PX_PER_DAY = 10;
const Y = 10;
const ROW_HEIGHT = 24;
const BAR_HEIGHT = 16;
const TODAY = "2026-04-02";
const chart = paletteFor("light").chart;

const dateToX = (d: Date) =>
  ((d.getTime() - parseDate("2026-04-01").getTime()) / 86_400_000) * PX_PER_DAY;

function task(id: ScheduleId, name: string): Task {
  return {
    id,
    name,
    start: "2026-04-01",
    end: "2026-04-03",
    assigneeIds: [],
    status: "in-progress",
    progress: 0,
    confidence: "committed",
    predecessors: [],
    milestoneId: null,
  };
}

const taskA = task(TASK_A_ID, "A");
const taskB = task(TASK_B_ID, "B");

function barGroupWrap(container: HTMLElement, barIndex = 0): HTMLElement {
  const layer = container.querySelector('[data-konva-node="Layer"]');
  expect(layer).not.toBeNull();
  const wraps = layer!.querySelectorAll(':scope > [data-konva-node="Group"]');
  expect(wraps.length).toBeGreaterThan(barIndex);
  return wraps[barIndex] as HTMLElement;
}

function draggableCountInBarWrap(container: HTMLElement, barIndex: number): number {
  const layer = container.querySelector('[data-konva-node="Layer"]');
  expect(layer).not.toBeNull();
  const wraps = layer!.querySelectorAll(':scope > [data-konva-node="Group"]');
  expect(wraps.length).toBeGreaterThan(barIndex);
  return wraps[barIndex]!.querySelectorAll('[data-konva-draggable="true"]').length;
}

function renderTaskBar(
  overrides: Partial<Parameters<typeof TimelineTaskBar>[0]> = {},
) {
  const selectedTaskIds = overrides.selectedTaskIds ?? new Set<ScheduleId>();
  const { Stage, Layer } = createReactKonvaDomMock();
  const props: Parameters<typeof TimelineTaskBar>[0] = {
    task: taskA,
    y: Y,
    rowHeight: ROW_HEIGHT,
    barHeight: BAR_HEIGHT,
    pxPerDay: PX_PER_DAY,
    dateToX,
    exceeded: [],
    selected: false,
    selectedTaskIds,
    linkMode: false,
    linkTarget: false,
    onLinkBarPointerDown: vi.fn(),
    allowResizeEdges: true,
    onSelect: vi.fn(),
    onOpenEdit: vi.fn(),
    onContextMenu: vi.fn(),
    onMoveTask: vi.fn(),
    onResizeStart: vi.fn(),
    onResizeEnd: vi.fn(),
    onDragGeometry: vi.fn(),
    onBeginPan: vi.fn(),
    panScrollArmed: false,
    onDragMoved: vi.fn(),
    registerDragCancel: vi.fn(),
    chart,
    today: TODAY,
    statuses: BUILTIN_STATUS_ITEMS,
    memberCatalog: null,
    colorScheme: "light",
    tier: "day",
    ...overrides,
  };
  return render(
    <Stage>
      <Layer>
        <TimelineTaskBar {...props} />
      </Layer>
    </Stage>,
  );
}

describe("TimelineTaskBar resize handles (DOM)", () => {
  // feature: EDIT-03
  it("draws two resize handles when the bar is unselected", () => {
    const { container } = renderTaskBar({ selected: false, linkMode: false });
    expect(draggableCountInBarWrap(container, 0)).toBe(2);
  });

  // feature: EDIT-03
  it("hides resize handles after the same bar becomes selected", () => {
    const { Stage, Layer } = createReactKonvaDomMock();
    const selectedTaskIds = new Set<ScheduleId>([TASK_A_ID]);
    const baseProps: Parameters<typeof TimelineTaskBar>[0] = {
      task: taskA,
      y: Y,
      rowHeight: ROW_HEIGHT,
      barHeight: BAR_HEIGHT,
      pxPerDay: PX_PER_DAY,
      dateToX,
      exceeded: [],
      selected: false,
      selectedTaskIds,
      linkMode: false,
      linkTarget: false,
      onLinkBarPointerDown: vi.fn(),
      allowResizeEdges: true,
      onSelect: vi.fn(),
      onOpenEdit: vi.fn(),
      onContextMenu: vi.fn(),
      onMoveTask: vi.fn(),
      onResizeStart: vi.fn(),
      onResizeEnd: vi.fn(),
      onDragGeometry: vi.fn(),
      onBeginPan: vi.fn(),
      panScrollArmed: false,
      onDragMoved: vi.fn(),
      registerDragCancel: vi.fn(),
      chart,
      today: TODAY,
      statuses: BUILTIN_STATUS_ITEMS,
      memberCatalog: null,
      colorScheme: "light",
      tier: "day",
    };

    const { container, rerender } = render(
      <Stage>
        <Layer>
          <TimelineTaskBar {...baseProps} selected={false} />
        </Layer>
      </Stage>,
    );
    expect(draggableCountInBarWrap(container, 0)).toBe(2);

    rerender(
      <Stage>
        <Layer>
          <TimelineTaskBar {...baseProps} selected={true} />
        </Layer>
      </Stage>,
    );
    expect(draggableCountInBarWrap(container, 0)).toBe(0);
  });

  // feature: EDIT-03
  it("hides resize handles in link mode after they were present", () => {
    const { Stage, Layer } = createReactKonvaDomMock();
    const baseProps: Parameters<typeof TimelineTaskBar>[0] = {
      task: taskA,
      y: Y,
      rowHeight: ROW_HEIGHT,
      barHeight: BAR_HEIGHT,
      pxPerDay: PX_PER_DAY,
      dateToX,
      exceeded: [],
      selected: false,
      selectedTaskIds: new Set(),
      linkMode: false,
      linkTarget: false,
      onLinkBarPointerDown: vi.fn(),
      allowResizeEdges: true,
      onSelect: vi.fn(),
      onOpenEdit: vi.fn(),
      onContextMenu: vi.fn(),
      onMoveTask: vi.fn(),
      onResizeStart: vi.fn(),
      onResizeEnd: vi.fn(),
      onDragGeometry: vi.fn(),
      onBeginPan: vi.fn(),
      panScrollArmed: false,
      onDragMoved: vi.fn(),
      registerDragCancel: vi.fn(),
      chart,
      today: TODAY,
      statuses: BUILTIN_STATUS_ITEMS,
      memberCatalog: null,
      colorScheme: "light",
      tier: "day",
    };

    const { container, rerender } = render(
      <Stage>
        <Layer>
          <TimelineTaskBar {...baseProps} linkMode={false} />
        </Layer>
      </Stage>,
    );
    expect(draggableCountInBarWrap(container, 0)).toBe(2);

    rerender(
      <Stage>
        <Layer>
          <TimelineTaskBar {...baseProps} linkMode={true} />
        </Layer>
      </Stage>,
    );
    expect(draggableCountInBarWrap(container, 0)).toBe(0);
  });

  // feature: EDIT-03
  it("keeps two handles on the unselected bar and none on the multi-selected bar", () => {
    const { Stage, Layer } = createReactKonvaDomMock();
    const selectedTaskIds = new Set<ScheduleId>([TASK_A_ID, TASK_B_ID]);
    const noop = vi.fn();
    const shared = {
      y: Y,
      rowHeight: ROW_HEIGHT,
      barHeight: BAR_HEIGHT,
      pxPerDay: PX_PER_DAY,
      dateToX,
      exceeded: [] as Milestone[],
      selectedTaskIds,
      linkMode: false,
      linkTarget: false,
      onLinkBarPointerDown: noop,
      onSelect: noop,
      onOpenEdit: noop,
      onContextMenu: noop,
      onMoveTask: noop,
      onResizeStart: noop,
      onResizeEnd: noop,
      onDragGeometry: noop,
      onBeginPan: noop,
      panScrollArmed: false,
      onDragMoved: noop,
      registerDragCancel: noop,
      chart,
      today: TODAY,
      statuses: BUILTIN_STATUS_ITEMS,
      memberCatalog: null,
      colorScheme: "light" as const,
      tier: "day" as const,
    };

    const { container } = render(
      <Stage>
        <Layer>
          <TimelineTaskBar
            {...shared}
            task={taskA}
            selected={false}
            allowResizeEdges={true}
          />
          <TimelineTaskBar
            {...shared}
            task={taskB}
            selected={true}
            allowResizeEdges={false}
          />
        </Layer>
      </Stage>,
    );

    expect(draggableCountInBarWrap(container, 0)).toBe(2);
    expect(draggableCountInBarWrap(container, 1)).toBe(0);
  });

  // feature: EDIT-03
  it("treats right-edge clicks using live bar width during resize", () => {
    const onSelect = vi.fn();
    const { container } = renderTaskBar({ selected: false, onSelect });
    const wrap = barGroupWrap(container);
    const groupNode = (wrap as KonvaMockDomElement).konvaMockNode;
    expect(groupNode).toBeDefined();
    groupNode!.getRelativePointerPosition = () => ({ x: 22, y: 8 });

    fireEvent.click(wrap);
    expect(onSelect).not.toHaveBeenCalled();

    const draggables = wrap.querySelectorAll('[data-konva-draggable="true"]');
    const rightHandle = draggables[1]!;
    fireEvent.mouseDown(rightHandle, { clientX: 100 });
    fireEvent.mouseMove(rightHandle, { clientX: 110 });
    fireEvent.mouseUp(rightHandle);

    onSelect.mockClear();
    fireEvent.click(wrap);
    expect(onSelect).toHaveBeenCalledTimes(2);
  });

  // feature: EDIT-03
  it("forwards click and tap on an unselected bar to onSelect when pointer position is unknown", () => {
    const onSelect = vi.fn();
    const { container } = renderTaskBar({ onSelect });
    const wrap = barGroupWrap(container);

    fireEvent.click(wrap);
    expect(onSelect).toHaveBeenCalledTimes(2);
  });

  // feature: EDIT-03
  it("forwards double-click on an unselected bar to onOpenEdit when pointer position is unknown", () => {
    const onOpenEdit = vi.fn();
    const { container } = renderTaskBar({ onOpenEdit });
    const wrap = barGroupWrap(container);

    fireEvent.doubleClick(wrap);
    expect(onOpenEdit).toHaveBeenCalledTimes(2);
  });
});
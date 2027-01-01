// @vitest-environment jsdom
import { fireEvent, render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { parseDate } from "../../../shared/date/dates";
import { paletteFor } from "../../../shared/design/palette";
import { BUILTIN_STATUS_ITEMS } from "../../../core/catalog/statusCatalog";
import type {
  Milestone,
  ScheduleId,
  Task,
} from "../../../core/schedule/types";
import { createReactKonvaDomMock } from "../../../test-support/reactKonvaDomMock";
import type { KonvaMockDomElement } from "../../../test-support/reactKonvaDomMockNodes";
import { TimelineTaskBar } from "./TimelineTaskBar";

vi.mock("react-konva", async () => {
  const { createReactKonvaDomMock: createMock } = await import(
    "../../../test-support/reactKonvaDomMock"
  );
  return createMock();
});

const TASK_A_ID = "00000000-0000-4000-8000-000000000001" as ScheduleId;
const TASK_B_ID = "00000000-0000-4000-8000-000000000002" as ScheduleId;
const RENDER_TASK_ID = "00000000-0000-4000-8000-000000000003" as ScheduleId;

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

const RENDER_ROW_Y = 18;

function renderFixtureTask(overrides: Partial<Task> = {}): Task {
  return {
    id: RENDER_TASK_ID,
    name: "Render",
    start: "2026-04-02",
    end: "2026-04-04",
    assigneeIds: [],
    status: "in-progress",
    progress: 0,
    confidence: "committed",
    predecessors: [],
    milestoneId: null,
    ...overrides,
  };
}

function renderFixtureTaskBar(
  overrides: Partial<Parameters<typeof TimelineTaskBar>[0]> = {},
) {
  return renderTaskBar({
    task: renderFixtureTask(),
    y: RENDER_ROW_Y,
    rowHeight: ROW_HEIGHT,
    barHeight: BAR_HEIGHT,
    selected: false,
    ...overrides,
  });
}

function firstBodyRectInBarWrap(wrap: HTMLElement): HTMLElement {
  const rects = wrap.querySelectorAll('[data-konva-node="Rect"]');
  expect(rects.length).toBeGreaterThan(0);
  return rects[0] as HTMLElement;
}

function progressRectInBarWrap(wrap: HTMLElement): HTMLElement {
  const rects = wrap.querySelectorAll('[data-konva-node="Rect"]');
  expect(rects.length).toBeGreaterThan(1);
  return rects[1] as HTMLElement;
}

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
  // spec: EDIT-03-HANDLES
  it("draws two resize handles when the bar is unselected", () => {
    const { container } = renderTaskBar({ selected: false, linkMode: false });
    expect(draggableCountInBarWrap(container, 0)).toBe(2);
  });

  // feature: EDIT-03
  // spec: EDIT-03-HANDLES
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
  // spec: EDIT-03-HANDLES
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
  // spec: EDIT-03-HANDLES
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
  // spec: EDIT-03-EDGE-CLICK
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

describe("TimelineTaskBar render (DOM)", () => {
  // feature: VIEW-02
  // spec: VIEW-02-BAR-X
  it("places the unselected bar group at x 10 for a task starting 2026-04-02", () => {
    const { container } = renderFixtureTaskBar({ selected: false });
    const wrap = barGroupWrap(container, 0);
    const groupNode = (wrap as KonvaMockDomElement).konvaMockNode;
    expect(groupNode).toBeDefined();
    expect(groupNode!.x()).toBe(10);
  });

  // feature: VIEW-02
  // spec: VIEW-02-BAR-WIDTH
  it("sets the body rect width to 30 for 2026-04-02 through 2026-04-04", () => {
    const { container } = renderFixtureTaskBar();
    const wrap = barGroupWrap(container, 0);
    const body = firstBodyRectInBarWrap(wrap);
    expect(body.getAttribute("data-konva-width")).toBe("30");
  });

  // feature: VIEW-02
  // spec: VIEW-02-PROGRESS-WIDTH
  it("fills progress 40 as width 12 on a 30px bar", () => {
    const { container } = renderFixtureTaskBar({
      task: renderFixtureTask({ progress: 40 }),
    });
    const wrap = barGroupWrap(container, 0);
    const body = firstBodyRectInBarWrap(wrap);
    expect(body.getAttribute("data-konva-width")).toBe("30");
    const progress = progressRectInBarWrap(wrap);
    expect(progress.getAttribute("data-konva-width")).toBe("12");
  });

  // feature: VIEW-02
  // spec: VIEW-02-LABEL-SHORT
  it("draws one outside label Text at x 34 when the day-tier bar is 30px wide", () => {
    const { container } = renderFixtureTaskBar({ tier: "day" });
    const wrap = barGroupWrap(container, 0);
    const texts = wrap.querySelectorAll('[data-konva-node="Text"]');
    expect(texts.length).toBe(1);
    const labelNode = (texts[0] as KonvaMockDomElement).konvaMockNode;
    expect(labelNode).toBeDefined();
    expect(labelNode!.x()).toBe(34);
  });

  // feature: VIEW-02
  // spec: VIEW-02-LABEL-LONG
  it("draws an inside label Text at x 6 and an outside assignee Text at x 84 when dragWidth is 80", () => {
    const { container } = renderFixtureTaskBar({ dragWidth: 80 });
    const wrap = barGroupWrap(container, 0);
    const texts = wrap.querySelectorAll('[data-konva-node="Text"]');
    expect(texts.length).toBe(2);
    const insideLabelNode = (texts[0] as KonvaMockDomElement).konvaMockNode;
    expect(insideLabelNode).toBeDefined();
    expect(insideLabelNode!.x()).toBe(6);
    const outsideAssigneeNode = (texts[1] as KonvaMockDomElement).konvaMockNode;
    expect(outsideAssigneeNode).toBeDefined();
    expect(outsideAssigneeNode!.x()).toBe(84);
  });
});
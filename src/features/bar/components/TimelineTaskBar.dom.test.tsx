// @vitest-environment jsdom
import { fireEvent, render } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { parseDate } from "../../../model/dates";
import { paletteFor } from "../../../model/palette";
import { BUILTIN_STATUS_ITEMS } from "../../../model/statusCatalog";
import type { Milestone, ScheduleId, Task } from "../../../model/types";
import { createReactKonvaDomMock } from "../../../test/reactKonvaDomMock";
import type { KonvaMockDomElement } from "../../../test/reactKonvaDomMockNodes";

vi.mock("react-konva", async () => {
  const { createReactKonvaDomMock: createMock } = await import(
    "../../../test/reactKonvaDomMock"
  );
  return createMock();
});

vi.mock("../../../model/taskBarInsideLabelLayout", async (importOriginal) => {
  const actual = await importOriginal<
    typeof import("../../../model/taskBarInsideLabelLayout")
  >();
  return {
    ...actual,
    measureCanvasChartText: vi.fn((_text: string, _fontSize: number) => 11),
  };
});

import { measureCanvasChartText as measureCanvasChartTextExport } from "../../../model/taskBarInsideLabelLayout";
import { TimelineTaskBar } from "./TimelineTaskBar";

const measureCanvasChartTextMock = vi.mocked(measureCanvasChartTextExport);

beforeEach(() => {
  measureCanvasChartTextMock.mockImplementation((_text, _fontSize) => 11);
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

function directChildNodes(wrap: HTMLElement, nodeName: string): HTMLElement[] {
  return [
    ...wrap.querySelectorAll(`:scope > [data-konva-node="${nodeName}"]`),
  ] as HTMLElement[];
}

function directChildRects(wrap: HTMLElement): HTMLElement[] {
  return directChildNodes(wrap, "Rect");
}

function directChildTexts(wrap: HTMLElement): HTMLElement[] {
  return directChildNodes(wrap, "Text");
}

function directKonvaChildrenInDomOrder(wrap: HTMLElement): HTMLElement[] {
  return [...wrap.querySelectorAll(":scope > [data-konva-node]")] as HTMLElement[];
}

function installStrictMeasureTable(
  expectedFontSize: number,
  table: Readonly<Record<string, number>>,
): void {
  measureCanvasChartTextMock.mockImplementation((text, fontSize) => {
    if (fontSize !== expectedFontSize) {
      throw new Error(`expected fontSize ${expectedFontSize} but got ${fontSize}`);
    }
    if (!Object.prototype.hasOwnProperty.call(table, text)) {
      throw new Error(`unexpected measure text: ${JSON.stringify(text)}`);
    }
    return table[text]!;
  });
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

describe("TimelineTaskBar inside label knockout (DOM)", () => {
  // feature: VIEW-12
  it("draws the knockout between the hatch and the progress band on a tentative bar", () => {
    installStrictMeasureTable(13, { "要件整理 25%": 48 });
    const taskKnockout = renderFixtureTask({
      name: "要件整理",
      progress: 25,
      confidence: "tentative",
    });
    const { container, rerender } = renderFixtureTaskBar({
      task: taskKnockout,
      dragWidth: 96,
      barHeight: 23,
      tier: "day",
    });
    const wrap = barGroupWrap(container, 0);
    const rects = directChildRects(wrap);
    expect(rects.length).toBeGreaterThanOrEqual(4);
    expect(rects[0]!.getAttribute("data-konva-width")).toBe("96");
    expect(rects[1]!.getAttribute("data-konva-x")).toBe("4");
    expect(rects[1]!.getAttribute("data-konva-y")).toBe("3");
    expect(rects[1]!.getAttribute("data-konva-width")).toBe("52");
    expect(rects[1]!.getAttribute("data-konva-height")).toBe("17");
    expect(rects[1]!.getAttribute("data-konva-fill")).toBe("#DEE3FB");
    expect(rects[2]!.getAttribute("data-konva-width")).toBe("24");
    expect(rects[3]!.getAttribute("data-konva-width")).toBe("96");
    const insideLabel = directChildTexts(wrap).find(
      (el) => el.getAttribute("data-konva-x") === "6",
    );
    expect(insideLabel).toBeDefined();
    expect(insideLabel!.getAttribute("data-konva-text")).toBe("要件整理 25%");

    const tentativePaintOrder = directKonvaChildrenInDomOrder(wrap);
    expect(tentativePaintOrder[0]!.getAttribute("data-konva-node")).toBe("Rect");
    expect(tentativePaintOrder[0]!.getAttribute("data-konva-width")).toBe("96");
    expect(tentativePaintOrder[1]!.getAttribute("data-konva-node")).toBe("Rect");
    expect(tentativePaintOrder[1]!.getAttribute("data-konva-x")).toBe("4");
    expect(tentativePaintOrder[1]!.getAttribute("data-konva-width")).toBe("52");
    expect(tentativePaintOrder[2]!.getAttribute("data-konva-node")).toBe("Rect");
    expect(tentativePaintOrder[2]!.getAttribute("data-konva-width")).toBe("24");
    expect(tentativePaintOrder[3]!.getAttribute("data-konva-node")).toBe("Rect");
    expect(tentativePaintOrder[3]!.getAttribute("data-konva-width")).toBe("96");
    expect(tentativePaintOrder[4]!.getAttribute("data-konva-node")).toBe("Text");
    expect(tentativePaintOrder[4]!.getAttribute("data-konva-x")).toBe("6");
    expect(tentativePaintOrder[4]!.getAttribute("data-konva-text")).toBe(
      "要件整理 25%",
    );

    const { Stage, Layer } = createReactKonvaDomMock();
    rerender(
      <Stage>
        <Layer>
          <TimelineTaskBar
            task={{ ...taskKnockout, confidence: "committed" }}
            y={RENDER_ROW_Y}
            rowHeight={ROW_HEIGHT}
            barHeight={23}
            pxPerDay={PX_PER_DAY}
            dateToX={dateToX}
            exceeded={[]}
            selected={false}
            selectedTaskIds={new Set()}
            linkMode={false}
            linkTarget={false}
            onLinkBarPointerDown={vi.fn()}
            allowResizeEdges={true}
            onSelect={vi.fn()}
            onOpenEdit={vi.fn()}
            onContextMenu={vi.fn()}
            onMoveTask={vi.fn()}
            onResizeStart={vi.fn()}
            onResizeEnd={vi.fn()}
            onDragGeometry={vi.fn()}
            onBeginPan={vi.fn()}
            panScrollArmed={false}
            onDragMoved={vi.fn()}
            registerDragCancel={vi.fn()}
            chart={chart}
            today={TODAY}
            statuses={BUILTIN_STATUS_ITEMS}
            memberCatalog={null}
            colorScheme="light"
            tier="day"
            dragWidth={96}
          />
        </Layer>
      </Stage>,
    );
    const wrapCommitted = barGroupWrap(container, 0);
    const committedRects = directChildRects(wrapCommitted);
    expect(committedRects[1]!.getAttribute("data-konva-width")).toBe("24");
    const knockoutCommitted = committedRects.find(
      (el) =>
        el.getAttribute("data-konva-x") === "4" &&
        el.getAttribute("data-konva-width") === "52" &&
        el.getAttribute("data-konva-fill") === "#DEE3FB",
    );
    expect(knockoutCommitted).toBeUndefined();
    const insideCommitted = directChildTexts(wrapCommitted).find(
      (el) => el.getAttribute("data-konva-x") === "6",
    );
    expect(insideCommitted).toBeDefined();
    expect(insideCommitted!.getAttribute("data-konva-text")).toBe("要件整理 25%");

    const committedPaintOrder = directKonvaChildrenInDomOrder(wrapCommitted);
    expect(committedPaintOrder[0]!.getAttribute("data-konva-node")).toBe("Rect");
    expect(committedPaintOrder[0]!.getAttribute("data-konva-width")).toBe("96");
    expect(committedPaintOrder[1]!.getAttribute("data-konva-node")).toBe("Rect");
    expect(committedPaintOrder[1]!.getAttribute("data-konva-width")).toBe("24");
    expect(committedPaintOrder[2]!.getAttribute("data-konva-node")).toBe("Rect");
    expect(committedPaintOrder[2]!.getAttribute("data-konva-width")).toBe("96");
    expect(committedPaintOrder[3]!.getAttribute("data-konva-node")).toBe("Text");
    expect(committedPaintOrder[3]!.getAttribute("data-konva-x")).toBe("6");
    expect(committedPaintOrder[3]!.getAttribute("data-konva-text")).toBe(
      "要件整理 25%",
    );
    expect(
      committedPaintOrder.some(
        (el) =>
          el.getAttribute("data-konva-node") === "Rect" &&
          el.getAttribute("data-konva-x") === "4" &&
          el.getAttribute("data-konva-width") === "52",
      ),
    ).toBe(false);
  });

  // feature: VIEW-12
  it("uses the dark bar ground for the knockout fill", () => {
    installStrictMeasureTable(13, { "要件整理 25%": 48 });
    const { container } = renderFixtureTaskBar({
      task: renderFixtureTask({
        name: "要件整理",
        progress: 25,
        confidence: "tentative",
      }),
      dragWidth: 96,
      barHeight: 23,
      colorScheme: "dark",
    });
    const wrap = barGroupWrap(container, 0);
    const knockout = directChildRects(wrap)[1]!;
    expect(knockout.getAttribute("data-konva-x")).toBe("4");
    expect(knockout.getAttribute("data-konva-y")).toBe("3");
    expect(knockout.getAttribute("data-konva-width")).toBe("52");
    expect(knockout.getAttribute("data-konva-height")).toBe("17");
    expect(knockout.getAttribute("data-konva-fill")).toBe("#2e3344");
  });

  // feature: VIEW-12
  it("draws the model truncated inside label instead of the full name", () => {
    installStrictMeasureTable(12, {
      "日程調整の下書き": 80,
      "…": 9,
      "日…": 18,
      "日程…": 27,
      "日程調…": 36,
      "日程調整…": 45,
      "日程調整の…": 54,
      "日程調整の下…": 63,
      "日程調整の下書…": 72,
    });
    const taskTruncated = renderFixtureTask({
      name: "日程調整の下書き",
      progress: 0,
      confidence: "tentative",
    });
    const { container, rerender } = renderFixtureTaskBar({
      task: taskTruncated,
      dragWidth: 79,
      barHeight: 22,
    });
    const wrap = barGroupWrap(container, 0);
    const inside = directChildTexts(wrap)[0]!;
    expect(inside.getAttribute("data-konva-text")).toBe("日程調整の下…");
    expect(inside.getAttribute("data-konva-text")).not.toBe("日程調整の下書き");
    const knockout = directChildRects(wrap)[1]!;
    expect(knockout.getAttribute("data-konva-x")).toBe("4");
    expect(knockout.getAttribute("data-konva-y")).toBe("3");
    expect(knockout.getAttribute("data-konva-width")).toBe("67");
    expect(knockout.getAttribute("data-konva-height")).toBe("16");
    expect(knockout.getAttribute("data-konva-fill")).toBe("#DEE3FB");

    const { Stage, Layer } = createReactKonvaDomMock();
    rerender(
      <Stage>
        <Layer>
          <TimelineTaskBar
            task={{ ...taskTruncated, confidence: "committed" }}
            y={RENDER_ROW_Y}
            rowHeight={ROW_HEIGHT}
            barHeight={22}
            pxPerDay={PX_PER_DAY}
            dateToX={dateToX}
            exceeded={[]}
            selected={false}
            selectedTaskIds={new Set()}
            linkMode={false}
            linkTarget={false}
            onLinkBarPointerDown={vi.fn()}
            allowResizeEdges={true}
            onSelect={vi.fn()}
            onOpenEdit={vi.fn()}
            onContextMenu={vi.fn()}
            onMoveTask={vi.fn()}
            onResizeStart={vi.fn()}
            onResizeEnd={vi.fn()}
            onDragGeometry={vi.fn()}
            onBeginPan={vi.fn()}
            panScrollArmed={false}
            onDragMoved={vi.fn()}
            registerDragCancel={vi.fn()}
            chart={chart}
            today={TODAY}
            statuses={BUILTIN_STATUS_ITEMS}
            memberCatalog={null}
            colorScheme="light"
            tier="day"
            dragWidth={79}
          />
        </Layer>
      </Stage>,
    );
    const wrapCommitted = barGroupWrap(container, 0);
    expect(directChildTexts(wrapCommitted)[0]!.getAttribute("data-konva-text")).toBe(
      "日程調整の下…",
    );
    const knockoutCommitted = directChildRects(wrapCommitted).find(
      (el) => el.getAttribute("data-konva-width") === "67",
    );
    expect(knockoutCommitted).toBeUndefined();
  });

  // feature: VIEW-12
  it("keeps the 2px pad floor on a 14px tentative bar", () => {
    installStrictMeasureTable(10, { "短い名": 28 });
    const { container } = renderFixtureTaskBar({
      task: renderFixtureTask({
        name: "短い名",
        progress: 0,
        confidence: "tentative",
      }),
      dragWidth: 88,
      barHeight: 14,
    });
    const knockout = directChildRects(barGroupWrap(container, 0))[1]!;
    expect(knockout.getAttribute("data-konva-x")).toBe("4");
    expect(knockout.getAttribute("data-konva-y")).toBe("0");
    expect(knockout.getAttribute("data-konva-width")).toBe("32");
    expect(knockout.getAttribute("data-konva-height")).toBe("14");
  });

  // feature: VIEW-12
  it("omits the knockout when the same tentative bar has no inside label", () => {
    installStrictMeasureTable(13, { "要件整理 25%": 48 });
    const taskKnockout = renderFixtureTask({
      name: "要件整理",
      progress: 25,
      confidence: "tentative",
    });
    const { Stage, Layer } = createReactKonvaDomMock();
    const baseBarProps: Parameters<typeof TimelineTaskBar>[0] = {
      task: taskKnockout,
      y: RENDER_ROW_Y,
      rowHeight: ROW_HEIGHT,
      barHeight: 23,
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
      dragWidth: 96,
    };

    const { container, rerender } = render(
      <Stage>
        <Layer>
          <TimelineTaskBar {...baseBarProps} />
        </Layer>
      </Stage>,
    );
    const tentativeWrap = barGroupWrap(container, 0);
    expect(directChildRects(tentativeWrap)[1]!.getAttribute("data-konva-width")).toBe(
      "52",
    );

    rerender(
      <Stage>
        <Layer>
          <TimelineTaskBar {...baseBarProps} tier="month" />
        </Layer>
      </Stage>,
    );
    const monthWrap = barGroupWrap(container, 0);
    expect(
      directChildTexts(monthWrap).some((el) => el.getAttribute("data-konva-x") === "6"),
    ).toBe(false);
    expect(
      directChildRects(monthWrap).some(
        (el) => el.getAttribute("data-konva-width") === "52",
      ),
    ).toBe(false);
    expect(directChildNodes(monthWrap, "Text").length).toBe(1);

    rerender(
      <Stage>
        <Layer>
          <TimelineTaskBar {...baseBarProps} tier="day" dragWidth={30} />
        </Layer>
      </Stage>,
    );
    const narrowWrap = barGroupWrap(container, 0);
    expect(
      directChildTexts(narrowWrap).some((el) => el.getAttribute("data-konva-x") === "6"),
    ).toBe(false);
    expect(
      directChildRects(narrowWrap).some(
        (el) => el.getAttribute("data-konva-width") === "52",
      ),
    ).toBe(false);
    const outside = directChildTexts(narrowWrap);
    expect(outside.length).toBe(1);
    const outsideNode = (outside[0] as KonvaMockDomElement).konvaMockNode;
    expect(outsideNode).toBeDefined();
    expect(outsideNode!.x()).toBe(34);
  });
});
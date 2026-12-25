// @vitest-environment jsdom
import { render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { taskBarChartLabelStrings } from "../../model/connections";
import { BUILTIN_STATUS_ITEMS } from "../../model/statusCatalog";
import { barColors } from "../../model/timeline";
import {
  layoutTaskBarInsideLabel,
  type TaskBarInsideLabelKnockout,
} from "../../model/taskBarInsideLabelLayout";
import { paletteFor, type ResolvedColorScheme } from "../../model/palette";
import type { Task } from "../../model/types";
import { createReactKonvaDomMock } from "../../test/reactKonvaDomMock";
import { TimelineTaskBar } from "./TimelineTaskBar";

const { Stage, Layer } = createReactKonvaDomMock();

vi.mock("react-konva", async () => {
  const { createReactKonvaDomMock: factory } = await import("../../test/reactKonvaDomMock");
  return factory();
});

function stableMeasure(text: string, fontSize: number): number {
  void fontSize;
  return [...text].length * 10;
}

vi.mock("../../model/taskBarInsideLabelLayout", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("../../model/taskBarInsideLabelLayout")>();
  return {
    ...actual,
    measureChartLabelWidth: (text: string, fontSize: number) =>
      stableMeasure(text, fontSize),
  };
});

const timelineOrigin = Date.UTC(2026, 3, 1);
const pxPerDay = 40;
const barHeight = 20;
const rowHeight = 32;

function dateToX(d: Date): number {
  return ((d.getTime() - timelineOrigin) / 86400000) * pxPerDay;
}

function baseTask(overrides: Partial<Task> = {}): Task {
  return {
    id: "task-1",
    name: "設計",
    start: "2026-04-01",
    end: "2026-04-03",
    assigneeIds: [],
    status: "not-started",
    progress: 0,
    confidence: "tentative",
    predecessors: [],
    milestoneId: null,
    ...overrides,
  };
}

function renderTaskBar(
  task: Task,
  options: {
    colorScheme?: ResolvedColorScheme;
    tier?: "day" | "week" | "month";
    pxPerDay?: number;
  } = {},
) {
  const scheme = options.colorScheme ?? "light";
  const tier = options.tier ?? "day";
  const ppd = options.pxPerDay ?? pxPerDay;
  const dateToXLocal = (d: Date) =>
    ((d.getTime() - timelineOrigin) / 86400000) * ppd;

  return render(
    <Stage>
      <Layer>
        <TimelineTaskBar
          task={task}
          y={0}
          rowHeight={rowHeight}
          barHeight={barHeight}
          pxPerDay={ppd}
          dateToX={dateToXLocal}
          exceeded={[]}
          selected={false}
          selectedTaskIds={new Set()}
          linkMode={false}
          linkTarget={false}
          onLinkBarPointerDown={vi.fn()}
          allowResizeEdges={false}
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
          chart={paletteFor(scheme).chart}
          today="2026-03-15"
          statuses={BUILTIN_STATUS_ITEMS}
          memberCatalog={null}
          colorScheme={scheme}
          tier={tier}
        />
      </Layer>
    </Stage>,
  );
}

function expectedKnockout(
  task: Task,
  barWidth: number,
  assigneeLabel = "",
): TaskBarInsideLabelKnockout | null {
  const { inside } = taskBarChartLabelStrings(task, barWidth, "day", assigneeLabel);
  return layoutTaskBarInsideLabel({
    insideText: inside,
    barWidth,
    barHeight,
    tentative: task.confidence === "tentative",
    measureWidth: stableMeasure,
  }).knockout;
}

function barWidthForTask(task: Task, ppd = pxPerDay): number {
  const startX = dateToX(new Date(Date.UTC(2026, 3, 1)));
  const endDate = task.end;
  const [y, m, d] = endDate.split("-").map(Number) as [number, number, number];
  const exclusiveEnd = new Date(Date.UTC(y, m - 1, d + 1));
  const endX = ((exclusiveEnd.getTime() - timelineOrigin) / 86400000) * ppd;
  return Math.max(ppd, endX - startX);
}

function findKnockoutRect(
  container: HTMLElement,
  knockout: TaskBarInsideLabelKnockout,
  fill: string,
): Element | undefined {
  return [...container.querySelectorAll('[data-konva-node="Rect"]')].find((node) => {
    if (!(node instanceof HTMLElement)) return false;
    return (
      node.getAttribute("data-konva-x") === String(knockout.x) &&
      node.getAttribute("data-konva-y") === String(knockout.y) &&
      node.getAttribute("data-konva-width") === String(knockout.width) &&
      node.getAttribute("data-konva-height") === String(knockout.height) &&
      node.getAttribute("data-konva-fill") === fill
    );
  });
}

function expectKnockoutRendered(
  container: HTMLElement,
  task: Task,
  scheme: ResolvedColorScheme,
  barWidth: number,
): void {
  const knockout = expectedKnockout(task, barWidth);
  expect(knockout).not.toBeNull();
  const colors = barColors(task, "2026-03-15", scheme, BUILTIN_STATUS_ITEMS);
  const rect = findKnockoutRect(container, knockout!, colors.bg);
  expect(rect).toBeDefined();
}

function expectNoKnockout(container: HTMLElement, task: Task, barWidth: number): void {
  const knockout = expectedKnockout(task, barWidth);
  if (knockout == null) {
    const rects = [...container.querySelectorAll('[data-konva-node="Rect"]')].filter(
      (node) =>
        node instanceof HTMLElement &&
        node.getAttribute("data-konva-fill") ===
          barColors(task, "2026-03-15", "light", BUILTIN_STATUS_ITEMS).bg &&
        node.getAttribute("data-konva-width") !== String(barWidth),
    );
    expect(rects).toHaveLength(0);
    return;
  }
  const colors = barColors(task, "2026-03-15", "light", BUILTIN_STATUS_ITEMS);
  expect(findKnockoutRect(container, knockout, colors.bg)).toBeUndefined();
}

describe("TimelineTaskBar knockout", () => {
  it("draws a background knockout behind a tentative inside label", () => {
    const task = baseTask();
    const barWidth = barWidthForTask(task);
    expect(barWidth).toBeGreaterThanOrEqual(72);

    const { container } = renderTaskBar(task);
    expectKnockoutRendered(container, task, "light", barWidth);

    const knockout = expectedKnockout(task, barWidth)!;
    const colors = barColors(task, "2026-03-15", "light", BUILTIN_STATUS_ITEMS);
    const rect = findKnockoutRect(container, knockout, colors.bg);
    expect(rect?.getAttribute("data-konva-fill")).toBe(colors.bg);
  });

  it("does not draw a knockout on a committed bar", () => {
    const task = baseTask();
    const barWidth = barWidthForTask(task);
    const { container, rerender } = renderTaskBar(task);
    expectKnockoutRendered(container, task, "light", barWidth);

    const committed = baseTask({ confidence: "committed" });
    const scheme = "light" as const;
    rerender(
      <Stage>
        <Layer>
          <TimelineTaskBar
            task={committed}
            y={0}
            rowHeight={rowHeight}
            barHeight={barHeight}
            pxPerDay={pxPerDay}
            dateToX={dateToX}
            exceeded={[]}
            selected={false}
            selectedTaskIds={new Set()}
            linkMode={false}
            linkTarget={false}
            onLinkBarPointerDown={vi.fn()}
            allowResizeEdges={false}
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
            chart={paletteFor(scheme).chart}
            today="2026-03-15"
            statuses={BUILTIN_STATUS_ITEMS}
            memberCatalog={null}
            colorScheme={scheme}
            tier="day"
          />
        </Layer>
      </Stage>,
    );
    expectNoKnockout(container, committed, barWidth);
    expect(
      [...container.querySelectorAll('[data-konva-node="Text"]')].some(
        (node) => node.getAttribute("data-konva-text") === "設計",
      ),
    ).toBe(true);
  });

  it("does not draw a knockout when the name is outside the bar", () => {
    const task = baseTask();
    const wideWidth = barWidthForTask(task);
    const { container, rerender } = renderTaskBar(task);
    expectKnockoutRendered(container, task, "light", wideWidth);

    const narrowTask = baseTask({ end: "2026-04-01" });
    const narrowWidth = barWidthForTask(narrowTask);
    expect(narrowWidth).toBeLessThan(72);

    const scheme = "light" as const;
    const narrowPpd = pxPerDay;
    rerender(
      <Stage>
        <Layer>
          <TimelineTaskBar
            task={narrowTask}
            y={0}
            rowHeight={rowHeight}
            barHeight={barHeight}
            pxPerDay={narrowPpd}
            dateToX={dateToX}
            exceeded={[]}
            selected={false}
            selectedTaskIds={new Set()}
            linkMode={false}
            linkTarget={false}
            onLinkBarPointerDown={vi.fn()}
            allowResizeEdges={false}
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
            chart={paletteFor(scheme).chart}
            today="2026-03-15"
            statuses={BUILTIN_STATUS_ITEMS}
            memberCatalog={null}
            colorScheme={scheme}
            tier="day"
          />
        </Layer>
      </Stage>,
    );
    expectNoKnockout(container, narrowTask, narrowWidth);
  });

  it("uses the scheme bar background for the tentative label knockout in light and dark", () => {
    const task = baseTask();
    const barWidth = barWidthForTask(task);

    for (const scheme of ["light", "dark"] as const) {
      const { container, unmount } = renderTaskBar(task, { colorScheme: scheme });
      const colors = barColors(task, "2026-03-15", scheme, BUILTIN_STATUS_ITEMS);
      const knockout = expectedKnockout(task, barWidth)!;
      const rect = findKnockoutRect(container, knockout, colors.bg);
      expect(rect?.getAttribute("data-konva-fill")).toBe(colors.bg);
      unmount();
    }
  });
});
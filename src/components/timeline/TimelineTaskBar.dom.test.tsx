// @vitest-environment jsdom
import { render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { BUILTIN_STATUS_ITEMS } from "../../model/statusCatalog";
import { barColors } from "../../model/timeline";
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

const SHORT_NAME_KNOCKOUT = { x: 4, y: 2.5, width: 24, height: 15 };
const PROGRESS_INSIDE_KNOCKOUT = { x: 4, y: 2.5, width: 64, height: 15 };
const ELLIPSIS_NAME_KNOCKOUT = { x: 4, y: 2.5, width: 64, height: 15 };

type KnockoutRect = {
  x: number;
  y: number;
  width: number;
  height: number;
};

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

function timelineTaskBarProps(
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

  return {
    task,
    y: 0,
    rowHeight,
    barHeight,
    pxPerDay: ppd,
    dateToX: dateToXLocal,
    exceeded: [],
    selected: false,
    selectedTaskIds: new Set<string>(),
    linkMode: false,
    linkTarget: false,
    onLinkBarPointerDown: vi.fn(),
    allowResizeEdges: false,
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
    chart: paletteFor(scheme).chart,
    today: "2026-03-15",
    statuses: BUILTIN_STATUS_ITEMS,
    memberCatalog: null,
    colorScheme: scheme,
    tier,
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
  const props = timelineTaskBarProps(task, options);
  return render(
    <Stage>
      <Layer>
        <TimelineTaskBar {...props} />
      </Layer>
    </Stage>,
  );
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
  knockout: KnockoutRect,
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
  knockout: KnockoutRect = SHORT_NAME_KNOCKOUT,
): void {
  const colors = barColors(task, "2026-03-15", scheme, BUILTIN_STATUS_ITEMS);
  const rect = findKnockoutRect(container, knockout, colors.bg);
  expect(rect).toBeDefined();
}

function expectNoKnockoutAtLiteral(
  container: HTMLElement,
  task: Task,
  knockout: KnockoutRect = SHORT_NAME_KNOCKOUT,
  scheme: ResolvedColorScheme = "light",
): void {
  const colors = barColors(task, "2026-03-15", scheme, BUILTIN_STATUS_ITEMS);
  expect(findKnockoutRect(container, knockout, colors.bg)).toBeUndefined();
}

function taskBarGroupChildren(container: HTMLElement): HTMLElement[] {
  const layer = container.querySelector('[data-konva-node="Layer"]');
  const group = layer?.querySelector('[data-konva-node="Group"]');
  return [...(group?.children ?? [])].filter(
    (node): node is HTMLElement => node instanceof HTMLElement,
  );
}

function rectWidth(node: HTMLElement): number {
  return Number(node.getAttribute("data-konva-width"));
}

function isBarBodyRect(node: HTMLElement, barWidth: number): boolean {
  return (
    node.getAttribute("data-konva-node") === "Rect" &&
    rectWidth(node) === barWidth &&
    node.getAttribute("data-konva-height") === String(barHeight) &&
    !node.hasAttribute("data-konva-x")
  );
}

describe("TimelineTaskBar knockout", () => {
  it("draws a background knockout behind a tentative inside label", () => {
    const task = baseTask();
    const barWidth = barWidthForTask(task);
    expect(barWidth).toBeGreaterThanOrEqual(72);

    const { container } = renderTaskBar(task);
    expectKnockoutRendered(container, task, "light", SHORT_NAME_KNOCKOUT);

    const colors = barColors(task, "2026-03-15", "light", BUILTIN_STATUS_ITEMS);
    const rect = findKnockoutRect(container, SHORT_NAME_KNOCKOUT, colors.bg);
    expect(rect?.getAttribute("data-konva-fill")).toBe(colors.bg);
    expect(rect?.getAttribute("data-konva-x")).toBe("4");
    expect(rect?.getAttribute("data-konva-y")).toBe("2.5");
    expect(rect?.getAttribute("data-konva-width")).toBe("24");
    expect(rect?.getAttribute("data-konva-height")).toBe("15");
  });

  it("ellipsizes a long inside label with … and sizes the knockout to the drawn width", () => {
    const longName = "あいうえおかきくけこさしすせそ";
    const task = baseTask({ name: longName, end: "2026-04-02" });
    const barWidth = barWidthForTask(task);
    expect(barWidth).toBe(80);

    const { container } = renderTaskBar(task);
    const colors = barColors(task, "2026-03-15", "light", BUILTIN_STATUS_ITEMS);
    const rect = findKnockoutRect(container, ELLIPSIS_NAME_KNOCKOUT, colors.bg);
    expect(rect).toBeDefined();

    const insideText = [...container.querySelectorAll('[data-konva-node="Text"]')].find(
      (node) => node.getAttribute("data-konva-text") === "あいうえお…",
    );
    expect(insideText).toBeDefined();
  });

  it("draws hatch, knockout, progress, border, then the inside name", () => {
    const task = baseTask({ progress: 50 });
    const barWidth = barWidthForTask(task);
    const progressWidth = barWidth * (task.progress / 100);

    const { container } = renderTaskBar(task);

    const children = taskBarGroupChildren(container);

    const hatchIndex = children.findIndex((node) => isBarBodyRect(node, barWidth));
    const knockoutIndex = children.findIndex(
      (node) =>
        node.getAttribute("data-konva-node") === "Rect" &&
        node.getAttribute("data-konva-x") === String(PROGRESS_INSIDE_KNOCKOUT.x) &&
        node.getAttribute("data-konva-width") === String(PROGRESS_INSIDE_KNOCKOUT.width),
    );
    const progressIndex = children.findIndex(
      (node) =>
        node.getAttribute("data-konva-node") === "Rect" && rectWidth(node) === progressWidth,
    );
    const borderIndex = children.findIndex(
      (node, index) =>
        index > progressIndex &&
        node.getAttribute("data-konva-node") === "Rect" &&
        isBarBodyRect(node, barWidth) &&
        !node.hasAttribute("data-konva-fill"),
    );
    const nameIndex = children.findIndex(
      (node) =>
        node.getAttribute("data-konva-node") === "Text" &&
        node.getAttribute("data-konva-text") === "設計 50%",
    );

    expect(hatchIndex).toBeGreaterThanOrEqual(0);
    expect(knockoutIndex).toBeGreaterThan(hatchIndex);
    expect(progressIndex).toBeGreaterThan(knockoutIndex);
    expect(borderIndex).toBeGreaterThan(progressIndex);
    expect(nameIndex).toBeGreaterThan(borderIndex);
    expect(knockoutIndex).toBeLessThan(nameIndex);
  });

  it("does not draw a knockout in month view", () => {
    const task = baseTask();
    const barWidth = barWidthForTask(task);

    const { container, rerender } = renderTaskBar(task, { tier: "day" });
    expectKnockoutRendered(container, task, "light", SHORT_NAME_KNOCKOUT);

    const monthProps = timelineTaskBarProps(task, { tier: "month" });
    rerender(
      <Stage>
        <Layer>
          <TimelineTaskBar {...monthProps} />
        </Layer>
      </Stage>,
    );

    expectNoKnockoutAtLiteral(container, task, SHORT_NAME_KNOCKOUT);
    const outsideLabel = [...container.querySelectorAll('[data-konva-node="Text"]')].find(
      (node) => node.getAttribute("data-konva-x") === String(barWidth + 4),
    );
    expect(outsideLabel).toBeDefined();
    expect(outsideLabel?.getAttribute("data-konva-text")).toContain("設計");
    expect(
      [...container.querySelectorAll('[data-konva-node="Text"]')].some(
        (node) =>
          node.getAttribute("data-konva-text") === "設計" &&
          node.getAttribute("data-konva-x") === "6",
      ),
    ).toBe(false);
  });

  it("does not draw a knockout on a committed bar", () => {
    const task = baseTask();
    const { container, rerender } = renderTaskBar(task);
    expectKnockoutRendered(container, task, "light", SHORT_NAME_KNOCKOUT);

    const committed = baseTask({ confidence: "committed" });
    const committedProps = timelineTaskBarProps(committed, { tier: "day" });
    rerender(
      <Stage>
        <Layer>
          <TimelineTaskBar {...committedProps} />
        </Layer>
      </Stage>,
    );
    expectNoKnockoutAtLiteral(container, committed, SHORT_NAME_KNOCKOUT);
    expect(
      [...container.querySelectorAll('[data-konva-node="Text"]')].some(
        (node) => node.getAttribute("data-konva-text") === "設計",
      ),
    ).toBe(true);
  });

  it("does not draw a knockout when the name is outside the bar", () => {
    const task = baseTask();
    const { container, rerender } = renderTaskBar(task);
    expectKnockoutRendered(container, task, "light", SHORT_NAME_KNOCKOUT);

    const narrowTask = baseTask({ end: "2026-04-01" });
    const narrowWidth = barWidthForTask(narrowTask);
    expect(narrowWidth).toBeLessThan(72);

    const narrowProps = timelineTaskBarProps(narrowTask, { tier: "day" });
    rerender(
      <Stage>
        <Layer>
          <TimelineTaskBar {...narrowProps} />
        </Layer>
      </Stage>,
    );
    expectNoKnockoutAtLiteral(container, narrowTask, SHORT_NAME_KNOCKOUT);
  });

  it("uses the scheme bar background for the tentative label knockout in light and dark", () => {
    const task = baseTask();

    for (const scheme of ["light", "dark"] as const) {
      const { container, unmount } = renderTaskBar(task, { colorScheme: scheme });
      const colors = barColors(task, "2026-03-15", scheme, BUILTIN_STATUS_ITEMS);
      const rect = findKnockoutRect(container, SHORT_NAME_KNOCKOUT, colors.bg);
      expect(rect?.getAttribute("data-konva-fill")).toBe(colors.bg);
      if (scheme === "light") {
        expect(colors.bg).toBe("#E2E6ED");
      } else {
        expect(colors.bg).toBe("#454b5c");
      }
      unmount();
    }
  });
});
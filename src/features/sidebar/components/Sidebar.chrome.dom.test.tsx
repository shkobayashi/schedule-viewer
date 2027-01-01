// @vitest-environment jsdom
import { act, fireEvent, within } from "@testing-library/react";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type {
  Category,
  ScheduleId,
} from "../../../core/schedule/types";
import type { VisibleRow } from "../../row/model/visibleRow";
import {
  CAT_ID,
  GROUP_ID,
  renderSidebar,
  task,
  taskRowByName,
} from "../../../test-support/sidebarDomTestHelpers";

const FIVE_TASK_IDS = [
  "a1111111-1111-4111-8111-111111111101",
  "b2222222-2222-4222-8222-222222222202",
  "c3333333-3333-4333-8333-333333333303",
  "d4444444-4444-4444-8444-444444444404",
  "e5555555-5555-4555-8555-555555555505",
] as const;
const VIRTUAL_CHROME = { rowHeight: 40, viewportHeight: 80 } as const;
const domRect = (top: number, height: number) =>
  ({ top, height, toJSON: () => ({}) }) as DOMRect;

function fiveTaskVirtualRows(): { rows: VisibleRow[]; categories: Category[] } {
  const names = ["A", "B", "C", "D", "E"] as const;
  const progresses = [11, 22, 33, 44, 55] as const;
  const tasks = names.map((name, index) =>
    task(FIVE_TASK_IDS[index]! as ScheduleId, name, { progress: progresses[index]! }),
  );
  const rows: VisibleRow[] = tasks.map((taskRow, index) => ({
    type: "task",
    task: taskRow,
    y: index * 40,
  }));
  const categories: Category[] = [
    { id: CAT_ID, name: "一覧", groups: [{ id: GROUP_ID, name: "塊", tasks }] },
  ];
  return { rows, categories };
}

function sidebarRowsLayer(container: HTMLElement): HTMLElement {
  const layer = container.querySelector(".sidebar-rows");
  expect(layer).not.toBeNull();
  return layer as HTMLElement;
}

function stubLabelOverflowMeasurement(clientWidth: number, scrollWidth: number): () => void {
  const clientDesc = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "clientWidth");
  const scrollDesc = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "scrollWidth");
  Object.defineProperty(HTMLElement.prototype, "clientWidth", {
    configurable: true,
    get(this: HTMLElement) {
      if (this.classList.contains("row-label")) return clientWidth;
      return clientDesc?.get?.call(this) ?? 0;
    },
  });
  Object.defineProperty(HTMLElement.prototype, "scrollWidth", {
    configurable: true,
    get(this: HTMLElement) {
      if (this.classList.contains("row-label-text")) return scrollWidth;
      return scrollDesc?.get?.call(this) ?? 0;
    },
  });
  return () => {
    if (clientDesc) Object.defineProperty(HTMLElement.prototype, "clientWidth", clientDesc);
    if (scrollDesc) Object.defineProperty(HTMLElement.prototype, "scrollWidth", scrollDesc);
  };
}

function dispatchWindowPointerMove(clientY: number, pointerId: number, clientX = 10): void {
  act(() =>
    window.dispatchEvent(
      new PointerEvent("pointermove", { bubbles: true, clientX, clientY, pointerId }),
    ),
  );
}
function dispatchWindowPointerUp(pointerId: number): void {
  act(() => window.dispatchEvent(new PointerEvent("pointerup", { bubbles: true, pointerId })));
}

describe("Sidebar chrome dom", () => {
  beforeAll(() => {
    const p = Element.prototype;
    if (typeof p.setPointerCapture !== "function") p.setPointerCapture = vi.fn();
    if (typeof p.hasPointerCapture !== "function") p.hasPointerCapture = vi.fn(() => false);
    if (typeof p.releasePointerCapture !== "function") p.releasePointerCapture = vi.fn();
  });

  beforeEach(() => {
    vi.restoreAllMocks();
    const plainHitTarget = document.createElement("span");
    document.elementFromPoint = vi.fn(() => plainHitTarget);
  });

  // feature: NAV-01
  // spec: NAV-01-SIDEBAR-VIRTUAL-DRAW
  it("keeps rows inside the virtualization window", () => {
    const { rows, categories } = fiveTaskVirtualRows();
    const { container } = renderSidebar({ rows, categories, ...VIRTUAL_CHROME, scrollY: 0 });
    taskRowByName(container, "A");
    taskRowByName(container, "B");
    taskRowByName(container, "C");
    taskRowByName(container, "D");
    expect(() => taskRowByName(container, "E")).toThrow(/task row missing/);
    const layer = sidebarRowsLayer(container);
    expect(layer.style.transform).toBe("translateY(0px)");
    expect(layer.style.height).toBe("200px");
  });

  // feature: NAV-01
  // spec: NAV-01-SIDEBAR-WHEEL
  it("calls onWheelRows for a wheel inside the list and ignores a wheel outside", () => {
    const onWheelRows = vi.fn();
    const { container } = renderSidebar({ onWheelRows });
    const sidebar = container.querySelector(".sidebar");
    const viewport = container.querySelector(".sidebar-viewport");
    expect(sidebar).not.toBeNull();
    expect(viewport).not.toBeNull();
    const sidebarEl = sidebar as HTMLElement;
    const viewportEl = viewport as HTMLElement;
    vi.spyOn(sidebarEl, "getBoundingClientRect").mockReturnValue({
      left: 40,
      right: 280,
      top: 24,
      bottom: 420,
      width: 240,
      height: 396,
      x: 40,
      y: 24,
      toJSON: () => ({}),
    });
    vi.spyOn(viewportEl, "getBoundingClientRect").mockReturnValue({
      left: 40,
      right: 280,
      top: 96,
      bottom: 360,
      width: 240,
      height: 264,
      x: 40,
      y: 96,
      toJSON: () => ({}),
    });

    fireEvent.wheel(sidebarEl, { clientX: 120, clientY: 180, deltaY: 48 });
    expect(onWheelRows).toHaveBeenCalledTimes(1);
    expect(onWheelRows.mock.calls[0]![0].deltaY).toBe(48);

    fireEvent.wheel(sidebarEl, { clientX: 12, clientY: 180, deltaY: 36 });
    expect(onWheelRows).toHaveBeenCalledTimes(1);
  });

  // feature: NAV-01
  // spec: NAV-01-SIDEBAR-VIRTUAL-DRAW
  it("drops the first row after scrolling past the margin", () => {
    const { rows, categories } = fiveTaskVirtualRows();
    const { container, rerenderSidebar } = renderSidebar({
      rows,
      categories,
      ...VIRTUAL_CHROME,
      scrollY: 0,
    });
    taskRowByName(container, "A");
    rerenderSidebar({ ...VIRTUAL_CHROME, scrollY: 120, rows });
    expect(() => taskRowByName(container, "A")).toThrow(/task row missing/);
    taskRowByName(container, "B");
    const layer = sidebarRowsLayer(container);
    expect(layer.style.transform).toBe("translateY(-120px)");
  });

  // feature: NAV-01
  // spec: NAV-01-SIDEBAR-VIRTUAL-DRAW
  it("translates the rows layer by scrollY in chart space", () => {
    const { rows, categories } = fiveTaskVirtualRows();
    const { container } = renderSidebar({
      rows,
      categories,
      ...VIRTUAL_CHROME,
      scrollY: 84,
    });
    const layer = sidebarRowsLayer(container);
    expect(layer.style.transform).toBe("translateY(-84px)");
  });

  // feature: NAV-05
  // spec: NAV-05-TRUNCATED-TITLE
  it("sets truncated name title only when the label overflows", () => {
    const restoreNarrow = stubLabelOverflowMeasurement(40, 20);
    try {
      const { container, unmount } = renderSidebar();
      const label = taskRowByName(container, "調査").querySelector(".row-label");
      expect(label).not.toBeNull();
      expect(label!.getAttribute("title")).toBeNull();
      unmount();
    } finally {
      restoreNarrow();
    }
    const restoreWide = stubLabelOverflowMeasurement(40, 80);
    try {
      const { container } = renderSidebar();
      const label = taskRowByName(container, "調査").querySelector(".row-label");
      expect(label).not.toBeNull();
      expect(label!.getAttribute("title")).toBe("調査");
    } finally {
      restoreWide();
    }
  });

  // feature: NAV-06
  // spec: NAV-06-SIDEBAR-WIDTH
  it("nudges width by 8 on arrow keys and ignores ctrl+arrow", () => {
    const { container, onSidebarWidthNudge, onSidebarWidthReset } = renderSidebar({
      preferredSidebarWidth: 260,
    });
    const separator = within(container).getByRole("separator", { name: "タスク一覧の幅" });
    expect(separator.getAttribute("aria-valuenow")).toBe("260");
    fireEvent.keyDown(separator, { key: "ArrowRight" });
    expect(onSidebarWidthNudge).toHaveBeenCalledTimes(1);
    expect(onSidebarWidthNudge).toHaveBeenCalledWith(8);
    fireEvent.keyDown(separator, { key: "ArrowRight", ctrlKey: true });
    expect(onSidebarWidthNudge).toHaveBeenCalledTimes(1);
    fireEvent.doubleClick(separator);
    expect(onSidebarWidthReset).toHaveBeenCalledTimes(1);
  });

  // feature: NAV-06
  // spec: NAV-06-SIDEBAR-WIDTH
  it("reports unscaled width after a drag longer than 2px", () => {
    const onSidebarWidthChange = vi.fn();
    const onSidebarWidthCommit = vi.fn();
    const { container } = renderSidebar({
      uiScale: 2,
      sidebarWidth: 260,
      onSidebarWidthChange,
      onSidebarWidthCommit,
    });
    const separator = within(container).getByRole("separator", { name: "タスク一覧の幅" });
    fireEvent.pointerDown(separator, { button: 0, clientX: 100, pointerId: 1 });
    fireEvent.pointerMove(separator, { clientX: 120, pointerId: 1 });
    expect(onSidebarWidthChange).toHaveBeenCalledWith(270);
    fireEvent.pointerUp(separator, { pointerId: 1 });
    expect(onSidebarWidthCommit).toHaveBeenCalledTimes(1);
    onSidebarWidthChange.mockClear();
    onSidebarWidthCommit.mockClear();
    fireEvent.pointerDown(separator, { button: 0, clientX: 100, pointerId: 2 });
    fireEvent.pointerMove(separator, { clientX: 102, pointerId: 2 });
    expect(onSidebarWidthChange).not.toHaveBeenCalled();
    fireEvent.pointerUp(separator, { pointerId: 2 });
    expect(onSidebarWidthCommit).not.toHaveBeenCalled();
  });

  // feature: EDIT-15
  // spec: EDIT-15-SIDEBAR-GHOST-DRAW
  it("shows a task drag ghost after moving more than 3px", () => {
    const { container } = renderSidebar({ rowHeight: 40, scrollY: 48 });
    const viewport = container.querySelector(".sidebar-viewport");
    expect(viewport).not.toBeNull();
    const viewportEl = viewport as HTMLElement;
    Object.defineProperty(viewportEl, "clientHeight", { configurable: true, value: 400 });
    vi.spyOn(viewportEl, "getBoundingClientRect").mockReturnValue({
      top: 120,
      height: 400,
      toJSON: () => ({}),
    } as DOMRect);
    const chosaRow = taskRowByName(container, "調査");
    vi.spyOn(chosaRow, "getBoundingClientRect").mockReturnValue(domRect(200, 40));
    expect(container.querySelector(".sidebar-drag-ghost")).toBeNull();
    const grip = within(chosaRow).getByRole("button", { name: "タスクを並べ替える" });
    fireEvent.pointerDown(grip, { button: 0, clientX: 10, clientY: 200, pointerId: 1 });
    dispatchWindowPointerMove(204, 1);
    const ghost = container.querySelector(".sidebar-drag-ghost");
    expect(ghost).not.toBeNull();
    const ghostEl = ghost as HTMLElement;
    expect(ghostEl.style.top).toBe("84px");
    expect(ghostEl.style.height).toBe("40px");
    expect(ghostEl.textContent).toContain("調査");
    dispatchWindowPointerUp(1);
    expect(container.querySelector(".sidebar-drag-ghost")).toBeNull();
  });
});
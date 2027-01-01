import { createRef, type ComponentProps, type RefObject } from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ScheduleDocument } from "../../../core/schedule/types";
import { loadRegressionSchedule } from "../../../test-support/searchErrorKeysFixtures";
import {
  SearchErrorKeysChrome,
  type SearchErrorKeysHandle,
} from "../../../test-support/searchErrorKeysHarness";

class ResizeObserverStub {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
}
globalThis.ResizeObserver = ResizeObserverStub;

vi.mock("@tauri-apps/api/core", () => ({
  isTauri: () => false,
  invoke: vi.fn(),
}));

vi.mock("@tauri-apps/api/window", () => ({
  getCurrentWindow: () => ({ close: vi.fn() }),
}));

vi.mock("@tauri-apps/api/app", () => ({
  getVersion: async () => "1.12.1",
}));

const DESIGN = "e1000001-0000-4000-8000-000000000002";

function mount(
  props: ComponentProps<typeof SearchErrorKeysChrome>,
): RefObject<SearchErrorKeysHandle | null> {
  const ref = createRef<SearchErrorKeysHandle>();
  render(<SearchErrorKeysChrome ref={ref} {...props} />);
  return ref;
}

function rowLabels(): string[] {
  return within(screen.getByRole("list", { name: "見えている行" }))
    .getAllByRole("listitem")
    .map((item) => item.textContent ?? "");
}

function selection(): string {
  return screen.getByTestId("selection").textContent ?? "";
}

function clickTask(id: string): void {
  const row = document.querySelector(`[data-task-id="${id}"]`);
  if (!(row instanceof HTMLElement)) {
    throw new Error(`タスク行がありません: ${id}`);
  }
  fireEvent.click(row);
}

function openFilter(): void {
  const button = screen.getByRole("button", { name: /^絞り込み/ });
  if (button.getAttribute("aria-expanded") !== "true") {
    fireEvent.click(button);
  }
}

function clone(document: ScheduleDocument): ScheduleDocument {
  return structuredClone(document);
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 3, 15, 12, 0, 0));
  document.documentElement.style.setProperty("--s", "1");
  Object.defineProperty(window, "innerHeight", {
    configurable: true,
    value: 800,
  });
  Element.prototype.scrollIntoView = () => undefined;
});

afterEach(() => {
  vi.useRealTimers();
});

describe("milestone band filter", () => {
  // feature: FILTER-11, FILTER-13
  // spec: FILTER-11-UI-TOGGLE FILTER-13-MARK-PANEL
  it("hides milestone bands and marks from the panel and the menu", () => {
    const scheduleDocument = clone(loadRegressionSchedule("smoke.schedule.json"));
    scheduleDocument.milestoneGroups.push({
      id: "a1000001-0000-4000-8000-0000000000bb",
      name: "別の節目",
    });
    scheduleDocument.milestones.push({
      id: "b1000001-0000-4000-8000-0000000000bb",
      name: "第二",
      date: "2026-07-01",
      confidence: "committed",
      groupId: "a1000001-0000-4000-8000-0000000000bb",
    });
    mount({ scheduleDocument });
    clickTask(DESIGN);
    const selected = selection();
    openFilter();
    fireEvent.click(screen.getByRole("checkbox", { name: "節目" }));
    expect(screen.getByRole("button", { name: "帯の線: 節目を非表示" })).toBeInTheDocument();
    expect(screen.getAllByText("別の節目").length).toBeGreaterThan(0);
    expect(document.querySelector(".sidebar-milestones")).not.toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "帯の線: 節目を非表示" }));
    expect(screen.queryByRole("button", { name: "帯の線: 節目を非表示" })).not.toBeInTheDocument();
    const groups = [...document.querySelectorAll(".sidebar-milestones")];
    fireEvent.contextMenu(groups[0]);
    fireEvent.click(screen.getByRole("menuitem", { name: "この行だけ表示" }));
    expect(screen.getAllByRole("button", { name: /帯の線: .*を非表示/ }).length).toBeGreaterThan(0);
    fireEvent.contextMenu(document.querySelectorAll(".sidebar-milestones")[0]);
    expect(screen.queryByRole("menuitem", { name: "この行だけ表示" })).not.toBeInTheDocument();
    const beforeHide = document.querySelectorAll(".sidebar-milestones").length;
    fireEvent.click(screen.getByRole("menuitem", { name: "非表示" }));
    expect(document.querySelectorAll(".sidebar-milestones").length).toBeLessThan(beforeHide);
    expect(selection()).toBe(selected);
    openFilter();
    fireEvent.focus(screen.getByPlaceholderText("名前か日付で検索"));
    fireEvent.click(screen.getByRole("option", { name: /承認/ }));
    expect(screen.getByRole("button", { name: /帯の印: 承認/ })).toBeInTheDocument();
    expect(rowLabels()).toContain("設計");
  });
});
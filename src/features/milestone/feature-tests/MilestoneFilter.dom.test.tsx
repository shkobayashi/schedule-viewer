import { createRef, type ComponentProps, type RefObject } from "react";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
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

const SURVEY = "e1000001-0000-4000-8000-000000000001";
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

function press(target: EventTarget, init: KeyboardEventInit): KeyboardEvent {
  const event = new KeyboardEvent("keydown", {
    bubbles: true,
    cancelable: true,
    ...init,
  });
  act(() => {
    target.dispatchEvent(event);
  });
  return event;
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

describe("milestone filter", () => {
  // feature: FILTER-07
  // spec: FILTER-07-TASK-ROW-FILTER FILTER-07-SELECTION-CLEAR
  it("filters by milestone and keeps selection only for the same row", () => {
    mount({ scheduleDocument: loadRegressionSchedule("smoke.schedule.json") });
    clickTask(DESIGN);
    expect(selection()).toBe(DESIGN);
    openFilter();
    const milestone = screen.getByLabelText("マイルストン");
    fireEvent.focus(milestone);
    fireEvent.change(milestone, { target: { value: "承認" } });
    expect(rowLabels()).toContain("期限超過の作業");
    expect(selection()).toBe(DESIGN);
    fireEvent.click(screen.getByRole("option", { name: "承認（2026-05-01）" }));
    expect(rowLabels()).toContain("調査");
    expect(rowLabels()).not.toContain("設計");
    expect(selection()).toBe("");
    clickTask(SURVEY);
    fireEvent.focus(screen.getByLabelText("マイルストン"));
    fireEvent.click(screen.getByRole("option", { name: "承認（2026-05-01）" }));
    expect(selection()).toBe(SURVEY);
    fireEvent.focus(screen.getByLabelText("マイルストン"));
    fireEvent.click(screen.getByRole("option", { name: "なし" }));
    expect(rowLabels()).not.toContain("調査");
    expect(selection()).toBe("");
  });

  // feature: FILTER-07
  // spec: FILTER-07-ALL-NONE-LIST
  it("shows all and none only for an empty milestone query", () => {
    mount({ scheduleDocument: loadRegressionSchedule("smoke.schedule.json") });
    openFilter();
    const milestone = screen.getByLabelText("マイルストン");
    fireEvent.focus(milestone);
    const list = screen.getByRole("listbox");
    expect(within(list).getByRole("option", { name: "すべて" })).toBeInTheDocument();
    expect(within(list).getByRole("option", { name: "なし" })).toBeInTheDocument();
    fireEvent.change(milestone, { target: { value: "承認" } });
    expect(within(screen.getByRole("listbox")).queryByRole("option", { name: "すべて" })).not.toBeInTheDocument();
    expect(within(screen.getByRole("listbox")).queryByRole("option", { name: "なし" })).not.toBeInTheDocument();
    expect(screen.getByRole("option", { name: "承認（2026-05-01）" })).toBeInTheDocument();
    fireEvent.change(milestone, { target: { value: "APPROVAL" } });
    expect(screen.queryByRole("option", { name: "承認（2026-05-01）" })).not.toBeInTheDocument();
  });

  // feature: FILTER-07
  // spec: FILTER-07-CANDIDATE-LIMIT
  it("caps milestone candidates and keeps the overflow note outside the list", () => {
    const scheduleDocument = clone(loadRegressionSchedule("smoke.schedule.json"));
    const groupId = scheduleDocument.milestoneGroups[0].id;
    const longName = "とても長い節目の名前を折り返して欄の中に収める";
    scheduleDocument.milestones = Array.from({ length: 51 }, (_, index) => ({
      id: `b2000001-0000-4000-8000-${index.toString(16).padStart(12, "0")}`,
      name: index === 0 ? longName : `節目${index}`,
      date: "2026-05-01",
      confidence: "committed" as const,
      groupId,
    }));
    mount({ scheduleDocument });
    openFilter();
    fireEvent.focus(screen.getByLabelText("マイルストン"));
    const list = screen.getByRole("listbox");
    expect(within(list).getAllByRole("option")).toHaveLength(52);
    const note = screen.getByText("さらに絞り込んでください");
    expect(list.contains(note)).toBe(false);
    const longOption = screen.getByRole("option", { name: `${longName}（2026-05-01）` });
    expect(longOption.className).toContain("filter-panel-milestone-option");
    fireEvent.change(screen.getByLabelText("マイルストン"), {
      target: { value: "一致しない文字" },
    });
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
    expect(screen.getByText("一致するマイルストンがありません")).toBeInTheDocument();
  });

  // feature: FILTER-07
  // spec: FILTER-07-ESCAPE-RETYPE
  it("replaces a closed milestone label when typing again", () => {
    mount({ scheduleDocument: loadRegressionSchedule("smoke.schedule.json") });
    openFilter();
    const milestone = screen.getByLabelText("マイルストン");
    fireEvent.focus(milestone);
    press(milestone, { key: "Escape" });
    fireEvent.change(milestone, { target: { value: "承" } });
    expect(milestone).toHaveValue("承");
    expect(screen.getByRole("option", { name: "承認（2026-05-01）" })).toBeInTheDocument();
  });
});
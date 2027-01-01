import { createRef, type ComponentProps, type RefObject } from "react";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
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

describe("milestone delete key", () => {
  // feature: EDIT-07
  // spec: EDIT-07-DELETE-KEY-TASK-ONLY
  it("does not delete a milestone from the delete key", () => {
    mount({ scheduleDocument: loadRegressionSchedule("smoke.schedule.json") });
    press(window, { key: "Delete" });
    expect(screen.queryByRole("dialog", { name: "タスク削除" })).not.toBeInTheDocument();
    clickTask(DESIGN);
    expect(screen.getByRole("button", { name: "削除" })).toBeEnabled();
    press(window, { key: "Delete" });
    expect(screen.getByRole("dialog", { name: "タスク削除" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "キャンセル" }));
    expect(rowLabels()).toContain("設計");
    openFilter();
    expect(screen.getByRole("checkbox", { name: "節目" })).toBeChecked();
  });
});
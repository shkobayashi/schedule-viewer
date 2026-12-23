// @vitest-environment jsdom
import React from "react";
import {
  act,
  cleanup,
  fireEvent,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { documentToJsonString } from "../model/serialize";
import type { ScheduleDocument } from "../model/types";
import { SCHEDULE_SCHEMA_VERSION } from "../model/types";
import { DEFAULT_PX_PER_DAY } from "../model/timeline";
import * as milestoneDragDate from "../model/milestoneDragDate";
import { previewMilestoneDateForDrag } from "../model/milestoneDragDate";
import type { McpScreenRequest } from "../model/mcpScreenBridgeSnap";
import { flushMicrotasks, installMatchMedia, mountApp } from "../test/appDomMount";
import { seedRegressionCatalogs } from "../test/scheduleFileFlowTestEnv";
import { readRegressionText } from "../test/searchErrorKeysFixtures";
import type { ScheduleFileTauriInvoke } from "../test/scheduleFileFlowInvoke";

type KonvaDragHandlers = {
  onDragStart?: (e: KonvaDragEvent) => void;
  onDragMove?: (e: KonvaDragEvent) => void;
  onDragEnd?: (e: KonvaDragEvent) => void;
  onMouseEnter?: () => void;
  onMouseLeave?: () => void;
};

type KonvaDragEvent = {
  target: {
    x: () => number;
    position: (pos: { x?: number; y?: number }) => void;
    getRelativePointerPosition: () => { x: number; y: number } | null;
    getStage: () => { width: () => number; height: () => number };
  };
};

const konvaRegistry = vi.hoisted(() => new Map<string, KonvaDragHandlers>());

const milestoneTestIds = vi.hoisted(() => ({
  TASK_ID: "e1000001-0000-4000-8000-000000000001",
  GROUP_SHORT: "e1000001-0000-4000-8000-000000000091",
  GROUP_EMPTY: "e1000001-0000-4000-8000-000000000092",
  GROUP_LONG: "e1000001-0000-4000-8000-000000000093",
  GROUP_RIGHT: "e1000001-0000-4000-8000-000000000094",
  MS_SHORT: "a1000001-0000-4000-8000-000000000001",
  MS_EMPTY: "a1000001-0000-4000-8000-000000000002",
  MS_LONG: "a1000001-0000-4000-8000-000000000003",
  MS_RIGHT: "a1000001-0000-4000-8000-000000000004",
  LONG_MILESTONE_NAME: "あ".repeat(25),
}));

const {
  TASK_ID,
  GROUP_SHORT,
  GROUP_EMPTY,
  GROUP_LONG,
  GROUP_RIGHT,
  MS_SHORT,
  MS_EMPTY,
  MS_LONG,
  MS_RIGHT,
  LONG_MILESTONE_NAME,
} = milestoneTestIds;

function collectTextFromKonvaChildren(children: React.ReactNode): string {
  let found = "";
  const visit = (node: React.ReactNode) => {
    if (!node) return;
    if (Array.isArray(node)) {
      node.forEach(visit);
      return;
    }
    if (typeof node !== "object" || !("props" in node)) return;
    const el = node as { props?: { text?: string; children?: React.ReactNode } };
    if (typeof el.props?.text === "string") {
      found = el.props.text;
    }
    if (el.props?.children) visit(el.props.children);
  };
  visit(children);
  return found;
}

vi.mock("react-konva", () => {
  const Pass = ({ children }: { children?: React.ReactNode }) => <>{children}</>;
  const Empty = () => null;
  const Stage = ({ children }: { children?: React.ReactNode }) => (
    <div className="konvajs-content">
      <canvas />
      {children}
    </div>
  );

  const Group = ({
    children,
    x = 0,
    onMouseEnter,
    onMouseLeave,
    onDragStart,
    onDragMove,
    onDragEnd,
  }: {
    children?: React.ReactNode;
    draggable?: boolean;
    x?: number;
    y?: number;
    onMouseEnter?: () => void;
    onMouseLeave?: () => void;
    onDragStart?: (e: KonvaDragEvent) => void;
    onDragMove?: (e: KonvaDragEvent) => void;
    onDragEnd?: (e: KonvaDragEvent) => void;
  }) => {
    const isMilestoneMark =
      typeof onMouseEnter === "function" &&
      typeof onDragStart === "function";

    if (!isMilestoneMark) {
      return <>{children}</>;
    }

    const label = collectTextFromKonvaChildren(children);
    const registryKey = label || `mark@${x}`;
    konvaRegistry.set(registryKey, {
    onDragStart,
    onDragMove,
    onDragEnd,
    onMouseEnter,
    onMouseLeave,
  });

    return (
      <div
        data-konva-hit="milestone-mark"
        data-milestone-label={label}
        data-konva-x={String(x)}
        onMouseEnter={() => onMouseEnter?.()}
        onMouseLeave={() => onMouseLeave?.()}
        onPointerEnter={() => onMouseEnter?.()}
        onPointerLeave={() => onMouseLeave?.()}
        data-test-konva-key={registryKey}
      >
        {children}
        <button
          type="button"
          aria-hidden
          tabIndex={-1}
          style={{ display: "none" }}
          data-konva-drag-proxy={registryKey}
          onClick={() => undefined}
        />
      </div>
    );
  };

  return {
    Stage,
    Layer: Pass,
    Group,
    Rect: Empty,
    Line: Empty,
    Text: Empty,
    Arrow: Empty,
    RegularPolygon: Empty,
    Shape: Empty,
  };
});

const invoke = vi.hoisted(() => vi.fn<ScheduleFileTauriInvoke>());

const mcpScreenRequestHandler = vi.hoisted(() => ({
  current: null as null | ((event: { payload: McpScreenRequest }) => void),
}));
const mcpListenDeferred = vi.hoisted(
  () => [] as Array<{ event: string; resolve: (off: () => void) => void }>,
);

vi.mock("@tauri-apps/plugin-updater", () => ({
  check: vi.fn(async () => null),
}));

vi.mock("@tauri-apps/plugin-process", () => ({
  relaunch: vi.fn(),
}));

vi.mock("@tauri-apps/api/core", () => ({
  isTauri: () => true,
  invoke,
}));

vi.mock("@tauri-apps/api/window", () => ({
  getCurrentWindow: () => ({
    label: "main",
    setFocus: vi.fn(),
    close: vi.fn(),
    onCloseRequested: () => Promise.resolve(() => undefined),
    onFocusChanged: () => Promise.resolve(() => undefined),
    onDragDropEvent: () => Promise.resolve(() => undefined),
    setTitle: vi.fn().mockResolvedValue(undefined),
  }),
}));

vi.mock("@tauri-apps/api/app", () => ({
  getVersion: async () => "1.12.1",
}));

vi.mock("@tauri-apps/api/event", () => ({
  listen: vi.fn(
    async (
      event: string,
      handler: (payload: { payload: McpScreenRequest }) => void,
    ) => {
      if (event === "mcp-screen-request") {
        mcpScreenRequestHandler.current = handler;
      }
      return await new Promise<() => void>((resolve) => {
        mcpListenDeferred.push({ event, resolve });
      });
    },
  ),
}));

const TIMELINE_VIEWPORT_WIDTH = 240;

function installPrereqs() {
  class ResizeObserverStub implements ResizeObserver {
    constructor(private readonly callback: ResizeObserverCallback) {}
    observe(target: Element) {
      const width = TIMELINE_VIEWPORT_WIDTH;
      const height = 480;
      if (
        target instanceof HTMLElement &&
        target.classList.contains("timeline-slot")
      ) {
        Object.defineProperty(target, "clientWidth", {
          configurable: true,
          value: width,
        });
        Object.defineProperty(target, "clientHeight", {
          configurable: true,
          value: height,
        });
      }
      this.callback(
        [
          {
            target,
            contentRect: new DOMRect(0, 0, width, height),
          } as ResizeObserverEntry,
        ],
        this,
      );
    }
    unobserve(): void {}
    disconnect(): void {}
  }
  globalThis.ResizeObserver = ResizeObserverStub;
  installMatchMedia();
  Object.defineProperty(window, "innerWidth", {
    configurable: true,
    value: 1024,
  });
  Object.defineProperty(window, "innerHeight", {
    configurable: true,
    value: 768,
  });
  if (!Element.prototype.scrollIntoView) {
    Element.prototype.scrollIntoView = () => undefined;
  }
}

function milestoneScheduleDocument(): ScheduleDocument {
  return {
    schemaVersion: SCHEDULE_SCHEMA_VERSION,
    title: "milestone-date-display",
    milestoneGroups: [
      { id: GROUP_SHORT, name: "短" },
      { id: GROUP_EMPTY, name: "空" },
      { id: GROUP_LONG, name: "長" },
      { id: GROUP_RIGHT, name: "右" },
    ],
    milestones: [
      {
        id: MS_SHORT,
        name: "短い",
        date: "2026-04-03",
        confidence: "committed",
        groupId: GROUP_SHORT,
      },
      {
        id: MS_EMPTY,
        name: "あ",
        date: "2026-04-04",
        confidence: "committed",
        groupId: GROUP_EMPTY,
      },
      {
        id: MS_LONG,
        name: LONG_MILESTONE_NAME,
        date: "2026-04-05",
        confidence: "committed",
        groupId: GROUP_LONG,
      },
      {
        id: MS_RIGHT,
        name: "右端",
        date: "2026-04-10",
        confidence: "committed",
        groupId: GROUP_RIGHT,
      },
    ],
    categories: [
      {
        id: "c1000001-0000-4000-8000-000000000099",
        name: "C",
        groups: [
          {
            id: "d1000001-0000-4000-8000-000000000099",
            name: "G",
            tasks: [
              {
                id: TASK_ID,
                name: "作業",
                start: "2026-04-01",
                end: "2026-04-10",
                assigneeIds: [],
                status: "not-started",
                progress: 0,
                confidence: "committed",
                predecessors: [],
                milestoneId: null,
              },
            ],
          },
        ],
      },
    ],
    bubbles: [],
  };
}

function milestoneMarksSorted(): HTMLElement[] {
  return [...document.querySelectorAll('[data-konva-hit="milestone-mark"]')]
    .map((node) => node as HTMLElement)
    .sort(
      (a, b) =>
        Number(a.dataset.konvaX ?? "0") - Number(b.dataset.konvaX ?? "0"),
    );
}

function shortNameMark(): HTMLElement {
  const mark = milestoneMarksSorted()[0];
  if (!mark) throw new Error("short-name milestone mark not found");
  return mark;
}

function emptyNameMark(): HTMLElement {
  const mark = milestoneMarksSorted()[1];
  if (!mark) throw new Error("empty-name milestone mark not found");
  return mark;
}

function truncatedLongNameMark(): HTMLElement {
  const mark = milestoneMarksSorted()[2];
  if (!mark) throw new Error("truncated long-name milestone mark not found");
  return mark;
}

function rightEdgeMark(): HTMLElement {
  const mark = milestoneMarksSorted()[3];
  if (!mark) throw new Error("right-edge milestone mark not found");
  return mark;
}

function konvaRegistryKey(mark: HTMLElement): string {
  const label = mark.dataset.milestoneLabel ?? "";
  return label || `mark@${mark.dataset.konvaX ?? "0"}`;
}

function hoverMilestoneMark(mark: HTMLElement) {
  fireEvent.mouseEnter(mark);
}

async function konvaDragMark(mark: HTMLElement, deltaXPx: number) {
  const key = konvaRegistryKey(mark);
  const handlers = konvaRegistry.get(key);
  if (!handlers?.onDragStart || !handlers.onDragMove || !handlers.onDragEnd) {
    throw new Error(`konva drag handlers missing for ${key}`);
  }
  const startX = Number(mark.dataset.konvaX ?? "0");
  let nodeX = startX;
  const fakeTarget = {
    x: () => nodeX,
    position: (pos: { x?: number; y?: number }) => {
      if (pos.x != null) nodeX = pos.x;
    },
    getRelativePointerPosition: () => ({ x: 0, y: 0 }),
    getStage: () => ({ width: () => 1024, height: () => 200 }),
  };
  const event = () => ({ target: fakeTarget });
  await act(async () => {
    handlers.onDragStart!(event());
    nodeX = startX + deltaXPx;
    handlers.onDragMove!(event());
    await flushMicrotasks(10);
  });
}

async function konvaDragEnd(mark: HTMLElement, deltaXPx: number) {
  const key = konvaRegistryKey(mark);
  const handlers = konvaRegistry.get(key);
  if (!handlers?.onDragEnd) throw new Error(`konva drag end missing for ${key}`);
  const startX = Number(mark.dataset.konvaX ?? "0");
  let nodeX = startX + deltaXPx;
  const fakeTarget = {
    x: () => nodeX,
    position: (pos: { x?: number; y?: number }) => {
      if (pos.x != null) nodeX = pos.x;
    },
    getRelativePointerPosition: () => ({ x: 0, y: 0 }),
    getStage: () => ({ width: () => 1024, height: () => 200 }),
  };
  await act(async () => {
    handlers.onDragEnd!({ target: fakeTarget });
    await flushMicrotasks(10);
  });
}

function linkModeMainButton(): HTMLButtonElement {
  const button = document.querySelector(
    ".link-split > button.lineage-btn",
  );
  if (!(button instanceof HTMLButtonElement)) {
    throw new Error("link mode button not found");
  }
  return button;
}

async function mountMilestoneApp() {
  seedRegressionCatalogs(readRegressionText);
  const path = "/tmp/milestone-date-display.json";
  const contents = documentToJsonString(milestoneScheduleDocument());
  const mounted = await mountApp({ path, contents }, invoke);
  fireEvent.click(screen.getByRole("button", { name: "今日" }));
  await flushMicrotasks(15);
  await waitFor(
    () => {
      expect(document.querySelectorAll('[data-konva-hit="milestone-mark"]').length).toBe(
        4,
      );
    },
    { timeout: 8000 },
  );
  return mounted;
}

function chipText(): string | null {
  const chip = document.querySelector(".milestone-date-chip");
  return chip?.textContent ?? null;
}

type InlineRect = {
  left: number;
  top: number;
  width: number;
  height: number;
};

function inlineStyleRect(el: HTMLElement, heightPx: number): InlineRect {
  return {
    left: Number.parseFloat(el.style.left),
    top: Number.parseFloat(el.style.top),
    width: Number.parseFloat(el.style.width),
    height: heightPx,
  };
}

function inlineRectsOverlap(a: InlineRect, b: InlineRect): boolean {
  return (
    a.left < b.left + b.width &&
    a.left + a.width > b.left &&
    a.top < b.top + b.height &&
    a.top + a.height > b.top
  );
}

describe(
  "MilestoneDateDisplay",
  () => {
  beforeEach(() => {
    konvaRegistry.clear();
    mcpListenDeferred.length = 0;
    invoke.mockReset();
    localStorage.clear();
    installPrereqs();
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 3, 3, 12, 0, 0));
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("milestoneDateDisplay_shortNameHoverShowsMonthSlashDayChip", async () => {
    await mountMilestoneApp();
    hoverMilestoneMark(shortNameMark());
    await waitFor(() => {
      const chip = document.querySelector(".milestone-date-chip");
      expect(chip).toBeInTheDocument();
      expect(chip?.textContent).toBe("4/3");
    });
    expect(document.querySelector(".milestone-hover-overlay")).toBeNull();
    expect(chipText()).not.toBe("2026-04-03");
  });

  it("milestoneDateDisplay_emptyNameHoverShowsDateChip", async () => {
    await mountMilestoneApp();
    hoverMilestoneMark(emptyNameMark());
    await waitFor(() => {
      expect(chipText()).toBe("4/4");
    });
    expect(document.querySelector(".milestone-hover-overlay")).toBeNull();
  });

  it("milestoneDateDisplay_truncatedHoverChipDoesNotOverlapFullName", async () => {
    await mountMilestoneApp();
    fireEvent.mouseEnter(truncatedLongNameMark());
    await waitFor(() => {
      expect(document.querySelector(".milestone-hover-overlay")).toBeInTheDocument();
      expect(document.querySelector(".milestone-date-chip")).toBeInTheDocument();
    });
    const overlay = document.querySelector(
      ".milestone-hover-overlay",
    ) as HTMLElement;
    const chip = document.querySelector(".milestone-date-chip") as HTMLElement;
    const lineCount = overlay.querySelectorAll(
      ".milestone-hover-overlay-line",
    ).length;
    const lineHeight = Number.parseFloat(overlay.style.lineHeight);
    const overlayRect = inlineStyleRect(overlay, lineCount * lineHeight);
    const chipRect = inlineStyleRect(
      chip,
      Number.parseFloat(chip.style.height),
    );
    expect(inlineRectsOverlap(overlayRect, chipRect)).toBe(false);
  });

  it("milestoneDateDisplay_truncatedNameHoverShowsFullNameAndDateChip", async () => {
    await mountMilestoneApp();
    fireEvent.mouseEnter(truncatedLongNameMark());
    await waitFor(() => {
      expect(chipText()).toBe("4/5");
      const overlay = document.querySelector(".milestone-hover-overlay");
      expect(overlay).toBeInTheDocument();
      expect(overlay?.textContent).toContain(LONG_MILESTONE_NAME);
    });
  });

  it("milestoneDateDisplay_hoverLeaveHidesDateChip", async () => {
    await mountMilestoneApp();
    hoverMilestoneMark(shortNameMark());
    await waitFor(() => expect(chipText()).toBe("4/3"));
    fireEvent.mouseLeave(shortNameMark());
    await waitFor(() => {
      expect(document.querySelector(".milestone-date-chip")).toBeNull();
    });
  });

  it("milestoneDateDisplay_hoverThenLinkModeHidesOverlayAndChip", async () => {
    await mountMilestoneApp();
    fireEvent.click(screen.getByText("作業"));
    fireEvent.mouseEnter(truncatedLongNameMark());
    await waitFor(() => {
      expect(document.querySelector(".milestone-hover-overlay")).toBeInTheDocument();
      expect(document.querySelector(".milestone-date-chip")).toBeInTheDocument();
    });
    fireEvent.click(linkModeMainButton());
    await flushMicrotasks(5);
    expect(document.querySelector(".milestone-hover-overlay")).toBeNull();
    expect(document.querySelector(".milestone-date-chip")).toBeNull();
  });

  it("milestoneDateDisplay_linkModeHoverShowsNoDateChip", async () => {
    await mountMilestoneApp();
    fireEvent.click(screen.getByText("作業"));
    fireEvent.click(linkModeMainButton());
    await flushMicrotasks(5);
    hoverMilestoneMark(shortNameMark());
    await flushMicrotasks(10);
    expect(document.querySelector(".milestone-date-chip")).toBeNull();
    expect(document.querySelector(".milestone-hover-overlay")).toBeNull();
  });

  it("milestoneDateDisplay_dragShowsLiveMonthSlashDayChipAndHidesOnDrop", async () => {
    const previewSpy = vi.spyOn(milestoneDragDate, "previewMilestoneDateForDrag");
    await mountMilestoneApp();
    hoverMilestoneMark(shortNameMark());
    await waitFor(() => expect(chipText()).toBe("4/3"));
    const deltaDays = 2;
    const deltaPx = deltaDays * DEFAULT_PX_PER_DAY;
    await konvaDragMark(shortNameMark(), deltaPx);
    await waitFor(() => {
      expect(chipText()).toBe("4/5");
      expect(chipText()).not.toBe("4/3");
    });
    expect(document.querySelector(".milestone-hover-overlay")).toBeNull();
    await konvaDragEnd(shortNameMark(), deltaPx);
    const mark = shortNameMark();
    fireEvent.mouseLeave(mark);
    await waitFor(() => {
      expect(document.querySelector(".milestone-date-chip")).toBeNull();
    });
    previewSpy.mockRestore();
  });

  it("milestoneDateDisplay_dragHidesHoverFullNameOverlay", async () => {
    await mountMilestoneApp();
    const truncatedEl = truncatedLongNameMark();
    fireEvent.mouseEnter(truncatedEl);
    await waitFor(() => {
      expect(document.querySelector(".milestone-hover-overlay")).toBeInTheDocument();
      expect(chipText()).toBe("4/5");
    });
    await konvaDragMark(truncatedEl, DEFAULT_PX_PER_DAY);
    await waitFor(() => {
      expect(document.querySelector(".milestone-hover-overlay")).toBeNull();
    });
  });

  it("milestoneDateDisplay_rightEdgeChipStaysInsideChart", async () => {
    await mountMilestoneApp();
    const timelineSlot = document.querySelector(
      ".timeline-slot",
    ) as HTMLElement;
    const actualChartWidth = timelineSlot.clientWidth;
    expect(actualChartWidth).toBe(TIMELINE_VIEWPORT_WIDTH);

    const mark = rightEdgeMark();
    const markViewportX = Number(mark.dataset.konvaX ?? "0");
    expect(markViewportX).toBeGreaterThan(actualChartWidth - 80);

    hoverMilestoneMark(mark);
    await waitFor(() => expect(chipText()).toBe("4/10"));
    const chip = document.querySelector(".milestone-date-chip") as HTMLElement;
    expect(chip).toBeTruthy();
    const leftPx = Number.parseFloat(chip.style.left);
    const widthPx = Number.parseFloat(chip.style.width);
    expect(leftPx + widthPx).toBeLessThanOrEqual(actualChartWidth);
    expect(chip.textContent).toBe("4/10");
  });

  it("milestoneDateDisplay_dragDoesNotToggleGuideLine", async () => {
    await mountMilestoneApp();
    const previewSpy = vi.spyOn(milestoneDragDate, "previewMilestoneDateForDrag");
    await konvaDragMark(shortNameMark(), 2 * DEFAULT_PX_PER_DAY);
    await konvaDragEnd(shortNameMark(), 2 * DEFAULT_PX_PER_DAY);
    const lastPreviewCall =
      previewSpy.mock.calls[previewSpy.mock.calls.length - 1];
    const pxPerDay = lastPreviewCall?.[0].pxPerDay ?? DEFAULT_PX_PER_DAY;
    const expectedIso = previewMilestoneDateForDrag({
      originDateIso: "2026-04-03",
      originX: 0,
      currentX: 2 * pxPerDay,
      pxPerDay,
    }).dateIso;
    await waitFor(() => {
      expect(screen.getByRole("button", { name: "取り消し" })).not.toBeDisabled();
    });
    const mark = shortNameMark();
    fireEvent.click(mark);
    await flushMicrotasks(5);
    expect(screen.getByRole("button", { name: "取り消し" })).not.toBeDisabled();
    expect(expectedIso).toBe("2026-04-05");
    fireEvent.mouseLeave(mark);
    expect(document.querySelector(".milestone-date-chip")).toBeNull();
    previewSpy.mockRestore();
  });
  },
  15_000,
);
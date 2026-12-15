// @vitest-environment jsdom
import React, { useRef } from "react";
import {
  cleanup,
  fireEvent,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SPEECH_BUBBLE_DEFAULT_DX } from "../model/bubbles";
import { MCP_TOOL_SET_VIEW } from "../model/mcpToolNames";
import { documentToJsonString } from "../model/serialize";
import type { ScheduleDocument } from "../model/types";
import { SCHEDULE_SCHEMA_VERSION } from "../model/types";
import {
  dismissFirstRunIfPresent,
  expandSidebarUntilTask,
  flushMicrotasks,
  installMatchMedia,
  mountApp,
} from "../test/appDomMount";
import {
  CHART_BAR_BUBBLE,
  CHART_BAR_TASK_A,
  runMcpTool,
  scheduleJsonFilteredBarBubble,
  waitForMcpScreenBridgeReady,
  type McpScreenBridgeHarness,
} from "../test/chartBarBubblesAppHarness";
import {
  CHART_LINK_CONN_BUBBLE,
  CHART_LINK_PRED_BUBBLE,
  CHART_LINK_TASK_B,
  CHART_LINK_TASK_C,
  scheduleJsonFilteredConnectionBubble,
  scheduleJsonFilteredPredecessorBubble,
} from "../test/chartLinkBubblesAppHarness";
import {
  CHART_MS_BUBBLE,
  CHART_MS_TASK,
  scheduleJsonMilestoneBubble,
} from "../test/chartMilestoneBubblesAppHarness";
import { seedRegressionCatalogs } from "../test/scheduleFileFlowTestEnv";
import type { ScheduleFileTauriInvoke } from "../test/scheduleFileFlowInvoke";
import { readRegressionText } from "../test/searchErrorKeysFixtures";
import type { McpScreenRequest } from "../model/mcpScreenBridgeSnap";

const PRELOADED_BUBBLE_ID = "f1000001-0000-4000-8000-000000000099";
const TASK_DESIGN = "e1000001-0000-4000-8000-000000000002";

const CHART_BAR_EDIT_TYPED = "バー吹き出し追記";
const SIDEBAR_EDIT_TYPED = "既存の吹き出し追記";
const CHART_MS_EDIT_TYPED = "マイルストン吹き出し追記";
const CHART_LINK_PRED_EDIT_TYPED = "前後線吹き出し追記";
const CHART_LINK_CONN_EDIT_TYPED = "繋がり吹き出し追記";

const MILESTONE_GUIDE_CLICK_DELAY_MS = 400;

type KonvaHandler = (e: {
  cancelBubble: boolean;
  evt: PointerEvent;
  target: unknown;
}) => void;

const konvaTestState = vi.hoisted(() => ({
  stagePointer: { x: 0, y: 0 } as { x: number; y: number },
  stageOnClick: null as KonvaHandler | null,
  taskBarClicks: [] as KonvaHandler[],
  milestoneDiamondClick: null as KonvaHandler | null,
}));

function synthKonvaEvent(
  domEvt: PointerEvent,
  target: unknown,
  handler: KonvaHandler | null | undefined,
) {
  if (handler == null) return;
  const event = {
    cancelBubble: false,
    evt: domEvt,
    target,
  };
  handler(event);
}

vi.mock("react-konva", () => {
  const Pass = ({ children }: { children?: React.ReactNode }) => <>{children}</>;
  const Empty = () => null;

  const Stage = ({
    children,
    onClick,
  }: {
    children?: React.ReactNode;
    onClick?: KonvaHandler;
  }) => {
    const stageStubRef = useRef({
      getStage: () => stageStubRef.current,
      getPointerPosition: () => konvaTestState.stagePointer,
    });
    konvaTestState.stageOnClick = onClick ?? null;
    return (
      <div className="konvajs-content">
        <canvas data-listening="false" />
        <canvas
          data-listening="true"
          data-top-listening-canvas=""
          onPointerDown={(domEvt) => {
            if (!(domEvt.target instanceof HTMLCanvasElement)) return;
            const body = document.querySelector(".timeline-body");
            if (body instanceof HTMLElement) {
              const rect = body.getBoundingClientRect();
              konvaTestState.stagePointer = {
                x: domEvt.clientX - rect.left,
                y: domEvt.clientY - rect.top,
              };
            }
            synthKonvaEvent(
              domEvt as unknown as PointerEvent,
              stageStubRef.current,
              onClick,
            );
          }}
        />
        {children}
      </div>
    );
  };

  const Group = (
    props: React.PropsWithChildren<{
      name?: string;
      draggable?: boolean;
      onClick?: KonvaHandler;
      onTap?: KonvaHandler;
    }>,
  ) => {
    const { name, children, onClick, onTap, draggable } = props;
    if (onClick != null && name !== "task-bar" && draggable) {
      konvaTestState.milestoneDiamondClick = onClick;
    }
    if (name === "task-bar") {
      if (onClick != null) konvaTestState.taskBarClicks.push(onClick);
      return (
        <div
          data-konva-hit="task-bar"
          onPointerDown={(domEvt) => {
            const handler = onClick ?? onTap;
            synthKonvaEvent(domEvt as unknown as PointerEvent, domEvt.target, handler);
          }}
        >
          {children}
        </div>
      );
    }
    return <Pass>{children}</Pass>;
  };

  const Shape = ({
    listening,
    hitFunc,
  }: {
    listening?: boolean;
    hitFunc?: unknown;
  }) => {
    if (listening && hitFunc != null) {
      const parentClick = konvaTestState.milestoneDiamondClick;
      return (
        <div
          data-konva-hit="milestone-diamond"
          onPointerDown={(domEvt) => {
            synthKonvaEvent(domEvt as unknown as PointerEvent, domEvt.target, parentClick);
          }}
        />
      );
    }
    return null;
  };

  const Arrow = () => null;

  const Line = ({ dash }: { dash?: number[] }) => {
    if (dash != null) {
      return <div data-milestone-guide-line="" />;
    }
    return null;
  };

  return {
    Stage,
    Layer: Pass,
    Group,
    Rect: Empty,
    Line,
    Text: Empty,
    Arrow,
    RegularPolygon: Empty,
    Shape,
  };
});

const invoke = vi.hoisted(() => vi.fn<ScheduleFileTauriInvoke>());

const mcpScreenRequestHandler = vi.hoisted(() => ({
  current: null as null | ((event: { payload: McpScreenRequest }) => void),
}));

const mcpListenDeferred = vi.hoisted(
  () => [] as Array<{ event: string; resolve: (off: () => void) => void }>,
);

const mcpBridge = vi.hoisted(
  (): McpScreenBridgeHarness => ({
    mcpScreenRequestHandler,
    mcpListenDeferred,
  }),
);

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
    (
      event: string,
      handler: (payload: { payload: McpScreenRequest }) => void,
    ) =>
      new Promise<() => void>((resolve) => {
        if (event === "mcp-screen-request") {
          mcpScreenRequestHandler.current = handler;
        }
        mcpListenDeferred.push({ event, resolve });
      }),
  ),
}));

vi.mock("@tauri-apps/plugin-updater", () => ({
  check: vi.fn(async () => null),
}));

vi.mock("@tauri-apps/plugin-process", () => ({
  relaunch: vi.fn(),
}));

function installChromePrereqs() {
  class ResizeObserverStub implements ResizeObserver {
    constructor(private readonly callback: ResizeObserverCallback) {}
    observe(target: Element) {
      this.callback(
        [
          {
            target,
            contentRect: new DOMRect(0, 0, 1024, 480),
          } as ResizeObserverEntry,
        ],
        this,
      );
    }
    unobserve(): void {}
    disconnect(): void {}
  }
  globalThis.ResizeObserver = ResizeObserverStub;
  if (!Element.prototype.scrollIntoView) {
    Element.prototype.scrollIntoView = () => undefined;
  }
}

function resetKonvaTestState() {
  konvaTestState.stagePointer = { x: 0, y: 0 };
  konvaTestState.stageOnClick = null;
  konvaTestState.taskBarClicks.length = 0;
  konvaTestState.milestoneDiamondClick = null;
}

function topListeningCanvas(): HTMLCanvasElement {
  const canvases = document.querySelectorAll(
    ".timeline-body .konvajs-content canvas",
  );
  if (canvases.length < 2) {
    throw new Error("timeline listening canvas stack missing");
  }
  const top = canvases[1];
  if (!(top instanceof HTMLCanvasElement)) {
    throw new Error("top listening canvas missing");
  }
  if (top.getAttribute("data-listening") !== "true") {
    throw new Error("expected top listening canvas");
  }
  return top;
}

type AnchorDatum = { id: string; x: number; y: number; right: number };

function readTaskAnchors(): AnchorDatum[] {
  const timelineBody = document.querySelector(".timeline-body");
  if (!(timelineBody instanceof HTMLElement)) {
    throw new Error("timeline-body missing");
  }
  const raw = timelineBody.getAttribute("data-timeline-task-anchors");
  if (raw == null) {
    throw new Error("data-timeline-task-anchors missing");
  }
  const parsed: unknown = JSON.parse(raw);
  if (!Array.isArray(parsed) || parsed.length === 0) {
    throw new Error("anchor list empty");
  }
  return parsed as AnchorDatum[];
}

function mockTimelineBodyRect(timelineBody: HTMLElement): () => void {
  const rect = new DOMRect(280, 140, 960, 640);
  const spy = vi.spyOn(timelineBody, "getBoundingClientRect").mockReturnValue(rect);
  return () => spy.mockRestore();
}

function clientPointOnTaskBar(taskId: string): { clientX: number; clientY: number } {
  const timelineBody = document.querySelector(".timeline-body");
  if (!(timelineBody instanceof HTMLElement)) {
    throw new Error("timeline-body missing");
  }
  const restore = mockTimelineBodyRect(timelineBody);
  try {
    const anchor = readTaskAnchors().find((entry) => entry.id === taskId);
    if (anchor == null) {
      throw new Error(`anchor missing for task ${taskId}`);
    }
    const rect = timelineBody.getBoundingClientRect();
    const localX = (anchor.x + anchor.right) / 2;
    return {
      clientX: rect.left + localX,
      clientY: rect.top + anchor.y,
    };
  } finally {
    restore();
  }
}

function clientPointOnEmptyChart(): { clientX: number; clientY: number } {
  const timelineBody = document.querySelector(".timeline-body");
  if (!(timelineBody instanceof HTMLElement)) {
    throw new Error("timeline-body missing");
  }
  const restore = mockTimelineBodyRect(timelineBody);
  try {
    const clipRaw = timelineBody.getAttribute("data-timeline-clip-top");
    if (clipRaw == null) {
      throw new Error("data-timeline-clip-top missing");
    }
    const clipTop = Number.parseInt(clipRaw, 10);
    const anchors = readTaskAnchors();
    let maxRight = 0;
    for (const anchor of anchors) {
      maxRight = Math.max(maxRight, anchor.right);
    }
    const rect = timelineBody.getBoundingClientRect();
    const localX = maxRight + 48;
    const localY = clipTop + 12;
  konvaTestState.stagePointer = { x: localX, y: localY };
    return {
      clientX: rect.left + localX,
      clientY: rect.top + localY,
    };
  } finally {
    restore();
  }
}

function requireHitTarget(selector: string): HTMLElement {
  const el = document.querySelector(selector);
  if (!(el instanceof HTMLElement)) {
    throw new Error(`hit target missing: ${selector}`);
  }
  return el;
}

function dispatchPointerSequence(
  target: HTMLElement | HTMLCanvasElement,
  point: { clientX: number; clientY: number },
  button: 0 | 2,
) {
  const buttons = button === 0 ? 1 : 2;
  fireEvent.pointerDown(target, {
    clientX: point.clientX,
    clientY: point.clientY,
    button,
    buttons,
    pointerId: 1,
    bubbles: true,
  });
  fireEvent.pointerUp(target, {
    clientX: point.clientX,
    clientY: point.clientY,
    button,
    buttons: 0,
    pointerId: 1,
    bubbles: true,
  });
  fireEvent.click(target, {
    button,
    bubbles: true,
    clientX: point.clientX,
    clientY: point.clientY,
  });
}

async function enterBubbleEdit(
  bubble: HTMLElement,
  typed: string,
): Promise<HTMLElement> {
  const body = bubble.querySelector(".sidebar-bubble-body");
  if (!(body instanceof HTMLElement)) {
    throw new Error("bubble body missing");
  }
  fireEvent.doubleClick(body);
  const textarea = await waitFor(() => {
    const el = bubble.querySelector(".sidebar-bubble-textarea");
    if (!(el instanceof HTMLTextAreaElement)) {
      throw new Error("textarea missing");
    }
    return el;
  });
  fireEvent.change(textarea, { target: { value: typed } });
  return bubble;
}

async function expectCommittedBubble(
  bubbleId: string,
  typed: string,
  layout: { left: string; top: string; width: string },
) {
  const shell = await waitFor(() => {
    const el = document.querySelector(
      `.sidebar-bubble[data-bubble-id="${bubbleId}"]`,
    );
    if (!(el instanceof HTMLElement)) {
      throw new Error("shell missing");
    }
    if (el.querySelector(".sidebar-bubble-text")?.textContent !== typed) {
      throw new Error("text pending");
    }
    return el;
  });
  expect(shell.querySelectorAll(".sidebar-bubble-textarea")).toHaveLength(0);
  expect(shell.classList.contains("selected")).toBe(true);
  expect(document.querySelectorAll('[role="menu"]')).toHaveLength(0);
  expect(shell.style.left).toBe(layout.left);
  expect(shell.style.top).toBe(layout.top);
  expect(shell.style.width).toBe(layout.width);
  expect(document.activeElement?.classList.contains("sidebar-bubble-textarea")).not.toBe(
    true,
  );
  return shell;
}

function sidebarTaskRow(taskName: string): HTMLElement {
  for (const row of document.querySelectorAll(".sidebar-row.task")) {
    if (!(row instanceof HTMLElement)) continue;
    const label = row.querySelector(".row-label-text");
    if (label?.textContent === taskName) return row;
  }
  throw new Error(`sidebar task row missing: ${taskName}`);
}

function scheduleJsonWithRowBubble(text: string): string {
  const doc: ScheduleDocument = {
    schemaVersion: SCHEDULE_SCHEMA_VERSION,
    title: "chart-hit-sidebar",
    milestoneGroups: [],
    milestones: [],
    categories: [
      {
        id: "c1000001-0000-4000-8000-000000000098",
        name: "C",
        groups: [
          {
            id: "d1000001-0000-4000-8000-000000000098",
            name: "G",
            tasks: [
              {
                id: TASK_DESIGN,
                name: "設計",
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
    bubbles: [
      {
        id: PRELOADED_BUBBLE_ID,
        target: { kind: "row", id: TASK_DESIGN },
        attach: { side: "right", ratio: 0.5 },
        dx: SPEECH_BUBBLE_DEFAULT_DX,
        dy: -40,
        width: 160,
        text,
      },
    ],
  };
  return documentToJsonString(doc);
}

async function ensureChartBarBubblesVisible() {
  fireEvent.click(screen.getByRole("button", { name: "今日" }));
  await runMcpTool(mcpBridge, MCP_TOOL_SET_VIEW, { scrollX: 0, scrollY: 0 });
  await waitFor(() => {
    const app = document.querySelector(".app");
    if (app == null) throw new Error("app missing");
    expect(app.querySelectorAll("[data-chart-bar-bubble]").length).toBeGreaterThan(0);
  });
}

async function ensureChartLinkBubblesVisible() {
  fireEvent.click(screen.getByRole("button", { name: "今日" }));
  await flushMicrotasks(60);
  for (const scrollX of [0, 8, 16, 24, 32, 40, 48, 56, 64]) {
    await runMcpTool(mcpBridge, MCP_TOOL_SET_VIEW, { scrollX, scrollY: 0 });
    await flushMicrotasks(20);
    const app = document.querySelector(".app");
    if (
      app != null &&
      app.querySelectorAll("[data-chart-link-bubble]").length > 0
    ) {
      return;
    }
  }
  await waitFor(() => {
    const app = document.querySelector(".app");
    if (app == null) throw new Error("app missing");
    expect(app.querySelectorAll("[data-chart-link-bubble]").length).toBeGreaterThan(0);
  });
}

async function mountChartBarBubble(): Promise<HTMLElement> {
  const path = "/tmp/speech-bubble-chart-hit/bar.json";
  await mountApp({ path, contents: scheduleJsonFilteredBarBubble() }, invoke);
  await waitForMcpScreenBridgeReady(invoke, mcpBridge);
  await dismissFirstRunIfPresent();
  await expandSidebarUntilTask("設計");
  await ensureChartBarBubblesVisible();
  return waitFor(() => {
    const el = document.querySelector(`[data-bubble-id="${CHART_BAR_BUBBLE}"]`);
    if (!(el instanceof HTMLElement)) throw new Error("bubble missing");
    return el;
  });
}

async function mountSidebarBubble(): Promise<HTMLElement> {
  const path = "/tmp/speech-bubble-chart-hit/sidebar.json";
  await mountApp(
    { path, contents: scheduleJsonWithRowBubble("既存の吹き出し") },
    invoke,
  );
  await waitForMcpScreenBridgeReady(invoke, mcpBridge);
  await dismissFirstRunIfPresent();
  await expandSidebarUntilTask("設計");
  return waitFor(() => {
    const el = document.querySelector(`[data-bubble-id="${PRELOADED_BUBBLE_ID}"]`);
    if (!(el instanceof HTMLElement)) throw new Error("bubble missing");
    return el;
  });
}

async function ensureChartMilestoneBubblesVisible() {
  fireEvent.click(screen.getByRole("button", { name: "今日" }));
  await runMcpTool(mcpBridge, MCP_TOOL_SET_VIEW, { scrollX: 0, scrollY: 0 });
  await waitFor(() => {
    const app = document.querySelector(".app");
    if (app == null) throw new Error("app missing");
    expect(
      app.querySelectorAll("[data-chart-milestone-bubble]").length,
    ).toBeGreaterThan(0);
  });
}

async function mountMilestoneBubble(): Promise<HTMLElement> {
  const path = "/tmp/speech-bubble-chart-hit/ms.json";
  await mountApp({ path, contents: scheduleJsonMilestoneBubble() }, invoke);
  await waitForMcpScreenBridgeReady(invoke, mcpBridge);
  await dismissFirstRunIfPresent();
  await expandSidebarUntilTask("設計");
  await ensureChartMilestoneBubblesVisible();
  await waitFor(() => {
    requireHitTarget('[data-konva-hit="milestone-diamond"]');
  });
  return waitFor(() => {
    const el = document.querySelector(`[data-bubble-id="${CHART_MS_BUBBLE}"]`);
    if (!(el instanceof HTMLElement)) throw new Error("bubble missing");
    return el;
  });
}

async function mountPredecessorBubble(): Promise<HTMLElement> {
  const path = "/tmp/speech-bubble-chart-hit/pred.json";
  await mountApp({ path, contents: scheduleJsonFilteredPredecessorBubble() }, invoke);
  await waitForMcpScreenBridgeReady(invoke, mcpBridge);
  await dismissFirstRunIfPresent();
  await expandSidebarUntilTask("設計");
  await expandSidebarUntilTask("実装");
  await ensureChartLinkBubblesVisible();
  return waitFor(() => {
    const el = document.querySelector(`[data-bubble-id="${CHART_LINK_PRED_BUBBLE}"]`);
    if (!(el instanceof HTMLElement)) throw new Error("bubble missing");
    return el;
  });
}

async function mountConnectionBubble(): Promise<HTMLElement> {
  const path = "/tmp/speech-bubble-chart-hit/conn.json";
  await mountApp({ path, contents: scheduleJsonFilteredConnectionBubble() }, invoke);
  await waitForMcpScreenBridgeReady(invoke, mcpBridge);
  await dismissFirstRunIfPresent();
  await expandSidebarUntilTask("設計");
  await expandSidebarUntilTask("検証");
  await ensureChartLinkBubblesVisible();
  return waitFor(() => {
    const el = document.querySelector(`[data-bubble-id="${CHART_LINK_CONN_BUBBLE}"]`);
    if (!(el instanceof HTMLElement)) throw new Error("bubble missing");
    return el;
  });
}

describe("SpeechBubbleEditChartHit", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 3, 15, 12, 0, 0));
    localStorage.clear();
    seedRegressionCatalogs(readRegressionText);
    installChromePrereqs();
    installMatchMedia();
    invoke.mockReset();
    resetKonvaTestState();
    Object.defineProperty(window, "innerHeight", {
      configurable: true,
      value: 800,
    });
    Object.defineProperty(window, "innerWidth", {
      configurable: true,
      value: 1280,
    });
  });

  afterEach(() => {
    cleanup();
    localStorage.clear();
    mcpScreenRequestHandler.current = null;
    mcpListenDeferred.length = 0;
    vi.useRealTimers();
  });

  it("chartBarBubble_editListeningCanvasBarPressCommitsAndKeepsSelection", async () => {
    for (const button of [0, 2] as const) {
      cleanup();
      localStorage.clear();
      resetKonvaTestState();
      const bubble = await mountChartBarBubble();
      let pointerTarget: EventTarget | null;
      const onPointerDownCapture = (evt: PointerEvent) => {
        pointerTarget = evt.target;
      };
      document.addEventListener("pointerdown", onPointerDownCapture, true);
      try {
        await enterBubbleEdit(bubble, CHART_BAR_EDIT_TYPED);
        const designRow = sidebarTaskRow("設計");
        expect(designRow.classList.contains("selected")).toBe(false);
        const canvas = topListeningCanvas();
        const point = clientPointOnTaskBar(CHART_BAR_TASK_A);
        pointerTarget = null;
        dispatchPointerSequence(canvas, point, button);
        expect(pointerTarget).toBe(canvas);
        await expectCommittedBubble(CHART_BAR_BUBBLE, CHART_BAR_EDIT_TYPED, {
          left: "364px",
          top: "50px",
          width: "140px",
        });
        expect(designRow.classList.contains("selected")).toBe(false);
      } finally {
        document.removeEventListener("pointerdown", onPointerDownCapture, true);
      }
    }
  });

  it("sidebarBubble_editListeningCanvasBarPressCommitsAndKeepsSelection", async () => {
    for (const button of [0, 2] as const) {
      cleanup();
      localStorage.clear();
      resetKonvaTestState();
      const bubble = await mountSidebarBubble();
      let pointerTarget: EventTarget | null;
      const onPointerDownCapture = (evt: PointerEvent) => {
        pointerTarget = evt.target;
      };
      document.addEventListener("pointerdown", onPointerDownCapture, true);
      try {
        await enterBubbleEdit(bubble, SIDEBAR_EDIT_TYPED);
        const designRow = sidebarTaskRow("設計");
        expect(designRow.classList.contains("selected")).toBe(false);
        const canvas = topListeningCanvas();
        const point = clientPointOnTaskBar(TASK_DESIGN);
        pointerTarget = null;
        dispatchPointerSequence(canvas, point, button);
        expect(pointerTarget).toBe(canvas);
        await expectCommittedBubble(PRELOADED_BUBBLE_ID, SIDEBAR_EDIT_TYPED, {
          left: "12px",
          top: "40px",
          width: "160px",
        });
        expect(designRow.classList.contains("selected")).toBe(false);
      } finally {
        document.removeEventListener("pointerdown", onPointerDownCapture, true);
      }
    }
  });

  it("chartMilestoneBubble_editListeningCanvasBarPressCommitsAndKeepsSelection", async () => {
    for (const button of [0, 2] as const) {
      cleanup();
      localStorage.clear();
      resetKonvaTestState();
      const bubble = await mountMilestoneBubble();
      let pointerTarget: EventTarget | null;
      const onPointerDownCapture = (evt: PointerEvent) => {
        pointerTarget = evt.target;
      };
      document.addEventListener("pointerdown", onPointerDownCapture, true);
      try {
        await enterBubbleEdit(bubble, CHART_MS_EDIT_TYPED);
        const designRow = sidebarTaskRow("設計");
        expect(designRow.classList.contains("selected")).toBe(false);
        const canvas = topListeningCanvas();
        const point = clientPointOnTaskBar(CHART_MS_TASK);
        pointerTarget = null;
        dispatchPointerSequence(canvas, point, button);
        expect(pointerTarget).toBe(canvas);
        await expectCommittedBubble(CHART_MS_BUBBLE, CHART_MS_EDIT_TYPED, {
          left: "149.5px",
          top: "-17px",
          width: "140px",
        });
        expect(designRow.classList.contains("selected")).toBe(false);
      } finally {
        document.removeEventListener("pointerdown", onPointerDownCapture, true);
      }
    }
  });

  it("chartPredecessorBubble_editListeningCanvasBarPressCommitsAndKeepsSelection", async () => {
    for (const button of [0, 2] as const) {
      cleanup();
      localStorage.clear();
      resetKonvaTestState();
      const bubble = await mountPredecessorBubble();
      let pointerTarget: EventTarget | null;
      const onPointerDownCapture = (evt: PointerEvent) => {
        pointerTarget = evt.target;
      };
      document.addEventListener("pointerdown", onPointerDownCapture, true);
      try {
        await enterBubbleEdit(bubble, CHART_LINK_PRED_EDIT_TYPED);
        const implRow = sidebarTaskRow("実装");
        expect(implRow.classList.contains("selected")).toBe(false);
        const canvas = topListeningCanvas();
        const point = clientPointOnTaskBar(CHART_LINK_TASK_B);
        pointerTarget = null;
        dispatchPointerSequence(canvas, point, button);
        expect(pointerTarget).toBe(canvas);
        await expectCommittedBubble(CHART_LINK_PRED_BUBBLE, CHART_LINK_PRED_EDIT_TYPED, {
          left: "202px",
          top: "64px",
          width: "140px",
        });
        expect(implRow.classList.contains("selected")).toBe(false);
      } finally {
        document.removeEventListener("pointerdown", onPointerDownCapture, true);
      }
    }
  });

  it("chartConnectionBubble_editListeningCanvasBarPressCommitsAndKeepsSelection", async () => {
    for (const button of [0, 2] as const) {
      cleanup();
      localStorage.clear();
      resetKonvaTestState();
      const bubble = await mountConnectionBubble();
      let pointerTarget: EventTarget | null;
      const onPointerDownCapture = (evt: PointerEvent) => {
        pointerTarget = evt.target;
      };
      document.addEventListener("pointerdown", onPointerDownCapture, true);
      try {
        await enterBubbleEdit(bubble, CHART_LINK_CONN_EDIT_TYPED);
        const verifyRow = sidebarTaskRow("検証");
        expect(verifyRow.classList.contains("selected")).toBe(false);
        const canvas = topListeningCanvas();
        const point = clientPointOnTaskBar(CHART_LINK_TASK_C);
        pointerTarget = null;
        dispatchPointerSequence(canvas, point, button);
        expect(pointerTarget).toBe(canvas);
        await expectCommittedBubble(CHART_LINK_CONN_BUBBLE, CHART_LINK_CONN_EDIT_TYPED, {
          left: "199px",
          top: "71px",
          width: "140px",
        });
        expect(verifyRow.classList.contains("selected")).toBe(false);
      } finally {
        document.removeEventListener("pointerdown", onPointerDownCapture, true);
      }
    }
  });

  it("chartMilestoneBubble_editDiamondPressCommitsAndKeepsSelection", async () => {
    for (const button of [0, 2] as const) {
      cleanup();
      localStorage.clear();
      resetKonvaTestState();
      const bubble = await mountMilestoneBubble();
      let pointerTarget: EventTarget | null;
      const onPointerDownCapture = (evt: PointerEvent) => {
        pointerTarget = evt.target;
      };
      document.addEventListener("pointerdown", onPointerDownCapture, true);
      try {
        await enterBubbleEdit(bubble, CHART_MS_EDIT_TYPED);
        const designRow = sidebarTaskRow("設計");
        expect(designRow.classList.contains("selected")).toBe(false);
        const canvas = topListeningCanvas();
        const point = { clientX: 420, clientY: 48 };
        pointerTarget = null;
        dispatchPointerSequence(canvas, point, button);
        expect(pointerTarget).toBe(canvas);
        await expectCommittedBubble(CHART_MS_BUBBLE, CHART_MS_EDIT_TYPED, {
          left: "149.5px",
          top: "-17px",
          width: "140px",
        });
        expect(designRow.classList.contains("selected")).toBe(false);
        await vi.advanceTimersByTimeAsync(MILESTONE_GUIDE_CLICK_DELAY_MS);
        expect(document.querySelectorAll("[data-milestone-guide-line]")).toHaveLength(0);
      } finally {
        document.removeEventListener("pointerdown", onPointerDownCapture, true);
      }
    }
  });

  it("chartPredecessorBubble_editLinePressCommitsAndKeepsSelection", async () => {
    for (const button of [0, 2] as const) {
      cleanup();
      localStorage.clear();
      resetKonvaTestState();
      const bubble = await mountPredecessorBubble();
      await enterBubbleEdit(bubble, CHART_LINK_PRED_EDIT_TYPED);
      const implRow = sidebarTaskRow("実装");
      expect(implRow.classList.contains("selected")).toBe(false);
      const canvas = topListeningCanvas();
      dispatchPointerSequence(canvas, { clientX: 400, clientY: 200 }, button);
      await expectCommittedBubble(CHART_LINK_PRED_BUBBLE, CHART_LINK_PRED_EDIT_TYPED, {
        left: "202px",
        top: "64px",
        width: "140px",
      });
      expect(implRow.classList.contains("selected")).toBe(false);
    }
  });

  it("chartConnectionBubble_editArcPressCommitsAndKeepsSelection", async () => {
    for (const button of [0, 2] as const) {
      cleanup();
      localStorage.clear();
      resetKonvaTestState();
      const bubble = await mountConnectionBubble();
      await enterBubbleEdit(bubble, CHART_LINK_CONN_EDIT_TYPED);
      const verifyRow = sidebarTaskRow("検証");
      expect(verifyRow.classList.contains("selected")).toBe(false);
      const canvas = topListeningCanvas();
      dispatchPointerSequence(canvas, { clientX: 360, clientY: 220 }, button);
      await expectCommittedBubble(CHART_LINK_CONN_BUBBLE, CHART_LINK_CONN_EDIT_TYPED, {
        left: "199px",
        top: "71px",
        width: "140px",
      });
      expect(verifyRow.classList.contains("selected")).toBe(false);
    }
  });

  it("chartMilestoneBubble_editEmptyChartPressCommitsAndKeepsSelection", async () => {
    for (const button of [0, 2] as const) {
      cleanup();
      localStorage.clear();
      resetKonvaTestState();
      const bubble = await mountMilestoneBubble();
      await enterBubbleEdit(bubble, CHART_MS_EDIT_TYPED);
      const canvas = topListeningCanvas();
      const point = clientPointOnEmptyChart();
      dispatchPointerSequence(canvas, point, button);
      await expectCommittedBubble(CHART_MS_BUBBLE, CHART_MS_EDIT_TYPED, {
        left: "149.5px",
        top: "-17px",
        width: "140px",
      });
    }
  });

  it("chartPredecessorBubble_editEmptyChartPressCommitsAndKeepsSelection", async () => {
    for (const button of [0, 2] as const) {
      cleanup();
      localStorage.clear();
      resetKonvaTestState();
      const bubble = await mountPredecessorBubble();
      await enterBubbleEdit(bubble, CHART_LINK_PRED_EDIT_TYPED);
      const canvas = topListeningCanvas();
      const point = clientPointOnEmptyChart();
      dispatchPointerSequence(canvas, point, button);
      await expectCommittedBubble(CHART_LINK_PRED_BUBBLE, CHART_LINK_PRED_EDIT_TYPED, {
        left: "202px",
        top: "64px",
        width: "140px",
      });
    }
  });

  it("chartConnectionBubble_editEmptyChartPressCommitsAndKeepsSelection", async () => {
    for (const button of [0, 2] as const) {
      cleanup();
      localStorage.clear();
      resetKonvaTestState();
      const bubble = await mountConnectionBubble();
      await enterBubbleEdit(bubble, CHART_LINK_CONN_EDIT_TYPED);
      const canvas = topListeningCanvas();
      const point = clientPointOnEmptyChart();
      dispatchPointerSequence(canvas, point, button);
      await expectCommittedBubble(CHART_LINK_CONN_BUBBLE, CHART_LINK_CONN_EDIT_TYPED, {
        left: "199px",
        top: "71px",
        width: "140px",
      });
    }
  });

  it("chartBarBubble_editEmptyChartPressCommitsAndKeepsSelection", async () => {
    for (const button of [0, 2] as const) {
      cleanup();
      localStorage.clear();
      resetKonvaTestState();
      const bubble = await mountChartBarBubble();
      await enterBubbleEdit(bubble, CHART_BAR_EDIT_TYPED);
      const canvas = topListeningCanvas();
      const point = clientPointOnEmptyChart();
      dispatchPointerSequence(canvas, point, button);
      await expectCommittedBubble(CHART_BAR_BUBBLE, CHART_BAR_EDIT_TYPED, {
        left: "364px",
        top: "50px",
        width: "140px",
      });
    }
  });

  it("sidebarBubble_editEmptyChartPressCommitsAndKeepsSelection", async () => {
    for (const button of [0, 2] as const) {
      cleanup();
      localStorage.clear();
      resetKonvaTestState();
      const bubble = await mountSidebarBubble();
      await enterBubbleEdit(bubble, SIDEBAR_EDIT_TYPED);
      const canvas = topListeningCanvas();
      const point = clientPointOnEmptyChart();
      dispatchPointerSequence(canvas, point, button);
      await expectCommittedBubble(PRELOADED_BUBBLE_ID, SIDEBAR_EDIT_TYPED, {
        left: "12px",
        top: "40px",
        width: "160px",
      });
    }
  });
});
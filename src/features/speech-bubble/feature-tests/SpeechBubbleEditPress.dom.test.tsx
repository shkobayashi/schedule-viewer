// @vitest-environment jsdom
import React, { useRef } from "react";
import {
  cleanup,
  fireEvent,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ftMatrixCases } from "../test/ftMatrixCases";
import { SPEECH_BUBBLE_DEFAULT_DX } from "../model/bubbles";
import { MCP_TOOL_SET_VIEW } from "../../mcp/model/mcpToolNames";
import { parseScheduleText } from "../../schedule-file/model/parseScheduleText";
import { documentToJsonString } from "../../../core/schedule/serialize";
import type { ScheduleDocument } from "../../../core/schedule/types";
import { SCHEDULE_SCHEMA_VERSION } from "../../../core/schedule/types";
import {
  dismissFirstRunIfPresent,
  expandSidebarUntilTask,
  flushMicrotasks,
  installMatchMedia,
  mountApp,
} from "../../../test-support/appDomMount";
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
import { seedRegressionCatalogs } from "../../../test-support/scheduleFileFlowTestEnv";
import type { ScheduleFileTauriInvoke } from "../../../test-support/scheduleFileFlowInvoke";
import { readRegressionText } from "../../../test-support/searchErrorKeysFixtures";
import type { McpScreenRequest } from "../../mcp/model/mcpScreenBridgeSnap";

const PRELOADED_BUBBLE_ID = "f1000001-0000-4000-8000-000000000099";
const TASK_DESIGN = "e1000001-0000-4000-8000-000000000002";

const CHART_BAR_EDIT_TYPED = "バー吹き出し追記";
const SIDEBAR_EDIT_TYPED = "既存の吹き出し追記";
const CHART_MS_EDIT_TYPED = "マイルストン吹き出し追記";
const CHART_LINK_PRED_EDIT_TYPED = "前後線吹き出し追記";

const SIDEBAR_OTHER_BUBBLE_ID = "f1000001-0000-4000-8000-000000000098";
const CHART_BAR_EDIT_OTHER_ID = "f2000001-0000-4000-8000-0000000000b2";
const CHART_MS_EDIT_OTHER_ID = "f2000001-0000-4000-8000-0000000000b3";
const CHART_LINK_PRED_EDIT_OTHER_ID = "f2000001-0000-4000-8000-0000000000b4";
const CHART_LINK_CONN_EDIT_OTHER_ID = "f2000001-0000-4000-8000-0000000000b5";
const DIFF_EDITED_TEXT = "編集中の差分帯";

const CHART_LINK_CONN_EDIT_TYPED = "繋がり吹き出し追記";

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

async function openTaskRowMenu(taskName: string) {
  const row = sidebarTaskRow(taskName);
  fireEvent.contextMenu(row, { clientX: 180, clientY: 120 });
  await screen.findByRole("menu");
}

function readTaskAnchorX(taskId: string): number {
  const timelineBody = document.querySelector(".timeline-body");
  if (!(timelineBody instanceof HTMLElement)) {
    throw new Error("timeline-body missing");
  }
  const raw = timelineBody.getAttribute("data-timeline-task-anchors");
  if (raw == null) {
    throw new Error("data-timeline-task-anchors missing");
  }
  const parsed: unknown = JSON.parse(raw);
  if (!Array.isArray(parsed)) {
    throw new Error("data-timeline-task-anchors is not an array");
  }
  const anchor = (parsed as { id: string; x: number }[]).find((entry) => entry.id === taskId);
  if (anchor == null) {
    throw new Error(`anchor missing for task ${taskId}`);
  }
  return anchor.x;
}

async function mountSidebarBubbleUnselected(): Promise<HTMLElement> {
  const path = "/tmp/speech-bubble-edit-press/sidebar-unselected.json";
  await mountApp(
    { path, contents: scheduleJsonWithRowBubble("既存の吹き出し") },
    invoke,
  );
  await waitForMcpScreenBridgeReady(invoke, mcpBridge);
  await dismissFirstRunIfPresent();
  await expandSidebarUntilTask("設計");
  const bubble = await waitFor(() => {
    const el = document.querySelector(`[data-bubble-id="${PRELOADED_BUBBLE_ID}"]`);
    if (!(el instanceof HTMLElement)) throw new Error("bubble missing");
    return el;
  });
  expect(bubble.classList.contains("selected")).toBe(false);
  return bubble;
}

async function mountSidebarWithOtherBubble(): Promise<{
  bubble: HTMLElement;
  otherBody: HTMLElement;
  otherBubble: HTMLElement;
  otherText: HTMLElement;
}> {
  const path = "/tmp/speech-bubble-edit-press/sidebar-other.json";
  const doc: ScheduleDocument = JSON.parse(scheduleJsonWithRowBubble("既存の吹き出し"));
  doc.bubbles = [
    ...(doc.bubbles ?? []),
    {
      id: SIDEBAR_OTHER_BUBBLE_ID,
      target: { kind: "row", id: TASK_DESIGN },
      attach: { side: "right", ratio: 0.5 },
      dx: 200,
      dy: -40,
      width: 160,
      text: "別の吹き出し",
    },
  ];
  await mountApp({ path, contents: documentToJsonString(doc) }, invoke);
  await waitForMcpScreenBridgeReady(invoke, mcpBridge);
  await dismissFirstRunIfPresent();
  await expandSidebarUntilTask("設計");
  const bubble = await waitFor(() => {
    const el = document.querySelector(`[data-bubble-id="${PRELOADED_BUBBLE_ID}"]`);
    if (!(el instanceof HTMLElement)) throw new Error("bubble missing");
    return el;
  });
  const otherBubble = await waitFor(() => {
    const el = document.querySelector(`[data-bubble-id="${SIDEBAR_OTHER_BUBBLE_ID}"]`);
    if (!(el instanceof HTMLElement)) throw new Error("other missing");
    return el;
  });
  const otherBody = otherBubble.querySelector(".sidebar-bubble-body");
  if (!(otherBody instanceof HTMLElement)) throw new Error("other body missing");
  const otherText = otherBubble.querySelector(".sidebar-bubble-text");
  if (!(otherText instanceof HTMLElement)) throw new Error("other text missing");
  return { bubble, otherBody, otherBubble, otherText };
}

async function mountChartBarBubbleUnselected(): Promise<HTMLElement> {
  const path = "/tmp/speech-bubble-edit-press/bar-unselected.json";
  await mountApp({ path, contents: scheduleJsonFilteredBarBubble() }, invoke);
  await waitForMcpScreenBridgeReady(invoke, mcpBridge);
  await dismissFirstRunIfPresent();
  await expandSidebarUntilTask("設計");
  await ensureChartBarBubblesVisible();
  const bubble = await waitFor(() => {
    const el = document.querySelector(`[data-bubble-id="${CHART_BAR_BUBBLE}"]`);
    if (!(el instanceof HTMLElement)) throw new Error("bubble missing");
    return el;
  });
  expect(bubble.classList.contains("selected")).toBe(false);
  return bubble;
}

async function mountMilestoneBubbleUnselected(): Promise<HTMLElement> {
  const path = "/tmp/speech-bubble-edit-press/ms-unselected.json";
  await mountApp({ path, contents: scheduleJsonMilestoneBubble() }, invoke);
  await waitForMcpScreenBridgeReady(invoke, mcpBridge);
  await dismissFirstRunIfPresent();
  await expandSidebarUntilTask("設計");
  await ensureChartMilestoneBubblesVisible();
  const bubble = await waitFor(() => {
    const el = document.querySelector(`[data-bubble-id="${CHART_MS_BUBBLE}"]`);
    if (!(el instanceof HTMLElement)) throw new Error("bubble missing");
    return el;
  });
  expect(bubble.classList.contains("selected")).toBe(false);
  return bubble;
}

async function mountPredecessorBubbleUnselected(): Promise<HTMLElement> {
  const path = "/tmp/speech-bubble-edit-press/pred-unselected.json";
  await mountApp({ path, contents: scheduleJsonFilteredPredecessorBubble() }, invoke);
  await waitForMcpScreenBridgeReady(invoke, mcpBridge);
  await dismissFirstRunIfPresent();
  await expandSidebarUntilTask("設計");
  await expandSidebarUntilTask("実装");
  await ensureChartLinkBubblesVisible();
  const bubble = await waitFor(() => {
    const el = document.querySelector(`[data-bubble-id="${CHART_LINK_PRED_BUBBLE}"]`);
    if (!(el instanceof HTMLElement)) throw new Error("bubble missing");
    return el;
  });
  expect(bubble.classList.contains("selected")).toBe(false);
  return bubble;
}

async function mountConnectionBubbleUnselected(): Promise<HTMLElement> {
  const path = "/tmp/speech-bubble-edit-press/conn-unselected.json";
  await mountApp({ path, contents: scheduleJsonFilteredConnectionBubble() }, invoke);
  await waitForMcpScreenBridgeReady(invoke, mcpBridge);
  await dismissFirstRunIfPresent();
  await expandSidebarUntilTask("設計");
  await expandSidebarUntilTask("検証");
  await ensureChartLinkBubblesVisible();
  const bubble = await waitFor(() => {
    const el = document.querySelector(`[data-bubble-id="${CHART_LINK_CONN_BUBBLE}"]`);
    if (!(el instanceof HTMLElement)) throw new Error("bubble missing");
    return el;
  });
  expect(bubble.classList.contains("selected")).toBe(false);
  return bubble;
}

async function mountChartBarWithOtherBubble(): Promise<{
  bubble: HTMLElement;
  otherBody: HTMLElement;
  otherBubble: HTMLElement;
  otherText: HTMLElement;
}> {
  const path = "/tmp/speech-bubble-edit-press/bar-other.json";
  const doc: ScheduleDocument = JSON.parse(scheduleJsonFilteredBarBubble());
  const first = doc.bubbles?.[0];
  if (first == null) throw new Error("bubble missing");
  doc.bubbles = [
    ...(doc.bubbles ?? []),
    {
      id: CHART_BAR_EDIT_OTHER_ID,
      target: first.target,
      attach: first.attach,
      dx: 80,
      dy: first.dy,
      width: first.width,
      text: "別の吹き出し",
    },
  ];
  await mountApp({ path, contents: documentToJsonString(doc) }, invoke);
  await waitForMcpScreenBridgeReady(invoke, mcpBridge);
  await dismissFirstRunIfPresent();
  await expandSidebarUntilTask("設計");
  await ensureChartBarBubblesVisible();
  const bubble = await waitFor(() => {
    const el = document.querySelector(`[data-bubble-id="${CHART_BAR_BUBBLE}"]`);
    if (!(el instanceof HTMLElement)) throw new Error("bubble missing");
    return el;
  });
  const otherBubble = await waitFor(() => {
    const el = document.querySelector(`[data-bubble-id="${CHART_BAR_EDIT_OTHER_ID}"]`);
    if (!(el instanceof HTMLElement)) throw new Error("other missing");
    return el;
  });
  const otherBody = otherBubble.querySelector(".sidebar-bubble-body");
  if (!(otherBody instanceof HTMLElement)) throw new Error("other body missing");
  const otherText = otherBubble.querySelector(".sidebar-bubble-text");
  if (!(otherText instanceof HTMLElement)) throw new Error("other text missing");
  return { bubble, otherBody, otherBubble, otherText };
}

async function mountMilestoneWithOtherBubble(): Promise<{
  bubble: HTMLElement;
  otherBody: HTMLElement;
  otherBubble: HTMLElement;
  otherText: HTMLElement;
}> {
  const path = "/tmp/speech-bubble-edit-press/ms-other.json";
  const doc: ScheduleDocument = JSON.parse(scheduleJsonMilestoneBubble());
  const first = doc.bubbles?.[0];
  if (first == null) throw new Error("bubble missing");
  doc.bubbles = [
    ...(doc.bubbles ?? []),
    {
      id: CHART_MS_EDIT_OTHER_ID,
      target: first.target,
      attach: first.attach,
      dx: 80,
      dy: first.dy,
      width: first.width,
      text: "別の吹き出し",
    },
  ];
  await mountApp({ path, contents: documentToJsonString(doc) }, invoke);
  await waitForMcpScreenBridgeReady(invoke, mcpBridge);
  await dismissFirstRunIfPresent();
  await expandSidebarUntilTask("設計");
  await ensureChartMilestoneBubblesVisible();
  const bubble = await waitFor(() => {
    const el = document.querySelector(`[data-bubble-id="${CHART_MS_BUBBLE}"]`);
    if (!(el instanceof HTMLElement)) throw new Error("bubble missing");
    return el;
  });
  const otherBubble = await waitFor(() => {
    const el = document.querySelector(`[data-bubble-id="${CHART_MS_EDIT_OTHER_ID}"]`);
    if (!(el instanceof HTMLElement)) throw new Error("other missing");
    return el;
  });
  const otherBody = otherBubble.querySelector(".sidebar-bubble-body");
  if (!(otherBody instanceof HTMLElement)) throw new Error("other body missing");
  const otherText = otherBubble.querySelector(".sidebar-bubble-text");
  if (!(otherText instanceof HTMLElement)) throw new Error("other text missing");
  return { bubble, otherBody, otherBubble, otherText };
}

async function mountPredecessorWithOtherBubble(): Promise<{
  bubble: HTMLElement;
  otherBody: HTMLElement;
  otherBubble: HTMLElement;
  otherText: HTMLElement;
}> {
  const path = "/tmp/speech-bubble-edit-press/pred-other.json";
  const doc: ScheduleDocument = JSON.parse(scheduleJsonFilteredPredecessorBubble());
  const first = doc.bubbles?.[0];
  if (first == null) throw new Error("bubble missing");
  doc.bubbles = [
    ...(doc.bubbles ?? []),
    {
      id: CHART_LINK_PRED_EDIT_OTHER_ID,
      target: first.target,
      attach: first.attach,
      dx: 80,
      dy: first.dy,
      width: first.width,
      text: "別の吹き出し",
    },
  ];
  await mountApp({ path, contents: documentToJsonString(doc) }, invoke);
  await waitForMcpScreenBridgeReady(invoke, mcpBridge);
  await dismissFirstRunIfPresent();
  await expandSidebarUntilTask("設計");
  await expandSidebarUntilTask("実装");
  await ensureChartLinkBubblesVisible();
  const bubble = await waitFor(() => {
    const el = document.querySelector(`[data-bubble-id="${CHART_LINK_PRED_BUBBLE}"]`);
    if (!(el instanceof HTMLElement)) throw new Error("bubble missing");
    return el;
  });
  const otherBubble = await waitFor(() => {
    const el = document.querySelector(`[data-bubble-id="${CHART_LINK_PRED_EDIT_OTHER_ID}"]`);
    if (!(el instanceof HTMLElement)) throw new Error("other missing");
    return el;
  });
  const otherBody = otherBubble.querySelector(".sidebar-bubble-body");
  if (!(otherBody instanceof HTMLElement)) throw new Error("other body missing");
  const otherText = otherBubble.querySelector(".sidebar-bubble-text");
  if (!(otherText instanceof HTMLElement)) throw new Error("other text missing");
  return { bubble, otherBody, otherBubble, otherText };
}

async function mountConnectionWithOtherBubble(): Promise<{
  bubble: HTMLElement;
  otherBody: HTMLElement;
  otherBubble: HTMLElement;
  otherText: HTMLElement;
}> {
  const path = "/tmp/speech-bubble-edit-press/conn-other.json";
  const doc: ScheduleDocument = JSON.parse(scheduleJsonFilteredConnectionBubble());
  const first = doc.bubbles?.[0];
  if (first == null) throw new Error("bubble missing");
  doc.bubbles = [
    ...(doc.bubbles ?? []),
    {
      id: CHART_LINK_CONN_EDIT_OTHER_ID,
      target: first.target,
      attach: first.attach,
      dx: 80,
      dy: first.dy,
      width: first.width,
      text: "別の吹き出し",
    },
  ];
  await mountApp({ path, contents: documentToJsonString(doc) }, invoke);
  await waitForMcpScreenBridgeReady(invoke, mcpBridge);
  await dismissFirstRunIfPresent();
  await expandSidebarUntilTask("設計");
  await expandSidebarUntilTask("検証");
  await ensureChartLinkBubblesVisible();
  const bubble = await waitFor(() => {
    const el = document.querySelector(`[data-bubble-id="${CHART_LINK_CONN_BUBBLE}"]`);
    if (!(el instanceof HTMLElement)) throw new Error("bubble missing");
    return el;
  });
  const otherBubble = await waitFor(() => {
    const el = document.querySelector(`[data-bubble-id="${CHART_LINK_CONN_EDIT_OTHER_ID}"]`);
    if (!(el instanceof HTMLElement)) throw new Error("other missing");
    return el;
  });
  const otherBody = otherBubble.querySelector(".sidebar-bubble-body");
  if (!(otherBody instanceof HTMLElement)) throw new Error("other body missing");
  const otherText = otherBubble.querySelector(".sidebar-bubble-text");
  if (!(otherText instanceof HTMLElement)) throw new Error("other text missing");
  return { bubble, otherBody, otherBubble, otherText };
}

type EditPlace = "sidebar" | "bar" | "milestone" | "predecessor" | "connection";

type PlaceConfig = {
  bubbleId: string;
  otherBubbleId: string;
  originalText: string;
  typedText: string;
  otherBubbleText: string;
  layout: { left: string; top: string; width: string };
  anchorTaskId: string;
  barTaskId: string;
  otherRowName: string;
  mount: () => Promise<HTMLElement>;
  mountWithOther: () => Promise<{
    bubble: HTMLElement;
    otherBody: HTMLElement;
    otherBubble: HTMLElement;
    otherText: HTMLElement;
  }>;
  mountForDiff: () => Promise<HTMLElement>;
};

const PLACE_CONFIG: Record<EditPlace, PlaceConfig> = {
  sidebar: {
    bubbleId: PRELOADED_BUBBLE_ID,
    otherBubbleId: SIDEBAR_OTHER_BUBBLE_ID,
    originalText: "既存の吹き出し",
    otherBubbleText: "別の吹き出し",
    typedText: SIDEBAR_EDIT_TYPED,
    layout: { left: "12px", top: "40px", width: "160px" },
    anchorTaskId: TASK_DESIGN,
    barTaskId: TASK_DESIGN,
    otherRowName: "設計",
    mount: mountSidebarBubbleUnselected,
    mountWithOther: mountSidebarWithOtherBubble,
    mountForDiff: async () => {
      const path = "/tmp/speech-bubble-edit-press/sidebar-diff.json";
      const parsed = parseScheduleText(readRegressionText("smoke.schedule.json"));
      if (!parsed.ok) throw new Error(parsed.message);
      await mountApp({ path, contents: parsed.canonicalJson }, invoke);
      await waitForMcpScreenBridgeReady(invoke, mcpBridge);
      await dismissFirstRunIfPresent();
      await expandSidebarUntilTask("設計");
      await openTaskRowMenu("設計");
      fireEvent.click(screen.getByRole("menuitem", { name: "吹き出しを追加" }));
      return waitFor(() => {
        const el = document.querySelector(".sidebar-bubble");
        if (!(el instanceof HTMLElement)) throw new Error("bubble missing");
        return el;
      });
    },
  },
  bar: {
    bubbleId: CHART_BAR_BUBBLE,
    otherBubbleId: CHART_BAR_EDIT_OTHER_ID,
    originalText: "バー吹き出し",
    otherBubbleText: "別の吹き出し",
    typedText: CHART_BAR_EDIT_TYPED,
    layout: { left: "364px", top: "50px", width: "140px" },
    anchorTaskId: CHART_BAR_TASK_A,
    barTaskId: CHART_BAR_TASK_A,
    otherRowName: "設計",
    mount: mountChartBarBubbleUnselected,
    mountWithOther: mountChartBarWithOtherBubble,
    mountForDiff: async () => {
      const path = "/tmp/speech-bubble-edit-press/bar-diff.json";
      await mountApp({ path, contents: scheduleJsonFilteredBarBubble() }, invoke);
      await waitForMcpScreenBridgeReady(invoke, mcpBridge);
      await dismissFirstRunIfPresent();
      await expandSidebarUntilTask("設計");
      await ensureChartBarBubblesVisible();
      await openTaskRowMenu("設計");
      fireEvent.click(screen.getByRole("menuitem", { name: "吹き出しを追加" }));
      return waitFor(() => {
        const el = document.querySelector(".sidebar-bubble");
        if (!(el instanceof HTMLElement)) throw new Error("bubble missing");
        return el;
      });
    },
  },
  milestone: {
    bubbleId: CHART_MS_BUBBLE,
    otherBubbleId: CHART_MS_EDIT_OTHER_ID,
    originalText: "マイルストン吹き出し",
    otherBubbleText: "別の吹き出し",
    typedText: CHART_MS_EDIT_TYPED,
    layout: { left: "149.5px", top: "-17px", width: "140px" },
    anchorTaskId: CHART_MS_TASK,
    barTaskId: CHART_MS_TASK,
    otherRowName: "設計",
    mount: mountMilestoneBubbleUnselected,
    mountWithOther: mountMilestoneWithOtherBubble,
    mountForDiff: async () => {
      const path = "/tmp/speech-bubble-edit-press/ms-diff.json";
      await mountApp({ path, contents: scheduleJsonMilestoneBubble() }, invoke);
      await waitForMcpScreenBridgeReady(invoke, mcpBridge);
      await dismissFirstRunIfPresent();
      await expandSidebarUntilTask("設計");
      await ensureChartMilestoneBubblesVisible();
      await openTaskRowMenu("設計");
      fireEvent.click(screen.getByRole("menuitem", { name: "吹き出しを追加" }));
      return waitFor(() => {
        const el = document.querySelector(".sidebar-bubble");
        if (!(el instanceof HTMLElement)) throw new Error("bubble missing");
        return el;
      });
    },
  },
  predecessor: {
    bubbleId: CHART_LINK_PRED_BUBBLE,
    otherBubbleId: CHART_LINK_PRED_EDIT_OTHER_ID,
    originalText: "前後線吹き出し",
    otherBubbleText: "別の吹き出し",
    typedText: CHART_LINK_PRED_EDIT_TYPED,
    layout: { left: "210px", top: "64px", width: "140px" },
    anchorTaskId: CHART_LINK_TASK_B,
    barTaskId: CHART_LINK_TASK_B,
    otherRowName: "実装",
    mount: mountPredecessorBubbleUnselected,
    mountWithOther: mountPredecessorWithOtherBubble,
    mountForDiff: async () => {
      const path = "/tmp/speech-bubble-edit-press/pred-diff.json";
      await mountApp({ path, contents: scheduleJsonFilteredPredecessorBubble() }, invoke);
      await waitForMcpScreenBridgeReady(invoke, mcpBridge);
      await dismissFirstRunIfPresent();
      await expandSidebarUntilTask("設計");
      await expandSidebarUntilTask("実装");
      await ensureChartLinkBubblesVisible();
      await openTaskRowMenu("実装");
      fireEvent.click(screen.getByRole("menuitem", { name: "吹き出しを追加" }));
      return waitFor(() => {
        const el = document.querySelector(".sidebar-bubble");
        if (!(el instanceof HTMLElement)) throw new Error("bubble missing");
        return el;
      });
    },
  },
  connection: {
    bubbleId: CHART_LINK_CONN_BUBBLE,
    otherBubbleId: CHART_LINK_CONN_EDIT_OTHER_ID,
    originalText: "繋がり吹き出し",
    otherBubbleText: "別の吹き出し",
    typedText: CHART_LINK_CONN_EDIT_TYPED,
    layout: { left: "199px", top: "71px", width: "140px" },
    anchorTaskId: CHART_LINK_TASK_C,
    barTaskId: CHART_LINK_TASK_C,
    otherRowName: "検証",
    mount: mountConnectionBubbleUnselected,
    mountWithOther: mountConnectionWithOtherBubble,
    mountForDiff: async () => {
      const path = "/tmp/speech-bubble-edit-press/conn-diff.json";
      await mountApp({ path, contents: scheduleJsonFilteredConnectionBubble() }, invoke);
      await waitForMcpScreenBridgeReady(invoke, mcpBridge);
      await dismissFirstRunIfPresent();
      await expandSidebarUntilTask("設計");
      await expandSidebarUntilTask("検証");
      await ensureChartLinkBubblesVisible();
      await openTaskRowMenu("検証");
      fireEvent.click(screen.getByRole("menuitem", { name: "吹き出しを追加" }));
      return waitFor(() => {
        const el = document.querySelector(".sidebar-bubble");
        if (!(el instanceof HTMLElement)) throw new Error("bubble missing");
        return el;
      });
    },
  },
};

async function expectCommittedBubbleWithUndo(
  cfg: PlaceConfig,
  typed: string,
) {
  await expectCommittedBubble(cfg.bubbleId, typed, cfg.layout);
  const undo = screen.getByRole("button", { name: "取り消し" });
  expect(undo).toBeEnabled();
  fireEvent.click(undo);
  await waitFor(() => {
    const restored = document.querySelector(
      `[data-bubble-id="${cfg.bubbleId}"]`,
    );
    expect(restored?.querySelector(".sidebar-bubble-text")?.textContent).toBe(
      cfg.originalText,
    );
  });
  expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
}

async function ensurePlaceChartVisible(place: EditPlace) {
  if (place === "bar") {
    await ensureChartBarBubblesVisible();
  } else if (place === "milestone") {
    await ensureChartMilestoneBubblesVisible();
  } else if (place === "predecessor" || place === "connection") {
    await ensureChartLinkBubblesVisible();
  }
}

function pressChromeHit(target: HTMLElement, button: 0 | 2) {
  const buttons = button === 0 ? 1 : 2;
  fireEvent.pointerDown(target, {
    clientX: 80,
    clientY: 80,
    button,
    buttons,
    pointerId: 1,
    bubbles: true,
    cancelable: true,
  });
  fireEvent.pointerUp(target, {
    clientX: 80,
    clientY: 80,
    button,
    buttons: 0,
    pointerId: 1,
    bubbles: true,
    cancelable: true,
  });
  fireEvent.click(target, { button, bubbles: true, clientX: 80, clientY: 80 });
}

function pressChromeEdge(
  bubble: HTMLElement,
  button: 0 | 2,
) {
  const edge = bubble.querySelector(
    '.sidebar-bubble-edge-hit[data-bubble-edge="right"]',
  );
  if (!(edge instanceof HTMLElement)) throw new Error("edge missing");
  pressChromeHit(edge, button);
}

function pressChromeTopEdge(bubble: HTMLElement, button: 0 | 2) {
  const edge = bubble.querySelector(
    '.sidebar-bubble-edge-hit[data-bubble-edge="top"]',
  );
  if (!(edge instanceof HTMLElement)) throw new Error("top edge missing");
  pressChromeHit(edge, button);
}

function pressChromeBottomEdge(bubble: HTMLElement, button: 0 | 2) {
  const edge = bubble.querySelector(
    '.sidebar-bubble-edge-hit[data-bubble-edge="bottom"]',
  );
  if (!(edge instanceof HTMLElement)) throw new Error("bottom edge missing");
  pressChromeHit(edge, button);
}

function pressChromeTopRightCorner(bubble: HTMLElement, button: 0 | 2) {
  const corner = bubble.querySelector(
    '.sidebar-bubble-corner-hit[data-bubble-corner="top-right"]',
  );
  if (!(corner instanceof HTMLElement)) throw new Error("corner missing");
  pressChromeHit(corner, button);
}

async function pressChromeTail(bubbleId: string, button: 0 | 2) {
  const tail = await waitFor(() => {
    const el = document.querySelector(
      `.sidebar-bubble-tail-hit[data-bubble-id="${bubbleId}"]`,
    );
    if (el == null) throw new Error("tail hit missing");
    return el;
  });
  const buttons = button === 0 ? 1 : 2;
  fireEvent.pointerDown(tail, {
    clientX: 80,
    clientY: 80,
    button,
    buttons,
    pointerId: 1,
    bubbles: true,
    cancelable: true,
  });
  fireEvent.pointerMove(tail, {
    clientX: 110,
    clientY: 110,
    button,
    buttons,
    pointerId: 1,
    bubbles: true,
    cancelable: true,
  });
  fireEvent.pointerUp(tail, {
    clientX: 110,
    clientY: 110,
    button,
    buttons: 0,
    pointerId: 1,
    bubbles: true,
    cancelable: true,
  });
  fireEvent.click(tail, {
    button,
    bubbles: true,
    clientX: 110,
    clientY: 110,
  });
}

function pressRow(row: HTMLElement, button: 0 | 2) {
  const buttons = button === 0 ? 1 : 2;
  fireEvent.pointerDown(row, {
    clientX: 8,
    clientY: 8,
    button,
    buttons,
    pointerId: 1,
    bubbles: true,
    cancelable: true,
  });
  fireEvent.pointerUp(row, {
    clientX: 8,
    clientY: 8,
    button,
    buttons: 0,
    pointerId: 1,
    bubbles: true,
    cancelable: true,
  });
  fireEvent.click(row, { button, bubbles: true, clientX: 8, clientY: 8 });
}

async function pressTodayButton(button: 0 | 2) {
  const today = screen.getByRole("button", { name: "今日" });
  const buttons = button === 0 ? 1 : 2;
  fireEvent.pointerDown(today, {
    clientX: 8,
    clientY: 8,
    button,
    buttons,
    pointerId: 1,
    bubbles: true,
    cancelable: true,
  });
  fireEvent.pointerUp(today, {
    clientX: 8,
    clientY: 8,
    button,
    buttons: 0,
    pointerId: 1,
    bubbles: true,
    cancelable: true,
  });
  fireEvent.click(today, { button, bubbles: true, clientX: 8, clientY: 8 });
  await vi.advanceTimersByTimeAsync(0);
  await flushMicrotasks(60);
}

async function getTextarea(bubble: HTMLElement): Promise<HTMLTextAreaElement> {
  return waitFor(() => {
    const el = bubble.querySelector(".sidebar-bubble-textarea");
    if (!(el instanceof HTMLTextAreaElement)) throw new Error("textarea missing");
    return el;
  });
}

type CaseSuffix =
  | "textareaPointerDownKeepsEditing"
  | "textareaContextMenuKeepsEditing"
  | "edgePressCommitsAndKeepsSelection"
  | "topEdgePressCommitsAndKeepsSelection"
  | "bottomEdgePressCommitsAndKeepsSelection"
  | "cornerPressCommitsAndKeepsSelection"
  | "shellPressCommitsAndKeepsSelection"
  | "tailPressCommitsAndKeepsSelection"
  | "otherBubblePressCommitsAndKeepsSelection"
  | "otherBubbleTextPressCommitsAndKeepsSelection"
  | "otherRowPressCommitsAndKeepsSelection"
  | "otherBarPressCommitsAndKeepsSelection"
  | "emptyPressCommitsAndKeepsSelection"
  | "secondRowClickSelectsRow"
  | "undoClickRuns"
  | "todayClickRuns"
  | "diffStripHandleClickRuns"
  | "unchangedTextLeavesUndoDisabled"
  | "blankTextNotSaved";

async function runEditPressCase(place: EditPlace, suffix: CaseSuffix) {
  const cfg = PLACE_CONFIG[place];
  resetKonvaTestState();
  switch (suffix) {
    case "textareaPointerDownKeepsEditing": {
      const bubble = await cfg.mount();
      await enterBubbleEdit(bubble, cfg.typedText);
      const textarea = await getTextarea(bubble);
      let observed: PointerEvent | undefined;
      const onCap = (event: Event) => {
        observed = event as PointerEvent;
      };
      document.addEventListener("pointerdown", onCap, true);
      fireEvent.pointerDown(textarea, {
        clientX: 80,
        clientY: 80,
        button: 0,
        buttons: 1,
        pointerId: 1,
        bubbles: true,
        cancelable: true,
      });
      const textareaPointerDown = observed;
      if (textareaPointerDown == null) throw new Error("pointerdown missing");
      expect(textareaPointerDown.defaultPrevented).toBe(false);
      document.removeEventListener("pointerdown", onCap, true);
      const shell = document.querySelector(`[data-bubble-id="${cfg.bubbleId}"]`);
      if (!(shell instanceof HTMLElement)) throw new Error("shell missing");
      expect(document.querySelectorAll(".sidebar-bubble-textarea")).toHaveLength(1);
      expect(shell.querySelectorAll(".sidebar-bubble-textarea")).toHaveLength(1);
      expect(textarea.value).toBe(cfg.typedText);
      expect(document.querySelectorAll('[role="menu"]')).toHaveLength(0);
      break;
    }
    case "textareaContextMenuKeepsEditing": {
      const bubble = await cfg.mount();
      await enterBubbleEdit(bubble, cfg.typedText);
      const textarea = await getTextarea(bubble);
      const menuEvent = new MouseEvent("contextmenu", {
        bubbles: true,
        cancelable: true,
        button: 2,
      });
      textarea.dispatchEvent(menuEvent);
      expect(menuEvent.defaultPrevented).toBe(false);
      const shell = document.querySelector(`[data-bubble-id="${cfg.bubbleId}"]`);
      if (!(shell instanceof HTMLElement)) throw new Error("shell missing");
      expect(document.querySelectorAll('[role="menu"]')).toHaveLength(0);
      expect(shell.querySelectorAll(".sidebar-bubble-textarea")).toHaveLength(1);
      expect(textarea.value).toBe(cfg.typedText);
      break;
    }
    case "edgePressCommitsAndKeepsSelection": {
      for (const button of [0, 2] as const) {
        cleanup();
        localStorage.clear();
        resetKonvaTestState();
        const bubble = await cfg.mount();
        await enterBubbleEdit(bubble, cfg.typedText);
        pressChromeEdge(bubble, button);
        await expectCommittedBubble(cfg.bubbleId, cfg.typedText, cfg.layout);
      }
      break;
    }
    case "topEdgePressCommitsAndKeepsSelection": {
      for (const button of [0, 2] as const) {
        cleanup();
        localStorage.clear();
        resetKonvaTestState();
        const bubble = await cfg.mount();
        await enterBubbleEdit(bubble, cfg.typedText);
        pressChromeTopEdge(bubble, button);
        await expectCommittedBubbleWithUndo(cfg, cfg.typedText);
      }
      break;
    }
    case "bottomEdgePressCommitsAndKeepsSelection": {
      for (const button of [0, 2] as const) {
        cleanup();
        localStorage.clear();
        resetKonvaTestState();
        const bubble = await cfg.mount();
        await enterBubbleEdit(bubble, cfg.typedText);
        pressChromeBottomEdge(bubble, button);
        await expectCommittedBubbleWithUndo(cfg, cfg.typedText);
      }
      break;
    }
    case "cornerPressCommitsAndKeepsSelection": {
      for (const button of [0, 2] as const) {
        cleanup();
        localStorage.clear();
        resetKonvaTestState();
        const bubble = await cfg.mount();
        await enterBubbleEdit(bubble, cfg.typedText);
        pressChromeTopRightCorner(bubble, button);
        await expectCommittedBubbleWithUndo(cfg, cfg.typedText);
      }
      break;
    }
    case "shellPressCommitsAndKeepsSelection": {
      for (const button of [0, 2] as const) {
        cleanup();
        localStorage.clear();
        resetKonvaTestState();
        const bubble = await cfg.mount();
        await enterBubbleEdit(bubble, cfg.typedText);
        pressChromeHit(bubble, button);
        await expectCommittedBubbleWithUndo(cfg, cfg.typedText);
      }
      break;
    }
    case "tailPressCommitsAndKeepsSelection": {
      for (const button of [0, 2] as const) {
        cleanup();
        localStorage.clear();
        resetKonvaTestState();
        const bubble = await cfg.mount();
        await enterBubbleEdit(bubble, cfg.typedText);
        await pressChromeTail(cfg.bubbleId, button);
        const shell = await expectCommittedBubble(cfg.bubbleId, cfg.typedText, cfg.layout);
        expect(document.querySelectorAll(".sidebar-bubble-tail-preview")).toHaveLength(0);
        expect(document.querySelectorAll(".sidebar-bubble-retarget-candidate")).toHaveLength(0);
        void shell;
      }
      break;
    }
    case "otherBubblePressCommitsAndKeepsSelection": {
      for (const button of [0, 2] as const) {
        cleanup();
        localStorage.clear();
        resetKonvaTestState();
        const { bubble, otherBody } = await cfg.mountWithOther();
        await enterBubbleEdit(bubble, cfg.typedText);
        const buttons = button === 0 ? 1 : 2;
        fireEvent.pointerDown(otherBody, {
          clientX: 80,
          clientY: 80,
          button,
          buttons,
          pointerId: 1,
          bubbles: true,
          cancelable: true,
        });
        fireEvent.pointerUp(otherBody, {
          clientX: 80,
          clientY: 80,
          button,
          buttons: 0,
          pointerId: 1,
          bubbles: true,
          cancelable: true,
        });
        fireEvent.click(otherBody, {
          button,
          bubbles: true,
          clientX: 80,
          clientY: 80,
        });
        await expectCommittedBubble(cfg.bubbleId, cfg.typedText, cfg.layout);
      }
      break;
    }
    case "otherBubbleTextPressCommitsAndKeepsSelection": {
      for (const button of [0, 2] as const) {
        cleanup();
        localStorage.clear();
        resetKonvaTestState();
        const { bubble, otherBubble, otherText } = await cfg.mountWithOther();
        const otherLeftBefore = otherBubble.style.left;
        const otherTopBefore = otherBubble.style.top;
        const otherWidthBefore = otherBubble.style.width;
        await enterBubbleEdit(bubble, cfg.typedText);
        pressChromeHit(otherText, button);
        await expectCommittedBubbleWithUndo(cfg, cfg.typedText);
        const otherAfter = await waitFor(() => {
          const el = document.querySelector(
            `[data-bubble-id="${cfg.otherBubbleId}"].sidebar-bubble`,
          );
          if (!(el instanceof HTMLElement)) throw new Error("other shell missing");
          if (
            el.querySelector(".sidebar-bubble-text")?.textContent !==
            cfg.otherBubbleText
          ) {
            throw new Error("other text pending");
          }
          return el;
        });
        expect(otherAfter.classList.contains("selected")).toBe(false);
        expect(otherAfter.querySelector(".sidebar-bubble-text")?.textContent).toBe(
          cfg.otherBubbleText,
        );
        expect(otherAfter.style.left).toBe(otherLeftBefore);
        expect(otherAfter.style.top).toBe(otherTopBefore);
        expect(otherAfter.style.width).toBe(otherWidthBefore);
      }
      break;
    }
    case "otherRowPressCommitsAndKeepsSelection": {
      for (const button of [0, 2] as const) {
        cleanup();
        localStorage.clear();
        resetKonvaTestState();
        const bubble = await cfg.mount();
        const row = sidebarTaskRow(cfg.otherRowName);
        expect(row.classList.contains("selected")).toBe(false);
        await enterBubbleEdit(bubble, cfg.typedText);
        pressRow(row, button);
        const shell = await expectCommittedBubble(cfg.bubbleId, cfg.typedText, cfg.layout);
        expect(row.classList.contains("selected")).toBe(false);
        expect(row.getAttribute("aria-selected")).toBe("false");
        void shell;
      }
      break;
    }
    case "otherBarPressCommitsAndKeepsSelection": {
      for (const button of [0, 2] as const) {
        cleanup();
        localStorage.clear();
        resetKonvaTestState();
        const bubble = await cfg.mount();
        const row = sidebarTaskRow(cfg.otherRowName);
        let pointerTarget: EventTarget | null;
        const onCap = (evt: PointerEvent) => {
          pointerTarget = evt.target;
        };
        document.addEventListener("pointerdown", onCap, true);
        try {
          await enterBubbleEdit(bubble, cfg.typedText);
          const canvas = topListeningCanvas();
          const point = clientPointOnTaskBar(cfg.barTaskId);
          pointerTarget = null;
          dispatchPointerSequence(canvas, point, button);
          expect(pointerTarget).toBe(canvas);
          await expectCommittedBubble(cfg.bubbleId, cfg.typedText, cfg.layout);
          expect(row.classList.contains("selected")).toBe(false);
        } finally {
          document.removeEventListener("pointerdown", onCap, true);
        }
      }
      break;
    }
    case "emptyPressCommitsAndKeepsSelection": {
      for (const button of [0, 2] as const) {
        cleanup();
        localStorage.clear();
        resetKonvaTestState();
        const bubble = await cfg.mount();
        let pointerTarget: EventTarget | null;
        const onCap = (evt: PointerEvent) => {
          pointerTarget = evt.target;
        };
        document.addEventListener("pointerdown", onCap, true);
        try {
          await enterBubbleEdit(bubble, cfg.typedText);
          const canvas = topListeningCanvas();
          const point = clientPointOnEmptyChart();
          pointerTarget = null;
          dispatchPointerSequence(canvas, point, button);
          expect(pointerTarget).toBe(canvas);
          await expectCommittedBubble(cfg.bubbleId, cfg.typedText, cfg.layout);
        } finally {
          document.removeEventListener("pointerdown", onCap, true);
        }
      }
      break;
    }
    case "secondRowClickSelectsRow": {
      const bubble = await cfg.mount();
      const row = sidebarTaskRow(cfg.otherRowName);
      await enterBubbleEdit(bubble, cfg.typedText);
      pressRow(row, 0);
      const shell = document.querySelector(`[data-bubble-id="${cfg.bubbleId}"]`);
      if (!(shell instanceof HTMLElement)) throw new Error("shell missing");
      expect(shell.querySelectorAll(".sidebar-bubble-textarea")).toHaveLength(0);
      expect(shell.querySelector(".sidebar-bubble-text")?.textContent).toBe(cfg.typedText);
      expect(shell.classList.contains("selected")).toBe(true);
      expect(row.classList.contains("selected")).toBe(false);
      expect(row.getAttribute("aria-selected")).toBe("false");
      fireEvent.pointerDown(row, {
        clientX: 8,
        clientY: 8,
        button: 0,
        buttons: 1,
        pointerId: 2,
        bubbles: true,
        cancelable: true,
      });
      fireEvent.pointerUp(row, {
        clientX: 8,
        clientY: 8,
        button: 0,
        buttons: 0,
        pointerId: 2,
        bubbles: true,
        cancelable: true,
      });
      fireEvent.click(row, { button: 0, bubbles: true, clientX: 8, clientY: 8 });
      expect(row.classList.contains("selected")).toBe(true);
      expect(row.getAttribute("aria-selected")).toBe("true");
      break;
    }
    case "undoClickRuns": {
      let observed: PointerEvent | undefined;
      const onCap = (event: Event) => {
        observed = event as PointerEvent;
      };
      document.addEventListener("pointerdown", onCap, true);
      const bubble = await cfg.mount();
      await enterBubbleEdit(bubble, cfg.typedText);
      const undo = screen.getByRole("button", { name: "取り消し" });
      fireEvent.pointerDown(undo, {
      buttons: 1,
        button: 0,
        bubbles: true,
        cancelable: true,
        pointerId: 1,
      });
      const commitPointerDown = observed;
      if (commitPointerDown == null) throw new Error("pointerdown missing");
      expect(commitPointerDown.defaultPrevented).toBe(false);
      document.removeEventListener("pointerdown", onCap, true);
      fireEvent.click(undo);
      const shell = await waitFor(() => {
        const el = document.querySelector(`[data-bubble-id="${cfg.bubbleId}"]`);
        if (!(el instanceof HTMLElement)) throw new Error("shell missing");
        if (el.querySelector(".sidebar-bubble-text")?.textContent !== cfg.originalText) {
          throw new Error("text pending");
        }
        return el;
      });
      expect(shell.querySelectorAll(".sidebar-bubble-textarea")).toHaveLength(0);
      expect(shell.classList.contains("selected")).toBe(true);
      expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
      break;
    }
    case "todayClickRuns": {
      vi.setSystemTime(new Date(2026, 3, 15, 12, 0, 0));
      const anchorBefore =
        place === "sidebar" || place === "milestone"
          ? -352
          : place === "bar"
            ? -374
            : place === "predecessor"
              ? -242
              : -374;
      const anchorAfter =
        place === "sidebar" || place === "bar" || place === "milestone"
          ? -268
          : place === "predecessor"
            ? -158
            : -246;
      let observed: PointerEvent | undefined;
      const onCap = (event: Event) => {
        observed = event as PointerEvent;
      };
      document.addEventListener("pointerdown", onCap, true);
      const bubble = await cfg.mount();
      if (place === "sidebar") {
        await runMcpTool(mcpBridge, MCP_TOOL_SET_VIEW, { scrollX: 800, scrollY: 0 });
        await waitFor(() => {
          expect(readTaskAnchorX(cfg.anchorTaskId)).toBe(anchorBefore);
        });
        await enterBubbleEdit(bubble, cfg.typedText);
        expect(readTaskAnchorX(cfg.anchorTaskId)).toBe(anchorBefore);
      } else {
        await enterBubbleEdit(bubble, cfg.typedText);
        await runMcpTool(mcpBridge, MCP_TOOL_SET_VIEW, { scrollX: 800, scrollY: 0 });
        await waitFor(() => {
          expect(readTaskAnchorX(cfg.anchorTaskId)).toBe(anchorBefore);
        });
        expect(readTaskAnchorX(cfg.anchorTaskId)).toBe(anchorBefore);
      }
      const today = screen.getByRole("button", { name: "今日" });
      fireEvent.pointerDown(today, {
      buttons: 1,
        button: 0,
        bubbles: true,
        cancelable: true,
        pointerId: 1,
      });
      const commitPointerDown = observed;
      if (commitPointerDown == null) throw new Error("pointerdown missing");
      expect(commitPointerDown.defaultPrevented).toBe(false);
      document.removeEventListener("pointerdown", onCap, true);
      fireEvent.click(today);
      await waitFor(() => {
        expect(readTaskAnchorX(cfg.anchorTaskId)).toBe(anchorAfter);
      });
      if (place !== "sidebar") {
        await runMcpTool(mcpBridge, MCP_TOOL_SET_VIEW, { scrollX: 0, scrollY: 0 });
        await ensurePlaceChartVisible(place);
      }
      const shell = await waitFor(() => {
        const el = document.querySelector(`[data-bubble-id="${cfg.bubbleId}"]`);
        if (!(el instanceof HTMLElement)) throw new Error("shell missing");
        if (el.querySelector(".sidebar-bubble-text")?.textContent !== cfg.typedText) {
          throw new Error("text pending");
        }
        return el;
      });
      expect(shell.querySelectorAll(".sidebar-bubble-textarea")).toHaveLength(0);
      expect(shell.classList.contains("selected")).toBe(true);
      break;
    }
    case "diffStripHandleClickRuns": {
      let observedDiffPointer: PointerEvent | undefined;
      const onDiffCap = (event: Event) => {
        observedDiffPointer = event as PointerEvent;
      };
      document.addEventListener("pointerdown", onDiffCap, true);
      const bubble = await cfg.mountForDiff();
      const textarea = await waitFor(() => {
        const existing = bubble.querySelector(".sidebar-bubble-textarea");
        if (existing instanceof HTMLTextAreaElement) return existing;
        const body = bubble.querySelector(".sidebar-bubble-body");
        if (body instanceof HTMLElement) {
          fireEvent.doubleClick(body);
        }
        const el = bubble.querySelector(".sidebar-bubble-textarea");
        if (!(el instanceof HTMLTextAreaElement)) throw new Error("textarea missing");
        return el;
      });
      fireEvent.change(textarea, { target: { value: DIFF_EDITED_TEXT } });
      await waitFor(() => {
        expect(screen.getByRole("button", { name: /^差分$/ })).toBeInTheDocument();
      });
      const diffHandle = screen.getByRole("button", { name: /^差分$/ });
      fireEvent.pointerDown(diffHandle, {
      buttons: 1,
        button: 0,
        bubbles: true,
        cancelable: true,
        pointerId: 1,
      });
      const diffPointerDown = observedDiffPointer;
      if (diffPointerDown == null) throw new Error("pointerdown missing");
      expect(diffPointerDown.defaultPrevented).toBe(false);
      document.removeEventListener("pointerdown", onDiffCap, true);
      fireEvent.click(
        await waitFor(() => screen.getByRole("button", { name: /^差分$/ })),
        { bubbles: true, cancelable: true },
      );
      expect(screen.getByRole("region", { name: "差分" })).toBeInTheDocument();
      expect(document.querySelector(".diff-strip-handle")).toBeNull();
      expect(bubble.querySelector(".sidebar-bubble-textarea")).toBeNull();
      expect(bubble.classList.contains("selected")).toBe(true);
      expect(document.querySelectorAll('[role="menu"]')).toHaveLength(0);
      expect(within(bubble).getByText(DIFF_EDITED_TEXT)).toBeInTheDocument();
      break;
    }
    case "unchangedTextLeavesUndoDisabled": {
      for (const button of [0, 2] as const) {
        cleanup();
        localStorage.clear();
        resetKonvaTestState();
        const bubble = await cfg.mount();
        const body = bubble.querySelector(".sidebar-bubble-body");
        if (!(body instanceof HTMLElement)) throw new Error("body missing");
        fireEvent.doubleClick(body);
        await getTextarea(bubble);
        await pressTodayButton(button);
        if (place !== "sidebar") {
          await runMcpTool(mcpBridge, MCP_TOOL_SET_VIEW, { scrollX: 0, scrollY: 0 });
          await ensurePlaceChartVisible(place);
        }
        const shell = await waitFor(() => {
          const el = document.querySelector(`[data-bubble-id="${cfg.bubbleId}"]`);
          if (!(el instanceof HTMLElement)) throw new Error("shell pending");
          if (el.querySelectorAll(".sidebar-bubble-textarea").length !== 0) {
            throw new Error("textarea pending");
          }
          return el;
        });
        expect(shell.querySelector(".sidebar-bubble-text")?.textContent).toBe(cfg.originalText);
        expect(shell.classList.contains("selected")).toBe(true);
        expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
        expect(document.querySelectorAll('[role="menu"]')).toHaveLength(0);
        expect(shell.style.left).toBe(cfg.layout.left);
        expect(shell.style.top).toBe(cfg.layout.top);
        expect(shell.style.width).toBe(cfg.layout.width);
      }
      break;
    }
    case "blankTextNotSaved": {
      for (const button of [0, 2] as const) {
        for (const blankValue of ["   ", ""] as const) {
          cleanup();
          localStorage.clear();
          resetKonvaTestState();
          const bubble = await cfg.mount();
          const body = bubble.querySelector(".sidebar-bubble-body");
          if (!(body instanceof HTMLElement)) throw new Error("body missing");
          fireEvent.doubleClick(body);
          const textarea = await getTextarea(bubble);
          fireEvent.change(textarea, { target: { value: blankValue } });
          await pressTodayButton(button);
          if (place !== "sidebar") {
            await runMcpTool(mcpBridge, MCP_TOOL_SET_VIEW, { scrollX: 0, scrollY: 0 });
            await ensurePlaceChartVisible(place);
          }
          const shell = await waitFor(() => {
            const el = document.querySelector(`[data-bubble-id="${cfg.bubbleId}"]`);
            if (!(el instanceof HTMLElement)) throw new Error("shell pending");
            if (el.querySelectorAll(".sidebar-bubble-textarea").length !== 0) {
              throw new Error("textarea pending");
            }
            return el;
          });
          expect(shell.querySelector(".sidebar-bubble-text")?.textContent).toBe(cfg.originalText);
          expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
        }
      }
      break;
    }
    default: {
      const _exhaustive: never = suffix;
      throw new Error(`unknown case ${_exhaustive}`);
    }
  }
}

const EDIT_PRESS_TEXTAREA_POINTER_DOWN_CASES: Array<[string, EditPlace]> = [
  ["editPress_sidebar_textareaPointerDownKeepsEditing", "sidebar"],
  ["editPress_bar_textareaPointerDownKeepsEditing", "bar"],
  ["editPress_milestone_textareaPointerDownKeepsEditing", "milestone"],
  ["editPress_predecessor_textareaPointerDownKeepsEditing", "predecessor"],
  ["editPress_connection_textareaPointerDownKeepsEditing", "connection"],
];

const EDIT_PRESS_TEXTAREA_CONTEXT_MENU_CASES: Array<[string, EditPlace]> = [
  ["editPress_sidebar_textareaContextMenuKeepsEditing", "sidebar"],
  ["editPress_bar_textareaContextMenuKeepsEditing", "bar"],
  ["editPress_milestone_textareaContextMenuKeepsEditing", "milestone"],
  ["editPress_predecessor_textareaContextMenuKeepsEditing", "predecessor"],
  ["editPress_connection_textareaContextMenuKeepsEditing", "connection"],
];

const EDIT_PRESS_EDGE_PRESS_CASES: Array<[string, EditPlace]> = [
  ["editPress_sidebar_edgePressCommitsAndKeepsSelection", "sidebar"],
  ["editPress_bar_edgePressCommitsAndKeepsSelection", "bar"],
  ["editPress_milestone_edgePressCommitsAndKeepsSelection", "milestone"],
  ["editPress_predecessor_edgePressCommitsAndKeepsSelection", "predecessor"],
  ["editPress_connection_edgePressCommitsAndKeepsSelection", "connection"],
];

const EDIT_PRESS_TOP_EDGE_PRESS_CASES: Array<[string, EditPlace]> = [
  ["editPress_sidebar_topEdgePressCommitsAndKeepsSelection", "sidebar"],
  ["editPress_bar_topEdgePressCommitsAndKeepsSelection", "bar"],
  ["editPress_milestone_topEdgePressCommitsAndKeepsSelection", "milestone"],
  ["editPress_predecessor_topEdgePressCommitsAndKeepsSelection", "predecessor"],
  ["editPress_connection_topEdgePressCommitsAndKeepsSelection", "connection"],
];

const EDIT_PRESS_BOTTOM_EDGE_PRESS_CASES: Array<[string, EditPlace]> = [
  ["editPress_sidebar_bottomEdgePressCommitsAndKeepsSelection", "sidebar"],
  ["editPress_bar_bottomEdgePressCommitsAndKeepsSelection", "bar"],
  ["editPress_milestone_bottomEdgePressCommitsAndKeepsSelection", "milestone"],
  ["editPress_predecessor_bottomEdgePressCommitsAndKeepsSelection", "predecessor"],
  ["editPress_connection_bottomEdgePressCommitsAndKeepsSelection", "connection"],
];

const EDIT_PRESS_CORNER_PRESS_CASES: Array<[string, EditPlace]> = [
  ["editPress_sidebar_cornerPressCommitsAndKeepsSelection", "sidebar"],
  ["editPress_bar_cornerPressCommitsAndKeepsSelection", "bar"],
  ["editPress_milestone_cornerPressCommitsAndKeepsSelection", "milestone"],
  ["editPress_predecessor_cornerPressCommitsAndKeepsSelection", "predecessor"],
  ["editPress_connection_cornerPressCommitsAndKeepsSelection", "connection"],
];

const EDIT_PRESS_SHELL_PRESS_CASES: Array<[string, EditPlace]> = [
  ["editPress_sidebar_shellPressCommitsAndKeepsSelection", "sidebar"],
  ["editPress_bar_shellPressCommitsAndKeepsSelection", "bar"],
  ["editPress_milestone_shellPressCommitsAndKeepsSelection", "milestone"],
  ["editPress_predecessor_shellPressCommitsAndKeepsSelection", "predecessor"],
  ["editPress_connection_shellPressCommitsAndKeepsSelection", "connection"],
];

const EDIT_PRESS_TAIL_PRESS_CASES: Array<[string, EditPlace]> = [
  ["editPress_sidebar_tailPressCommitsAndKeepsSelection", "sidebar"],
  ["editPress_bar_tailPressCommitsAndKeepsSelection", "bar"],
  ["editPress_milestone_tailPressCommitsAndKeepsSelection", "milestone"],
  ["editPress_predecessor_tailPressCommitsAndKeepsSelection", "predecessor"],
  ["editPress_connection_tailPressCommitsAndKeepsSelection", "connection"],
];

const EDIT_PRESS_OTHER_BUBBLE_PRESS_CASES: Array<[string, EditPlace]> = [
  ["editPress_sidebar_otherBubblePressCommitsAndKeepsSelection", "sidebar"],
  ["editPress_bar_otherBubblePressCommitsAndKeepsSelection", "bar"],
  ["editPress_milestone_otherBubblePressCommitsAndKeepsSelection", "milestone"],
  ["editPress_predecessor_otherBubblePressCommitsAndKeepsSelection", "predecessor"],
  ["editPress_connection_otherBubblePressCommitsAndKeepsSelection", "connection"],
];

const EDIT_PRESS_OTHER_BUBBLE_TEXT_PRESS_CASES: Array<[string, EditPlace]> = [
  ["editPress_sidebar_otherBubbleTextPressCommitsAndKeepsSelection", "sidebar"],
  ["editPress_bar_otherBubbleTextPressCommitsAndKeepsSelection", "bar"],
  ["editPress_milestone_otherBubbleTextPressCommitsAndKeepsSelection", "milestone"],
  ["editPress_predecessor_otherBubbleTextPressCommitsAndKeepsSelection", "predecessor"],
  ["editPress_connection_otherBubbleTextPressCommitsAndKeepsSelection", "connection"],
];

const EDIT_PRESS_OTHER_ROW_PRESS_CASES: Array<[string, EditPlace]> = [
  ["editPress_sidebar_otherRowPressCommitsAndKeepsSelection", "sidebar"],
  ["editPress_bar_otherRowPressCommitsAndKeepsSelection", "bar"],
  ["editPress_milestone_otherRowPressCommitsAndKeepsSelection", "milestone"],
  ["editPress_predecessor_otherRowPressCommitsAndKeepsSelection", "predecessor"],
  ["editPress_connection_otherRowPressCommitsAndKeepsSelection", "connection"],
];

const EDIT_PRESS_OTHER_BAR_PRESS_CASES: Array<[string, EditPlace]> = [
  ["editPress_sidebar_otherBarPressCommitsAndKeepsSelection", "sidebar"],
  ["editPress_bar_otherBarPressCommitsAndKeepsSelection", "bar"],
  ["editPress_milestone_otherBarPressCommitsAndKeepsSelection", "milestone"],
  ["editPress_predecessor_otherBarPressCommitsAndKeepsSelection", "predecessor"],
  ["editPress_connection_otherBarPressCommitsAndKeepsSelection", "connection"],
];

const EDIT_PRESS_EMPTY_PRESS_CASES: Array<[string, EditPlace]> = [
  ["editPress_sidebar_emptyPressCommitsAndKeepsSelection", "sidebar"],
  ["editPress_bar_emptyPressCommitsAndKeepsSelection", "bar"],
  ["editPress_milestone_emptyPressCommitsAndKeepsSelection", "milestone"],
  ["editPress_predecessor_emptyPressCommitsAndKeepsSelection", "predecessor"],
  ["editPress_connection_emptyPressCommitsAndKeepsSelection", "connection"],
];

const EDIT_PRESS_SECOND_ROW_CLICK_CASES: Array<[string, EditPlace]> = [
  ["editPress_sidebar_secondRowClickSelectsRow", "sidebar"],
  ["editPress_bar_secondRowClickSelectsRow", "bar"],
  ["editPress_milestone_secondRowClickSelectsRow", "milestone"],
  ["editPress_predecessor_secondRowClickSelectsRow", "predecessor"],
  ["editPress_connection_secondRowClickSelectsRow", "connection"],
];

const EDIT_PRESS_UNDO_CLICK_CASES: Array<[string, EditPlace]> = [
  ["editPress_sidebar_undoClickRuns", "sidebar"],
  ["editPress_bar_undoClickRuns", "bar"],
  ["editPress_milestone_undoClickRuns", "milestone"],
  ["editPress_predecessor_undoClickRuns", "predecessor"],
  ["editPress_connection_undoClickRuns", "connection"],
];

const EDIT_PRESS_TODAY_CLICK_CASES: Array<[string, EditPlace]> = [
  ["editPress_sidebar_todayClickRuns", "sidebar"],
  ["editPress_bar_todayClickRuns", "bar"],
  ["editPress_milestone_todayClickRuns", "milestone"],
  ["editPress_predecessor_todayClickRuns", "predecessor"],
  ["editPress_connection_todayClickRuns", "connection"],
];

const EDIT_PRESS_DIFF_STRIP_HANDLE_CLICK_CASES: Array<[string, EditPlace]> = [
  ["editPress_sidebar_diffStripHandleClickRuns", "sidebar"],
  ["editPress_bar_diffStripHandleClickRuns", "bar"],
  ["editPress_milestone_diffStripHandleClickRuns", "milestone"],
  ["editPress_predecessor_diffStripHandleClickRuns", "predecessor"],
  ["editPress_connection_diffStripHandleClickRuns", "connection"],
];

const EDIT_PRESS_UNCHANGED_TEXT_CASES: Array<[string, EditPlace]> = [
  ["editPress_sidebar_unchangedTextLeavesUndoDisabled", "sidebar"],
  ["editPress_bar_unchangedTextLeavesUndoDisabled", "bar"],
  ["editPress_milestone_unchangedTextLeavesUndoDisabled", "milestone"],
  ["editPress_predecessor_unchangedTextLeavesUndoDisabled", "predecessor"],
  ["editPress_connection_unchangedTextLeavesUndoDisabled", "connection"],
];

const EDIT_PRESS_BLANK_TEXT_CASES: Array<[string, EditPlace]> = [
  ["editPress_sidebar_blankTextNotSaved", "sidebar"],
  ["editPress_bar_blankTextNotSaved", "bar"],
  ["editPress_milestone_blankTextNotSaved", "milestone"],
  ["editPress_predecessor_blankTextNotSaved", "predecessor"],
  ["editPress_connection_blankTextNotSaved", "connection"],
];

describe("SpeechBubbleEditPress", () => {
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

  // feature: EDIT-24
  it.each(ftMatrixCases(EDIT_PRESS_TEXTAREA_POINTER_DOWN_CASES))(
    "%s",
    async (_testName, place) => {
      await runEditPressCase(place, "textareaPointerDownKeepsEditing");
    },
  );

  // feature: EDIT-24
  it.each(ftMatrixCases(EDIT_PRESS_TEXTAREA_CONTEXT_MENU_CASES))(
    "%s",
    async (_testName, place) => {
      await runEditPressCase(place, "textareaContextMenuKeepsEditing");
    },
  );

  // feature: EDIT-24
  // spec: EDIT-24-EDIT-PRESS-OUTSIDE
  it.each(ftMatrixCases(EDIT_PRESS_EDGE_PRESS_CASES))(
    "%s",
    async (_testName, place) => {
      await runEditPressCase(place, "edgePressCommitsAndKeepsSelection");
    },
  );

  // feature: EDIT-24
  // spec: EDIT-24-EDIT-PRESS-OUTSIDE
  it.each(ftMatrixCases(EDIT_PRESS_TOP_EDGE_PRESS_CASES))(
    "%s",
    async (_testName, place) => {
      await runEditPressCase(place, "topEdgePressCommitsAndKeepsSelection");
    },
  );

  // feature: EDIT-24
  // spec: EDIT-24-EDIT-PRESS-OUTSIDE
  it.each(ftMatrixCases(EDIT_PRESS_BOTTOM_EDGE_PRESS_CASES))(
    "%s",
    async (_testName, place) => {
      await runEditPressCase(place, "bottomEdgePressCommitsAndKeepsSelection");
    },
  );

  // feature: EDIT-24
  // spec: EDIT-24-EDIT-PRESS-OUTSIDE
  it.each(ftMatrixCases(EDIT_PRESS_CORNER_PRESS_CASES))(
    "%s",
    async (_testName, place) => {
      await runEditPressCase(place, "cornerPressCommitsAndKeepsSelection");
    },
  );

  // feature: EDIT-24
  // spec: EDIT-24-EDIT-PRESS-OUTSIDE
  it.each(ftMatrixCases(EDIT_PRESS_SHELL_PRESS_CASES))(
    "%s",
    async (_testName, place) => {
      await runEditPressCase(place, "shellPressCommitsAndKeepsSelection");
    },
  );

  // feature: EDIT-24
  // spec: EDIT-24-EDIT-PRESS-OUTSIDE
  it.each(ftMatrixCases(EDIT_PRESS_TAIL_PRESS_CASES))(
    "%s",
    async (_testName, place) => {
      await runEditPressCase(place, "tailPressCommitsAndKeepsSelection");
    },
  );

  // feature: EDIT-24
  // spec: EDIT-24-EDIT-PRESS-OUTSIDE
  it.each(ftMatrixCases(EDIT_PRESS_OTHER_BUBBLE_PRESS_CASES))(
    "%s",
    async (_testName, place) => {
      await runEditPressCase(place, "otherBubblePressCommitsAndKeepsSelection");
    },
  );

  // feature: EDIT-24
  // spec: EDIT-24-EDIT-PRESS-OUTSIDE
  it.each(ftMatrixCases(EDIT_PRESS_OTHER_BUBBLE_TEXT_PRESS_CASES))(
    "%s",
    async (_testName, place) => {
      await runEditPressCase(place, "otherBubbleTextPressCommitsAndKeepsSelection");
    },
  );

  // feature: EDIT-24
  // spec: EDIT-24-EDIT-PRESS-OUTSIDE
  it.each(ftMatrixCases(EDIT_PRESS_OTHER_ROW_PRESS_CASES))(
    "%s",
    async (_testName, place) => {
      await runEditPressCase(place, "otherRowPressCommitsAndKeepsSelection");
    },
  );

  // feature: EDIT-24
  it.each(ftMatrixCases(EDIT_PRESS_OTHER_BAR_PRESS_CASES))(
    "%s",
    async (_testName, place) => {
      await runEditPressCase(place, "otherBarPressCommitsAndKeepsSelection");
    },
  );

  // feature: EDIT-24
  // spec: EDIT-24-EDIT-PRESS-OUTSIDE
  it.each(ftMatrixCases(EDIT_PRESS_EMPTY_PRESS_CASES))(
    "%s",
    async (_testName, place) => {
      await runEditPressCase(place, "emptyPressCommitsAndKeepsSelection");
    },
  );

  // feature: EDIT-24
  it.each(ftMatrixCases(EDIT_PRESS_SECOND_ROW_CLICK_CASES))(
    "%s",
    async (_testName, place) => {
      await runEditPressCase(place, "secondRowClickSelectsRow");
    },
  );

  // feature: EDIT-24
  it.each(ftMatrixCases(EDIT_PRESS_UNDO_CLICK_CASES))(
    "%s",
    async (_testName, place) => {
      await runEditPressCase(place, "undoClickRuns");
    },
  );

  // feature: EDIT-24
  it.each(ftMatrixCases(EDIT_PRESS_TODAY_CLICK_CASES))(
    "%s",
    async (_testName, place) => {
      await runEditPressCase(place, "todayClickRuns");
    },
  );

  // feature: EDIT-24
  it.each(ftMatrixCases(EDIT_PRESS_DIFF_STRIP_HANDLE_CLICK_CASES))(
    "%s",
    async (_testName, place) => {
      await runEditPressCase(place, "diffStripHandleClickRuns");
    },
  );

  // feature: EDIT-24
  it.each(ftMatrixCases(EDIT_PRESS_UNCHANGED_TEXT_CASES))(
    "%s",
    async (_testName, place) => {
      await runEditPressCase(place, "unchangedTextLeavesUndoDisabled");
    },
  );

  // feature: EDIT-24
  // spec: EDIT-24-EDIT-EMPTY-NO-SAVE
  it.each(ftMatrixCases(EDIT_PRESS_BLANK_TEXT_CASES))(
    "%s",
    async (_testName, place) => {
      await runEditPressCase(place, "blankTextNotSaved");
    },
  );

});

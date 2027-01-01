// @vitest-environment jsdom
import React, { useRef } from "react";
import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MCP_TOOL_SET_VIEW } from "../../../mcp/model/mcpToolNames";
import { parseScheduleText } from "../../../schedule-file/model/parseScheduleText";
import { documentToJsonString } from "../../../../core/schedule/serialize";
import type {
  ScheduleDocument,
  Task,
} from "../../../../core/schedule/types";
import { SCHEDULE_SCHEMA_VERSION } from "../../../../core/schedule/types";
import {
  dismissFirstRunIfPresent,
  expandSidebarUntilTask,
  flushMicrotasks,
  installMatchMedia,
  mountApp,
  realPrimaryClick,
} from "../../../../test-support/appDomMount";
import {
  runMcpTool,
  waitForMcpScreenBridgeReady,
  type McpScreenBridgeHarness,
} from "../../test/chartBarBubblesAppHarness";
import {
  CHART_LINK_CAT_TOP,
  CHART_LINK_GRP,
  CHART_LINK_PRED_BUBBLE,
  CHART_LINK_TASK_A,
  CHART_LINK_TASK_B,
  predBubble,
} from "../../test/chartLinkBubblesAppHarness";
import { seedRegressionCatalogs } from "../../../../test-support/scheduleFileFlowTestEnv";
import type { ScheduleFileTauriInvoke } from "../../../../test-support/scheduleFileFlowInvoke";
import { readRegressionText } from "../../../../test-support/searchErrorKeysFixtures";
import type { McpScreenRequest } from "../../../mcp/model/mcpScreenBridgeSnap";

type KonvaHandler = (e: {
  cancelBubble: boolean;
  evt: PointerEvent;
  target: unknown;
}) => void;

const konvaTestState = vi.hoisted(() => ({
  stagePointer: { x: 0, y: 0 },
  bodyStageContextMenu: null as KonvaHandler | null,
  milestoneContextMenus: [] as Array<(clientX: number, clientY: number) => void>,
}));

const widenTimelineSlotForRetarget = vi.hoisted(() => ({ current: false }));

function synthKonvaEvent(
  domEvt: PointerEvent,
  target: unknown,
  handler: KonvaHandler | null | undefined,
) {
  if (handler == null) return;
  handler({
    cancelBubble: false,
    evt: domEvt,
    target,
  });
}

function updateStagePointerFromClient(clientX: number, clientY: number) {
  konvaTestState.stagePointer = {
    x: clientX - TIMELINE_BODY_RECT.left,
    y: clientY - TIMELINE_BODY_RECT.top,
  };
}

vi.mock("react-konva", () => {
  const Pass = ({ children }: { children?: React.ReactNode }) => <>{children}</>;
  const Empty = () => null;

  const Stage = ({
    children,
    onContextMenu,
  }: {
    children?: React.ReactNode;
    onContextMenu?: KonvaHandler;
  }) => {
    const stageStubRef = useRef({
      getStage: () => stageStubRef.current,
      getPointerPosition: () => konvaTestState.stagePointer,
    });
    return (
      <div
        className="konvajs-content"
        ref={(el) => {
          if (el?.closest(".timeline-body")) {
            konvaTestState.bodyStageContextMenu = onContextMenu ?? null;
          }
        }}
      >
        <canvas data-listening="false" />
        <canvas
          data-listening="true"
          data-top-listening-canvas=""
          onContextMenu={(domEvt) => {
            if (!(domEvt.target instanceof HTMLCanvasElement)) return;
            updateStagePointerFromClient(domEvt.clientX, domEvt.clientY);
            domEvt.preventDefault();
            synthKonvaEvent(
              domEvt as unknown as PointerEvent,
              stageStubRef.current,
              onContextMenu,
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
      x?: number;
      y?: number;
      onContextMenu?: KonvaHandler | ((clientX: number, clientY: number) => void);
    }>,
  ) => {
    const { name, children, onContextMenu, draggable, x, y } = props;
    if (name === "task-bar") {
      const handler = onContextMenu as KonvaHandler | undefined;
      return (
        <div
          data-konva-hit="task-bar"
          onContextMenu={(domEvt) => {
            domEvt.preventDefault();
            domEvt.stopPropagation();
            synthKonvaEvent(
              domEvt as unknown as PointerEvent,
              domEvt.target,
              handler,
            );
          }}
        >
          {children}
        </div>
      );
    }
    if (draggable && onContextMenu != null) {
      const handler = onContextMenu as KonvaHandler;
      const konvaX = typeof x === "number" ? x : 0;
      const konvaY = typeof y === "number" ? y : 0;
      return (
        <div
          data-konva-hit="milestone-diamond"
          data-milestone-konva-x={String(konvaX)}
          data-milestone-konva-y={String(konvaY)}
          style={{
            position: "absolute",
            left: konvaX,
            top: konvaY,
            width: 12,
            height: 12,
          }}
          onContextMenu={(domEvt) => {
            domEvt.preventDefault();
            domEvt.stopPropagation();
            synthKonvaEvent(
              domEvt as unknown as PointerEvent,
              domEvt.target,
              handler,
            );
          }}
        >
          {children}
        </div>
      );
    }
    return <Pass>{children}</Pass>;
  };

  const Shape = ({ listening, hitFunc }: { listening?: boolean; hitFunc?: unknown }) => {
    if (listening && hitFunc != null) {
      return <div data-konva-hit="milestone-diamond-shape" />;
    }
    return null;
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

vi.mock("@tauri-apps/api/core", () => ({ isTauri: () => true, invoke }));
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
vi.mock("@tauri-apps/api/app", () => ({ getVersion: async () => "1.12.1" }));
vi.mock("@tauri-apps/api/event", () => ({
  listen: vi.fn(
    (event: string, handler: (payload: { payload: McpScreenRequest }) => void) =>
      new Promise<() => void>((resolve) => {
        if (event === "mcp-screen-request") {
          mcpScreenRequestHandler.current = handler;
        }
        mcpListenDeferred.push({ event, resolve });
      }),
  ),
}));
vi.mock("@tauri-apps/plugin-updater", () => ({ check: vi.fn(async () => null) }));
vi.mock("@tauri-apps/plugin-process", () => ({ relaunch: vi.fn() }));

const TIMELINE_BODY_RECT = { left: 280, top: 140, width: 960, height: 640 };

function installChromePrereqs() {
  class ResizeObserverStub implements ResizeObserver {
    constructor(private readonly callback: ResizeObserverCallback) {}
    observe(target: Element) {
      const width = widenTimelineSlotForRetarget.current ? 1024 : 960;
      const height = widenTimelineSlotForRetarget.current ? 480 : 640;
      if (
        widenTimelineSlotForRetarget.current &&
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
        [{ target, contentRect: new DOMRect(0, 0, width, height) } as ResizeObserverEntry],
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
  konvaTestState.bodyStageContextMenu = null;
  konvaTestState.milestoneContextMenus.length = 0;
}

function makeTask(id: string, name: string, extra?: Partial<Task>): Task {
  return {
    id,
    name,
    start: "2026-04-01",
    end: "2026-04-10",
    assigneeIds: [],
    status: "not-started",
    progress: 0,
    confidence: "committed",
    predecessors: [],
    milestoneId: null,
    ...extra,
  };
}

function scheduleJsonPredecessorLink(broken: boolean): string {
  const doc: ScheduleDocument = {
    schemaVersion: SCHEDULE_SCHEMA_VERSION,
    title: broken ? "add-target-broken-pred" : "add-target-pred",
    milestoneGroups: [],
    milestones: [],
    categories: [
      {
        id: CHART_LINK_CAT_TOP,
        name: "C",
        groups: [
          {
            id: CHART_LINK_GRP,
            name: "G",
            tasks: [
              makeTask(CHART_LINK_TASK_A, "設計", { end: "2026-04-05" }),
              makeTask(CHART_LINK_TASK_B, "実装", {
                start: broken ? "2026-04-01" : "2026-04-06",
                end: "2026-04-12",
                predecessors: [CHART_LINK_TASK_A],
              }),
            ],
          },
        ],
      },
    ],
    bubbles: [],
  };
  return documentToJsonString(doc);
}

function scheduleJsonBrokenPredWithBubble(): string {
  const parsed = parseScheduleText(scheduleJsonPredecessorLink(true));
  if (!parsed.ok) throw new Error(parsed.message);
  const doc = parsed.document;
  doc.bubbles = [
    predBubble({
      id: CHART_LINK_PRED_BUBBLE,
      target: { kind: "predecessor", id: CHART_LINK_TASK_B, peer: CHART_LINK_TASK_A },
    }),
  ];
  return documentToJsonString(doc);
}

function filterPanelRoot(): HTMLElement {
  const panel = document.querySelector(".filter-panel");
  if (!(panel instanceof HTMLElement)) throw new Error("filter panel missing");
  return panel;
}

async function mountFresh(path: string, contents: string) {
  resetKonvaTestState();
  await mountApp({ path, contents }, invoke);
  await waitForMcpScreenBridgeReady(invoke, mcpBridge);
  await dismissFirstRunIfPresent();
}

async function prepareChartView() {
  realPrimaryClick(screen.getByRole("button", { name: "今日" }));
  await runMcpTool(mcpBridge, MCP_TOOL_SET_VIEW, { scrollX: 0, scrollY: 0 });
  await flushMicrotasks(40);
}
function openFilterPanel() {
  const button = screen.getByRole("button", { name: /^絞り込み/ });
  if (button.getAttribute("aria-expanded") !== "true") {
    realPrimaryClick(button);
  }
}

describe("AddSpeechBubbleTargets regression", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 3, 15, 12, 0, 0));
    localStorage.clear();
    installChromePrereqs();
    seedRegressionCatalogs(readRegressionText);
    installMatchMedia();
    invoke.mockReset();
    widenTimelineSlotForRetarget.current = false;
  });

  afterEach(() => {
    cleanup();
    localStorage.clear();
    widenTimelineSlotForRetarget.current = false;
    mcpScreenRequestHandler.current = null;
    mcpListenDeferred.length = 0;
    vi.useRealTimers();
  });

  // feature: EDIT-24
  it("brokenPredecessorRetarget_showsSnapCandidatesAtLiteralPixels", async () => {
    widenTimelineSlotForRetarget.current = true;
    const path = "/tmp/add-speech-bubble/broken-retarget.json";
    await mountFresh(path, scheduleJsonBrokenPredWithBubble());
    await expandSidebarUntilTask("設計");
    await expandSidebarUntilTask("実装");
    openFilterPanel();
    fireEvent.change(within(filterPanelRoot()).getByLabelText("前後"), {
      target: { value: "broken" },
    });
    expect(screen.getByRole("button", { name: "前後: 破綻のみ" })).toBeInTheDocument();
    await prepareChartView();
    await waitFor(() => {
      expect(
        document.querySelectorAll("[data-chart-link-bubble]").length,
      ).toBeGreaterThan(0);
    });
    const bubble = document.querySelector(
      `[data-bubble-id="${CHART_LINK_PRED_BUBBLE}"]`,
    ) as HTMLElement;
    const bubbleBody = bubble.querySelector(".sidebar-bubble-body");
    if (!(bubbleBody instanceof HTMLElement)) throw new Error("body missing");
    realPrimaryClick(bubbleBody);
    const handle = await waitFor(() => {
      const el = document.querySelector(".sidebar-bubble-retarget-handle") as HTMLElement;
      expect(el).not.toBeNull();
      return el;
    });
    const handleRect = handle.getBoundingClientRect();
    fireEvent.pointerDown(handle, {
      buttons: 1,
      button: 0,
      pointerId: 3,
      clientX: handleRect.left + handleRect.width / 2,
      clientY: handleRect.top + handleRect.height / 2,
    });
    fireEvent.pointerMove(handle, {
      buttons: 1,
      pointerId: 3,
      clientX: 4,
      clientY: 4,
    });
    await waitFor(() => {
      const candidates = document.querySelectorAll(
        '.sidebar-bubble-retarget-candidate[data-retarget-link-kind="predecessor"]',
      );
      expect(candidates.length).toBeGreaterThan(0);
    });
    const candidate = document.querySelector(
      '.sidebar-bubble-retarget-candidate[data-retarget-link-kind="predecessor"]',
    ) as HTMLElement;
    expect(Number.parseFloat(candidate.style.left)).toBe(238);
    expect(Number.parseFloat(candidate.style.top)).toBe(76);
    widenTimelineSlotForRetarget.current = false;
  }, 20000);
});

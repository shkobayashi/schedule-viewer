// @vitest-environment jsdom
import React, { useRef } from "react";
import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MCP_TOOL_SET_VIEW } from "../model/mcpToolNames";
import { linkSpeechBubbleAddOffer } from "../model/chartLinkBubbleLayout";
import { bubbleAttachPointOnBox } from "../model/bubbleLayout";
import { parseScheduleText } from "../model/scheduleFile";
import { documentToJsonString } from "../model/serialize";
import type {
  BubbleAttach,
  ScheduleDocument,
  ScheduleId,
  SpeechBubbleTarget,
  Task,
  TaskConnection,
} from "../model/types";
import { SCHEDULE_SCHEMA_VERSION } from "../model/types";
import {
  hitTaskAnchor,
  hitTaskResizeEdge,
  taskBarContainsPoint,
  TASK_HANDLE_WIDTH,
} from "../model/chartHitTest";
import {
  isBrokenLink,
  nearestLinkHit,
  pointOnPolylineAtRatio,
} from "../model/dependencies";
import { LAYOUT_BAR_HEIGHT, LAYOUT_ROW_HEIGHT } from "../model/layoutSizes";
import {
  buildTimelineLinkPolylines,
  type TimelineLinkPolyline,
} from "../model/timelineLinkPolylines";
import { prepareTimelineConnectionArcs } from "../model/timelinePreparedConnectionArcs";
import type { TimelineLiveAnchor } from "../model/timelineLiveAnchors";
import {
  dismissFirstRunIfPresent,
  expandSidebarUntilTask,
  flushMicrotasks,
  installMatchMedia,
  mountApp,
  pressKey,
  realContextMenu,
  realPrimaryClick,
} from "../test/appDomMount";
import {
  CHART_BAR_TASK_A,
  readCurrentScheduleDocument,
  runMcpTool,
  waitForMcpScreenBridgeReady,
  type McpScreenBridgeHarness,
} from "../test/chartBarBubblesAppHarness";
import {
  CHART_LINK_CAT_TOP,
  CHART_LINK_GRP,
  CHART_LINK_PRED_BUBBLE,
  CHART_LINK_TASK_A,
  CHART_LINK_TASK_B,
  CHART_LINK_TASK_C,
  predBubble,
} from "../test/chartLinkBubblesAppHarness";
import {
  CHART_MS_ID,
  CHART_MS_TASK,
} from "../test/chartMilestoneBubblesAppHarness";
import { seedRegressionCatalogs } from "../test/scheduleFileFlowTestEnv";
import type { ScheduleFileTauriInvoke } from "../test/scheduleFileFlowInvoke";
import { readRegressionText } from "../test/searchErrorKeysFixtures";
import type { McpScreenRequest } from "../model/mcpScreenBridgeSnap";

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

const TASK_DESIGN = "e1000001-0000-4000-8000-000000000002";
const PARENT_BUBBLE_ID = "f1000001-0000-4000-8000-000000000099";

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

function mockTimelineBodyRect(): () => void {
  const body = document.querySelector(".timeline-body");
  if (!(body instanceof HTMLElement)) {
    throw new Error("timeline-body missing");
  }
  const rect = new DOMRect(
    TIMELINE_BODY_RECT.left,
    TIMELINE_BODY_RECT.top,
    TIMELINE_BODY_RECT.width,
    TIMELINE_BODY_RECT.height,
  );
  const spy = vi.spyOn(body, "getBoundingClientRect").mockReturnValue(rect);
  return () => spy.mockRestore();
}

function mockChartOverlayRect(): () => void {
  const rect = new DOMRect(
    TIMELINE_BODY_RECT.left,
    TIMELINE_BODY_RECT.top,
    TIMELINE_BODY_RECT.width,
    TIMELINE_BODY_RECT.height,
  );
  const seen = new Set<HTMLElement>();
  const restoreFns: Array<() => void> = [];
  for (const selector of [
    ".chart-bar-bubbles-overlay",
    ".chart-link-bubbles-overlay",
    ".timeline-body",
  ]) {
    const el = document.querySelector(selector);
    if (!(el instanceof HTMLElement) || seen.has(el)) continue;
    seen.add(el);
    restoreFns.push(
      vi.spyOn(el, "getBoundingClientRect").mockReturnValue(rect).mockRestore,
    );
  }
  if (restoreFns.length === 0) throw new Error("chart overlay missing");
  return () => {
    for (const restore of restoreFns) restore();
  };
}

async function addSpeechBubbleOnScrolledLink(
  clientX: number,
  clientY: number,
): Promise<void> {
  openTimelineBodyContextMenu(clientX, clientY);
  const restoreOverlay = mockChartOverlayRect();
  try {
    await chooseAddSpeechBubbleFromMenu();
  } finally {
    restoreOverlay();
  }
}

type AnchorDatum = { id: string; x: number; y: number; right: number };

function readTimelineClipTop(): number {
  const timelineBody = document.querySelector(".timeline-body");
  if (!(timelineBody instanceof HTMLElement)) {
    throw new Error("timeline-body missing");
  }
  const raw = timelineBody.getAttribute("data-timeline-clip-top");
  if (raw == null) throw new Error("data-timeline-clip-top missing");
  const clipTop = Number.parseInt(raw, 10);
  if (!Number.isFinite(clipTop)) throw new Error("clip top invalid");
  return clipTop;
}

function readTaskAnchors(): AnchorDatum[] {
  const timelineBody = document.querySelector(".timeline-body");
  if (!(timelineBody instanceof HTMLElement)) {
    throw new Error("timeline-body missing");
  }
  const raw = timelineBody.getAttribute("data-timeline-task-anchors");
  if (raw == null) throw new Error("data-timeline-task-anchors missing");
  const parsed: unknown = JSON.parse(raw);
  if (!Array.isArray(parsed)) throw new Error("anchors not array");
  return parsed as AnchorDatum[];
}

function openTimelineBodyContextMenu(clientX: number, clientY: number) {
  const restore = mockTimelineBodyRect();
  try {
    updateStagePointerFromClient(clientX, clientY);
    realContextMenu(topListeningCanvas(), clientX, clientY);
  } finally {
    restore();
  }
}

function topListeningCanvas(): HTMLCanvasElement {
  const canvases = document.querySelectorAll(".timeline-body .konvajs-content canvas");
  const top = canvases[1];
  if (!(top instanceof HTMLCanvasElement)) {
    throw new Error("top listening canvas missing");
  }
  return top;
}

function sidebarTaskRow(taskName: string): HTMLElement {
  for (const row of document.querySelectorAll(".sidebar-row.task")) {
    if (!(row instanceof HTMLElement)) continue;
    const label = row.querySelector(".row-label-text");
    if (label?.textContent === taskName) return row;
  }
  throw new Error(`sidebar task row missing: ${taskName}`);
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

function connectionPair(a: string, b: string): TaskConnection {
  return {
    label: "関係",
    taskIds: (a < b ? [a, b] : [b, a]) as [string, string],
  };
}

function scheduleJsonSingleSidebarTask(): string {
  const doc: ScheduleDocument = {
    schemaVersion: SCHEDULE_SCHEMA_VERSION,
    title: "add-target-sidebar",
    milestoneGroups: [],
    milestones: [],
    categories: [
      {
        id: "c1000001-0000-4000-8000-000000000099",
        name: "C",
        groups: [
          {
            id: "d1000001-0000-4000-8000-000000000099",
            name: "G",
            tasks: [makeTask(TASK_DESIGN, "設計")],
          },
        ],
      },
    ],
    bubbles: [],
  };
  return documentToJsonString(doc);
}

function scheduleJsonSingleBarTask(): string {
  const doc: ScheduleDocument = {
    schemaVersion: SCHEDULE_SCHEMA_VERSION,
    title: "add-target-bar",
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
            tasks: [makeTask(CHART_BAR_TASK_A, "設計")],
          },
        ],
      },
    ],
    bubbles: [],
  };
  return documentToJsonString(doc);
}

function scheduleJsonMilestoneNoBubble(): string {
  const doc: ScheduleDocument = {
    schemaVersion: SCHEDULE_SCHEMA_VERSION,
    title: "add-target-ms",
    milestoneGroups: [{ id: "c2000001-0000-4000-8000-000000000001", name: "帯" }],
    milestones: [
      {
        id: CHART_MS_ID,
        name: "リリース",
        date: "2026-04-01",
        confidence: "committed",
        groupId: "c2000001-0000-4000-8000-000000000001",
      },
    ],
    categories: [
      {
        id: "c2000002-0000-4000-8000-000000000002",
        name: "C",
        groups: [
          {
            id: "d2000001-0000-4000-8000-000000000001",
            name: "G",
            tasks: [makeTask(CHART_MS_TASK, "設計")],
          },
        ],
      },
    ],
    bubbles: [],
  };
  return documentToJsonString(doc);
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

function scheduleJsonConnectionLink(): string {
  const doc: ScheduleDocument = {
    schemaVersion: SCHEDULE_SCHEMA_VERSION,
    title: "add-target-conn",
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
              makeTask(CHART_LINK_TASK_A, "設計"),
              makeTask(CHART_LINK_TASK_C, "検証", {
                start: "2026-04-02",
                end: "2026-04-04",
              }),
            ],
          },
        ],
      },
    ],
    connections: [connectionPair(CHART_LINK_TASK_A, CHART_LINK_TASK_C)],
    bubbles: [],
  };
  return documentToJsonString(doc);
}

function scheduleJsonExpandedParentBubble(): string {
  const doc: ScheduleDocument = {
    schemaVersion: SCHEDULE_SCHEMA_VERSION,
    title: "add-target-expanded",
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
            tasks: [makeTask(TASK_DESIGN, "設計")],
          },
        ],
      },
    ],
    bubbles: [
      {
        id: PARENT_BUBBLE_ID,
        target: { kind: "row", id: TASK_DESIGN },
        attach: { side: "right", ratio: 0.5 },
        dx: 12,
        dy: -40,
        width: 160,
        text: "親",
      },
    ],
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

function taskById(doc: ScheduleDocument, id: ScheduleId): Task {
  for (const category of doc.categories) {
    for (const group of category.groups) {
      const task = group.tasks.find((entry) => entry.id === id);
      if (task != null) return task;
    }
  }
  throw new Error(`task missing: ${id}`);
}

function linkAttachAtClick(
  link: {
    fromId: ScheduleId;
    toId: ScheduleId;
    kind?: "predecessor" | "connection";
    broken: boolean;
    points: readonly number[];
  },
  clientX: number,
  clientY: number,
): BubbleAttach {
  const overlayRect = chartOverlayRect();
  const offer = linkSpeechBubbleAddOffer(
    {
      fromId: link.fromId,
      toId: link.toId,
      kind: link.kind ?? "predecessor",
      broken: link.broken,
      points: [...link.points],
    },
    {
      x: clientX - overlayRect.left,
      y: clientY - overlayRect.top,
    },
  );
  if (offer == null) throw new Error("link offer missing");
  return offer.attach;
}

const SCROLLED_ATTACH_SCROLL_X = 80;

const LINK_ATTACH_DISTANCE_RATIOS = [0, 0.25, 0.5, 0.75, 1] as const;

function fixedLinkOfferAttach(
  link: TimelineLinkPolyline,
  pointer: { x: number; y: number },
): BubbleAttach {
  let bestRatio: number = LINK_ATTACH_DISTANCE_RATIOS[0];
  let bestDist = Infinity;
  for (const ratio of LINK_ATTACH_DISTANCE_RATIOS) {
    const bodyPoint = pointOnPolylineAtRatio(link.points, ratio);
    if (bodyPoint == null) continue;
    const dist = Math.hypot(pointer.x - bodyPoint.x, pointer.y - bodyPoint.y);
    if (dist < bestDist) {
      bestDist = dist;
      bestRatio = ratio;
    }
  }
  return { side: "right", ratio: bestRatio };
}

function linkAttachRatioAtViewportPointer(
  points: readonly number[],
  pointer: { x: number; y: number },
  subtractScrollX: number,
): number {
  let bestRatio: number = LINK_ATTACH_DISTANCE_RATIOS[0];
  let bestDist = Infinity;
  for (const ratio of LINK_ATTACH_DISTANCE_RATIOS) {
    const bodyPoint = pointOnPolylineAtRatio(points, ratio);
    if (bodyPoint == null) continue;
    const anchorX = bodyPoint.x - subtractScrollX;
    const dist = Math.hypot(pointer.x - anchorX, pointer.y - bodyPoint.y);
    if (dist < bestDist) {
      bestDist = dist;
      bestRatio = ratio;
    }
  }
  return bestRatio;
}

function scrolledLinkContextPoint(
  doc: ScheduleDocument,
  link: TimelineLinkPolyline,
): { clientX: number; clientY: number; attach: BubbleAttach } {
  let chosen: { clientX: number; clientY: number; attach: BubbleAttach } | null = null;
  const considerBodyPoint = (bodyPoint: { x: number; y: number }): void => {
    if (
      !linkContextMenuPointerAllowed(doc, { ...link, points: [...link.points] }, bodyPoint)
    ) {
      return;
    }
    const linkHit = nearestLinkHit(runtimeTimelinePolylines(doc), bodyPoint.x, bodyPoint.y);
    if (
      linkHit == null ||
      linkHit.fromId !== link.fromId ||
      linkHit.toId !== link.toId
    ) {
      return;
    }
    const pointer = { x: bodyPoint.x, y: bodyPoint.y };
    const attach = fixedLinkOfferAttach(link, pointer);
    const correctRatio = linkAttachRatioAtViewportPointer(link.points, pointer, 0);
    const buggyRatio = linkAttachRatioAtViewportPointer(
      link.points,
      pointer,
      SCROLLED_ATTACH_SCROLL_X,
    );
    if (correctRatio === buggyRatio) return;
    if (
      !LINK_ATTACH_DISTANCE_RATIOS.includes(
        attach.ratio as (typeof LINK_ATTACH_DISTANCE_RATIOS)[number],
      )
    ) {
      return;
    }
    const candidate = {
      clientX: TIMELINE_BODY_RECT.left + bodyPoint.x,
      clientY: TIMELINE_BODY_RECT.top + bodyPoint.y,
      attach,
    };
    if (
      chosen == null ||
      candidate.attach.ratio < chosen.attach.ratio ||
      (candidate.attach.ratio === chosen.attach.ratio &&
        bodyPoint.x < chosen.clientX - TIMELINE_BODY_RECT.left)
    ) {
      chosen = candidate;
    }
  };

  for (let seg = 0; seg < link.points.length - 2; seg += 2) {
    const x1 = link.points[seg]!;
    const y1 = link.points[seg + 1]!;
    const x2 = link.points[seg + 2]!;
    const y2 = link.points[seg + 3]!;
    if (y1 !== y2) continue;
    const clipTop = readTimelineClipTop();
    if (y1 < clipTop + 8) continue;
    const minX = Math.min(x1, x2);
    const maxX = Math.max(x1, x2);
    const span = maxX - minX;
    if (span <= 0) continue;
    const xSamples = [
      minX + span * 0.5,
      minX + span * 0.35,
      minX + span * 0.65,
      minX + span * 0.25,
      minX + span * 0.75,
    ];
    for (const x of xSamples) {
      for (const dx of [0, 1, -1, 2, -2, 3, -3, 4, -4]) {
        considerBodyPoint({ x: x + dx, y: y1 });
      }
    }
  }
  for (let ri = 0; ri <= 40; ri++) {
    const ratio = ri / 40;
    const bodyPoint = pointOnPolylineAtRatio(link.points, ratio);
    if (bodyPoint == null) continue;
    if (bodyPoint.y < readTimelineClipTop() + 8) continue;
    for (const dx of [0, 1, -1, 2, -2, 3, -3]) {
      considerBodyPoint({ x: bodyPoint.x + dx, y: bodyPoint.y });
    }
  }
  if (chosen == null) {
    const pointsDump = link.points.join(",");
    throw new Error(
      `scrolled link point distinguishing ratios not found for ${link.fromId}->${link.toId}; points=${pointsDump}`,
    );
  }
  const picked: { clientX: number; clientY: number; attach: BubbleAttach } = chosen;
  konvaTestState.stagePointer = {
    x: picked.clientX - TIMELINE_BODY_RECT.left,
    y: picked.clientY - TIMELINE_BODY_RECT.top,
  };
  return picked;
}

async function prepareChartViewScrolled() {
  await prepareChartView();
  await runMcpTool(mcpBridge, MCP_TOOL_SET_VIEW, {
    scrollX: SCROLLED_ATTACH_SCROLL_X,
    scrollY: 0,
  });
  await flushMicrotasks(40);
}

function milestoneTopEdgeContextPoint(diamond: HTMLElement): {
  clientX: number;
  clientY: number;
  restoreHostRect: () => void;
} {
  const host = document.querySelector(".timeline-milestone-band-host");
  if (!(host instanceof HTMLElement)) throw new Error("milestone host missing");
  const hostRect = new DOMRect(
    MILESTONE_BAND_HOST_RECT.left,
    MILESTONE_BAND_HOST_RECT.top,
    MILESTONE_BAND_HOST_RECT.width,
    MILESTONE_BAND_HOST_RECT.height,
  );
  const hostRectSpy = vi.spyOn(host, "getBoundingClientRect").mockReturnValue(hostRect);
  const konvaX = Number.parseFloat(diamond.getAttribute("data-milestone-konva-x") ?? "NaN");
  const konvaY = Number.parseFloat(diamond.getAttribute("data-milestone-konva-y") ?? "NaN");
  if (!Number.isFinite(konvaX) || !Number.isFinite(konvaY)) {
    throw new Error("milestone konva position missing");
  }
  const diamondSize = 12;
  const half = diamondSize / 2;
  const topMid = bubbleAttachPointOnBox(
    { left: konvaX - half, top: konvaY - half, width: diamondSize, height: diamondSize },
    { side: "top", ratio: 0.5 },
  );
  return {
    clientX: hostRect.left + topMid.x,
    clientY: hostRect.top + topMid.y,
    restoreHostRect: () => hostRectSpy.mockRestore(),
  };
}

const MILESTONE_BAND_HOST_RECT = { left: 280, top: 100, width: 960, height: 28 };

function milestoneRightEdgeContextPoint(diamond: HTMLElement): {
  clientX: number;
  clientY: number;
  restoreHostRect: () => void;
} {
  const host = document.querySelector(".timeline-milestone-band-host");
  if (!(host instanceof HTMLElement)) throw new Error("milestone host missing");
  const hostRect = new DOMRect(
    MILESTONE_BAND_HOST_RECT.left,
    MILESTONE_BAND_HOST_RECT.top,
    MILESTONE_BAND_HOST_RECT.width,
    MILESTONE_BAND_HOST_RECT.height,
  );
  const hostRectSpy = vi.spyOn(host, "getBoundingClientRect").mockReturnValue(hostRect);
  const konvaX = Number.parseFloat(diamond.getAttribute("data-milestone-konva-x") ?? "NaN");
  const konvaY = Number.parseFloat(diamond.getAttribute("data-milestone-konva-y") ?? "NaN");
  if (!Number.isFinite(konvaX) || !Number.isFinite(konvaY)) {
    throw new Error("milestone konva position missing");
  }
  const diamondSize = 12;
  const rightMid = bubbleAttachPointOnBox(
    { left: konvaX, top: konvaY, width: diamondSize, height: diamondSize },
    { side: "right", ratio: 0.5 },
  );
  return {
    clientX: hostRect.left + rightMid.x,
    clientY: hostRect.top + rightMid.y,
    restoreHostRect: () => hostRectSpy.mockRestore(),
  };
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

async function chooseAddSpeechBubbleFromMenu() {
  const item = await screen.findByRole("menuitem", { name: "吹き出しを追加" });
  realPrimaryClick(item);
}

async function dismissAutoEditIfPresent() {
  const textarea = document.querySelector(".sidebar-bubble-textarea");
  if (textarea instanceof HTMLTextAreaElement) {
    pressKey(textarea, { key: "Enter" });
    await waitFor(() => {
      expect(document.querySelector(".sidebar-bubble-textarea")).toBeNull();
    });
  }
}

async function runUndoExpectCount(countBefore: number) {
  const undoBtn = screen.getByRole("button", { name: "取り消し" });
  realPrimaryClick(undoBtn);
  await waitFor(async () => {
    const doc = await readCurrentScheduleDocument(mcpBridge, invoke);
    expect(doc.bubbles?.length ?? 0).toBe(countBefore);
  });
  expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
}

function assertLatestBubble(
  doc: ScheduleDocument,
  countBefore: number,
  target: SpeechBubbleTarget,
  attach: BubbleAttach,
) {
  const bubbles = doc.bubbles ?? [];
  expect(bubbles).toHaveLength(countBefore + 1);
  const added = bubbles[bubbles.length - 1]!;
  expect(added.target).toEqual(target);
  expect(added.attach).toEqual(attach);
}

function latestBubbleFromDoc(doc: ScheduleDocument) {
  const bubbles = doc.bubbles ?? [];
  expect(bubbles.length).toBeGreaterThan(0);
  return bubbles[bubbles.length - 1]!;
}

const MILESTONE_DIAMOND_EDGE_PX = 11;

function readTailAnchorOverlay(
  bubbleId: string,
  overlaySelector: string,
): { x: number; y: number } {
  const hit = document.querySelector(
    `${overlaySelector} .sidebar-bubble-tail-hit[data-bubble-id="${bubbleId}"]`,
  );
  if (hit == null) throw new Error(`tail hit missing: ${bubbleId}`);
  const x1 = hit.getAttribute("x1");
  const y1 = hit.getAttribute("y1");
  if (x1 == null || y1 == null) throw new Error("tail anchor attrs missing");
  return { x: Number(x1), y: Number(y1) };
}

function expectTailAnchorMatches(
  bubbleId: string,
  overlaySelector: string,
  expected: { x: number; y: number },
) {
  const tail = readTailAnchorOverlay(bubbleId, overlaySelector);
  expect(tail.x).toBe(expected.x);
  expect(tail.y).toBe(expected.y);
}

function sidebarRowEastEdgeMidpointForTask(taskId: ScheduleId): { x: number; y: number } {
  const anchor = readTaskAnchors().find((entry) => entry.id === taskId);
  if (anchor == null) throw new Error(`anchor missing: ${taskId}`);
  return { x: 0, y: anchor.y };
}

function chartBarEastEdgeMidpoint(taskId: ScheduleId): { x: number; y: number } {
  const anchor = readTaskAnchors().find((entry) => entry.id === taskId);
  if (anchor == null) throw new Error(`anchor missing: ${taskId}`);
  return { x: anchor.right, y: anchor.y };
}

function milestoneTopEdgeMidpointOverlay(): { x: number; y: number } {
  const diamond = document.querySelector('[data-konva-hit="milestone-diamond"]');
  if (!(diamond instanceof HTMLElement)) throw new Error("milestone diamond missing");
  const konvaX = Number.parseFloat(diamond.getAttribute("data-milestone-konva-x") ?? "NaN");
  const konvaY = Number.parseFloat(diamond.getAttribute("data-milestone-konva-y") ?? "NaN");
  if (!Number.isFinite(konvaX) || !Number.isFinite(konvaY)) {
    throw new Error("milestone konva position missing");
  }
  const halfEdge = MILESTONE_DIAMOND_EDGE_PX / 2;
  return { x: konvaX, y: konvaY - halfEdge };
}

function linkPolylineAnchorAtSavedRatio(
  doc: ScheduleDocument,
  link: TimelineLinkPolyline,
  attach: BubbleAttach,
): { x: number; y: number } {
  const polylines = runtimeTimelinePolylines(doc, dateToXApril2026Viewport);
  const live = polylines.find(
    (item) =>
      item.kind === link.kind &&
      item.fromId === link.fromId &&
      item.toId === link.toId,
  );
  if (live == null) throw new Error("runtime link missing");
  const bodyPoint = pointOnPolylineAtRatio(live.points, attach.ratio);
  if (bodyPoint == null) throw new Error("polyline ratio point missing");
  return bodyPoint;
}

function parentBubbleAttachPointInOverlay(
  parentId: string,
  attach: BubbleAttach,
): { x: number; y: number } {
  const parent = document.querySelector(`[data-bubble-id="${parentId}"]`);
  if (!(parent instanceof HTMLElement)) throw new Error("parent bubble missing");
  const box = {
    left: Number.parseFloat(parent.style.left),
    top: Number.parseFloat(parent.style.top),
    width: Number.parseFloat(parent.style.width),
    height: parent.offsetHeight,
  };
  return bubbleAttachPointOnBox(box, attach);
}

function collapsedMarkerAttachPointInOverlay(
  parentId: string,
  attach: BubbleAttach,
): { x: number; y: number } {
  const marker = document.querySelector(
    `button.sidebar-bubble-collapsed-marker[data-bubble-id="${parentId}"]`,
  );
  if (!(marker instanceof HTMLElement)) throw new Error("collapsed marker missing");
  const left = Number.parseFloat(marker.style.left);
  const top = Number.parseFloat(marker.style.top);
  const width = Number.parseFloat(marker.style.width);
  const height = Number.parseFloat(marker.style.height);
  return bubbleAttachPointOnBox({ left, top, width, height }, attach);
}

function clientPointOnTaskBarRightMid(taskId: ScheduleId): {
  clientX: number;
  clientY: number;
} {
  const restore = mockTimelineBodyRect();
  try {
    const anchor = readTaskAnchors().find((entry) => entry.id === taskId);
    if (anchor == null) throw new Error(`anchor missing: ${taskId}`);
    return {
      clientX: TIMELINE_BODY_RECT.left + anchor.right,
      clientY: TIMELINE_BODY_RECT.top + anchor.y,
    };
  } finally {
    restore();
  }
}

function chartOverlayRect(): DOMRect {
  const overlay =
    document.querySelector(".chart-bar-bubbles-overlay") ??
    document.querySelector(".timeline-body");
  if (!(overlay instanceof HTMLElement)) {
    throw new Error("chart overlay missing");
  }
  return overlay.getBoundingClientRect();
}

const TIMELINE_BAR_HEIGHT = LAYOUT_BAR_HEIGHT;
const TIMELINE_ROW_HEIGHT = LAYOUT_ROW_HEIGHT;
const TIMELINE_PX_PER_DAY = 8;

function dateToXApril2026(d: Date): number {
  const start = new Date(2026, 2, 26);
  return Math.round((d.getTime() - start.getTime()) / 86_400_000) * TIMELINE_PX_PER_DAY;
}

function visibleRowsFromDocument(doc: ScheduleDocument) {
  return readTaskAnchors().map((anchor) => ({
    type: "task" as const,
    y: anchor.y,
    task: taskById(doc, anchor.id),
  }));
}

function liveAnchorsFromDocument(): Map<ScheduleId, TimelineLiveAnchor> {
  const map = new Map<ScheduleId, TimelineLiveAnchor>();
  for (const anchor of readTaskAnchors()) {
    map.set(anchor.id, {
      x: anchor.x,
      y: anchor.y,
      right: anchor.right,
      linkRight: Math.max(anchor.x + 6, anchor.right),
    });
  }
  return map;
}

function dependencyLinksFromDocument(doc: ScheduleDocument) {
  const links: Array<{ fromId: ScheduleId; toId: ScheduleId; broken: boolean }> = [];
  for (const category of doc.categories) {
    for (const group of category.groups) {
      for (const task of group.tasks) {
        for (const fromId of task.predecessors) {
          const fromTask = taskById(doc, fromId);
          links.push({
            fromId,
            toId: task.id,
            broken: isBrokenLink(fromTask, task),
          });
        }
      }
    }
  }
  return links;
}

function runtimeTimelinePolylines(
  doc: ScheduleDocument,
  dateToX: (d: Date) => number = dateToXApril2026,
) {
  const visibleRows = visibleRowsFromDocument(doc);
  const liveAnchors = liveAnchorsFromDocument();
  const preparedConnectionArcs = prepareTimelineConnectionArcs({
    connections: doc.connections ?? [],
    visibleRows,
    scrollY: 0,
    rowHeight: TIMELINE_ROW_HEIGHT,
    barHeight: TIMELINE_BAR_HEIGHT,
    bodyHeight: 640,
    dateToX,
    pxPerDay: TIMELINE_PX_PER_DAY,
    liveAnchors,
  });
  return buildTimelineLinkPolylines({
    links: dependencyLinksFromDocument(doc),
    preparedConnectionArcs,
    liveAnchors,
    visibleRows,
    dragPreviewOverrides: null,
    barHeight: TIMELINE_BAR_HEIGHT,
  });
}

function dateToXApril2026Viewport(d: Date): number {
  return dateToXApril2026(d) - SCROLLED_ATTACH_SCROLL_X;
}

function runtimePredecessorLink(doc: ScheduleDocument, fromId: ScheduleId, toId: ScheduleId) {
  const link = runtimeTimelinePolylines(doc).find(
    (item) =>
      item.kind === "predecessor" && item.fromId === fromId && item.toId === toId,
  );
  if (link == null) throw new Error("predecessor link missing");
  return link;
}

function runtimeConnectionLink(doc: ScheduleDocument, a: ScheduleId, b: ScheduleId) {
  const id = a < b ? a : b;
  const peer = a < b ? b : a;
  const link = runtimeTimelinePolylines(doc).find(
    (item) => item.kind === "connection" && item.fromId === id && item.toId === peer,
  );
  if (link == null) throw new Error("connection link missing");
  return { link, id, peer };
}

function verticalSegmentMidpoint(
  points: readonly number[],
): { x: number; y: number } | null {
  for (let i = 0; i < points.length - 2; i += 2) {
    const x1 = points[i]!;
    const y1 = points[i + 1]!;
    const x2 = points[i + 2]!;
    const y2 = points[i + 3]!;
    if (x1 === x2 && y1 !== y2) {
      return { x: x1, y: (y1 + y2) / 2 };
    }
  }
  return null;
}

function linkContextMenuPointerAllowed(
  doc: ScheduleDocument,
  link: TimelineLinkPolyline,
  local: { x: number; y: number },
): boolean {
  if (local.y < readTimelineClipTop()) return false;
  const liveAnchors = liveAnchorsFromDocument();
  if (
    hitTaskAnchor(local, liveAnchors.entries(), TIMELINE_BAR_HEIGHT, {
      linkMode: false,
      selectedTaskId: null,
    }) != null
  ) {
    return false;
  }
  if (
    hitTaskResizeEdge(local, liveAnchors.entries(), TIMELINE_BAR_HEIGHT) != null
  ) {
    return false;
  }
  const hit = nearestLinkHit(runtimeTimelinePolylines(doc), local.x, local.y);
  return hit != null && hit.fromId === link.fromId && hit.toId === link.toId;
}

function clientPointOnLinkAwayFromBars(
  doc: ScheduleDocument,
  link: {
    fromId: ScheduleId;
    toId: ScheduleId;
    kind?: "predecessor" | "connection";
    broken: boolean;
    points: readonly number[];
  },
): { clientX: number; clientY: number; ratio: number } {
  const handlePad = TASK_HANDLE_WIDTH / 2;
  const vertical = verticalSegmentMidpoint(link.points);
  if (
    vertical != null &&
    linkContextMenuPointerAllowed(doc, { ...link, points: [...link.points] }, vertical)
  ) {
    konvaTestState.stagePointer = { x: vertical.x, y: vertical.y };
    return {
      clientX: TIMELINE_BODY_RECT.left + vertical.x,
      clientY: TIMELINE_BODY_RECT.top + vertical.y,
      ratio: 0.5,
    };
  }
  for (const ratio of [0.9, 0.8, 0.7, 0.6, 0.5, 0.4, 0.3, 0.2, 0.1, 0, 1]) {
    const bodyPoint = pointOnPolylineAtRatio(link.points, ratio);
    if (bodyPoint == null) continue;
    if (
      !linkContextMenuPointerAllowed(doc, { ...link, points: [...link.points] }, bodyPoint)
    ) {
      continue;
    }
    const blocked = readTaskAnchors().some((anchor) =>
      taskBarContainsPoint(
        bodyPoint,
        { x: anchor.x, y: anchor.y, right: anchor.right },
        TIMELINE_BAR_HEIGHT,
        handlePad,
      ),
    );
    if (blocked) continue;
    konvaTestState.stagePointer = { x: bodyPoint.x, y: bodyPoint.y };
    return {
      clientX: TIMELINE_BODY_RECT.left + bodyPoint.x,
      clientY: TIMELINE_BODY_RECT.top + bodyPoint.y,
      ratio,
    };
  }
  throw new Error("link point clear of task bars not found");
}

function openFilterPanel() {
  const button = screen.getByRole("button", { name: /^絞り込み/ });
  if (button.getAttribute("aria-expanded") !== "true") {
    realPrimaryClick(button);
  }
}

type TableCase = {
  name: string;
  run: () => Promise<void>;
};

describe("AddSpeechBubbleTargets", () => {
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

  const tableCases: TableCase[] = [
    {
      name: "addSpeechBubble_sidebarRow_setsTargetAndOneUndo",
      run: async () => {
        await mountFresh(
          "/tmp/add-speech-bubble/sidebar.json",
          scheduleJsonSingleSidebarTask(),
        );
        await expandSidebarUntilTask("設計");
        const row = sidebarTaskRow("設計");
        const countBefore = 0;
        expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
        realContextMenu(row, 180, 120);
        await chooseAddSpeechBubbleFromMenu();
        await dismissAutoEditIfPresent();
        const doc = await readCurrentScheduleDocument(mcpBridge, invoke);
        assertLatestBubble(
          doc,
          countBefore,
          { kind: "row", id: TASK_DESIGN },
          { side: "right", ratio: 0.5 },
        );
        await runUndoExpectCount(countBefore);
      },
    },
    {
      name: "addSpeechBubble_chartBar_setsTargetAndOneUndo",
      run: async () => {
        await mountFresh(
          "/tmp/add-speech-bubble/bar.json",
          scheduleJsonSingleBarTask(),
        );
        await expandSidebarUntilTask("設計");
        await prepareChartView();
        const point = clientPointOnTaskBarRightMid(CHART_BAR_TASK_A);
        const bar = document.querySelector('[data-konva-hit="task-bar"]');
        if (!(bar instanceof HTMLElement)) throw new Error("task bar hit missing");
        const countBefore = 0;
        expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
        realContextMenu(bar, point.clientX, point.clientY);
        await chooseAddSpeechBubbleFromMenu();
        await dismissAutoEditIfPresent();
        const doc = await readCurrentScheduleDocument(mcpBridge, invoke);
        assertLatestBubble(
          doc,
          countBefore,
          { kind: "bar", id: CHART_BAR_TASK_A },
          { side: "right", ratio: 0.5 },
        );
        await runUndoExpectCount(countBefore);
      },
    },
    {
      name: "addSpeechBubble_milestone_setsTargetAndOneUndo",
      run: async () => {
        await mountFresh(
          "/tmp/add-speech-bubble/ms.json",
          scheduleJsonMilestoneNoBubble(),
        );
        await expandSidebarUntilTask("設計");
        await prepareChartView();
        const diamond = document.querySelector('[data-konva-hit="milestone-diamond"]');
        if (!(diamond instanceof HTMLElement)) throw new Error("milestone diamond missing");
        const point = milestoneRightEdgeContextPoint(diamond);
        const countBefore = 0;
        expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
        try {
          realContextMenu(diamond, point.clientX, point.clientY);
          await chooseAddSpeechBubbleFromMenu();
        } finally {
          point.restoreHostRect();
        }
        await dismissAutoEditIfPresent();
        const doc = await readCurrentScheduleDocument(mcpBridge, invoke);
        assertLatestBubble(
          doc,
          countBefore,
          { kind: "milestone", id: CHART_MS_ID },
          { side: "right", ratio: 0.5 },
        );
        await runUndoExpectCount(countBefore);
      },
    },
    {
      name: "addSpeechBubble_predecessor_setsTargetAndOneUndo",
      run: async () => {
        await mountFresh(
          "/tmp/add-speech-bubble/pred.json",
          scheduleJsonPredecessorLink(false),
        );
        await expandSidebarUntilTask("設計");
        await expandSidebarUntilTask("実装");
        await prepareChartView();
        const scheduleDoc = await readCurrentScheduleDocument(mcpBridge, invoke);
        const link = runtimePredecessorLink(
          scheduleDoc,
          CHART_LINK_TASK_A,
          CHART_LINK_TASK_B,
        );
        const pointHit = clientPointOnLinkAwayFromBars(scheduleDoc, link);
        const expectedAttach = linkAttachAtClick(link, pointHit.clientX, pointHit.clientY);
        const point = pointHit;
        const countBefore = 0;
        expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
        openTimelineBodyContextMenu(point.clientX, point.clientY);
        await chooseAddSpeechBubbleFromMenu();
        await dismissAutoEditIfPresent();
        const doc = await readCurrentScheduleDocument(mcpBridge, invoke);
        assertLatestBubble(
          doc,
          countBefore,
          { kind: "predecessor", id: CHART_LINK_TASK_B, peer: CHART_LINK_TASK_A },
          expectedAttach,
        );
        await runUndoExpectCount(countBefore);
      },
    },
    {
      name: "addSpeechBubble_brokenPredecessor_setsTargetAndOneUndo",
      run: async () => {
        await mountFresh(
          "/tmp/add-speech-bubble/broken-pred.json",
          scheduleJsonPredecessorLink(true),
        );
        await expandSidebarUntilTask("設計");
        await expandSidebarUntilTask("実装");
        await prepareChartView();
        const scheduleDoc = await readCurrentScheduleDocument(mcpBridge, invoke);
        const link = runtimePredecessorLink(
          scheduleDoc,
          CHART_LINK_TASK_A,
          CHART_LINK_TASK_B,
        );
        const pointHit = clientPointOnLinkAwayFromBars(scheduleDoc, link);
        const expectedAttach = linkAttachAtClick(link, pointHit.clientX, pointHit.clientY);
        const point = pointHit;
        const countBefore = 0;
        expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
        openTimelineBodyContextMenu(point.clientX, point.clientY);
        await chooseAddSpeechBubbleFromMenu();
        await dismissAutoEditIfPresent();
        const doc = await readCurrentScheduleDocument(mcpBridge, invoke);
        assertLatestBubble(
          doc,
          countBefore,
          { kind: "predecessor", id: CHART_LINK_TASK_B, peer: CHART_LINK_TASK_A },
          expectedAttach,
        );
        await runUndoExpectCount(countBefore);
      },
    },
    {
      name: "addSpeechBubble_connection_setsTargetAndOneUndo",
      run: async () => {
        await mountFresh(
          "/tmp/add-speech-bubble/conn.json",
          scheduleJsonConnectionLink(),
        );
        await expandSidebarUntilTask("設計");
        await expandSidebarUntilTask("検証");
        await prepareChartView();
        const scheduleDoc = await readCurrentScheduleDocument(mcpBridge, invoke);
        const { link, id, peer } = runtimeConnectionLink(
          scheduleDoc,
          CHART_LINK_TASK_A,
          CHART_LINK_TASK_C,
        );
        const pointHit = clientPointOnLinkAwayFromBars(scheduleDoc, link);
        const expectedAttach = linkAttachAtClick(link, pointHit.clientX, pointHit.clientY);
        const hit = pointHit;
        const countBefore = 0;
        expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
        openTimelineBodyContextMenu(hit.clientX, hit.clientY);
        await chooseAddSpeechBubbleFromMenu();
        await dismissAutoEditIfPresent();
        const doc = await readCurrentScheduleDocument(mcpBridge, invoke);
        assertLatestBubble(
          doc,
          countBefore,
          { kind: "connection", id, peer },
          expectedAttach,
        );
        await runUndoExpectCount(countBefore);
      },
    },
    {
      name: "addSpeechBubble_expandedBubble_setsTargetAndOneUndo",
      run: async () => {
        await mountFresh(
          "/tmp/add-speech-bubble/expanded.json",
          scheduleJsonExpandedParentBubble(),
        );
        await expandSidebarUntilTask("設計");
        const bubble = await waitFor(() => {
          const el = document.querySelector(`[data-bubble-id="${PARENT_BUBBLE_ID}"]`);
          if (!(el instanceof HTMLElement)) throw new Error("bubble missing");
          return el;
        });
        const origin = bubble.offsetParent;
        if (!(origin instanceof HTMLElement)) throw new Error("bubble origin missing");
        const originRect = new DOMRect(280, 140, 960, 640);
        const bubbleLayoutRect = new DOMRect(originRect.left + 12, originRect.top + 40, 160, 40);
        vi.spyOn(origin, "getBoundingClientRect").mockReturnValue(originRect);
        vi.spyOn(bubble, "getBoundingClientRect").mockReturnValue(bubbleLayoutRect);
        const attachPoint = bubbleAttachPointOnBox(
          { left: 12, top: 40, width: 160, height: 40 },
          { side: "right", ratio: 0.5 },
        );
        const countBefore = 1;
        expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
        realContextMenu(
          bubble,
          originRect.left + attachPoint.x,
          originRect.top + attachPoint.y,
        );
        await chooseAddSpeechBubbleFromMenu();
        await dismissAutoEditIfPresent();
        expect(bubble.querySelector(".sidebar-bubble-textarea")).toBeNull();
        const doc = await readCurrentScheduleDocument(mcpBridge, invoke);
        assertLatestBubble(
          doc,
          countBefore,
          { kind: "bubble", id: PARENT_BUBBLE_ID },
          { side: "right", ratio: 0.5 },
        );
        await runUndoExpectCount(countBefore);
      },
    },
    {
      name: "addSpeechBubble_collapsedBubble_setsTargetAndOneUndo",
      run: async () => {
        await mountFresh(
          "/tmp/add-speech-bubble/collapsed.json",
          scheduleJsonExpandedParentBubble(),
        );
        await expandSidebarUntilTask("設計");
        const bubble = await waitFor(() => {
          const el = document.querySelector(`[data-bubble-id="${PARENT_BUBBLE_ID}"]`);
          if (!(el instanceof HTMLElement)) throw new Error("bubble missing");
          return el;
        });
        const toggle = bubble.querySelector(".sidebar-bubble-toggle");
        if (!(toggle instanceof HTMLElement)) throw new Error("toggle missing");
        realPrimaryClick(toggle);
        const marker = await waitFor(() => {
          const el = document.querySelector(
            `button.sidebar-bubble-collapsed-marker[data-bubble-id="${PARENT_BUBBLE_ID}"]`,
          );
          if (!(el instanceof HTMLElement)) throw new Error("marker missing");
          return el;
        });
        const rect = marker.getBoundingClientRect();
        const countBefore = 1;
        expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
        realContextMenu(marker, rect.left + rect.width / 2, rect.top + rect.height / 2);
        await chooseAddSpeechBubbleFromMenu();
        await dismissAutoEditIfPresent();
        expect(
          document.querySelector(
            `button.sidebar-bubble-collapsed-marker[data-bubble-id="${PARENT_BUBBLE_ID}"]`,
          ),
        ).not.toBeNull();
        expect(screen.queryByRole("menuitem", { name: "切り取り" })).toBeNull();
        const doc = await readCurrentScheduleDocument(mcpBridge, invoke);
        assertLatestBubble(
          doc,
          countBefore,
          { kind: "bubble", id: PARENT_BUBBLE_ID },
          { side: "right", ratio: 0.5 },
        );
        await runUndoExpectCount(countBefore);
      },
    },
  ];

  it.each(tableCases.map((row) => [row.name, row.run] as const))(
    "%s",
    async (_name, run) => {
      await run();
    },
    20000,
  );

  const scrolledTableCases: TableCase[] = [
    {
      name: "addSpeechBubble_sidebarRow_scrolledSetsLiteralAttach",
      run: async () => {
        await mountFresh(
          "/tmp/add-speech-bubble/sidebar-scroll.json",
          scheduleJsonSingleSidebarTask(),
        );
        await expandSidebarUntilTask("設計");
        await prepareChartViewScrolled();
        const row = sidebarTaskRow("設計");
        realContextMenu(row, 180, 120);
        await chooseAddSpeechBubbleFromMenu();
        await dismissAutoEditIfPresent();
        const doc = await readCurrentScheduleDocument(mcpBridge, invoke);
        assertLatestBubble(
          doc,
          0,
          { kind: "row", id: TASK_DESIGN },
          { side: "right", ratio: 0.5 },
        );
      },
    },
    {
      name: "addSpeechBubble_chartBar_scrolledSetsLiteralAttach",
      run: async () => {
        await mountFresh(
          "/tmp/add-speech-bubble/bar-scroll.json",
          scheduleJsonSingleBarTask(),
        );
        await expandSidebarUntilTask("設計");
        await prepareChartViewScrolled();
        const point = clientPointOnTaskBarRightMid(CHART_BAR_TASK_A);
        const bar = document.querySelector('[data-konva-hit="task-bar"]');
        if (!(bar instanceof HTMLElement)) throw new Error("task bar hit missing");
        realContextMenu(bar, point.clientX, point.clientY);
        await chooseAddSpeechBubbleFromMenu();
        await dismissAutoEditIfPresent();
        const doc = await readCurrentScheduleDocument(mcpBridge, invoke);
        assertLatestBubble(
          doc,
          0,
          { kind: "bar", id: CHART_BAR_TASK_A },
          { side: "right", ratio: 0.5 },
        );
      },
    },
    {
      name: "addSpeechBubble_milestone_scrolledSetsLiteralAttach",
      run: async () => {
        await mountFresh(
          "/tmp/add-speech-bubble/ms-scroll.json",
          scheduleJsonMilestoneNoBubble(),
        );
        await expandSidebarUntilTask("設計");
        await prepareChartViewScrolled();
        const diamond = document.querySelector('[data-konva-hit="milestone-diamond"]');
        if (!(diamond instanceof HTMLElement)) throw new Error("milestone diamond missing");
        const point = milestoneTopEdgeContextPoint(diamond);
        try {
          realContextMenu(diamond, point.clientX, point.clientY);
          await chooseAddSpeechBubbleFromMenu();
        } finally {
          point.restoreHostRect();
        }
        await dismissAutoEditIfPresent();
        const doc = await readCurrentScheduleDocument(mcpBridge, invoke);
        assertLatestBubble(
          doc,
          0,
          { kind: "milestone", id: CHART_MS_ID },
          { side: "top", ratio: 0.5 },
        );
      },
    },
    {
      name: "addSpeechBubble_predecessor_scrolledSetsLiteralAttach",
      run: async () => {
        await mountFresh(
          "/tmp/add-speech-bubble/pred-scroll.json",
          scheduleJsonPredecessorLink(false),
        );
        await expandSidebarUntilTask("設計");
        await expandSidebarUntilTask("実装");
        await prepareChartViewScrolled();
        const scheduleDoc = await readCurrentScheduleDocument(mcpBridge, invoke);
        const link = runtimePredecessorLink(
          scheduleDoc,
          CHART_LINK_TASK_A,
          CHART_LINK_TASK_B,
        );
        const pointHit = scrolledLinkContextPoint(scheduleDoc, link);
        await addSpeechBubbleOnScrolledLink(pointHit.clientX, pointHit.clientY);
        await dismissAutoEditIfPresent();
        const doc = await readCurrentScheduleDocument(mcpBridge, invoke);
        assertLatestBubble(
          doc,
          0,
          { kind: "predecessor", id: CHART_LINK_TASK_B, peer: CHART_LINK_TASK_A },
          pointHit.attach,
        );
      },
    },
    {
      name: "addSpeechBubble_brokenPredecessor_scrolledSetsLiteralAttach",
      run: async () => {
        await mountFresh(
          "/tmp/add-speech-bubble/broken-pred-scroll.json",
          scheduleJsonPredecessorLink(true),
        );
        await expandSidebarUntilTask("設計");
        await expandSidebarUntilTask("実装");
        await prepareChartViewScrolled();
        const scheduleDoc = await readCurrentScheduleDocument(mcpBridge, invoke);
        const link = runtimePredecessorLink(
          scheduleDoc,
          CHART_LINK_TASK_A,
          CHART_LINK_TASK_B,
        );
        const pointHit = scrolledLinkContextPoint(scheduleDoc, link);
        await addSpeechBubbleOnScrolledLink(pointHit.clientX, pointHit.clientY);
        await dismissAutoEditIfPresent();
        const doc = await readCurrentScheduleDocument(mcpBridge, invoke);
        assertLatestBubble(
          doc,
          0,
          { kind: "predecessor", id: CHART_LINK_TASK_B, peer: CHART_LINK_TASK_A },
          pointHit.attach,
        );
      },
    },
    {
      name: "addSpeechBubble_connection_scrolledSetsLiteralAttach",
      run: async () => {
        await mountFresh(
          "/tmp/add-speech-bubble/conn-scroll.json",
          scheduleJsonConnectionLink(),
        );
        await expandSidebarUntilTask("設計");
        await expandSidebarUntilTask("検証");
        await prepareChartViewScrolled();
        const scheduleDoc = await readCurrentScheduleDocument(mcpBridge, invoke);
        const { link, id, peer } = runtimeConnectionLink(
          scheduleDoc,
          CHART_LINK_TASK_A,
          CHART_LINK_TASK_C,
        );
        const pointHit = scrolledLinkContextPoint(scheduleDoc, link);
        await addSpeechBubbleOnScrolledLink(pointHit.clientX, pointHit.clientY);
        await dismissAutoEditIfPresent();
        const doc = await readCurrentScheduleDocument(mcpBridge, invoke);
        assertLatestBubble(
          doc,
          0,
          { kind: "connection", id, peer },
          pointHit.attach,
        );
      },
    },
    {
      name: "addSpeechBubble_expandedBubble_scrolledSetsLiteralAttach",
      run: async () => {
        await mountFresh(
          "/tmp/add-speech-bubble/expanded-scroll.json",
          scheduleJsonExpandedParentBubble(),
        );
        await expandSidebarUntilTask("設計");
        await prepareChartViewScrolled();
        const bubble = await waitFor(() => {
          const el = document.querySelector(`[data-bubble-id="${PARENT_BUBBLE_ID}"]`);
          if (!(el instanceof HTMLElement)) throw new Error("bubble missing");
          return el;
        });
        const origin = bubble.offsetParent;
        if (!(origin instanceof HTMLElement)) throw new Error("bubble origin missing");
        const originRect = new DOMRect(280, 140, 960, 640);
        const bubbleLayoutRect = new DOMRect(originRect.left + 12, originRect.top + 40, 160, 40);
        vi.spyOn(origin, "getBoundingClientRect").mockReturnValue(originRect);
        vi.spyOn(bubble, "getBoundingClientRect").mockReturnValue(bubbleLayoutRect);
        const attachPoint = bubbleAttachPointOnBox(
          { left: 12, top: 40, width: 160, height: 40 },
          { side: "right", ratio: 0.5 },
        );
        realContextMenu(
          bubble,
          originRect.left + attachPoint.x,
          originRect.top + attachPoint.y,
        );
        await chooseAddSpeechBubbleFromMenu();
        await dismissAutoEditIfPresent();
        const doc = await readCurrentScheduleDocument(mcpBridge, invoke);
        assertLatestBubble(
          doc,
          1,
          { kind: "bubble", id: PARENT_BUBBLE_ID },
          { side: "right", ratio: 0.5 },
        );
      },
    },
    {
      name: "addSpeechBubble_collapsedBubble_scrolledSetsLiteralAttach",
      run: async () => {
        await mountFresh(
          "/tmp/add-speech-bubble/collapsed-scroll.json",
          scheduleJsonExpandedParentBubble(),
        );
        await expandSidebarUntilTask("設計");
        await prepareChartViewScrolled();
        const bubble = await waitFor(() => {
          const el = document.querySelector(`[data-bubble-id="${PARENT_BUBBLE_ID}"]`);
          if (!(el instanceof HTMLElement)) throw new Error("bubble missing");
          return el;
        });
        const toggle = bubble.querySelector(".sidebar-bubble-toggle");
        if (!(toggle instanceof HTMLElement)) throw new Error("toggle missing");
        realPrimaryClick(toggle);
        const marker = await waitFor(() => {
          const el = document.querySelector(
            `button.sidebar-bubble-collapsed-marker[data-bubble-id="${PARENT_BUBBLE_ID}"]`,
          );
          if (!(el instanceof HTMLElement)) throw new Error("marker missing");
          return el;
        });
        const rect = marker.getBoundingClientRect();
        realContextMenu(marker, rect.left + rect.width / 2, rect.top + rect.height / 2);
        await chooseAddSpeechBubbleFromMenu();
        await dismissAutoEditIfPresent();
        const doc = await readCurrentScheduleDocument(mcpBridge, invoke);
        assertLatestBubble(
          doc,
          1,
          { kind: "bubble", id: PARENT_BUBBLE_ID },
          { side: "right", ratio: 0.5 },
        );
      },
    },
  ];

  it.each(scrolledTableCases.map((row) => [row.name, row.run] as const))(
    "%s",
    async (_name, run) => {
      await run();
    },
    20000,
  );

  const scrolledPaintsTableCases: TableCase[] = [
    {
      name: "addSpeechBubble_sidebarRow_scrolledPaintsTailOnTarget",
      run: async () => {
        await mountFresh(
          "/tmp/add-speech-bubble/sidebar-scroll-paint.json",
          scheduleJsonSingleSidebarTask(),
        );
        await expandSidebarUntilTask("設計");
        await prepareChartViewScrolled();
        const row = sidebarTaskRow("設計");
        realContextMenu(row, 180, 120);
        await chooseAddSpeechBubbleFromMenu();
        await dismissAutoEditIfPresent();
        const doc = await readCurrentScheduleDocument(mcpBridge, invoke);
        const added = latestBubbleFromDoc(doc);
        const expected = sidebarRowEastEdgeMidpointForTask(TASK_DESIGN);
        await waitFor(() => {
          expectTailAnchorMatches(added.id, ".sidebar-bubbles-overlay", expected);
        });
      },
    },
    {
      name: "addSpeechBubble_chartBar_scrolledPaintsTailOnTarget",
      run: async () => {
        await mountFresh(
          "/tmp/add-speech-bubble/bar-scroll-paint.json",
          scheduleJsonSingleBarTask(),
        );
        await expandSidebarUntilTask("設計");
        await prepareChartViewScrolled();
        const point = clientPointOnTaskBarRightMid(CHART_BAR_TASK_A);
        const bar = document.querySelector('[data-konva-hit="task-bar"]');
        if (!(bar instanceof HTMLElement)) throw new Error("task bar hit missing");
        realContextMenu(bar, point.clientX, point.clientY);
        await chooseAddSpeechBubbleFromMenu();
        await dismissAutoEditIfPresent();
        const doc = await readCurrentScheduleDocument(mcpBridge, invoke);
        const added = latestBubbleFromDoc(doc);
        const expected = chartBarEastEdgeMidpoint(CHART_BAR_TASK_A);
        await waitFor(() => {
          expectTailAnchorMatches(added.id, ".chart-bar-bubbles-overlay", expected);
        });
      },
    },
    {
      name: "addSpeechBubble_milestone_scrolledPaintsTailOnTarget",
      run: async () => {
        await mountFresh(
          "/tmp/add-speech-bubble/ms-scroll-paint.json",
          scheduleJsonMilestoneNoBubble(),
        );
        await expandSidebarUntilTask("設計");
        await prepareChartViewScrolled();
        const diamond = document.querySelector('[data-konva-hit="milestone-diamond"]');
        if (!(diamond instanceof HTMLElement)) throw new Error("milestone diamond missing");
        const point = milestoneTopEdgeContextPoint(diamond);
        try {
          realContextMenu(diamond, point.clientX, point.clientY);
          await chooseAddSpeechBubbleFromMenu();
        } finally {
          point.restoreHostRect();
        }
        await dismissAutoEditIfPresent();
        const doc = await readCurrentScheduleDocument(mcpBridge, invoke);
        const added = latestBubbleFromDoc(doc);
        const expected = milestoneTopEdgeMidpointOverlay();
        await waitFor(() => {
          expectTailAnchorMatches(
            added.id,
            ".chart-milestone-bubbles-overlay",
            expected,
          );
        });
      },
    },
    {
      name: "addSpeechBubble_predecessor_scrolledPaintsTailOnTarget",
      run: async () => {
        await mountFresh(
          "/tmp/add-speech-bubble/pred-scroll-paint.json",
          scheduleJsonPredecessorLink(false),
        );
        await expandSidebarUntilTask("設計");
        await expandSidebarUntilTask("実装");
        await prepareChartViewScrolled();
        const scheduleDoc = await readCurrentScheduleDocument(mcpBridge, invoke);
        const link = runtimePredecessorLink(
          scheduleDoc,
          CHART_LINK_TASK_A,
          CHART_LINK_TASK_B,
        );
        const pointHit = scrolledLinkContextPoint(scheduleDoc, link);
        await addSpeechBubbleOnScrolledLink(pointHit.clientX, pointHit.clientY);
        await dismissAutoEditIfPresent();
        const doc = await readCurrentScheduleDocument(mcpBridge, invoke);
        const added = latestBubbleFromDoc(doc);
        const expected = linkPolylineAnchorAtSavedRatio(doc, link, added.attach);
        await waitFor(() => {
          expectTailAnchorMatches(added.id, ".chart-link-bubbles-overlay", expected);
        });
      },
    },
    {
      name: "addSpeechBubble_brokenPredecessor_scrolledPaintsTailOnTarget",
      run: async () => {
        await mountFresh(
          "/tmp/add-speech-bubble/broken-pred-scroll-paint.json",
          scheduleJsonPredecessorLink(true),
        );
        await expandSidebarUntilTask("設計");
        await expandSidebarUntilTask("実装");
        await prepareChartViewScrolled();
        const scheduleDoc = await readCurrentScheduleDocument(mcpBridge, invoke);
        const link = runtimePredecessorLink(
          scheduleDoc,
          CHART_LINK_TASK_A,
          CHART_LINK_TASK_B,
        );
        const pointHit = scrolledLinkContextPoint(scheduleDoc, link);
        await addSpeechBubbleOnScrolledLink(pointHit.clientX, pointHit.clientY);
        await dismissAutoEditIfPresent();
        const doc = await readCurrentScheduleDocument(mcpBridge, invoke);
        const added = latestBubbleFromDoc(doc);
        const expected = linkPolylineAnchorAtSavedRatio(doc, link, added.attach);
        await waitFor(() => {
          expectTailAnchorMatches(added.id, ".chart-link-bubbles-overlay", expected);
        });
      },
    },
    {
      name: "addSpeechBubble_connection_scrolledPaintsTailOnTarget",
      run: async () => {
        await mountFresh(
          "/tmp/add-speech-bubble/conn-scroll-paint.json",
          scheduleJsonConnectionLink(),
        );
        await expandSidebarUntilTask("設計");
        await expandSidebarUntilTask("検証");
        await prepareChartViewScrolled();
        const scheduleDoc = await readCurrentScheduleDocument(mcpBridge, invoke);
        const { link, id, peer } = runtimeConnectionLink(
          scheduleDoc,
          CHART_LINK_TASK_A,
          CHART_LINK_TASK_C,
        );
        const pointHit = scrolledLinkContextPoint(scheduleDoc, link);
        await addSpeechBubbleOnScrolledLink(pointHit.clientX, pointHit.clientY);
        await dismissAutoEditIfPresent();
        const doc = await readCurrentScheduleDocument(mcpBridge, invoke);
        const added = latestBubbleFromDoc(doc);
        const expected = linkPolylineAnchorAtSavedRatio(doc, link, added.attach);
        await waitFor(() => {
          expectTailAnchorMatches(added.id, ".chart-link-bubbles-overlay", expected);
        });
        expect(added.target).toEqual({ kind: "connection", id, peer });
      },
    },
    {
      name: "addSpeechBubble_expandedBubble_scrolledPaintsTailOnTarget",
      run: async () => {
        await mountFresh(
          "/tmp/add-speech-bubble/expanded-scroll-paint.json",
          scheduleJsonExpandedParentBubble(),
        );
        await expandSidebarUntilTask("設計");
        await prepareChartViewScrolled();
        const bubble = await waitFor(() => {
          const el = document.querySelector(`[data-bubble-id="${PARENT_BUBBLE_ID}"]`);
          if (!(el instanceof HTMLElement)) throw new Error("bubble missing");
          return el;
        });
        const overlay = document.querySelector(".sidebar-bubbles-overlay");
        if (!(overlay instanceof HTMLElement)) throw new Error("sidebar overlay missing");
        const menuBox = {
          left: Number.parseFloat(bubble.style.left),
          top: Number.parseFloat(bubble.style.top),
          width: Number.parseFloat(bubble.style.width),
          height: bubble.offsetHeight,
        };
        const attachPoint = bubbleAttachPointOnBox(
          menuBox,
          { side: "right", ratio: 0.5 },
        );
        const overlayRect = overlay.getBoundingClientRect();
        realContextMenu(
          bubble,
          overlayRect.left + attachPoint.x,
          overlayRect.top + attachPoint.y,
        );
        await chooseAddSpeechBubbleFromMenu();
        await dismissAutoEditIfPresent();
        const doc = await readCurrentScheduleDocument(mcpBridge, invoke);
        const added = latestBubbleFromDoc(doc);
        const expected = parentBubbleAttachPointInOverlay(PARENT_BUBBLE_ID, added.attach);
        await waitFor(() => {
          expectTailAnchorMatches(added.id, ".sidebar-bubbles-overlay", expected);
        });
      },
    },
    {
      name: "addSpeechBubble_collapsedBubble_scrolledPaintsTailOnTarget",
      run: async () => {
        await mountFresh(
          "/tmp/add-speech-bubble/collapsed-scroll-paint.json",
          scheduleJsonExpandedParentBubble(),
        );
        await expandSidebarUntilTask("設計");
        await prepareChartViewScrolled();
        const bubble = await waitFor(() => {
          const el = document.querySelector(`[data-bubble-id="${PARENT_BUBBLE_ID}"]`);
          if (!(el instanceof HTMLElement)) throw new Error("bubble missing");
          return el;
        });
        const toggle = bubble.querySelector(".sidebar-bubble-toggle");
        if (!(toggle instanceof HTMLElement)) throw new Error("toggle missing");
        realPrimaryClick(toggle);
        const marker = await waitFor(() => {
          const el = document.querySelector(
            `button.sidebar-bubble-collapsed-marker[data-bubble-id="${PARENT_BUBBLE_ID}"]`,
          );
          if (!(el instanceof HTMLElement)) throw new Error("marker missing");
          return el;
        });
        const rect = marker.getBoundingClientRect();
        realContextMenu(marker, rect.left + rect.width / 2, rect.top + rect.height / 2);
        await chooseAddSpeechBubbleFromMenu();
        await dismissAutoEditIfPresent();
        const doc = await readCurrentScheduleDocument(mcpBridge, invoke);
        const added = latestBubbleFromDoc(doc);
        expect(
          document.querySelector(
            `.sidebar-bubbles-overlay .sidebar-bubble-tail-hit[data-bubble-id="${added.id}"]`,
          ),
        ).toBeNull();
        realPrimaryClick(marker);
        const parentExpanded = await waitFor(() => {
          const el = document.querySelector(`[data-bubble-id="${PARENT_BUBBLE_ID}"]`);
          if (!(el instanceof HTMLElement)) throw new Error("parent bubble missing");
          if (!el.classList.contains("sidebar-bubble")) {
            throw new Error("parent still collapsed");
          }
          return el;
        });
        const parentLeft = Number.parseFloat(parentExpanded.style.left);
        const parentTop = Number.parseFloat(parentExpanded.style.top);
        const parentWidth = Number.parseFloat(parentExpanded.style.width);
        let parentHeight = parentExpanded.offsetHeight;
        if (parentHeight <= 0) {
          const fromStyle = Number.parseFloat(parentExpanded.style.height);
          parentHeight =
            Number.isFinite(fromStyle) && fromStyle > 0 ? fromStyle : 0;
        }
        const expectedAttach = bubbleAttachPointOnBox(
          { left: parentLeft, top: parentTop, width: parentWidth, height: parentHeight },
          added.attach,
        );
        await waitFor(() => {
          const tail = readTailAnchorOverlay(added.id, ".sidebar-bubbles-overlay");
          expect(tail.x).toBe(expectedAttach.x);
          expect(tail.y).toBe(expectedAttach.y);
        });
      },
    },
  ];

  it.each(scrolledPaintsTableCases.map((row) => [row.name, row.run] as const))(
    "%s",
    async (_name, run) => {
      await run();
    },
    20000,
  );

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
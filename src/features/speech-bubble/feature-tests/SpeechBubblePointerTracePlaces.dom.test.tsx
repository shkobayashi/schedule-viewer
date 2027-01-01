/** @vitest-environment jsdom */
import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SPEECH_BUBBLE_DEFAULT_DX } from "../model/bubbles";
import {
  MCP_TOOL_SELECTED_BUBBLES,
  MCP_TOOL_SET_VIEW,
} from "../../mcp/model/mcpToolNames";
import { parseScheduleText } from "../../schedule-file/model/parseScheduleText";
import {
  getSpeechBubblePointerTraceEntries,
  isSpeechBubblePointerTraceListening,
  resetSpeechBubblePointerTraceForTests,
  setSpeechBubblePointerTraceEnabled,
} from "../model/speechBubblePointerTrace";
import type { ScheduleDocument } from "../../../core/schedule/types";
import type { McpScreenRequest } from "../../mcp/model/mcpScreenBridgeSnap";
import {
  CHART_BAR_BUBBLE,
  lastMcpReplyText,
  runMcpTool,
  scheduleJsonFilteredBarBubble,
  waitForMcpScreenBridgeReady,
  type McpScreenBridgeHarness,
} from "../test/chartBarBubblesAppHarness";
import {
  CHART_LINK_CONN_BUBBLE,
  CHART_LINK_PRED_BUBBLE,
  scheduleJsonFilteredConnectionBubble,
  scheduleJsonFilteredPredecessorBubble,
} from "../test/chartLinkBubblesAppHarness";
import {
  CHART_MS_BUBBLE,
  CHART_MS_CHILD,
  scheduleJsonMilestoneBubble,
  scheduleJsonMilestoneBubbleChain,
} from "../test/chartMilestoneBubblesAppHarness";
import {
  dismissFirstRunIfPresent,
  dispatchPrimaryPointerDrag,
  expandSidebarUntilTask,
  flushMicrotasks,
  installMatchMedia,
  mountApp,
  realPrimaryClick,
} from "../../../test-support/appDomMount";
import {
  installDomFlowPrereqs,
  seedRegressionCatalogs,
  TASK_DESIGN,
} from "../../../test-support/scheduleFileFlowTestEnv";
import type { ScheduleFileTauriInvoke } from "../../../test-support/scheduleFileFlowInvoke";
import { readRegressionText } from "../../../test-support/searchErrorKeysFixtures";

const invoke = vi.hoisted(() => vi.fn<ScheduleFileTauriInvoke>());
const mcpScreenRequestHandler = vi.hoisted(() => ({
  current: null as null | ((event: { payload: McpScreenRequest }) => void),
}));
const mcpListenDeferred = vi.hoisted(
  () => [] as Array<{ event: string; resolve: (off: () => void) => void }>,
);
const mcpBridge = vi.hoisted(
  (): McpScreenBridgeHarness => ({ mcpScreenRequestHandler, mcpListenDeferred }),
);

const PRELOADED_BUBBLE_ID = "f1000001-0000-4000-8000-000000000099";

vi.mock("react-konva", () => {
  const Pass = ({ children }: { children?: React.ReactNode }) => <>{children}</>;
  const Stage = ({ children }: { children?: React.ReactNode }) => (
    <div className="konvajs-content">
      <canvas />
      {children}
    </div>
  );
  const Empty = () => null;
  return {
    Stage,
    Layer: Pass,
    Group: Pass,
    Rect: Empty,
    Line: Empty,
    Text: Empty,
    Arrow: Empty,
    RegularPolygon: Empty,
    Shape: Empty,
  };
});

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
        if (event === "mcp-screen-request") mcpScreenRequestHandler.current = handler;
        mcpListenDeferred.push({ event, resolve });
      }),
  ),
}));
vi.mock("@tauri-apps/plugin-updater", () => ({ check: vi.fn(async () => null) }));
vi.mock("@tauri-apps/plugin-process", () => ({ relaunch: vi.fn() }));

function smokeScheduleJsonWithExistingBubble(): string {
  const parsed = parseScheduleText(readRegressionText("smoke.schedule.json"));
  if (!parsed.ok) throw new Error(parsed.message);
  const doc = JSON.parse(parsed.canonicalJson) as ScheduleDocument;
  doc.bubbles = [
    {
      id: PRELOADED_BUBBLE_ID,
      target: { kind: "row", id: TASK_DESIGN },
      attach: { side: "right" as const, ratio: 0.5 },
      dx: SPEECH_BUBBLE_DEFAULT_DX,
      dy: -40,
      width: 160,
      text: "既存の吹き出し",
    },
  ];
  return JSON.stringify(doc);
}

function bubbleByText(text: string): HTMLElement {
  for (const node of document.querySelectorAll(".sidebar-bubble")) {
    if (!(node instanceof HTMLElement)) continue;
    if (within(node).queryByText(text)) return node;
  }
  throw new Error(`bubble not found: ${text}`);
}

function bodyHost(bubble: HTMLElement): HTMLElement {
  const body = bubble.querySelector(".sidebar-bubble-body");
  if (!(body instanceof HTMLElement)) throw new Error("body missing");
  return body;
}

async function expectSelectedBubbleIds(expected: string[]) {
  await runMcpTool(mcpBridge, MCP_TOOL_SELECTED_BUBBLES, {});
  const parsed = JSON.parse(lastMcpReplyText(invoke)) as { bubbles: Array<{ id: string }> };
  expect(parsed.bubbles.map((item) => item.id)).toEqual(expected);
}

async function ensureChartBarVisible() {
  fireEvent.click(screen.getByRole("button", { name: "今日" }));
  await runMcpTool(mcpBridge, MCP_TOOL_SET_VIEW, { scrollX: 0, scrollY: 0 });
  await waitFor(() => {
    expect(document.querySelector(".chart-bar-bubbles-overlay [data-bubble-id]")).not.toBeNull();
  }, { timeout: 8000 });
}

async function ensureChartMilestoneVisible() {
  fireEvent.click(screen.getByRole("button", { name: "今日" }));
  await runMcpTool(mcpBridge, MCP_TOOL_SET_VIEW, { scrollX: 0, scrollY: 0 });
  await waitFor(() => {
    expect(document.querySelector(".chart-milestone-bubbles-overlay [data-bubble-id]")).not.toBeNull();
  }, { timeout: 8000 });
}

async function ensureChartLinkVisible() {
  fireEvent.click(screen.getByRole("button", { name: "今日" }));
  await flushMicrotasks(60);
  for (const scrollX of [0, 8, 16, 24, 32, 40, 48, 56, 64]) {
    await runMcpTool(mcpBridge, MCP_TOOL_SET_VIEW, { scrollX, scrollY: 0 });
    await flushMicrotasks(20);
    if (document.querySelectorAll(".chart-link-bubbles-overlay [data-bubble-id]").length > 0) return;
  }
  await waitFor(() => {
    expect(document.querySelector(".chart-link-bubbles-overlay [data-bubble-id]")).not.toBeNull();
  }, { timeout: 8000 });
}

type BubblePlaceMount = {
  label: string;
  bubbleId: string;
  bubbleText: string;
  mount: (jsonPath: string) => Promise<void>;
};

const BUBBLE_PLACE_MOUNTS: BubblePlaceMount[] = [
  {
    label: "sidebar row",
    bubbleId: PRELOADED_BUBBLE_ID,
    bubbleText: "既存の吹き出し",
    mount: async (jsonPath) => {
      await mountApp({ path: jsonPath, contents: smokeScheduleJsonWithExistingBubble() }, invoke);
      await waitForMcpScreenBridgeReady(invoke, mcpBridge);
      await dismissFirstRunIfPresent();
      await expandSidebarUntilTask("設計");
    },
  },
  {
    label: "chart bar",
    bubbleId: CHART_BAR_BUBBLE,
    bubbleText: "バー吹き出し",
    mount: async (jsonPath) => {
      await mountApp({ path: jsonPath, contents: scheduleJsonFilteredBarBubble() }, invoke);
      await waitForMcpScreenBridgeReady(invoke, mcpBridge);
      await dismissFirstRunIfPresent();
      await expandSidebarUntilTask("設計");
      await ensureChartBarVisible();
    },
  },
  {
    label: "chart milestone",
    bubbleId: CHART_MS_BUBBLE,
    bubbleText: "マイルストン吹き出し",
    mount: async (jsonPath) => {
      await mountApp({ path: jsonPath, contents: scheduleJsonMilestoneBubble() }, invoke);
      await waitForMcpScreenBridgeReady(invoke, mcpBridge);
      await dismissFirstRunIfPresent();
      await expandSidebarUntilTask("設計");
      await ensureChartMilestoneVisible();
    },
  },
  {
    label: "chart predecessor link",
    bubbleId: CHART_LINK_PRED_BUBBLE,
    bubbleText: "前後線吹き出し",
    mount: async (jsonPath) => {
      await mountApp({ path: jsonPath, contents: scheduleJsonFilteredPredecessorBubble() }, invoke);
      await waitForMcpScreenBridgeReady(invoke, mcpBridge);
      await dismissFirstRunIfPresent();
      await expandSidebarUntilTask("設計");
      await expandSidebarUntilTask("実装");
      await ensureChartLinkVisible();
    },
  },
  {
    label: "chart connection link",
    bubbleId: CHART_LINK_CONN_BUBBLE,
    bubbleText: "繋がり吹き出し",
    mount: async (jsonPath) => {
      await mountApp({ path: jsonPath, contents: scheduleJsonFilteredConnectionBubble() }, invoke);
      await waitForMcpScreenBridgeReady(invoke, mcpBridge);
      await dismissFirstRunIfPresent();
      await expandSidebarUntilTask("設計");
      await expandSidebarUntilTask("実装");
      await ensureChartLinkVisible();
    },
  },
  {
    label: "chart bubble on bubble",
    bubbleId: CHART_MS_CHILD,
    bubbleText: "子マイルストン",
    mount: async (jsonPath) => {
      await mountApp({ path: jsonPath, contents: scheduleJsonMilestoneBubbleChain() }, invoke);
      await waitForMcpScreenBridgeReady(invoke, mcpBridge);
      await dismissFirstRunIfPresent();
      await expandSidebarUntilTask("設計");
      await ensureChartMilestoneVisible();
    },
  },
];

async function enablePointerTraceListening() {
  setSpeechBubblePointerTraceEnabled(true);
  await waitFor(() => {
    expect(isSpeechBubblePointerTraceListening()).toBe(true);
  });
}

async function clearPointerTraceKeepingListeners() {
  setSpeechBubblePointerTraceEnabled(false);
  await enablePointerTraceListening();
}

function tailGestureTypesForBubble(bubbleId: string): string[] {
  return getSpeechBubblePointerTraceEntries()
    .filter(
      (entry) =>
        entry.bubbleId === bubbleId &&
        (entry.type === "press" || entry.type === "drag-start"),
    )
    .map((entry) => entry.type);
}

describe("SpeechBubblePointerTracePlaces", () => {
  beforeEach(() => {
    resetSpeechBubblePointerTraceForTests();
    localStorage.clear();
    installDomFlowPrereqs();
    if (!Element.prototype.scrollIntoView) {
      Element.prototype.scrollIntoView = () => undefined;
    }
    seedRegressionCatalogs(readRegressionText);
    installMatchMedia();
    invoke.mockReset();
    mcpScreenRequestHandler.current = null;
    mcpListenDeferred.length = 0;
  });

  afterEach(() => {
    cleanup();
    resetSpeechBubblePointerTraceForTests();
  });

  it("pointer trace records press then drag-start for every bubble place", async () => {
    for (const [index, place] of BUBBLE_PLACE_MOUNTS.entries()) {
      const jsonPath = `/tmp/pointer-trace-places-${index}.json`;
      await place.mount(jsonPath);

      const bubble = await waitFor(() => bubbleByText(place.bubbleText));
      await enablePointerTraceListening();

      realPrimaryClick(bodyHost(bubble));
      await expectSelectedBubbleIds([place.bubbleId]);

      await clearPointerTraceKeepingListeners();

      const tailHit = document.querySelector(
        `.sidebar-bubble-tail-hit[data-bubble-id="${place.bubbleId}"]`,
      );
      if (tailHit == null) {
        throw new Error(`tail hit missing for ${place.label} (${place.bubbleId})`);
      }

      const rect = tailHit.getBoundingClientRect();
      const startClientX = Math.round(rect.left + rect.width / 2);
      const startClientY = Math.round(rect.top + rect.height / 2);

      dispatchPrimaryPointerDrag(tailHit, {
        startClientX,
        startClientY,
        endClientX: startClientX + 20,
        endClientY: startClientY + 20,
        thresholdPx: 3,
      });

      const gestureTypes = tailGestureTypesForBubble(place.bubbleId);
      expect(gestureTypes).toEqual(["press", "drag-start"]);
      expect(gestureTypes.filter((type) => type === "press")).toHaveLength(1);
      expect(gestureTypes.filter((type) => type === "drag-start")).toHaveLength(1);

      cleanup();
      resetSpeechBubblePointerTraceForTests();
    }
  }, 120000);

  it("pointer trace records press then drag-start once from the retarget handle at every bubble place", async () => {
    for (const [index, place] of BUBBLE_PLACE_MOUNTS.entries()) {
      const jsonPath = `/tmp/pointer-trace-places-handle-${index}.json`;
      await place.mount(jsonPath);

      const bubble = await waitFor(() => bubbleByText(place.bubbleText));
      await enablePointerTraceListening();

      realPrimaryClick(bodyHost(bubble));
      await expectSelectedBubbleIds([place.bubbleId]);

      await clearPointerTraceKeepingListeners();

      const handle = document.querySelector(".sidebar-bubble-retarget-handle");
      if (handle == null) {
        throw new Error(`retarget handle missing for ${place.label}`);
      }

      const rect = handle.getBoundingClientRect();
      const startClientX = Math.round(rect.left + rect.width / 2);
      const startClientY = Math.round(rect.top + rect.height / 2);

      dispatchPrimaryPointerDrag(handle, {
        startClientX,
        startClientY,
        endClientX: startClientX + 20,
        endClientY: startClientY + 20,
        thresholdPx: 3,
      });

      const gestureTypes = tailGestureTypesForBubble(place.bubbleId);
      expect(gestureTypes).toEqual(["press", "drag-start"]);
      expect(gestureTypes.filter((type) => type === "press")).toHaveLength(1);
      expect(gestureTypes.filter((type) => type === "drag-start")).toHaveLength(1);

      cleanup();
      resetSpeechBubblePointerTraceForTests();
    }
  }, 120000);

  it("pointer trace records press then drag-start once from the retarget hit at every bubble place", async () => {
    for (const [index, place] of BUBBLE_PLACE_MOUNTS.entries()) {
      const jsonPath = `/tmp/pointer-trace-places-hit-${index}.json`;
      await place.mount(jsonPath);

      const bubble = await waitFor(() => bubbleByText(place.bubbleText));
      await enablePointerTraceListening();

      realPrimaryClick(bodyHost(bubble));
      await expectSelectedBubbleIds([place.bubbleId]);

      await clearPointerTraceKeepingListeners();

      const hit = document.querySelector(".sidebar-bubble-retarget-hit");
      if (hit == null) {
        throw new Error(`retarget hit missing for ${place.label}`);
      }

      const rect = hit.getBoundingClientRect();
      const startClientX = Math.round(rect.left + rect.width / 2);
      const startClientY = Math.round(rect.top + rect.height / 2);

      dispatchPrimaryPointerDrag(hit, {
        startClientX,
        startClientY,
        endClientX: startClientX + 20,
        endClientY: startClientY + 20,
        thresholdPx: 3,
      });

      const gestureTypes = tailGestureTypesForBubble(place.bubbleId);
      expect(gestureTypes).toEqual(["press", "drag-start"]);
      expect(gestureTypes.filter((type) => type === "press")).toHaveLength(1);
      expect(gestureTypes.filter((type) => type === "drag-start")).toHaveLength(1);

      cleanup();
      resetSpeechBubblePointerTraceForTests();
    }
  }, 120000);
});
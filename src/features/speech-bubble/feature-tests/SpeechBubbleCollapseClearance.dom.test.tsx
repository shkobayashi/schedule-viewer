// @vitest-environment jsdom
import "../../../App.css";
import { readFileSync } from "node:fs";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SidebarBubbles } from "../components/SidebarBubbles";
import { SPEECH_BUBBLE_DEFAULT_DX } from "../model/bubbles";
import { visibleRowRetargetCandidates } from "../model/bubbleLayout";
import { MCP_TOOL_SET_VIEW } from "../../../model/mcpToolNames";
import { parseScheduleText } from "../../../model/scheduleFile";
import type { ScheduleDocument, SpeechBubble, VisibleRow } from "../../../model/types";
import {
  CHART_BAR_BUBBLE,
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
  scheduleJsonMilestoneBubble,
} from "../test/chartMilestoneBubblesAppHarness";
import {
  dismissFirstRunIfPresent,
  expandSidebarUntilTask,
  flushMicrotasks,
  installMatchMedia,
  mountApp,
  realDoubleClick,
} from "../../../test/appDomMount";
import { seedRegressionCatalogs } from "../../../test/scheduleFileFlowTestEnv";
import type { ScheduleFileTauriInvoke } from "../../../test/scheduleFileFlowInvoke";
import { readRegressionText } from "../../../test/searchErrorKeysFixtures";
import type { McpScreenRequest } from "../../../model/mcpScreenBridgeSnap";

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
const TASK_DESIGN = "e1000001-0000-4000-8000-000000000002";
const SIDEBAR_TASK = "e1000001-0000-4000-8000-000000000001";
const SIDEBAR_BUBBLE = "a1000001-0000-4000-8000-000000000001";
const APP_CSS_STYLE_ID = "speech-bubble-collapse-clearance-app-css";

function ensureAppCssInDocument() {
  if (document.getElementById(APP_CSS_STYLE_ID) != null) return;
  const style = document.createElement("style");
  style.id = APP_CSS_STYLE_ID;
  style.textContent = readFileSync("src/App.css", "utf8");
  document.head.appendChild(style);
}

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

type SpeechBubblePlace = "sidebar" | "bar" | "milestone" | "predecessor" | "connection";

const PLACES: SpeechBubblePlace[] = [
  "sidebar",
  "bar",
  "milestone",
  "predecessor",
  "connection",
];

function installPrereqs() {
  class ResizeObserverStub implements ResizeObserver {
    constructor(private readonly callback: ResizeObserverCallback) {}
    observe(target: Element) {
      this.callback([{ target, contentRect: new DOMRect(0, 0, 1024, 480) } as ResizeObserverEntry], this);
    }
    unobserve(): void {}
    disconnect(): void {}
  }
  globalThis.ResizeObserver = ResizeObserverStub;
  if (!Element.prototype.scrollIntoView) Element.prototype.scrollIntoView = () => undefined;
}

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

function harnessJsonForPlace(place: SpeechBubblePlace): string {
  switch (place) {
    case "sidebar":
      return smokeScheduleJsonWithExistingBubble();
    case "bar":
      return scheduleJsonFilteredBarBubble();
    case "milestone":
      return scheduleJsonMilestoneBubble();
    case "predecessor":
      return scheduleJsonFilteredPredecessorBubble();
    case "connection":
      return scheduleJsonFilteredConnectionBubble();
    default:
      throw new Error(`unknown place: ${place satisfies never}`);
  }
}

function bubbleTextForPlace(place: SpeechBubblePlace): string {
  switch (place) {
    case "sidebar":
      return "既存の吹き出し";
    case "bar":
      return "バー吹き出し";
    case "milestone":
      return "マイルストン吹き出し";
    case "predecessor":
      return "前後線吹き出し";
    case "connection":
      return "繋がり吹き出し";
    default:
      throw new Error(`unknown place: ${place satisfies never}`);
  }
}

function bubbleIdForPlace(place: SpeechBubblePlace): string {
  switch (place) {
    case "sidebar":
      return PRELOADED_BUBBLE_ID;
    case "bar":
      return CHART_BAR_BUBBLE;
    case "milestone":
      return CHART_MS_BUBBLE;
    case "predecessor":
      return CHART_LINK_PRED_BUBBLE;
    case "connection":
      return CHART_LINK_CONN_BUBBLE;
    default:
      throw new Error(`unknown place: ${place satisfies never}`);
  }
}

function bubbleByText(text: string): HTMLElement {
  for (const node of document.querySelectorAll(".sidebar-bubble")) {
    if (!(node instanceof HTMLElement)) continue;
    if (within(node).queryByText(text)) return node;
  }
  throw new Error(`bubble not found: ${text}`);
}

function resolveWidthFromSpecified(specified: string, contentWidth: number): number {
  if (specified === "100%") return contentWidth;
  if (/^\d+(\.\d+)?px$/.test(specified)) return Number.parseFloat(specified);
  throw new Error(`unexpected width specified: ${specified}`);
}

function shellContentWidth(shell: HTMLElement): number {
  const shellPx = Number.parseFloat(shell.style.width);
  expect(shell.style.width.endsWith("px")).toBe(true);
  expect(Number.isFinite(shellPx)).toBe(true);
  expect(shellPx).toBeGreaterThan(0);
  const borderLeft = Number.parseFloat(shell.style.borderLeftWidth);
  const borderRight = Number.parseFloat(shell.style.borderRightWidth);
  expect(Number.isFinite(borderLeft)).toBe(true);
  expect(borderLeft).toBeGreaterThan(0);
  expect(Number.isFinite(borderRight)).toBe(true);
  expect(borderRight).toBeGreaterThan(0);
  return shellPx - borderLeft - borderRight;
}

function assertCollapseTogglePadding(element: HTMLElement) {
  const computed = getComputedStyle(element);
  expect(computed.paddingLeft).toBe("6px");
  expect(computed.paddingRight).toBe("24px");
}

function assertBodyWidthMatchesContent(shell: HTMLElement, body: HTMLElement) {
  const contentWidth = shellContentWidth(shell);
  const specified = getComputedStyle(body).width;
  expect(specified).not.toContain("8px");
  const resolved = resolveWidthFromSpecified(specified, contentWidth);
  expect(resolved).toBe(contentWidth);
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

async function mountForSpeechBubblePlace(place: SpeechBubblePlace) {
  const contents = harnessJsonForPlace(place);
  const jsonPath = `/tmp/sbcc/${place}-expanded.json`;
  if (place === "sidebar") {
    await mountApp({ path: jsonPath, contents }, invoke);
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    return;
  }
  await mountApp({ path: jsonPath, contents }, invoke);
  await waitForMcpScreenBridgeReady(invoke, mcpBridge);
  await dismissFirstRunIfPresent();
  await expandSidebarUntilTask("設計");
  if (place === "bar") {
    await ensureChartBarVisible();
    return;
  }
  if (place === "milestone") {
    await ensureChartMilestoneVisible();
    return;
  }
  if (place === "predecessor" || place === "connection") {
    await expandSidebarUntilTask("実装");
    await ensureChartLinkVisible();
    return;
  }
  throw new Error(`unknown place: ${place satisfies never}`);
}

async function waitForExpandedShell(
  place: SpeechBubblePlace,
  bubbleId: string,
  bubbleText: string,
): Promise<HTMLElement> {
  return waitFor(() => {
    if (place === "sidebar") {
      const shell = bubbleByText(bubbleText);
      if (shell.querySelector(".sidebar-bubble-body") == null) {
        throw new Error("sidebar shell not expanded");
      }
      expect(shell.getAttribute("data-bubble-id")).toBe(bubbleId);
      return shell;
    }
    const shell = document.querySelector(`[data-bubble-id="${bubbleId}"]`) as HTMLElement | null;
    if (shell == null) throw new Error(`shell missing: ${bubbleId}`);
    if (shell.classList.contains("sidebar-bubble-collapsed-marker")) {
      throw new Error("shell is collapsed marker");
    }
    if (shell.querySelector(".sidebar-bubble-body") == null) {
      throw new Error("chart shell not expanded");
    }
    return shell;
  });
}

const sidebarRows: VisibleRow[] = [
  {
    type: "task",
    y: 0,
    task: {
      id: SIDEBAR_TASK,
      name: "作業",
      start: "2026-04-01",
      end: "2026-04-02",
      assigneeIds: [],
      status: "not-started",
      progress: 0,
      confidence: "committed",
      predecessors: [],
      milestoneId: null,
    },
  },
];

const sidebarBubble: SpeechBubble = {
  id: SIDEBAR_BUBBLE,
  target: { kind: "row", id: SIDEBAR_TASK },
  attach: { side: "right" as const, ratio: 0.5 },
  dx: 12,
  dy: -40,
  width: 160,
  text: "拡大",
};

function renderSidebarBubblesAtUiScale(uiScale: number) {
  document.documentElement.style.setProperty("--s", String(uiScale));
  const rowRetargetCandidates = visibleRowRetargetCandidates({
    rows: sidebarRows,
    scrollY: 0,
    viewportHeight: 200,
    rowHeight: 24,
    hiddenIndexes: [],
    stickyDraws: [],
    sidebarWidth: 200,
    scale: uiScale,
  });
  return render(
    <SidebarBubbles
      bubbles={[sidebarBubble]}
      rows={sidebarRows}
      scrollY={0}
      viewportHeight={200}
      rowHeight={24}
      sticky={{ hiddenIndexes: [], draws: [], clipTop: 0 }}
      sidebarWidth={200}
      uiScale={uiScale}
      rowRetargetCandidates={rowRetargetCandidates}
      canEditDocument
      onCommitBubbleText={() => undefined}
      onCommitBubbleMove={() => undefined}
      onCommitBubbleRetarget={() => undefined}
      onCommitBubbleWidth={() => undefined}
      onDeleteBubble={() => undefined}
      onBubbleContextMenu={() => undefined}
      selectedBubbleId={SIDEBAR_BUBBLE}
      onSelectedBubbleIdChange={() => undefined}
      onWheel={vi.fn()}
      onToggleSpeechBubbleCollapsed={() => undefined}
      bubblesHidden={false}
      linkMode={false}
    />,
  );
}

describe("SpeechBubbleCollapseClearance", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 3, 15, 12, 0, 0));
    localStorage.clear();
    ensureAppCssInDocument();
    installPrereqs();
    seedRegressionCatalogs(readRegressionText);
    installMatchMedia();
    invoke.mockReset();
    Object.defineProperty(window, "innerHeight", { configurable: true, value: 800 });
    Object.defineProperty(window, "innerWidth", { configurable: true, value: 1280 });
  });

  afterEach(() => {
    cleanup();
    document.documentElement.style.removeProperty("--s");
    vi.useRealTimers();
  });

  it(
    "speechBubbleCollapseClearance_bodyAndTextareaReserveToggleAtFivePlaces",
    async () => {
      for (const place of PLACES) {
        cleanup();
        await mountForSpeechBubblePlace(place);
        const bubbleId = bubbleIdForPlace(place);
        const bubbleText = bubbleTextForPlace(place);
        const shell = await waitForExpandedShell(place, bubbleId, bubbleText);
        expect(
          within(shell).getByRole("button", { name: "吹き出しを畳む" }),
        ).toBeTruthy();
        const body = shell.querySelector(".sidebar-bubble-body") as HTMLElement;
        assertCollapseTogglePadding(body);
        assertBodyWidthMatchesContent(shell, body);

        const textNode = within(shell).getByText(bubbleText);
        realDoubleClick(textNode);
        await waitFor(() => {
          expect(shell.querySelector(".sidebar-bubble-textarea")).not.toBeNull();
        });
        const textarea = shell.querySelector(
          ".sidebar-bubble-textarea",
        ) as HTMLTextAreaElement;
        assertCollapseTogglePadding(textarea);
        expect(shell.querySelector(".sidebar-bubble-toggle")).toBeNull();
      }
    },
    180000,
  );

  it("speechBubbleCollapseClearance_paddingScalesAtUiScale2", () => {
    renderSidebarBubblesAtUiScale(2);
    const body = document.querySelector(".sidebar-bubble-body") as HTMLElement;
    expect(body).toBeTruthy();
    const computed = getComputedStyle(body);
    expect(computed.paddingLeft).toBe("12px");
    expect(computed.paddingRight).toBe("48px");
  });

  it("speechBubbleCollapseClearance_cssRightPadClearsToggle", () => {
    const appCss = readFileSync("src/App.css", "utf8");
    const bodyRuleStart = appCss.indexOf(".sidebar-bubble-body {");
    expect(bodyRuleStart).toBeGreaterThanOrEqual(0);
    const bodyRuleEnd = appCss.indexOf("}", bodyRuleStart);
    const bodyRule = appCss.slice(bodyRuleStart, bodyRuleEnd + 1);
    expect(bodyRule.includes("24px")).toBe(true);
    expect(bodyRule.includes("width: 100%")).toBe(true);

    const textareaRuleStart = appCss.indexOf(".sidebar-bubble-textarea {");
    expect(textareaRuleStart).toBeGreaterThanOrEqual(0);
    const textareaRuleEnd = appCss.indexOf("}", textareaRuleStart);
    const textareaRule = appCss.slice(textareaRuleStart, textareaRuleEnd + 1);
    expect(textareaRule.includes("24px")).toBe(true);

    const toggleRuleStart = appCss.indexOf(".sidebar-bubble-toggle {");
    expect(toggleRuleStart).toBeGreaterThanOrEqual(0);
    const toggleRuleEnd = appCss.indexOf("}", toggleRuleStart);
    const toggleRule = appCss.slice(toggleRuleStart, toggleRuleEnd + 1);
    expect(toggleRule.includes("right: calc(4px * var(--s, 1))")).toBe(true);
    expect(toggleRule.includes("width: calc(18px * var(--s, 1))")).toBe(true);
  });
});
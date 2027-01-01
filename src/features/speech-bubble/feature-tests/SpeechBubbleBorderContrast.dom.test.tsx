// @vitest-environment jsdom
import "../../../app/App.css";
import { readSplitAppCss } from "../../../test/readSplitAppCss";
import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SPEECH_BUBBLE_DEFAULT_DX } from "../model/bubbles";
import {
  applyResolvedColorScheme,
  COLOR_SCHEME_LS_KEY,
} from "../../settings/model/colorScheme";
import { contrastRatio } from "../../../shared/design/contrast";
import { MCP_TOOL_SET_VIEW } from "../../../model/mcpToolNames";
import { paletteFor } from "../../../shared/design/palette";
import { parseScheduleText } from "../../schedule-file/model/parseScheduleText";
import type { ScheduleDocument } from "../../../core/schedule/types";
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
  realPrimaryClick,
} from "../../../test/appDomMount";
import { seedRegressionCatalogs } from "../../../test/scheduleFileFlowTestEnv";
import type { ScheduleFileTauriInvoke } from "../../../test/scheduleFileFlowInvoke";
import { readRegressionText } from "../../../test/searchErrorKeysFixtures";
import type { McpScreenRequest } from "../../mcp/model/mcpScreenBridgeSnap";
import type { ResolvedColorScheme } from "../../../shared/design/palette";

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
const APP_CSS_STYLE_ID = "speech-bubble-border-contrast-app-css";

const DARK_BUBBLE_BORDER = "#8a94a6";
const LIGHT_BUBBLE_BORDER = "#3f3f46";
const OLD_DARK_GLOBAL_BORDER = "#3d4049";
const DARK_SURFACE = "#23242c";
const DARK_CHART_EXPORT_BG = "#1c1f26";
const LIGHT_SURFACE = "#ffffff";

function ensureAppCssInDocument() {
  if (document.getElementById(APP_CSS_STYLE_ID) != null) return;
  const style = document.createElement("style");
  style.id = APP_CSS_STYLE_ID;
  style.textContent = readSplitAppCss();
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

function scheduleContentsForPlace(place: SpeechBubblePlace, filled: boolean): string {
  const doc = JSON.parse(harnessJsonForPlace(place)) as ScheduleDocument;
  const text = bubbleTextForPlace(place);
  const bubble = doc.bubbles?.find((item) => item.text === text);
  if (bubble == null) throw new Error(`bubble not found: ${text}`);
  if (filled) bubble.fill = "#aabbcc";
  else delete bubble.fill;
  return JSON.stringify(doc);
}

function bubbleByText(text: string): HTMLElement {
  for (const node of document.querySelectorAll(".sidebar-bubble")) {
    if (!(node instanceof HTMLElement)) continue;
    if (within(node).queryByText(text)) return node;
  }
  throw new Error(`bubble not found: ${text}`);
}

function overlaySelectorForPlace(place: SpeechBubblePlace): string {
  switch (place) {
    case "sidebar":
      return ".sidebar-bubbles-overlay";
    case "bar":
      return ".chart-bar-bubbles-overlay";
    case "milestone":
      return ".chart-milestone-bubbles-overlay";
    case "predecessor":
    case "connection":
      return ".chart-link-bubbles-overlay";
    default:
      throw new Error(`unknown place: ${place satisfies never}`);
  }
}

function computedColorToHex(color: string): string {
  const trimmed = color.trim();
  if (trimmed.length === 0) {
    throw new Error("empty computed color");
  }
  if (trimmed.startsWith("var(")) {
    const match = trimmed.match(/var\(\s*(--[^,)]+)/);
    if (match?.[1] == null) throw new Error(`cannot parse var(): ${color}`);
    const resolved = getComputedStyle(document.documentElement)
      .getPropertyValue(match[1])
      .trim();
    return computedColorToHex(resolved);
  }
  if (trimmed.startsWith("#")) {
    if (trimmed.length === 4) {
      const r = trimmed[1]!;
      const g = trimmed[2]!;
      const b = trimmed[3]!;
      return `#${r}${r}${g}${g}${b}${b}`.toLowerCase();
    }
    return trimmed.toLowerCase();
  }
  const rgb = trimmed.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/);
  if (rgb) {
    const toHex = (n: string) => Number(n).toString(16).padStart(2, "0");
    return `#${toHex(rgb[1]!)}${toHex(rgb[2]!)}${toHex(rgb[3]!)}`;
  }
  throw new Error(`cannot parse color: ${color}`);
}

function elementBorderHex(el: HTMLElement): string {
  const computed = getComputedStyle(el).borderTopColor;
  return computedColorToHex(computed);
}

function svgStrokeHex(line: Element): string {
  const computed = getComputedStyle(line).stroke;
  return computedColorToHex(computed);
}

function rootCssVarHex(varName: string): string {
  const raw = getComputedStyle(document.documentElement).getPropertyValue(varName).trim();
  expect(raw.length).toBeGreaterThan(0);
  return computedColorToHex(raw);
}

function bodyHost(shell: HTMLElement): HTMLElement {
  const body = shell.querySelector(".sidebar-bubble-body");
  if (!(body instanceof HTMLElement)) throw new Error("bubble body missing");
  return body;
}

function findDrawnTail(place: SpeechBubblePlace): Element {
  const overlay = document.querySelector(overlaySelectorForPlace(place));
  if (overlay == null) throw new Error(`overlay missing: ${place}`);
  const tail = overlay.querySelector(".sidebar-bubble-tail");
  if (!(tail instanceof Element) || tail.tagName.toLowerCase() !== "line") {
    throw new Error(`tail missing: ${place}`);
  }
  return tail;
}

function applyColorSchemeAfterMount(scheme: ResolvedColorScheme) {
  applyResolvedColorScheme(scheme);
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

async function mountForSpeechBubblePlace(
  place: SpeechBubblePlace,
  jsonPath: string,
  contents: string,
  scheme: ResolvedColorScheme,
) {
  localStorage.setItem(COLOR_SCHEME_LS_KEY, scheme);
  if (place === "sidebar") {
    await mountApp({ path: jsonPath, contents }, invoke);
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    applyColorSchemeAfterMount(scheme);
    return;
  }
  if (place === "bar") {
    await mountApp({ path: jsonPath, contents }, invoke);
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await ensureChartBarVisible();
    applyColorSchemeAfterMount(scheme);
    return;
  }
  if (place === "milestone") {
    await mountApp({ path: jsonPath, contents }, invoke);
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await ensureChartMilestoneVisible();
    applyColorSchemeAfterMount(scheme);
    return;
  }
  if (place === "predecessor") {
    await mountApp({ path: jsonPath, contents }, invoke);
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await expandSidebarUntilTask("実装");
    await ensureChartLinkVisible();
    applyColorSchemeAfterMount(scheme);
    return;
  }
  if (place === "connection") {
    await mountApp({ path: jsonPath, contents }, invoke);
    await waitForMcpScreenBridgeReady(invoke, mcpBridge);
    await dismissFirstRunIfPresent();
    await expandSidebarUntilTask("設計");
    await expandSidebarUntilTask("実装");
    await ensureChartLinkVisible();
    applyColorSchemeAfterMount(scheme);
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

describe("SpeechBubbleBorderContrast", () => {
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
    vi.useRealTimers();
  });

  // feature: EDIT-24
  // spec: SET-01-BORDER-CONTRAST
  it(
    "speechBubbleBorderContrast_darkBorderAndTailMeetContrastAtFivePlaces",
    async () => {
      for (const place of PLACES) {
        cleanup();
        const bubbleId = bubbleIdForPlace(place);
        const bubbleText = bubbleTextForPlace(place);
        await mountForSpeechBubblePlace(
          place,
          `/tmp/sbbc/${place}-dark-border.json`,
          scheduleContentsForPlace(place, false),
          "dark",
        );
        const shell = await waitForExpandedShell(place, bubbleId, bubbleText);
        const tail = findDrawnTail(place);
        const borderHex = elementBorderHex(shell);
        const tailHex = svgStrokeHex(tail);
        expect(borderHex).toBe(DARK_BUBBLE_BORDER);
        expect(tailHex).toBe(DARK_BUBBLE_BORDER);
        expect(contrastRatio(borderHex, DARK_SURFACE)).toBeGreaterThanOrEqual(3);
        expect(contrastRatio(tailHex, DARK_CHART_EXPORT_BG)).toBeGreaterThanOrEqual(3);
        expect(rootCssVarHex("--speech-bubble-border")).toBe(DARK_BUBBLE_BORDER);
        expect(rootCssVarHex("--border")).toBe(OLD_DARK_GLOBAL_BORDER);
      }
    },
    180000,
  );

  // feature: EDIT-24
  // spec: SET-01-BORDER-CONTRAST
  it(
    "speechBubbleBorderContrast_darkCollapsedSelectedEditingAndFillKeepStrokeAtFivePlaces",
    async () => {
      for (const place of PLACES) {
        const bubbleId = bubbleIdForPlace(place);
        const bubbleText = bubbleTextForPlace(place);

        cleanup();
        await mountForSpeechBubblePlace(
          place,
          `/tmp/sbbc/${place}-dark-fill-toggle-select.json`,
          scheduleContentsForPlace(place, true),
          "dark",
        );
        let shell = await waitForExpandedShell(place, bubbleId, bubbleText);
        expect(elementBorderHex(shell)).toBe(DARK_BUBBLE_BORDER);
        const toggle = within(shell).getByRole("button", { name: "吹き出しを畳む" });
        expect(elementBorderHex(toggle)).toBe(DARK_BUBBLE_BORDER);
        realPrimaryClick(bodyHost(shell));
        await waitFor(() => {
          expect(shell.classList.contains("selected")).toBe(true);
        });
        expect(elementBorderHex(shell)).toBe(DARK_BUBBLE_BORDER);

        cleanup();
        await mountForSpeechBubblePlace(
          place,
          `/tmp/sbbc/${place}-dark-edit.json`,
          scheduleContentsForPlace(place, true),
          "dark",
        );
        shell = await waitForExpandedShell(place, bubbleId, bubbleText);
        const textNode = within(shell).getByText(bubbleText);
        realDoubleClick(textNode);
        await waitFor(() => {
          expect(shell.querySelector(".sidebar-bubble-textarea")).not.toBeNull();
        });
        expect(elementBorderHex(shell)).toBe(DARK_BUBBLE_BORDER);

        cleanup();
        await mountForSpeechBubblePlace(
          place,
          `/tmp/sbbc/${place}-dark-collapse.json`,
          scheduleContentsForPlace(place, true),
          "dark",
        );
        shell = await waitForExpandedShell(place, bubbleId, bubbleText);
        fireEvent.click(within(shell).getByRole("button", { name: "吹き出しを畳む" }));
        await waitFor(() => {
          expect(
            document.querySelector(
              `[data-bubble-id="${bubbleId}"].sidebar-bubble-collapsed-marker`,
            ),
          ).not.toBeNull();
        });
        const marker = document.querySelector(
          `[data-bubble-id="${bubbleId}"].sidebar-bubble-collapsed-marker`,
        ) as HTMLElement;
        expect(elementBorderHex(marker)).toBe(DARK_BUBBLE_BORDER);
      }
    },
    180000,
  );

  // feature: EDIT-24
  // spec: SET-01-BORDER-CONTRAST
  it(
    "speechBubbleBorderContrast_lightBorderAndTailUnchangedAtFivePlaces",
    async () => {
      for (const place of PLACES) {
        cleanup();
        const bubbleId = bubbleIdForPlace(place);
        const bubbleText = bubbleTextForPlace(place);
        await mountForSpeechBubblePlace(
          place,
          `/tmp/sbbc/${place}-light-border.json`,
          scheduleContentsForPlace(place, false),
          "light",
        );
        const shell = await waitForExpandedShell(place, bubbleId, bubbleText);
        const tail = findDrawnTail(place);
        const borderHex = elementBorderHex(shell);
        const tailHex = svgStrokeHex(tail);
        expect(borderHex).toBe(LIGHT_BUBBLE_BORDER);
        expect(tailHex).toBe(LIGHT_BUBBLE_BORDER);
        expect(contrastRatio(borderHex, LIGHT_SURFACE)).toBeGreaterThanOrEqual(3);
        expect(rootCssVarHex("--border")).toBe(LIGHT_BUBBLE_BORDER);
      }
    },
    180000,
  );

  // feature: EDIT-24
  it("speechBubbleBorderContrast_oldDarkBorderWouldFailContrast", async () => {
    const darkBorder = paletteFor("dark").css.speechBubbleBorder;
    expect(darkBorder).toBe(DARK_BUBBLE_BORDER);
    expect(contrastRatio(darkBorder, DARK_SURFACE)).toBeGreaterThanOrEqual(3);

    cleanup();
    await mountForSpeechBubblePlace(
      "sidebar",
      "/tmp/sbbc/old-dark-border-sidebar.json",
      scheduleContentsForPlace("sidebar", false),
      "dark",
    );
    const shell = await waitForExpandedShell(
      "sidebar",
      PRELOADED_BUBBLE_ID,
      "既存の吹き出し",
    );
    const borderHex = elementBorderHex(shell);
    expect(borderHex).not.toBe(OLD_DARK_GLOBAL_BORDER);
    expect(borderHex).toBe(DARK_BUBBLE_BORDER);
  });
});

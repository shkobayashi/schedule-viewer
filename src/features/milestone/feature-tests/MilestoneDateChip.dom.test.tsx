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
import { fmtShort, parseDate } from "../../../model/dates";
import { documentToJsonString } from "../../../model/serialize";
import type { McpScreenRequest } from "../../../model/mcpScreenBridgeSnap";
import { MCP_TOOL_CURRENT_SCHEDULE } from "../../../model/mcpToolNames";
import { parseScheduleText } from "../../../model/scheduleFile";
import type { ScheduleDocument } from "../../../model/types";
import {
  expandSidebarUntilTask,
  flushMicrotasks,
  installMatchMedia,
  mountApp,
} from "../../../test/appDomMount";
import { seedRegressionCatalogs } from "../../../test/scheduleFileFlowTestEnv";
import type { ScheduleFileTauriInvoke } from "../../../test/scheduleFileFlowInvoke";
import {
  loadRegressionSchedule,
  readRegressionText,
} from "../../../test/searchErrorKeysFixtures";
type McpScreenBridgeHarness = {
  mcpScreenRequestHandler: {
    current: null | ((event: { payload: McpScreenRequest }) => void);
  };
  mcpListenDeferred: Array<{ event: string; resolve: (off: () => void) => void }>;
};

let mcpRequestSerial = 0;

async function flushMcpHandler(): Promise<void> {
  await act(async () => {
    for (let i = 0; i < 80; i += 1) {
      await Promise.resolve();
    }
  });
}

async function waitForMcpScreenBridgeReady(
  invoke: { mock: { calls: unknown[][] } },
  bridge: McpScreenBridgeHarness,
): Promise<void> {
  await waitFor(
    () => {
      expect(bridge.mcpScreenRequestHandler.current).not.toBeNull();
    },
    { timeout: 8000 },
  );
  while (bridge.mcpListenDeferred.length > 0) {
    const item = bridge.mcpListenDeferred.shift()!;
    item.resolve(() => undefined);
  }
  await waitFor(
    () => {
      expect(
        invoke.mock.calls.some(
          (call) => (call as unknown[])[0] === "mcp_screen_listener_ready",
        ),
      ).toBe(true);
    },
    { timeout: 8000 },
  );
}

async function runMcpTool(
  bridge: McpScreenBridgeHarness,
  tool: string,
  args: unknown,
): Promise<void> {
  mcpRequestSerial += 1;
  const handler = bridge.mcpScreenRequestHandler.current;
  if (handler == null) throw new Error("mcp screen bridge is not ready");
  await act(async () => {
    handler({
      payload: {
        id: `milestone-date-chip-test-${mcpRequestSerial}`,
        generation: 1,
        tool,
        arguments: args,
      },
    });
    await flushMcpHandler();
  });
}

type KonvaHandler = (e: {
  cancelBubble: boolean;
  evt: PointerEvent;
  target: KonvaDragTarget;
}) => void;

type KonvaDragTarget = {
  x: () => number;
  position: (pos: { x: number; y: number }) => void;
};

type MilestoneHitHandlers = {
  onMouseEnter?: () => void;
  onMouseLeave?: () => void;
  onClick?: KonvaHandler;
  onDragStart?: KonvaHandler;
  onDragMove?: KonvaHandler;
  onDragEnd?: KonvaHandler;
  onDblClick?: KonvaHandler;
  initialX: number;
};

type MilestoneHitElement = HTMLElement & { __milestoneHandlers?: MilestoneHitHandlers };

function handlersForMilestone(el: HTMLElement): MilestoneHitHandlers {
  const handlers = (el as MilestoneHitElement).__milestoneHandlers;
  if (handlers == null) throw new Error("milestone handlers missing");
  return handlers;
}

function makeKonvaDragTarget(initialX: number): KonvaDragTarget {
  let x = initialX;
  return {
    x: () => x,
    position: (pos) => {
      x = pos.x;
    },
  };
}

vi.mock("react-konva", async () => {
  const { EXPLANATION_TRIAL_KONVA_DASH } = await import("../../../design/uiTokens");
  const Pass = ({ children }: { children?: React.ReactNode }) => <>{children}</>;
  const Empty = () => null;

  const Stage = ({ children }: { children?: React.ReactNode }) => (
    <div className="konvajs-content">
      <canvas data-listening="false" />
      <canvas data-listening="true" data-top-listening-canvas="" />
      {children}
    </div>
  );

  const Group = (
    props: React.PropsWithChildren<{
      draggable?: boolean;
      x?: number;
      onContextMenu?: KonvaHandler;
      onMouseEnter?: () => void;
      onMouseLeave?: () => void;
      onClick?: KonvaHandler;
      onDragStart?: KonvaHandler;
      onDragMove?: KonvaHandler;
      onDragEnd?: KonvaHandler;
      onDblClick?: KonvaHandler;
    }>,
  ) => {
    const {
      children,
      draggable,
      x,
      onContextMenu,
      onMouseEnter,
      onMouseLeave,
      onClick,
      onDragStart,
      onDragMove,
      onDragEnd,
      onDblClick,
    } = props;
    if (draggable && onContextMenu != null) {
      const konvaX = typeof x === "number" ? x : 0;
      let dragX = konvaX;
      const dragTarget: KonvaDragTarget = {
        x: () => dragX,
        position: (pos) => {
          dragX = pos.x;
        },
      };
      const handlers: MilestoneHitHandlers = {
        onMouseEnter,
        onMouseLeave,
        onClick,
        onDragStart,
        onDragMove,
        onDragEnd,
        onDblClick,
        initialX: konvaX,
      };
      return (
        <div
          data-konva-hit="milestone-diamond"
          data-milestone-konva-x={String(konvaX)}
          ref={(el) => {
            if (el == null) return;
            (el as MilestoneHitElement).__milestoneHandlers = handlers;
          }}
          onMouseEnter={() => onMouseEnter?.()}
          onMouseLeave={() => onMouseLeave?.()}
          onClick={(domEvt) => {
            onClick?.({
              cancelBubble: false,
              evt: domEvt.nativeEvent,
              target: dragTarget,
            });
          }}
          onDoubleClick={(domEvt) => {
            onDblClick?.({
              cancelBubble: false,
              evt: domEvt.nativeEvent,
              target: dragTarget,
            });
          }}
        >
          {children}
        </div>
      );
    }
    return <Pass>{children}</Pass>;
  };

  const RegularPolygon = (props: { dash?: readonly number[] }) => {
    const dash = props.dash;
    if (
      dash != null &&
      dash.length === EXPLANATION_TRIAL_KONVA_DASH.length &&
      dash.every((value, index) => value === EXPLANATION_TRIAL_KONVA_DASH[index])
    ) {
      return <div data-konva-hit="explanation-trial-milestone-star" />;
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
    RegularPolygon,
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

const mcpBridge: McpScreenBridgeHarness = {
  mcpScreenRequestHandler,
  mcpListenDeferred,
};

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

const MS_APPROVAL = "b1000001-0000-4000-8000-000000000001";

function approvalChipText(document: ScheduleDocument): string {
  const milestone = document.milestones.find((item) => item.id === MS_APPROVAL);
  if (milestone == null) throw new Error("承認 milestone missing");
  return fmtShort(parseDate(milestone.date));
}

function installChromePrereqs() {
  class ResizeObserverStub implements ResizeObserver {
    constructor(private readonly callback: ResizeObserverCallback) {}
    observe(target: Element) {
      this.callback(
        [
          {
            target,
            contentRect: new DOMRect(0, 0, 1024, 640),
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
  document.documentElement.style.setProperty("--s", "1");
}

function milestoneDiamonds(): HTMLElement[] {
  return [...document.querySelectorAll('[data-konva-hit="milestone-diamond"]')].filter(
    (node): node is HTMLElement => node instanceof HTMLElement,
  );
}

function explanationTrialMilestoneStars(): HTMLElement[] {
  return [
    ...document.querySelectorAll('[data-konva-hit="explanation-trial-milestone-star"]'),
  ].filter((node): node is HTMLElement => node instanceof HTMLElement);
}

function dateChipLabel(): HTMLElement | null {
  return document.querySelector(".milestone-date-chip-label");
}

async function hoverMilestoneShowingChip(expectedText: string): Promise<number> {
  for (let index = 0; index < milestoneDiamonds().length; index += 1) {
    hoverMilestone(index);
    try {
      await waitFor(() => {
        expect(dateChipLabel()?.textContent).toBe(expectedText);
      });
      return index;
    } catch {
      leaveMilestone(index);
    }
  }
  throw new Error(`帯の印 ${expectedText} のチップがありません`);
}

function hoverOverlay(): HTMLElement | null {
  return document.querySelector(".milestone-hover-overlay");
}

function hoverMilestone(index = 0): HTMLElement {
  const target = milestoneDiamonds()[index];
  if (target == null) throw new Error("milestone diamond missing");
  act(() => {
    fireEvent.mouseEnter(target);
  });
  return target;
}

function leaveMilestone(index = 0): void {
  const target = milestoneDiamonds()[index];
  if (target == null) return;
  act(() => {
    fireEvent.mouseLeave(target);
  });
}

function dragMilestone(index: number, deltaX: number): void {
  const target = milestoneDiamonds()[index];
  if (target == null) throw new Error("milestone diamond missing");
  const handlers = handlersForMilestone(target);
  const dragTarget = makeKonvaDragTarget(handlers.initialX);
  const pointerEvt = new PointerEvent("pointerdown", { bubbles: true });
  act(() => {
    handlers.onDragStart?.({
      cancelBubble: false,
      evt: pointerEvt,
      target: dragTarget,
    });
    if (deltaX !== 0) {
      dragTarget.position({ x: handlers.initialX + deltaX, y: 0 });
      handlers.onDragMove?.({
        cancelBubble: false,
        evt: pointerEvt,
        target: dragTarget,
      });
    }
    handlers.onDragEnd?.({
      cancelBubble: false,
      evt: pointerEvt,
      target: dragTarget,
    });
  });
}

function bandVisibleSchedule(): ScheduleDocument {
  const scheduleDocument = loadRegressionSchedule("smoke.schedule.json");
  scheduleDocument.milestones = [
    {
      id: MS_APPROVAL,
      name: "承認",
      date: "2026-04-20",
      confidence: "committed",
      groupId: scheduleDocument.milestoneGroups[0]!.id,
    },
  ];
  return scheduleDocument;
}

async function mountSmokeApp() {
  const scheduleDocument = bandVisibleSchedule();
  const contents = documentToJsonString(scheduleDocument);
  const path = "/tmp/milestone-date-chip/smoke.json";
  const { flow } = await mountApp({ path, contents }, invoke);
  await waitForMcpScreenBridgeReady(invoke, mcpBridge);
  await expandSidebarUntilTask("調査");
  await waitFor(() => {
    expect(milestoneDiamonds().length).toBeGreaterThanOrEqual(1);
  });
  return { flow, scheduleDocument };
}

async function readScheduleFromMcp(): Promise<ScheduleDocument> {
  await runMcpTool(mcpBridge, MCP_TOOL_CURRENT_SCHEDULE, {});
  const calls = invoke.mock.calls.filter((call) => call[0] === "mcp_reply");
  const last = calls[calls.length - 1] as unknown[];
  const args = last[1] as {
    body: { content: Array<{ type: string; text?: string }> };
  };
  const text = args.body.content.find((item) => item.type === "text")?.text;
  if (text == null) throw new Error("mcp_reply text missing");
  const parsed = parseScheduleText(text);
  if (!parsed.ok) throw new Error(parsed.message);
  return parsed.document;
}

function openFilterPanel(): void {
  const button = screen.getByRole("button", { name: /^絞り込み/ });
  if (button.getAttribute("aria-expanded") !== "true") {
    fireEvent.click(button);
  }
}

describe("milestone date chip on timeline", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 3, 15, 12, 0, 0));
    localStorage.clear();
    installChromePrereqs();
    seedRegressionCatalogs(readRegressionText);
    installMatchMedia();
    invoke.mockReset();
  });

  afterEach(() => {
    cleanup();
    localStorage.clear();
    mcpScreenRequestHandler.current = null;
    mcpListenDeferred.length = 0;
    vi.useRealTimers();
  });

  // spec: VIEW-04-BAND-HOVER-DATE-CHIP
  it("hides hover date chip and full-name overlay when link mode starts", async () => {
    const { scheduleDocument } = await mountSmokeApp();
    const chipText = approvalChipText(scheduleDocument);
    await hoverMilestoneShowingChip(chipText);
    const taskRow = document.querySelector(
      '[data-task-id="e1000001-0000-4000-8000-000000000001"]',
    );
    if (taskRow instanceof HTMLElement) {
      fireEvent.click(taskRow);
    }

    fireEvent.click(screen.getByRole("button", { name: "線を引く" }));
    await waitFor(() => {
      expect(dateChipLabel()).toBeNull();
      expect(hoverOverlay()).toBeNull();
    });
  });

  // spec: VIEW-04-BAND-HOVER-DATE-CHIP EDIT-07-BAND-DRAG-DATE-CHIP
  it("hides truncated hover and hover date chip when date drag starts", async () => {
    const { scheduleDocument } = await mountSmokeApp();
    const chipText = approvalChipText(scheduleDocument);
    const hoveredIndex = await hoverMilestoneShowingChip(chipText);

    const target = milestoneDiamonds()[hoveredIndex];
    const handlers = handlersForMilestone(target);
    const dragTarget = makeKonvaDragTarget(handlers.initialX);
    act(() => {
      handlers.onDragStart?.({
        cancelBubble: false,
        evt: new PointerEvent("pointerdown"),
        target: dragTarget,
      });
    });

    await waitFor(() => {
      expect(dateChipLabel()).toBeNull();
      expect(hoverOverlay()).toBeNull();
    });

    act(() => {
      dragTarget.position({ x: handlers.initialX + 80, y: 0 });
      handlers.onDragMove?.({
        cancelBubble: false,
        evt: new PointerEvent("pointermove"),
        target: dragTarget,
      });
    });
    await waitFor(
      () => {
        expect(dateChipLabel()).not.toBeNull();
      },
      { timeout: 3000 },
    );
    act(() => {
        handlers.onDragEnd?.({
        cancelBubble: false,
        evt: new PointerEvent("pointerup"),
        target: dragTarget,
      });
    });
  });

  // spec: EDIT-07-BAND-DRAG-DATE-CHIP
  it("does not show drag chip on zero-day drag or double-click", async () => {
    await mountSmokeApp();
    dragMilestone(0, 0);
    await act(async () => {
      await flushMicrotasks(10);
    });
    expect(dateChipLabel()).toBeNull();

    const target = milestoneDiamonds()[0];
    fireEvent.click(target, { detail: 1, button: 0 });
    await act(async () => {
      await flushMicrotasks(5);
    });
    fireEvent.click(target, { detail: 2, button: 0 });
    await act(async () => {
      fireEvent.doubleClick(target);
      await flushMicrotasks(10);
    });
    expect(dateChipLabel()).toBeNull();
  });

  // spec: VIEW-04-BAND-HOVER-DATE-CHIP
  it("still shows hover date chip in explanation mode", async () => {
    const { scheduleDocument } = await mountSmokeApp();
    const chipText = approvalChipText(scheduleDocument);
    await runMcpTool(mcpBridge, "explain_overlay", {
      translucent: true,
      summary: "説明中",
    });
    await waitFor(() =>
      expect(screen.getByText("説明を表示しています")).toBeInTheDocument(),
    );
    await hoverMilestoneShowingChip(chipText);
  });

  // spec: VIEW-04-BAND-HOVER-DATE-CHIP
  it("does not show date chip for milestones filtered off the band", async () => {
    const { scheduleDocument } = await mountSmokeApp();
    const chipText = approvalChipText(scheduleDocument);
    const diamondsBeforeFilter = milestoneDiamonds().length;
    await hoverMilestoneShowingChip(chipText);
    expect(dateChipLabel()?.textContent).toBe(chipText);

    openFilterPanel();
    fireEvent.focus(screen.getByPlaceholderText("名前か日付で検索"));
    fireEvent.click(screen.getByRole("option", { name: /承認/ }));
    await waitFor(() => {
      expect(screen.getByRole("button", { name: /帯の印: 承認/ })).toBeInTheDocument();
      expect(milestoneDiamonds().length).toBeLessThan(diamondsBeforeFilter);
      expect(dateChipLabel()).toBeNull();
    });
  });

  // spec: VIEW-04-BAND-HOVER-DATE-CHIP
  it("does not show date chip on explanation trial milestone stars", async () => {
    const { scheduleDocument } = await mountSmokeApp();
    const chipText = approvalChipText(scheduleDocument);
    await runMcpTool(mcpBridge, "explain_overlay", {
      translucent: true,
      summary: "試しの節目",
      patterns: [
        {
          id: "p-trial-ms",
          name: "案（青）",
          color: "#2563eb",
          tasks: [],
          changes: [],
          milestoneChanges: [
            { milestoneId: MS_APPROVAL, date: "2026-04-25" },
          ],
        },
      ],
    });
    await waitFor(() =>
      expect(screen.getByText("説明を表示しています")).toBeInTheDocument(),
    );

    await waitFor(() => {
      expect(explanationTrialMilestoneStars().length).toBeGreaterThanOrEqual(1);
    });
    const trialStar = explanationTrialMilestoneStars()[0]!;
    act(() => {
      fireEvent.mouseEnter(trialStar);
      fireEvent.mouseOver(trialStar);
    });
    expect(dateChipLabel()).toBeNull();

    await hoverMilestoneShowingChip(chipText);
    expect(dateChipLabel()?.textContent).toBe(chipText);
    leaveMilestone(0);
    expect(document.querySelector(".milestone-date-chip")).toBeNull();
  });

  // spec: EDIT-07-BAND-DRAG-DATE-CHIP
  it("undoes a milestone date drag in one step", async () => {
    const { scheduleDocument } = await mountSmokeApp();
    const chipText = approvalChipText(scheduleDocument);
    const approvalIndex = await hoverMilestoneShowingChip(chipText);
    leaveMilestone(approvalIndex);

    const before = await readScheduleFromMcp();
    const beforeDate =
      before.milestones.find((item) => item.id === MS_APPROVAL)?.date ?? "";
    expect(beforeDate).toBe(scheduleDocument.milestones.find((m) => m.id === MS_APPROVAL)!.date);

    dragMilestone(approvalIndex, 200);
    await waitFor(async () => {
      const afterDrag = await readScheduleFromMcp();
      const afterDate =
        afterDrag.milestones.find((item) => item.id === MS_APPROVAL)?.date ?? "";
      expect(afterDate).not.toBe(beforeDate);
    });

    const undoButton = screen.getByRole("button", { name: "取り消し" });
    expect(undoButton).not.toBeDisabled();
    fireEvent.click(undoButton);
    await act(async () => {
      await flushMicrotasks(20);
    });

    const undone = await readScheduleFromMcp();
    const restored =
      undone.milestones.find((item) => item.id === MS_APPROVAL)?.date ?? "";
    expect(restored).toBe(beforeDate);
    expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
  });
});
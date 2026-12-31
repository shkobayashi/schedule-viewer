// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { SidebarBubbles } from "../components/SidebarBubbles";
import { TimelineExplanationBalloons } from "../../explain/components/TimelineExplanationBalloons";
import { shouldCaptureNodeForMcp } from "../../../model/captureMainForMcp";
import { buildExplanationOverlayGeometry } from "../../explain/model/explainOverlayLayout";
import { parseDate } from "../../../shared/date/dates";
import {
  bubbleRetargetSnapRadius,
  layoutSidebarBubblePaint,
  layoutVisibleSidebarBubblePaints,
  sidebarBubbleLayoutEnvForVisibleRows,
  visibleRowRetargetCandidates,
} from "../model/bubbleLayout";
import { categoryCollapseKey, computeVisibleRows } from "../../row/model/rows";
import type { StickyLayout } from "../../row/model/stickyRows";
import type {
  Category,
  SpeechBubble,
  Task,
} from "../../../core/schedule/types";
import type {
  ScheduleFilters,
  VisibleRow,
} from "../../../model/types";

const TASK_A = "e1000001-0000-4000-8000-000000000001";
const TASK_B = "e1000001-0000-4000-8000-000000000002";
const TASK_C = "e1000001-0000-4000-8000-000000000003";
const BUBBLE_A = "a1000001-0000-4000-8000-000000000001";
const CAT_COLLAPSED = "c1000001-0000-4000-8000-000000000001";
const GRP_COLLAPSED = "c1000001-0000-4000-8000-000000000011";

const chromeScheduleFilters: ScheduleFilters = {
  assignee: "all",
  status: "all",
  confidence: "all",
  overdue: "all",
  relation: "all",
  milestone: "all",
  tags: [],
  search: "",
  noteSearch: "",
};

function makeScheduleTask(id: string, name: string): Task {
  return {
    id,
    name,
    start: "2026-04-01",
    end: "2026-04-02",
    assigneeIds: [],
    status: "not-started",
    progress: 0,
    confidence: "committed",
    predecessors: [],
    milestoneId: null,
  };
}

function visibleRowsWithCollapsedMiddleCategory(): VisibleRow[] {
  const categories: Category[] = [
    {
      id: "cat-top",
      name: "上",
      groups: [
        {
          id: "grp-top",
          name: "グループ",
          tasks: [makeScheduleTask(TASK_A, "A")],
        },
      ],
    },
    {
      id: CAT_COLLAPSED,
      name: "畳む",
      groups: [
        {
          id: GRP_COLLAPSED,
          name: "グループ",
          tasks: [makeScheduleTask(TASK_B, "B")],
        },
      ],
    },
    {
      id: "cat-bottom",
      name: "下",
      groups: [
        {
          id: "grp-bottom",
          name: "グループ",
          tasks: [makeScheduleTask(TASK_C, "C")],
        },
      ],
    },
  ];
  return computeVisibleRows(
    categories,
    chromeScheduleFilters,
    new Set([categoryCollapseKey(CAT_COLLAPSED)]),
    "2026-04-01",
    null,
  );
}

function taskIdsInVisibleRows(rows: readonly VisibleRow[]): string[] {
  return rows
    .filter((row): row is Extract<VisibleRow, { type: "task" }> => row.type === "task")
    .map((row) => row.task.id);
}

function makeTaskRow(id: string, y: number, name = "作業"): VisibleRow {
  return {
    type: "task",
    y,
    task: {
      id,
      name,
      start: "2026-04-01",
      end: "2026-04-02",
      assigneeIds: [],
      status: "not-started",
      progress: 0,
      confidence: "committed",
      predecessors: [],
      milestoneId: null,
    },
  };
}

const rows: VisibleRow[] = [makeTaskRow(TASK_A, 0)];

const styledBubble: SpeechBubble = {
  id: BUBBLE_A,
  target: { kind: "row", id: TASK_A },
  attach: { side: "right" as const, ratio: 0.5 },
  dx: 12,
  dy: -40,
  width: 160,
  text: "色付き",
  fill: "#aabbcc",
  textColor: "#112233",
};

const timelineStart = parseDate("2026-01-01");
const pxPerDay = 20;
const scrollX = 100;
const dateToX = (d: Date) =>
  Math.floor((d.getTime() - timelineStart.getTime()) / 86400000) * pxPerDay -
  scrollX;

function buildBubbleExplanationGeometry(bubbles: SpeechBubble[]) {
  return buildExplanationOverlayGeometry({
    marks: [{ bubbleId: BUBBLE_A, kind: "change", label: "注" }],
    visibleRows: rows,
    dateToX,
    pxPerDay,
    scrollY: 0,
    rowHeight: 24,
    barHeight: 14,
    bodyHeight: 200,
    headerHeight: 30,
    timelineWidth: 400,
    liveAnchors: new Map(),
    milestones: [],
    milestoneCenterYById: new Map(),
    milestoneDiamondSize: 11,
    bubbles: bubbles.map((bubble) =>
      bubble.id === BUBBLE_A ? { ...bubble, dy: 0 } : bubble,
    ),
    sidebarWidth: 200,
    stickyHiddenIndexes: [],
    stickyDraws: [],
    displayScale: 1,
  });
}

type RenderBubblesOptions = {
  rows?: readonly VisibleRow[];
  collapsedBubbleIds?: ReadonlySet<string>;
  extra?: ReactNode;
  uiScale?: number;
  bubblesHidden?: boolean;
  sticky?: StickyLayout;
  linkMode?: boolean;
  onCommitBubbleRetarget?: (
    bubbleId: string,
    target: SpeechBubble["target"],
    attach: SpeechBubble["attach"],
    dx: number,
    dy: number,
  ) => void;
};

function renderBubbles(
  bubbles: SpeechBubble[],
  options: RenderBubblesOptions = {},
) {
  const {
    rows: renderRows = rows,
    collapsedBubbleIds,
    extra,
    uiScale = 1,
    bubblesHidden = false,
    sticky = { hiddenIndexes: [], draws: [], clipTop: 0 },
    linkMode = false,
    onCommitBubbleRetarget = () => undefined,
  } = options;
  const rowRetargetCandidates = visibleRowRetargetCandidates({
    rows: renderRows,
    scrollY: 0,
    viewportHeight: 200,
    rowHeight: 24,
    hiddenIndexes: sticky.hiddenIndexes,
    stickyDraws: sticky.draws,
    sidebarWidth: 200,
    scale: uiScale,
  });
  return render(
    <>
      <SidebarBubbles
        bubbles={bubbles}
        rows={renderRows}
        scrollY={0}
        viewportHeight={200}
        rowHeight={24}
        sticky={sticky}
        sidebarWidth={200}
        uiScale={uiScale}
        rowRetargetCandidates={rowRetargetCandidates}
        canEditDocument
        onCommitBubbleText={() => undefined}
        onCommitBubbleMove={() => undefined}
        onCommitBubbleRetarget={onCommitBubbleRetarget}
        onCommitBubbleWidth={() => undefined}
        onDeleteBubble={() => undefined}
        onBubbleContextMenu={() => undefined}
        selectedBubbleId={BUBBLE_A}
        onSelectedBubbleIdChange={() => undefined}
        onWheel={vi.fn()}
        collapsedBubbleIds={collapsedBubbleIds}
        onToggleSpeechBubbleCollapsed={() => undefined}
        bubblesHidden={bubblesHidden}
        linkMode={linkMode}
      />
      {extra}
    </>,
  );
}

function retargetHandleOverlayCenter(): { x: number; y: number } {
  const handle = document.querySelector(".sidebar-bubble-retarget-handle");
  const overlay = document.querySelector(".sidebar-bubbles-overlay");
  if (!(handle instanceof HTMLElement) || !(overlay instanceof HTMLElement)) {
    throw new Error("retarget handle missing");
  }
  const overlayRect = overlay.getBoundingClientRect();
  const left = Number.parseFloat(handle.style.left);
  const top = Number.parseFloat(handle.style.top);
  const width = Number.parseFloat(handle.style.width);
  const height = Number.parseFloat(handle.style.height);
  return {
    x: overlayRect.left + left + width / 2,
    y: overlayRect.top + top + height / 2,
  };
}

function bubbleBoxInOverlay(bubbleId: string): {
  left: number;
  top: number;
  width: number;
  height: number;
} {
  const bubble = document.querySelector(
    `.sidebar-bubble[data-bubble-id="${bubbleId}"]`,
  );
  if (!(bubble instanceof HTMLElement)) {
    throw new Error(`bubble missing: ${bubbleId}`);
  }
  return {
    left: Number.parseFloat(bubble.style.left),
    top: Number.parseFloat(bubble.style.top),
    width: Number.parseFloat(bubble.style.width),
    height: bubble.offsetHeight,
  };
}

function retargetBubbleCandidateClientCenter(
  bubbleId: string,
  side: string,
): { x: number; y: number } {
  const overlay = document.querySelector(".sidebar-bubbles-overlay");
  if (!(overlay instanceof HTMLElement)) {
    throw new Error("sidebar bubbles overlay missing");
  }
  const overlayRect = overlay.getBoundingClientRect();
  const local = retargetBubbleCandidateOverlayCenter(bubbleId, side);
  return {
    x: overlayRect.left + local.x,
    y: overlayRect.top + local.y,
  };
}

function retargetBubbleCandidateOverlayCenter(
  bubbleId: string,
  side: string,
): { x: number; y: number } {
  const node = document.querySelector(
    `.sidebar-bubble-retarget-candidate[data-retarget-bubble-id="${bubbleId}"][data-retarget-side="${side}"]`,
  );
  if (!(node instanceof HTMLElement)) {
    throw new Error(`bubble retarget candidate missing: ${bubbleId}/${side}`);
  }
  const left = Number.parseFloat(node.style.left);
  const top = Number.parseFloat(node.style.top);
  const width = Number.parseFloat(node.style.width);
  const height = Number.parseFloat(node.style.height);
  return { x: left + width / 2, y: top + height / 2 };
}

function retargetCandidateOverlayCenter(rowId: string): { x: number; y: number } {
  const node = document.querySelector(
    `.sidebar-bubble-retarget-candidate[data-retarget-row-id="${rowId}"]`,
  );
  const overlay = document.querySelector(".sidebar-bubbles-overlay");
  if (!(node instanceof HTMLElement) || !(overlay instanceof HTMLElement)) {
    throw new Error(`retarget candidate missing: ${rowId}`);
  }
  const overlayRect = overlay.getBoundingClientRect();
  const left = Number.parseFloat(node.style.left);
  const top = Number.parseFloat(node.style.top);
  const width = Number.parseFloat(node.style.width);
  const height = Number.parseFloat(node.style.height);
  return {
    x: overlayRect.left + left + width / 2,
    y: overlayRect.top + top + height / 2,
  };
}

async function beginRetargetDrag(pointerId = 7) {
  const start = retargetHandleOverlayCenter();
  const handle = document.querySelector(".sidebar-bubble-retarget-handle");
  if (!(handle instanceof HTMLElement)) throw new Error("retarget handle missing");
  fireEvent.pointerDown(handle, {
      buttons: 1,
    clientX: start.x,
    clientY: start.y,
    button: 0,
    pointerId,
  });
  await waitFor(() =>
    expect(document.querySelector(".sidebar-bubble-retarget-candidate")).not.toBeNull(),
  );
}

describe("SidebarBubbles chrome", () => {
  // feature: EDIT-24, VIEW-16
  // spec: EDIT-24-STYLE-CHROME
  it("speechBubbleChrome_appliesFillAndTextColor", () => {
    const geo = buildBubbleExplanationGeometry([styledBubble]);
    renderBubbles([styledBubble], {
      extra: (
        <TimelineExplanationBalloons
          balloons={geo.bodyBalloons}
          bubbleFrames={geo.bodyBubbleFrames}
        />
      ),
    });
    const shell = document.querySelector(".sidebar-bubble") as HTMLElement;
    const body = document.querySelector(".sidebar-bubble-body") as HTMLElement;
    const mark = document.querySelector(
      "[data-explanation-bubble-mark]",
    ) as HTMLElement;
    expect(shell.style.color).toBe("rgb(17, 34, 51)");
    expect(shell.style.backgroundColor).toBe("rgb(170, 187, 204)");
    expect(body.style.backgroundColor).toBe("");
    expect(screen.getByText("色付き")).toBeTruthy();
    expect(mark).toBeTruthy();
    expect(mark.style.outlineColor).toBe("var(--explanation-mark-change-ring)");
    expect(mark.style.outlineColor).not.toBe(shell.style.backgroundColor);
  });

  // feature: EDIT-24
  it("speechBubbleChrome_editTextareaKeepsFillAndTextColor", async () => {
    renderBubbles([styledBubble]);
    fireEvent.doubleClick(screen.getByText("色付き"));
    await waitFor(() => {
      expect(
        document.querySelector(".sidebar-bubble-textarea"),
      ).toBeTruthy();
    });
    const textarea = document.querySelector(
      ".sidebar-bubble-textarea",
    ) as HTMLTextAreaElement;
    expect(textarea.style.backgroundColor).toBe("");
    expect(textarea.style.color).toBe("rgb(17, 34, 51)");
    const shell = textarea.closest(".sidebar-bubble") as HTMLElement;
    expect(shell.style.backgroundColor).toBe("rgb(170, 187, 204)");
  });

  // feature: EDIT-24, MCP-01
  // spec: EDIT-24-VIS-HIDDEN-NO-DRAW
  it("sidebarBubbleChrome_drawsNothingWhenBubblesHidden", () => {
    renderBubbles([styledBubble], { bubblesHidden: true });
    expect(document.querySelector(".sidebar-bubble")).toBeNull();
    expect(document.querySelector(".sidebar-bubbles-tails")).toBeNull();
  });

  // feature: EDIT-24
  // spec: EDIT-24-VIS-SHOW-RESTORES-COLLAPSE
  it("speechBubbleChrome_showsSavedCollapseAfterBubblesShownAgain", () => {
    const { rerender } = renderBubbles([styledBubble], {
      collapsedBubbleIds: new Set([BUBBLE_A]),
      bubblesHidden: true,
    });
    expect(document.querySelector(".sidebar-bubble-collapsed-marker")).toBeNull();
    const stickyAfterShow = { hiddenIndexes: [], draws: [], clipTop: 0 };
    rerender(
      <>
        <SidebarBubbles
          bubbles={[styledBubble]}
          rows={rows}
          scrollY={0}
          viewportHeight={200}
          rowHeight={24}
          sticky={stickyAfterShow}
          sidebarWidth={200}
          uiScale={1}
          rowRetargetCandidates={visibleRowRetargetCandidates({
            rows,
            scrollY: 0,
            viewportHeight: 200,
            rowHeight: 24,
            hiddenIndexes: stickyAfterShow.hiddenIndexes,
            stickyDraws: stickyAfterShow.draws,
            sidebarWidth: 200,
            scale: 1,
          })}
          canEditDocument
          onCommitBubbleText={() => undefined}
          onCommitBubbleMove={() => undefined}
          onCommitBubbleRetarget={() => undefined}
          onCommitBubbleWidth={() => undefined}
          onDeleteBubble={() => undefined}
          onBubbleContextMenu={() => undefined}
          selectedBubbleId={BUBBLE_A}
          onSelectedBubbleIdChange={() => undefined}
          onWheel={vi.fn()}
          collapsedBubbleIds={new Set([BUBBLE_A])}
          onToggleSpeechBubbleCollapsed={() => undefined}
          bubblesHidden={false}
        />
      </>,
    );
    expect(
      document.querySelector(".sidebar-bubble-collapsed-marker"),
    ).not.toBeNull();
  });

  // feature: EDIT-24
  it("speechBubbleChrome_collapsedMarkerUsesFillAndTextColor", () => {
    renderBubbles([styledBubble], { collapsedBubbleIds: new Set([BUBBLE_A]) });
    const marker = document.querySelector(
      ".sidebar-bubble-collapsed-marker",
    ) as HTMLElement;
    expect(marker.style.backgroundColor).toBe("rgb(170, 187, 204)");
    expect(marker.style.color).toBe("rgb(17, 34, 51)");
    expect(marker.textContent).toBe("+");
  });

  // feature: EDIT-24
  // spec: EDIT-24-MENU-TOGGLE-NO-SELECT
  it("speechBubbleChrome_collapsedMarkerContextMenuOpensMenuWithoutSelecting", () => {
    const onSelectedBubbleIdChange = vi.fn();
    const onBubbleContextMenu = vi.fn();
    const rowRetargetCandidates = visibleRowRetargetCandidates({
      rows,
      scrollY: 0,
      viewportHeight: 200,
      rowHeight: 24,
      hiddenIndexes: [],
      stickyDraws: [],
      sidebarWidth: 200,
      scale: 1,
    });
    render(
      <SidebarBubbles
        bubbles={[styledBubble]}
        rows={rows}
        scrollY={0}
        viewportHeight={200}
        rowHeight={24}
        sticky={{ hiddenIndexes: [], draws: [], clipTop: 0 }}
        sidebarWidth={200}
        uiScale={1}
        rowRetargetCandidates={rowRetargetCandidates}
        canEditDocument
        onCommitBubbleText={() => undefined}
        onCommitBubbleMove={() => undefined}
        onCommitBubbleRetarget={() => undefined}
        onCommitBubbleWidth={() => undefined}
        onDeleteBubble={() => undefined}
        onBubbleContextMenu={onBubbleContextMenu}
        selectedBubbleId={null}
        onSelectedBubbleIdChange={onSelectedBubbleIdChange}
        onWheel={vi.fn()}
        collapsedBubbleIds={new Set([BUBBLE_A])}
        onToggleSpeechBubbleCollapsed={() => undefined}
      />,
    );
    const marker = document.querySelector(
      ".sidebar-bubble-collapsed-marker",
    ) as HTMLElement;
    fireEvent.contextMenu(marker, { clientX: 40, clientY: 50 });
    expect(onSelectedBubbleIdChange).not.toHaveBeenCalled();
    expect(onBubbleContextMenu).toHaveBeenCalledTimes(1);
    expect(onBubbleContextMenu).toHaveBeenCalledWith(BUBBLE_A, 40, 50);
  });

  // feature: EDIT-24
  // spec: EDIT-24-STYLE-CHROME
  it("speechBubbleChrome_appliesBoldAndFontSize", () => {
    const boldLarge: SpeechBubble = {
      ...styledBubble,
      bold: true,
      fontSize: "lg",
      text: "大きい太字",
    };
    renderBubbles([boldLarge]);
    const body = document.querySelector(".sidebar-bubble-body") as HTMLElement;
    expect(body.style.fontWeight).toBe("700");
    expect(body.style.fontSize).toBe("calc(16px)");
  });

  // feature: EDIT-24, VIEW-16
  // spec: VIEW-16-STYLE-DURING-EXPLAIN
  it("sidebarBubbleChrome_appliesBoldAndFontSizeDuringExplanation", () => {
    const boldLarge: SpeechBubble = {
      ...styledBubble,
      bold: true,
      fontSize: "lg",
      text: "説明中も太字",
    };
    const geo = buildBubbleExplanationGeometry([boldLarge]);
    renderBubbles([boldLarge], {
      extra: (
        <TimelineExplanationBalloons
          balloons={geo.bodyBalloons}
          bubbleFrames={geo.bodyBubbleFrames}
        />
      ),
    });
    const body = document.querySelector(".sidebar-bubble-body") as HTMLElement;
    const mark = document.querySelector(
      "[data-explanation-bubble-mark]",
    ) as HTMLElement;
    expect(mark).toBeTruthy();
    expect(body.style.fontWeight).toBe("700");
    expect(body.style.fontSize).toBe("calc(16px)");
    expect(screen.getByText("説明中も太字")).toBeTruthy();
  });

  // feature: EDIT-24, SET-01
  it("speechBubbleChrome_scalesFontSizeWithUiScale", () => {
    const large: SpeechBubble = {
      ...styledBubble,
      fontSize: "lg",
      text: "拡大",
    };
    renderBubbles([large], { uiScale: 2 });
    const body = document.querySelector(".sidebar-bubble-body") as HTMLElement;
    expect(body.style.fontSize).toBe("calc(32px)");
  });

  // feature: EDIT-24
  it("speechBubbleChrome_editTextareaKeepsBoldAndFontSize", async () => {
    const boldLarge: SpeechBubble = {
      ...styledBubble,
      bold: true,
      fontSize: "sm",
      text: "小太字",
    };
    renderBubbles([boldLarge]);
    fireEvent.doubleClick(screen.getByText("小太字"));
    await waitFor(() => {
      expect(
        document.querySelector(".sidebar-bubble-textarea"),
      ).toBeTruthy();
    });
    const textarea = document.querySelector(
      ".sidebar-bubble-textarea",
    ) as HTMLTextAreaElement;
    expect(textarea.style.fontWeight).toBe("700");
    expect(textarea.style.fontSize).toBe("calc(10px)");
  });

  // feature: EDIT-24
  it("speechBubbleChrome_showsRetargetHandleWhenSelected", () => {
    renderBubbles([styledBubble]);
    expect(
      document.querySelector(".sidebar-bubble-retarget-handle"),
    ).not.toBeNull();
  });

  // feature: EDIT-24
  it("speechBubbleChrome_hidesHandleWhenBubblesHidden", () => {
    renderBubbles([styledBubble], { bubblesHidden: true });
    expect(document.querySelector(".sidebar-bubble-retarget-handle")).toBeNull();
    expect(
      document.querySelectorAll(".sidebar-bubble-retarget-candidate"),
    ).toHaveLength(0);
  });

  // feature: EDIT-24, SET-01
  it("speechBubbleChrome_handleScalesWithUiScale", () => {
    renderBubbles([styledBubble], { uiScale: 2 });
    const handle = document.querySelector(
      ".sidebar-bubble-retarget-handle",
    ) as HTMLElement;
    expect(handle.style.width).toBe("20px");
    expect(handle.style.height).toBe("20px");
  });

  // feature: EDIT-24
  it("speechBubbleChrome_showsRetargetHandleOnCollapsedMarker", () => {
    renderBubbles([styledBubble], { collapsedBubbleIds: new Set([BUBBLE_A]) });
    expect(
      document.querySelector(".sidebar-bubble-retarget-handle"),
    ).not.toBeNull();
    expect(document.querySelector(".sidebar-bubble-body")).toBeNull();
    expect(document.querySelector(".sidebar-bubble-tail-hit")).toBeNull();
    const retargetHit = document.querySelector(
      ".sidebar-bubble-retarget-hit",
    ) as HTMLElement;
    expect(Number.parseFloat(retargetHit.style.width)).toBe(24);
    expect(Number.parseFloat(retargetHit.style.height)).toBe(24);
  });

  // feature: EDIT-24, MCP-01
  // spec: EDIT-24-RET-PNG-OMIT
  it("sidebarBubbleChrome_retargetChromeOmittedFromMcpPng", () => {
    renderBubbles([styledBubble]);
    const handle = document.querySelector(".sidebar-bubble-retarget-handle");
    expect(handle).not.toBeNull();
    expect(shouldCaptureNodeForMcp(handle)).toBe(false);
  });

  // feature: EDIT-24
  // spec: EDIT-24-STYLE-CHROME
  it("speechBubbleChrome_collapsedMarkerIgnoresBoldAndSize", () => {
    const boldLarge: SpeechBubble = {
      ...styledBubble,
      bold: true,
      fontSize: "lg",
    };
    renderBubbles([boldLarge], { collapsedBubbleIds: new Set([BUBBLE_A]) });
    const marker = document.querySelector(
      ".sidebar-bubble-collapsed-marker",
    ) as HTMLElement;
    expect(marker.style.fontWeight).not.toBe("700");
    expect(marker.style.fontSize).not.toBe("calc(16px)");
  });


  // feature: EDIT-24
  // spec: EDIT-24-RET-ROW-EAST
  it("speechBubbleChrome_retargetDrag_placesCandidateAtEastEdgeMidpoint", async () => {
    const rowViewportTop = 48;
    const rowHeight = 24;
    const candidateSize = 8;
    const eastEdgeMidpointX = 0;
    const eastEdgeMidpointY = rowViewportTop + rowHeight / 2;
    const visibleRows = [
      makeTaskRow(TASK_A, 0),
      makeTaskRow(TASK_C, rowViewportTop),
    ];
    renderBubbles([styledBubble], { rows: visibleRows });
    await beginRetargetDrag();
    const candidate = document.querySelector(
      `.sidebar-bubble-retarget-candidate[data-retarget-row-id="${TASK_C}"]`,
    ) as HTMLElement;
    expect(candidate).not.toBeNull();
    expect(Number.parseFloat(candidate.style.left)).toBe(
      eastEdgeMidpointX - candidateSize / 2,
    );
    expect(Number.parseFloat(candidate.style.top)).toBe(
      eastEdgeMidpointY - candidateSize / 2,
    );
    expect(candidate.style.width).toBe("8px");
    expect(candidate.style.height).toBe("8px");
    const center = retargetCandidateOverlayCenter(TASK_C);
    expect(center.x).toBeCloseTo(eastEdgeMidpointX, 5);
    expect(center.y).toBeCloseTo(eastEdgeMidpointY, 5);
  });

  // feature: EDIT-24, SET-01
  it("speechBubbleChrome_retargetScalesHandleCandidateAndSnapRadiusAtUiScale2", async () => {
    const onCommitBubbleRetarget = vi.fn();
    const visibleRows = [makeTaskRow(TASK_A, 0), makeTaskRow(TASK_C, 48)];
    renderBubbles([styledBubble], {
      rows: visibleRows,
      uiScale: 2,
      onCommitBubbleRetarget,
    });
    const handle = document.querySelector(
      ".sidebar-bubble-retarget-handle",
    ) as HTMLElement;
    expect(handle.style.width).toBe("20px");
    expect(handle.style.height).toBe("20px");
    await beginRetargetDrag(11);
    const candidate = document.querySelector(
      `.sidebar-bubble-retarget-candidate[data-retarget-row-id="${TASK_C}"]`,
    ) as HTMLElement;
    expect(candidate.style.width).toBe("16px");
    expect(candidate.style.height).toBe("16px");
    const target = retargetCandidateOverlayCenter(TASK_C);
    const radius = bubbleRetargetSnapRadius(2);
    expect(radius).toBe(24);
    fireEvent.pointerMove(document, {
      clientX: target.x + radius - 1,
      clientY: target.y,
      buttons: 1,
      pointerId: 11,
    });
    expect(candidate.classList.contains("active")).toBe(true);
    fireEvent.pointerUp(document, {
      clientX: target.x + radius - 1,
      clientY: target.y,
      buttons: 0,
      pointerId: 11,
    });
    expect(onCommitBubbleRetarget).toHaveBeenCalledTimes(1);

    onCommitBubbleRetarget.mockClear();
    await beginRetargetDrag(12);
    const outsideClientX = target.x + radius + 8;
    fireEvent.pointerMove(document, {
      clientX: outsideClientX,
      clientY: target.y,
      buttons: 1,
      pointerId: 12,
    });
    await waitFor(() => {
      const outsideCandidate = document.querySelector(
        `.sidebar-bubble-retarget-candidate[data-retarget-row-id="${TASK_C}"]`,
      );
      expect(outsideCandidate?.classList.contains("active")).toBe(false);
    });
    fireEvent.pointerUp(document, {
      clientX: outsideClientX,
      clientY: target.y,
      buttons: 0,
      pointerId: 12,
    });
    expect(onCommitBubbleRetarget).not.toHaveBeenCalled();
  });

  // feature: EDIT-24
  // spec: EDIT-24-RET-HANDLE-PREVIEW
  it("sidebarBubbleChrome_retargetPreview_followsPointerAndSnapsToCandidateCenter", async () => {
    const rowViewportTop = 48;
    const visibleRows = [
      makeTaskRow(TASK_A, 0),
      makeTaskRow(TASK_C, rowViewportTop),
    ];
    renderBubbles([styledBubble], { rows: visibleRows });
    const tailHit = document.querySelector(
      ".sidebar-bubble-tail-hit",
    ) as SVGElement;
    expect(tailHit).not.toBeNull();
    fireEvent.pointerDown(tailHit, {
      buttons: 1,
      button: 0,
      pointerId: 39,
      clientX: 4,
      clientY: 4,
    });
    fireEvent.pointerMove(document, {
      pointerId: 39,
      clientX: 4,
      clientY: 4,
      buttons: 1,
    });
    const preview = document.querySelector(
      ".sidebar-bubble-tail-preview",
    ) as SVGLineElement;
    expect(preview.getAttribute("x1")).toBe("4");
    expect(preview.getAttribute("y1")).toBe("4");
    await waitFor(() => {
      expect(
        document.querySelector(
          `.sidebar-bubble-retarget-candidate[data-retarget-row-id="${TASK_C}"]`,
        ),
      ).not.toBeNull();
    });
    const candidate = document.querySelector(
      `.sidebar-bubble-retarget-candidate[data-retarget-row-id="${TASK_C}"]`,
    ) as HTMLElement;
    const candLeft = Number.parseFloat(candidate.style.left);
    const candTop = Number.parseFloat(candidate.style.top);
    const candWidth = Number.parseFloat(candidate.style.width);
    const candHeight = Number.parseFloat(candidate.style.height);
    const snapX = candLeft + candWidth / 2;
    const snapY = candTop + candHeight / 2;
    const snapXi = Math.round(snapX);
    const snapYi = Math.round(snapY);
    const overlay = document.querySelector(
      ".sidebar-bubbles-overlay",
    ) as HTMLElement;
    const overlayRect = overlay.getBoundingClientRect();
    const offsetPx = 6;
    const followX = snapX + offsetPx;
    const followY = snapY;
    const offsetClientX = overlayRect.left + followX;
    const offsetClientY = overlayRect.top + followY;
    expect(offsetClientX - overlayRect.left).not.toBe(snapXi);
    expect(offsetClientY - overlayRect.top).toBe(snapYi);
    fireEvent.pointerMove(document, {
      pointerId: 39,
      clientX: offsetClientX,
      clientY: offsetClientY,
      buttons: 1,
    });
    expect(preview.getAttribute("x1")).toBe(String(snapXi));
    expect(preview.getAttribute("y1")).toBe(String(snapYi));
    expect(candidate.classList.contains("active")).toBe(true);
    expect(screen.getByText("色付き")).toBeTruthy();
  });

  // feature: EDIT-24, SET-01
  it("speechBubbleChrome_retargetHitIs24AtScale1And48AtScale2", async () => {
    const onCommitBubbleRetarget = vi.fn();
    renderBubbles([styledBubble], { onCommitBubbleRetarget });
    const hit = document.querySelector(
      ".sidebar-bubble-retarget-hit",
    ) as HTMLElement;
    expect(hit).not.toBeNull();
    expect(Number.parseFloat(hit.style.width)).toBe(24);
    expect(Number.parseFloat(hit.style.height)).toBe(24);
    const handle = document.querySelector(
      ".sidebar-bubble-retarget-handle",
    ) as HTMLElement;
    expect(Number.parseFloat(handle.style.width)).toBe(10);
    expect(Number.parseFloat(handle.style.height)).toBe(10);
    const tailHit = document.querySelector(
      ".sidebar-bubble-tail-hit",
    ) as SVGElement;
    expect(tailHit.getAttribute("stroke-width")).toBe("12");
    fireEvent.pointerDown(tailHit, {
      buttons: 1,
      button: 0,
      pointerId: 40,
      clientX: 4,
      clientY: 4,
    });
    fireEvent.pointerMove(document, {
      pointerId: 40,
      clientX: 4,
      clientY: 4,
      buttons: 1,
    });
    const preview = document.querySelector(
      ".sidebar-bubble-tail-preview",
    ) as SVGLineElement;
    expect(preview.getAttribute("x1")).toBe("4");
    expect(preview.getAttribute("y1")).toBe("4");
    expect(onCommitBubbleRetarget).not.toHaveBeenCalled();

    cleanup();
    onCommitBubbleRetarget.mockClear();
    renderBubbles([styledBubble], { uiScale: 2, onCommitBubbleRetarget });
    const hit2 = document.querySelector(
      ".sidebar-bubble-retarget-hit",
    ) as HTMLElement;
    expect(Number.parseFloat(hit2.style.width)).toBe(48);
    expect(Number.parseFloat(hit2.style.height)).toBe(48);
    const handle2 = document.querySelector(
      ".sidebar-bubble-retarget-handle",
    ) as HTMLElement;
    expect(Number.parseFloat(handle2.style.width)).toBe(20);
    expect(Number.parseFloat(handle2.style.height)).toBe(20);
    const tailHit2 = document.querySelector(
      ".sidebar-bubble-tail-hit",
    ) as SVGElement;
    expect(tailHit2.getAttribute("stroke-width")).toBe("24");
    fireEvent.pointerDown(tailHit2, {
      buttons: 1,
      button: 0,
      pointerId: 41,
      clientX: 4,
      clientY: 4,
    });
    fireEvent.pointerMove(document, {
      pointerId: 41,
      clientX: 4,
      clientY: 4,
      buttons: 1,
    });
    const preview2 = document.querySelector(
      ".sidebar-bubble-tail-preview",
    ) as SVGLineElement;
    expect(preview2.getAttribute("x1")).toBe("4");
    expect(preview2.getAttribute("y1")).toBe("4");
    expect(onCommitBubbleRetarget).not.toHaveBeenCalled();
  });

  // feature: EDIT-24, MCP-01
  // spec: EDIT-24-RET-PNG-OMIT
  it("speechBubbleChrome_retargetCandidatesOmittedFromMcpPngDuringDrag", async () => {
    const visibleRows = [makeTaskRow(TASK_A, 0), makeTaskRow(TASK_C, 48)];
    renderBubbles([styledBubble], { rows: visibleRows });
    const handle = document.querySelector(".sidebar-bubble-retarget-handle");
    expect(handle).not.toBeNull();
    expect(shouldCaptureNodeForMcp(handle)).toBe(false);
    await beginRetargetDrag(13);
    const candidates = document.querySelectorAll(
      ".sidebar-bubble-retarget-candidate",
    );
    expect(candidates.length).toBeGreaterThan(0);
    for (const candidate of candidates) {
      expect(shouldCaptureNodeForMcp(candidate)).toBe(false);
    }
  });

  // feature: EDIT-24
  it("speechBubbleChrome_collapsedRetargetHandleAlignsWithAttachPoint", () => {
    renderBubbles([styledBubble], { collapsedBubbleIds: new Set([BUBBLE_A]) });
    const layout = layoutSidebarBubblePaint({
      bubble: styledBubble,
      rows,
      scrollY: 0,
      viewportHeight: 200,
      rowHeight: 24,
      hiddenIndexes: [],
      stickyDraws: [],
      sidebarWidth: 200,
      scale: 1,
      measuredHeight: 32,
    });
    expect(layout).not.toBeNull();
    const handle = document.querySelector(
      ".sidebar-bubble-retarget-handle",
    ) as HTMLElement;
    expect(
      Number.parseFloat(handle.style.left) + Number.parseFloat(handle.style.width) / 2,
    ).toBeCloseTo(layout!.anchorPoint.x, 5);
    expect(
      Number.parseFloat(handle.style.top) + Number.parseFloat(handle.style.height) / 2,
    ).toBeCloseTo(layout!.anchorPoint.y, 5);
  });

  // feature: EDIT-24
  // spec: EDIT-24-EDIT-HIDE-HANDLE
  it("speechBubbleChrome_hidesRetargetHandleWhileEditingText", async () => {
    renderBubbles([styledBubble]);
    expect(document.querySelector(".sidebar-bubble-retarget-handle")).not.toBeNull();
    fireEvent.doubleClick(screen.getByText("色付き"));
    await waitFor(() => {
      expect(document.querySelector(".sidebar-bubble-textarea")).not.toBeNull();
    });
    expect(document.querySelector(".sidebar-bubble-retarget-handle")).toBeNull();
  });

  // feature: EDIT-24
  it("speechBubbleChrome_hidesRetargetHandleInLinkMode", () => {
    renderBubbles([styledBubble], { linkMode: true });
    expect(document.querySelector(".sidebar-bubble-retarget-handle")).toBeNull();
  });

  const BUBBLE_CHAIN_CHILD = "a1000003-0000-4000-8000-000000000003";

  function childBubbleOnParent(
    overrides: Partial<SpeechBubble> = {},
  ): SpeechBubble {
    return {
      id: BUBBLE_CHAIN_CHILD,
      target: { kind: "bubble", id: BUBBLE_A },
      attach: { side: "top" as const, ratio: 0.5 },
      dx: 6,
      dy: -12,
      width: 120,
      text: "子DOM",
      ...overrides,
    };
  }

  // feature: EDIT-24, NAV-04
  // spec: EDIT-24-CHILD-HIDE-WITH-PARENT
  it("sidebarBubbleChrome_childHiddenWhenParentCollapsed", () => {
    const child = childBubbleOnParent();
    renderBubbles([styledBubble, child], {
      collapsedBubbleIds: new Set([BUBBLE_A]),
    });
    expect(
      document.querySelector(
        `.sidebar-bubble[data-bubble-id="${BUBBLE_CHAIN_CHILD}"]`,
      ),
    ).toBeNull();
    expect(
      document.querySelector(
        `[data-bubble-id="${BUBBLE_A}"].sidebar-bubble-collapsed-marker`,
      ),
    ).not.toBeNull();
  });

  // feature: EDIT-24
  // spec: EDIT-24-CHILD-HIDE-WITH-PARENT
  it("speechBubbleChrome_childHiddenWhenBubblesHidden", () => {
    const child = childBubbleOnParent();
    renderBubbles([styledBubble, child], { bubblesHidden: true });
    expect(document.querySelector(".sidebar-bubble")).toBeNull();
  });

  // feature: EDIT-24, NAV-04
  it("speechBubbleChrome_childHiddenWhenParentRowCollapsed", () => {
    const parentOnHiddenRow: SpeechBubble = {
      ...styledBubble,
      target: { kind: "row", id: TASK_B },
      text: "親行畳み",
    };
    const child = childBubbleOnParent({
      target: { kind: "bubble", id: BUBBLE_A },
    });
    const visibleRowsCollapsed = visibleRowsWithCollapsedMiddleCategory();
    expect(taskIdsInVisibleRows(visibleRowsCollapsed)).not.toContain(TASK_B);
    renderBubbles([parentOnHiddenRow, child], { rows: visibleRowsCollapsed });
    expect(document.querySelectorAll(".sidebar-bubble")).toHaveLength(0);
  });

  // feature: EDIT-24, FILTER
  // spec: EDIT-24-CHILD-HIDE-WITH-PARENT
  it("speechBubbleChrome_childHiddenWhenParentRowFilteredOut", () => {
    const parentTask = "e1000001-0000-4000-8000-000000000010";
    const otherTask = "e1000001-0000-4000-8000-000000000011";
    const categories: Category[] = [
      {
        id: "cat-filter",
        name: "F",
        groups: [
          {
            id: "grp-filter",
            name: "G",
            tasks: [
              makeScheduleTask(parentTask, "Alpha"),
              makeScheduleTask(otherTask, "Beta"),
            ],
          },
        ],
      },
    ];
    const filteredRows = computeVisibleRows(
      categories,
      { ...chromeScheduleFilters, search: "Beta" },
      new Set(),
      "2026-04-01",
      null,
    );
    expect(
      filteredRows.some(
        (row) => row.type === "task" && row.task.id === parentTask,
      ),
    ).toBe(false);
    const parent: SpeechBubble = {
      id: BUBBLE_A,
      target: { kind: "row", id: parentTask },
      attach: { side: "right" as const, ratio: 0.5 },
      dx: 12,
      dy: -40,
      width: 160,
      text: "親絞り込み",
    };
    const child: SpeechBubble = {
      id: BUBBLE_CHAIN_CHILD,
      target: { kind: "bubble", id: BUBBLE_A },
      attach: { side: "left" as const, ratio: 0.5 },
      dx: 0,
      dy: 0,
      width: 100,
      text: "子絞り込み",
    };
    renderBubbles([parent, child], { rows: filteredRows });
    expect(document.querySelectorAll(".sidebar-bubble")).toHaveLength(0);
  });

  // feature: EDIT-24, SET-01
  it("speechBubbleChrome_childBoxMatchesLayoutAtUiScale2", () => {
    const child = childBubbleOnParent();
    const visibleRows = [makeTaskRow(TASK_A, 0)];
    renderBubbles([styledBubble, child], { rows: visibleRows, uiScale: 2 });
    const env = sidebarBubbleLayoutEnvForVisibleRows(visibleRows, { scale: 2 });
    const paints = layoutVisibleSidebarBubblePaints(
      [styledBubble, child],
      env,
    );
    const paintedChild = paints.get(BUBBLE_CHAIN_CHILD);
    if (paintedChild == null) throw new Error("child paint missing");
    const node = document.querySelector(
      `.sidebar-bubble[data-bubble-id="${BUBBLE_CHAIN_CHILD}"]`,
    ) as HTMLElement;
    expect(Number.parseFloat(node.style.left)).toBeCloseTo(
      paintedChild.box.left,
      1,
    );
    expect(Number.parseFloat(node.style.top)).toBeCloseTo(
      paintedChild.box.top,
      1,
    );
    expect(
      (paintedChild.box.left - paintedChild.anchorPoint.x) / 2,
    ).toBeCloseTo(6, 5);
    expect(
      (paintedChild.box.top - paintedChild.anchorPoint.y) / 2,
    ).toBeCloseTo(-12, 5);
  });

  // feature: EDIT-24
  // spec: EDIT-24-RET-BUBBLE-TARGET
  it("sidebarBubbleChrome_retargetDropOnBubbleMidpointCommitsRatioHalf", async () => {
    const onCommitBubbleRetarget = vi.fn();
    const targetBubble: SpeechBubble = {
      id: "a1000002-0000-4000-8000-000000000002",
      target: { kind: "row", id: TASK_C },
      attach: { side: "right" as const, ratio: 0.5 },
      dx: 12,
      dy: -24,
      width: 140,
      text: "付け先",
    };
    const visibleRows = [makeTaskRow(TASK_A, 0), makeTaskRow(TASK_C, 48)];
    renderBubbles([styledBubble, targetBubble], {
      rows: visibleRows,
      onCommitBubbleRetarget,
    });
    const movedBubble = document.querySelector(
      `[data-bubble-id="${BUBBLE_A}"]`,
    ) as HTMLElement;
    const leftBefore = movedBubble.style.left;
    const topBefore = movedBubble.style.top;
    await beginRetargetDrag(30);
    const box = bubbleBoxInOverlay(targetBubble.id);
    const overlay = document.querySelector(".sidebar-bubbles-overlay");
    if (!(overlay instanceof HTMLElement)) {
      throw new Error("sidebar bubbles overlay missing");
    }
    const overlayRect = overlay.getBoundingClientRect();
    const localTopX = box.left + box.width / 2;
    const localTopY = box.top;
    fireEvent.pointerMove(document, {
      clientX: overlayRect.left + localTopX,
      clientY: overlayRect.top + localTopY,
      buttons: 1,
      pointerId: 30,
    });
    await waitFor(() => {
      const candidate = document.querySelector(
        `.sidebar-bubble-retarget-candidate[data-retarget-bubble-id="${targetBubble.id}"][data-retarget-side="top"]`,
      );
      expect(candidate?.classList.contains("active")).toBe(true);
    });
    const drop = retargetBubbleCandidateClientCenter(targetBubble.id, "top");
    fireEvent.pointerUp(document, {
      clientX: drop.x,
      clientY: drop.y,
      buttons: 0,
      pointerId: 30,
    });
    expect(onCommitBubbleRetarget).toHaveBeenCalledTimes(1);
    const [, target, attach] = onCommitBubbleRetarget.mock.calls[0] as [
      string,
      SpeechBubble["target"],
      SpeechBubble["attach"],
    ];
    expect(target).toEqual({ kind: "bubble", id: targetBubble.id });
    expect(attach).toEqual({ side: "top", ratio: 0.5 });
    expect(movedBubble.style.left).toBe(leftBefore);
    expect(movedBubble.style.top).toBe(topBefore);
  });

  // feature: EDIT-24, MCP-01
  it("speechBubbleChrome_childBubbleBodyIncludedForMcpPng", () => {
    const BUBBLE_CHILD = "a1000003-0000-4000-8000-000000000003";
    const childBubble: SpeechBubble = {
      id: BUBBLE_CHILD,
      target: { kind: "bubble", id: BUBBLE_A },
      attach: { side: "left" as const, ratio: 0.5 },
      dx: 6,
      dy: -12,
      width: 120,
      text: "子PNG",
    };
    const visibleRows = [makeTaskRow(TASK_A, 0)];
    renderBubbles([styledBubble, childBubble], { rows: visibleRows });
    const childRoot = document.querySelector(
      `.sidebar-bubble[data-bubble-id="${BUBBLE_CHILD}"]`,
    );
    expect(childRoot).not.toBeNull();
    const body = childRoot?.querySelector(".sidebar-bubble-body");
    const tail = childRoot?.querySelector("svg");
    expect(shouldCaptureNodeForMcp(body)).toBe(true);
    expect(shouldCaptureNodeForMcp(tail)).toBe(true);
  });

  // feature: EDIT-24
  it("speechBubbleChrome_bubbleMidpointCandidatesAtEdgeCenters", async () => {
    const BUBBLE_B = "a1000002-0000-4000-8000-000000000002";
    const bubbleB: SpeechBubble = {
      id: BUBBLE_B,
      target: { kind: "row", id: TASK_C },
      attach: { side: "right" as const, ratio: 0.5 },
      dx: 12,
      dy: -24,
      width: 140,
      text: "付け先",
    };
    const visibleRows = [makeTaskRow(TASK_A, 0), makeTaskRow(TASK_C, 48)];
    renderBubbles([styledBubble, bubbleB], { rows: visibleRows });
    await beginRetargetDrag(21);
    const targetBubble = document.querySelector(
      `.sidebar-bubble[data-bubble-id="${BUBBLE_B}"]`,
    ) as HTMLElement;
    const clientBox = targetBubble.getBoundingClientRect();
    fireEvent.pointerMove(document, {
      clientX: clientBox.left + clientBox.width / 2,
      clientY: clientBox.top + clientBox.height / 2,
      buttons: 1,
      pointerId: 21,
    });
    const box = bubbleBoxInOverlay(BUBBLE_B);
    await waitFor(() => {
      expect(
        document.querySelectorAll(
          `.sidebar-bubble-retarget-candidate[data-retarget-bubble-id="${BUBBLE_B}"]`,
        ).length,
      ).toBe(4);
    });
    const sideExpectations = [
      { side: "top", x: box.left + box.width / 2, y: box.top },
      { side: "right", x: box.left + box.width, y: box.top + box.height / 2 },
      { side: "bottom", x: box.left + box.width / 2, y: box.top + box.height },
      { side: "left", x: box.left, y: box.top + box.height / 2 },
    ] as const;
    for (const expected of sideExpectations) {
      const center = retargetBubbleCandidateOverlayCenter(
        BUBBLE_B,
        expected.side,
      );
      expect(center.x).toBeCloseTo(expected.x, 5);
      expect(center.y).toBeCloseTo(expected.y, 5);
    }
  });

  // feature: EDIT-24
  it("speechBubbleChrome_showsFourMidpointsWhileNearBubble", async () => {
    const BUBBLE_B = "a1000002-0000-4000-8000-000000000002";
    const bubbleB: SpeechBubble = {
      id: BUBBLE_B,
      target: { kind: "row", id: TASK_C },
      attach: { side: "right" as const, ratio: 0.5 },
      dx: 12,
      dy: -24,
      width: 140,
      text: "付け先",
    };
    const visibleRows = [makeTaskRow(TASK_A, 0), makeTaskRow(TASK_C, 48)];
    renderBubbles([styledBubble, bubbleB], { rows: visibleRows });
    await beginRetargetDrag(20);
    const targetBubble = document.querySelector(
      `.sidebar-bubble[data-bubble-id="${BUBBLE_B}"]`,
    ) as HTMLElement;
    const rect = targetBubble.getBoundingClientRect();
    fireEvent.pointerMove(document, {
      clientX: rect.left + rect.width / 2,
      clientY: rect.top + rect.height / 2,
      buttons: 1,
      pointerId: 20,
    });
    await waitFor(() => {
      expect(
        document.querySelectorAll(
          `.sidebar-bubble-retarget-candidate[data-retarget-bubble-id="${BUBBLE_B}"]`,
        ).length,
      ).toBe(4);
    });
  });

  // feature: EDIT-24
  it("speechBubbleChrome_retargetDragClearsWindowSelection", async () => {
    renderBubbles([styledBubble]);
    const start = retargetHandleOverlayCenter();
    const handle = document.querySelector(
      ".sidebar-bubble-retarget-handle",
    ) as HTMLElement;
    fireEvent.pointerDown(handle, {
      buttons: 1,
      clientX: start.x,
      clientY: start.y,
      button: 0,
      pointerId: 40,
    });
    await waitFor(() =>
      expect(document.querySelector(".sidebar-bubble-retarget-candidate")).not.toBeNull(),
    );
    fireEvent.pointerMove(document, {
      clientX: start.x + 20,
      clientY: start.y + 10,
      buttons: 1,
      pointerId: 40,
    });
    fireEvent.pointerUp(document, {
      clientX: start.x + 20,
      clientY: start.y + 10,
      button: 0,
      pointerId: 40,
    });
    expect(window.getSelection()?.toString()).toBe("");
    expect(window.getSelection()?.rangeCount).toBe(0);
  });

  // feature: EDIT-24
  it("speechBubbleChrome_editorKeepsTextSelection", async () => {
    renderBubbles([styledBubble]);
    fireEvent.doubleClick(screen.getByText("色付き"));
    await waitFor(() => {
      expect(document.querySelector(".sidebar-bubble-textarea")).toBeTruthy();
    });
    const textarea = document.querySelector(
      ".sidebar-bubble-textarea",
    ) as HTMLTextAreaElement;
    textarea.focus();
    textarea.setSelectionRange(0, 2);
    expect(textarea.selectionStart).toBe(0);
    expect(textarea.selectionEnd).toBe(2);
    expect(
      textarea.value.slice(textarea.selectionStart, textarea.selectionEnd),
    ).toBe("色付");
  });
});

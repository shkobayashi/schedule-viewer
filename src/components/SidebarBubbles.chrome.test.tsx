// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { SidebarBubbles } from "./SidebarBubbles";
import { TimelineExplanationBalloons } from "./TimelineExplanationBalloons";
import { shouldCaptureNodeForMcp } from "../model/captureMainForMcp";
import { buildExplanationOverlayGeometry } from "../model/explainOverlayLayout";
import { parseDate } from "../model/dates";
import type { SpeechBubble, VisibleRow } from "../model/types";

const TASK_A = "e1000001-0000-4000-8000-000000000001";
const BUBBLE_A = "a1000001-0000-4000-8000-000000000001";

const rows: VisibleRow[] = [
  {
    type: "task",
    y: 0,
    task: {
      id: TASK_A,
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

function renderBubbles(
  bubbles: SpeechBubble[],
  collapsedBubbleIds?: ReadonlySet<string>,
  extra?: ReactNode,
  uiScale = 1,
  bubblesHidden = false,
) {
  return render(
    <>
      <SidebarBubbles
        bubbles={bubbles}
        rows={rows}
        scrollY={0}
        viewportHeight={200}
        rowHeight={24}
        sticky={{ hiddenIndexes: [], draws: [], clipTop: 0 }}
        sidebarWidth={200}
        uiScale={uiScale}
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
        collapsedBubbleIds={collapsedBubbleIds}
        onToggleSpeechBubbleCollapsed={() => undefined}
        bubblesHidden={bubblesHidden}
      />
      {extra}
    </>,
  );
}

describe("SidebarBubbles chrome", () => {
  it("speechBubbleChrome_appliesFillAndTextColor", () => {
    const geo = buildBubbleExplanationGeometry([styledBubble]);
    renderBubbles(
      [styledBubble],
      undefined,
      <TimelineExplanationBalloons
        balloons={geo.bodyBalloons}
        bubbleFrames={geo.bodyBubbleFrames}
      />,
    );
    const shell = document.querySelector(".sidebar-bubble") as HTMLElement;
    const body = document.querySelector(".sidebar-bubble-body") as HTMLElement;
    const mark = document.querySelector(
      "[data-explanation-bubble-mark]",
    ) as HTMLElement;
    expect(shell.style.color).toBe("rgb(17, 34, 51)");
    expect(body.style.backgroundColor).toBe("rgb(170, 187, 204)");
    expect(screen.getByText("色付き")).toBeTruthy();
    expect(mark).toBeTruthy();
    expect(mark.style.outlineColor).toBe("var(--explanation-mark-change-ring)");
    expect(mark.style.outlineColor).not.toBe(body.style.backgroundColor);
  });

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
    expect(textarea.style.backgroundColor).toBe("rgb(170, 187, 204)");
    expect(textarea.style.color).toBe("rgb(17, 34, 51)");
  });

  it("speechBubbleChrome_drawsNothingWhenBubblesHidden", () => {
    renderBubbles([styledBubble], undefined, undefined, 1, true);
    expect(document.querySelector(".sidebar-bubble")).toBeNull();
    expect(document.querySelector(".sidebar-bubbles-tails")).toBeNull();
  });

  it("speechBubbleChrome_showsSavedCollapseAfterBubblesShownAgain", () => {
    const { rerender } = renderBubbles(
      [styledBubble],
      new Set([BUBBLE_A]),
      undefined,
      1,
      true,
    );
    expect(document.querySelector(".sidebar-bubble-collapsed-marker")).toBeNull();
    rerender(
      <>
        <SidebarBubbles
          bubbles={[styledBubble]}
          rows={rows}
          scrollY={0}
          viewportHeight={200}
          rowHeight={24}
          sticky={{ hiddenIndexes: [], draws: [], clipTop: 0 }}
          sidebarWidth={200}
          uiScale={1}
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

  it("speechBubbleChrome_collapsedMarkerUsesFillAndTextColor", () => {
    renderBubbles([styledBubble], new Set([BUBBLE_A]));
    const marker = document.querySelector(
      ".sidebar-bubble-collapsed-marker",
    ) as HTMLElement;
    expect(marker.style.backgroundColor).toBe("rgb(170, 187, 204)");
    expect(marker.style.color).toBe("rgb(17, 34, 51)");
    expect(marker.textContent).toBe("+");
  });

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

  it("speechBubbleChrome_appliesBoldAndFontSizeDuringExplanation", () => {
    const boldLarge: SpeechBubble = {
      ...styledBubble,
      bold: true,
      fontSize: "lg",
      text: "説明中も太字",
    };
    const geo = buildBubbleExplanationGeometry([boldLarge]);
    renderBubbles(
      [boldLarge],
      undefined,
      <TimelineExplanationBalloons
        balloons={geo.bodyBalloons}
        bubbleFrames={geo.bodyBubbleFrames}
      />,
    );
    const body = document.querySelector(".sidebar-bubble-body") as HTMLElement;
    const mark = document.querySelector(
      "[data-explanation-bubble-mark]",
    ) as HTMLElement;
    expect(mark).toBeTruthy();
    expect(body.style.fontWeight).toBe("700");
    expect(body.style.fontSize).toBe("calc(16px)");
    expect(screen.getByText("説明中も太字")).toBeTruthy();
  });

  it("speechBubbleChrome_scalesFontSizeWithUiScale", () => {
    const large: SpeechBubble = {
      ...styledBubble,
      fontSize: "lg",
      text: "拡大",
    };
    renderBubbles([large], undefined, undefined, 2, false);
    const body = document.querySelector(".sidebar-bubble-body") as HTMLElement;
    expect(body.style.fontSize).toBe("calc(32px)");
  });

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

  it("speechBubbleChrome_showsRetargetHandleWhenSelected", () => {
    renderBubbles([styledBubble]);
    expect(
      document.querySelector(".sidebar-bubble-retarget-handle"),
    ).not.toBeNull();
  });

  it("speechBubbleChrome_hidesHandleWhenBubblesHidden", () => {
    renderBubbles([styledBubble], undefined, undefined, 1, true);
    expect(document.querySelector(".sidebar-bubble-retarget-handle")).toBeNull();
  });

  it("speechBubbleChrome_handleScalesWithUiScale", () => {
    renderBubbles([styledBubble], undefined, undefined, 2, false);
    const handle = document.querySelector(
      ".sidebar-bubble-retarget-handle",
    ) as HTMLElement;
    expect(handle.style.width).toBe("20px");
    expect(handle.style.height).toBe("20px");
  });

  it("speechBubbleChrome_showsRetargetHandleOnCollapsedMarker", () => {
    renderBubbles([styledBubble], new Set([BUBBLE_A]));
    expect(
      document.querySelector(".sidebar-bubble-retarget-handle"),
    ).not.toBeNull();
    expect(document.querySelector(".sidebar-bubble-body")).toBeNull();
  });

  it("speechBubbleChrome_retargetChromeOmittedFromMcpPng", () => {
    renderBubbles([styledBubble]);
    const handle = document.querySelector(".sidebar-bubble-retarget-handle");
    expect(handle).not.toBeNull();
    expect(shouldCaptureNodeForMcp(handle)).toBe(false);
  });

  it("speechBubbleChrome_collapsedMarkerIgnoresBoldAndSize", () => {
    const boldLarge: SpeechBubble = {
      ...styledBubble,
      bold: true,
      fontSize: "lg",
    };
    renderBubbles([boldLarge], new Set([BUBBLE_A]));
    const marker = document.querySelector(
      ".sidebar-bubble-collapsed-marker",
    ) as HTMLElement;
    expect(marker.style.fontWeight).not.toBe("700");
    expect(marker.style.fontSize).not.toBe("calc(16px)");
  });
});
// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { SidebarBubbles } from "../features/speech-bubble/components/SidebarBubbles";
import { TimelineExplanationBalloons } from "../features/explain/components/TimelineExplanationBalloons";
import { buildExplanationOverlayGeometry } from "../features/explain/model/explainOverlayLayout";
import { parseDate } from "../shared/date/dates";
import { visibleRowRetargetCandidates } from "../features/speech-bubble/model/bubbleLayout";
import type { SpeechBubble } from "../core/schedule/types";
import type { VisibleRow } from "../features/row/model/visibleRow";

const TASK_A = "e1000001-0000-4000-8000-000000000001";
const BUBBLE_A = "a1000001-0000-4000-8000-000000000001";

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

function renderBubblesWithExplanationMarks(bubbles: SpeechBubble[]) {
  const geo = buildBubbleExplanationGeometry(bubbles);
  const sticky = { hiddenIndexes: [], draws: [], clipTop: 0 };
  const rowRetargetCandidates = visibleRowRetargetCandidates({
    rows,
    scrollY: 0,
    viewportHeight: 200,
    rowHeight: 24,
    hiddenIndexes: sticky.hiddenIndexes,
    stickyDraws: sticky.draws,
    sidebarWidth: 200,
    scale: 1,
  });
  return render(
    <>
      <SidebarBubbles
        bubbles={bubbles}
        rows={rows}
        scrollY={0}
        viewportHeight={200}
        rowHeight={24}
        sticky={sticky}
        sidebarWidth={200}
        uiScale={1}
        rowRetargetCandidates={rowRetargetCandidates}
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
        onToggleSpeechBubbleCollapsed={() => undefined}
      />
      <TimelineExplanationBalloons
        balloons={geo.bodyBalloons}
        bubbleFrames={geo.bodyBubbleFrames}
      />
    </>,
  );
}

describe("SidebarBubbles explanation chrome", () => {
  // feature: EDIT-24, VIEW-16
  // spec: EDIT-24-STYLE-CHROME
  it("speechBubbleChrome_appliesFillAndTextColor", () => {
    renderBubblesWithExplanationMarks([styledBubble]);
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

  // feature: EDIT-24, VIEW-16
  // spec: VIEW-16-STYLE-DURING-EXPLAIN
  it("sidebarBubbleChrome_appliesBoldAndFontSizeDuringExplanation", () => {
    const boldLarge: SpeechBubble = {
      ...styledBubble,
      bold: true,
      fontSize: "lg",
      text: "説明中も太字",
    };
    renderBubblesWithExplanationMarks([boldLarge]);
    const body = document.querySelector(".sidebar-bubble-body") as HTMLElement;
    const mark = document.querySelector(
      "[data-explanation-bubble-mark]",
    ) as HTMLElement;
    expect(mark).toBeTruthy();
    expect(body.style.fontWeight).toBe("700");
    expect(body.style.fontSize).toBe("calc(16px)");
    expect(screen.getByText("説明中も太字")).toBeTruthy();
  });
});

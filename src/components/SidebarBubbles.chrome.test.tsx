// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { SidebarBubbles } from "./SidebarBubbles";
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
  anchor: "e",
  dx: 12,
  dy: -40,
  width: 160,
  text: "色付き",
  fill: "#aabbcc",
  textColor: "#112233",
};

function renderBubbles(
  bubbles: SpeechBubble[],
  collapsedBubbleIds?: ReadonlySet<string>,
) {
  return render(
    <SidebarBubbles
      bubbles={bubbles}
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
      onCommitBubbleWidth={() => undefined}
      onDeleteBubble={() => undefined}
      onBubbleContextMenu={() => undefined}
      selectedBubbleId={BUBBLE_A}
      onSelectedBubbleIdChange={() => undefined}
      onWheel={vi.fn()}
      collapsedBubbleIds={collapsedBubbleIds}
      onToggleSpeechBubbleCollapsed={() => undefined}
    />,
  );
}

describe("SidebarBubbles chrome", () => {
  it("speechBubbleChrome_appliesFillAndTextColor", () => {
    renderBubbles([styledBubble]);
    const shell = document.querySelector(".sidebar-bubble") as HTMLElement;
    const body = document.querySelector(".sidebar-bubble-body") as HTMLElement;
    expect(shell.style.color).toBe("rgb(17, 34, 51)");
    expect(body.style.backgroundColor).toBe("rgb(170, 187, 204)");
    expect(screen.getByText("色付き")).toBeTruthy();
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
});
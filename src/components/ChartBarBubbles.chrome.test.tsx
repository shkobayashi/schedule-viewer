// @vitest-environment jsdom
import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ChartBarBubbles } from "./ChartBarBubbles";
import { buildTimelineTaskAnchors } from "../model/timelineLiveAnchors";
import type { SpeechBubble, VisibleRow } from "../model/types";

const TASK = "e1000001-0000-4000-8000-000000000001";
const BUBBLE = "a1000001-0000-4000-8000-000000000001";

const row: VisibleRow = {
  type: "task",
  task: {
    id: TASK,
    name: "設計",
    start: "2026-04-01",
    end: "2026-04-10",
    assigneeIds: [],
    status: "not-started",
    progress: 0,
    confidence: "committed",
    predecessors: [],
    milestoneId: null,
  },
  y: 0,
};

const bubble: SpeechBubble = {
  id: BUBBLE,
  target: { kind: "bar", id: TASK },
  attach: { side: "top", ratio: 0.5 },
  dx: 8,
  dy: -24,
  width: 140,
  text: "バー吹き出し",
};

function liveAnchors() {
  const dateToX = (d: Date) => {
    const day = Math.floor(
      (Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) -
        Date.UTC(2026, 3, 1)) /
        86_400_000,
    );
    return day * 22;
  };
  return buildTimelineTaskAnchors({
    visibleRows: [row],
    scrollY: 0,
    rowHeight: 32,
    barHeight: 14,
    pxPerDay: 22,
    dateToX,
  });
}

function renderChartBarBubbles(options?: {
  bubblesHidden?: boolean;
  selected?: boolean;
}) {
  const { container } = render(
    <ChartBarBubbles
      bubbles={[bubble]}
      rows={[row]}
      scrollX={0}
      scrollY={0}
      viewportWidth={600}
      viewportHeight={320}
      rowHeight={32}
      barHeight={14}
      sticky={{ draws: [], hiddenIndexes: [], clipTop: 0 }}
      uiScale={1}
      liveAnchors={liveAnchors()}
      selectedBubbleId={options?.selected ? BUBBLE : null}
      onSelectedBubbleIdChange={() => {}}
      onBubbleContextMenu={() => {}}
      bubblesHidden={options?.bubblesHidden}
    />,
  );
  return container;
}

describe("ChartBarBubbles chrome", () => {
  it("chartBarBubbleChrome_drawsBubbleOverChartBody", () => {
    const container = renderChartBarBubbles();
    const el = container.querySelector("[data-chart-bar-bubble]");
    expect(el).not.toBeNull();
    expect(el?.textContent).toContain("バー吹き出し");
  });

  it("chartBarBubbleChrome_hidesWhenBubblesHidden", () => {
    const container = renderChartBarBubbles({ bubblesHidden: true });
    expect(container.querySelector("[data-chart-bar-bubble]")).toBeNull();
  });

  it("chartBarBubbleChrome_doesNotDrawRetargetHandleWhenSelected", () => {
    const container = renderChartBarBubbles({ selected: true });
    expect(
      container.querySelector(".sidebar-bubble-retarget-handle"),
    ).toBeNull();
  });
});
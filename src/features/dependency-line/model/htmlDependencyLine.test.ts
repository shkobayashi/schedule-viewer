import { describe, expect, it } from "vitest";
import { parseDate } from "../../../shared/date/dates";
import type { DependencyLink } from "./dependencyGraph";
import type { Task } from "../../../core/schedule/types";
import type { VisibleRow } from "../../row/model/visibleRow";
import {
  renderHtmlDependencyLinks,
  renderHtmlDependencyMarkers,
} from "./htmlDependencyLine";

const TASK_A = "00000000-0000-4000-8000-00000000000a";
const TASK_B = "00000000-0000-4000-8000-00000000000b";

const linkOk = "#8A94A6";
const linkBroken = "#C4351A";

function task(
  id: string,
  start: string,
  end: string,
  name = "T",
): Task {
  return {
    id,
    name,
    start,
    end,
    assigneeIds: [],
    status: "in-progress",
    progress: 0,
    confidence: "committed",
    predecessors: [],
    milestoneId: null,
    note: "",
  };
}

function polylineAttrs(svg: string): {
  points: string;
  stroke: string;
  strokeWidth: string;
  markerEnd: string;
} {
  const points = svg.match(/points="([^"]+)"/)?.[1];
  const stroke = svg.match(/stroke="([^"]+)"/)?.[1];
  const strokeWidth = svg.match(/stroke-width="([^"]+)"/)?.[1];
  const markerEnd = svg.match(/marker-end="([^"]+)"/)?.[1];
  expect(points).toBeDefined();
  expect(stroke).toBeDefined();
  expect(strokeWidth).toBeDefined();
  expect(markerEnd).toBeDefined();
  return {
    points: points!,
    stroke: stroke!,
    strokeWidth: strokeWidth!,
    markerEnd: markerEnd!,
  };
}

describe("renderHtmlDependencyLinks", () => {
  const todayDate = parseDate("2026-04-01");
  const dateToX10 = (d: Date) =>
    ((d.getTime() - todayDate.getTime()) / 86400000) * 10;

  const bodyTop = 56;
  const rowHeight = 24;
  const barHeight = 16;

  const predecessorRow: VisibleRow = {
    type: "task",
    task: task(TASK_A, "2026-04-02", "2026-04-02", "A"),
    y: 20,
  };
  const successorRow: VisibleRow = {
    type: "task",
    task: task(TASK_B, "2026-04-08", "2026-04-10", "B"),
    y: 44,
  };
  const rows: VisibleRow[] = [predecessorRow, successorRow];

  // feature: VIEW-08
  // spec: VIEW-08-HTML-POLYLINE-Y
  it("places html predecessor polyline from distinct row y and bodyTop", () => {
    const links: DependencyLink[] = [
      { fromId: TASK_A, toId: TASK_B, broken: false },
    ];
    const svg = renderHtmlDependencyLinks(
      rows,
      links,
      bodyTop,
      rowHeight,
      barHeight,
      dateToX10,
      linkOk,
      linkBroken,
    );
    const attrs = polylineAttrs(svg);
    expect(attrs.points).toBe("20,88 32,88 32,112 70,112");
    expect(attrs.stroke).toBe(linkOk);
    expect(attrs.strokeWidth).toBe("1.25");
    expect(attrs.markerEnd).toBe("url(#arrow)");
  });

  // feature: VIEW-08
  // spec: VIEW-08-HTML-BROKEN
  it("uses broken stroke and marker on html predecessor polyline", () => {
    const links: DependencyLink[] = [
      { fromId: TASK_A, toId: TASK_B, broken: true },
    ];
    const svg = renderHtmlDependencyLinks(
      rows,
      links,
      bodyTop,
      rowHeight,
      barHeight,
      dateToX10,
      linkOk,
      linkBroken,
    );
    const attrs = polylineAttrs(svg);
    expect(attrs.points).toBe("20,88 32,88 32,112 70,112");
    expect(attrs.stroke).toBe(linkBroken);
    expect(attrs.strokeWidth).toBe("1.75");
    expect(attrs.markerEnd).toBe("url(#arrow-broken)");
  });

  // feature: VIEW-08
  // spec: VIEW-08-HTML-SHORT-BAR
  it("extends html predecessor right edge six px when the bar is short", () => {
    const dateToX4 = (d: Date) =>
      ((d.getTime() - todayDate.getTime()) / 86400000) * 4;
    const shortBarRows: VisibleRow[] = [
      {
        type: "task",
        task: task(TASK_A, "2026-04-03", "2026-04-03", "A"),
        y: 20,
      },
      successorRow,
    ];
    const links: DependencyLink[] = [
      { fromId: TASK_A, toId: TASK_B, broken: false },
    ];
    const svg = renderHtmlDependencyLinks(
      shortBarRows,
      links,
      bodyTop,
      rowHeight,
      barHeight,
      dateToX4,
      linkOk,
      linkBroken,
    );
    const attrs = polylineAttrs(svg);
    expect(attrs.points).toBe("14,88 18,88 18,112 28,112");
  });
});

describe("renderHtmlDependencyMarkers", () => {
  // feature: VIEW-08
  // spec: VIEW-08-HTML-MARKER
  it("writes html arrow markers with pointer length 7", () => {
    const markup = renderHtmlDependencyMarkers(linkOk, linkBroken);
    expect(markup).toContain('markerWidth="7"');
    expect(markup).toContain('id="arrow"');
    expect(markup).toContain('id="arrow-broken"');
    expect(markup).toContain(`fill="${linkOk}"`);
    expect(markup).toContain(`fill="${linkBroken}"`);
  });
});
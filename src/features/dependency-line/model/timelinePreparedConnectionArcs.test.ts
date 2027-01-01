import { describe, expect, it } from "vitest";
import { parseDate } from "../../../shared/date/dates";
import { prepareTimelineConnectionArcs } from "./timelinePreparedConnectionArcs";
import type { Task } from "../../../core/schedule/types";
import type { VisibleRow } from "../../row/model/visibleRow";

const taskA: Task = {
  id: "00000000-0000-4000-8000-000000000001",
  name: "A",
  start: "2026-04-01",
  end: "2026-04-03",
  assigneeIds: [],
  status: "in-progress",
  progress: 0,
  confidence: "committed",
  predecessors: [],
  milestoneId: null,
  note: "",
};

const taskB: Task = {
  ...taskA,
  id: "00000000-0000-4000-8000-000000000002",
  name: "B",
  start: "2026-04-04",
  end: "2026-04-05",
};

const dateToX = (d: Date) =>
  ((d.getTime() - parseDate("2026-04-01").getTime()) / 86400000) * 10;

const visibleRows: VisibleRow[] = [
  { type: "task", task: taskA, y: 0 },
  { type: "task", task: taskB, y: 24 },
];

const bothAnchors = new Map([
  [taskA.id, { x: 0, right: 30, y: 12, linkRight: 30 }],
  [taskB.id, { x: 30, right: 50, y: 36, linkRight: 50 }],
]);

const connection = { taskIds: [taskA.id, taskB.id] as [string, string], label: "関係" };

function prepare(
  connections: typeof connection[],
  liveAnchors: typeof bothAnchors,
) {
  return prepareTimelineConnectionArcs({
    connections,
    visibleRows,
    scrollY: 0,
    rowHeight: 24,
    barHeight: 16,
    bodyHeight: 200,
    dateToX,
    pxPerDay: 10,
    liveAnchors,
  });
}

describe("prepareTimelineConnectionArcs", () => {
  // feature: VIEW-15
  // spec: VIEW-15-PREPARED-EMPTY
  it("returns empty when there are no connections", () => {
    const shown = prepare([connection], bothAnchors);
    expect(shown).toHaveLength(1);
    expect(shown[0]?.geom.points[0]).toBe(15);
    expect(shown[0]?.geom.points[1]).toBe(4);
    expect(shown[0]?.geom.points[40]).toBe(40);
    expect(shown[0]?.geom.points[41]).toBe(28);
    expect(shown[0]?.geom.labelX).toBe(27.5);
    expect(shown[0]?.geom.labelY).toBe(-10);

    expect(prepare([], bothAnchors)).toEqual([]);
  });

  // feature: VIEW-15
  // spec: VIEW-15-PREPARED-SKIP-ANCHOR
  it("skips arcs when either anchor is missing", () => {
    const shown = prepare([connection], bothAnchors);
    expect(shown).toHaveLength(1);
    expect(shown[0]?.taskA).toBe(taskA.id);
    expect(shown[0]?.taskB).toBe(taskB.id);
    expect(shown[0]?.geom.points[0]).toBe(15);
    expect(shown[0]?.geom.labelY).toBe(-10);

    const missingB = prepare(
      [connection],
      new Map([[taskA.id, { x: 0, right: 30, y: 12, linkRight: 30 }]]),
    );
    expect(missingB).toHaveLength(0);
  });
});

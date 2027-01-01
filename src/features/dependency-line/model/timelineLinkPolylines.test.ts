import { describe, expect, it } from "vitest";
import type { DependencyLink } from "./dependencyGraph";
import { buildTimelineLinkPolylines } from "./timelineLinkPolylines";
import type { TimelineLiveAnchor } from "../../bar/model/timelineLiveAnchors";
import type {
  ScheduleId,
  Task,
} from "../../../core/schedule/types";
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

describe("buildTimelineLinkPolylines", () => {
  // feature: EDIT-03, EDIT-12
  // spec: EDIT-03-DRAG-BROKEN
  it("marks predecessor links broken when drag overrides break dependency dates", () => {
    const rows: VisibleRow[] = [
      { type: "task", task: taskA, y: 0 },
      { type: "task", task: taskB, y: 24 },
    ];
    const anchors = new Map<ScheduleId, TimelineLiveAnchor>([
      [taskA.id, { x: 0, right: 30, y: 12, linkRight: 30 }],
      [taskB.id, { x: 40, right: 70, y: 36, linkRight: 70 }],
    ]);
    const links: DependencyLink[] = [
      { fromId: taskA.id, toId: taskB.id, broken: false },
    ];
    const polylines = buildTimelineLinkPolylines({
      links,
      preparedConnectionArcs: [],
      liveAnchors: anchors,
      visibleRows: rows,
      dragPreviewOverrides: new Map([
        [taskA.id, { start: "2026-04-10", end: "2026-04-12" }],
      ]),
      barHeight: 16,
    });
    expect(polylines).toHaveLength(1);
    expect(polylines[0].broken).toBe(true);
    expect(polylines[0].kind).toBe("predecessor");
  });

  // feature: VIEW-08
  // spec: VIEW-08-POLYLINE-ANCHOR-Y
  it("builds predecessor polyline points from distinct anchor y values", () => {
    const rows: VisibleRow[] = [
      { type: "task", task: taskA, y: 16 },
      { type: "task", task: taskB, y: 40 },
    ];
    const anchors = new Map<ScheduleId, TimelineLiveAnchor>([
      [taskA.id, { x: 18, right: 36, y: 28, linkRight: 36 }],
      [taskB.id, { x: 70, right: 98, y: 52, linkRight: 98 }],
    ]);
    const links: DependencyLink[] = [
      { fromId: taskA.id, toId: taskB.id, broken: false },
    ];
    const polylines = buildTimelineLinkPolylines({
      links,
      preparedConnectionArcs: [],
      liveAnchors: anchors,
      visibleRows: rows,
      dragPreviewOverrides: null,
      barHeight: 16,
    });
    expect(polylines).toHaveLength(1);
    expect(polylines[0].points).toEqual([36, 28, 48, 28, 48, 52, 70, 52]);
    expect(polylines[0].broken).toBe(false);
    expect(polylines[0].kind).toBe("predecessor");
  });

  // feature: VIEW-08, EDIT-03
  // spec: VIEW-08-DRAG-SAME-DAY
  it("keeps a same-day drag override unbroken after a broken override", () => {
    const rows: VisibleRow[] = [
      { type: "task", task: taskA, y: 16 },
      { type: "task", task: taskB, y: 40 },
    ];
    const anchors = new Map<ScheduleId, TimelineLiveAnchor>([
      [taskA.id, { x: 18, right: 36, y: 28, linkRight: 36 }],
      [taskB.id, { x: 70, right: 98, y: 52, linkRight: 98 }],
    ]);
    const links: DependencyLink[] = [
      { fromId: taskA.id, toId: taskB.id, broken: false },
    ];
    const expectedPoints = [36, 28, 48, 28, 48, 52, 70, 52];
    const brokenPolyline = buildTimelineLinkPolylines({
      links,
      preparedConnectionArcs: [],
      liveAnchors: anchors,
      visibleRows: rows,
      dragPreviewOverrides: new Map([
        [taskA.id, { start: "2026-04-10", end: "2026-04-12" }],
      ]),
      barHeight: 16,
    });
    expect(brokenPolyline[0]?.broken).toBe(true);
    const sameDayPolyline = buildTimelineLinkPolylines({
      links,
      preparedConnectionArcs: [],
      liveAnchors: anchors,
      visibleRows: rows,
      dragPreviewOverrides: new Map([
        [taskB.id, { start: "2026-04-03", end: "2026-04-05" }],
      ]),
      barHeight: 16,
    });
    expect(sameDayPolyline[0]?.broken).toBe(false);
    expect(sameDayPolyline[0]?.points).toEqual(expectedPoints);
  });
});

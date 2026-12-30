import { describe, expect, it } from "vitest";
import {
  CHART_PAN_THRESHOLD_PX,
  hitMilestoneDiamond,
  hitTaskResizeEdge,
  hitTaskAnchor,
  linkModeScrollThresholdPx,
  linkPreviewEnd,
  resolveChartHover,
  resolveLinkModeGesture,
  resizeExclusiveInside,
  chartHoverEquals,
  clientOffsetInRect,
  clientPointInRect,
  previewEndEquals,
  taskBarEdgeAt,
  taskBarResizeEdgeAt,
  RESIZE_BODY_CLICK_PX,
  RESIZE_EXCLUSIVE_INSIDE_PX,
  RESIZE_EXCLUSIVE_OUTSIDE_PX,
  TASK_DRAG_THRESHOLD_PX,
  TASK_HANDLE_WIDTH,
} from "./chartHitTest";
import type { LinkPolyline } from "../features/dependency-line/model/dependencyLineGeometry";

const anchors = new Map([
  ["task-a", { x: 10, right: 50, y: 20 }],
  ["task-b", { x: 80, right: 120, y: 60 }],
]);

const linkOnTask: LinkPolyline = {
  fromId: "task-a",
  toId: "task-b",
  points: [10, 20, 50, 20],
};

describe("chartHitTest", () => {
  it("extends every bar by the resize edge when not linking", () => {
    const pad = TASK_HANDLE_WIDTH / 2;
    const hit = hitTaskAnchor({ x: 10 - pad, y: 20 }, anchors, 20, {
      linkMode: false,
      selectedTaskId: "task-a",
    });
    expect(hit?.taskId).toBe("task-a");
    expect(
      hitTaskAnchor({ x: 10 - pad, y: 20 }, anchors, 20, {
        linkMode: false,
        selectedTaskId: "task-b",
      }),
    ).toEqual({ taskId: "task-a", anchor: anchors.get("task-a")! });
  });

  // feature: EDIT-01, EDIT-03
  it("keeps a clickable middle when the bar is longer than the resize edges", () => {
    expect(resizeExclusiveInside(80)).toBe(RESIZE_EXCLUSIVE_INSIDE_PX);
    const medium = resizeExclusiveInside(RESIZE_BODY_CLICK_PX + 20);
    expect(medium).toBe(10);
    expect(medium * 2 + RESIZE_BODY_CLICK_PX).toBe(
      RESIZE_BODY_CLICK_PX + 20,
    );
    expect(resizeExclusiveInside(6)).toBe(TASK_HANDLE_WIDTH / 2);
  });

  it("classifies bar edge from local x", () => {
    expect(taskBarEdgeAt(0, 40)).toBe("start");
    expect(taskBarEdgeAt(39, 40)).toBe("end");
    expect(taskBarEdgeAt(20, 40)).toBeNull();
  });

  // feature: EDIT-01, EDIT-03, EDIT-04, EDIT-11
  it("classifies the full resize-only zone from pointer position", () => {
    const width = 80;
    expect(taskBarResizeEdgeAt(-RESIZE_EXCLUSIVE_OUTSIDE_PX, width)).toBe(
      "start",
    );
    expect(taskBarResizeEdgeAt(RESIZE_EXCLUSIVE_INSIDE_PX - 1, width)).toBe(
      "start",
    );
    expect(
      taskBarResizeEdgeAt(width - RESIZE_EXCLUSIVE_INSIDE_PX + 1, width),
    ).toBe("end");
    expect(
      taskBarResizeEdgeAt(width + RESIZE_EXCLUSIVE_OUTSIDE_PX, width),
    ).toBe("end");
    expect(taskBarResizeEdgeAt(width / 2, width)).toBeNull();
  });

  // feature: EDIT-03
  it("finds a resize-only edge only within the bar height", () => {
    expect(hitTaskResizeEdge({ x: -2, y: 20 }, anchors, 20)).toEqual({
      taskId: "task-a",
      edge: "start",
    });
    expect(hitTaskResizeEdge({ x: 44, y: 20 }, anchors, 20)).toEqual({
      taskId: "task-a",
      edge: "end",
    });
    expect(hitTaskResizeEdge({ x: 30, y: 20 }, anchors, 20)).toBeNull();
    expect(hitTaskResizeEdge({ x: -2, y: 31 }, anchors, 20)).toBeNull();
  });

  // feature: EDIT-12
  it("does not extend the handle while drawing a link", () => {
    expect(
      hitTaskAnchor({ x: 10 - 1, y: 20 }, anchors, 20, {
        linkMode: true,
        selectedTaskId: "task-a",
      }),
    ).toBeNull();
  });

  // feature: EDIT-11, EDIT-12
  it("prefers a task or milestone over a link", () => {
    const onTask = resolveChartHover({
      insideBody: true,
      local: { x: 20, y: 20 },
      overMilestone: false,
      anchors,
      linkPolylines: [linkOnTask],
      barHeight: 20,
      linkMode: false,
      selectedTaskId: null,
      sidebar: false,
    });
    expect(onTask.hover.overTask).toBe(true);
    expect(onTask.hover.link).toBeNull();

    const onMilestone = resolveChartHover({
      insideBody: true,
      local: { x: 20, y: 20 },
      overMilestone: true,
      anchors: new Map(),
      linkPolylines: [linkOnTask],
      barHeight: 20,
      linkMode: false,
      selectedTaskId: null,
      sidebar: false,
    });
    expect(onMilestone.hover.overMilestone).toBe(true);
    expect(onMilestone.hover.link).toBeNull();
  });

  // feature: NAV-01
  it("misses tasks and links in the sticky band", () => {
    const inBand = resolveChartHover({
      insideBody: true,
      local: { x: 20, y: 20 },
      overMilestone: false,
      anchors,
      linkPolylines: [linkOnTask],
      barHeight: 20,
      linkMode: false,
      selectedTaskId: null,
      sidebar: false,
      clipTop: 40,
    });
    expect(inBand.hover.overTask).toBe(false);
    expect(inBand.hover.link).toBeNull();
    expect(inBand.hover.hoverTaskId).toBeNull();

    const below = resolveChartHover({
      insideBody: true,
      local: { x: 30, y: 40 },
      overMilestone: false,
      anchors: new Map(),
      linkPolylines: [{ ...linkOnTask, points: [10, 40, 50, 40] }],
      barHeight: 20,
      linkMode: false,
      selectedTaskId: null,
      sidebar: false,
      clipTop: 40,
    });
    expect(below.hover.link).toEqual({
      fromId: "task-a",
      toId: "task-b",
      kind: "predecessor",
    });
  });

  // feature: EDIT-12
  it("hits a link only when the pointer misses bars and diamonds", () => {
    const hit = resolveChartHover({
      insideBody: true,
      local: { x: 30, y: 20 },
      overMilestone: false,
      anchors: new Map([["task-b", { x: 80, right: 120, y: 60 }]]),
      linkPolylines: [linkOnTask],
      barHeight: 20,
      linkMode: false,
      selectedTaskId: null,
      sidebar: false,
    });
    expect(hit.hover.link).toEqual({
      fromId: "task-a",
      toId: "task-b",
      kind: "predecessor",
    });
  });

  // feature: EDIT-12
  it("places the link preview at the sidebar, bar start, or pointer", () => {
    expect(
      linkPreviewEnd({
        linkMode: true,
        local: { x: 40, y: 12 },
        sidebar: true,
        hoverAnchor: { x: 10, y: 12 },
      }),
    ).toEqual({ x: 0, y: 12 });
    expect(
      linkPreviewEnd({
        linkMode: true,
        local: { x: 40, y: 12 },
        sidebar: false,
        hoverAnchor: { x: 10, y: 18 },
      }),
    ).toEqual({ x: 10, y: 18 });
    expect(
      linkPreviewEnd({
        linkMode: true,
        local: { x: 40, y: 12 },
        sidebar: false,
        hoverAnchor: null,
      }),
    ).toEqual({ x: 40, y: 12 });
    expect(
      linkPreviewEnd({
        linkMode: false,
        local: { x: 40, y: 12 },
        sidebar: true,
        hoverAnchor: null,
      }),
    ).toBeNull();
  });

  // feature: VIEW-04, EDIT-11
  it("hits a milestone diamond inside the slop and misses outside it", () => {
    const dateToX = () => 30;
    const milestones = [{ id: "m1", date: "2026-04-01", name: "" }];
    const centerYById = new Map([["m1", 8]]);
    const displayLabels = new Map([["m1", ""]]);
    expect(
      hitMilestoneDiamond(
        { x: 30, y: 8 },
        milestones,
        centerYById,
        displayLabels,
        dateToX,
        12,
        11,
      ),
    ).toBe(true);
    expect(
      hitMilestoneDiamond(
        { x: 80, y: 8 },
        milestones,
        centerYById,
        displayLabels,
        dateToX,
        12,
        11,
      ),
    ).toBe(false);
  });

  // feature: EDIT-07, EDIT-11
  it("hits the milestone name and the gap, and misses past the name and lane padding", () => {
    const dateToX = () => 100;
    const milestones = [{ id: "m1", date: "2026-04-01", name: "あいう" }];
    const centerYById = new Map([["m1", 13]]);
    const displayLabels = new Map([["m1", "あいう"]]);
    const diamondSize = 12;
    const fontSize = 11;
    const hitAt = (x: number, y: number) =>
      hitMilestoneDiamond(
        { x, y },
        milestones,
        centerYById,
        displayLabels,
        dateToX,
        diamondSize,
        fontSize,
      );
    const cy = 13;
    expect(hitAt(109, cy)).toBe(true);
    expect(hitAt(120, cy)).toBe(true);
    expect(hitAt(145, cy)).toBe(false);
    expect(hitAt(100, 4)).toBe(false);
    expect(hitAt(120, 4)).toBe(false);
    expect(hitAt(120, 22)).toBe(false);
  });

  // feature: EDIT-07
  it("extends the name hit to the text height when that is taller than the circle", () => {
    const dateToX = () => 0;
    const milestones = [{ id: "m1", date: "2026-04-01", name: "あ" }];
    const centerYById = new Map([["m1", 20]]);
    const displayLabels = new Map([["m1", "あ"]]);
    const hitAt = (x: number, y: number) =>
      hitMilestoneDiamond(
        { x, y },
        milestones,
        centerYById,
        displayLabels,
        dateToX,
        8,
        20,
      );
    expect(hitAt(10, 12)).toBe(true);
    expect(hitAt(10, 9)).toBe(false);
  });

  // feature: EDIT-12
  it("resolves link mode drags to scroll, link click, or none", () => {
    const base = {
      surface: "taskBar" as const,
      button: "primary" as const,
      releaseOnSameTaskBar: true,
      scrollCommitted: false,
    };
    expect(
      resolveLinkModeGesture({
        ...base,
        phase: "move",
        distancePx: TASK_DRAG_THRESHOLD_PX - 1,
      }),
    ).toEqual({ kind: "pending" });
    expect(
      resolveLinkModeGesture({
        ...base,
        phase: "move",
        distancePx: TASK_DRAG_THRESHOLD_PX,
      }),
    ).toEqual({ kind: "scroll" });
    expect(
      resolveLinkModeGesture({
        ...base,
        phase: "release",
        distancePx: 2,
      }),
    ).toEqual({ kind: "linkClick" });
    expect(
      resolveLinkModeGesture({
        ...base,
        phase: "release",
        distancePx: 2,
        releaseOnSameTaskBar: false,
      }),
    ).toEqual({ kind: "none" });
    expect(
      resolveLinkModeGesture({
        ...base,
        phase: "release",
        distancePx: TASK_DRAG_THRESHOLD_PX,
        scrollCommitted: true,
      }),
    ).toEqual({ kind: "none" });
    expect(
      resolveLinkModeGesture({
        surface: "chartEmpty",
        button: "primary",
        releaseOnSameTaskBar: false,
        scrollCommitted: false,
        phase: "release",
        distancePx: 2,
      }),
    ).toEqual({ kind: "none" });
    expect(
      resolveLinkModeGesture({
        ...base,
        button: "middle",
        phase: "release",
        distancePx: 2,
      }),
    ).toEqual({ kind: "none" });
    expect(
      resolveLinkModeGesture({
        ...base,
        button: "spacePan",
        phase: "release",
        distancePx: 2,
      }),
    ).toEqual({ kind: "linkClick" });
  });

  // feature: EDIT-12
  it("uses 3px on empty and 8px on task bars for primary drags in link mode", () => {
    expect(linkModeScrollThresholdPx("chartEmpty", "primary")).toBe(
      CHART_PAN_THRESHOLD_PX,
    );
    expect(linkModeScrollThresholdPx("taskBar", "primary")).toBe(
      TASK_DRAG_THRESHOLD_PX,
    );
    expect(linkModeScrollThresholdPx("taskBar", "middle")).toBe(
      CHART_PAN_THRESHOLD_PX,
    );
  });

  // feature: EDIT-12, NAV-01
  it("maps client coordinates into chart rects", () => {
    const rect = { left: 10, top: 20, right: 110, bottom: 220 };
    expect(clientOffsetInRect(15, 25, rect)).toEqual({ x: 5, y: 5 });
    expect(clientPointInRect(10, 20, rect)).toBe(true);
    expect(clientPointInRect(110, 220, rect)).toBe(true);
    expect(clientPointInRect(15, 25, rect)).toBe(true);
    expect(clientPointInRect(9, 25, rect)).toBe(false);
    expect(clientPointInRect(111, 25, rect)).toBe(false);
    expect(clientPointInRect(15, 19, rect)).toBe(false);
    expect(clientPointInRect(15, 221, rect)).toBe(false);
    expect(clientOffsetInRect(9, 19, rect)).toEqual({ x: -1, y: -1 });
    expect(clientOffsetInRect(111, 221, rect)).toEqual({ x: 101, y: 201 });
  });

  // feature: EDIT-12, NAV-01
  it("compares hover and preview ends for pointer updates", () => {
    const hoverA = {
      overTask: true,
      overMilestone: false,
      link: null,
      hoverTaskId: "t1" as const,
    };
    const hoverB = { ...hoverA, hoverTaskId: "t2" as const };
    expect(chartHoverEquals(hoverA, hoverA)).toBe(true);
    expect(chartHoverEquals(hoverA, hoverB)).toBe(false);
    expect(previewEndEquals({ x: 1, y: 2 }, { x: 1, y: 2 })).toBe(true);
    expect(previewEndEquals(null, null)).toBe(true);
    expect(previewEndEquals({ x: 1, y: 2 }, null)).toBe(false);
  });

  // feature: EDIT-12
  it("compares hover including link identity", () => {
    const base = {
      overTask: false,
      overMilestone: false,
      hoverTaskId: null,
    };
    const linkA = {
      ...base,
      link: { fromId: "a", toId: "b", kind: "predecessor" as const },
    };
    const linkB = {
      ...base,
      link: { fromId: "a", toId: "c", kind: "predecessor" as const },
    };
    expect(chartHoverEquals(linkA, linkA)).toBe(true);
    expect(chartHoverEquals(linkA, linkB)).toBe(false);
  });
});

import { act, fireEvent } from "@testing-library/react";
import { vi } from "vitest";
import type {
  ScheduleDocument,
  ScheduleId,
} from "../core/schedule/types";

type BodyRect = {
  x: number;
  y: number;
  width: number;
  height: number;
  top: number;
  left: number;
  right: number;
  bottom: number;
  toJSON: () => unknown;
};

const BODY_RECT: BodyRect = {
  x: 0,
  y: 140,
  width: 960,
  height: 640,
  top: 140,
  left: 280,
  right: 1240,
  bottom: 780,
  toJSON: () => ({}),
};

type TimelineTaskAnchorDatum = {
  id: string;
  x: number;
  y: number;
  right: number;
};

const hoverClientPointByTaskId = new Map<ScheduleId, { clientX: number; clientY: number }>();

function timelineBodyElement(): HTMLElement {
  const timelineBody = document.querySelector(".timeline-body");
  if (!(timelineBody instanceof HTMLElement)) {
    throw new Error("timeline-body missing");
  }
  return timelineBody;
}

function mockTimelineBodyRect(timelineBody: HTMLElement): {
  rect: BodyRect;
  restore: () => void;
} {
  const spy = vi.spyOn(timelineBody, "getBoundingClientRect").mockReturnValue(
    BODY_RECT as DOMRect,
  );
  return { rect: BODY_RECT, restore: () => spy.mockRestore() };
}

function readTimelineTaskAnchors(timelineBody: HTMLElement): TimelineTaskAnchorDatum[] {
  const raw = timelineBody.getAttribute("data-timeline-task-anchors");
  if (raw == null) {
    throw new Error("data-timeline-task-anchors missing");
  }
  const parsed: unknown = JSON.parse(raw);
  if (!Array.isArray(parsed)) {
    throw new Error("data-timeline-task-anchors is not an array");
  }
  return parsed as TimelineTaskAnchorDatum[];
}

function visibleTaskBarBoundsInBodyRect(
  anchor: TimelineTaskAnchorDatum,
  bodyRect: BodyRect,
): { left: number; right: number } | null {
  const visibleLeft = Math.max(anchor.x, 0);
  const visibleRight = Math.min(anchor.right, bodyRect.width);
  if (visibleLeft > visibleRight) return null;
  return { left: visibleLeft, right: visibleRight };
}

function readTimelineClipTop(timelineBody: HTMLElement): number {
  const raw = timelineBody.getAttribute("data-timeline-clip-top");
  if (raw == null) {
    throw new Error("data-timeline-clip-top missing");
  }
  const clipTop = Number.parseInt(raw, 10);
  if (!Number.isFinite(clipTop)) {
    throw new Error(`invalid data-timeline-clip-top: ${raw}`);
  }
  return clipTop;
}

export async function flushTimelineBodyPointerFrame() {
  await act(async () => {
    await new Promise<void>((resolve) => {
      requestAnimationFrame(() => resolve());
    });
  });
}

function resolveHoverClientPointForTask(
  taskId: ScheduleId,
  timelineBody: HTMLElement,
): { point: { clientX: number; clientY: number }; restore: (() => void) | null } {
  const clipTop = readTimelineClipTop(timelineBody);
  const anchors = readTimelineTaskAnchors(timelineBody);
  const anchor = anchors.find((entry) => entry.id === taskId);
  if (anchor == null) {
    throw new Error(`live anchor missing for hover calibration: ${taskId}`);
  }
  if (anchor.y < clipTop) {
    throw new Error(
      `live anchor y ${anchor.y} is above clip top ${clipTop} for task ${taskId}`,
    );
  }
  const { rect, restore } = mockTimelineBodyRect(timelineBody);
  const visible = visibleTaskBarBoundsInBodyRect(anchor, rect);
  if (visible == null) {
    restore?.();
    throw new Error(
      `task bar not visible in timeline body viewport for hover: ${taskId}`,
    );
  }
  const localX = (visible.left + visible.right) / 2;
  const localY = anchor.y;
  const point = {
    clientX: rect.left + localX,
    clientY: rect.top + localY,
  };
  hoverClientPointByTaskId.set(taskId, point);
  return { point, restore };
}

export function timelineTaskBarHoverClientPoint(
  taskId: ScheduleId,
  scheduleDocument: ScheduleDocument,
): { clientX: number; clientY: number } {
  void scheduleDocument;
  const timelineBody = timelineBodyElement();
  const { point, restore } = resolveHoverClientPointForTask(taskId, timelineBody);
  try {
    return point;
  } finally {
    restore?.();
  }
}

export async function prepareTimelineTaskBarHoverPoint(
  taskRow: HTMLElement,
  scheduleDocument: ScheduleDocument,
) {
  const taskId = taskRow.getAttribute("data-task-id");
  if (taskId == null) throw new Error("task row id missing");
  timelineTaskBarHoverClientPoint(taskId, scheduleDocument);
}

export async function fireTimelineBodyMouseMoveOverTaskRow(
  taskRow: HTMLElement,
  scheduleDocument: ScheduleDocument,
  options?: { buttons?: number; bubbles?: boolean },
) {
  void scheduleDocument;
  const taskId = taskRow.getAttribute("data-task-id");
  if (taskId == null) throw new Error("task row id missing");
  const timelineBody = timelineBodyElement();
  hoverClientPointByTaskId.delete(taskId);
  const { point, restore } = resolveHoverClientPointForTask(taskId, timelineBody);
  try {
    fireEvent.mouseMove(timelineBody, {
      clientX: point.clientX,
      clientY: point.clientY,
      buttons: options?.buttons ?? 0,
      bubbles: options?.bubbles ?? true,
    });
    await flushTimelineBodyPointerFrame();
  } finally {
    restore?.();
  }
}

export function clearTimelineTaskBarHoverPointCache() {
  hoverClientPointByTaskId.clear();
}

/** MCP `set_view.scrollX` で当該タスク棒の一部がビューポートに入る値。既に見えていれば 0。 */
export function timelineSetViewScrollXForTaskBar(taskId: ScheduleId): number {
  const timelineBody = timelineBodyElement();
  const anchor = readTimelineTaskAnchors(timelineBody).find(
    (entry) => entry.id === taskId,
  );
  if (anchor == null) {
    throw new Error(`live anchor missing for scroll calibration: ${taskId}`);
  }
  const { rect, restore } = mockTimelineBodyRect(timelineBody);
  try {
    if (visibleTaskBarBoundsInBodyRect(anchor, rect) != null) return 0;
    return Math.max(0, Math.floor(anchor.x - 48));
  } finally {
    restore();
  }
}
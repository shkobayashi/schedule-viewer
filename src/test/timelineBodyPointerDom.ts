import { act, fireEvent } from "@testing-library/react";
import { vi } from "vitest";
import { daysBetween } from "../model/dates";
import { hitTaskAnchor } from "../model/chartHitTest";
import { buildTimelineTaskAnchors } from "../model/timelineLiveAnchors";
import {
  LAYOUT_BAR_HEIGHT,
  LAYOUT_ROW_HEIGHT,
} from "../model/layoutSizes";
import {
  computeTimelineRange,
  fitViewAfterOpen,
} from "../model/timeline";
import type { ScheduleDocument, ScheduleId, Task, VisibleRow } from "../model/types";

const APP_TIMELINE_WIDTH_PX = 520;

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

const hoverClientPointByTaskId = new Map<ScheduleId, { clientX: number; clientY: number }>();

function timelineBodyElement(): HTMLElement {
  const timelineBody = document.querySelector(".timeline-body");
  if (!(timelineBody instanceof HTMLElement)) {
    throw new Error("timeline-body missing");
  }
  return timelineBody;
}

function resolveTimelineBodyRect(timelineBody: HTMLElement): {
  rect: BodyRect;
  restore: (() => void) | null;
} {
  const native = timelineBody.getBoundingClientRect();
  if (native.width > 48 && native.height > 48) {
    return { rect: native, restore: null };
  }
  const spy = vi.spyOn(timelineBody, "getBoundingClientRect").mockReturnValue(
    BODY_RECT as DOMRect,
  );
  return { rect: BODY_RECT, restore: () => spy.mockRestore() };
}

function sidebarScrollY(): number {
  const inner = document.querySelector(".sidebar-rows");
  if (!(inner instanceof HTMLElement)) return 0;
  const match = inner.style.transform.match(/translateY\((-?\d+(?:\.\d+)?)px\)/);
  return match ? -Number.parseFloat(match[1]) : 0;
}

function tasksByIdFromDocument(document: ScheduleDocument): Map<ScheduleId, Task> {
  const map = new Map<ScheduleId, Task>();
  for (const category of document.categories) {
    for (const group of category.groups) {
      for (const task of group.tasks) {
        map.set(task.id, task);
      }
    }
  }
  return map;
}

function visibleTaskRowsFromDom(tasksById: ReadonlyMap<ScheduleId, Task>): VisibleRow[] {
  const rows: VisibleRow[] = [];
  for (const el of document.querySelectorAll(".sidebar-row.task")) {
    if (!(el instanceof HTMLElement)) continue;
    const id = el.getAttribute("data-task-id");
    if (id == null) continue;
    const task = tasksById.get(id);
    if (task == null) continue;
    const y = Number.parseFloat(el.style.top);
    if (!Number.isFinite(y)) continue;
    rows.push({ type: "task", task, y });
  }
  return rows;
}

function resolveHoverClientPoint(
  taskId: ScheduleId,
  scheduleDocument: ScheduleDocument,
  bodyRect: BodyRect,
): { clientX: number; clientY: number } {
  const cached = hoverClientPointByTaskId.get(taskId);
  if (cached != null) return cached;

  const tasksById = tasksByIdFromDocument(scheduleDocument);
  const visibleRows = visibleTaskRowsFromDom(tasksById);
  const targetRow = visibleRows.find(
    (row): row is VisibleRow & { type: "task" } =>
      row.type === "task" && row.task.id === taskId,
  );
  if (targetRow == null) {
    throw new Error(`visible row missing for hover calibration: ${taskId}`);
  }
  const scrollY = sidebarScrollY();
  const range = computeTimelineRange(
    scheduleDocument.categories,
    scheduleDocument.milestones,
  );
  const fit = fitViewAfterOpen(APP_TIMELINE_WIDTH_PX, range.totalDays, () => 0);
  if (fit == null) {
    throw new Error("fitViewAfterOpen returned null");
  }
  const drawStart = range.timelineStart;
  const rowCenterY = targetRow.y - scrollY + LAYOUT_ROW_HEIGHT / 2;
  const pxValues = [fit.pxPerDay, Math.round(fit.pxPerDay), 22, 8, 40];
  const maxScrollX = Math.max(
    480,
    Math.ceil(range.totalDays * fit.pxPerDay),
  );
  for (const pxPerDay of pxValues) {
    for (let scrollX = 0; scrollX <= maxScrollX; scrollX += 32) {
      const dateToX = (date: Date) =>
        daysBetween(drawStart, date) * pxPerDay - scrollX;
      const anchors = buildTimelineTaskAnchors({
        visibleRows,
        scrollY,
        rowHeight: LAYOUT_ROW_HEIGHT,
        barHeight: LAYOUT_BAR_HEIGHT,
        pxPerDay,
        dateToX,
      });
      for (let localX = 0; localX < bodyRect.width; localX += 2) {
        const hit = hitTaskAnchor(
          { x: localX, y: rowCenterY },
          anchors,
          LAYOUT_BAR_HEIGHT,
          { linkMode: false, selectedTaskId: null },
        );
        if (hit?.taskId === taskId) {
          const point = {
            clientX: bodyRect.left + localX,
            clientY: bodyRect.top + rowCenterY,
          };
          hoverClientPointByTaskId.set(taskId, point);
          return point;
        }
      }
    }
  }
  throw new Error(`task bar hover point not found: ${taskId}`);
}

export async function flushTimelineBodyPointerFrame() {
  await act(async () => {
    await new Promise<void>((resolve) => {
      requestAnimationFrame(() => resolve());
    });
  });
}

export function timelineTaskBarHoverClientPoint(
  taskId: ScheduleId,
  scheduleDocument: ScheduleDocument,
): { clientX: number; clientY: number } {
  const timelineBody = timelineBodyElement();
  const { rect, restore } = resolveTimelineBodyRect(timelineBody);
  try {
    return resolveHoverClientPoint(taskId, scheduleDocument, rect);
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
) {
  const taskId = taskRow.getAttribute("data-task-id");
  if (taskId == null) throw new Error("task row id missing");
  const timelineBody = timelineBodyElement();
  const { rect, restore } = resolveTimelineBodyRect(timelineBody);
  try {
    const point = resolveHoverClientPoint(taskId, scheduleDocument, rect);
    fireEvent.mouseMove(timelineBody, {
      clientX: point.clientX,
      clientY: point.clientY,
      bubbles: true,
    });
    await flushTimelineBodyPointerFrame();
  } finally {
    restore?.();
  }
}

export function clearTimelineTaskBarHoverPointCache() {
  hoverClientPointByTaskId.clear();
}
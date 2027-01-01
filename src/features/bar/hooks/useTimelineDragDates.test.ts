/** @vitest-environment jsdom */
import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { parseDate } from "../../../shared/date/dates";
import { addDays, daysBetween } from "../../../shared/date/utcDays";
import type {
  ScheduleId,
  Task,
} from "../../../core/schedule/types";
import type { VisibleRow } from "../../row/model/visibleRow";
import type { DragBarGeometry } from "../model/dragDates";
import { useTimelineDragDates } from "./useTimelineDragDates";

const TASK_A = "00000000-0000-4000-8000-000000000001" as ScheduleId;
const TASK_B = "00000000-0000-4000-8000-000000000002" as ScheduleId;

const TIMELINE_START = parseDate("2026-04-01");
const PX_PER_DAY = 10;
const ROW_HEIGHT = 24;
const BAR_HEIGHT = 16;
const BODY_HEIGHT = 200;

const dateToX = (d: Date) => daysBetween(TIMELINE_START, d) * PX_PER_DAY;
const xToDate = (x: number) => addDays(TIMELINE_START, x / PX_PER_DAY);

function makeTask(
  id: ScheduleId,
  start: string,
  end: string,
  name = "task",
): Task {
  return {
    id,
    name,
    start,
    end,
    assigneeIds: [],
    status: "not-started",
    progress: 0,
    confidence: "committed",
    predecessors: [],
    milestoneId: null,
  };
}

const taskA = makeTask(TASK_A, "2026-04-01", "2026-04-03", "A");
const taskB = makeTask(TASK_B, "2026-04-01", "2026-04-03", "B");

const defaultVisibleRows: VisibleRow[] = [
  { type: "task", task: taskA, y: 12 },
  { type: "task", task: taskB, y: 40 },
];

const moveGeometry: DragBarGeometry = {
  taskId: TASK_A,
  kind: "move",
  barLeft: 30,
  barWidth: 30,
  barTop: 4,
  originX: 10,
};

type HookOptions = {
  visibleRows?: readonly VisibleRow[];
  scrollY?: number;
  onBarDragActiveChange?: (active: boolean) => void;
};

function renderDragDatesHook(options: HookOptions = {}) {
  const selectedTaskIds = new Set<ScheduleId>([TASK_A]);
  return renderHook(() =>
    useTimelineDragDates({
      visibleRows: options.visibleRows ?? defaultVisibleRows,
      selectedTaskIds,
      timelineStart: TIMELINE_START,
      xToDate,
      pxPerDay: PX_PER_DAY,
      dateToX,
      scrollY: options.scrollY ?? 0,
      rowHeight: ROW_HEIGHT,
      barHeight: BAR_HEIGHT,
      bodyHeight: BODY_HEIGHT,
      onBarDragActiveChange: options.onBarDragActiveChange,
    }),
  );
}

describe("useTimelineDragDates", () => {
  // feature: EDIT-02
  // spec: EDIT-02-PREVIEW-HOOK
  it("builds a move preview from barLeft 30 (originX 10) as dates 2026-04-03 to 2026-04-05", () => {
    const { result } = renderDragDatesHook();

    act(() => {
      result.current.onDragGeometry(moveGeometry);
    });

    expect(result.current.dragPreviews).toHaveLength(1);
    const preview = result.current.dragPreviews![0]!;
    expect(preview.start).toBe("2026-04-03");
    expect(preview.end).toBe("2026-04-05");
    expect(preview.barLeft).toBe(30);
  });

  // feature: EDIT-02
  // spec: EDIT-02-PREVIEW-HOOK
  it("clears drag previews on Escape after a preview is showing", () => {
    const cancel = vi.fn();
    const { result } = renderDragDatesHook();

    act(() => {
      result.current.onDragGeometry(moveGeometry);
    });
    expect(result.current.dragPreviews).toHaveLength(1);

    act(() => {
      result.current.registerDragCancel(cancel);
    });

    act(() => {
      window.dispatchEvent(
        new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
      );
    });

    expect(cancel).toHaveBeenCalledTimes(1);
    expect(result.current.dragPreviews).toBeNull();
  });

  // feature: EDIT-02
  // spec: EDIT-02-PREVIEW-HOOK
  it("keeps drag previews when Escape is pressed with altKey", () => {
    const { result } = renderDragDatesHook();

    act(() => {
      result.current.onDragGeometry(moveGeometry);
    });
    expect(result.current.dragPreviews).toHaveLength(1);

    act(() => {
      window.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "Escape",
          altKey: true,
          bubbles: true,
        }),
      );
    });

    expect(result.current.dragPreviews).toHaveLength(1);
    expect(result.current.dragPreviews![0]!.start).toBe("2026-04-03");
  });

  // feature: EDIT-02, EDIT-03
  // spec: EDIT-03-OBSTACLES
  it("skips the dragged task and places the other bar at y 20 when scrollY is 24", () => {
    const { result } = renderDragDatesHook({ scrollY: 24 });

    act(() => {
      result.current.onDragGeometry(moveGeometry);
    });

    expect(result.current.dragObstacles.length).toBeGreaterThanOrEqual(1);
    expect(result.current.dragObstacles).toHaveLength(1);
    expect(result.current.dragObstacles[0]!.y).toBe(20);
  });

  // feature: EDIT-02
  // spec: EDIT-02-PREVIEW-HOOK
  it("reports drag active true while a preview exists and false after geometry is cleared", () => {
    const onBarDragActiveChange = vi.fn();
    const { result } = renderDragDatesHook({ onBarDragActiveChange });

    act(() => {
      result.current.onDragGeometry(moveGeometry);
    });

    expect(result.current.dragPreviews).toHaveLength(1);
    expect(onBarDragActiveChange).toHaveBeenCalledWith(true);

    act(() => {
      result.current.onDragGeometry(null);
    });

    expect(onBarDragActiveChange).toHaveBeenCalledWith(false);
  });
});

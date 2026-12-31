// 責務: 扱いと日付からイナズマ線の折れ位置を返す。
import {
  BUILTIN_STATUS_ITEMS,
  statusRoleFor,
  type StatusItem,
  type StatusRole,
} from "../../../core/catalog/statusCatalog";

export type TaskDates = { status: string; start: string; end: string };

function taskDatePeriod(
  task: TaskDates,
  today: string,
): "beforeStart" | "inRange" | "afterEnd" {
  if (today < task.start) return "beforeStart";
  if (task.end < today) return "afterEnd";
  return "inRange";
}

function lightningDateForRole(
  role: StatusRole | null,
  task: TaskDates,
  today: string,
): string {
  if (role === null || role === "unmanaged") return today;
  const period = taskDatePeriod(task, today);
  if (role === "not-started") {
    if (period === "beforeStart") return today;
    if (period === "inRange") return task.start;
    return task.end;
  }
  if (role === "started") {
    if (period === "beforeStart") return task.start;
    if (period === "inRange") return today;
    return task.end;
  }
  if (period === "beforeStart" || period === "inRange") return task.end;
  return today;
}

/**
 * 本日線を折る日付。進捗率は見ない。一覧の扱いと日付から決める。
 */
export function lightningDate(
  task: TaskDates,
  today: string,
  statuses: readonly StatusItem[] = BUILTIN_STATUS_ITEMS,
): string {
  const role = statusRoleFor(statuses, task.status);
  return lightningDateForRole(role, task, today);
}
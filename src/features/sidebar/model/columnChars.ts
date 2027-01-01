// 責務: 左一覧の担当列とステータス列の表示幅用の文字数を、行全体から数える。

import {
  assigneeColumnChars,
  assigneeSidebarLabel,
  duplicateMemberNamesFromCatalog,
  resolveAssigneeRowDisplay,
} from "../../catalogs/model/assigneeDisplay";
import type { Member, MemberId } from "../../../core/catalog/memberTypes";
import type { StatusItem } from "../../../core/catalog/statusCatalog";
import {
  resolveStatusSidebarDisplay,
  statusColumnChars,
  statusSidebarColumnLabel,
} from "../../catalogs/model/statusDisplay";
import type { VisibleRow } from "../../row/model/visibleRow";

export function sidebarAssigneeColumnChars(
  rows: VisibleRow[],
  memberCatalog: Map<MemberId, Member> | null,
): number {
  const assigneeDuplicateNames = duplicateMemberNamesFromCatalog(memberCatalog);
  return assigneeColumnChars(
    rows.flatMap((row) => {
      if (row.type !== "task") return [];
      const display = resolveAssigneeRowDisplay(
        row.task.assigneeIds,
        memberCatalog,
        assigneeDuplicateNames,
      );
      return [display.kind === "unassigned" ? "未割当" : assigneeSidebarLabel(display)];
    }),
  );
}

export function sidebarStatusColumnChars(
  rows: VisibleRow[],
  statuses: readonly StatusItem[],
): number {
  return statusColumnChars(
    rows.flatMap((row) => {
      if (row.type !== "task") return [];
      const display = resolveStatusSidebarDisplay(statuses, row.task.status);
      return [statusSidebarColumnLabel(display)];
    }),
  );
}
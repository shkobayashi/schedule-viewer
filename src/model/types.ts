import type { FieldFiltersState } from "../features/filter/model/fieldFiltersTypes";
import type { SummarySpan } from "../features/summary-bar/model/summary";
import type { MemberId } from "../core/catalog/memberTypes";
import type { ScheduleId, Task, TaskConfidence } from "../core/schedule/types";

export type HierarchyRowKind = "top" | "middle" | "taskParent";

/** "all"、"not-done"（完了以外）、またはステータスの `id`。 */
export type StatusFilter = string;

export type ConfidenceFilter = "all" | TaskConfidence;

export type OverdueFilter = "all" | "overdue";

export type RelationFilter = "all" | "broken";

/** フィルタ値。実データの空文字とは分ける。 */
export const UNASSIGNED_FILTER = "unassigned";

export const UNASSIGNED_LABEL = "割り当てなし";

/** マイルストン未設定タスクのみに絞るフィルタ値（UUID と区別する）。 */
export const NO_MILESTONE_FILTER = "none";

export function isUnassignedAssignees(assigneeIds: readonly MemberId[]): boolean {
  return assigneeIds.length === 0;
}

export type ScheduleFilters = {
  /** "all" | "unassigned" | メンバー id */
  assignee: string;
  status: StatusFilter;
  confidence: ConfidenceFilter;
  overdue: OverdueFilter;
  relation: RelationFilter;
  /** "all" | "none" | マイルストン id */
  milestone: string;
  /** 空配列はタグで絞らない。要素はファイル内のタグ名そのもの */
  tags: string[];
  search: string;
  noteSearch: string;
  /** 追加項目の key ごとの条件。効いているキーだけを持つ */
  fieldFilters?: FieldFiltersState;
};

export type VisibleRow =
  | {
      type: "category";
      id: ScheduleId;
      label: string;
      y: number;
      collapsed: boolean;
      summary: SummarySpan | null;
      /** 配下タスクの平均進捗（整数）。タスクが無いときは null。 */
      rollupPercent: number | null;
    }
  | {
      type: "group";
      id: ScheduleId;
      categoryId: ScheduleId;
      category: string;
      label: string;
      y: number;
      collapsed: boolean;
      summary: SummarySpan | null;
      /** 配下タスクの平均進捗（整数）。タスクが無いときは null。 */
      rollupPercent: number | null;
    }
  | {
      type: "hierarchy";
      id: ScheduleId;
      label: string;
      y: number;
      collapsed: boolean;
      summary: SummarySpan | null;
      rollupPercent: number | null;
      levelIndex: number;
      depth: number;
      rowKind: HierarchyRowKind;
      ancestorIds: ScheduleId[];
      /** 2 段のとき、地と帯の両方を付ける行 */
      alsoTaskParent?: boolean;
    }
  | {
      type: "task";
      task: Task;
      y: number;
      /** 説明の試しの計画で画面用にだけ挿した行。文書には無い。 */
      explanationTrial?: {
        patternId: string;
        color: string;
      };
    };

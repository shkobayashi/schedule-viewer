// 責務: スケジュール絞り込み条件の型と定数を置く。

import type { TaskConfidence } from "../../../core/schedule/types";
import type { FieldFiltersState } from "./fieldFiltersTypes";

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
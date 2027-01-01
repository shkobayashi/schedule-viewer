// 責務: タイムラインと一覧で共有する可視行の型を置く。

import type { SummarySpan } from "../../summary-bar/model/summary";
import type { ScheduleId, Task } from "../../../core/schedule/types";

export type HierarchyRowKind = "top" | "middle" | "taskParent";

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
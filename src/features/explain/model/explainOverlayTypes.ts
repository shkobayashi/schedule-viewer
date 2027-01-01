// 責務: 説明の印と重ね合わせの型を置く。
import type { ExplanationViewState } from "./explainView";
import type {
  Category,
  Milestone,
  MilestoneGroup,
  OutlineRoot,
  ScheduleId,
  SpeechBubble,
} from "../../../core/schedule/types";
import type { VisibleRow } from "../../row/model/visibleRow";

export type ExplanationMarkKind = "change" | "ask";

export type ExplanationMark = {
  taskId?: ScheduleId;
  date?: string;
  milestoneId?: ScheduleId;
  milestoneGroupId?: ScheduleId;
  bubbleId?: ScheduleId;
  kind: ExplanationMarkKind;
  label: string;
  number?: number;
  /** Normalized `#rrggbb` when the caller set `color`. */
  color?: string;
};

export type ExplainOverlayValidationContext = {
  categories: Category[];
  outline: OutlineRoot | undefined;
  milestones: readonly Milestone[];
  milestoneGroups: readonly MilestoneGroup[];
  hiddenMilestoneGroupIds: readonly ScheduleId[];
  explanationView?: ExplanationViewState | null;
  collapsed: ReadonlySet<string>;
  visibleRows: readonly VisibleRow[];
  bubbles?: readonly SpeechBubble[];
};

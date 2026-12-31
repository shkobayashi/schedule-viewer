import type { MemberId } from "../catalog/memberTypes";

export type ScheduleFieldType = "text" | "number" | "date" | "choice";

export type ScheduleFieldDef = {
  key: string;
  name: string;
  type: ScheduleFieldType;
  meaning?: string;
  instruction?: string;
  required?: true;
  default?: string | number;
  percent?: true;
  choices?: string[];
};

export type ScheduleLevelDef = {
  name: string;
  meaning: string;
  instruction?: string;
};

export type OutlineBranch = {
  id: ScheduleId;
  name: string;
  children: OutlineChild[];
};

export type OutlineChild = OutlineBranch | Task;

export type OutlineRoot = OutlineChild[];

export type ScheduleId = string;

export const SCHEDULE_SCHEMA_VERSION = 9;

/** マイルストン帯の行。タスクのカテゴリ・グループとは別。 */
export type MilestoneGroup = {
  id: ScheduleId;
  name: string;
};

/** ステータス一覧の項目の `id`。一覧に無い値も文書には書ける。 */
export type TaskStatus = string;

/** 日付を合意したかどうか。着手や進捗とは独立。 */
export type TaskConfidence = "tentative" | "committed";

export type TaskTodoItem = {
  text: string;
  done: boolean;
};

export type TaskFieldValues = Record<string, string | number>;

export type Task = {
  id: ScheduleId;
  name: string;
  start: string;
  end: string;
  /** 担当メンバー id の並び。空は未割当。 */
  assigneeIds: MemberId[];
  status: TaskStatus;
  /** 色の一覧の id。無いときは JSON に含めない。 */
  colorId?: string;
  progress: number;
  confidence: TaskConfidence;
  /** このタスクの開始前に終わる先行タスク。後続は他タスクの predecessors から導く。 */
  predecessors: ScheduleId[];
  /** このタスクが間に合わせるマイルストン。未設定なら超過判定しない。 */
  milestoneId: ScheduleId | null;
  /** 進捗を件数で決める任意の項目。1件以上あるときだけ JSON に含める。 */
  todos?: TaskTodoItem[];
  /** 説明用の任意タグ。未設定または空のときは JSON に含めない。 */
  tags?: string[];
  /** 補足説明。未設定または空白のみのときは JSON に含めない。 */
  note?: string;
  /** 追加項目の値。定義の key だけ。1件以上あるときだけ JSON に含める。 */
  fieldValues?: TaskFieldValues;
};

/** タスクではない到達点。期間は持たず、日付と確度が決まる。 */
export type Milestone = {
  id: ScheduleId;
  name: string;
  date: string;
  /** 日付を合意したかどうか。着手や進捗とは独立。 */
  confidence: TaskConfidence;
  groupId: ScheduleId;
};

/** 終わってから始まる前後とは別の、2タスク間の繋がり。 */
export type TaskConnection = {
  taskIds: [ScheduleId, ScheduleId];
  label: string;
};

export type BubbleAnchor = "n" | "ne" | "e" | "se" | "s" | "sw" | "w" | "nw";

export type BubbleAttachSide = "top" | "right" | "bottom" | "left";

export type BubbleAttach = {
  side: BubbleAttachSide;
  ratio: number;
};

export type SpeechBubbleTarget =
  | { kind: "row"; id: ScheduleId }
  | { kind: "bar"; id: ScheduleId }
  | { kind: "milestone"; id: ScheduleId }
  | { kind: "predecessor"; id: ScheduleId; peer: ScheduleId }
  | { kind: "connection"; id: ScheduleId; peer: ScheduleId }
  | { kind: "bubble"; id: ScheduleId };

/** 吹き出し本文のサイズ。`md`（12px）は省略する。 */
export type SpeechBubbleFontSize = "sm" | "lg";

/** 行に付く吹き出し。 */
export type SpeechBubble = {
  id: ScheduleId;
  target: SpeechBubbleTarget;
  attach: BubbleAttach;
  dx: number;
  dy: number;
  width: number;
  text: string;
  /** 吹き出し本体の地。小文字 `#rrggbb` で保存する。 */
  fill?: string;
  /** 吹き出し本文の色。省略時はテーマの文字色。 */
  textColor?: string;
  /** 太字。`true` のときだけ JSON に書く。 */
  bold?: true;
  /** 本文のサイズ。省略時は中（12px）。 */
  fontSize?: SpeechBubbleFontSize;
  /** 本文の横方向の寄せ。省略時は左（CSS の start）。 */
  textAlign?: "center" | "right";
};

export type ScheduleDocument = {
  schemaVersion: typeof SCHEDULE_SCHEMA_VERSION;
  title: string;
  milestoneGroups: MilestoneGroup[];
  milestones: Milestone[];
  /** 1件以上あるときだけ JSON に含める。 */
  connections?: TaskConnection[];
  /** 1件以上あるときだけ JSON に含める。 */
  bubbles?: SpeechBubble[];
  categories: Category[];
  levels?: ScheduleLevelDef[];
  outline?: OutlineRoot;
};

/** カテゴリとタスクの間。日付は持たず、配下タスクのまとまり。 */
export type TaskGroup = {
  id: ScheduleId;
  name: string;
  tasks: Task[];
};

export type Category = {
  id: ScheduleId;
  name: string;
  groups: TaskGroup[];
};

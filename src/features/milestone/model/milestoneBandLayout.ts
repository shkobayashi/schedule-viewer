// 責務: マイルストン帯の段、名前の幅、切り詰め、点線の幾何を扱う。

import { parseDate } from "../../../shared/date/dates";
import { daysBetween } from "../../../shared/date/utcDays";
import {
  chartPxToDays,
  dateToContentX,
} from "../../../shared/chart-space/model/chartDateScale";
import { monthHeaderLabelWidth } from "../../../shared/chart-space/model/monthHeader";
import type {
  Milestone,
  MilestoneGroup,
  ScheduleId,
} from "../../../core/schedule/types";
import {
  milestoneBandStageYAfterBlock,
  milestoneBandStageYFromAccumulated,
  milestoneGroupLocalYFromLane,
  milestoneGroupLocalYToBandStageY,
  type MilestoneBandStageY,
  type MilestoneGroupLocalY,
} from "./milestoneBandY";

const ORIGIN = parseDate("2020-01-01");

/** ひし形の右端から名前の左端までの空き。画面と書き出しの文字もこの値。 */
export const MILESTONE_LABEL_GAP = 5;

/** 画面のマイルストン名の幅上限（全角文字数）。 */
export const MILESTONE_SCREEN_LABEL_MAX_FULLWIDTH_CHARS = 24;

/** 画面用の名前幅上限。月ラベルと同じ太字見積もり。 */
export function milestoneScreenLabelMaxWidthPx(fontSize: number): number {
  return monthHeaderLabelWidth(
    "あ".repeat(MILESTONE_SCREEN_LABEL_MAX_FULLWIDTH_CHARS),
    fontSize,
  );
}

export function milestoneLabelWidth(name: string, fontSize: number): number {
  let width = 0;
  for (const ch of name) {
    width += ch.charCodeAt(0) > 0xff ? fontSize : fontSize * 0.62;
  }
  return width;
}

export function truncateMilestoneLabel(
  name: string,
  maxWidthPx: number,
  fontSize: number,
): string {
  if (maxWidthPx <= 0) return "";
  const fullWidth = milestoneLabelWidth(name, fontSize);
  if (fullWidth <= maxWidthPx) return name;
  const ellipsis = "…";
  const ellipsisWidth = milestoneLabelWidth(ellipsis, fontSize);
  let width = 0;
  let out = "";
  for (const ch of name) {
    const chWidth = ch.charCodeAt(0) > 0xff ? fontSize : fontSize * 0.62;
    if (width + chWidth + ellipsisWidth > maxWidthPx) break;
    out += ch;
    width += chWidth;
  }
  if (out.length > 0) return `${out}${ellipsis}`;
  return ellipsisWidth <= maxWidthPx ? ellipsis : "";
}

export type MilestoneLayoutMode = "screen" | "export";

export type MilestoneBandBlockLayout = {
  group: MilestoneGroup;
  offsetY: MilestoneBandStageY;
  height: number;
  milestones: Milestone[];
  lanes: Map<ScheduleId, number>;
  displayLabels: Map<ScheduleId, string>;
  centerYById: Map<ScheduleId, MilestoneGroupLocalY>;
};

export type MilestoneBandLayout = {
  blocks: MilestoneBandBlockLayout[];
  totalHeight: number;
  centerYById: Map<ScheduleId, MilestoneBandStageY>;
  displayLabels: Map<ScheduleId, string>;
};

type Interval = { start: number; end: number; lane: number };

function dayIndex(date: string): number {
  return daysBetween(ORIGIN, parseDate(date));
}

function diamondInterval(
  day: number,
  diamondSize: number,
  pxPerDay: number,
): { start: number; end: number } {
  const half = chartPxToDays(diamondSize / 2, pxPerDay);
  return { start: day - half, end: day + half };
}

function exportInterval(
  day: number,
  name: string,
  diamondSize: number,
  fontSize: number,
  pxPerDay: number,
): { start: number; end: number } {
  const half = chartPxToDays(diamondSize / 2, pxPerDay);
  const textEnd =
    day +
    chartPxToDays(
      diamondSize / 2 +
        MILESTONE_LABEL_GAP +
        milestoneLabelWidth(name, fontSize),
      pxPerDay,
    );
  return { start: day - half, end: Math.max(day + half, textEnd) };
}

function layoutLanesByIntervals(
  sorted: Milestone[],
  intervalFor: (milestone: Milestone) => { start: number; end: number },
): Map<ScheduleId, number> {
  const freeLanes: number[] = [];
  const active: Interval[] = [];
  let nextLane = 0;
  const lanes = new Map<ScheduleId, number>();

  const release = (end: number) => {
    while (active.length > 0 && active[0]!.end <= end) {
      pushMin(freeLanes, popMinByEnd(active).lane);
    }
  };

  for (const milestone of sorted) {
    const { start, end } = intervalFor(milestone);
    release(start);
    const lane = freeLanes.length > 0 ? popMin(freeLanes) : nextLane++;
    pushMinByEnd(active, { start, end, lane });
    lanes.set(milestone.id, lane);
  }
  return lanes;
}

function sortMilestones(milestones: Milestone[]): Milestone[] {
  return [...milestones].sort(
    (a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id),
  );
}

export function layoutMilestonesInGroup(
  milestones: Milestone[],
  pxPerDay: number,
  fontSize: number,
  diamondSize: number,
  mode: MilestoneLayoutMode,
): Map<ScheduleId, number> {
  const sorted = sortMilestones(milestones);
  if (mode === "export") {
    return layoutLanesByIntervals(sorted, (milestone) =>
      exportInterval(
        dayIndex(milestone.date),
        milestone.name,
        diamondSize,
        fontSize,
        pxPerDay,
      ),
    );
  }
  return layoutLanesByIntervals(sorted, (milestone) =>
    diamondInterval(dayIndex(milestone.date), diamondSize, pxPerDay),
  );
}

function displayLabelsForScreen(
  milestones: Milestone[],
  lanes: Map<ScheduleId, number>,
  diamondSize: number,
  fontSize: number,
  milestoneContentX: (date: string) => number,
): Map<ScheduleId, string> {
  const labels = new Map<ScheduleId, string>();
  const byLane = new Map<number, Milestone[]>();
  for (const milestone of milestones) {
    const lane = lanes.get(milestone.id) ?? 0;
    const list = byLane.get(lane) ?? [];
    list.push(milestone);
    byLane.set(lane, list);
  }
  for (const list of byLane.values()) {
    const sorted = sortMilestones(list);
    for (let i = 0; i < sorted.length; i += 1) {
      const milestone = sorted[i]!;
      const x = milestoneContentX(milestone.date);
      const next = sorted[i + 1];
      let maxWidth = milestoneScreenLabelMaxWidthPx(fontSize);
      if (next) {
        const nextX = milestoneContentX(next.date);
        maxWidth = Math.min(
          maxWidth,
          Math.max(0, nextX - x - diamondSize - MILESTONE_LABEL_GAP),
        );
      }
      labels.set(
        milestone.id,
        truncateMilestoneLabel(milestone.name, maxWidth, fontSize),
      );
    }
  }
  return labels;
}

export function layoutMilestoneBand(
  milestoneGroups: MilestoneGroup[],
  milestones: Milestone[],
  visibleGroupIds: ReadonlySet<ScheduleId>,
  pxPerDay: number,
  fontSize: number,
  diamondSize: number,
  laneHeight: number,
  mode: MilestoneLayoutMode,
  hiddenMilestoneIds: ReadonlySet<ScheduleId> = new Set(),
): MilestoneBandLayout {
  const blocks: MilestoneBandBlockLayout[] = [];
  const centerYById = new Map<ScheduleId, MilestoneBandStageY>();
  const displayLabels = new Map<ScheduleId, string>();
  let offsetY = 0;

  const milestoneContentX = (date: string) =>
    dateToContentX(ORIGIN, parseDate(date), pxPerDay);

  for (const group of milestoneGroups) {
    if (!visibleGroupIds.has(group.id)) continue;
    const groupMilestones = milestones.filter(
      (item) =>
        item.groupId === group.id && !hiddenMilestoneIds.has(item.id),
    );
    if (groupMilestones.length === 0) continue;
    const lanes = layoutMilestonesInGroup(
      groupMilestones,
      pxPerDay,
      fontSize,
      diamondSize,
      mode,
    );
    const laneCount = Math.max(...lanes.values(), 0) + 1;
    const height = laneCount * laneHeight;
    const blockLabels =
      mode === "screen"
        ? displayLabelsForScreen(
            groupMilestones,
            lanes,
            diamondSize,
            fontSize,
            milestoneContentX,
          )
        : new Map(
            groupMilestones.map((milestone) => [milestone.id, milestone.name]),
          );
    const blockCenterY = new Map<ScheduleId, MilestoneGroupLocalY>();
    const blockOffsetY = milestoneBandStageYFromAccumulated(offsetY);
    for (const milestone of groupMilestones) {
      const lane = lanes.get(milestone.id) ?? 0;
      const localCenterY = milestoneGroupLocalYFromLane(lane, laneHeight);
      blockCenterY.set(milestone.id, localCenterY);
      centerYById.set(
        milestone.id,
        milestoneGroupLocalYToBandStageY(localCenterY, blockOffsetY),
      );
      displayLabels.set(milestone.id, blockLabels.get(milestone.id) ?? milestone.name);
    }
    blocks.push({
      group,
      offsetY: blockOffsetY,
      height,
      milestones: groupMilestones,
      lanes,
      displayLabels: blockLabels,
      centerYById: blockCenterY,
    });
    offsetY += height;
  }

  return { blocks, totalHeight: offsetY, centerYById, displayLabels };
}

export function milestoneBandHeightPx(
  milestoneGroups: MilestoneGroup[],
  milestones: Milestone[],
  visibleGroupIds: ReadonlySet<ScheduleId>,
  pxPerDay: number,
  fontSize: number,
  diamondSize: number,
  laneHeight: number,
  mode: MilestoneLayoutMode = "screen",
  hiddenMilestoneIds: ReadonlySet<ScheduleId> = new Set(),
): number {
  return layoutMilestoneBand(
    milestoneGroups,
    milestones,
    visibleGroupIds,
    pxPerDay,
    fontSize,
    diamondSize,
    laneHeight,
    mode,
    hiddenMilestoneIds,
  ).totalHeight;
}

/** @deprecated 書き出しの単一ブロック用。layoutMilestoneBand を使う。 */
export function layoutMilestones(
  milestones: Milestone[],
  pxPerDay: number,
  fontSize: number,
  diamondSize: number,
  mode: MilestoneLayoutMode = "export",
): Map<ScheduleId, number> {
  const pseudoGroup: MilestoneGroup = {
    id: "00000000-0000-4000-8000-000000000000",
    name: "",
  };
  const layout = layoutMilestoneBand(
    [pseudoGroup],
    milestones.map((milestone) => ({ ...milestone, groupId: pseudoGroup.id })),
    new Set([pseudoGroup.id]),
    pxPerDay,
    fontSize,
    diamondSize,
    1,
    mode,
  );
  const lanes = new Map<ScheduleId, number>();
  const block = layout.blocks[0];
  if (block) {
    for (const [id, lane] of block.lanes) lanes.set(id, lane);
  }
  return lanes;
}

/** 未確定のひし形の輪郭の太さ。 */
export function milestoneDiamondOutlineWidth(diamondSize: number): number {
  return Math.max(1, Math.round(diamondSize * 0.18));
}

/** 点線の破線パターン。画面・書き出しで同じ値。 */
export const MILESTONE_GUIDE_DASH = [4, 3] as const;

/** マイルストン点線の下線と、帯内縦線。原点はひし形の中心。 */
export function milestoneMarkGuideGeometry(
  diamondSize: number,
  fontSize: number,
  displayName: string,
  laneCenterYInBlock: MilestoneGroupLocalY,
  blockOffsetY: MilestoneBandStageY,
  milestoneBandTotalHeight: number,
): {
  underlineY: number;
  underlineX1: number;
  underlineX2: number;
  bandVerticalY2: number;
} {
  const radius = diamondSize / 2;
  const underlineGapBelowVertex = Math.max(
    2,
    Math.round(diamondSize * 0.12),
  );
  const underlineY = radius + underlineGapBelowVertex;
  const labelWidth = displayName
    ? milestoneLabelWidth(displayName, fontSize)
    : 0;
  const underlineX1 = -radius;
  const underlineX2 =
    labelWidth > 0
      ? radius + MILESTONE_LABEL_GAP + labelWidth
      : radius;
  const laneCenterBandY = milestoneGroupLocalYToBandStageY(
    laneCenterYInBlock,
    blockOffsetY,
  );
  const bandVerticalY2 = milestoneBandTotalHeight - laneCenterBandY;
  return { underlineY, underlineX1, underlineX2, bandVerticalY2 };
}

export function milestoneGroupIdAtBandY(
  blocks: MilestoneBandBlockLayout[],
  y: MilestoneBandStageY,
): ScheduleId | null {
  for (const block of blocks) {
    const blockBottom = milestoneBandStageYAfterBlock(block);
    if (y >= block.offsetY && y < blockBottom) {
      return block.group.id;
    }
  }
  return null;
}

/** 左のグループ名行の単クリック。全部オフならそのグループを全部オン、一つでもオンなら全部オフ。 */
export function toggleMilestoneGuideLinesForGroup(
  guideLineIds: ReadonlySet<ScheduleId>,
  groupMilestoneIds: readonly ScheduleId[],
): ReadonlySet<ScheduleId> {
  if (groupMilestoneIds.length === 0) return guideLineIds;
  const anyOn = groupMilestoneIds.some((id) => guideLineIds.has(id));
  const next = new Set(guideLineIds);
  if (anyOn) {
    for (const id of groupMilestoneIds) next.delete(id);
  } else {
    for (const id of groupMilestoneIds) next.add(id);
  }
  return next;
}

function pushMin(heap: number[], value: number): void {
  heap.push(value);
  siftUp(heap, heap.length - 1, (item) => item);
}

function popMin(heap: number[]): number {
  return popMinBy(heap, (item) => item);
}

function pushMinByEnd(heap: Interval[], value: Interval): void {
  heap.push(value);
  siftUp(heap, heap.length - 1, (item) => item.end);
}

function popMinByEnd(heap: Interval[]): Interval {
  return popMinBy(heap, (item) => item.end);
}

function siftUp<T>(heap: T[], index: number, key: (item: T) => number): void {
  let i = index;
  while (i > 0) {
    const parent = (i - 1) >> 1;
    if (key(heap[parent]!) <= key(heap[i]!)) break;
    const current = heap[i]!;
    heap[i] = heap[parent]!;
    heap[parent] = current;
    i = parent;
  }
}

function popMinBy<T>(heap: T[], key: (item: T) => number): T {
  const top = heap[0]!;
  const last = heap.pop()!;
  if (heap.length === 0) return top;
  heap[0] = last;
  let i = 0;
  for (;;) {
    const left = i * 2 + 1;
    const right = left + 1;
    let smallest = i;
    if (left < heap.length && key(heap[left]!) < key(heap[smallest]!)) {
      smallest = left;
    }
    if (right < heap.length && key(heap[right]!) < key(heap[smallest]!)) {
      smallest = right;
    }
    if (smallest === i) break;
    const current = heap[i]!;
    heap[i] = heap[smallest]!;
    heap[smallest] = current;
    i = smallest;
  }
  return top;
}
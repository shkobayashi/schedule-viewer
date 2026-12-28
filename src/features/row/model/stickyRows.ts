// 責務: 固定見出しの段と、選択行を見せる縦スクロール位置を計算する。

import type { VisibleRow } from "../../../model/types";
import {
  contentYToViewportY,
  viewportYToContentY,
} from "../../../shared/chart-space/model/chartVerticalMap";

/** 固定段に描く1行。`top` はビューポート上端で、負になることがある。 */
export type StickyDraw = {
  index: number;
  top: number;
  clipTop: number;
  clipBottom: number;
};

/** スクロール層から外す行と、その下を描き始める y。 */
export type StickyLayout = {
  draws: StickyDraw[];
  hiddenIndexes: number[];
  clipTop: number;
};

const EMPTY_LAYOUT: StickyLayout = {
  draws: [],
  hiddenIndexes: [],
  clipTop: 0,
};

/** 見出しが最大4段のとき、固定段の高さが scrollY に追いつく回数。 */
const STICKY_REVEAL_ITERATIONS = 6;

type CategorySpan = {
  index: number;
  y: number;
  /** 次のカテゴリ行の添え字。末尾なら行数。 */
  end: number;
};

type GroupSpan = {
  index: number;
  y: number;
  lastTaskBottom: number;
};

/**
 * 展開中で配下がまだ下に残るカテゴリとグループを、上端へ最大2行残す。
 * 行が画面に収まるときと、残す行が無いときは描かない。
 */
export function layoutStickyHeaders(
  rows: readonly VisibleRow[],
  scrollY: number,
  rowHeight: number,
  viewportHeight: number,
): StickyLayout {
  if (rows.length === 0 || rowHeight <= 0) return EMPTY_LAYOUT;
  const contentHeight = rows[rows.length - 1].y + rowHeight;
  if (contentHeight <= viewportHeight) return EMPTY_LAYOUT;

  if (rows.some((row) => row.type === "hierarchy")) {
    return layoutStickyHierarchyHeaders(rows, scrollY, rowHeight, viewportHeight);
  }

  const category = currentCategory(rows, scrollY, rowHeight);
  if (category == null) return EMPTY_LAYOUT;

  const draws: StickyDraw[] = [];
  const hiddenIndexes: number[] = [];
  const nextCategory = nextExpandedCategory(rows, category.index);
  if (nextCategory != null) {
    const nextTop = contentYToViewportY(nextCategory.y, scrollY);
    if (nextTop > 0 && nextTop < rowHeight) {
      draws.push({
        index: category.index,
        top: nextTop - rowHeight,
        clipTop: 0,
        clipBottom: nextTop,
      });
      draws.push({
        index: nextCategory.index,
        top: nextTop,
        clipTop: nextTop,
        clipBottom: rowHeight,
      });
      hiddenIndexes.push(category.index, nextCategory.index);
    } else {
      pushSlot(draws, hiddenIndexes, category.index, 0, rowHeight);
    }
  } else {
    pushSlot(draws, hiddenIndexes, category.index, 0, rowHeight);
  }

  const group = currentGroup(rows, category, scrollY, rowHeight);
  if (group != null) {
    const nextGroup = nextCandidateGroup(rows, category, group.index, rowHeight);
    if (nextGroup != null) {
      const nextTop = contentYToViewportY(nextGroup.y, scrollY);
      if (nextTop > rowHeight && nextTop < rowHeight * 2) {
        draws.push({
          index: group.index,
          top: nextTop - rowHeight,
          clipTop: rowHeight,
          clipBottom: nextTop,
        });
        draws.push({
          index: nextGroup.index,
          top: nextTop,
          clipTop: nextTop,
          clipBottom: nextTop + rowHeight,
        });
        hiddenIndexes.push(group.index, nextGroup.index);
      } else {
        pushSlot(draws, hiddenIndexes, group.index, rowHeight, rowHeight * 2);
      }
    } else {
      pushSlot(draws, hiddenIndexes, group.index, rowHeight, rowHeight * 2);
    }
  }

  const clipTop = draws.reduce((max, draw) => Math.max(max, draw.clipBottom), 0);
  return { draws, hiddenIndexes, clipTop };
}

/**
 * タスクの上端が固定段の下に来る scrollY。
 * 収まる一覧では taskY を返す。0 未満にはしない。
 */
export function scrollYToRevealTask(
  rows: readonly VisibleRow[],
  taskY: number,
  rowHeight: number,
  viewportHeight: number,
): number {
  let nextScrollY = taskY;
  for (let attempt = 0; attempt < STICKY_REVEAL_ITERATIONS; attempt += 1) {
    const layout = layoutStickyHeaders(rows, nextScrollY, rowHeight, viewportHeight);
    if (contentYToViewportY(taskY, nextScrollY) >= layout.clipTop) return nextScrollY;
    nextScrollY = Math.max(0, taskY - layout.clipTop);
  }
  return nextScrollY;
}

/**
 * 選択時用。行が見えていれば currentScrollY のまま。
 * 上に隠れていれば固定段の下へ、下にはみ出していれば下端が入るまでだけ動かす。
 */
export function scrollYToShowSelectedTask(
  rows: readonly VisibleRow[],
  taskY: number,
  rowHeight: number,
  viewportHeight: number,
  currentScrollY: number,
): number {
  if (rows.length === 0 || rowHeight <= 0) return currentScrollY;
  const contentHeight = rows[rows.length - 1].y + rowHeight;
  const maxScrollY = Math.max(0, contentHeight - viewportHeight);
  const clampedScrollY = clampScrollY(currentScrollY, maxScrollY);

  if (contentHeight <= viewportHeight) return clampedScrollY;
  if (rowHeight >= viewportHeight) {
    return scrollYToRevealTask(rows, taskY, rowHeight, viewportHeight);
  }

  const layout = layoutStickyHeaders(rows, clampedScrollY, rowHeight, viewportHeight);
  const viewTop = viewportYToContentY(layout.clipTop, clampedScrollY);
  const viewBottom = viewportYToContentY(viewportHeight, clampedScrollY);
  const taskBottom = taskY + rowHeight;

  if (taskBottom > viewTop && taskY < viewBottom) {
    return clampedScrollY;
  }

  if (taskBottom <= viewTop || contentYToViewportY(taskY, clampedScrollY) < 0) {
    return scrollYToRevealTask(rows, taskY, rowHeight, viewportHeight);
  }

  let next = clampScrollY(taskY + rowHeight - viewportHeight, maxScrollY);
  for (let attempt = 0; attempt < STICKY_REVEAL_ITERATIONS; attempt += 1) {
    const nextLayout = layoutStickyHeaders(rows, next, rowHeight, viewportHeight);
    const top = contentYToViewportY(taskY, next);
    if (top >= nextLayout.clipTop && top + rowHeight <= viewportHeight) {
      return next;
    }
    if (top < nextLayout.clipTop) {
      next = clampScrollY(taskY - nextLayout.clipTop, maxScrollY);
      continue;
    }
    next = clampScrollY(taskY + rowHeight - viewportHeight, maxScrollY);
  }
  return next;
}

function clampScrollY(scrollY: number, maxScrollY: number): number {
  return Math.max(0, Math.min(scrollY, maxScrollY));
}

function isStickyHeaderRow(
  row: VisibleRow,
): row is Extract<VisibleRow, { type: "category" | "group" | "hierarchy" }> {
  return (
    row.type === "category" ||
    row.type === "group" ||
    row.type === "hierarchy"
  );
}

function hierarchyHeaderSectionEnd(
  rows: readonly VisibleRow[],
  startIndex: number,
): number {
  const start = rows[startIndex];
  if (start == null) return rows.length;
  if (!isStickyHeaderRow(start)) return rows.length;
  if (start.type === "category") return sectionEnd(rows, startIndex);
  if (start.type === "group") {
    for (let index = startIndex + 1; index < rows.length; index += 1) {
      const row = rows[index];
      if (row.type === "category" || row.type === "group") return index;
    }
    return rows.length;
  }
  if (start.type !== "hierarchy") return rows.length;
  const levelIndex = start.levelIndex;
  for (let index = startIndex + 1; index < rows.length; index += 1) {
    const row = rows[index];
    if (!isStickyHeaderRow(row)) continue;
    if (row.type === "hierarchy" && row.levelIndex <= levelIndex) return index;
    if (row.type === "category") return index;
  }
  return rows.length;
}

function sameAncestorIds(
  a: readonly string[],
  b: readonly string[],
): boolean {
  if (a.length !== b.length) return false;
  for (let index = 0; index < a.length; index += 1) {
    if (a[index] !== b[index]) return false;
  }
  return true;
}

function nextHierarchySibling(
  rows: readonly VisibleRow[],
  headerIndex: number,
): { index: number; y: number } | null {
  const row = rows[headerIndex];
  if (row.type !== "hierarchy") return null;
  const { levelIndex, ancestorIds } = row;
  for (let index = headerIndex + 1; index < rows.length; index += 1) {
    const candidate = rows[index];
    if (!isStickyHeaderRow(candidate)) continue;
    if (candidate.type === "hierarchy") {
      if (candidate.levelIndex < levelIndex) return null;
      if (candidate.levelIndex === levelIndex) {
        if (
          !candidate.collapsed &&
          sameAncestorIds(candidate.ancestorIds, ancestorIds)
        ) {
          return { index, y: candidate.y };
        }
      }
      continue;
    }
    if (candidate.type === "category") return null;
  }
  return null;
}

/** 見ている枝の展開した祖先を、浅い方から段の数だけ上端に残す。 */
function layoutStickyHierarchyHeaders(
  rows: readonly VisibleRow[],
  scrollY: number,
  rowHeight: number,
  viewportHeight: number,
): StickyLayout {
  void viewportHeight;
  const levelCount = rows.reduce(
    (max, row) =>
      row.type === "hierarchy" ? Math.max(max, row.levelIndex + 1) : max,
    0,
  );
  if (levelCount < 1) return EMPTY_LAYOUT;

  let innerIndex: number | null = null;
  for (let index = 0; index < rows.length; index += 1) {
    const row = rows[index];
    if (!isStickyHeaderRow(row)) continue;
    if (row.collapsed) continue;
    const end = hierarchyHeaderSectionEnd(rows, index);
    const lastBottom = rows[end - 1].y + rowHeight;
    if (contentYToViewportY(lastBottom, scrollY) <= 0) continue;
    if (contentYToViewportY(row.y, scrollY) > 0) break;
    innerIndex = index;
  }
  if (innerIndex == null) return EMPTY_LAYOUT;

  const chain: number[] = [];
  const innerRow = rows[innerIndex]!;
  if (innerRow.type === "hierarchy") {
    for (const ancestorId of innerRow.ancestorIds) {
      const ancestorIndex = rows.findIndex((candidate) => {
        if (!isStickyHeaderRow(candidate)) return false;
        return candidate.id === ancestorId;
      });
      if (ancestorIndex >= 0) chain.push(ancestorIndex);
    }
    chain.push(innerIndex);
  } else if (innerRow.type === "group") {
    for (let index = innerIndex - 1; index >= 0; index -= 1) {
      if (rows[index].type === "category") {
        chain.push(index, innerIndex);
        break;
      }
    }
    if (chain.length === 0) chain.push(innerIndex);
  } else {
    chain.push(innerIndex);
  }

  const draws: StickyDraw[] = [];
  const hiddenIndexes: number[] = [];
  for (let slot = 0; slot < chain.length; slot += 1) {
    const index = chain[slot]!;
    const slotMin = slot * rowHeight;
    const slotMax = (slot + 1) * rowHeight;
    const nextSibling = nextHierarchySibling(rows, index);
    if (nextSibling != null) {
      const nextTop = contentYToViewportY(nextSibling.y, scrollY);
      if (nextTop > slotMin && nextTop < slotMax) {
        draws.push({
          index,
          top: nextTop - rowHeight,
          clipTop: slotMin,
          clipBottom: nextTop,
        });
        draws.push({
          index: nextSibling.index,
          top: nextTop,
          clipTop: nextTop,
          clipBottom: nextTop + rowHeight,
        });
        hiddenIndexes.push(index, nextSibling.index);
        continue;
      }
    }
    pushSlot(draws, hiddenIndexes, index, slotMin, slotMax);
  }
  const clipTop = draws.reduce((max, draw) => Math.max(max, draw.clipBottom), 0);
  return { draws, hiddenIndexes, clipTop };
}

function pushSlot(
  draws: StickyDraw[],
  hiddenIndexes: number[],
  index: number,
  top: number,
  bottom: number,
) {
  draws.push({ index, top, clipTop: top, clipBottom: bottom });
  hiddenIndexes.push(index);
}

function sectionEnd(rows: readonly VisibleRow[], categoryIndex: number): number {
  for (let index = categoryIndex + 1; index < rows.length; index += 1) {
    if (rows[index].type === "category") return index;
  }
  return rows.length;
}

function currentCategory(
  rows: readonly VisibleRow[],
  scrollY: number,
  rowHeight: number,
): CategorySpan | null {
  let found: CategorySpan | null = null;
  for (let index = 0; index < rows.length; index += 1) {
    const row = rows[index];
    if (row.type !== "category" || row.collapsed) continue;
    const end = sectionEnd(rows, index);
    const lastBottom = rows[end - 1].y + rowHeight;
    if (contentYToViewportY(lastBottom, scrollY) <= 0) continue;
    if (contentYToViewportY(row.y, scrollY) > 0) break;
    if (contentYToViewportY(row.y, scrollY) < 0 || contentYToViewportY(0, scrollY) < 0) {
      found = { index, y: row.y, end };
    }
  }
  return found;
}

function nextExpandedCategory(
  rows: readonly VisibleRow[],
  afterIndex: number,
): { index: number; y: number } | null {
  for (let index = afterIndex + 1; index < rows.length; index += 1) {
    const row = rows[index];
    if (row.type !== "category" || row.collapsed) continue;
    return { index, y: row.y };
  }
  return null;
}

function candidateGroups(
  rows: readonly VisibleRow[],
  start: number,
  end: number,
  rowHeight: number,
): GroupSpan[] {
  const groups: GroupSpan[] = [];
  for (let index = start; index < end; index += 1) {
    const row = rows[index];
    if (row.type !== "group" || row.collapsed) continue;
    const lastTaskBottom = lastTaskBottomInGroup(rows, index, end, rowHeight);
    if (lastTaskBottom == null) continue;
    groups.push({ index, y: row.y, lastTaskBottom });
  }
  return groups;
}

function lastTaskBottomInGroup(
  rows: readonly VisibleRow[],
  groupIndex: number,
  sectionEndIndex: number,
  rowHeight: number,
): number | null {
  let last: number | null = null;
  for (let index = groupIndex + 1; index < sectionEndIndex; index += 1) {
    const row = rows[index];
    if (row.type === "group" || row.type === "category") break;
    if (row.type === "task") last = row.y + rowHeight;
  }
  return last;
}

function currentGroup(
  rows: readonly VisibleRow[],
  category: CategorySpan,
  scrollY: number,
  rowHeight: number,
): GroupSpan | null {
  const groups = candidateGroups(rows, category.index + 1, category.end, rowHeight);
  const slotTop = viewportYToContentY(rowHeight, scrollY);
  let found: GroupSpan | null = null;
  for (let index = 0; index < groups.length; index += 1) {
    const group = groups[index];
    const hasNext = index + 1 < groups.length;
    if (hasNext && group.lastTaskBottom <= slotTop) continue;
    if (group.y > slotTop) break;
    if (group.y < slotTop || contentYToViewportY(0, scrollY) < 0) found = group;
  }
  return found;
}

function nextCandidateGroup(
  rows: readonly VisibleRow[],
  category: CategorySpan,
  afterIndex: number,
  rowHeight: number,
): GroupSpan | null {
  const groups = candidateGroups(rows, category.index + 1, category.end, rowHeight);
  return groups.find((group) => group.index > afterIndex) ?? null;
}

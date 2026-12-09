import { bubblesEqual, rowNameMap } from "./bubbles";
import type { DiffNavTarget } from "./scheduleDiffEntry";
import type { ScheduleDocument, ScheduleId, SpeechBubble } from "./types";

function bubbleNav(bubbleId: ScheduleId): DiffNavTarget {
  return { kind: "bubble", bubbleId };
}

function indexBubbles(
  list: readonly SpeechBubble[] | undefined,
): Map<ScheduleId, SpeechBubble> {
  const map = new Map<ScheduleId, SpeechBubble>();
  for (const bubble of list ?? []) {
    map.set(bubble.id, bubble);
  }
  return map;
}

function bubbleLine(
  bubble: SpeechBubble,
  names: Map<ScheduleId, string>,
): string {
  const rowName = names.get(bubble.target.id) ?? bubble.target.id;
  return `${rowName} (${bubble.target.id})\ntext: ${bubble.text}`;
}

/** 画面とファイルの bubbles 差分行。行削除による吹き出しの削除は別途。 */
export function appendBubbleScheduleDiff(
  push: (text: string, nav: DiffNavTarget) => void,
  screen: ScheduleDocument,
  file: ScheduleDocument,
  deletedRowIds: ReadonlySet<ScheduleId>,
): void {
  const screenMap = indexBubbles(screen.bubbles);
  const fileMap = indexBubbles(file.bubbles);
  const screenNames = rowNameMap(screen);
  const fileNames = rowNameMap(file);

  for (const bubble of screen.bubbles ?? []) {
    const fileBubble = fileMap.get(bubble.id);
    if (!fileBubble) {
      if (deletedRowIds.has(bubble.target.id)) continue;
      push(
        `追加 吹き出し\n${bubbleLine(bubble, screenNames)}`,
        bubbleNav(bubble.id),
      );
      continue;
    }
    if (!bubblesEqual(bubble, fileBubble)) {
      push(
        `変更 吹き出し\n${bubbleLine(bubble, screenNames)}`,
        bubbleNav(bubble.id),
      );
    }
  }

  for (const bubble of file.bubbles ?? []) {
    if (screenMap.has(bubble.id)) continue;
    push(
      `削除 吹き出し\n${bubbleLine(bubble, fileNames)}`,
      bubbleNav(bubble.id),
    );
  }
}

export function deletedRowIdsFromTaskDiff(
  screen: ScheduleDocument,
  file: ScheduleDocument,
): Set<ScheduleId> {
  const screenRowIds = rowNameMap(screen);
  const deleted = new Set<ScheduleId>();
  for (const id of rowNameMap(file).keys()) {
    if (!screenRowIds.has(id)) deleted.add(id);
  }
  return deleted;
}
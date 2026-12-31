// 責務: 基準スケジュールとの吹き出し差分を分類し、表示用にまとめる。

import { bubblesEqual, collectRowTargetIds, rowNameMap } from "./bubbles";
import type { BaselineDiffClassification } from "../../diff/model/baselineDiffsClassification";
import type {
  ScheduleDocument,
  ScheduleId,
  SpeechBubble,
} from "../../../core/schedule/types";

function indexBubbles(
  list: readonly SpeechBubble[] | undefined,
): Map<ScheduleId, SpeechBubble> {
  const map = new Map<ScheduleId, SpeechBubble>();
  for (const bubble of list ?? []) {
    map.set(bubble.id, bubble);
  }
  return map;
}

function bubbleHeadline(
  bubble: SpeechBubble,
  names: Map<ScheduleId, string>,
): string {
  const rowName = names.get(bubble.target.id) ?? bubble.target.id;
  return `吹き出し ${rowName} (${bubble.target.id}) text: ${bubble.text}`;
}

function classifyBubblePresence(
  inBaseline: boolean,
  inScreen: boolean,
  inFile: boolean,
  baselineEqualsScreen: boolean,
  baselineEqualsFile: boolean,
  screenEqualsFile: boolean,
): BaselineDiffClassification | null {
  if (!inBaseline && inScreen && inFile) {
    return screenEqualsFile ? "同じ" : "異なる";
  }
  if (inBaseline && !inScreen && !inFile) {
    return "同じ";
  }
  if (inBaseline && inScreen && inFile) {
    if (baselineEqualsScreen && baselineEqualsFile) return null;
    if (!baselineEqualsScreen && baselineEqualsFile) return "画面のみ";
    if (baselineEqualsScreen && !baselineEqualsFile) return "ファイルのみ";
    if (!baselineEqualsScreen && !baselineEqualsFile && screenEqualsFile) {
      return "同じ";
    }
    if (!baselineEqualsScreen && !baselineEqualsFile && !screenEqualsFile) {
      return "異なる";
    }
    return null;
  }
  if (inBaseline && !inScreen && inFile) {
    if (baselineEqualsFile) return "画面のみ";
    return "削除と変更";
  }
  if (inBaseline && inScreen && !inFile) {
    if (baselineEqualsScreen) return "ファイルのみ";
    return "削除と変更";
  }
  if (!inBaseline && inScreen && !inFile) return "画面のみ";
  if (!inBaseline && !inScreen && inFile) return "ファイルのみ";
  return null;
}

function bubbleAddDeleteConflict(
  bubble: SpeechBubble,
  side: "screen" | "file",
  baselineRows: Set<ScheduleId>,
  screenRows: Set<ScheduleId>,
  fileRows: Set<ScheduleId>,
): boolean {
  const id = bubble.target.id;
  if (!baselineRows.has(id)) return false;
  if (side === "file") {
    return !screenRows.has(id) && fileRows.has(id);
  }
  return !fileRows.has(id) && screenRows.has(id);
}

function classifyBubbleTriple(
  inB: boolean,
  inS: boolean,
  inF: boolean,
  base: SpeechBubble | undefined,
  scr: SpeechBubble | undefined,
  fil: SpeechBubble | undefined,
  baselineRows: Set<ScheduleId>,
  screenRows: Set<ScheduleId>,
  fileRows: Set<ScheduleId>,
): BaselineDiffClassification | null {
  const baselineEqualsScreen =
    inB && inS && base && scr ? bubblesEqual(base, scr) : true;
  const baselineEqualsFile =
    inB && inF && base && fil ? bubblesEqual(base, fil) : true;
  const screenEqualsFile =
    inS && inF && scr && fil ? bubblesEqual(scr, fil) : true;

  let label = classifyBubblePresence(
    inB,
    inS,
    inF,
    baselineEqualsScreen,
    baselineEqualsFile,
    screenEqualsFile,
  );

  const bubble = scr ?? fil ?? base;
  if (bubble && !inS && inF) {
    if (
      bubbleAddDeleteConflict(
        bubble,
        "file",
        baselineRows,
        screenRows,
        fileRows,
      )
    ) {
      label = "追加と削除";
    }
  }
  if (bubble && inS && !inF) {
    if (
      bubbleAddDeleteConflict(
        bubble,
        "screen",
        baselineRows,
        screenRows,
        fileRows,
      )
    ) {
      label = "追加と削除";
    }
  }

  return label;
}

export function appendBubbleBaselineClassification(
  lines: { label: BaselineDiffClassification; headline: string }[],
  baseline: ScheduleDocument,
  screen: ScheduleDocument,
  file: ScheduleDocument,
): void {
  const baseMap = indexBubbles(baseline.bubbles);
  const screenMap = indexBubbles(screen.bubbles);
  const fileMap = indexBubbles(file.bubbles);
  const baselineRows = collectRowTargetIds(baseline);
  const screenRows = collectRowTargetIds(screen);
  const fileRows = collectRowTargetIds(file);
  const names = rowNameMap(baseline);

  const ids = new Set<ScheduleId>([
    ...baseMap.keys(),
    ...screenMap.keys(),
    ...fileMap.keys(),
  ]);

  for (const id of ids) {
    const inB = baseMap.has(id);
    const inS = screenMap.has(id);
    const inF = fileMap.has(id);
    const base = baseMap.get(id);
    const scr = screenMap.get(id);
    const fil = fileMap.get(id);

    const label = classifyBubbleTriple(
      inB,
      inS,
      inF,
      base,
      scr,
      fil,
      baselineRows,
      screenRows,
      fileRows,
    );

    const bubble = scr ?? fil ?? base;
    if (!bubble || label == null || label === "同じ") continue;
    lines.push({ label, headline: bubbleHeadline(bubble, names) });
  }
}

function mergedBubbleForId(
  inB: boolean,
  inS: boolean,
  inF: boolean,
  _base: SpeechBubble | undefined,
  scr: SpeechBubble | undefined,
  fil: SpeechBubble | undefined,
): SpeechBubble | undefined {
  if (inS && inF && scr && fil) {
    if (!bubblesEqual(scr, fil)) return undefined;
    return scr;
  }
  if (inS && !inF) {
    if (inB) return undefined;
    return scr;
  }
  if (!inS && inF) {
    if (inB) return undefined;
    return fil;
  }
  return undefined;
}

export function mergeBaselineBubbles(
  baseline: ScheduleDocument,
  screen: ScheduleDocument,
  file: ScheduleDocument,
): SpeechBubble[] | undefined {
  const probe: { label: BaselineDiffClassification; headline: string }[] = [];
  appendBubbleBaselineClassification(probe, baseline, screen, file);
  if (
    probe.some(
      (line) =>
        line.label === "異なる" ||
        line.label === "削除と変更" ||
        line.label === "追加と削除",
    )
  ) {
    return undefined;
  }

  const baseMap = indexBubbles(baseline.bubbles);
  const screenMap = indexBubbles(screen.bubbles);
  const fileMap = indexBubbles(file.bubbles);
  const screenRows = collectRowTargetIds(screen);
  const fileRows = collectRowTargetIds(file);

  const ids = new Set<ScheduleId>([
    ...baseMap.keys(),
    ...screenMap.keys(),
    ...fileMap.keys(),
  ]);

  const merged = new Map<ScheduleId, SpeechBubble>();
  for (const id of ids) {
    const inB = baseMap.has(id);
    const inS = screenMap.has(id);
    const inF = fileMap.has(id);
    const bubble = mergedBubbleForId(
      inB,
      inS,
      inF,
      baseMap.get(id),
      screenMap.get(id),
      fileMap.get(id),
    );
    if (!bubble) continue;
    if (!screenRows.has(bubble.target.id) && !fileRows.has(bubble.target.id)) {
      continue;
    }
    merged.set(id, bubble);
  }

  const list = [...merged.values()];
  return list.length > 0 ? list : undefined;
}
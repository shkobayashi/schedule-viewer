// 責務: 修飾キーと選択状態から、単一選択・追加選択・操作可否を決める。

import { BUBBLE_MOVE_THRESHOLD_PX } from "./speechBubbleGesture";
import { isSelectionToggleModifier } from "../../task-edit/model/taskSelection";
import type { ScheduleId } from "../../../core/schedule/types";

export function soleSelectedBubbleId(
  selectedBubbleIds: readonly ScheduleId[],
): ScheduleId | null {
  return selectedBubbleIds.length === 1 ? selectedBubbleIds[0]! : null;
}

export function singleBubbleActionAllowed(
  selectedBubbleIds: readonly ScheduleId[],
  selectedTaskIds: readonly ScheduleId[],
): boolean {
  return selectedBubbleIds.length === 1 && selectedTaskIds.length === 0;
}

export type SpeechBubbleSelectionRegion =
  | "edge"
  | "body"
  | "text"
  | "tail"
  | "collapseToggle"
  | "outside";

export type SpeechBubbleSelectionAction =
  | { kind: "none" }
  | { kind: "select-single"; clearOther: boolean }
  | { kind: "add" }
  | { kind: "remove" };

const SELECTABLE_REGIONS: ReadonlySet<SpeechBubbleSelectionRegion> = new Set([
  "edge",
  "body",
  "text",
  "tail",
]);

export function speechBubblePointerModifiers(keys: {
  shiftKey: boolean;
  ctrlKey: boolean;
  metaKey: boolean;
}): { shift: boolean; ctrl: boolean; meta: boolean } {
  return {
    shift: keys.shiftKey,
    ctrl: keys.ctrlKey,
    meta: keys.metaKey,
  };
}

export function speechBubbleSelectionAction(input: {
  phase: "down" | "move" | "up" | "click";
  button: number;
  wasSelectedAtDown: boolean;
  region: SpeechBubbleSelectionRegion;
  distancePx: number;
  linkMode: boolean;
  modifiers: { shift: boolean; ctrl: boolean; meta: boolean };
  commandKey: boolean;
}): SpeechBubbleSelectionAction {
  if (input.phase === "down") {
    return { kind: "none" };
  }

  if (input.phase === "click") {
    return { kind: "none" };
  }

  if (input.linkMode) {
    return { kind: "none" };
  }

  if (input.button !== 0) {
    return { kind: "none" };
  }
  if (!SELECTABLE_REGIONS.has(input.region)) {
    return { kind: "none" };
  }

  if (input.phase === "move") {
    if (input.wasSelectedAtDown) {
      return { kind: "none" };
    }
    if (input.distancePx >= BUBBLE_MOVE_THRESHOLD_PX) {
      const { shift, ctrl, meta } = input.modifiers;
      return { kind: "select-single", clearOther: !shift && !ctrl && !meta };
    }
    return { kind: "none" };
  }

  if (input.distancePx >= BUBBLE_MOVE_THRESHOLD_PX) {
    return { kind: "none" };
  }

  const { shift, ctrl, meta } = input.modifiers;
  const toggleMod = isSelectionToggleModifier(
    { shiftKey: shift, ctrlKey: ctrl, metaKey: meta },
    input.commandKey,
  );

  if (shift || toggleMod) {
    return input.wasSelectedAtDown ? { kind: "remove" } : { kind: "add" };
  }

  const clearOther = !shift && !ctrl && !meta;
  return { kind: "select-single", clearOther };
}
import { describe, expect, it } from "vitest";
import { replaceSpeechBubble } from "./bubbles";
import {
  createDocumentHistory,
  pushDocumentHistory,
  undoDocumentHistory,
  type DocumentSnapshot,
} from "./history";
import type { SpeechBubble } from "./types";

const BUBBLE_ID = "a1000001-0000-4000-8000-000000000001";
const ROW_ID = "e1000001-0000-4000-8000-000000000001";

function snapshot(bubbles?: SpeechBubble[]): DocumentSnapshot {
  return {
    title: "t",
    categories: [],
    milestoneGroups: [],
    milestones: [],
    bubbles,
  };
}

const baseBubble: SpeechBubble = {
  id: BUBBLE_ID,
  target: { kind: "row", id: ROW_ID },
  attach: { side: "right" as const, ratio: 0.5 },
  dx: 12,
  dy: -40,
  width: 160,
  text: "文",
};

describe("speechBubbleStyle", () => {
  it("speechBubbleStyle_undoRestoresOmittedFill", () => {
    const current = snapshot([baseBubble]);
    const withFill = snapshot([
      { ...baseBubble, fill: "#aabbcc", textColor: "#112233" },
    ]);
    const pushed = pushDocumentHistory(
      createDocumentHistory(),
      current,
      withFill,
    );
    expect(pushed?.applied?.bubbles?.[0]?.fill).toBe("#aabbcc");
    const undone = undoDocumentHistory(pushed!.history, pushed!.applied!);
    expect(undone?.snapshot.bubbles?.[0]?.fill).toBeUndefined();
    expect(undone?.snapshot.bubbles?.[0]?.textColor).toBeUndefined();
  });

  it("replaceSpeechBubble_canClearFillWithNull", () => {
    const list = [{ ...baseBubble, fill: "#aabbcc" }];
    const next = replaceSpeechBubble(list, BUBBLE_ID, { fill: null });
    expect(next?.[0]?.fill).toBeUndefined();
  });

  it("replaceSpeechBubble_canClearTextColorWithNull", () => {
    const list = [{ ...baseBubble, textColor: "#112233" }];
    const next = replaceSpeechBubble(list, BUBBLE_ID, { textColor: null });
    expect(next?.[0]?.textColor).toBeUndefined();
  });

  it("speechBubbleStyle_undoRestoresTextAlignInOneStep", () => {
    const current = snapshot([baseBubble]);
    const nextList = replaceSpeechBubble([baseBubble], BUBBLE_ID, {
      textAlign: "center",
    });
    const styled = snapshot(nextList ?? []);
    const pushed = pushDocumentHistory(createDocumentHistory(), current, styled);
    expect(pushed?.applied?.bubbles?.[0]?.textAlign).toBe("center");
    const undone = undoDocumentHistory(pushed!.history, pushed!.applied!);
    expect(undone?.snapshot.bubbles?.[0]?.textAlign).toBeUndefined();
  });

  it("replaceSpeechBubble_canClearTextAlignWithNull", () => {
    const list = [{ ...baseBubble, textAlign: "right" as const }];
    const next = replaceSpeechBubble(list, BUBBLE_ID, { textAlign: null });
    expect(next?.[0]?.textAlign).toBeUndefined();
  });

  it("speechBubbleStyle_undoRestoresBoldAndSizeInOneStep", () => {
    const current = snapshot([baseBubble]);
    const list = [baseBubble];
    const nextList = replaceSpeechBubble(list, BUBBLE_ID, {
      bold: true,
      fontSize: "lg",
    });
    const styled = snapshot(nextList ?? list);
    const pushed = pushDocumentHistory(createDocumentHistory(), current, styled);
    expect(pushed?.applied?.bubbles?.[0]?.bold).toBe(true);
    expect(pushed?.applied?.bubbles?.[0]?.fontSize).toBe("lg");
    const undone = undoDocumentHistory(pushed!.history, pushed!.applied!);
    expect(undone?.snapshot.bubbles?.[0]?.bold).toBeUndefined();
    expect(undone?.snapshot.bubbles?.[0]?.fontSize).toBeUndefined();
  });
});
import { describe, expect, it } from "vitest";
import {
  bubblesEqual,
  cloneBubbles,
  moveSpeechBubbleToEnd,
  normalizeSpeechBubblesInDocument,
  removeSpeechBubble,
  replaceSpeechBubble,
} from "./bubbles";
import { migrateScheduleV8ToV9 } from "../../../model/scheduleMigrate";
import { parseScheduleText } from "../../../model/scheduleFile";
import {
  createDocumentHistory,
  pushDocumentHistory,
  undoDocumentHistory,
  type DocumentSnapshot,
} from "../../../model/history";
import {
  SCHEDULE_SCHEMA_VERSION,
  type ScheduleDocument,
  type SpeechBubble,
} from "../../../model/types";

const TASK = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const BUBBLE = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const REPLACE_BUBBLE_ID = "a1000001-0000-4000-8000-000000000001";
const REPLACE_ROW_ID = "e1000001-0000-4000-8000-000000000001";
const CATEGORY = "c1000001-0000-4000-8000-000000000001";
const GROUP = "d1000001-0000-4000-8000-000000000001";

function taskDoc(extra?: Partial<ScheduleDocument>): ScheduleDocument {
  return {
    schemaVersion: SCHEDULE_SCHEMA_VERSION,
    title: "t",
    milestoneGroups: [],
    milestones: [],
    categories: [
      {
        id: CATEGORY,
        name: "C",
        groups: [
          {
            id: GROUP,
            name: "G",
            tasks: [
              {
                id: TASK,
                name: "Alpha",
                start: "2026-01-01",
                end: "2026-01-02",
                assigneeIds: [],
                status: "not-started",
                progress: 0,
                confidence: "committed",
                predecessors: [],
                milestoneId: null,
              },
            ],
          },
        ],
      },
    ],
    ...extra,
  };
}

function bubble(overrides?: Partial<SpeechBubble>): SpeechBubble {
  return {
    id: BUBBLE,
    target: { kind: "row", id: TASK },
    attach: { side: "top" as const, ratio: 0.5 },
    dx: 0,
    dy: -10,
    width: 120,
    text: "メモ",
    ...overrides,
  };
}

const baseBubbleForReplace: SpeechBubble = {
  id: REPLACE_BUBBLE_ID,
  target: { kind: "row", id: REPLACE_ROW_ID },
  attach: { side: "right" as const, ratio: 0.5 },
  dx: 12,
  dy: -40,
  width: 160,
  text: "文",
};

function documentSnapshot(bubbles?: SpeechBubble[]): DocumentSnapshot {
  return {
    title: "t",
    categories: [],
    milestoneGroups: [],
    milestones: [],
    bubbles,
  };
}

describe("migrateScheduleV8ToV9", () => {
  it("only bumps schemaVersion", () => {
    const raw = { schemaVersion: 8, title: "x", milestoneGroups: [], milestones: [], categories: [] };
    expect(migrateScheduleV8ToV9(raw)).toEqual({ ...raw, schemaVersion: 9 });
    expect(migrateScheduleV8ToV9({ schemaVersion: 9 })).toEqual({ schemaVersion: 9 });
  });
});

describe("validateSchedule v8 files", () => {
  it("canonicalizes to v9 without content change besides version", () => {
    const raw = JSON.stringify({
      schemaVersion: 8,
      title: "t",
      milestoneGroups: [],
      milestones: [],
      categories: taskDoc().categories,
    });
    const parsed = parseScheduleText(raw);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.document.schemaVersion).toBe(9);
    expect(parsed.canonicalJson).toContain('"schemaVersion": 9');
    const again = parseScheduleText(parsed.canonicalJson);
    expect(again.ok).toBe(true);
    if (!again.ok) return;
    expect(again.canonicalJson).toBe(parsed.canonicalJson);
  });
});

describe("speechBubbleStyle", () => {
  it("speechBubbleStyle_undoRestoresOmittedFill", () => {
    const current = documentSnapshot([baseBubbleForReplace]);
    const withFill = documentSnapshot([
      { ...baseBubbleForReplace, fill: "#aabbcc", textColor: "#112233" },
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

  it("speechBubbleStyle_undoRestoresBoldAndSizeInOneStep", () => {
    const current = documentSnapshot([baseBubbleForReplace]);
    const list = [baseBubbleForReplace];
    const nextList = replaceSpeechBubble(list, REPLACE_BUBBLE_ID, {
      bold: true,
      fontSize: "lg",
    });
    const styled = documentSnapshot(nextList ?? list);
    const pushed = pushDocumentHistory(createDocumentHistory(), current, styled);
    expect(pushed?.applied?.bubbles?.[0]?.bold).toBe(true);
    expect(pushed?.applied?.bubbles?.[0]?.fontSize).toBe("lg");
    const undone = undoDocumentHistory(pushed!.history, pushed!.applied!);
    expect(undone?.snapshot.bubbles?.[0]?.bold).toBeUndefined();
    expect(undone?.snapshot.bubbles?.[0]?.fontSize).toBeUndefined();
  });
});

describe("replaceSpeechBubble", () => {
  it("replaceSpeechBubble_canClearFillWithNull", () => {
    const list = [{ ...baseBubbleForReplace, fill: "#aabbcc" }];
    const next = replaceSpeechBubble(list, REPLACE_BUBBLE_ID, { fill: null });
    expect(next?.[0]?.fill).toBeUndefined();
  });

  it("replaceSpeechBubble_canClearTextColorWithNull", () => {
    const list = [{ ...baseBubbleForReplace, textColor: "#112233" }];
    const next = replaceSpeechBubble(list, REPLACE_BUBBLE_ID, { textColor: null });
    expect(next?.[0]?.textColor).toBeUndefined();
  });
});

describe("cloneBubbles", () => {
  it("cloneBubbles_copiesAttachAndOmitsUndefined", () => {
    const source = [bubble({ fill: "#112233" })];
    const cloned = cloneBubbles(source);
    expect(cloned).not.toBe(source);
    expect(cloned?.[0]).not.toBe(source[0]);
    expect(cloned?.[0]?.attach).not.toBe(source[0]!.attach);
    expect(cloned?.[0]?.attach).toEqual(source[0]!.attach);
    expect(cloned?.[0]?.fill).toBe("#112233");
    expect(cloned?.[0]).not.toHaveProperty("textColor");
    expect(cloneBubbles(undefined)).toBeUndefined();
  });
});

describe("bubblesEqual", () => {
  it("bubblesEqual_falseWhenPeerDiffers", () => {
    const base = bubble({
      target: { kind: "predecessor", id: TASK, peer: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaab" },
    });
    const otherPeer = bubble({
      target: {
        kind: "predecessor",
        id: TASK,
        peer: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaac",
      },
    });
    expect(bubblesEqual(base, otherPeer)).toBe(false);
    expect(bubblesEqual(base, { ...base })).toBe(true);
  });
});

describe("normalizeSpeechBubblesInDocument", () => {
  it("normalizeSpeechBubblesInDocument_lowercasesFill", () => {
    const doc = taskDoc({
      bubbles: [bubble({ fill: "#ABC" })],
    });
    const next = normalizeSpeechBubblesInDocument(doc);
    expect(next.bubbles?.[0]?.fill).toBe("#aabbcc");
  });
});

describe("removeSpeechBubble", () => {
  it("removeSpeechBubble_returnsUndefinedWhenLastRemoved", () => {
    const only = [bubble()];
    expect(removeSpeechBubble(only, BUBBLE)).toBeUndefined();
    const two = [
      bubble(),
      bubble({ id: "cccccccc-cccc-4ccc-8ccc-cccccccccccc" }),
    ];
    const next = removeSpeechBubble(two, BUBBLE);
    expect(next).toHaveLength(1);
    expect(next?.[0]?.id).toBe("cccccccc-cccc-4ccc-8ccc-cccccccccccc");
  });
});

describe("moveSpeechBubbleToEnd", () => {
  const PARENT = "a1000001-0000-4000-8000-000000000001";
  const CHILD = "a1000002-0000-4000-8000-000000000002";
  const OTHER = "a1000003-0000-4000-8000-000000000003";
  const BAR = "e1000001-0000-4000-8000-000000000001";

  function barBubble(id: string): SpeechBubble {
    return bubble({ id, target: { kind: "bar", id: BAR } });
  }

  it("moveSpeechBubbleToEnd_keepsParentBeforeChild", () => {
    const parentChild = [
      barBubble(PARENT),
      bubble({
        id: CHILD,
        target: { kind: "bubble", id: PARENT },
      }),
    ];
    expect(moveSpeechBubbleToEnd(parentChild, PARENT)).toBe(parentChild);
    expect(parentChild.map((b) => b.id)).toEqual([PARENT, CHILD]);

    const parentOtherChild = [
      barBubble(PARENT),
      barBubble(OTHER),
      bubble({
        id: CHILD,
        target: { kind: "bubble", id: PARENT },
      }),
    ];
    expect(moveSpeechBubbleToEnd(parentOtherChild, PARENT).map((b) => b.id)).toEqual(
      [OTHER, PARENT, CHILD],
    );

    const parentOther = [barBubble(PARENT), barBubble(OTHER)];
    expect(moveSpeechBubbleToEnd(parentOther, PARENT).map((b) => b.id)).toEqual([
      OTHER,
      PARENT,
    ]);
  });
});
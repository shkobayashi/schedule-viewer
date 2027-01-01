import { describe, expect, it } from "vitest";
import { parseScheduleText } from "../../schedule-file/model/parseScheduleText";
import {
  anchorToAttach,
  parseBubbleAttachRatio,
  parseBubbleAttachSide,
  resolveSpeechBubbleAttachFromFields,
} from "./bubbleAttach";
import {
  bubbleAnchorFraction,
  bubbleAttachFraction,
} from "./bubbleLayout";
import {
  SCHEDULE_SCHEMA_VERSION,
  type ScheduleDocument,
  type SpeechBubble,
} from "../../../core/schedule/types";

const TASK = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const BUBBLE = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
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

describe("bubbleAttach", () => {
  // feature: FILE-01, EDIT-24, MCP-01
  it("bubbleAttach_migratesAnchorEToRightHalf", () => {
    const raw = JSON.stringify({
      schemaVersion: 9,
      title: "t",
      milestoneGroups: [],
      milestones: [],
      categories: taskDoc().categories,
      bubbles: [
        {
          id: BUBBLE,
          target: { kind: "row", id: TASK },
          anchor: "e",
          dx: 1,
          dy: 2,
          width: 80,
          text: "x",
        },
      ],
    });
    const parsed = parseScheduleText(raw);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.document.bubbles?.[0]?.attach).toEqual({
      side: "right",
      ratio: 0.5,
    });
    expect(parsed.canonicalJson).toContain('"side": "right"');
    expect(parsed.canonicalJson).not.toContain('"anchor"');
  });

  // feature: FILE-01, EDIT-24, MCP-01
  it("parseScheduleText_attachWinsOverAnchor", () => {
    const raw = JSON.stringify({
      schemaVersion: 9,
      title: "t",
      milestoneGroups: [],
      milestones: [],
      categories: taskDoc().categories,
      bubbles: [
        {
          id: BUBBLE,
          target: { kind: "row", id: TASK },
          attach: { side: "top", ratio: 0.25 },
          anchor: "e",
          dx: 0,
          dy: 0,
          width: 80,
          text: "x",
        },
      ],
    });
    const parsed = parseScheduleText(raw);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.document.bubbles?.[0]?.attach).toEqual({
      side: "top",
      ratio: 0.25,
    });
    expect(
      (parsed.document.bubbles?.[0] as SpeechBubble & { anchor?: string })
        .anchor,
    ).toBeUndefined();
    expect(parsed.canonicalJson).toContain('"side": "top"');
    expect(parsed.canonicalJson).toContain('"ratio": 0.25');
    expect(parsed.canonicalJson).not.toContain('"anchor"');
  });

  // feature: EDIT-24
  it("parseBubbleAttachSide_rejectsUnknown", () => {
    expect(parseBubbleAttachSide("right")).toBe("right");
    expect(parseBubbleAttachSide("center")).toBeNull();
    expect(parseBubbleAttachSide(1)).toBeNull();
  });

  // feature: EDIT-24
  it("parseBubbleAttachRatio_rejectsOutOfRangeAndNonFinite", () => {
    expect(parseBubbleAttachRatio(0)).toBe(0);
    expect(parseBubbleAttachRatio(1)).toBe(1);
    expect(parseBubbleAttachRatio(-0.1)).toBeNull();
    expect(parseBubbleAttachRatio(1.1)).toBeNull();
    expect(parseBubbleAttachRatio(Number.NaN)).toBeNull();
    expect(parseBubbleAttachRatio("0.5")).toBeNull();
  });

  // feature: EDIT-24
  it("resolveSpeechBubbleAttachFromFields_attachWinsAndRejectsMissing", () => {
    expect(
      resolveSpeechBubbleAttachFromFields({
        attach: { side: "left", ratio: 0.25 },
        anchor: "e",
      }),
    ).toEqual({ ok: true, attach: { side: "left", ratio: 0.25 } });
    expect(resolveSpeechBubbleAttachFromFields({})).toEqual({
      ok: false,
      message: "attach または anchor が要ります",
    });
    expect(
      resolveSpeechBubbleAttachFromFields({
        attach: { side: "center", ratio: 0.5 },
      }),
    ).toEqual({
      ok: false,
      message: 'attach.side は top、right、bottom、left のいずれかです',
    });
  });

  // feature: EDIT-24
  it("bubbleAttach_cornerKeepsTheSamePoint", () => {
    const anchors = ["ne", "se", "nw", "sw"] as const;
    for (const anchor of anchors) {
      expect(bubbleAttachFraction(anchorToAttach(anchor))).toEqual(
        bubbleAnchorFraction(anchor),
      );
    }
  });
});
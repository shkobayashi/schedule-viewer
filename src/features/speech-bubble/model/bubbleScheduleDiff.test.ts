import { describe, expect, it } from "vitest";
import { appendBubbleScheduleDiff } from "./bubbleScheduleDiff";
import type { DiffNavTarget } from "../../diff/model/scheduleDiffEntry";
import {
  SCHEDULE_SCHEMA_VERSION,
  type ScheduleDocument,
  type SpeechBubble,
} from "../../../core/schedule/types";

const TASK = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const BUBBLE = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

function doc(bubbles?: SpeechBubble[]): ScheduleDocument {
  return {
    schemaVersion: SCHEDULE_SCHEMA_VERSION,
    title: "t",
    milestoneGroups: [],
    milestones: [],
    categories: [
      {
        id: "c",
        name: "C",
        groups: [
          {
            id: "g",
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
                confidence: "tentative",
                predecessors: [],
                milestoneId: null,
              },
            ],
          },
        ],
      },
    ],
    bubbles,
  };
}

describe("appendBubbleScheduleDiff", () => {
  // feature: FILE-07
  it("reports add, change, and delete with row name, text, and row nav", () => {
    const file = doc([
      {
        id: BUBBLE,
        target: { kind: "row", id: TASK },
        attach: { side: "right" as const, ratio: 0.5 },
        dx: 0,
        dy: 0,
        width: 80,
        text: "旧",
      },
    ]);
    const screen = doc([
      {
        id: BUBBLE,
        target: { kind: "row", id: TASK },
        attach: { side: "right" as const, ratio: 0.5 },
        dx: 0,
        dy: 0,
        width: 80,
        text: "新",
      },
      {
        id: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
        target: { kind: "row", id: TASK },
        attach: { side: "top" as const, ratio: 0.5 },
        dx: 0,
        dy: 0,
        width: 80,
        text: "追加",
      },
    ]);
    const lines: string[] = [];
    const navs: DiffNavTarget[] = [];
    appendBubbleScheduleDiff(
      (text, nav) => {
        lines.push(text);
        navs.push(nav);
      },
      screen,
      file,
      new Set(),
    );
    expect(lines.some((line) => line.startsWith("変更 吹き出し"))).toBe(true);
    expect(lines.some((line) => line.startsWith("追加 吹き出し"))).toBe(true);
    expect(lines.some((line) => line.includes("Alpha"))).toBe(true);
    expect(lines.some((line) => line.includes("text: 新"))).toBe(true);
    expect(lines.some((line) => line.includes(`id: ${BUBBLE}`))).toBe(true);
    expect(navs).toContainEqual({ kind: "task", taskId: TASK });

    const removed: string[] = [];
    const removedNavs: DiffNavTarget[] = [];
    appendBubbleScheduleDiff(
      (text, nav) => {
        removed.push(text);
        removedNavs.push(nav);
      },
      doc(),
      file,
      new Set(),
    );
    expect(removed.some((line) => line.startsWith("削除 吹き出し"))).toBe(true);
    expect(removedNavs).toContainEqual({ kind: "task", taskId: TASK });
  });

  // feature: FILE-07
  it("uses category, group, and none nav for non-task bubble targets", () => {
    const groupBubble: SpeechBubble = {
      id: BUBBLE,
      target: { kind: "row", id: "g" },
      attach: { side: "top" as const, ratio: 0.5 },
      dx: 0,
      dy: 0,
      width: 80,
      text: "g",
    };
    const categoryBubble: SpeechBubble = {
      id: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
      target: { kind: "row", id: "c" },
      attach: { side: "top" as const, ratio: 0.5 },
      dx: 0,
      dy: 0,
      width: 80,
      text: "c",
    };
    const headingBubble: SpeechBubble = {
      id: "dddddddd-dddd-4ddd-8ddd-dddddddddddd",
      target: { kind: "row", id: "h1" },
      attach: { side: "top" as const, ratio: 0.5 },
      dx: 0,
      dy: 0,
      width: 80,
      text: "h",
    };
    const screen: ScheduleDocument = {
      ...doc([groupBubble, categoryBubble, headingBubble]),
      levels: [{ name: "段", meaning: "意味" }],
      outline: [
        { id: "h1", name: "見出し", children: [] },
        { id: "h2", name: "残す", children: [] },
      ],
    };
    const file = doc();
    const navs: DiffNavTarget[] = [];
    appendBubbleScheduleDiff((_text, nav) => navs.push(nav), screen, file, new Set());
    expect(navs).toContainEqual({ kind: "group", groupId: "g" });
    expect(navs).toContainEqual({ kind: "category", categoryId: "c" });
    expect(navs).toContainEqual({ kind: "none" });
  });

  // feature: FILE-07
  it("bubbleScheduleDiff_listsFillWhenChanged", () => {
    const file = doc([
      {
        id: BUBBLE,
        target: { kind: "row", id: TASK },
        attach: { side: "right" as const, ratio: 0.5 },
        dx: 0,
        dy: 0,
        width: 80,
        text: "同じ",
        fill: "#111111",
        textColor: "#222222",
      },
    ]);
    const screen = doc([
      {
        id: BUBBLE,
        target: { kind: "row", id: TASK },
        attach: { side: "right" as const, ratio: 0.5 },
        dx: 0,
        dy: 0,
        width: 80,
        text: "同じ",
        fill: "#aabbcc",
        textColor: "#334455",
      },
    ]);
    const lines: string[] = [];
    appendBubbleScheduleDiff(
      (text) => lines.push(text),
      screen,
      file,
      new Set(),
    );
    const changeBlock = lines.find((line) => line.startsWith("変更 吹き出し"));
    expect(changeBlock).toBeDefined();
    expect(changeBlock).toContain("fill: #aabbcc");
    expect(changeBlock).toContain("textColor: #334455");
  });

  // feature: FILE-07
  it("bubbleScheduleDiff_listsBoldAndFontSizeWhenChanged", () => {
    const file = doc([
      {
        id: BUBBLE,
        target: { kind: "row", id: TASK },
        attach: { side: "right" as const, ratio: 0.5 },
        dx: 0,
        dy: 0,
        width: 80,
        text: "同じ",
      },
    ]);
    const screen = doc([
      {
        id: BUBBLE,
        target: { kind: "row", id: TASK },
        attach: { side: "right" as const, ratio: 0.5 },
        dx: 0,
        dy: 0,
        width: 80,
        text: "同じ",
        bold: true,
        fontSize: "sm",
      },
    ]);
    const lines: string[] = [];
    appendBubbleScheduleDiff(
      (text) => lines.push(text),
      screen,
      file,
      new Set(),
    );
    const changeBlock = lines.find((line) => line.startsWith("変更 吹き出し"));
    expect(changeBlock).toBeDefined();
    expect(changeBlock).toContain("bold: true");
    expect(changeBlock).toContain("fontSize: sm");
  });

  // feature: FILE-07
  it("bubbleScheduleDiff_listsTextAlignWhenChanged", () => {
    const otherBubble = "b2000002-0000-4000-8000-000000000001";
    const file = doc([
      {
        id: BUBBLE,
        target: { kind: "row", id: TASK },
        attach: { side: "right" as const, ratio: 0.5 },
        dx: 0,
        dy: 0,
        width: 80,
        text: "同じ",
      },
      {
        id: otherBubble,
        target: { kind: "row", id: TASK },
        attach: { side: "right" as const, ratio: 0.5 },
        dx: 0,
        dy: 0,
        width: 80,
        text: "右寄せ",
        textAlign: "center",
      },
    ]);
    const screen = doc([
      {
        id: BUBBLE,
        target: { kind: "row", id: TASK },
        attach: { side: "right" as const, ratio: 0.5 },
        dx: 0,
        dy: 0,
        width: 80,
        text: "同じ",
        textAlign: "center",
      },
      {
        id: otherBubble,
        target: { kind: "row", id: TASK },
        attach: { side: "right" as const, ratio: 0.5 },
        dx: 0,
        dy: 0,
        width: 80,
        text: "右寄せ",
        textAlign: "right",
      },
    ]);
    const lines: string[] = [];
    appendBubbleScheduleDiff(
      (text) => lines.push(text),
      screen,
      file,
      new Set(),
    );
    const changeBlocks = lines.filter((line) =>
      line.startsWith("変更 吹き出し"),
    );
    const changeText = changeBlocks.join("\n");
    expect(changeText).toContain("textAlign: center");
    expect(changeText).toContain("textAlign: right");
  });
});

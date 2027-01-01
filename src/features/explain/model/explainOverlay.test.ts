import { describe, expect, it } from "vitest";
import {
  buildMcpExplanationOverlay,
  explainOverlayHideSuccessText,
  explainOverlayShowSuccessText,
  explanationOverlayActive,
  explanationSessionActive,
  parseExplainOverlayRequest,
} from "./explainOverlay";
import {
  estimateSidebarBubbleMeasuredHeight,
  layoutSidebarBubblePaint,
} from "../../speech-bubble/model/bubbleLayout";
import { explanationMarkVisibleInViewport } from "./explainOverlayLayout";
import { parseDate } from "../../../shared/date/dates";
import type {
  Category,
  Milestone,
} from "../../../core/schedule/types";
import type { VisibleRow } from "../../row/model/visibleRow";

const taskRow = (
  id: string,
  y: number,
): Extract<VisibleRow, { type: "task" }> => ({
  type: "task",
  y,
  task: {
    id,
    name: id,
    start: "2026-01-05",
    end: "2026-01-10",
    assigneeIds: [],
    status: "not-started",
    progress: 0,
    confidence: "committed",
    predecessors: [],
    milestoneId: null,
    tags: [],
  },
});

const categories: Category[] = [
  {
    id: "c1",
    name: "C",
    groups: [
      {
        id: "g1",
        name: "G",
        tasks: [taskRow("t1", 0).task],
      },
    ],
  },
];

const milestones: Milestone[] = [
  {
    id: "m1",
    name: "M",
    date: "2026-06-01",
    confidence: "committed",
    groupId: "mg1",
  },
];

const baseContext = {
  categories,
  outline: undefined,
  milestones,
  milestoneGroups: [{ id: "mg1", name: "G" }],
  hiddenMilestoneGroupIds: [] as string[],
  hiddenMilestoneIds: [],
  collapsed: new Set<string>(),
  visibleRows: [taskRow("t1", 0)] as VisibleRow[],
};

describe("parseExplainOverlayRequest", () => {
  it("parseExplainOverlay_acceptsTranslucentTrue", () => {
    expect(
      parseExplainOverlayRequest({ translucent: true }, baseContext),
    ).toEqual({
      ok: true,
      kind: "show",
      state: { translucent: true, marks: [], patterns: [] },
    });
  });

  it("parseExplainOverlay_acceptsTranslucentFalse", () => {
    expect(
      parseExplainOverlayRequest({ translucent: false }, baseContext),
    ).toEqual({
      ok: true,
      kind: "hide",
    });
  });

  it("parseExplainOverlay_rejectsMissingTranslucent", () => {
    expect(parseExplainOverlayRequest({}, baseContext)).toEqual({
      ok: false,
      message: "半透明の指定がありません。",
    });
  });

  it("parseExplainOverlay_rejectsNonBooleanTranslucent", () => {
    expect(
      parseExplainOverlayRequest({ translucent: "yes" }, baseContext),
    ).toEqual({
      ok: false,
      message: "translucent は true か false にしてください。",
    });
  });

  it("parseExplainOverlay_rejectsUnknownKeys", () => {
    expect(
      parseExplainOverlayRequest(
        { translucent: true, taskIds: ["x"] },
        baseContext,
      ),
    ).toEqual({
      ok: false,
      message: "半透明に使えない項目があります。",
    });
  });

  it("parseExplainOverlay_rejectsSummaryWhenHiding", () => {
    expect(
      parseExplainOverlayRequest(
        { translucent: false, summary: "x" },
        baseContext,
      ),
    ).toEqual({
      ok: false,
      message:
          "translucent が false のときは summary、marks、patterns を渡せません。",
    });
  });

  it("parseExplainOverlay_allowsDiscardInProgress", () => {
    expect(
      parseExplainOverlayRequest(
        { translucent: true, discardInProgress: true },
        baseContext,
      ),
    ).toEqual({
      ok: true,
      kind: "show",
      state: { translucent: true, marks: [], patterns: [] },
    });
  });

  it("parseExplainOverlay_rejectsUnknownTaskId", () => {
    expect(
      parseExplainOverlayRequest(
        {
          translucent: true,
          marks: [{ taskId: "missing", kind: "change", label: "x" }],
        },
        baseContext,
      ),
    ).toEqual({
      ok: false,
      message: "説明に指定したタスクが見つかりません。",
    });
  });

  it("parseExplainOverlay_rejectsHiddenTask", () => {
    expect(
      parseExplainOverlayRequest(
        {
          translucent: true,
          marks: [{ taskId: "t1", kind: "change", label: "x" }],
        },
        { ...baseContext, visibleRows: [] },
      ),
    ).toEqual({
      ok: false,
      message: "説明で示すタスクが、絞り込みか折りたたみで隠れています。",
    });
  });

  it("parseExplainOverlay_rejectsDateOutsideTask", () => {
    expect(
      parseExplainOverlayRequest(
        {
          translucent: true,
          marks: [
            {
              taskId: "t1",
              date: "2026-02-01",
              kind: "change",
              label: "x",
            },
          ],
        },
        baseContext,
      ),
    ).toEqual({
      ok: false,
      message: "説明で示す日付が、そのタスクの期間の外です。",
    });
  });

  it("parseExplainOverlay_rejectsDateOutsideTimeline", () => {
    expect(
      parseExplainOverlayRequest(
        {
          translucent: true,
          marks: [{ date: "2030-01-01", kind: "ask", label: "?" }],
        },
        baseContext,
      ),
    ).toEqual({
      ok: false,
      message: "説明で示す日付が、計画の期間の外です。",
    });
  });

  it("parseExplainOverlay_acceptsMilestoneDateInRange", () => {
    expect(
      parseExplainOverlayRequest(
        {
          translucent: true,
          marks: [{ date: "2026-06-01", kind: "ask", label: "?" }],
        },
        baseContext,
      ).ok,
    ).toBe(true);
  });

  // feature: VIEW-16, MCP-01
  it("parseExplainOverlay_acceptsMarkColorHex", () => {
    expect(
      parseExplainOverlayRequest(
        {
          translucent: true,
          marks: [
            {
              taskId: "t1",
              kind: "change",
              label: "x",
              color: "#ABC",
            },
          ],
        },
        baseContext,
      ),
    ).toEqual({
      ok: true,
      kind: "show",
      state: {
        translucent: true,
        marks: [
          {
            taskId: "t1",
            kind: "change",
            label: "x",
            color: "#aabbcc",
          },
        ],
        patterns: [],
      },
    });
  });

  // feature: VIEW-16, MCP-01
  it("parseExplainOverlay_rejectsInvalidMarkColor", () => {
    for (const color of ["blue", "#rgba", "rgb(1,2,3)", "", "  #f00  "]) {
      expect(
        parseExplainOverlayRequest(
          {
            translucent: true,
            marks: [
              { taskId: "t1", kind: "change", label: "x", color },
            ],
          },
          baseContext,
        ),
      ).toEqual({
        ok: false,
        message: "説明の印に使えない項目があります。",
      });
    }
  });

  // feature: VIEW-16, MCP-01
  it("parseExplainOverlay_acceptsBubbleIdMark", () => {
    const bubbleId = "bubble-1";
    expect(
      parseExplainOverlayRequest(
        {
          translucent: true,
          marks: [{ bubbleId, kind: "change", label: "注" }],
        },
        {
          ...baseContext,
          bubbles: [
            {
              id: bubbleId,
              target: { kind: "row", id: "t1" },
              text: "メモ",
              attach: { side: "right" as const, ratio: 0.5 },
              dx: 12,
              dy: -40,
              width: 160,
            },
          ],
        },
      ),
    ).toEqual({
      ok: true,
      kind: "show",
      state: {
        translucent: true,
        marks: [{ bubbleId, kind: "change", label: "注" }],
        patterns: [],
      },
    });
  });

  // feature: VIEW-16, MCP-01
  it("parseExplainOverlay_rejectsBubbleIdWithTaskId", () => {
    expect(
      parseExplainOverlayRequest(
        {
          translucent: true,
          marks: [
            {
              bubbleId: "b1",
              taskId: "t1",
              kind: "change",
              label: "x",
            },
          ],
        },
        baseContext,
      ),
    ).toEqual({
      ok: false,
      message: "説明の印に使えない項目があります。",
    });
  });

  // feature: VIEW-16, MCP-01
  it("parseExplainOverlay_rejectsUnknownBubbleId", () => {
    const before = parseExplainOverlayRequest(
      {
        translucent: true,
        marks: [{ taskId: "t1", kind: "change", label: "a" }],
      },
      baseContext,
    );
    expect(before.ok).toBe(true);
    expect(
      parseExplainOverlayRequest(
        {
          translucent: true,
          marks: [{ bubbleId: "missing", kind: "change", label: "x" }],
        },
        { ...baseContext, bubbles: [] },
      ),
    ).toEqual({
      ok: false,
      message: "吹き出しが見つかりません。",
    });
  });

  // feature: VIEW-16, MCP-01
  it("parseExplainOverlay_rejectsHiddenBubbleRow", () => {
    expect(
      parseExplainOverlayRequest(
        {
          translucent: true,
          marks: [{ bubbleId: "b1", kind: "change", label: "x" }],
        },
        {
          ...baseContext,
          visibleRows: [],
          bubbles: [
            {
              id: "b1",
              target: { kind: "row", id: "t1" },
              text: "メモ",
              attach: { side: "right" as const, ratio: 0.5 },
              dx: 12,
              dy: -40,
              width: 160,
            },
          ],
        },
      ),
    ).toEqual({
      ok: false,
      message: "説明で示す吹き出しが、絞り込みか折りたたみで隠れています。",
    });
  });

  // feature: VIEW-16, MCP-01
  it("parseExplainOverlay_omitsColorWhenNotSet", () => {
    const result = parseExplainOverlayRequest(
      {
        translucent: true,
        marks: [{ taskId: "t1", kind: "change", label: "x" }],
      },
      baseContext,
    );
    expect(result).toEqual({
      ok: true,
      kind: "show",
      state: {
        translucent: true,
        marks: [{ taskId: "t1", kind: "change", label: "x" }],
        patterns: [],
      },
    });
  });
});

describe("explanationOverlayActive", () => {
  it("explanationSessionActive_isTrueForOverlayOnly", () => {
    expect(explanationOverlayActive(null)).toBe(false);
    expect(
      explanationOverlayActive({ translucent: true, marks: [], patterns: [] }),
    ).toBe(true);
    expect(
      explanationSessionActive(false, { translucent: true, marks: [], patterns: [] }),
    ).toBe(true);
    expect(explanationSessionActive(false, null)).toBe(false);
  });

  it("explanationSessionActive_isTrueForExplainViewOrOverlay", () => {
    expect(explanationSessionActive(true, null)).toBe(true);
    expect(
      explanationSessionActive(false, {
        translucent: true,
        marks: [],
        patterns: [],
      }),
    ).toBe(true);
    expect(explanationSessionActive(false, null)).toBe(false);
  });
});

describe("buildMcpExplanationOverlay", () => {
  it("includes explanationOverlay when translucent", () => {
    expect(
      buildMcpExplanationOverlay({
        overlay: { translucent: true, marks: [], patterns: [] },
        visibleRows: [],
        pxPerDay: 1,
        scrollX: 0,
        scrollY: 0,
        rowHeight: 0,
        bodyHeight: 0,
        chartWidth: 0,
        timelineStart: parseDate("2026-01-01"),
        liveAnchors: new Map(),
      }),
    ).toEqual({
      translucent: true,
      marks: [],
    });
  });

  it("omits explanationOverlay when translucent is off", () => {
    expect(
      buildMcpExplanationOverlay({
        overlay: null,
        visibleRows: [],
        pxPerDay: 1,
        scrollX: 0,
        scrollY: 0,
        rowHeight: 0,
        bodyHeight: 0,
        chartWidth: 0,
        timelineStart: parseDate("2026-01-01"),
        liveAnchors: new Map(),
      }),
    ).toBeUndefined();
  });

  it("buildMcpExplanationOverlay_visibleAfterScroll", () => {
    const rows = [taskRow("t1", 40)];
    const payload = buildMcpExplanationOverlay({
      overlay: {
        translucent: true,
        marks: [{ taskId: "t1", kind: "change", label: "x" }],
        patterns: [],
      },
      visibleRows: rows,
      pxPerDay: 20,
      scrollX: 100,
      scrollY: 30,
      rowHeight: 24,
      bodyHeight: 200,
      chartWidth: 400,
      timelineStart: parseDate("2026-01-01"),
      liveAnchors: new Map([
        [
          "t1",
          {
            x: 80 - 100,
            right: 180 - 100,
            y: 52,
          },
        ],
      ]),
    });
    expect(payload?.marks[0]?.visible).toBe(true);
  });

  // feature: VIEW-16, MCP-01
  it("buildMcpExplanationOverlay_returnsColorWhenSet", () => {
    const payload = buildMcpExplanationOverlay({
      overlay: {
        translucent: true,
        marks: [
          {
            taskId: "t1",
            kind: "ask",
            label: "?",
            color: "#2563eb",
          },
        ],
        patterns: [],
      },
      visibleRows: [taskRow("t1", 0)],
      pxPerDay: 20,
      scrollX: 0,
      scrollY: 0,
      rowHeight: 24,
      bodyHeight: 200,
      chartWidth: 400,
      timelineStart: parseDate("2026-01-01"),
      liveAnchors: new Map(),
    });
    expect(payload?.marks[0]?.color).toBe("#2563eb");
  });

  // feature: VIEW-16, MCP-01
  it("buildMcpExplanationOverlay_omitsColorWhenNotSet", () => {
    const payload = buildMcpExplanationOverlay({
      overlay: {
        translucent: true,
        marks: [{ taskId: "t1", kind: "change", label: "x" }],
        patterns: [],
      },
      visibleRows: [taskRow("t1", 0)],
      pxPerDay: 20,
      scrollX: 0,
      scrollY: 0,
      rowHeight: 24,
      bodyHeight: 200,
      chartWidth: 400,
      timelineStart: parseDate("2026-01-01"),
      liveAnchors: new Map(),
    });
    expect(payload?.marks[0]).not.toHaveProperty("color");
  });

  it("buildMcpExplanationOverlay_bubbleMarkVisible_usesMeasuredHeight", () => {
    const bubbleId = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
    const scale = 2;
    const measuredHeight = 56;
    const bubble = {
      id: bubbleId,
      target: { kind: "row" as const, id: "t1" },
      text: "短い",
      attach: { side: "right" as const, ratio: 0.5 },
      dx: 12,
      dy: -40,
      width: 160,
    };
    const rows = [taskRow("t1", 0)];
    const bubbleMeasuredHeights = new Map([[bubbleId, measuredHeight]]);
    const mark = { bubbleId, kind: "change" as const, label: "x" };
    const visibilityInput = {
      mark,
      visibleRows: rows,
      pxPerDay: 20,
      scrollX: 0,
      scrollY: 0,
      rowHeight: 48,
      bodyHeight: 400,
      chartWidth: 800,
      timelineStart: parseDate("2026-01-01"),
      liveAnchors: new Map(),
      bubbles: [bubble],
      sidebarWidth: 220,
      stickyHiddenIndexes: [] as readonly number[],
      stickyDraws: [] as readonly [],
      displayScale: scale,
    };
    const estimatedHeight = estimateSidebarBubbleMeasuredHeight(
      bubble.text,
      bubble.width,
      scale,
    );
    expect(estimatedHeight).not.toBe(measuredHeight);
    const visibleWithMeasuredHeight = explanationMarkVisibleInViewport({
      ...visibilityInput,
      bubbleMeasuredHeights,
    });
    const visibleWithEstimatedHeight = explanationMarkVisibleInViewport(
      visibilityInput,
    );
    expect(visibleWithMeasuredHeight).not.toBe(visibleWithEstimatedHeight);
    expect(visibleWithMeasuredHeight).toBe(true);
    const measuredPaint = layoutSidebarBubblePaint({
      bubble,
      rows,
      scrollY: 0,
      viewportHeight: 400,
      rowHeight: 48,
      hiddenIndexes: [],
      stickyDraws: [],
      sidebarWidth: 220,
      scale,
      measuredHeight,
    });
    expect(measuredPaint).not.toBeNull();
    const payload = buildMcpExplanationOverlay({
      overlay: {
        translucent: true,
        marks: [mark],
        patterns: [],
      },
      ...visibilityInput,
      bubbleMeasuredHeights,
    });
    expect(payload?.marks[0]?.visible).toBe(true);
    expect(measuredPaint!.box.height).toBe(measuredHeight);
  });
});

describe("success text", () => {
  it("explainOverlayShowSuccessText", () => {
    expect(explainOverlayShowSuccessText()).toBe("半透明を重ねました。");
  });

  it("explainOverlayHideSuccessText", () => {
    expect(explainOverlayHideSuccessText(true)).toBe("半透明を消しました。");
    expect(explainOverlayHideSuccessText(false)).toBe("半透明は出ていません。");
  });
});

import { describe, expect, it } from "vitest";
import { loadRegressionSchedule } from "../../../test-support/searchErrorKeysFixtures";
import { collectTasksFromDocument } from "../../../core/schedule/hierarchy";
import {
  barPixelsInDateColumns,
  buildExcelExportPayload,
  buildExcelTimeColumns,
  assertExcelLimits,
  EXCEL_DATE_COLUMN_WIDTH_MONTH_PX,
  EXCEL_DATE_COLUMN_WIDTH_PX,
  EXCEL_MAX_SHAPES,
  excelDateColumnWidthPx,
  type ScheduleExcelInput,
} from "./exportExcel";
import { dateAreaRightPx, mapChartDateXToExcelDateAreaX } from "../../bar/model/excelBar";
import { collectExportSpeechBubbleLayouts } from "../../speech-bubble/model/exportSpeechBubble";
import type { GridTier } from "../../../core/schedule/timeline";
import { exportLabelWidthForBubbles } from "./exportHtml";
import { DEFAULT_EXCEL_EXPORT_COLUMNS } from "./excelExportColumns";
import {
  EXCEL_SHEET_BORDER_RGB,
  EXCEL_SHEET_NON_WORKING_RGB,
} from "./excelSheetColors";
import type { ScheduleExportInput } from "./exportHtml";
import {
  milestoneBandStageYFromAccumulated,
  milestoneGroupLocalYFromLane,
} from "../../milestone/model/milestoneBandY";
import { assigneeExcelCellLabel, memberMapFromList } from "../../catalogs/model/assigneeDisplay";
import { parseDate } from "../../../shared/date/dates";
import { paletteFor } from "../../../shared/design/palette";
import type { SpeechBubble } from "../../../core/schedule/types";
import type { VisibleRow } from "../../row/model/visibleRow";

function baseInput(): ScheduleExcelInput {
  const timelineStart = parseDate("2026-01-06");
  const timelineEnd = parseDate("2026-01-10");
  const taskRow: VisibleRow = {
    type: "task",
    y: 0,
    task: {
      id: "t1",
      name: "設計",
      start: "2026-01-07",
      end: "2026-01-08",
      assigneeIds: [],
      status: "in-progress",
      progress: 30,
      confidence: "committed",
      predecessors: [],
      milestoneId: null,
    },
  };
  const exportBase: ScheduleExportInput = {
    title: "Sample",
    tierLabel: "日表示",
    lineageName: null,
    visibleRows: [taskRow],
    milestones: [],
    milestoneBandLayout: {
      blocks: [],
      totalHeight: 0,
      centerYById: new Map(),
      displayLabels: new Map(),
    },
    links: [],
    timelineStart,
    timelineEnd,
    totalDays: 4,
    pxPerDay: 40,
    tier: "day",
    headerHeight: 40,
    rowHeight: 28,
    barHeight: 16,
    milestoneBandHeight: 0,
    milestoneLaneHeight: 20,
    milestoneDiamondSize: 10,
    milestoneFontSize: 11,
    labelScale: 1,
    today: "2026-01-07",
    memberCatalog: null,
    calendar: null,
    filterSummary: "",
    colorScheme: "light",
    showLightningLine: false,
    milestoneGuideLineIds: new Set(),
  };
  return {
    ...exportBase,
    exportMilestones: [],
    milestoneGroups: [],
    taskNames: new Map([["t1", "設計"]]),
    exportedAtIso: "2026-01-07T12:00:00.000Z",
    excelColumns: DEFAULT_EXCEL_EXPORT_COLUMNS,
    fieldDefs: [],
    excelFieldColumns: {},
  };
}

describe("exportExcel", () => {
  // feature: EXPORT-05
  it("builds day columns for each day in the span", () => {
    const columns = buildExcelTimeColumns(
      parseDate("2026-01-06"),
      parseDate("2026-01-09"),
      "day",
      null,
    );
    expect(columns).toHaveLength(3);
    expect(columns[0]?.headerLabel).toBe("1/6");
  });

  // feature: EXPORT-05
  it("spans a task bar across start and end day columns in day view", () => {
    const columns = buildExcelTimeColumns(
      parseDate("2026-01-06"),
      parseDate("2026-01-10"),
      "day",
      null,
    );
    const bar = barPixelsInDateColumns(
      "2026-01-07",
      "2026-01-09",
      columns,
      "day",
      EXCEL_DATE_COLUMN_WIDTH_PX,
    );
    expect(bar.anchorColIndex).toBe(1);
    expect(bar.widthPx).toBe(2 * EXCEL_DATE_COLUMN_WIDTH_PX);
  });

  // feature: EXPORT-02, EXPORT-05
  it("puts visible task rows and shapes into the payload", () => {
    const payload = buildExcelExportPayload(baseInput());
    expect(payload.rows).toHaveLength(1);
    expect(payload.rows[0]?.cells[0]).toBe("設計");
    expect(payload.shapes).toHaveLength(1);
    expect(payload.freezeCol).toBe(4);
    expect(payload.shapes[0]?.anchorCol).toBe(5);
    expect(payload.preamble).toContain("見えている行だけ");
    expect(payload.dateColumnWidthPx).toBe(EXCEL_DATE_COLUMN_WIDTH_PX);
    expect(payload.bodyRowHeightPx).toBe(22);
    expect(payload.headerRowHeightPx).toBe(22);
  });

  // feature: EXPORT-05
  it("uses 28px header and 22px body rows for month export columns", () => {
    const input = baseInput();
    input.tier = "month";
    input.timelineStart = parseDate("2026-09-01");
    input.timelineEnd = parseDate("2026-11-01");
    const payload = buildExcelExportPayload(input);
    expect(payload.dateColumnWidthPx).toBe(EXCEL_DATE_COLUMN_WIDTH_MONTH_PX);
    expect(payload.headerRowHeightPx).toBe(28);
    expect(payload.bodyRowHeightPx).toBe(22);
  });

  // feature: EXPORT-05
  it("offsets bars within equal-width month columns", () => {
    const columns = buildExcelTimeColumns(
      parseDate("2026-09-01"),
      parseDate("2026-11-01"),
      "month",
      null,
    );
    const width = EXCEL_DATE_COLUMN_WIDTH_MONTH_PX;
    const bar = barPixelsInDateColumns(
      "2026-09-15",
      "2026-10-01",
      columns,
      "month",
      width,
    );
    expect(bar.anchorColIndex).toBe(0);
    expect(bar.xOffsetPx).toBeGreaterThan(0);
    expect(bar.xOffsetPx).toBeLessThan(width);
  });

  // feature: EXPORT-05
  it("puts dependency connectors and today line into the payload", () => {
    const task2: VisibleRow = {
      type: "task",
      y: 28,
      task: {
        id: "t2",
        name: "実装",
        start: "2026-01-09",
        end: "2026-01-09",
        assigneeIds: [],
        status: "not-started",
        progress: 0,
        confidence: "committed",
        predecessors: ["t1"],
        milestoneId: null,
      },
    };
    const input = baseInput();
    input.visibleRows = [input.visibleRows[0]!, task2];
    input.links = [{ fromId: "t1", toId: "t2", broken: false }];
    input.showLightningLine = true;
    const payload = buildExcelExportPayload(input);
    expect(payload.shapes).toHaveLength(2);
    expect(payload.connectors).toHaveLength(1);
    expect(payload.connectors[0]?.fromShapeIndex).toBe(0);
    expect(payload.connectors[0]?.toShapeIndex).toBe(1);
    expect(payload.connectors[0]?.straight).toBe(false);
    expect(payload.shapes.some((s) => s.text === "▶")).toBe(false);
    expect(payload.todayLine).not.toBeNull();
    expect(payload.todayLine?.strokeRgb).toMatch(/^[0-9A-Fa-f]{6}$/);
  });

  // feature: EXPORT-05
  it("assigns name indent and summary decorations by row kind", () => {
    const category: VisibleRow = {
      type: "category",
      y: 0,
      id: "c1",
      label: "要件定義",
      collapsed: false,
      summary: {
        start: "2026-01-07",
        end: "2026-01-08",
        covered: [{ start: "2026-01-07", end: "2026-01-08" }],
      },
      rollupPercent: 50,
    };
    const group: VisibleRow = {
      type: "group",
      y: 28,
      id: "g1",
      categoryId: "c1",
      category: "要件定義",
      label: "設計",
      collapsed: false,
      summary: null,
      rollupPercent: null,
    };
    const input = baseInput();
    input.visibleRows = [category, group, input.visibleRows[0]!];
    const payload = buildExcelExportPayload(input);
    expect(payload.rows[0]?.nameIndent).toBe(0);
    expect(payload.rows[0]?.nameBold).toBe(true);
    expect(payload.rows[1]?.nameIndent).toBe(1);
    expect(payload.rows[2]?.nameIndent).toBe(2);
    expect(payload.rows[2]?.nameBold).toBe(false);
    expect(payload.summaryCaps.length).toBe(2);
    expect(payload.dateColumns[0]?.leftBorderRgb).toBe(EXCEL_SHEET_BORDER_RGB);
    expect(payload.nonWorkingFillRgb).toBe(EXCEL_SHEET_NON_WORKING_RGB);
    expect(payload.tableBorderRgb).toBe(EXCEL_SHEET_BORDER_RGB);
  });

  // feature: EXPORT-05
  it("uses black task names and group-row gray for holidays", () => {
    const groupRow = paletteFor("light").chart.groupRow.replace("#", "");
    const light = buildExcelExportPayload(baseInput());
    const dark = buildExcelExportPayload({
      ...baseInput(),
      colorScheme: "dark",
    });
    expect(groupRow).toBe("F3F5F8");
    expect(light.rows[0]?.nameTextRgb).toBe("000000");
    expect(dark.rows[0]?.nameTextRgb).toBe("000000");
    expect(light.nonWorkingFillRgb).toBe(groupRow);
    expect(dark.nonWorkingFillRgb).toBe(groupRow);
    expect(light.headerGrayRgb).toBe(groupRow);
    expect(dark.headerGrayRgb).toBe(groupRow);
  });

  // feature: EXPORT-05
  it("uses light group and overdue name colors on a white sheet", () => {
    const lightPalette = paletteFor("light").css;
    const group: VisibleRow = {
      type: "group",
      y: 0,
      id: "g1",
      categoryId: "c1",
      category: "要件",
      label: "設計",
      collapsed: false,
      summary: null,
      rollupPercent: 30,
    };
    const overdueTask: VisibleRow = {
      type: "task",
      y: 28,
      task: {
        id: "t1",
        name: "遅れ",
        start: "2026-01-06",
        end: "2026-01-06",
        assigneeIds: [],
        status: "in-progress",
        progress: 0,
        confidence: "committed",
        predecessors: [],
        milestoneId: null,
      },
    };
    const input = baseInput();
    input.today = "2026-01-10";
    input.visibleRows = [group, overdueTask];
    const dark = buildExcelExportPayload({ ...input, colorScheme: "dark" });
    expect(dark.rows[0]?.nameTextRgb).toBe(
      lightPalette.groupText.replace("#", ""),
    );
    expect(dark.overdueNameRgb).toBe(lightPalette.dangerText.replace("#", ""));
    expect(dark.rows[1]?.nameOverdue).toBe(true);
  });

  const summarySpan = {
    start: "2026-01-07",
    end: "2026-01-08",
    covered: [{ start: "2026-01-07", end: "2026-01-08" }],
  };

  // feature: EXPORT-05
  it("keeps task indent 0 for task-only visible rows", () => {
    const payload = buildExcelExportPayload(baseInput());
    expect(payload.rows).toHaveLength(1);
    expect(payload.rows[0]?.nameIndent).toBe(0);
    expect(payload.rows[0]?.kind).toBe("task");
    expect(payload.summaryCaps).toHaveLength(0);
  });

  // feature: EXPORT-05
  it("indents two-level hierarchy like top heading and task", () => {
    const heading: VisibleRow = {
      type: "hierarchy",
      id: "h0",
      label: "まとまり",
      y: 0,
      collapsed: false,
      summary: summarySpan,
      rollupPercent: 50,
      levelIndex: 0,
      depth: 0,
      rowKind: "top",
      ancestorIds: [],
      alsoTaskParent: true,
    };
    const input = baseInput();
    input.visibleRows = [heading, input.visibleRows[0]!];
    const payload = buildExcelExportPayload(input);
    expect(payload.rows[0]?.kind).toBe("category");
    expect(payload.rows[0]?.nameIndent).toBe(0);
    expect(payload.rows[1]?.nameIndent).toBe(1);
    expect(payload.summaryCaps.length).toBeGreaterThan(0);
  });

  // feature: EXPORT-05
  it("indents five-level hierarchy through depth 4 on tasks", () => {
    const mkHeading = (
      levelIndex: number,
      depth: number,
      rowKind: "top" | "middle" | "taskParent",
      y: number,
      ancestorIds: string[],
    ): VisibleRow => ({
      type: "hierarchy",
      id: `h-${levelIndex}`,
      label: `L${levelIndex}`,
      y,
      collapsed: false,
      summary: summarySpan,
      rollupPercent: 10,
      levelIndex,
      depth,
      rowKind,
      ancestorIds,
    });
    const headings = [
      mkHeading(0, 0, "top", 0, []),
      mkHeading(1, 1, "middle", 28, ["h-0"]),
      mkHeading(2, 2, "middle", 56, ["h-0", "h-1"]),
      mkHeading(3, 3, "taskParent", 84, ["h-0", "h-1", "h-2"]),
    ];
    const input = baseInput();
    input.visibleRows[0]!.y = 112;
    input.visibleRows = [...headings, input.visibleRows[0]!];
    const payload = buildExcelExportPayload(input);
    expect(payload.rows.map((row) => row.nameIndent)).toEqual([0, 1, 2, 3, 4]);
    expect(payload.rows[0]?.kind).toBe("category");
    expect(payload.rows[3]?.kind).toBe("group");
    expect(payload.summaryCaps.length).toBeGreaterThan(2);
  });

  // feature: EXPORT-05
  it("matches legacy category group task indents for three-level outline headings", () => {
    const top: VisibleRow = {
      type: "hierarchy",
      id: "h0",
      label: "工程",
      y: 0,
      collapsed: false,
      summary: summarySpan,
      rollupPercent: 40,
      levelIndex: 0,
      depth: 0,
      rowKind: "top",
      ancestorIds: [],
    };
    const parent: VisibleRow = {
      type: "hierarchy",
      id: "h1",
      label: "機能",
      y: 28,
      collapsed: false,
      summary: summarySpan,
      rollupPercent: 30,
      levelIndex: 1,
      depth: 1,
      rowKind: "taskParent",
      ancestorIds: ["h0"],
    };
    const input = baseInput();
    input.visibleRows[0]!.y = 56;
    input.visibleRows = [top, parent, input.visibleRows[0]!];
    const payload = buildExcelExportPayload(input);
    expect(payload.rows.map((row) => row.nameIndent)).toEqual([0, 1, 2]);
    expect(payload.rows[0]?.kind).toBe("category");
    expect(payload.rows[1]?.kind).toBe("group");
  });

  // feature: EXPORT-05
  it("uses milestone group name on milestone rows", () => {
    const input = baseInput();
    input.tier = "month";
    input.timelineStart = parseDate("2026-09-01");
    input.timelineEnd = parseDate("2026-11-01");
    input.milestoneGroups = [{ id: "mg1", name: "リリース" }];
    input.exportMilestones = [
      {
        id: "m1",
        name: "α版",
        date: "2026-10-01",
        confidence: "committed",
        groupId: "mg1",
      },
      {
        id: "m2",
        name: "本番",
        date: "2026-10-15",
        confidence: "committed",
        groupId: "mg1",
      },
    ];
    input.milestoneBandLayout = {
      blocks: [
        {
          group: { id: "mg1", name: "リリース" },
          offsetY: milestoneBandStageYFromAccumulated(0),
          height: 20,
          milestones: input.exportMilestones,
          lanes: new Map(),
          displayLabels: new Map(),
          centerYById: new Map(),
        },
      ],
      totalHeight: 20,
      centerYById: new Map(),
      displayLabels: new Map(),
    };
    const payload = buildExcelExportPayload(input);
    expect(payload.milestoneRows).toHaveLength(1);
    expect(payload.milestoneRows[0]?.name).toBe("リリース");
    expect(payload.dateColumnWidthPx).toBe(
      excelDateColumnWidthPx("month"),
    );
  });

  // feature: EXPORT-05
  it("leaves field columns off by default", () => {
    const input = baseInput();
    input.fieldDefs = [
      { key: "score", name: "点数", type: "number" },
      { key: "memo", name: "メモ", type: "text" },
    ];
    input.excelFieldColumns = { score: false, memo: false };
    const taskRow = input.visibleRows[0];
    if (taskRow.type === "task") {
      taskRow.task.fieldValues = { score: 10, memo: "hi" };
    }
    const payload = buildExcelExportPayload(input);
    expect(payload.leftHeaders).toEqual(["名前", "開始", "終了", "ノート"]);
    expect(payload.rows[0]?.cells).toEqual([
      "設計",
      "2026-01-07",
      "2026-01-08",
      "",
    ]);
  });

  // feature: EXPORT-05
  it("formats enabled field columns before note", () => {
    const input = baseInput();
    input.fieldDefs = [
      { key: "score", name: "点数", type: "number" },
      { key: "ratio", name: "消化率", type: "number", percent: true },
      { key: "due", name: "確認日", type: "date" },
      { key: "lane", name: "区分", type: "choice", choices: ["内製"] },
      { key: "memo", name: "メモ", type: "text" },
    ];
    input.excelFieldColumns = {
      score: true,
      ratio: true,
      due: true,
      lane: true,
      memo: true,
    };
    const taskRow = input.visibleRows[0];
    if (taskRow.type === "task") {
      taskRow.task.fieldValues = {
        score: 3,
        ratio: 30,
        due: "2026-03-01",
        lane: "内製",
        memo: "本文",
      };
    }
    const payload = buildExcelExportPayload(input);
    expect(payload.leftHeaders).toEqual([
      "名前",
      "開始",
      "終了",
      "点数",
      "消化率",
      "確認日",
      "区分",
      "メモ",
      "ノート",
    ]);
    expect(payload.dateColumnIndices).toEqual([1, 2, 5]);
    expect(payload.rows[0]?.cells).toEqual([
      "設計",
      "2026-01-07",
      "2026-01-08",
      "3",
      "30%",
      "2026-03-01",
      "内製",
      "本文",
      "",
    ]);
  });

  // feature: EXPORT-05
  it("puts full assignee text in one column for tasks and leaves headings empty", () => {
    const members = [
      { id: "sato", name: "佐藤" },
      { id: "tanaka", name: "田中" },
    ];
    const catalog = memberMapFromList(members);
    const excelColumns = {
      ...DEFAULT_EXCEL_EXPORT_COLUMNS,
      assignee: true,
    };
    const category: VisibleRow = {
      type: "category",
      y: 0,
      id: "c1",
      label: "要件定義",
      collapsed: false,
      summary: summarySpan,
      rollupPercent: 50,
    };
    const heading: VisibleRow = {
      type: "hierarchy",
      id: "h0",
      label: "まとまり",
      y: 0,
      collapsed: false,
      summary: summarySpan,
      rollupPercent: 50,
      levelIndex: 0,
      depth: 0,
      rowKind: "top",
      ancestorIds: [],
      alsoTaskParent: true,
    };
    const inputMulti = baseInput();
    inputMulti.excelColumns = excelColumns;
    inputMulti.memberCatalog = catalog;
    const taskRow = inputMulti.visibleRows[0]!;
    if (taskRow.type === "task") {
      taskRow.task.assigneeIds = ["sato", "tanaka"];
    }
    inputMulti.visibleRows = [category, heading, taskRow];
    const payloadMulti = buildExcelExportPayload(inputMulti);
    expect(payloadMulti.leftHeaders.filter((h) => h === "担当")).toEqual([
      "担当",
    ]);
    const assigneeIndex = payloadMulti.leftHeaders.indexOf("担当");
    expect(assigneeIndex).toBe(1);
    expect(payloadMulti.rows[0]?.kind).toBe("category");
    expect(payloadMulti.rows[0]?.cells[assigneeIndex]).toBe("");
    expect(payloadMulti.rows[1]?.cells[assigneeIndex]).toBe("");
    const taskCells = payloadMulti.rows[2]?.cells;
    expect(taskCells?.[assigneeIndex]).toBe(
      assigneeExcelCellLabel(["sato", "tanaka"], catalog),
    );

    const inputOne = baseInput();
    inputOne.excelColumns = excelColumns;
    inputOne.memberCatalog = catalog;
    const oneTask = inputOne.visibleRows[0]!;
    if (oneTask.type === "task") {
      oneTask.task.assigneeIds = ["sato"];
    }
    const payloadOne = buildExcelExportPayload(inputOne);
    expect(payloadMulti.rows.length).toBe(payloadOne.rows.length + 2);
    expect(payloadMulti.shapes.length).toBeGreaterThan(payloadOne.shapes.length);

    const inputMultiTaskOnly = baseInput();
    inputMultiTaskOnly.excelColumns = excelColumns;
    inputMultiTaskOnly.memberCatalog = catalog;
    const multiTask = inputMultiTaskOnly.visibleRows[0]!;
    if (multiTask.type === "task") {
      multiTask.task.assigneeIds = ["sato", "tanaka"];
    }
    const payloadMultiTaskOnly = buildExcelExportPayload(inputMultiTaskOnly);
    expect(payloadMultiTaskOnly.rows.length).toBe(payloadOne.rows.length);
    expect(payloadMultiTaskOnly.shapes.length).toBe(payloadOne.shapes.length);
  });

  // feature: EXPORT-05
  it("does not add assignee cells on milestone rows when the column is on", () => {
    const input = baseInput();
    input.excelColumns = {
      ...DEFAULT_EXCEL_EXPORT_COLUMNS,
      assignee: true,
    };
    input.memberCatalog = memberMapFromList([{ id: "sato", name: "佐藤" }]);
    const taskRow = input.visibleRows[0]!;
    if (taskRow.type === "task") {
      taskRow.task.assigneeIds = ["sato"];
    }
    input.tier = "month";
    input.timelineStart = parseDate("2026-09-01");
    input.timelineEnd = parseDate("2026-11-01");
    input.milestoneGroups = [{ id: "mg1", name: "リリース" }];
    input.exportMilestones = [
      {
        id: "m1",
        name: "α版",
        date: "2026-10-01",
        confidence: "committed",
        groupId: "mg1",
      },
    ];
    input.milestoneBandLayout = {
      blocks: [
        {
          group: { id: "mg1", name: "リリース" },
          offsetY: milestoneBandStageYFromAccumulated(0),
          height: 20,
          milestones: input.exportMilestones,
          lanes: new Map(),
          displayLabels: new Map(),
          centerYById: new Map(),
        },
      ],
      totalHeight: 20,
      centerYById: new Map(),
      displayLabels: new Map(),
    };
    const payload = buildExcelExportPayload(input);
    expect(payload.milestoneRows).toHaveLength(1);
    expect(payload.milestoneRows[0]?.name).toBe("リリース");
    const assigneeIndex = payload.leftHeaders.indexOf("担当");
    expect(payload.rows[0]?.cells[assigneeIndex]).toBe("佐藤");
    expect(
      payload.milestoneMarks.every((mark) => !mark.character.includes("佐藤")),
    ).toBe(true);
  });

  // feature: VIEW-14, EXPORT-05
  it("includes row fill rgb for colored tasks", () => {
    const input = baseInput();
    const row = input.visibleRows[0];
    if (row?.type !== "task") throw new Error("expected task row");
    input.visibleRows = [
      {
        ...row,
        task: { ...row.task, colorId: "focus" },
      },
    ];
    input.colors = [
      {
        id: "focus",
        name: "注力",
        description: "x",
        color: {
          light: { bg: "#FEF3C7" },
          dark: { bg: "#78350F" },
        },
      },
    ];
    const payload = buildExcelExportPayload(input);
    expect(payload.rows[0]?.rowFillRgb).toBe("FEF3C7");
    const darkPayload = buildExcelExportPayload({
      ...input,
      colorScheme: "dark",
    });
    expect(darkPayload.rows[0]?.rowFillRgb).toBe("FEF3C7");
  });

  // feature: EXPORT-05
  it("puts connection curves into the payload", () => {
    const task2: VisibleRow = {
      type: "task",
      y: 28,
      task: {
        id: "t2",
        name: "実装",
        start: "2026-01-08",
        end: "2026-01-09",
        assigneeIds: [],
        status: "in-progress",
        progress: 0,
        confidence: "committed",
        predecessors: [],
        milestoneId: null,
      },
    };
    const input = baseInput();
    input.visibleRows = [input.visibleRows[0]!, task2];
    input.connections = [
      { taskIds: ["t1", "t2"], label: "関係" },
    ];
    const payload = buildExcelExportPayload(input);
    expect(payload.connectionCurves).toEqual([
      {
        fromShapeIndex: 0,
        toShapeIndex: 1,
        strokeRgb: "0369A1",
        label: "関係",
        labelTextRgb: "075985",
      },
    ]);
  });

  // feature: EXPORT-05
  it("leaves dependency connectors unchanged when a connection is present", () => {
    const task2: VisibleRow = {
      type: "task",
      y: 28,
      task: {
        id: "t2",
        name: "実装",
        start: "2026-01-08",
        end: "2026-01-09",
        assigneeIds: [],
        status: "in-progress",
        progress: 0,
        confidence: "committed",
        predecessors: ["t1"],
        milestoneId: null,
      },
    };
    const input = baseInput();
    input.visibleRows = [input.visibleRows[0]!, task2];
    input.links = [{ fromId: "t1", toId: "t2", broken: false }];
    input.connections = [
      { taskIds: ["t1", "t2"], label: "関係" },
    ];
    input.colorScheme = "dark";
    const payload = buildExcelExportPayload(input);
    expect(payload.connectors).toHaveLength(1);
    expect(payload.connectors[0]?.straight).toBe(false);
    expect(payload.connectors[0]?.strokeRgb).toBe(
      paletteFor("light").chart.linkOk.replace("#", ""),
    );
    expect(payload.connectionCurves).toHaveLength(1);
  });

  // feature: TC-EXPORT-03
  it("refuses export when visible rows exceed 10000", () => {
    const template = baseInput().visibleRows.find((row) => row.type === "task");
    if (!template || template.type !== "task") {
      throw new Error("task row missing in baseInput");
    }
    const rows: VisibleRow[] = Array.from({ length: 10_000 }, (_, index) => ({
      ...template,
      y: index * 22,
      task: {
        ...template.task,
        id: `t-${index}`,
        name: `行${index}`,
      },
    }));
    const input = baseInput();
    input.visibleRows = rows;
    expect(() => buildExcelExportPayload(input)).toThrow(
      "書き出し対象の行数が上限（10000 行）を超えています。絞り込みや折りたたみで行数を減らしてください。",
    );
  });

  // feature: EXPORT-05
  it("lists date column indices and keeps iso values for excel date cells", () => {
    const payload = buildExcelExportPayload(baseInput());
    expect(payload.dateColumnIndices).toEqual([1, 2]);
    expect(payload.dateLeftColumnWidth).toBeGreaterThanOrEqual(10);
    const taskRow = payload.rows.find((row) => row.cells[0] === "設計");
    expect(taskRow?.cells).toContain("2026-01-07");
    expect(taskRow?.cells).toContain("2026-01-08");
  });

  // feature: RG-F5-2
  it("puts the smoke task name, start date, and Japanese text in the excel payload", () => {
    const doc = loadRegressionSchedule("smoke.schedule.json");
    const survey = doc.categories[0]?.groups[0]?.tasks.find((item) => item.name === "調査");
    if (!survey) throw new Error("調査 missing in smoke.schedule.json");
    const timelineStart = parseDate("2026-04-01");
    const timelineEnd = parseDate("2026-04-08");
    const visibleRows: VisibleRow[] = [{ type: "task", y: 0, task: survey }];
    const exportBase = baseInput();
    const taskNames = new Map(collectTasksFromDocument(doc).map((item) => [item.id, item.name]));
    const payload = buildExcelExportPayload({
      ...exportBase,
      title: doc.title,
      visibleRows,
      milestones: [],
      exportMilestones: [],
      milestoneGroups: doc.milestoneGroups,
      milestoneBandLayout: {
        blocks: [],
        totalHeight: 0,
        centerYById: new Map(),
        displayLabels: new Map(),
      },
      timelineStart,
      timelineEnd,
      totalDays: 7,
      taskNames,
      milestoneBandHeight: 0,
    });
    const surveyRow = payload.rows.find((row) => row.cells[0] === "調査");
    expect(surveyRow).toBeDefined();
    expect(surveyRow?.cells).toContain("2026-04-01");
    expect(payload.dateColumnIndices).toEqual([1, 2]);
    expect(surveyRow?.cells.some((cell) => cell.includes("回帰確認用のノート"))).toBe(true);
  });

  function assertLeaderUpRight(leader: {
    fromXOffsetPx: number;
    toXOffsetPx: number;
    fromYOffsetPx: number;
    toYOffsetPx: number;
  }): void {
    expect(leader.fromXOffsetPx).toBeLessThan(leader.toXOffsetPx);
    expect(leader.fromYOffsetPx).toBeGreaterThan(leader.toYOffsetPx);
  }

  const excelBubble = (): SpeechBubble => ({
    id: "bubble-export-1",
    target: { kind: "row", id: "t1" },
    attach: { side: "right", ratio: 0.5 },
    dx: 20,
    dy: 4,
    width: 100,
    text: "Excel メモ",
    fill: "#ddeeff",
    textColor: "#203040",
  });

  type FivePlaceKey =
    | "sidebar/row"
    | "bar"
    | "milestone"
    | "predecessor"
    | "connection";

  function fivePlaceConstants() {
    const MS_GROUP = "c2000001-0000-4000-8000-000000000002";
    const MS_ID = "f2000001-0000-4000-8000-000000000002";
    const FROM = "t-five-pred-from";
    const TO = "t-five-pred-to";
    const TASK_A = "t-five-conn-a";
    const TASK_B = "t-five-conn-b";
    const connId = TASK_A < TASK_B ? TASK_A : TASK_B;
    const connPeer = TASK_A < TASK_B ? TASK_B : TASK_A;
    const taskId = "t1";
    return {
      MS_GROUP,
      MS_ID,
      FROM,
      TO,
      TASK_A,
      TASK_B,
      connId,
      connPeer,
      taskId,
    };
  }

  function fivePlaceExpandedExcelBubbles(): SpeechBubble[] {
    const ids = fivePlaceConstants();
    return [
      {
        id: "bubble-five-row",
        target: { kind: "row", id: ids.taskId },
        attach: { side: "right", ratio: 0.5 },
        dx: 12,
        dy: 4,
        width: 160,
        text: "吹出・行",
      },
      {
        id: "bubble-five-bar",
        target: { kind: "bar", id: ids.taskId },
        attach: { side: "right", ratio: 0.5 },
        dx: 30,
        dy: -40,
        width: 160,
        text: "吹出・棒",
      },
      {
        id: "bubble-five-ms",
        target: { kind: "milestone", id: ids.MS_ID },
        attach: { side: "right", ratio: 0.5 },
        dx: 24,
        dy: -40,
        width: 160,
        text: "吹出・菱形",
      },
      {
        id: "bubble-five-pred",
        target: { kind: "predecessor", id: ids.TO, peer: ids.FROM },
        attach: { side: "right", ratio: 0.5 },
        dx: 28,
        dy: -40,
        width: 160,
        text: "吹出・前後",
      },
      {
        id: "bubble-five-conn",
        target: { kind: "connection", id: ids.connId, peer: ids.connPeer },
        attach: { side: "right", ratio: 0.5 },
        dx: 32,
        dy: -40,
        width: 160,
        text: "吹出・繋がり",
      },
    ];
  }

  function buildFivePlaceExcelInput(
    tier: GridTier,
    timelineStart: Date,
    timelineEnd: Date,
    bubbleForPlace: (place: FivePlaceKey) => SpeechBubble,
    extra?: Partial<ScheduleExcelInput>,
  ): ScheduleExcelInput {
    const ids = fivePlaceConstants();
    const chartPxPerDay = 40;
    const taskRow = baseInput().visibleRows[0]!;
    const predFrom = {
      id: ids.FROM,
      name: "先行",
      start: "2026-01-07",
      end: "2026-01-08",
      assigneeIds: [] as string[],
      status: "in-progress" as const,
      progress: 30,
      confidence: "committed" as const,
      predecessors: [] as string[],
      milestoneId: null,
    };
    const predTo = {
      ...predFrom,
      id: ids.TO,
      name: "後続",
      start: "2026-01-09",
      end: "2026-01-10",
      predecessors: [ids.FROM],
    };
    const taskA = { ...predFrom, id: ids.TASK_A, name: "左" };
    const taskB = {
      ...predFrom,
      id: ids.TASK_B,
      name: "右",
      start: "2026-01-09",
      end: "2026-01-10",
    };
    const places: FivePlaceKey[] = [
      "sidebar/row",
      "bar",
      "milestone",
      "predecessor",
      "connection",
    ];
    return {
      ...baseInput(),
      tier,
      timelineStart,
      timelineEnd,
      pxPerDay: chartPxPerDay,
      visibleRows: [
        taskRow,
        { type: "task", y: 28, task: predFrom },
        { type: "task", y: 56, task: predTo },
        { type: "task", y: 84, task: taskA },
        { type: "task", y: 112, task: taskB },
      ],
      taskNames: new Map([
        [ids.taskId, "設計"],
        [ids.FROM, "先行"],
        [ids.TO, "後続"],
        [ids.TASK_A, "左"],
        [ids.TASK_B, "右"],
      ]),
      milestoneGroups: [{ id: ids.MS_GROUP, name: "帯" }],
      exportMilestones: [
        {
          id: ids.MS_ID,
          name: "星",
          date: "2026-01-07",
          confidence: "committed",
          groupId: ids.MS_GROUP,
        },
      ],
      milestoneBandLayout: {
        blocks: [
          {
            group: { id: ids.MS_GROUP, name: "帯" },
            offsetY: milestoneBandStageYFromAccumulated(0),
            height: 26,
            milestones: [
              {
                id: ids.MS_ID,
                name: "星",
                date: "2026-01-07",
                confidence: "committed",
                groupId: ids.MS_GROUP,
              },
            ],
            lanes: new Map([[ids.MS_ID, 0]]),
            displayLabels: new Map([[ids.MS_ID, "星"]]),
            centerYById: new Map([
              [ids.MS_ID, milestoneGroupLocalYFromLane(0, 26)],
            ]),
          },
        ],
        totalHeight: 26,
        centerYById: new Map([
          [ids.MS_ID, milestoneBandStageYFromAccumulated(13)],
        ]),
        displayLabels: new Map([[ids.MS_ID, "星"]]),
      },
      milestoneBandHeight: 26,
      milestones: [
        {
          id: ids.MS_ID,
          name: "星",
          date: "2026-01-07",
          confidence: "committed",
          groupId: ids.MS_GROUP,
        },
      ],
      links: [{ fromId: ids.FROM, toId: ids.TO, broken: false }],
      connections: [{ label: "関係", taskIds: [ids.TASK_A, ids.TASK_B] }],
      bubbles: places.map(bubbleForPlace),
      ...extra,
    };
  }

  function leftClipBubble(
    place: FivePlaceKey,
    ids: ReturnType<typeof fivePlaceConstants>,
    dx: number,
    text: string,
  ): SpeechBubble {
    const attach = { side: "left" as const, ratio: 0.5 };
    const target =
      place === "sidebar/row"
        ? ({ kind: "row", id: ids.taskId } as const)
        : place === "bar"
          ? ({ kind: "bar", id: ids.taskId } as const)
          : place === "milestone"
            ? ({ kind: "milestone", id: ids.MS_ID } as const)
            : place === "predecessor"
              ? ({ kind: "predecessor", id: ids.TO, peer: ids.FROM } as const)
              : ({
                  kind: "connection",
                  id: ids.connId,
                  peer: ids.connPeer,
                } as const);
    return {
      id: `bubble-left-clip-${place}`,
      target,
      attach,
      dx,
      dy: 4,
      width: 160,
      text,
    };
  }

  type BubbleLeaderExpect = {
    boxX: number;
    boxY?: number;
    fromX: number;
    toX: number;
    fromY?: number;
    toY?: number;
    widthPx?: number;
    heightPx?: number;
  };

  function speechBubbleLeaderForText(
    payload: ReturnType<typeof buildExcelExportPayload>,
    text: string,
  ) {
    const shape = payload.speechBubbleShapes.find((item) => item.text === text);
    expect(shape, text).toBeDefined();
    const shapeIndex = payload.speechBubbleShapes.indexOf(shape!);
    const leader = payload.speechBubbleLeaders[shapeIndex];
    expect(leader, text).toBeDefined();
    return { shape: shape!, leader: leader! };
  }

  function expectBubbleLeaderOffsets(
    payload: ReturnType<typeof buildExcelExportPayload>,
    text: string,
    expected: BubbleLeaderExpect,
  ): void {
    const { shape, leader } = speechBubbleLeaderForText(payload, text);
    expect(shape.xOffsetPx, text).toBe(expected.boxX);
    if (expected.boxY !== undefined) {
      expect(shape.yOffsetPx, text).toBe(expected.boxY);
    }
    if (expected.widthPx !== undefined) {
      expect(shape.widthPx, text).toBe(expected.widthPx);
    }
    if (expected.heightPx !== undefined) {
      expect(shape.heightPx, text).toBe(expected.heightPx);
    }
    expect(leader.fromXOffsetPx, text).toBe(expected.fromX);
    expect(leader.toXOffsetPx, text).toBe(expected.toX);
    if (expected.fromY !== undefined) {
      expect(leader.fromYOffsetPx, text).toBe(expected.fromY);
    }
    if (expected.toY !== undefined) {
      expect(leader.toYOffsetPx, text).toBe(expected.toY);
    }
  }

  const FIVE_PLACES: FivePlaceKey[] = [
    "sidebar/row",
    "bar",
    "milestone",
    "predecessor",
    "connection",
  ];

  const LEFT_CLIP_OFFSETS: Record<
    "day" | "week" | "month",
    Record<FivePlaceKey, { boxX: number; fromX: number; toX: number }>
  > = {
    day: {
      "sidebar/row": { boxX: -226, fromX: -146, toX: -146 },
      bar: { boxX: -132, fromX: 48, toX: 28 },
      milestone: { boxX: -138, fromX: 42, toX: 22 },
      predecessor: { boxX: -41, fromX: 139, toX: 119 },
      connection: { boxX: -32, fromX: 148, toX: 128 },
    },
    week: {
      "sidebar/row": { boxX: -226, fromX: -146, toX: -146 },
      bar: { boxX: -172, fromX: 8, toX: -12 },
      milestone: { boxX: -173, fromX: 7, toX: -13 },
      predecessor: { boxX: -156, fromX: 24, toX: 4 },
      connection: { boxX: -155, fromX: 25, toX: 5 },
    },
    month: {
      "sidebar/row": { boxX: -226, fromX: -146, toX: -146 },
      bar: { boxX: -176, fromX: 4, toX: -16 },
      milestone: { boxX: -177, fromX: 3, toX: -17 },
      predecessor: { boxX: -170, fromX: 10, toX: -10 },
      connection: { boxX: -169, fromX: 11, toX: -9 },
    },
  };

  const LEFT_CLIP_BOTTOM_OVERFLOW: Record<
    FivePlaceKey,
    BubbleLeaderExpect
  > = {
    "sidebar/row": {
      boxX: -226,
      boxY: 414,
      fromX: -146,
      toX: -146,
      fromY: 14,
      toY: 414,
    },
    bar: {
      boxX: -132,
      boxY: 414,
      fromX: 48,
      toX: 28,
      fromY: 14,
      toY: 414,
    },
    milestone: {
      boxX: -138,
      boxY: 413,
      fromX: 42,
      toX: 22,
      fromY: 13,
      toY: 413,
    },
    predecessor: {
      boxX: -41,
      boxY: 438,
      fromX: 139,
      toX: 119,
      fromY: 38,
      toY: 438,
    },
    connection: {
      boxX: -32,
      boxY: 449,
      fromX: 148,
      toX: 128,
      fromY: 49,
      toY: 449,
    },
  };

  const NEGATIVE_Y_OFFSETS: Record<FivePlaceKey, BubbleLeaderExpect> = {
    "sidebar/row": {
      boxX: 12,
      boxY: -106,
      fromX: 0,
      toX: 12,
      fromY: 14,
      toY: -82,
    },
    bar: {
      boxX: 156,
      boxY: -106,
      fromX: 144,
      toX: 156,
      fromY: 14,
      toY: -82,
    },
    milestone: {
      boxX: 66,
      boxY: -107,
      fromX: 54,
      toX: 66,
      fromY: 13,
      toY: -83,
    },
    predecessor: {
      boxX: 151,
      boxY: -82,
      fromX: 139,
      toX: 151,
      fromY: 38,
      toY: -58,
    },
    connection: {
      boxX: 160,
      boxY: -71,
      fromX: 148,
      toX: 160,
      fromY: 49,
      toY: -46,
    },
  };

  const FAR_RIGHT_OFFSETS: Record<FivePlaceKey, BubbleLeaderExpect> = {
    "sidebar/row": {
      boxX: 1400,
      boxY: 18,
      fromX: 0,
      toX: 1400,
      fromY: 14,
      toY: 18,
    },
    bar: {
      boxX: 1544,
      boxY: 18,
      fromX: 144,
      toX: 1544,
      fromY: 14,
      toY: 18,
    },
    milestone: {
      boxX: 1454,
      boxY: 17,
      fromX: 54,
      toX: 1454,
      fromY: 13,
      toY: 17,
    },
    predecessor: {
      boxX: 1539,
      boxY: 42,
      fromX: 139,
      toX: 1539,
      fromY: 38,
      toY: 42,
    },
    connection: {
      boxX: 1548,
      boxY: 53,
      fromX: 148,
      toX: 1548,
      fromY: 49,
      toY: 53,
    },
  };

  const COLLAPSED_LEFT_CLIP_BOX_X: Record<FivePlaceKey, number> = {
    "sidebar/row": -146,
    bar: 48,
    milestone: 42,
    predecessor: 139,
    connection: 148,
  };

  // feature: EXPORT-01, EDIT-24
  it("buildExcelExportPayload_bubbleOnBubbleChildVisibleInExport", () => {
    const parent = excelBubble();
    const child: SpeechBubble = {
      id: "bubble-export-child",
      target: { kind: "bubble", id: parent.id },
      attach: { side: "top", ratio: 0.5 },
      dx: 3,
      dy: -5,
      width: 90,
      text: "子 Excel",
    };
    const payload = buildExcelExportPayload({
      ...baseInput(),
      bubbles: [parent, child],
    });
    expect(payload.speechBubbleShapes.map((shape) => shape.text)).toEqual([
      "Excel メモ",
      "子 Excel",
    ]);
    expect(payload.speechBubbleLeaders.length).toBe(2);
  });

  // feature: EDIT-24, EXPORT-01
  it("buildExcelExportPayload_chartMilestoneOmitsHiddenChild", () => {
    const MS_GROUP = "c2000001-0000-4000-8000-000000000001";
    const MS_ID = "f2000001-0000-4000-8000-000000000001";
    const parent: SpeechBubble = {
      id: "bubble-export-ms-parent",
      target: { kind: "milestone", id: MS_ID },
      attach: { side: "right", ratio: 0.5 },
      dx: 18,
      dy: -20,
      width: 96,
      text: "菱形Excel親",
    };
    const child: SpeechBubble = {
      id: "bubble-export-ms-child",
      target: { kind: "bubble", id: parent.id },
      attach: { side: "top", ratio: 0.5 },
      dx: 2,
      dy: -4,
      width: 80,
      text: "隠れる菱形Excel子",
    };
    const payload = buildExcelExportPayload({
      ...baseInput(),
      milestoneGroups: [{ id: MS_GROUP, name: "帯" }],
      exportMilestones: [
        {
          id: MS_ID,
          name: "星",
          date: "2026-01-07",
          confidence: "committed",
          groupId: MS_GROUP,
        },
      ],
      milestoneBandLayout: {
        blocks: [
          {
            group: { id: MS_GROUP, name: "帯" },
            offsetY: milestoneBandStageYFromAccumulated(0),
            height: 26,
            milestones: [
              {
                id: MS_ID,
                name: "星",
                date: "2026-01-07",
                confidence: "committed",
                groupId: MS_GROUP,
              },
            ],
            lanes: new Map([[MS_ID, 0]]),
            displayLabels: new Map([[MS_ID, "星"]]),
            centerYById: new Map([
              [MS_ID, milestoneGroupLocalYFromLane(0, 26)],
            ]),
          },
        ],
        totalHeight: 26,
        centerYById: new Map([
          [MS_ID, milestoneBandStageYFromAccumulated(13)],
        ]),
        displayLabels: new Map([[MS_ID, "星"]]),
      },
      milestoneBandHeight: 26,
      bubbles: [parent, child],
      collapsedBubbleIds: new Set([parent.id]),
    });
    expect(payload.speechBubbleShapes.map((shape) => shape.text)).toEqual(["+"]);
    expect(
      payload.speechBubbleShapes.some((shape) =>
        shape.text.includes("隠れる菱形Excel子"),
      ),
    ).toBe(false);
    expect(payload.speechBubbleLeaders).toHaveLength(0);
  });

  // feature: EDIT-24, EXPORT-01
  it("buildExcelExportPayload_chartPredecessorOmitsHiddenChild", () => {
    const FROM = "t-pred-from";
    const TO = "t-pred-to";
    const taskFrom = {
      id: FROM,
      name: "先行",
      start: "2026-01-07",
      end: "2026-01-08",
      assigneeIds: [] as string[],
      status: "in-progress" as const,
      progress: 30,
      confidence: "committed" as const,
      predecessors: [] as string[],
      milestoneId: null,
    };
    const taskTo = {
      ...taskFrom,
      id: TO,
      name: "後続",
      start: "2026-01-09",
      end: "2026-01-10",
      predecessors: [FROM],
    };
    const parent: SpeechBubble = {
      id: "bubble-export-pred-parent",
      target: { kind: "predecessor", id: TO, peer: FROM },
      attach: { side: "right", ratio: 0.5 },
      dx: 18,
      dy: -20,
      width: 96,
      text: "線Excel親",
    };
    const child: SpeechBubble = {
      id: "bubble-export-pred-child",
      target: { kind: "bubble", id: parent.id },
      attach: { side: "top", ratio: 0.5 },
      dx: 2,
      dy: -4,
      width: 80,
      text: "隠れる線Excel子",
    };
    const payload = buildExcelExportPayload({
      ...baseInput(),
      visibleRows: [
        { type: "task", y: 0, task: taskFrom },
        { type: "task", y: 28, task: taskTo },
      ],
      links: [{ fromId: FROM, toId: TO, broken: false }],
      bubbles: [parent, child],
      collapsedBubbleIds: new Set([parent.id]),
    });
    expect(payload.speechBubbleShapes.map((shape) => shape.text)).toEqual(["+"]);
    expect(
      payload.speechBubbleShapes.some((shape) =>
        shape.text.includes("隠れる線Excel子"),
      ),
    ).toBe(false);
    expect(payload.speechBubbleLeaders).toHaveLength(0);
  });

  // feature: EDIT-24, EXPORT-01
  it("buildExcelExportPayload_chartConnectionOmitsHiddenChild", () => {
    const TASK_A = "t-conn-a";
    const TASK_B = "t-conn-b";
    const id = TASK_A < TASK_B ? TASK_A : TASK_B;
    const peer = TASK_A < TASK_B ? TASK_B : TASK_A;
    const taskA = {
      id: TASK_A,
      name: "左",
      start: "2026-01-07",
      end: "2026-01-08",
      assigneeIds: [] as string[],
      status: "in-progress" as const,
      progress: 30,
      confidence: "committed" as const,
      predecessors: [] as string[],
      milestoneId: null,
    };
    const taskB = {
      ...taskA,
      id: TASK_B,
      name: "右",
      start: "2026-01-09",
      end: "2026-01-10",
    };
    const parent: SpeechBubble = {
      id: "bubble-export-conn-parent",
      target: { kind: "connection", id, peer },
      attach: { side: "right", ratio: 0.5 },
      dx: 18,
      dy: -20,
      width: 96,
      text: "弧Excel親",
    };
    const child: SpeechBubble = {
      id: "bubble-export-conn-child",
      target: { kind: "bubble", id: parent.id },
      attach: { side: "top", ratio: 0.5 },
      dx: 2,
      dy: -4,
      width: 80,
      text: "隠れる弧Excel子",
    };
    const payload = buildExcelExportPayload({
      ...baseInput(),
      visibleRows: [
        { type: "task", y: 0, task: taskA },
        { type: "task", y: 28, task: taskB },
      ],
      connections: [{ label: "関係", taskIds: [TASK_A, TASK_B] }],
      bubbles: [parent, child],
      collapsedBubbleIds: new Set([parent.id]),
    });
    expect(payload.speechBubbleShapes.map((shape) => shape.text)).toEqual(["+"]);
    expect(
      payload.speechBubbleShapes.some((shape) =>
        shape.text.includes("隠れる弧Excel子"),
      ),
    ).toBe(false);
    expect(payload.speechBubbleLeaders).toHaveLength(0);
  });

  // feature: EDIT-24, EXPORT-01
  it("buildExcelExportPayload_chartBarOmitsHiddenChild", () => {
    const parent: SpeechBubble = {
      id: "bubble-export-bar-parent",
      target: { kind: "bar", id: "t1" },
      attach: { side: "right", ratio: 0.5 },
      dx: 18,
      dy: -20,
      width: 96,
      text: "棒Excel親",
    };
    const child: SpeechBubble = {
      id: "bubble-export-bar-child",
      target: { kind: "bubble", id: parent.id },
      attach: { side: "top", ratio: 0.5 },
      dx: 2,
      dy: -4,
      width: 80,
      text: "隠れる棒Excel子",
    };
    const payload = buildExcelExportPayload({
      ...baseInput(),
      bubbles: [parent, child],
      collapsedBubbleIds: new Set([parent.id]),
    });
    expect(payload.speechBubbleShapes.map((shape) => shape.text)).toEqual(["+"]);
    expect(
      payload.speechBubbleShapes.some((shape) =>
        shape.text.includes("隠れる棒Excel子"),
      ),
    ).toBe(false);
    expect(payload.speechBubbleLeaders).toHaveLength(0);
  });

  // feature: EXPORT-01, EDIT-24
  it("buildExcelExportPayload_omitsChildBubbleWhenParentCollapsed", () => {
    const parent = excelBubble();
    const child: SpeechBubble = {
      id: "bubble-export-hidden-child",
      target: { kind: "bubble", id: parent.id },
      attach: { side: "left", ratio: 0.5 },
      dx: 2,
      dy: -4,
      width: 80,
      text: "隠れる子Excel",
    };
    const payload = buildExcelExportPayload({
      ...baseInput(),
      bubbles: [parent, child],
      collapsedBubbleIds: new Set([parent.id]),
    });
    expect(payload.speechBubbleShapes.map((shape) => shape.text)).toEqual(["+"]);
    expect(
      payload.speechBubbleShapes.some((shape) => shape.text.includes("隠れる")),
    ).toBe(false);
    expect(payload.speechBubbleLeaders).toHaveLength(0);
  });

  // feature: EXPORT-01, EDIT-24
  // spec: EXPORT-01-HIDDEN-OMIT
  it("buildExcelExportPayload_omitsSpeechBubblesWhenHidden", () => {
    const payload = buildExcelExportPayload({
      ...baseInput(),
      bubbles: [excelBubble()],
      bubblesHidden: true,
    });
    expect(payload.speechBubbleShapes).toEqual([]);
    expect(payload.speechBubbleLeaders).toEqual([]);
  });

  // feature: EXPORT-01, EDIT-24
  it("buildExcelExportPayload_sidebarLeaderGoesUpRightFromDateAreaLeft", () => {
    const bubble: SpeechBubble = {
      id: "bubble-sidebar-up-right",
      target: { kind: "row", id: "t1" },
      attach: { side: "right", ratio: 0.5 },
      dx: 12,
      dy: -40,
      width: 160,
      text: "サイド上右",
    };
    const input: ScheduleExcelInput = {
      ...baseInput(),
      bubbles: [bubble],
    };
    const payload = buildExcelExportPayload(input);
    expect(payload.speechBubbleLeaders).toHaveLength(1);
    const leader = payload.speechBubbleLeaders[0]!;
    const labelWidth = exportLabelWidthForBubbles(input);
    const layouts = collectExportSpeechBubbleLayouts(input, labelWidth);
    const layout = layouts.find((item) => item.bubble.id === bubble.id);
    expect(layout).toBeDefined();
    const expectedToX = Math.round(layout!.tailEnd.x);
    expect(leader.fromXOffsetPx).toBe(0);
    expect(leader.toXOffsetPx).toBe(expectedToX);
    assertLeaderUpRight(leader);
  });

  // feature: EXPORT-01, EDIT-24
  it("buildExcelExportPayload_chartLeadersKeepUpRightOrderAfterRemap", () => {
    const chartPxPerDay = 40;
    const timelineStart = parseDate("2026-01-06");
    const timelineEnd = parseDate("2026-01-10");
    const MS_GROUP = "c2000001-0000-4000-8000-000000000003";
    const MS_ID = "f2000001-0000-4000-8000-000000000003";
    const FROM = "t-chart-pred-from";
    const TO = "t-chart-pred-to";
    const TASK_A = "t-chart-conn-a";
    const TASK_B = "t-chart-conn-b";
    const connId = TASK_A < TASK_B ? TASK_A : TASK_B;
    const connPeer = TASK_A < TASK_B ? TASK_B : TASK_A;
    const taskId = "t1";
    const taskRow = baseInput().visibleRows[0]!;
    const predFrom = {
      id: FROM,
      name: "先行",
      start: "2026-01-07",
      end: "2026-01-08",
      assigneeIds: [] as string[],
      status: "in-progress" as const,
      progress: 30,
      confidence: "committed" as const,
      predecessors: [] as string[],
      milestoneId: null,
    };
    const predTo = {
      ...predFrom,
      id: TO,
      name: "後続",
      start: "2026-01-09",
      end: "2026-01-10",
      predecessors: [FROM],
    };
    const taskA = { ...predFrom, id: TASK_A, name: "左" };
    const taskB = {
      ...predFrom,
      id: TASK_B,
      name: "右",
      start: "2026-01-09",
      end: "2026-01-10",
    };
    const sharedInput: Omit<ScheduleExcelInput, "bubbles"> = {
      ...baseInput(),
      timelineStart,
      timelineEnd,
      pxPerDay: chartPxPerDay,
      visibleRows: [
        taskRow,
        { type: "task", y: 28, task: predFrom },
        { type: "task", y: 56, task: predTo },
        { type: "task", y: 84, task: taskA },
        { type: "task", y: 112, task: taskB },
      ],
      taskNames: new Map([
        [taskId, "設計"],
        [FROM, "先行"],
        [TO, "後続"],
        [TASK_A, "左"],
        [TASK_B, "右"],
      ]),
      milestoneGroups: [{ id: MS_GROUP, name: "帯" }],
      exportMilestones: [
        {
          id: MS_ID,
          name: "星",
          date: "2026-01-07",
          confidence: "committed",
          groupId: MS_GROUP,
        },
      ],
      milestoneBandLayout: {
        blocks: [
          {
            group: { id: MS_GROUP, name: "帯" },
            offsetY: milestoneBandStageYFromAccumulated(0),
            height: 26,
            milestones: [
              {
                id: MS_ID,
                name: "星",
                date: "2026-01-07",
                confidence: "committed",
                groupId: MS_GROUP,
              },
            ],
            lanes: new Map([[MS_ID, 0]]),
            displayLabels: new Map([[MS_ID, "星"]]),
            centerYById: new Map([
              [MS_ID, milestoneGroupLocalYFromLane(0, 26)],
            ]),
          },
        ],
        totalHeight: 26,
        centerYById: new Map([
          [MS_ID, milestoneBandStageYFromAccumulated(13)],
        ]),
        displayLabels: new Map([[MS_ID, "星"]]),
      },
      milestoneBandHeight: 26,
      milestones: [
        {
          id: MS_ID,
          name: "星",
          date: "2026-01-07",
          confidence: "committed",
          groupId: MS_GROUP,
        },
      ],
      links: [{ fromId: FROM, toId: TO, broken: false }],
      connections: [{ label: "関係", taskIds: [TASK_A, TASK_B] }],
    };
    const chartCases = [
      {
        place: "bar",
        bubble: {
          id: "bubble-chart-bar-up-right",
          target: { kind: "bar" as const, id: taskId },
          attach: { side: "right" as const, ratio: 0.5 },
          dx: 30,
          dy: -40,
          width: 160,
          text: "棒上右",
        },
      },
      {
        place: "milestone",
        bubble: {
          id: "bubble-chart-ms-up-right",
          target: { kind: "milestone" as const, id: MS_ID },
          attach: { side: "right" as const, ratio: 0.5 },
          dx: 24,
          dy: -40,
          width: 160,
          text: "菱形上右",
        },
      },
      {
        place: "predecessor",
        bubble: {
          id: "bubble-chart-pred-up-right",
          target: { kind: "predecessor" as const, id: TO, peer: FROM },
          attach: { side: "right" as const, ratio: 0.5 },
          dx: 28,
          dy: -40,
          width: 160,
          text: "前後上右",
        },
      },
      {
        place: "connection",
        bubble: {
          id: "bubble-chart-conn-up-right",
          target: { kind: "connection" as const, id: connId, peer: connPeer },
          attach: { side: "right" as const, ratio: 0.5 },
          dx: 32,
          dy: -40,
          width: 160,
          text: "繋がり上右",
        },
      },
    ] as const;
    for (const { place, bubble } of chartCases) {
      const payload = buildExcelExportPayload({
        ...sharedInput,
        bubbles: [bubble],
      });
      expect(payload.speechBubbleLeaders, place).toHaveLength(1);
      assertLeaderUpRight(payload.speechBubbleLeaders[0]!);
    }
  });

  // feature: EXPORT-01, EDIT-24
  it("buildExcelExportPayload_chartBarBubbleUsesExcelDateColumnPixels", () => {
    const timelineStart = parseDate("2026-01-06");
    const timelineEnd = parseDate("2026-01-10");
    const taskId = "t-merge";
    const taskRow: VisibleRow = {
      type: "task",
      y: 0,
      task: {
        id: taskId,
        name: "結合テスト",
        start: "2026-01-08",
        end: "2026-01-09",
        assigneeIds: [],
        status: "in-progress",
        progress: 30,
        confidence: "committed",
        predecessors: [],
        milestoneId: null,
      },
    };
    const columns = buildExcelTimeColumns(
      timelineStart,
      timelineEnd,
      "day",
      null,
    );
    const barRightExcelPx = dateAreaRightPx(
      "2026-01-08",
      "2026-01-10",
      columns,
      "day",
      EXCEL_DATE_COLUMN_WIDTH_PX,
    );
    const barBubbleDx = 52;
    const expectedBarBubbleX = barRightExcelPx + barBubbleDx;
    const chartPxPerDay = 40;
    const daysToTaskStart = 2;
    const chartBarWidthPx = chartPxPerDay * 2;
    const chartBarRightPx = daysToTaskStart * chartPxPerDay + chartBarWidthPx;
    const chartBarBubbleX = chartBarRightPx + barBubbleDx;

    const sidebarBubble: SpeechBubble = {
      id: "bubble-sidebar-migrate",
      target: { kind: "row", id: taskId },
      attach: { side: "right", ratio: 0.5 },
      dx: 12,
      dy: 4,
      width: 160,
      text: "データ移行",
    };
    const barBubble: SpeechBubble = {
      id: "bubble-bar-merge",
      target: { kind: "bar", id: taskId },
      attach: { side: "right", ratio: 0.5 },
      dx: barBubbleDx,
      dy: -8,
      width: 160,
      text: "結合テスト",
    };

    const payload = buildExcelExportPayload({
      ...baseInput(),
      timelineStart,
      timelineEnd,
      totalDays: 4,
      pxPerDay: chartPxPerDay,
      visibleRows: [taskRow],
      taskNames: new Map([[taskId, "結合テスト"]]),
      bubbles: [sidebarBubble, barBubble],
    });

    const texts = payload.speechBubbleShapes.map((shape) => shape.text);
    expect(texts).toContain("データ移行");
    expect(texts).toContain("結合テスト");

    const sidebarShape = payload.speechBubbleShapes.find(
      (shape) => shape.text === "データ移行",
    );
    const barShape = payload.speechBubbleShapes.find(
      (shape) => shape.text === "結合テスト",
    );
    expect(sidebarShape?.xOffsetPx).toBe(12);
    expect(barShape?.xOffsetPx).toBe(expectedBarBubbleX);
    expect(barShape?.xOffsetPx).not.toBe(chartBarBubbleX);
    expect(chartBarBubbleX).toBe(212);
  });

  // feature: EXPORT-01, EDIT-24
  it("buildExcelExportPayload_chartBarBubbleChildKeepsDxAfterRemap", () => {
    const chartPxPerDay = 40;
    const timelineStart = parseDate("2026-01-06");
    const timelineEnd = parseDate("2026-01-10");
    const columns = buildExcelTimeColumns(
      timelineStart,
      timelineEnd,
      "day",
      null,
    );
    const parent: SpeechBubble = {
      id: "bubble-child-remap-parent",
      target: { kind: "bar", id: "t1" },
      attach: { side: "right", ratio: 0.5 },
      dx: 18,
      dy: -12,
      width: 120,
      text: "親棒",
    };
    const child: SpeechBubble = {
      id: "bubble-child-remap-child",
      target: { kind: "bubble", id: parent.id },
      attach: { side: "top", ratio: 0.5 },
      dx: 25,
      dy: -8,
      width: 140,
      text: "子棒",
    };
    const input: ScheduleExcelInput = {
      ...baseInput(),
      timelineStart,
      timelineEnd,
      pxPerDay: chartPxPerDay,
      bubbles: [parent, child],
    };
    const payload = buildExcelExportPayload(input);
    const labelWidth = exportLabelWidthForBubbles(input);
    const layouts = collectExportSpeechBubbleLayouts(input, labelWidth);
    const parentLayout = layouts.find((layout) => layout.bubble.id === parent.id);
    const childLayout = layouts.find((layout) => layout.bubble.id === child.id);
    expect(parentLayout).toBeDefined();
    expect(childLayout).toBeDefined();
    const rootAnchorX = parentLayout!.anchorPoint.x;
    const childChartLeft = childLayout!.displayBox.left;
    const excelAnchor = mapChartDateXToExcelDateAreaX(
      rootAnchorX,
      timelineStart,
      chartPxPerDay,
      columns,
      "day",
      EXCEL_DATE_COLUMN_WIDTH_PX,
    );
    const childShape = payload.speechBubbleShapes.find(
      (shape) => shape.text === "子棒",
    );
    expect(childShape).toBeDefined();
    const expectedChildX = Math.round(
      excelAnchor + (childChartLeft - rootAnchorX),
    );
    expect(childShape!.xOffsetPx).toBe(expectedChildX);

    const wrongAnchorX = childLayout!.anchorPoint.x;
    expect(wrongAnchorX).not.toBe(rootAnchorX);
    const wrongChildX = Math.round(
      mapChartDateXToExcelDateAreaX(
        wrongAnchorX,
        timelineStart,
        chartPxPerDay,
        columns,
        "day",
        EXCEL_DATE_COLUMN_WIDTH_PX,
      ) + (childChartLeft - wrongAnchorX),
    );
    expect(childShape!.xOffsetPx).not.toBe(wrongChildX);
  });

  // feature: EXPORT-01, EDIT-24
  // spec: EXPORT-01-DRAW-VISIBLE
  it("buildExcelExportPayload_exportsSpeechBubblesFromAllFivePlaces", () => {
    const chartPxPerDay = 40;
    const timelineStart = parseDate("2026-01-06");
    const timelineEnd = parseDate("2026-01-10");
    const columns = buildExcelTimeColumns(
      timelineStart,
      timelineEnd,
      "day",
      null,
    );
    const MS_GROUP = "c2000001-0000-4000-8000-000000000002";
    const MS_ID = "f2000001-0000-4000-8000-000000000002";
    const FROM = "t-five-pred-from";
    const TO = "t-five-pred-to";
    const TASK_A = "t-five-conn-a";
    const TASK_B = "t-five-conn-b";
    const connId = TASK_A < TASK_B ? TASK_A : TASK_B;
    const connPeer = TASK_A < TASK_B ? TASK_B : TASK_A;
    const taskId = "t1";
    const taskRow = baseInput().visibleRows[0]!;
    const predFrom = {
      id: FROM,
      name: "先行",
      start: "2026-01-07",
      end: "2026-01-08",
      assigneeIds: [] as string[],
      status: "in-progress" as const,
      progress: 30,
      confidence: "committed" as const,
      predecessors: [] as string[],
      milestoneId: null,
    };
    const predTo = {
      ...predFrom,
      id: TO,
      name: "後続",
      start: "2026-01-09",
      end: "2026-01-10",
      predecessors: [FROM],
    };
    const taskA = { ...predFrom, id: TASK_A, name: "左" };
    const taskB = {
      ...predFrom,
      id: TASK_B,
      name: "右",
      start: "2026-01-09",
      end: "2026-01-10",
    };
    const bubbleCases = [
      {
        place: "sidebar/row",
        bubble: {
          id: "bubble-five-row",
          target: { kind: "row" as const, id: taskId },
          attach: { side: "right" as const, ratio: 0.5 },
          dx: 12,
          dy: 4,
          width: 160,
          text: "吹出・行",
        },
      },
      {
        place: "bar",
        bubble: {
          id: "bubble-five-bar",
          target: { kind: "bar" as const, id: taskId },
          attach: { side: "right" as const, ratio: 0.5 },
          dx: 30,
          dy: -40,
          width: 160,
          text: "吹出・棒",
        },
      },
      {
        place: "milestone",
        bubble: {
          id: "bubble-five-ms",
          target: { kind: "milestone" as const, id: MS_ID },
          attach: { side: "right" as const, ratio: 0.5 },
          dx: 24,
          dy: -40,
          width: 160,
          text: "吹出・菱形",
        },
      },
      {
        place: "predecessor",
        bubble: {
          id: "bubble-five-pred",
          target: { kind: "predecessor" as const, id: TO, peer: FROM },
          attach: { side: "right" as const, ratio: 0.5 },
          dx: 28,
          dy: -40,
          width: 160,
          text: "吹出・前後",
        },
      },
      {
        place: "connection",
        bubble: {
          id: "bubble-five-conn",
          target: { kind: "connection" as const, id: connId, peer: connPeer },
          attach: { side: "right" as const, ratio: 0.5 },
          dx: 32,
          dy: -40,
          width: 160,
          text: "吹出・繋がり",
        },
      },
    ] as const;
    const input: ScheduleExcelInput = {
      ...baseInput(),
      timelineStart,
      timelineEnd,
      pxPerDay: chartPxPerDay,
      visibleRows: [
        taskRow,
        { type: "task", y: 28, task: predFrom },
        { type: "task", y: 56, task: predTo },
        { type: "task", y: 84, task: taskA },
        { type: "task", y: 112, task: taskB },
      ],
      taskNames: new Map([
        [taskId, "設計"],
        [FROM, "先行"],
        [TO, "後続"],
        [TASK_A, "左"],
        [TASK_B, "右"],
      ]),
      milestoneGroups: [{ id: MS_GROUP, name: "帯" }],
      exportMilestones: [
        {
          id: MS_ID,
          name: "星",
          date: "2026-01-07",
          confidence: "committed",
          groupId: MS_GROUP,
        },
      ],
      milestoneBandLayout: {
        blocks: [
          {
            group: { id: MS_GROUP, name: "帯" },
            offsetY: milestoneBandStageYFromAccumulated(0),
            height: 26,
            milestones: [
              {
                id: MS_ID,
                name: "星",
                date: "2026-01-07",
                confidence: "committed",
                groupId: MS_GROUP,
              },
            ],
            lanes: new Map([[MS_ID, 0]]),
            displayLabels: new Map([[MS_ID, "星"]]),
            centerYById: new Map([
              [MS_ID, milestoneGroupLocalYFromLane(0, 26)],
            ]),
          },
        ],
        totalHeight: 26,
        centerYById: new Map([
          [MS_ID, milestoneBandStageYFromAccumulated(13)],
        ]),
        displayLabels: new Map([[MS_ID, "星"]]),
      },
      milestoneBandHeight: 26,
      milestones: [
        {
          id: MS_ID,
          name: "星",
          date: "2026-01-07",
          confidence: "committed",
          groupId: MS_GROUP,
        },
      ],
      links: [{ fromId: FROM, toId: TO, broken: false }],
      connections: [{ label: "関係", taskIds: [TASK_A, TASK_B] }],
      bubbles: bubbleCases.map((row) => row.bubble),
    };
    const payload = buildExcelExportPayload(input);
    const labelWidth = exportLabelWidthForBubbles(input);
    const layouts = collectExportSpeechBubbleLayouts(input, labelWidth);
    const layoutByText = new Map(
      layouts.map((layout) => [layout.bubble.text, layout]),
    );

    const expandedLayouts = layouts.filter((layout) => !layout.collapsed);
    expect(expandedLayouts).toHaveLength(bubbleCases.length);
    expect(payload.speechBubbleLeaders).toHaveLength(bubbleCases.length);

    for (let i = 0; i < bubbleCases.length; i++) {
      const { place, bubble } = bubbleCases[i]!;
      const shape = payload.speechBubbleShapes.find(
        (item) => item.text === bubble.text,
      );
      expect(shape, place).toBeDefined();
      expect(shape!.widthPx, place).toBe(160);
      expect(shape!.heightPx, place).toBeGreaterThanOrEqual(24);
      expect(shape!.textRgb, place).toBe("111827");
      expect(shape!.fillRgb, place).toBe("ffffff");
      expect(shape!.borderRgb, place).toBe("3f3f46");
      const layout = layoutByText.get(bubble.text);
      expect(layout, place).toBeDefined();
      const leader = payload.speechBubbleLeaders[i]!;
      const rawChartLeft = Math.round(layout!.displayBox.left);
      const rawLeaderFromX = Math.round(layout!.anchorPoint.x);
      const rawLeaderToX = Math.round(layout!.tailEnd.x);
      const anchorChartX = layout!.anchorPoint.x;
      if (place === "sidebar/row") {
        expect(shape!.xOffsetPx, place).toBe(12);
        expect(shape!.xOffsetPx, place).toBe(rawChartLeft);
        expect(leader.fromXOffsetPx, place).toBe(rawLeaderFromX);
        expect(leader.toXOffsetPx, place).toBe(rawLeaderToX);
        expect(leader.fromYOffsetPx, place).toBeLessThan(leader.toYOffsetPx);
      } else {
        expect(shape!.xOffsetPx, place).not.toBe(rawChartLeft);
        const expectedX = Math.round(
          mapChartDateXToExcelDateAreaX(
            anchorChartX,
            timelineStart,
            chartPxPerDay,
            columns,
            "day",
            EXCEL_DATE_COLUMN_WIDTH_PX,
          ) + (layout!.displayBox.left - anchorChartX),
        );
        expect(shape!.xOffsetPx, place).toBe(expectedX);
        expect(leader.fromXOffsetPx, place).not.toBe(rawLeaderFromX);
        expect(leader.toXOffsetPx, place).not.toBe(rawLeaderToX);
        const expectedFromX = Math.round(
          mapChartDateXToExcelDateAreaX(
            anchorChartX,
            timelineStart,
            chartPxPerDay,
            columns,
            "day",
            EXCEL_DATE_COLUMN_WIDTH_PX,
          ) + (layout!.anchorPoint.x - anchorChartX),
        );
        const expectedToX = Math.round(
          mapChartDateXToExcelDateAreaX(
            anchorChartX,
            timelineStart,
            chartPxPerDay,
            columns,
            "day",
            EXCEL_DATE_COLUMN_WIDTH_PX,
          ) + (layout!.tailEnd.x - anchorChartX),
        );
        expect(leader.fromXOffsetPx, place).toBe(expectedFromX);
        expect(leader.toXOffsetPx, place).toBe(expectedToX);
        assertLeaderUpRight(leader);
      }
    }
  });

  // feature: EXPORT-01, EDIT-24
  // spec: EXPORT-01-COLLAPSED-PLUS
  it("buildExcelExportPayload_collapsedBubblesFromAllFivePlacesArePlusWithoutLeader", () => {
    const timelineStart = parseDate("2026-01-06");
    const timelineEnd = parseDate("2026-01-10");
    const bubbles = fivePlaceExpandedExcelBubbles();
    const input = buildFivePlaceExcelInput(
      "day",
      timelineStart,
      timelineEnd,
      (place) => bubbles[FIVE_PLACES.indexOf(place)]!,
      {
        bubbles,
        collapsedBubbleIds: new Set(bubbles.map((item) => item.id)),
      },
    );
    const payload = buildExcelExportPayload(input);
    expect(payload.speechBubbleShapes).toHaveLength(5);
    expect(payload.speechBubbleLeaders).toHaveLength(0);
    for (const shape of payload.speechBubbleShapes) {
      expect(shape.text).toBe("+");
      expect(shape.collapsedMarker).toBe(true);
    }
    for (const text of [
      "吹出・行",
      "吹出・棒",
      "吹出・菱形",
      "吹出・前後",
      "吹出・繋がり",
    ]) {
      expect(
        payload.speechBubbleShapes.some((shape) => shape.text === text),
      ).toBe(false);
    }
  });

  // feature: EXPORT-01, EDIT-24
  // spec: EXPORT-01-NO-CHROME
  it("buildExcelExportPayload_omitsHandleAndResizeChromeAtFivePlaces", () => {
    const timelineStart = parseDate("2026-01-06");
    const timelineEnd = parseDate("2026-01-10");
    const bubbles = fivePlaceExpandedExcelBubbles();
    const input = buildFivePlaceExcelInput(
      "day",
      timelineStart,
      timelineEnd,
      (place) => bubbles[FIVE_PLACES.indexOf(place)]!,
      { bubbles },
    );
    const payload = buildExcelExportPayload(input);
    const serialized = JSON.stringify(payload);
    expect(serialized).not.toContain("sidebar-bubble-retarget-handle");
    expect(serialized).not.toContain("sidebar-bubble-resize");
    expect(serialized).not.toContain("sidebar-bubble-tail-hit");
    for (const text of [
      "吹出・行",
      "吹出・棒",
      "吹出・菱形",
      "吹出・前後",
      "吹出・繋がり",
    ]) {
      expect(
        payload.speechBubbleShapes.some((shape) => shape.text === text),
      ).toBe(true);
    }
    expect(payload.speechBubbleLeaders).toHaveLength(5);
  });

  // feature: EXPORT-01, EDIT-24
  it("buildExcelExportPayload_secondMilestoneBubbleYExceedsBodyRowAndKeepsLeaderX", () => {
    const chartPxPerDay = 40;
    const timelineStart = parseDate("2026-01-06");
    const timelineEnd = parseDate("2026-01-10");
    const columns = buildExcelTimeColumns(
      timelineStart,
      timelineEnd,
      "day",
      null,
    );
    const MS_GROUP1 = "c2000001-0000-4000-8000-000000000001";
    const MS_GROUP2 = "c2000001-0000-4000-8000-000000000002";
    const MS_ROW1 = "f2000001-0000-4000-8000-000000000001";
    const MS_ROW2 = "f2000001-0000-4000-8000-000000000002";
    const bubble: SpeechBubble = {
      id: "bubble-second-milestone-row",
      target: { kind: "milestone", id: MS_ROW2 },
      attach: { side: "right", ratio: 0.5 },
      dx: 20,
      dy: 4,
      width: 160,
      text: "二段目菱形",
    };
    const input: ScheduleExcelInput = {
      ...baseInput(),
      timelineStart,
      timelineEnd,
      pxPerDay: chartPxPerDay,
      milestoneGroups: [
        { id: MS_GROUP1, name: "上帯" },
        { id: MS_GROUP2, name: "下帯" },
      ],
      exportMilestones: [
        {
          id: MS_ROW1,
          name: "上",
          date: "2026-01-07",
          confidence: "committed",
          groupId: MS_GROUP1,
        },
        {
          id: MS_ROW2,
          name: "下",
          date: "2026-01-08",
          confidence: "committed",
          groupId: MS_GROUP2,
        },
      ],
      milestones: [
        {
          id: MS_ROW1,
          name: "上",
          date: "2026-01-07",
          confidence: "committed",
          groupId: MS_GROUP1,
        },
        {
          id: MS_ROW2,
          name: "下",
          date: "2026-01-08",
          confidence: "committed",
          groupId: MS_GROUP2,
        },
      ],
      milestoneBandLayout: {
        blocks: [
          {
            group: { id: MS_GROUP1, name: "上帯" },
            offsetY: milestoneBandStageYFromAccumulated(0),
            height: 26,
            milestones: [
              {
                id: MS_ROW1,
                name: "上",
                date: "2026-01-07",
                confidence: "committed",
                groupId: MS_GROUP1,
              },
            ],
            lanes: new Map([[MS_ROW1, 0]]),
            displayLabels: new Map([[MS_ROW1, "上"]]),
            centerYById: new Map([
              [MS_ROW1, milestoneGroupLocalYFromLane(0, 26)],
            ]),
          },
          {
            group: { id: MS_GROUP2, name: "下帯" },
            offsetY: milestoneBandStageYFromAccumulated(26),
            height: 26,
            milestones: [
              {
                id: MS_ROW2,
                name: "下",
                date: "2026-01-08",
                confidence: "committed",
                groupId: MS_GROUP2,
              },
            ],
            lanes: new Map([[MS_ROW2, 0]]),
            displayLabels: new Map([[MS_ROW2, "下"]]),
            centerYById: new Map([
              [MS_ROW2, milestoneGroupLocalYFromLane(0, 26)],
            ]),
          },
        ],
        totalHeight: 52,
        centerYById: new Map([
          [MS_ROW1, milestoneBandStageYFromAccumulated(13)],
          [MS_ROW2, milestoneBandStageYFromAccumulated(39)],
        ]),
        displayLabels: new Map([
          [MS_ROW1, "上"],
          [MS_ROW2, "下"],
        ]),
      },
      milestoneBandHeight: 52,
      bubbles: [bubble],
    };
    const payload = buildExcelExportPayload(input);
    const labelWidth = exportLabelWidthForBubbles(input);
    const layouts = collectExportSpeechBubbleLayouts(input, labelWidth);
    const layout = layouts.find((item) => item.bubble.id === bubble.id);
    expect(layout).toBeDefined();
    const shape = payload.speechBubbleShapes.find(
      (item) => item.text === "二段目菱形",
    );
    expect(shape).toBeDefined();
    expect(shape!.yOffsetPx).toBe(43);
    expect(payload.speechBubbleLeaders).toHaveLength(1);
    const leader = payload.speechBubbleLeaders[0]!;
    expect(leader.fromYOffsetPx).toBe(39);
    const anchorChartX = layout!.anchorPoint.x;
    const rawLeaderFromX = Math.round(layout!.anchorPoint.x);
    const expectedFromX = Math.round(
      mapChartDateXToExcelDateAreaX(
        anchorChartX,
        timelineStart,
        chartPxPerDay,
        columns,
        "day",
        EXCEL_DATE_COLUMN_WIDTH_PX,
      ) + (layout!.anchorPoint.x - anchorChartX),
    );
    expect(leader.fromXOffsetPx).not.toBe(rawLeaderFromX);
    expect(leader.fromXOffsetPx).toBe(expectedFromX);
  });

  // feature: EXPORT-01, EDIT-24
  it("buildExcelExportPayload_weekAndMonthChartBubblesUseExcelDateColumnPixels", () => {
    const chartPxPerDay = 40;
    const taskId = "t-tier-bar";
    const taskRow: VisibleRow = {
      type: "task",
      y: 0,
      task: {
        id: taskId,
        name: "期間",
        start: "2026-01-08",
        end: "2026-01-10",
        assigneeIds: [],
        status: "in-progress",
        progress: 30,
        confidence: "committed",
        predecessors: [],
        milestoneId: null,
      },
    };
    const barBubbleDx = 36;
    const barBubble: SpeechBubble = {
      id: "bubble-week-month-bar",
      target: { kind: "bar", id: taskId },
      attach: { side: "right", ratio: 0.5 },
      dx: barBubbleDx,
      dy: -4,
      width: 160,
      text: "週月棒",
    };

    const weekStart = parseDate("2026-01-06");
    const weekEnd = parseDate("2026-02-10");
    const weekColumns = buildExcelTimeColumns(weekStart, weekEnd, "week", null);
    const weekWidth = EXCEL_DATE_COLUMN_WIDTH_PX;
    const weekBarRight = dateAreaRightPx(
      "2026-01-08",
      "2026-01-11",
      weekColumns,
      "week",
      weekWidth,
    );
    const weekPayload = buildExcelExportPayload({
      ...baseInput(),
      tier: "week",
      timelineStart: weekStart,
      timelineEnd: weekEnd,
      pxPerDay: chartPxPerDay,
      visibleRows: [taskRow],
      taskNames: new Map([[taskId, "期間"]]),
      bubbles: [barBubble],
    });
    const weekShape = weekPayload.speechBubbleShapes.find(
      (shape) => shape.text === "週月棒",
    );
    expect(weekShape?.xOffsetPx).toBe(weekBarRight + barBubbleDx);
    const weekLeader = weekPayload.speechBubbleLeaders[0]!;
    expect(weekLeader.fromXOffsetPx).toBe(weekBarRight);

    const monthStart = parseDate("2026-01-06");
    const monthEnd = parseDate("2026-03-01");
    const monthColumns = buildExcelTimeColumns(
      monthStart,
      monthEnd,
      "month",
      null,
    );
    const monthWidth = EXCEL_DATE_COLUMN_WIDTH_MONTH_PX;
    const monthBarRight = dateAreaRightPx(
      "2026-01-08",
      "2026-01-11",
      monthColumns,
      "month",
      monthWidth,
    );
    const monthPayload = buildExcelExportPayload({
      ...baseInput(),
      tier: "month",
      timelineStart: monthStart,
      timelineEnd: monthEnd,
      pxPerDay: chartPxPerDay,
      visibleRows: [taskRow],
      taskNames: new Map([[taskId, "期間"]]),
      bubbles: [barBubble],
    });
    const monthShape = monthPayload.speechBubbleShapes.find(
      (shape) => shape.text === "週月棒",
    );
    expect(monthShape?.xOffsetPx).toBe(monthBarRight + barBubbleDx);
    const monthLeader = monthPayload.speechBubbleLeaders[0]!;
    expect(monthLeader.fromXOffsetPx).toBe(monthBarRight);
  });

  // feature: EXPORT-01, EDIT-24
  it("buildExcelExportPayload_bubbleIsRoundedRectAtSavedOffset", () => {
    const base = baseInput();
    const fontBubble = (
      fontSize: SpeechBubble["fontSize"],
      bold?: true,
    ): SpeechBubble => ({
      ...excelBubble(),
      id: `bubble-font-${fontSize ?? "md"}-${bold === true ? "b" : "n"}`,
      fontSize,
      bold,
    });

    const bubbles = [
      fontBubble("sm"),
      fontBubble(undefined),
      fontBubble("lg"),
      fontBubble("lg", true),
    ];
    const payload = buildExcelExportPayload({
      ...base,
      bubbles,
    });
    expect(payload.speechBubbleShapes).toHaveLength(4);
    expect(
      payload.speechBubbleShapes.filter((shape) => shape.fontSizePt === 9),
    ).toHaveLength(1);
    expect(
      payload.speechBubbleShapes.filter(
        (shape) => shape.fontSizePt === 11 && !shape.bold,
      ),
    ).toHaveLength(1);
    expect(
      payload.speechBubbleShapes.filter(
        (shape) => shape.fontSizePt === 14 && !shape.bold,
      ),
    ).toHaveLength(1);
    expect(
      payload.speechBubbleShapes.filter(
        (shape) => shape.fontSizePt === 14 && shape.bold,
      ),
    ).toHaveLength(1);
    const sample = payload.speechBubbleShapes[0]!;
    expect(sample.text).toBe("Excel メモ");
    expect(sample.xOffsetPx).toBe(20);
    expect(sample.widthPx).toBe(100);
    expect(sample.fillRgb).toBe("ddeeff");

    const collapsedPayload = buildExcelExportPayload({
      ...base,
      bubbles: [excelBubble()],
      collapsedBubbleIds: new Set([excelBubble().id]),
    });
    const collapsed = collapsedPayload.speechBubbleShapes[0]!;
    expect(collapsed.text).toBe("+");
    expect(collapsed.fontSizePt).toBe(11);
    expect(collapsed.bold).toBe(false);
    expect(collapsed.collapsedMarker).toBe(true);
    expect(collapsedPayload.speechBubbleLeaders).toHaveLength(0);

    const expanded = buildExcelExportPayload({
      ...base,
      bubbles: [excelBubble()],
    });
    expect(expanded.speechBubbleLeaders).toHaveLength(1);
    expect(expanded.speechBubbleLeaders[0]?.fromXOffsetPx).toBe(0);
  });

  // feature: EXPORT-01, EDIT-24
  // spec: EXPORT-01-EXCEL-DARK-BORDER
  it("buildExcelExportPayload_darkSchemeStillUsesLightBubbleBorder", () => {
    const bubble = excelBubble();
    const lightPayload = buildExcelExportPayload({
      ...baseInput(),
      bubbles: [bubble],
    });
    expect(lightPayload.speechBubbleShapes).toHaveLength(1);
    expect(lightPayload.speechBubbleLeaders).toHaveLength(1);
    expect(lightPayload.speechBubbleShapes[0]!.borderRgb).toBe("3f3f46");
    expect(lightPayload.speechBubbleLeaders[0]!.strokeRgb).toBe("3f3f46");

    const darkPayload = buildExcelExportPayload({
      ...baseInput(),
      colorScheme: "dark",
      bubbles: [bubble],
    });
    expect(darkPayload.speechBubbleShapes).toHaveLength(1);
    expect(darkPayload.speechBubbleLeaders).toHaveLength(1);
    expect(darkPayload.speechBubbleShapes[0]!.borderRgb).toBe("3f3f46");
    expect(darkPayload.speechBubbleLeaders[0]!.strokeRgb).toBe("3f3f46");
    expect(paletteFor("dark").css.speechBubbleBorder).toBe("#8a94a6");
  });

  // feature: EXPORT-01, EDIT-24
  it("buildExcelExportPayload_darkSchemeThemeDefaultBubbleUsesLightFillAndText", () => {
    const bubble: SpeechBubble = {
      id: "bubble-dark-theme-default",
      target: { kind: "row", id: "t1" },
      attach: { side: "right", ratio: 0.5 },
      dx: 20,
      dy: 4,
      width: 100,
      text: "ダーク既定",
    };
    const payload = buildExcelExportPayload({
      ...baseInput(),
      colorScheme: "dark",
      bubbles: [bubble],
    });
    expect(payload.speechBubbleShapes).toHaveLength(1);
    expect(payload.speechBubbleLeaders).toHaveLength(1);
    const shape = payload.speechBubbleShapes[0]!;
    expect(shape.fillRgb).toBe("ffffff");
    expect(shape.textRgb).toBe("111827");
    expect(shape.borderRgb).toBe("3f3f46");
    expect(payload.speechBubbleLeaders[0]!.strokeRgb).toBe("3f3f46");
  });

  // feature: EXPORT-01, EDIT-24
  it("buildExcelExportPayload_darkSchemeKeepsStoredBubbleFillAndText", () => {
    const bubble = excelBubble();
    const payload = buildExcelExportPayload({
      ...baseInput(),
      colorScheme: "dark",
      bubbles: [bubble],
    });
    expect(payload.speechBubbleShapes).toHaveLength(1);
    expect(payload.speechBubbleLeaders).toHaveLength(1);
    const shape = payload.speechBubbleShapes[0]!;
    expect(shape.fillRgb).toBe("ddeeff");
    expect(shape.textRgb).toBe("203040");
    expect(shape.borderRgb).toBe("3f3f46");
    expect(payload.speechBubbleLeaders[0]!.strokeRgb).toBe("3f3f46");
  });

  // feature: EXPORT-01, EDIT-24
  // spec: EXPORT-01-EXCEL-CLIP
  it("buildExcelExportPayload_exportsBubbleWithNegativeDy", () => {
    const bubble: SpeechBubble = {
      ...excelBubble(),
      dy: -40,
      dx: 12,
      width: 160,
      bold: undefined,
      fontSize: undefined,
    };
    const payload = buildExcelExportPayload({
      ...baseInput(),
      bubbles: [bubble],
    });
    expect(payload.speechBubbleShapes).toHaveLength(1);
    expect(payload.speechBubbleShapes[0]!.yOffsetPx).toBeLessThan(0);
    expect(payload.speechBubbleLeaders).toHaveLength(1);
    const leader = payload.speechBubbleLeaders[0]!;
    expect(leader.fromYOffsetPx).toBeGreaterThan(leader.toYOffsetPx);
  });

  // feature: EXPORT-01, EDIT-24
  // spec: EXPORT-01-EXCEL-CLIP
  it("buildExcelExportPayload_leftClippedBubblesKeepNegativeXAtFivePlaces", () => {
    const ids = fivePlaceConstants();
    const dxForPlace = (place: FivePlaceKey) =>
      place === "sidebar/row" ? -80 : -180;
    const tierSpans = [
      {
        tier: "day" as const,
        start: parseDate("2026-01-06"),
        end: parseDate("2026-01-10"),
      },
      {
        tier: "week" as const,
        start: parseDate("2026-01-06"),
        end: parseDate("2026-02-10"),
      },
      {
        tier: "month" as const,
        start: parseDate("2026-01-06"),
        end: parseDate("2026-03-01"),
      },
    ];
    for (const { tier, start, end } of tierSpans) {
      const input = buildFivePlaceExcelInput(
        tier,
        start,
        end,
        (place) =>
          leftClipBubble(
            place,
            ids,
            dxForPlace(place),
            `左クリップ・${place}`,
          ),
      );
      const payload = buildExcelExportPayload(input);
      expect(payload.speechBubbleShapes).toHaveLength(FIVE_PLACES.length);
      expect(payload.speechBubbleLeaders).toHaveLength(FIVE_PLACES.length);
      for (const place of FIVE_PLACES) {
        const text = `左クリップ・${place}`;
        const offsets = LEFT_CLIP_OFFSETS[tier][place];
        expectBubbleLeaderOffsets(payload, text, offsets);
      }
    }

    const dayStart = parseDate("2026-01-06");
    const dayEnd = parseDate("2026-01-10");
    const bottomInput = buildFivePlaceExcelInput(
      "day",
      dayStart,
      dayEnd,
      (place) => {
        const bubble = leftClipBubble(
          place,
          ids,
          dxForPlace(place),
          `下はみ・${place}`,
        );
        bubble.dy = 400;
        return bubble;
      },
    );
    const bottomPayload = buildExcelExportPayload(bottomInput);
    expect(bottomPayload.speechBubbleShapes).toHaveLength(FIVE_PLACES.length);
    expect(bottomPayload.speechBubbleLeaders).toHaveLength(FIVE_PLACES.length);
    for (const place of FIVE_PLACES) {
      expectBubbleLeaderOffsets(
        bottomPayload,
        `下はみ・${place}`,
        LEFT_CLIP_BOTTOM_OVERFLOW[place],
      );
    }
  });

  // feature: EXPORT-01, EDIT-24
  it("buildExcelExportPayload_negativeYAndFarRightOffsetsStayFiniteAtFivePlaces", () => {
    const ids = fivePlaceConstants();
    const dayStart = parseDate("2026-01-06");
    const dayEnd = parseDate("2026-01-10");
    for (const place of FIVE_PLACES) {
      const lowDyBubble = leftClipBubble(place, ids, 12, `低Y・${place}`);
      lowDyBubble.dy = -120;
      lowDyBubble.attach = { side: "right", ratio: 0.5 };
      const lowInput = buildFivePlaceExcelInput(
        "day",
        dayStart,
        dayEnd,
        () => lowDyBubble,
      );
      lowInput.bubbles = [lowDyBubble];
      const payload = buildExcelExportPayload(lowInput);
      expectBubbleLeaderOffsets(
        payload,
        `低Y・${place}`,
        NEGATIVE_Y_OFFSETS[place],
      );

      const farRightBubble = leftClipBubble(
        place,
        ids,
        1400,
        `右遠・${place}`,
      );
      farRightBubble.attach = { side: "right", ratio: 0.5 };
      const farInput = buildFivePlaceExcelInput(
        "day",
        dayStart,
        dayEnd,
        () => farRightBubble,
      );
      farInput.bubbles = [farRightBubble];
      const farPayload = buildExcelExportPayload(farInput);
      expectBubbleLeaderOffsets(
        farPayload,
        `右遠・${place}`,
        FAR_RIGHT_OFFSETS[place],
      );
    }
  });

  // feature: EXPORT-01, EDIT-24
  it("buildExcelExportPayload_collapsedLeftClippedBubbleWithoutLeaderKeepsIntegerX", () => {
    const ids = fivePlaceConstants();
    const dayStart = parseDate("2026-01-06");
    const dayEnd = parseDate("2026-01-10");
    const dxForPlace = (place: FivePlaceKey) =>
      place === "sidebar/row" ? -80 : -180;
    for (const place of FIVE_PLACES) {
      const bubble = leftClipBubble(
        place,
        ids,
        dxForPlace(place),
        `畳み左・${place}`,
      );
      const input = buildFivePlaceExcelInput(
        "day",
        dayStart,
        dayEnd,
        () => bubble,
      );
      input.bubbles = [bubble];
      input.collapsedBubbleIds = new Set([bubble.id]);
      const payload = buildExcelExportPayload(input);
      expect(payload.speechBubbleShapes).toHaveLength(1);
      expect(payload.speechBubbleLeaders).toHaveLength(0);
      const shape = payload.speechBubbleShapes[0]!;
      expect(shape.collapsedMarker).toBe(true);
      expect(shape.text).toBe("+");
      expect(shape.xOffsetPx).toBe(COLLAPSED_LEFT_CLIP_BOX_X[place]);
      expect(shape.widthPx).toBe(18);
      expect(shape.heightPx).toBe(18);
    }
  });

  // feature: EXPORT-01, EDIT-24
  it("buildExcelExportPayload_nonFiniteBubbleOffsetsBecomeZero", () => {
    const bubble: SpeechBubble = {
      ...excelBubble(),
      dx: Number.NaN,
      dy: Number.NaN,
      width: Number.NaN,
    };
    const payload = buildExcelExportPayload({
      ...baseInput(),
      bubbles: [bubble],
    });
    expect(payload.speechBubbleShapes).toHaveLength(1);
    const shape = payload.speechBubbleShapes[0]!;
    expect(shape.xOffsetPx).toBe(0);
    expect(shape.yOffsetPx).toBe(0);
    expect(shape.widthPx).toBe(5);
    expect(shape.heightPx).toBe(5);
    expect(payload.speechBubbleLeaders).toHaveLength(1);
    const leader = payload.speechBubbleLeaders[0]!;
    expect(leader.fromXOffsetPx).toBe(0);
    expect(leader.toXOffsetPx).toBe(0);
    for (const value of [
      leader.fromYOffsetPx,
      leader.toYOffsetPx,
      leader.fromXOffsetPx,
      leader.toXOffsetPx,
    ]) {
      expect(Number.isFinite(value)).toBe(true);
      expect(Number.isInteger(value)).toBe(true);
    }
  });

  // feature: EXPORT-05
  it("counts connection labels toward the drawing limit", () => {
    const payload = buildExcelExportPayload(baseInput());
    const drawingCount =
      payload.shapes.length +
      payload.connectors.length +
      payload.connectionCurves.length * 2 +
      (payload.todayLine ? 1 : 0) +
      payload.summaryGapLines.length +
      payload.summaryCaps.length +
      payload.speechBubbleShapes.length +
      payload.speechBubbleLeaders.length;
    const extraCurves = Math.floor((EXCEL_MAX_SHAPES - drawingCount + 1) / 2);
    expect(() =>
      assertExcelLimits({
        ...payload,
        connectionCurves: Array.from({ length: extraCurves }, () => ({
          fromShapeIndex: 0,
          toShapeIndex: 0,
          strokeRgb: "0369A1",
          label: "関係",
          labelTextRgb: "075985",
        })),
      }),
    ).toThrow(/図形の数が上限/);
  });
});

import { describe, expect, it } from "vitest";
import {
  barPixelsInDateColumns,
  dateAreaLeftPx,
  excelBarShapePlacement,
  excelBarYOffsetPx,
  excelTaskBarFillStyle,
  mapChartDateXToExcelDateAreaX,
} from "./excelBar";
import {
  EXCEL_DATE_COLUMN_WIDTH_MONTH_PX,
  EXCEL_DATE_COLUMN_WIDTH_PX,
} from "../../export/model/exportExcel";
import { buildExcelTimeColumns } from "../../export/model/excelTimeColumns";
import { parseDate } from "../../../shared/date/dates";

describe("excelBar", () => {
  const columns = buildExcelTimeColumns(
    parseDate("2026-01-06"),
    parseDate("2026-01-10"),
    "day",
    null,
  );

  // feature: EXPORT-05
  it("scales bar width with date column width", () => {
    const narrow = barPixelsInDateColumns(
      "2026-01-07",
      "2026-01-09",
      columns,
      "day",
      40,
    );
    const wide = barPixelsInDateColumns(
      "2026-01-07",
      "2026-01-09",
      columns,
      "day",
      80,
    );
    expect(wide.widthPx / narrow.widthPx).toBe(2);
    expect(wide.anchorColIndex).toBe(narrow.anchorColIndex);
    expect(wide.xOffsetPx).toBe(narrow.xOffsetPx);
  });

  // feature: EXPORT-05
  it("centers bar vertically from body row height only", () => {
    expect(excelBarYOffsetPx(22)).toBe(4);
    expect(excelBarYOffsetPx(30)).toBe(8);
  });

  // feature: EXPORT-05
  it("uses solid fill for committed tasks", () => {
    const task = {
      id: "t1",
      name: "A",
      start: "2026-01-07",
      end: "2026-01-08",
      assigneeId: null,
      assigneeIds: [],
      status: "in-progress" as const,
      progress: 0,
      confidence: "committed" as const,
      predecessors: [],
      milestoneId: null,
    };
    const fill = excelTaskBarFillStyle(task, "2026-01-07");
    expect(fill).toEqual({
      fillRgb: "DEE3FB",
      pattern: "solid",
      patternForeRgb: null,
    });
  });

  // feature: EXPORT-05
  it("uses hatch foreground for tentative tasks", () => {
    const task = {
      id: "t1",
      name: "A",
      start: "2026-01-07",
      end: "2026-01-08",
      assigneeId: null,
      assigneeIds: [],
      status: "in-progress" as const,
      progress: 0,
      confidence: "tentative" as const,
      predecessors: [],
      milestoneId: null,
    };
    const fill = excelTaskBarFillStyle(task, "2026-01-07");
    expect(fill.pattern).toBe("tentative");
    expect(fill.patternForeRgb).toBe("adb1c4");
    expect(fill.patternForeRgb).not.toBe("818492");
    expect(fill.fillRgb).toBe("DEE3FB");
  });

  // feature: EXPORT-05
  it("uses light hatch foreground for not-started, done, and overdue tentative tasks", () => {
    const base = {
      id: "t1",
      name: "A",
      assigneeId: null,
      assigneeIds: [],
      progress: 0,
      predecessors: [],
      milestoneId: null,
      confidence: "tentative" as const,
    };
    const notStarted = excelTaskBarFillStyle(
      { ...base, start: "2026-01-07", end: "2026-01-08", status: "not-started" },
      "2026-01-07",
    );
    const done = excelTaskBarFillStyle(
      { ...base, start: "2026-01-01", end: "2026-01-05", status: "done" },
      "2026-01-07",
    );
    const overdue = excelTaskBarFillStyle(
      { ...base, start: "2026-01-01", end: "2026-01-05", status: "not-started" },
      "2026-01-07",
    );
    expect(notStarted.patternForeRgb).toBe("b0b3b9");
    expect(notStarted.patternForeRgb).not.toBe("838589");
    expect(notStarted.fillRgb).toBe("E2E6ED");
    expect(done.patternForeRgb).toBe("1c5f42");
    expect(done.patternForeRgb).not.toBe("154731");
    expect(done.fillRgb).toBe("247A55");
    expect(overdue.patternForeRgb).toBe("b0b3b9");
    expect(overdue.fillRgb).toBe("E2E6ED");
  });

  it("uses light status fills", () => {
    const base = {
      id: "t1",
      name: "A",
      assigneeId: null,
      assigneeIds: [],
      progress: 0,
      predecessors: [],
      milestoneId: null,
      confidence: "committed" as const,
    };
    const notStarted = excelTaskBarFillStyle(
      { ...base, start: "2026-01-07", end: "2026-01-08", status: "not-started" },
      "2026-01-07",
    );
    const inProgress = excelTaskBarFillStyle(
      { ...base, start: "2026-01-07", end: "2026-01-08", status: "in-progress" },
      "2026-01-07",
    );
    const done = excelTaskBarFillStyle(
      { ...base, start: "2026-01-01", end: "2026-01-05", status: "done" },
      "2026-01-07",
    );
    const overdue = excelTaskBarFillStyle(
      { ...base, start: "2026-01-01", end: "2026-01-05", status: "not-started" },
      "2026-01-07",
    );
    expect(notStarted.fillRgb).toBe("E2E6ED");
    expect(inProgress.fillRgb).toBe("DEE3FB");
    expect(done.fillRgb).toBe("247A55");
    expect(overdue.fillRgb).toBe("E2E6ED");
  });

  // feature: EXPORT-05
  it("does not change fill when only dates change", () => {
    const base = {
      id: "t1",
      name: "A",
      assigneeId: null,
      assigneeIds: [],
      status: "in-progress" as const,
      progress: 0,
      confidence: "committed" as const,
      predecessors: [],
      milestoneId: null,
    };
    const a = excelTaskBarFillStyle(
      { ...base, start: "2026-01-07", end: "2026-01-08" },
      "2026-01-07",
    );
    const b = excelTaskBarFillStyle(
      { ...base, start: "2026-01-08", end: "2026-01-09" },
      "2026-01-07",
    );
    expect(a).toEqual(b);
  });

  // feature: EXPORT-01, EDIT-24
  it("mapChartDateXToExcelDateAreaX_weekViewMatchesDateAreaLeftPx", () => {
    const timelineStart = parseDate("2026-01-06");
    const columns = buildExcelTimeColumns(
      timelineStart,
      parseDate("2026-02-10"),
      "week",
      null,
    );
    const iso = "2026-01-20";
    const days = (parseDate(iso).getTime() - timelineStart.getTime()) / 86_400_000;
    const chartX = days * 40;
    const width = EXCEL_DATE_COLUMN_WIDTH_PX;
    expect(
      mapChartDateXToExcelDateAreaX(
        chartX,
        timelineStart,
        40,
        columns,
        "week",
        width,
      ),
    ).toBe(Math.round(dateAreaLeftPx(iso, columns, "week", width)));
  });

  // feature: EXPORT-01, EDIT-24
  it("mapChartDateXToExcelDateAreaX_monthViewMatchesDateAreaLeftPx", () => {
    const timelineStart = parseDate("2026-01-06");
    const columns = buildExcelTimeColumns(
      timelineStart,
      parseDate("2026-03-01"),
      "month",
      null,
    );
    const iso = "2026-01-20";
    const days = (parseDate(iso).getTime() - timelineStart.getTime()) / 86_400_000;
    const chartX = days * 40;
    const width = EXCEL_DATE_COLUMN_WIDTH_MONTH_PX;
    expect(
      mapChartDateXToExcelDateAreaX(
        chartX,
        timelineStart,
        40,
        columns,
        "month",
        width,
      ),
    ).toBe(Math.round(dateAreaLeftPx(iso, columns, "month", width)));
  });

  // feature: EXPORT-01
  it("maps chartX 80 at 40 px per day to excel x 80 in day view", () => {
    const timelineStart = parseDate("2026-01-06");
    expect(
      mapChartDateXToExcelDateAreaX(
        80,
        timelineStart,
        40,
        columns,
        "day",
        40,
      ),
    ).toBe(80);
  });

  // feature: EXPORT-01, EDIT-24
  it("mapChartDateXToExcelDateAreaX_dayViewScalesByDateColumnWidth", () => {
    const timelineStart = parseDate("2026-01-06");
    expect(
      mapChartDateXToExcelDateAreaX(
        0,
        timelineStart,
        40,
        columns,
        "day",
        48,
      ),
    ).toBe(0);
    expect(
      mapChartDateXToExcelDateAreaX(
        40,
        timelineStart,
        40,
        columns,
        "day",
        48,
      ),
    ).toBe(48);
  });

  it("places shape from bar pixels and left column count", () => {
    const bar = barPixelsInDateColumns(
      "2026-01-07",
      "2026-01-09",
      columns,
      "day",
      48,
    );
    const placement = excelBarShapePlacement(bar, 4, 22);
    expect(placement.anchorCol).toBe(4 + bar.anchorColIndex);
    expect(placement.widthPx).toBe(2 * 48);
  });
});

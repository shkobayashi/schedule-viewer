import { describe, expect, it } from "vitest";
import {
  buildScheduleHtml,
  buildScheduleSvg,
  exportChartRowFill,
  exportLabelWidthForBubbles,
  type ScheduleExportInput,
} from "./exportHtml";
import {
  buildExcelExportPayload,
  type ScheduleExcelInput,
} from "./exportExcel";
import { DEFAULT_EXCEL_EXPORT_COLUMNS } from "./excelExportColumns";
import { paletteFor } from "./palette";
import type { VisibleRow } from "./types";
import { layoutMilestoneBand, milestoneMarkGuideGeometry } from "../features/milestone/model/milestoneBandLayout";
import {
  milestoneBandStageYFromAccumulated,
  milestoneGroupLocalYFromLane,
} from "../features/milestone/model/milestoneBandY";
import { hatchPatternId } from "./hatch";
import {
  MONTH_HEADER_LABEL_GAP_BASE_PX,
  monthHeaderLabelWidth,
} from "./monthHeader";
import { LAYOUT_HEADER_HEIGHT } from "./layoutSizes";
import { daysBetween, parseDate } from "./dates";
import type { ChartTextWidthMeasure } from "../features/bar/model/taskBarInsideLabel";
import type { SpeechBubble, Task } from "./types";

function exportKnockoutLabelMeasure(
  text: string,
  fontSize: number,
): number {
  if (fontSize <= 0) {
    return 0;
  }
  let width = 0;
  for (const ch of text) {
    if (ch === "…") {
      width += 12;
    } else if (ch === " ") {
      width += 5;
    } else if (ch.charCodeAt(0) > 0xff) {
      width += 14;
    } else {
      width += 8;
    }
  }
  return width;
}

const exportLabelMeasure: ChartTextWidthMeasure = exportKnockoutLabelMeasure;

function insideLabelExportInput(
  overrides?: Partial<ScheduleExportInput> & { task?: Partial<Task> },
): ScheduleExportInput {
  const timelineStart = parseDate("2026-04-01");
  const timelineEnd = parseDate("2026-04-15");
  const pxPerDay = 96;
  const labelTask: Task = {
    id: "00000000-0000-4000-8000-000000000050",
    name: "設計レビュー会",
    start: "2026-04-01",
    end: "2026-04-01",
    assigneeIds: [],
    status: "in-progress",
    progress: 0,
    confidence: "tentative",
    predecessors: [],
    milestoneId: null,
    ...overrides?.task,
  };
  const rest = Object.fromEntries(Object.entries(overrides ?? {}).filter(([key]) => key !== "task"));
  return {
    ...input(),
    timelineStart,
    timelineEnd,
    totalDays: 14,
    pxPerDay,
    tier: "week",
    rowHeight: 24,
    barHeight: 16,
    visibleRows: [{ type: "task", task: labelTask, y: 0 }],
    measureChartTextWidth: exportLabelMeasure,
    showLightningLine: false,
    milestones: [],
    milestoneBandHeight: 0,
    milestoneBandLayout: layoutMilestoneBand(
      [],
      [],
      new Set(),
      pxPerDay,
      11,
      11,
      26,
      "export",
    ),
    ...rest,
  };
}

function chartSvgFromHtml(html: string): string {
  const match = /<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg"[\s\S]*<\/svg>/.exec(
    html,
  );
  if (!match) {
    throw new Error("chart svg missing in html");
  }
  return match[0]!;
}

function chartAreaFromExportSvg(svg: string): string {
  const labelWidth = labelColumnWidth(svg);
  const open = `<g transform="translate(${labelWidth},0)">`;
  const start = svg.indexOf(open);
  if (start < 0) {
    throw new Error("chart group missing in export svg");
  }
  return svg.slice(start);
}

function taskBarKnockoutRectSnippet(barX: number, barY: number): string {
  return `<rect x="${barX + 4}" y="${barY + 1}" width="86" height="14" fill="#DEE3FB"/>`;
}

const task: Task = {
  id: "00000000-0000-4000-8000-000000000001",
  name: "見えるタスク",
  start: "2026-04-01",
  end: "2026-04-03",
  assigneeIds: [],
  status: "in-progress",
  progress: 40,
  confidence: "committed",
  predecessors: [],
  milestoneId: null,
  note: "補足",
};

function input(): ScheduleExportInput {
  const timelineStart = new Date(Date.UTC(2026, 2, 26));
  const timelineEnd = new Date(Date.UTC(2026, 3, 10));
  return {
    title: "検証",
    tierLabel: "日表示",
    lineageName: null,
    visibleRows: [{ type: "task", task, y: 0 }],
    milestones: [],
    milestoneBandLayout: layoutMilestoneBand(
      [],
      [],
      new Set(),
      22,
      11,
      11,
      26,
      "export",
    ),
    links: [],
    timelineStart,
    timelineEnd,
    totalDays: 15,
    pxPerDay: 22,
    tier: "week",
    headerHeight: 40,
    rowHeight: 32,
    barHeight: 20,
    milestoneBandHeight: 0,
    milestoneLaneHeight: 26,
    milestoneDiamondSize: 11,
    milestoneFontSize: 11,
    labelScale: 1,
    today: "2026-04-02",
    memberCatalog: null,
    calendar: null,
    filterSummary: "ステータス: 進行中",
    colorScheme: "light",
    showLightningLine: true,
    milestoneGuideLineIds: new Set(),
  };
}

function labelColumnWidth(svg: string): number {
  const match = /transform="translate\(([0-9.]+),0\)"/.exec(svg);
  if (!match) throw new Error("chart translate missing");
  return Number(match[1]);
}

function widestLabelRect(svg: string): number {
  const chartAt = svg.search(/transform="translate\([0-9.]+,0\)"/);
  const labels = svg.slice(0, chartAt);
  let right = 0;
  for (const match of labels.matchAll(
    /<rect x="([0-9.]+)"[^>]* width="([0-9.]+)"/g,
  )) {
    right = Math.max(right, Number(match[1]) + Number(match[2]));
  }
  return right;
}

describe("schedule export documents", () => {
  it("buildScheduleHtml_omitsRowsNotInVisibleRows", () => {
    const hidden: Task = {
      ...task,
      id: "00000000-0000-4000-8000-000000000099",
      name: "一覧に無いタスク",
    };
    const html = buildScheduleHtml(input());
    expect(html).toContain("見えるタスク");
    expect(html).not.toContain(hidden.name);
  });

  it("buildScheduleHtml_reflectsLabelScale", () => {
    const at1 = buildScheduleHtml({ ...input(), labelScale: 1 });
    const at2 = buildScheduleHtml({ ...input(), labelScale: 2 });
    expect(at1).not.toEqual(at2);
  });

  // feature: EXPORT-01
  it("uses a 40px header scale of 1 when header height is 40", () => {
    const svg = buildScheduleSvg(input());
    expect(input().headerHeight).toBe(40);
    expect(LAYOUT_HEADER_HEIGHT).toBe(40);
    expect(svg).toContain('y1="39.5"');
    expect(svg).toContain('y2="39.5"');
    expect(svg).toMatch(
      /<line x1="0" y1="39\.5" x2="[0-9.]+" y2="39\.5" stroke="#E3E6EB"/,
    );
  });

  // feature: EXPORT-01, EXPORT-02
  it("puts the active filter into HTML and SVG", () => {
    const html = buildScheduleHtml(input());
    const svg = buildScheduleSvg(input());
    expect(html).toContain("絞り込み（ステータス: 進行中）");
    expect(html).toContain("見えるタスク");
    expect(html).toContain('fill="#ffffff"');
    expect(html).toContain("inset 3px 0 0 #7B5EA7");
    expect(svg).toContain("絞り込み（ステータス: 進行中）");
    expect(svg).toContain("見えるタスク");
    expect(svg.startsWith("<svg ")).toBe(true);
    expect(html).not.toContain("<pattern ");
    expect(svg).not.toContain("<pattern ");
  });

  // feature: EXPORT-01
  it("escapes font-family in SVG attributes but not in HTML CSS", () => {
    const html = buildScheduleHtml(input());
    const svg = buildScheduleSvg(input());
    const escapedAttr =
      'font-family="system-ui, -apple-system, &quot;Segoe UI&quot;, &quot;Hiragino Sans&quot;, &quot;Yu Gothic UI&quot;, Meiryo, &quot;Noto Sans CJK JP&quot;, sans-serif"';
    expect(svg).toContain(escapedAttr);
    expect(html).toContain(escapedAttr);
    expect(html).toContain('font-family: system-ui, -apple-system, "Segoe UI"');
    expect(svg).not.toMatch(/font-family="[^"]*"[^>]*Segoe UI/);
  });

  // feature: VIEW-12, EXPORT-01
  it("hatches tentative bars and labels them, and leaves committed bars solid", () => {
    const milestoneId = "00000000-0000-4000-8000-000000000010";
    const groupId = "e1000001-0000-4000-8000-000000000001";
    const tentative: Task = {
      ...task,
      id: "00000000-0000-4000-8000-000000000002",
      name: "未確定タスク",
      confidence: "tentative",
      milestoneId,
    };
    const both = {
      ...input(),
      milestones: [
        {
          id: milestoneId,
          name: "要件",
          date: "2026-04-01",
          confidence: "committed" as const,
          groupId,
        },
      ],
      milestoneBandLayout: layoutMilestoneBand(
        [{ id: groupId, name: "G" }],
        [
          {
            id: milestoneId,
            name: "要件",
            date: "2026-04-01",
            confidence: "committed",
            groupId,
          },
        ],
        new Set([groupId]),
        22,
        11,
        11,
        26,
        "export",
      ),
      milestoneBandHeight: 26,
      visibleRows: [
        { type: "task" as const, task, y: 0 },
        { type: "task" as const, task: tentative, y: 32 },
      ],
    };
    const html = buildScheduleHtml(both);
    const svg = buildScheduleSvg(both);
    expect(html).toContain("未確定");
    expect(html).toContain("<pattern ");
    expect(svg).toContain("未確定");
    expect(svg).toContain("<pattern ");
    expect(svg).toContain('rx="4" fill="#DEE3FB"');
    expect(svg).toContain('rx="4" fill="url(#hatch-dee3fb)"');
    expect(html).toContain('fill="#DEE3FB"');
    expect(html).toContain('fill="url(#hatch-dee3fb)"');
    expect(html).toContain('stroke="#adb1c4"');
    expect(html).not.toContain('stroke="#818492"');
    expect(svg).toContain('stroke="#adb1c4"');
    expect(svg).not.toContain('stroke="#818492"');
    const column = labelColumnWidth(svg);
    expect(widestLabelRect(svg)).toBeLessThanOrEqual(column);
    const solid = buildScheduleSvg({
      ...both,
      visibleRows: both.visibleRows.map((row) =>
        row.type === "task"
          ? { ...row, task: { ...row.task, confidence: "committed" as const } }
          : row,
      ),
    });
    expect(svg).toContain('fill="url(#hatch-dee3fb)"');
    expect(solid).not.toContain('fill="url(#hatch-dee3fb)"');
    expect(column).toBeGreaterThan(labelColumnWidth(solid));
  });

  // feature: VIEW-12, EXPORT-01
  it("uses the same hatch stroke for compact and comfortable export sizes", () => {
    const tentative: Task = {
      ...task,
      id: "00000000-0000-4000-8000-000000000003",
      name: "未確定・進行中",
      confidence: "tentative",
    };
    const base = {
      ...input(),
      visibleRows: [{ type: "task" as const, task: tentative, y: 0 }],
    };
    const comfortableHtml = buildScheduleHtml({
      ...base,
      rowHeight: 32,
      barHeight: 20,
    });
    const comfortableSvg = buildScheduleSvg({
      ...base,
      rowHeight: 32,
      barHeight: 20,
    });
    const compactHtml = buildScheduleHtml({
      ...base,
      rowHeight: 26,
      barHeight: 16,
    });
    const compactSvg = buildScheduleSvg({
      ...base,
      rowHeight: 26,
      barHeight: 16,
    });
    expect(comfortableHtml).toContain('stroke="#adb1c4"');
    expect(comfortableSvg).toContain('stroke="#adb1c4"');
    expect(compactHtml).toContain('stroke="#adb1c4"');
    expect(compactSvg).toContain('stroke="#adb1c4"');
  });

  // feature: VIEW-12, EXPORT-01
  it("uses dark hatch stroke in HTML and SVG when colorScheme is dark", () => {
    const tentative: Task = {
      ...task,
      id: "00000000-0000-4000-8000-000000000004",
      name: "未確定ダーク",
      confidence: "tentative",
    };
    const exp = {
      ...input(),
      colorScheme: "dark" as const,
      visibleRows: [{ type: "task" as const, task: tentative, y: 0 }],
    };
    const html = buildScheduleHtml(exp);
    const svg = buildScheduleSvg(exp);
    expect(html).not.toContain("#DEE3FB");
    expect(svg).not.toContain('fill="#DEE3FB"');
    expect(html).toContain('stroke="#5c606d"');
    expect(html).not.toContain('stroke="#868993"');
    expect(svg).toContain('stroke="#5c606d"');
    expect(svg).not.toContain('stroke="#868993"');
    expect(html).toContain('fill="url(#hatch-2e3344)"');
    expect(svg).toContain('fill="url(#hatch-2e3344)"');
  });

  // feature: VIEW-12, EXPORT-01
  it("knocks hatch out behind the drawn inside label in HTML and SVG", () => {
    const exp = insideLabelExportInput();
    const html = buildScheduleHtml(exp);
    const svg = buildScheduleSvg(exp);
    const chartSvg = chartSvgFromHtml(html);
    const barX = 0;
    const barY = exp.headerHeight + (exp.rowHeight - exp.barHeight) / 2;
    const knockout = taskBarKnockoutRectSnippet(barX, barY);
    expect(html).toContain("設計レビュ…");
    expect(svg).toContain("設計レビュ…");
    expect(chartSvg).toContain("設計レビュ…");
    expect(chartSvg).toContain(knockout);
    expect(svg).toContain(knockout);
    expect(chartSvg).not.toMatch(
      /<rect[^>]*width="86"[^>]*height="14"[^>]*rx="/,
    );
    const hatchIdx = chartSvg.indexOf('fill="url(#hatch-dee3fb)"');
    const knockoutIdx = chartSvg.indexOf(knockout);
    expect(hatchIdx).toBeGreaterThanOrEqual(0);
    expect(knockoutIdx).toBeGreaterThan(hatchIdx);
    const progressIdx = chartSvg.indexOf(
      `<rect x="${barX}" y="${barY}" width="0"`,
    );
    if (progressIdx >= 0) {
      expect(knockoutIdx).toBeLessThan(progressIdx);
    }
  });

  // feature: VIEW-12, EXPORT-01
  it("ellipsizes a long inside label the same way in HTML and SVG", () => {
    const exp = insideLabelExportInput();
    const html = buildScheduleHtml(exp);
    const svg = buildScheduleSvg(exp);
    const chartSvg = chartSvgFromHtml(html);
    const expected =
      '>設計レビュ…</text>';
    expect(chartSvg).toContain(expected);
    expect(svg).toContain(expected);
    expect(html).toContain("設計レビュ…");
    expect(chartSvg).not.toContain("設計レビュー会");
    const svgChart = chartAreaFromExportSvg(svg);
    expect(svgChart).toContain("設計レビュ…");
    expect(svgChart).not.toContain("設計レビュー会");
  });

  // feature: VIEW-12, EXPORT-01
  it("leaves a committed inside label without a knockout", () => {
    const tentative = insideLabelExportInput();
    const tentativeHtml = buildScheduleHtml(tentative);
    const tentativeSvg = buildScheduleSvg(tentative);
    const barY = tentative.headerHeight + (tentative.rowHeight - tentative.barHeight) / 2;
    const knockout = taskBarKnockoutRectSnippet(0, barY);
    expect(tentativeHtml).toContain("設計レビュ…");
    expect(tentativeSvg).toContain("設計レビュ…");
    expect(tentativeSvg).toContain(knockout);
    expect(chartSvgFromHtml(tentativeHtml)).toContain(knockout);

    const committed = insideLabelExportInput({
      task: { confidence: "committed" },
    });
    const committedHtml = buildScheduleHtml(committed);
    const committedSvg = buildScheduleSvg(committed);
    expect(committedHtml).toContain("設計レビュ…");
    expect(committedSvg).toContain("設計レビュ…");
    expect(committedSvg).not.toContain(knockout);
    expect(chartSvgFromHtml(committedHtml)).not.toContain(knockout);
  });

  // feature: VIEW-12, EXPORT-01
  it("leaves an outside label without a knockout", () => {
    const inside = insideLabelExportInput();
    const insideHtml = buildScheduleHtml(inside);
    const insideSvg = buildScheduleSvg(inside);
    const barY = inside.headerHeight + (inside.rowHeight - inside.barHeight) / 2;
    const knockout = taskBarKnockoutRectSnippet(0, barY);
    expect(insideHtml).toContain("設計レビュ…");
    expect(insideSvg).toContain("設計レビュ…");
    expect(insideSvg).toContain(knockout);
    expect(chartSvgFromHtml(insideHtml)).toContain(knockout);

    const exp = insideLabelExportInput({ pxPerDay: 30 });
    const html = buildScheduleHtml(exp);
    const svg = buildScheduleSvg(exp);
    expect(html).not.toContain(knockout);
    expect(svg).not.toContain(knockout);
    expect(svg).toContain("設計レビュー会");
    expect(html).toContain("設計レビュー会");
    expect(svg).not.toContain("設計レビュ…");
  });

  // feature: VIEW-04, VIEW-12, EXPORT-01
  it("renders a hollow tentative milestone and a solid committed one", () => {
    const committedId = "00000000-0000-4000-8000-000000000010";
    const tentativeId = "00000000-0000-4000-8000-000000000011";
    const groupId = "e1000001-0000-4000-8000-000000000001";
    const milestones = [
      {
        id: committedId,
        name: "確定",
        date: "2026-04-01",
        confidence: "committed" as const,
        groupId,
      },
      {
        id: tentativeId,
        name: "未確定",
        date: "2026-04-03",
        confidence: "tentative" as const,
        groupId,
      },
    ];
    const svg = buildScheduleSvg({
      ...input(),
      milestoneBandHeight: 26,
      milestones,
      milestoneBandLayout: layoutMilestoneBand(
        [{ id: groupId, name: "G" }],
        milestones,
        new Set([groupId]),
        22,
        11,
        11,
        26,
        "export",
      ),
    });
    expect(svg).toContain('fill="#111827"');
    expect(svg).toContain('fill="none"');
    expect(svg).not.toContain(`fill="url(#${hatchPatternId("#111827")})"`);
  });

  // feature: VIEW-04, EXPORT-02
  it("draws guide lines only for milestones in milestoneGuideLineIds", () => {
    const milestoneId = "00000000-0000-4000-8000-000000000010";
    const offId = "00000000-0000-4000-8000-000000000011";
    const groupId = "e1000001-0000-4000-8000-000000000001";
    const milestones = [
      {
        id: milestoneId,
        name: "オン",
        date: "2026-04-01",
        confidence: "committed" as const,
        groupId,
      },
      {
        id: offId,
        name: "オフ",
        date: "2026-04-03",
        confidence: "committed" as const,
        groupId,
      },
    ];
    const bandLayout = layoutMilestoneBand(
      [{ id: groupId, name: "G" }],
      milestones,
      new Set([groupId]),
      22,
      11,
      11,
      26,
      "export",
    );
    const base = input();
    const headerHeight = 40;
    const bandHeight = 26;
    const laneCenterY = milestoneGroupLocalYFromLane(0, bandHeight);
    const guide = milestoneMarkGuideGeometry(
      11,
      11,
      "オン",
      laneCenterY,
      milestoneBandStageYFromAccumulated(0),
      bandHeight,
    );
    const timelineStart = base.timelineStart;
    const onX =
      daysBetween(timelineStart, parseDate("2026-04-01")) * base.pxPerDay;
    const offX =
      daysBetween(timelineStart, parseDate("2026-04-03")) * base.pxPerDay;
    const centerY = headerHeight + laneCenterY;
    const bandBottomY = centerY + guide.bandVerticalY2;
    const bandVertical = `<line x1="${onX}" y1="${centerY}" x2="${onX}" y2="${bandBottomY}" stroke="#697586" stroke-width="1" stroke-dasharray="4 3"/>`;
    const withGuide = buildScheduleSvg({
      ...base,
      milestoneBandHeight: bandHeight,
      milestones,
      milestoneBandLayout: bandLayout,
      milestoneGuideLineIds: new Set([milestoneId]),
    });
    const withoutGuide = buildScheduleSvg({
      ...base,
      milestoneBandHeight: bandHeight,
      milestones,
      milestoneBandLayout: bandLayout,
      milestoneGuideLineIds: new Set(),
    });
    expect(withGuide).toContain(bandVertical);
    expect(withoutGuide).not.toContain(bandVertical);
    expect(withGuide).not.toMatch(
      new RegExp(
        `<line x1="${offX}" y1="${centerY}" x2="${offX}" y2="${bandBottomY}"`,
      ),
    );
  });

  it("draws the overrun frame when that milestone is left off the band", () => {
    const milestoneId = "00000000-0000-4000-8000-000000000010";
    const linked: Task = {
      ...task,
      end: "2026-04-10",
      milestoneId,
    };
    const svg = buildScheduleSvg({
      ...input(),
      milestones: [
        {
          id: milestoneId,
          name: "隠した線",
          date: "2026-04-01",
          confidence: "committed",
          groupId: "e1000001-0000-4000-8000-000000000001",
        },
      ],
      visibleRows: [{ type: "task", task: linked, y: 0 }],
    });
    expect(svg).toContain("超過");
    expect(svg).toContain('stroke="#C4351A"');
    expect(svg).not.toContain("隠した線");
  });

  // feature: NAV-02, EXPORT-02
  it("omits overlapping month header labels in month export but keeps grid lines", () => {
    const timelineStart = new Date(Date.UTC(2026, 5, 1));
    const timelineEnd = new Date(Date.UTC(2026, 8, 1));
    const julyStart = new Date(Date.UTC(2026, 6, 1));
    const augustStart = new Date(Date.UTC(2026, 7, 1));
    const headerHeight = 40;
    const scale = headerHeight / LAYOUT_HEADER_HEIGHT;
    const monthFontSize = 12 * scale;
    const gapPx = MONTH_HEADER_LABEL_GAP_BASE_PX * scale;
    const junWidth = monthHeaderLabelWidth("2026年6月", monthFontSize);
    const minPxPerDay =
      (6 + junWidth + gapPx - 6) / daysBetween(timelineStart, augustStart);
    const maxPxPerDay =
      (6 + junWidth + gapPx - 6) / daysBetween(timelineStart, julyStart);
    const tightPxPerDay = (minPxPerDay + maxPxPerDay) / 2;
    const base = {
      ...input(),
      tier: "month" as const,
      tierLabel: "月表示",
      timelineStart,
      timelineEnd,
      totalDays: 92,
      headerHeight,
      visibleRows: [],
      milestones: [],
      milestoneBandHeight: 0,
      milestoneBandLayout: layoutMilestoneBand(
        [],
        [],
        new Set(),
        3,
        11,
        11,
        26,
        "export",
      ),
    };
    const monthLabels = (svg: string) =>
      [...svg.matchAll(/>(\d{4}年\d{1,2}月)</g)].map((match) => match[1]);
    const verticalGridLines = (svg: string) =>
      [...svg.matchAll(/<line x1="([0-9.]+)" y1="0" x2="[0-9.]+" y2="[0-9.]+"/g)].map(
        (match) => Number(match[1]),
      );
    const wide = buildScheduleSvg({ ...base, pxPerDay: 40 });
    const tight = buildScheduleSvg({ ...base, pxPerDay: tightPxPerDay });
    expect(monthLabels(wide)).toEqual(["2026年6月", "2026年7月", "2026年8月"]);
    expect(monthLabels(tight)).toEqual(["2026年6月", "2026年8月"]);
    const julyGridX =
      daysBetween(timelineStart, julyStart) * tightPxPerDay;
    const lines = verticalGridLines(tight);
    expect(lines).toContain(0);
    expect(lines).toContain(Math.round(julyGridX * 100) / 100);
  });

  // feature: SET-04, EXPORT-01
  it("uses dark palette when colorScheme is dark", () => {
    const { css, chart } = paletteFor("dark");
    const dark = buildScheduleHtml({ ...input(), colorScheme: "dark" });
    expect(dark).toContain(`background: ${css.bg}`);
    expect(dark).toContain(`fill="${chart.exportBg}"`);
    expect(dark).toContain("inset 3px 0 0 #a888d8");
    const svg = buildScheduleSvg({ ...input(), colorScheme: "dark" });
    expect(svg).toContain(`fill="${chart.exportBg}"`);
    expect(svg).toContain(`fill="${css.textSecondary}"`);
  });

  // feature: EXPORT-02, VIEW-01
  it("fills hierarchy chart rows like the sidebar", () => {
    const { chart, css } = paletteFor("light");
    const summary = {
      start: "2026-04-01",
      end: "2026-04-03",
      covered: [{ start: "2026-04-01", end: "2026-04-03" }],
    };
    const top: VisibleRow = {
      type: "hierarchy",
      id: "h0",
      label: "工程",
      y: 0,
      collapsed: false,
      summary,
      rollupPercent: 10,
      levelIndex: 0,
      depth: 0,
      rowKind: "top",
      ancestorIds: [],
    };
    const middle: VisibleRow = {
      type: "hierarchy",
      id: "h1",
      label: "機能",
      y: 32,
      collapsed: false,
      summary: null,
      rollupPercent: null,
      levelIndex: 1,
      depth: 1,
      rowKind: "middle",
      ancestorIds: ["h0"],
    };
    const parent: VisibleRow = {
      type: "hierarchy",
      id: "h2",
      label: "作業",
      y: 64,
      collapsed: false,
      summary,
      rollupPercent: 20,
      levelIndex: 2,
      depth: 2,
      rowKind: "taskParent",
      ancestorIds: ["h0", "h1"],
    };
    expect(exportChartRowFill(top, chart, css.bg, null, "light")).toBe(chart.categoryRow);
    expect(exportChartRowFill(middle, chart, css.bg, null, "light")).toBe(css.bg);
    expect(exportChartRowFill(parent, chart, css.bg, null, "light")).toBe(chart.groupRow);

    const svg = buildScheduleSvg({
      ...input(),
      visibleRows: [top, middle, parent, { type: "task", task, y: 96 }],
    });
    expect(svg).toContain(`fill="${chart.categoryRow}"`);
    expect(svg).toContain(`fill="${chart.groupRow}"`);
    expect(svg).toContain(`fill="${css.bg}"`);
  });

  it("paints task row background from colors catalog in SVG", () => {
    const colored: Task = { ...task, colorId: "focus" };
    const exp = {
      ...input(),
      visibleRows: [{ type: "task" as const, task: colored, y: 0 }],
      colors: [
        {
          id: "focus",
          name: "注力",
          description: "x",
          color: {
            light: { bg: "#FEF3C7" },
            dark: { bg: "#78350F" },
          },
        },
      ],
    };
    const svg = buildScheduleSvg(exp);
    expect(svg).toContain('fill="#FEF3C7"');
  });

  // feature: TC-EXPORT-03
  it("refuses export when visible rows exceed 10000", () => {
    const huge: VisibleRow[] = Array.from({ length: 10_001 }, (_, index) => ({
      type: "task",
      y: index * 32,
      task: {
        ...task,
        id: `00000000-0000-4000-8000-${String(index).padStart(12, "0")}`,
        name: `行${index}`,
      },
    }));
    expect(() => buildScheduleHtml({ ...input(), visibleRows: huge })).toThrow(
      "書き出し対象の行数が上限（10000 行）を超えています。絞り込みや折りたたみで行数を減らしてください。",
    );
  });

  const exportBubble = (): SpeechBubble => ({
    id: "00000000-0000-4000-8000-0000000000b1",
    target: { kind: "row", id: task.id },
    attach: { side: "right", ratio: 0.5 },
    dx: 12,
    dy: -8,
    width: 120,
    text: "書き出しメモ",
    fill: "#ffe0e0",
    textColor: "#112233",
    bold: true,
    fontSize: "lg",
  });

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

  /** EXPORT-01 五か所の HTML/SVG オフセット試験用（保存 width・dx・dy が五か所とも互いに異なり、160 と 0 は含まない）。 */
  function fivePlaceExpandedBubblesForOffsetExportTest(): SpeechBubble[] {
    const overrides = [
      { dx: 11, dy: 3, width: 140 },
      { dx: 22, dy: -15, width: 150 },
      { dx: 33, dy: 7, width: 170 },
      { dx: 44, dy: -22, width: 180 },
      { dx: 55, dy: 11, width: 190 },
    ] as const;
    return fivePlaceExpandedBubbles().map((bubble, index) => ({
      ...bubble,
      ...overrides[index]!,
    }));
  }

  function zeroDxDyBaseline(bubbles: SpeechBubble[]): SpeechBubble[] {
    return bubbles.map((bubble) => ({ ...bubble, dx: 0, dy: 0 }));
  }

  type ExportBubbleBox = { left: number; top: number; width: number };

  function parseHtmlExportBubbleBox(html: string, text: string): ExportBubbleBox {
    const pattern =
      /<div class="export-bubble" style="position:absolute;left:([0-9.]+)px;top:([0-9.]+)px;width:([0-9.]+)px[^"]*">([^<]*)<\/div>/g;
    for (const match of html.matchAll(pattern)) {
      if (match[4] === text) {
        return {
          left: Number(match[1]),
          top: Number(match[2]),
          width: Number(match[3]),
        };
      }
    }
    throw new Error(`HTML export bubble not found: ${text}`);
  }

  function parseSvgExportBubbleBox(svg: string, text: string): ExportBubbleBox {
    const bubbleGroup =
      svg.match(/<g class="export-speech-bubbles">([\s\S]*?)<\/g>/)?.[1] ?? "";
    const pattern = new RegExp(
      `<rect x="([0-9.]+)" y="([0-9.]+)" width="([0-9.]+)"[^/]*/>\\s*<text[^>]*>${text}</text>`,
    );
    const match = pattern.exec(bubbleGroup);
    if (!match) throw new Error(`SVG export bubble not found: ${text}`);
    return {
      left: Number(match[1]),
      top: Number(match[2]),
      width: Number(match[3]),
    };
  }

  function expectSavedOffsetsAgainstBaseline(
    saved: ExportBubbleBox,
    baseline: ExportBubbleBox,
    bubble: SpeechBubble,
  ): void {
    expect(saved.left - baseline.left).toBe(bubble.dx);
    expect(saved.top - baseline.top).toBe(bubble.dy);
    expect(saved.width).toBe(bubble.width);
    expect(bubble.width).not.toBe(160);
  }

  function fivePlaceExpandedBubbles(): SpeechBubble[] {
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

  function buildFivePlaceExportInput(
    bubbles: SpeechBubble[],
    extra?: Partial<ScheduleExportInput>,
  ): ScheduleExportInput {
    const chartPxPerDay = 40;
    const timelineStart = parseDate("2026-01-06");
    const timelineEnd = parseDate("2026-01-10");
    const ids = fivePlaceConstants();
    const taskRow = {
      type: "task" as const,
      y: 0,
      task: {
        id: ids.taskId,
        name: "設計",
        start: "2026-01-07",
        end: "2026-01-09",
        assigneeIds: [] as string[],
        status: "in-progress" as const,
        progress: 30,
        confidence: "committed" as const,
        predecessors: [] as string[],
        milestoneId: null,
      },
    };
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
    const milestoneBandLayout = layoutMilestoneBand(
      [{ id: ids.MS_GROUP, name: "帯" }],
      [
        {
          id: ids.MS_ID,
          name: "星",
          date: "2026-01-07",
          confidence: "committed",
          groupId: ids.MS_GROUP,
        },
      ],
      new Set([ids.MS_GROUP]),
      chartPxPerDay,
      11,
      11,
      26,
      "export",
    );
    return {
      ...input(),
      timelineStart,
      timelineEnd,
      pxPerDay: chartPxPerDay,
      tier: "day",
      visibleRows: [
        taskRow,
        { type: "task", y: 28, task: predFrom },
        { type: "task", y: 56, task: predTo },
        { type: "task", y: 84, task: taskA },
        { type: "task", y: 112, task: taskB },
      ],
      milestones: [
        {
          id: ids.MS_ID,
          name: "星",
          date: "2026-01-07",
          confidence: "committed",
          groupId: ids.MS_GROUP,
        },
      ],
      milestoneBandLayout,
      milestoneBandHeight: milestoneBandLayout.totalHeight,
      links: [{ fromId: ids.FROM, toId: ids.TO, broken: false }],
      connections: [{ label: "関係", taskIds: [ids.TASK_A, ids.TASK_B] }],
      bubbles,
      ...extra,
    };
  }

  const fivePlaceExpandedTexts = [
    "吹出・行",
    "吹出・棒",
    "吹出・菱形",
    "吹出・前後",
    "吹出・繋がり",
  ] as const;

  const EXPORT_CHROME_MARKERS = [
    "sidebar-bubble-retarget-handle",
    "sidebar-bubble-resize",
    "sidebar-bubble-tail-hit",
    " selected",
  ] as const;

  function expectExportOmitsChrome(markup: string): void {
    for (const marker of EXPORT_CHROME_MARKERS) {
      expect(markup).not.toContain(marker);
    }
  }

  function expectCollapsedExportHtmlWithoutLeader(
    html: string,
    expandedText: string,
  ): void {
    expect(html).toContain("export-bubble-collapsed");
    expect(html).toContain(">+</div>");
    expect(html).not.toContain(expandedText);
    const tailSection =
      html.match(/export-bubbles-tails[\s\S]*?<\/svg>/)?.[0] ?? "";
    expect(tailSection).not.toContain("<line");
  }

  // feature: EXPORT-01, EDIT-24
  // spec: EXPORT-01-DRAW-VISIBLE
  it("buildScheduleHtml_drawsSpeechBubblesFromAllFivePlaces", () => {
    const bubbles = fivePlaceExpandedBubblesForOffsetExportTest();
    const baselineBubbles = zeroDxDyBaseline(bubbles);
    const exp = buildFivePlaceExportInput(bubbles);
    const baselineExp = buildFivePlaceExportInput(baselineBubbles);
    const html = buildScheduleHtml(exp);
    const baselineHtml = buildScheduleHtml(baselineExp);
    const labelWidth = exportLabelWidthForBubbles(exp);
    for (const text of fivePlaceExpandedTexts) {
      expect(html).toContain(text);
      const bubble = bubbles.find((item) => item.text === text)!;
      expectSavedOffsetsAgainstBaseline(
        parseHtmlExportBubbleBox(html, text),
        parseHtmlExportBubbleBox(baselineHtml, text),
        bubble,
      );
    }
    expect(html).toContain(`x1="${labelWidth}"`);
    const tailSection =
      html.match(/export-bubbles-tails[\s\S]*?<\/svg>/)?.[0] ?? "";
    expect(tailSection).toContain("<line");
    expect(tailSection.match(/<line/g)?.length).toBe(5);
  });

  // feature: EXPORT-01, EDIT-24
  // spec: EXPORT-01-DRAW-VISIBLE
  it("buildScheduleSvg_drawsSpeechBubblesFromAllFivePlaces", () => {
    const bubbles = fivePlaceExpandedBubblesForOffsetExportTest();
    const baselineBubbles = zeroDxDyBaseline(bubbles);
    const exp = buildFivePlaceExportInput(bubbles);
    const baselineExp = buildFivePlaceExportInput(baselineBubbles);
    const svg = buildScheduleSvg(exp);
    const baselineSvg = buildScheduleSvg(baselineExp);
    const labelWidth = exportLabelWidthForBubbles(exp);
    for (const text of fivePlaceExpandedTexts) {
      expect(svg).toContain(text);
      const bubble = bubbles.find((item) => item.text === text)!;
      expectSavedOffsetsAgainstBaseline(
        parseSvgExportBubbleBox(svg, text),
        parseSvgExportBubbleBox(baselineSvg, text),
        bubble,
      );
    }
    expect(svg).toContain(`x1="${labelWidth}"`);
    const bubbleGroup =
      svg.match(/<g class="export-speech-bubbles">([\s\S]*?)<\/g>/)?.[1] ?? "";
    expect(bubbleGroup).toContain("<line");
    expect(bubbleGroup.match(/<line/g)?.length).toBe(5);
  });

  // feature: EXPORT-01, EDIT-24
  // spec: EXPORT-01-DRAW-VISIBLE
  it("buildScheduleHtml_drawsBubbleTextFillAndLeader", () => {
    const exp = input();
    const bubble = exportBubble();
    const html = buildScheduleHtml({
      ...exp,
      bubbles: [bubble],
    });
    const labelWidth = exportLabelWidthForBubbles(exp);
    const border = paletteFor("light").css.speechBubbleBorder;
    expect(html).toContain("書き出しメモ");
    expect(html).toContain("#ffe0e0");
    expect(html).toContain("#112233");
    expect(html).toContain(`x1="${labelWidth}"`);
    expect(html).toContain(`stroke="${border}"`);
    expect(html).toContain('stroke-width="1.5"');
    expect(html).toContain("font-size:16px");
    expect(html).toContain("font-weight:700");
    const labelsInner = html.match(
      /<div class="labels">([\s\S]*?)<\/div>\s*<div class="chart">/,
    )?.[1];
    expect(labelsInner).toBeDefined();
    expect(labelsInner).not.toContain('class="export-bubbles-overlay"');
    expect(html.indexOf('class="export-bubbles-overlay"')).toBeGreaterThan(
      html.indexOf('<div class="chart">'),
    );
    expect(html).toContain(".export-bubbles-overlay { z-index: 1; }");
    expect(html).toContain(".chart { position: relative; z-index: 0; flex: 0 0 auto; }");
  });

  // feature: EDIT-24, EXPORT-01
  // spec: EXPORT-01-TEXT-ALIGN-OMIT
  it("exportSpeechBubble_textAlignLeavesHtmlSvgAndExcelUnchanged", () => {
    const exp = input();
    const without: SpeechBubble = {
      ...exportBubble(),
      textAlign: undefined,
    };
    const withCenter: SpeechBubble = {
      ...exportBubble(),
      textAlign: "center",
    };
    const htmlBase = buildScheduleHtml({ ...exp, bubbles: [without] });
    const htmlCenter = buildScheduleHtml({ ...exp, bubbles: [withCenter] });
    const svgBase = buildScheduleSvg({ ...exp, bubbles: [without] });
    const svgCenter = buildScheduleSvg({ ...exp, bubbles: [withCenter] });
    expect(htmlCenter).toBe(htmlBase);
    expect(svgCenter).toBe(svgBase);
    expect(htmlBase).toContain("書き出しメモ");
    expect(htmlBase).toContain("font-weight:");
    expect(htmlBase).not.toContain("text-align");
    const excelBaseInput: ScheduleExcelInput = {
      ...exp,
      exportMilestones: [],
      milestoneGroups: [],
      taskNames: new Map([[task.id, task.name]]),
      exportedAtIso: "2026-04-02T00:00:00.000Z",
      excelColumns: DEFAULT_EXCEL_EXPORT_COLUMNS,
      fieldDefs: [],
      excelFieldColumns: {},
    };
    const excelBase = buildExcelExportPayload({
      ...excelBaseInput,
      bubbles: [without],
    });
    const excelCenter = buildExcelExportPayload({
      ...excelBaseInput,
      bubbles: [withCenter],
    });
    expect(excelCenter.speechBubbleShapes).toEqual(
      excelBase.speechBubbleShapes,
    );
    expect(excelCenter.speechBubbleLeaders).toEqual(
      excelBase.speechBubbleLeaders,
    );
  });

  // feature: EXPORT-01, EDIT-24
  // spec: EXPORT-01-DRAW-VISIBLE
  it("buildScheduleSvg_drawsTheSameBubble", () => {
    const exp = input();
    const bubble = exportBubble();
    const svg = buildScheduleSvg({
      ...exp,
      bubbles: [bubble],
    });
    const labelWidth = exportLabelWidthForBubbles(exp);
    const border = paletteFor("light").css.speechBubbleBorder;
    expect(svg).toContain("書き出しメモ");
    expect(svg).toContain('fill="#ffe0e0"');
    expect(svg).toContain('fill="#112233"');
    expect(svg).toContain(`x1="${labelWidth}"`);
    expect(svg).toContain(`stroke="${border}"`);
    expect(svg).toContain('stroke-width="1.5"');
    expect(svg).toContain('font-size="16"');
    expect(svg).toContain('font-weight="700"');
    expect(svg).toContain('class="export-speech-bubbles"');
    const chartWidth = Math.max(exp.pxPerDay, exp.totalDays * exp.pxPerDay);
    const contentHeight = exp.visibleRows.reduce(
      (max, row) => Math.max(max, row.y + exp.rowHeight),
      0,
    );
    const svgHeight = exp.headerHeight + exp.milestoneBandHeight + contentHeight;
    const chartBg = `<rect width="${chartWidth}" height="${svgHeight}" fill="${paletteFor("light").chart.exportBg}"/>`;
    const chartBgIndex = svg.indexOf(chartBg);
    const bubbleIndex = svg.indexOf('class="export-speech-bubbles"');
    expect(chartBgIndex).toBeGreaterThanOrEqual(0);
    expect(bubbleIndex).toBeGreaterThan(chartBgIndex);
  });

  // feature: EXPORT-01, EDIT-24
  it("buildScheduleHtml_darkBubbleBorderUsesSpeechBubbleBorder", () => {
    const exp = input();
    const bubble = exportBubble();
    const html = buildScheduleHtml({
      ...exp,
      colorScheme: "dark",
      bubbles: [bubble],
    });
    const darkBorder = paletteFor("dark").css.speechBubbleBorder;
    expect(darkBorder).toBe("#8a94a6");
    expect(html).toContain(`stroke="${darkBorder}"`);
    expect(html).toContain(`border:1px solid ${darkBorder}`);
    expect(html).not.toContain('stroke="#3d4049"');
    expect(html).not.toContain("border:1px solid #3d4049");
  });

  // feature: EXPORT-01, EDIT-24
  it("buildScheduleSvg_darkBubbleBorderUsesSpeechBubbleBorder", () => {
    const exp = input();
    const bubble = exportBubble();
    const svg = buildScheduleSvg({
      ...exp,
      colorScheme: "dark",
      bubbles: [bubble],
    });
    const darkBorder = paletteFor("dark").css.speechBubbleBorder;
    expect(darkBorder).toBe("#8a94a6");
    expect(svg).toContain(`stroke="${darkBorder}"`);
    expect(svg).not.toContain('stroke="#3d4049"');
  });

  // feature: EXPORT-01, EDIT-24
  it("buildScheduleHtml_omitsBubbleWhenRowIsNotVisible", () => {
    const hidden: Task = {
      ...task,
      id: "00000000-0000-4000-8000-000000000099",
      name: "非表示行",
    };
    const bubble: SpeechBubble = {
      ...exportBubble(),
      target: { kind: "row", id: hidden.id },
    };
    const html = buildScheduleHtml({
      ...input(),
      visibleRows: [{ type: "task", task, y: 0 }],
      bubbles: [bubble],
    });
    expect(html).not.toContain("書き出しメモ");
    expect(html).not.toContain('class="export-bubbles-overlay"');
  });

  // feature: EXPORT-01, EDIT-24
  // spec: EXPORT-01-HIDDEN-OMIT
  it("buildScheduleHtml_omitsSpeechBubblesWhenHidden", () => {
    const html = buildScheduleHtml({
      ...input(),
      bubbles: [exportBubble()],
      bubblesHidden: true,
    });
    expect(html).not.toContain("書き出しメモ");
    expect(html).not.toContain('class="export-bubbles-overlay"');
  });

  // feature: EXPORT-01, EDIT-24
  // spec: EXPORT-01-HIDDEN-OMIT
  it("buildScheduleSvg_omitsSpeechBubblesWhenHidden", () => {
    const svg = buildScheduleSvg({
      ...input(),
      bubbles: [exportBubble()],
      bubblesHidden: true,
    });
    expect(svg).not.toContain("書き出しメモ");
    expect(svg).not.toContain("export-speech-bubbles");
  });

  // feature: EXPORT-01, EDIT-24
  // spec: EXPORT-01-COLLAPSED-PLUS
  it("buildScheduleHtml_collapsedBubbleIsPlusWithoutLeader", () => {
    const bubble = exportBubble();
    const html = buildScheduleHtml({
      ...input(),
      bubbles: [bubble],
      collapsedBubbleIds: new Set([bubble.id]),
    });
    expect(html).toContain("export-bubble-collapsed");
    expect(html).toContain(">+</div>");
    expect(html).toContain("width:18px");
    expect(html).toContain("height:18px");
    expect(html).not.toContain("書き出しメモ");
    expect(html).not.toContain(">−<");
    expect(html).not.toContain("sidebar-bubble-resize");
    expect(html).not.toContain(" selected");
    const tailSection =
      html.match(/export-bubbles-tails[\s\S]*?<\/svg>/)?.[0] ?? "";
    expect(tailSection).not.toContain("<line");
  });

  // feature: EXPORT-01, EDIT-24
  // spec: EXPORT-01-COLLAPSED-PLUS
  it.each([
    [
      "buildScheduleHtml_sidebarCollapsedBubbleIsPlusWithoutLeader",
      fivePlaceExpandedBubbles()[0]!,
      "吹出・行",
    ],
    [
      "buildScheduleHtml_barCollapsedBubbleIsPlusWithoutLeader",
      fivePlaceExpandedBubbles()[1]!,
      "吹出・棒",
    ],
    [
      "buildScheduleHtml_milestoneCollapsedBubbleIsPlusWithoutLeader",
      fivePlaceExpandedBubbles()[2]!,
      "吹出・菱形",
    ],
    [
      "buildScheduleHtml_predecessorCollapsedBubbleIsPlusWithoutLeader",
      fivePlaceExpandedBubbles()[3]!,
      "吹出・前後",
    ],
    [
      "buildScheduleHtml_connectionCollapsedBubbleIsPlusWithoutLeader",
      fivePlaceExpandedBubbles()[4]!,
      "吹出・繋がり",
    ],
  ] as const)("%s", (_title, bubble, expandedText) => {
      const html = buildScheduleHtml({
        ...buildFivePlaceExportInput([bubble]),
        collapsedBubbleIds: new Set([bubble.id]),
      });
      expectCollapsedExportHtmlWithoutLeader(html, expandedText);
    },
  );

  // feature: EXPORT-01, EDIT-24
  // spec: EXPORT-01-COLLAPSED-PLUS
  it("buildScheduleSvg_collapsedBubblesFromAllFivePlacesArePlusWithoutLeader", () => {
    const bubbles = fivePlaceExpandedBubbles();
    const svg = buildScheduleSvg({
      ...buildFivePlaceExportInput(bubbles),
      collapsedBubbleIds: new Set(bubbles.map((item) => item.id)),
    });
    for (const text of fivePlaceExpandedTexts) {
      expect(svg).not.toContain(text);
    }
    const bubbleGroup =
      svg.match(/<g class="export-speech-bubbles">([\s\S]*?)<\/g>/)?.[1] ?? "";
    expect(bubbleGroup.match(/>\+<\/text>/g)?.length).toBe(5);
    expect(bubbleGroup).not.toContain("<line");
  });

  // feature: EXPORT-01, EDIT-24
  // spec: EXPORT-01-NO-CHROME
  it("buildScheduleHtml_sidebarOmitsHandleAndResizeChrome", () => {
    const html = buildScheduleHtml({
      ...input(),
      bubbles: [exportBubble()],
    });
    expect(html).toContain("書き出しメモ");
    expectExportOmitsChrome(html);
  });

  // feature: EXPORT-01, EDIT-24
  // spec: EXPORT-01-NO-CHROME
  it("buildScheduleSvg_omitsHandleAndResizeChromeAtFivePlaces", () => {
    const exp = buildFivePlaceExportInput(fivePlaceExpandedBubbles());
    const svg = buildScheduleSvg(exp);
    for (const text of fivePlaceExpandedTexts) {
      expect(svg).toContain(text);
    }
    expectExportOmitsChrome(svg);
  });

  // feature: EXPORT-01, EDIT-24
  it("buildScheduleHtml_bubbleFontIgnoresLabelScale", () => {
    const html = buildScheduleHtml({
      ...input(),
      labelScale: 2,
      bubbles: [exportBubble()],
    });
    expect(html).toContain("font-size:16px");
    expect(html).not.toContain("font-size:32px");
  });

  // feature: EXPORT-01, EDIT-24
  it("buildScheduleHtml_bubbleLeaderStartsAtAttachRatio", () => {
    const exp = input();
    const bubble: SpeechBubble = {
      ...exportBubble(),
      attach: { side: "right", ratio: 0 },
    };
    const html = buildScheduleHtml({ ...exp, bubbles: [bubble] });
    const labelWidth = exportLabelWidthForBubbles(exp);
    const leaderY = exp.headerHeight + exp.milestoneBandHeight + exp.visibleRows[0]!.y;
    expect(html).toContain(`x1="${labelWidth}" y1="${leaderY}"`);
  });

  // feature: EXPORT-01, EDIT-24
  it("buildScheduleHtml_bubbleOnBubbleChildVisibleInExport", () => {
    const parent = exportBubble();
    const child: SpeechBubble = {
      id: "00000000-0000-4000-8000-0000000000b2",
      target: { kind: "bubble", id: parent.id },
      attach: { side: "left", ratio: 0.5 },
      dx: 4,
      dy: -6,
      width: 100,
      text: "子の書き出し",
    };
    const exp = input();
    const html = buildScheduleHtml({ ...exp, bubbles: [parent, child] });
    const svg = buildScheduleSvg({ ...exp, bubbles: [parent, child] });
    expect(html).toContain("書き出しメモ");
    expect(html).toContain("子の書き出し");
    expect(html).toContain('class="export-bubbles-overlay"');
    const tailSection =
      html.match(/export-bubbles-tails[\s\S]*?<\/svg>/)?.[0] ?? "";
    expect(tailSection).toContain("<line");
    expect(svg).toContain("子の書き出し");
    expect(svg).toContain("export-speech-bubbles");
  });

  // feature: EXPORT-01, EDIT-24
  it("buildScheduleHtml_omitsChildBubbleWhenParentCollapsed", () => {
    const parent = exportBubble();
    const child: SpeechBubble = {
      id: "00000000-0000-4000-8000-0000000000c2",
      target: { kind: "bubble", id: parent.id },
      attach: { side: "top", ratio: 0.5 },
      dx: 0,
      dy: -10,
      width: 90,
      text: "隠れる子HTML",
    };
    const exp = {
      ...input(),
      bubbles: [parent, child],
      collapsedBubbleIds: new Set([parent.id]),
    };
    const html = buildScheduleHtml(exp);
    const svg = buildScheduleSvg(exp);
    expect(html).toContain("export-bubble-collapsed");
    expect(html).not.toContain("隠れる子HTML");
    expect(svg).not.toContain("隠れる子HTML");
  });

  // feature: EDIT-24, EXPORT-01
  it("buildScheduleHtml_chartBarIncludesVisibleChild", () => {
    const parent: SpeechBubble = {
      id: "00000000-0000-4000-8000-0000000000cb",
      target: { kind: "bar", id: task.id },
      attach: { side: "right", ratio: 0.5 },
      dx: 24,
      dy: -36,
      width: 110,
      text: "棒の親",
    };
    const child: SpeechBubble = {
      id: "00000000-0000-4000-8000-0000000000cc",
      target: { kind: "bubble", id: parent.id },
      attach: { side: "top", ratio: 0.5 },
      dx: 4,
      dy: -12,
      width: 90,
      text: "棒の子HTML",
    };
    const html = buildScheduleHtml({
      ...input(),
      bubbles: [parent, child],
    });
    const svg = buildScheduleSvg({
      ...input(),
      bubbles: [parent, child],
    });
    expect(html).toContain("棒の子HTML");
    expect(svg).toContain("棒の子HTML");
  });

  // feature: EDIT-24, EXPORT-01
  it("buildScheduleHtml_chartMilestoneIncludesVisibleChild", () => {
    const MS_GROUP = "c2000001-0000-4000-8000-000000000001";
    const MS_ID = "f2000001-0000-4000-8000-000000000001";
    const bandLayout = layoutMilestoneBand(
      [{ id: MS_GROUP, name: "帯" }],
      [
        {
          id: MS_ID,
          name: "星",
          date: "2026-04-01",
          confidence: "committed",
          groupId: MS_GROUP,
        },
      ],
      new Set([MS_GROUP]),
      22,
      11,
      11,
      26,
      "export",
    );
    const parent: SpeechBubble = {
      id: "00000000-0000-4000-8000-0000000000cf",
      target: { kind: "milestone", id: MS_ID },
      attach: { side: "right", ratio: 0.5 },
      dx: 24,
      dy: -36,
      width: 110,
      text: "菱形の親",
    };
    const child: SpeechBubble = {
      id: "00000000-0000-4000-8000-0000000000d0",
      target: { kind: "bubble", id: parent.id },
      attach: { side: "top", ratio: 0.5 },
      dx: 4,
      dy: -12,
      width: 90,
      text: "菱形の子HTML",
    };
    const exp = {
      ...input(),
      milestones: [
        {
          id: MS_ID,
          name: "星",
          date: "2026-04-01",
          confidence: "committed" as const,
          groupId: MS_GROUP,
        },
      ],
      milestoneBandLayout: bandLayout,
      milestoneBandHeight: bandLayout.totalHeight,
      bubbles: [parent, child],
    };
    const html = buildScheduleHtml(exp);
    const svg = buildScheduleSvg(exp);
    expect(html).toContain("菱形の子HTML");
    expect(svg).toContain("菱形の子HTML");
  });

  // feature: EDIT-24, EXPORT-01
  // spec: EXPORT-01-NO-CHROME
  it("buildScheduleHtml_chartMilestoneOmitsHiddenChildAndHandle", () => {
    const MS_GROUP = "c2000001-0000-4000-8000-000000000001";
    const MS_ID = "f2000001-0000-4000-8000-000000000001";
    const bandLayout = layoutMilestoneBand(
      [{ id: MS_GROUP, name: "帯" }],
      [
        {
          id: MS_ID,
          name: "星",
          date: "2026-04-01",
          confidence: "committed",
          groupId: MS_GROUP,
        },
      ],
      new Set([MS_GROUP]),
      22,
      11,
      11,
      26,
      "export",
    );
    const parent: SpeechBubble = {
      id: "00000000-0000-4000-8000-0000000000d1",
      target: { kind: "milestone", id: MS_ID },
      attach: { side: "right", ratio: 0.5 },
      dx: 24,
      dy: -36,
      width: 110,
      text: "菱形畳み親",
    };
    const child: SpeechBubble = {
      id: "00000000-0000-4000-8000-0000000000d2",
      target: { kind: "bubble", id: parent.id },
      attach: { side: "top", ratio: 0.5 },
      dx: 0,
      dy: -10,
      width: 90,
      text: "隠れる菱形の子",
    };
    const exp = {
      ...input(),
      milestones: [
        {
          id: MS_ID,
          name: "星",
          date: "2026-04-01",
          confidence: "committed" as const,
          groupId: MS_GROUP,
        },
      ],
      milestoneBandLayout: bandLayout,
      milestoneBandHeight: bandLayout.totalHeight,
      bubbles: [parent, child],
      collapsedBubbleIds: new Set([parent.id]),
    };
    const html = buildScheduleHtml(exp);
    expect(html).toContain("export-bubble-collapsed");
    expect(html).not.toContain("隠れる菱形の子");
    expect(html).not.toContain("sidebar-bubble-retarget-handle");
  });

  // feature: EDIT-24, EXPORT-01
  // spec: EXPORT-01-NO-CHROME
  it("buildScheduleHtml_chartBarOmitsHiddenChildAndHandle", () => {
    const parent: SpeechBubble = {
      id: "00000000-0000-4000-8000-0000000000cd",
      target: { kind: "bar", id: task.id },
      attach: { side: "right", ratio: 0.5 },
      dx: 24,
      dy: -36,
      width: 110,
      text: "棒畳み親",
    };
    const child: SpeechBubble = {
      id: "00000000-0000-4000-8000-0000000000ce",
      target: { kind: "bubble", id: parent.id },
      attach: { side: "top", ratio: 0.5 },
      dx: 0,
      dy: -10,
      width: 90,
      text: "隠れる棒の子",
    };
    const exp = {
      ...input(),
      bubbles: [parent, child],
      collapsedBubbleIds: new Set([parent.id]),
    };
    const html = buildScheduleHtml(exp);
    expect(html).toContain("export-bubble-collapsed");
    expect(html).not.toContain("隠れる棒の子");
    expect(html).not.toContain("sidebar-bubble-retarget-handle");
  });

  // feature: EDIT-24, EXPORT-01
  it("buildScheduleHtml_chartPredecessorIncludesVisibleChild", () => {
    const FROM = "00000000-0000-4000-8000-0000000000e1";
    const TO = "00000000-0000-4000-8000-0000000000e2";
    const taskFrom: Task = {
      ...task,
      id: FROM,
      name: "先行",
      start: "2026-04-01",
      end: "2026-04-03",
      predecessors: [],
    };
    const taskTo: Task = {
      ...task,
      id: TO,
      name: "後続",
      start: "2026-04-04",
      end: "2026-04-06",
      predecessors: [FROM],
    };
    const parent: SpeechBubble = {
      id: "00000000-0000-4000-8000-0000000000e3",
      target: { kind: "predecessor", id: TO, peer: FROM },
      attach: { side: "right", ratio: 0.5 },
      dx: 24,
      dy: -36,
      width: 110,
      text: "線の親",
    };
    const child: SpeechBubble = {
      id: "00000000-0000-4000-8000-0000000000e4",
      target: { kind: "bubble", id: parent.id },
      attach: { side: "top", ratio: 0.5 },
      dx: 4,
      dy: -12,
      width: 90,
      text: "線の子HTML",
    };
    const exp = {
      ...input(),
      visibleRows: [
        { type: "task" as const, task: taskFrom, y: 0 },
        { type: "task" as const, task: taskTo, y: 32 },
      ],
      links: [{ fromId: FROM, toId: TO, broken: false }],
      bubbles: [parent, child],
    };
    const html = buildScheduleHtml(exp);
    const svg = buildScheduleSvg(exp);
    expect(html).toContain("線の子HTML");
    expect(svg).toContain("線の子HTML");
  });

  // feature: EDIT-24, EXPORT-01
  // spec: EXPORT-01-NO-CHROME
  it("buildScheduleHtml_chartPredecessorOmitsHiddenChildAndHandle", () => {
    const FROM = "00000000-0000-4000-8000-0000000000e5";
    const TO = "00000000-0000-4000-8000-0000000000e6";
    const taskFrom: Task = {
      ...task,
      id: FROM,
      name: "先行",
      start: "2026-04-01",
      end: "2026-04-03",
      predecessors: [],
    };
    const taskTo: Task = {
      ...task,
      id: TO,
      name: "後続",
      start: "2026-04-04",
      end: "2026-04-06",
      predecessors: [FROM],
    };
    const parent: SpeechBubble = {
      id: "00000000-0000-4000-8000-0000000000e7",
      target: { kind: "predecessor", id: TO, peer: FROM },
      attach: { side: "right", ratio: 0.5 },
      dx: 24,
      dy: -36,
      width: 110,
      text: "線畳み親",
    };
    const child: SpeechBubble = {
      id: "00000000-0000-4000-8000-0000000000e8",
      target: { kind: "bubble", id: parent.id },
      attach: { side: "top", ratio: 0.5 },
      dx: 0,
      dy: -10,
      width: 90,
      text: "隠れる線の子",
    };
    const exp = {
      ...input(),
      visibleRows: [
        { type: "task" as const, task: taskFrom, y: 0 },
        { type: "task" as const, task: taskTo, y: 32 },
      ],
      links: [{ fromId: FROM, toId: TO, broken: false }],
      bubbles: [parent, child],
      collapsedBubbleIds: new Set([parent.id]),
    };
    const html = buildScheduleHtml(exp);
    expect(html).toContain("export-bubble-collapsed");
    expect(html).not.toContain("隠れる線の子");
    expect(html).not.toContain("sidebar-bubble-retarget-handle");
  });

  // feature: EDIT-24, EXPORT-01
  it("buildScheduleHtml_chartConnectionIncludesVisibleChild", () => {
    const TASK_A = "00000000-0000-4000-8000-0000000000f1";
    const TASK_B = "00000000-0000-4000-8000-0000000000f2";
    const id = TASK_A < TASK_B ? TASK_A : TASK_B;
    const peer = TASK_A < TASK_B ? TASK_B : TASK_A;
    const taskA: Task = {
      ...task,
      id: TASK_A,
      name: "左",
      start: "2026-04-01",
      end: "2026-04-03",
    };
    const taskB: Task = {
      ...task,
      id: TASK_B,
      name: "右",
      start: "2026-04-05",
      end: "2026-04-07",
    };
    const parent: SpeechBubble = {
      id: "00000000-0000-4000-8000-0000000000f3",
      target: { kind: "connection", id, peer },
      attach: { side: "right", ratio: 0.5 },
      dx: 24,
      dy: -36,
      width: 110,
      text: "弧の親",
    };
    const child: SpeechBubble = {
      id: "00000000-0000-4000-8000-0000000000f4",
      target: { kind: "bubble", id: parent.id },
      attach: { side: "top", ratio: 0.5 },
      dx: 4,
      dy: -12,
      width: 90,
      text: "弧の子HTML",
    };
    const exp = {
      ...input(),
      visibleRows: [
        { type: "task" as const, task: taskA, y: 0 },
        { type: "task" as const, task: taskB, y: 32 },
      ],
      connections: [
        { label: "関係", taskIds: [TASK_A, TASK_B] as [string, string] },
      ],
      bubbles: [parent, child],
    };
    const html = buildScheduleHtml(exp);
    const svg = buildScheduleSvg(exp);
    expect(html).toContain("弧の子HTML");
    expect(svg).toContain("弧の子HTML");
  });

  // feature: EDIT-24, EXPORT-01
  // spec: EXPORT-01-NO-CHROME
  it("buildScheduleHtml_chartConnectionOmitsHiddenChildAndHandle", () => {
    const TASK_A = "00000000-0000-4000-8000-0000000000f5";
    const TASK_B = "00000000-0000-4000-8000-0000000000f6";
    const id = TASK_A < TASK_B ? TASK_A : TASK_B;
    const peer = TASK_A < TASK_B ? TASK_B : TASK_A;
    const taskA: Task = {
      ...task,
      id: TASK_A,
      name: "左",
      start: "2026-04-01",
      end: "2026-04-03",
    };
    const taskB: Task = {
      ...task,
      id: TASK_B,
      name: "右",
      start: "2026-04-05",
      end: "2026-04-07",
    };
    const parent: SpeechBubble = {
      id: "00000000-0000-4000-8000-0000000000f7",
      target: { kind: "connection", id, peer },
      attach: { side: "right", ratio: 0.5 },
      dx: 24,
      dy: -36,
      width: 110,
      text: "弧畳み親",
    };
    const child: SpeechBubble = {
      id: "00000000-0000-4000-8000-0000000000f8",
      target: { kind: "bubble", id: parent.id },
      attach: { side: "top", ratio: 0.5 },
      dx: 0,
      dy: -10,
      width: 90,
      text: "隠れる弧の子",
    };
    const exp = {
      ...input(),
      visibleRows: [
        { type: "task" as const, task: taskA, y: 0 },
        { type: "task" as const, task: taskB, y: 32 },
      ],
      connections: [
        { label: "関係", taskIds: [TASK_A, TASK_B] as [string, string] },
      ],
      bubbles: [parent, child],
      collapsedBubbleIds: new Set([parent.id]),
    };
    const html = buildScheduleHtml(exp);
    expect(html).toContain("export-bubble-collapsed");
    expect(html).not.toContain("隠れる弧の子");
    expect(html).not.toContain("sidebar-bubble-retarget-handle");
  });

  // feature: EXPORT-01, EXPORT-02
  it("omits fieldValues from HTML and SVG export", () => {
    const marker = "追加項目の値は書き出さない";
    const taskWithFields: Task = {
      ...task,
      fieldValues: { demo_score: 42, demo_memo: marker },
    };
    const exp = {
      ...input(),
      visibleRows: [{ type: "task" as const, task: taskWithFields, y: 0 }],
    };
    const html = buildScheduleHtml(exp);
    const svg = buildScheduleSvg(exp);
    expect(html).not.toContain(marker);
    expect(html).not.toContain("demo_score");
    expect(svg).not.toContain(marker);
    expect(svg).not.toContain("demo_score");
  });

  const predecessorA = "00000000-0000-4000-8000-00000000000a";
  const predecessorB = "00000000-0000-4000-8000-00000000000b";

  function predecessorLinkExportInput(
    options: {
      predecessorEnd?: string;
      successorStart?: string;
      linkBroken?: boolean;
      visibleRows?: VisibleRow[];
    } = {},
  ): ScheduleExportInput {
    const predecessor: Task = {
      ...task,
      id: predecessorA,
      name: "先行",
      start: "2026-04-03",
      end: options.predecessorEnd ?? "2026-04-04",
      predecessors: [],
    };
    const successor: Task = {
      ...task,
      id: predecessorB,
      name: "後続",
      start: options.successorStart ?? "2026-04-09",
      end: "2026-04-11",
      predecessors: [predecessorA],
    };
    const visibleRows: VisibleRow[] =
      options.visibleRows ?? [
        { type: "task", task: predecessor, y: 12 },
        { type: "task", task: successor, y: 40 },
      ];
    return {
      title: "検証",
      tierLabel: "日表示",
      lineageName: null,
      visibleRows,
      milestones: [],
      milestoneBandLayout: layoutMilestoneBand(
        [],
        [],
        new Set(),
        22,
        11,
        11,
        26,
        "export",
      ),
      links: [
        {
          fromId: predecessorA,
          toId: predecessorB,
          broken: options.linkBroken ?? false,
        },
      ],
      timelineStart: new Date(Date.UTC(2026, 2, 26)),
      timelineEnd: new Date(Date.UTC(2026, 3, 20)),
      totalDays: 25,
      pxPerDay: 8,
      tier: "week",
      headerHeight: 40,
      rowHeight: 28,
      barHeight: 18,
      milestoneBandHeight: 0,
      milestoneLaneHeight: 26,
      milestoneDiamondSize: 11,
      milestoneFontSize: 11,
      labelScale: 1,
      today: "2026-04-02",
      memberCatalog: null,
      calendar: null,
      filterSummary: "ステータス: 進行中",
      colorScheme: "light",
      showLightningLine: false,
      milestoneGuideLineIds: new Set(),
    };
  }

  // feature: VIEW-08, EXPORT-01, EXPORT-02
  it("draws predecessor polyline in HTML and SVG with distinct row y", () => {
    const exp = predecessorLinkExportInput();
    const html = buildScheduleHtml(exp);
    const svg = buildScheduleSvg(exp);
    const points = 'points="80,66 92,66 92,94 112,94"';
    expect(html).toContain(points);
    expect(svg).toContain(points);
    expect(html).toContain('stroke="#8A94A6"');
    expect(html).toContain('stroke-width="1.25"');
    expect(html).toContain('marker-end="url(#arrow)"');
    expect(svg).toContain('stroke="#8A94A6"');
    expect(svg).toContain('stroke-width="1.25"');
    expect(svg).toContain('marker-end="url(#arrow)"');
  });

  // feature: VIEW-08, EXPORT-01, EXPORT-02
  it("draws broken predecessor polyline in HTML and SVG", () => {
    const exp = predecessorLinkExportInput({
      predecessorEnd: "2026-04-10",
      successorStart: "2026-04-09",
      linkBroken: true,
    });
    const html = buildScheduleHtml(exp);
    const svg = buildScheduleSvg(exp);
    const points =
      'points="128,66 136,66 136,79 102,79 102,94 112,94"';
    expect(html).toContain(points);
    expect(svg).toContain(points);
    expect(html).toContain('stroke="#C4351A"');
    expect(html).toContain('stroke-width="1.75"');
    expect(html).toContain('marker-end="url(#arrow-broken)"');
    expect(svg).toContain('stroke="#C4351A"');
    expect(svg).toContain('stroke-width="1.75"');
    expect(svg).toContain('marker-end="url(#arrow-broken)"');
  });

  // feature: VIEW-08, EXPORT-01, EXPORT-02
  it("omits predecessor polyline from HTML and SVG after showing it", () => {
    const shown = predecessorLinkExportInput();
    const points = 'points="80,66 92,66 92,94 112,94"';
    const htmlShown = buildScheduleHtml(shown);
    const svgShown = buildScheduleSvg(shown);
    expect(htmlShown).toContain(points);
    expect(svgShown).toContain(points);

    const predecessorOnly = shown.visibleRows.filter(
      (row) => row.type !== "task" || row.task.id !== predecessorB,
    );
    const hidden = predecessorLinkExportInput({
      visibleRows: predecessorOnly,
    });
    const htmlHidden = buildScheduleHtml(hidden);
    const svgHidden = buildScheduleSvg(hidden);
    expect(htmlHidden).not.toContain(points);
    expect(svgHidden).not.toContain(points);
  });

  // feature: VIEW-07, EXPORT-01, EXPORT-02
  it("draws lightning polyline in HTML and SVG when shown", () => {
    const html = buildScheduleHtml(input());
    const svg = buildScheduleSvg(input());
    expect(html).toContain('stroke-opacity="0.55"');
    expect(html).toContain('stroke-width="1.5"');
    expect(svg).toContain('stroke-opacity="0.55"');
    expect(svg).toContain('stroke-width="1.5"');
  });

  // feature: VIEW-07, EXPORT-01, EXPORT-02
  it("omits lightning polyline from HTML and SVG after showing it", () => {
    const shown = input();
    const htmlShown = buildScheduleHtml(shown);
    const svgShown = buildScheduleSvg(shown);
    expect(htmlShown).toContain('stroke-opacity="0.55"');
    expect(svgShown).toContain('stroke-opacity="0.55"');
    const hidden = { ...input(), showLightningLine: false };
    const htmlHidden = buildScheduleHtml(hidden);
    const svgHidden = buildScheduleSvg(hidden);
    expect(htmlHidden).not.toContain('stroke-opacity="0.55"');
    expect(svgHidden).not.toContain('stroke-opacity="0.55"');
  });
});

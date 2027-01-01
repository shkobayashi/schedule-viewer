import { describe, expect, it } from "vitest";
import { parseDate } from "../../../shared/date/dates";
import { paletteFor } from "../../../shared/design/palette";
import { BUILTIN_STATUS_ITEMS } from "../../../core/catalog/statusCatalog";
import type { Task } from "../../../core/schedule/types";
import type { VisibleRow } from "../../row/model/visibleRow";
import { renderHtmlLightning } from "./htmlLightning";

const stroke = paletteFor("light").chart.lightning;

const task: Task = {
  id: "00000000-0000-4000-8000-000000000001",
  name: "A",
  start: "2026-04-01",
  end: "2026-04-03",
  assigneeIds: [],
  status: "in-progress",
  progress: 0,
  confidence: "committed",
  predecessors: [],
  milestoneId: null,
  note: "",
};

function polylinePointPairs(svg: string): string[] {
  const match = svg.match(/points="([^"]+)"/);
  expect(match).not.toBeNull();
  return match![1].split(" ");
}

describe("renderHtmlLightning", () => {
  const todayDate = parseDate("2026-04-01");
  const dateToX = (d: Date) =>
    ((d.getTime() - todayDate.getTime()) / 86400000) * 10;

  // feature: VIEW-07
  // spec: VIEW-07-HTML-EMPTY
  it("returns empty when content height is not positive", () => {
    const rows: VisibleRow[] = [{ type: "task", task, y: 0 }];
    expect(
      renderHtmlLightning(rows, "2026-04-01", [], 24, 40, 0, dateToX, stroke),
    ).toBe("");
  });

  // feature: VIEW-07
  // spec: VIEW-07-HTML-Y
  it("places row fold at bodyTop plus row y plus half row height", () => {
    const rows: VisibleRow[] = [{ type: "task", task, y: 20 }];
    const svg = renderHtmlLightning(
      rows,
      "2026-04-01",
      [],
      24,
      40,
      200,
      dateToX,
      stroke,
    );
    const pairs = polylinePointPairs(svg);
    expect(pairs[1]).toBe("0,72");
  });

  // feature: VIEW-07
  // spec: VIEW-07-HTML-TRIAL
  it("includes explanation trial rows", () => {
    const trialRow: VisibleRow = {
      type: "task",
      task,
      y: 24,
      explanationTrial: { patternId: "trial-1", color: "#336699" },
    };
    const svg = renderHtmlLightning(
      [trialRow],
      "2026-04-01",
      [],
      24,
      40,
      200,
      dateToX,
      stroke,
    );
    const pairs = polylinePointPairs(svg);
    expect(pairs.length).toBe(3);
    expect(pairs[1]).toBe("0,76");
  });

  // feature: VIEW-07
  // spec: VIEW-07-HTML-NOT-STARTED-X
  it("uses start date x for html fold of not-started in-period row", () => {
    const dateToX = (d: Date) =>
      ((d.getTime() - parseDate("2026-04-01").getTime()) / 86400000) * 10;
    const notStartedTask: Task = { ...task, status: "not-started" };
    const rows: VisibleRow[] = [
      { type: "task", task: notStartedTask, y: 20 },
    ];
    const svg = renderHtmlLightning(
      rows,
      "2026-04-02",
      BUILTIN_STATUS_ITEMS,
      24,
      40,
      200,
      dateToX,
      stroke,
    );
    const pairs = polylinePointPairs(svg);
    expect(pairs[1]).toBe("0,72");
  });

  // feature: VIEW-07
  // spec: VIEW-07-HTML-STROKE
  it("draws html polyline with lightning stroke width and opacity", () => {
    const rows: VisibleRow[] = [{ type: "task", task, y: 20 }];
    const svg = renderHtmlLightning(
      rows,
      "2026-04-02",
      BUILTIN_STATUS_ITEMS,
      24,
      40,
      200,
      dateToX,
      stroke,
    );
    expect(svg).toContain('stroke="#E07B20"');
    expect(svg).toContain('stroke-width="1.5"');
    expect(svg).toContain('stroke-opacity="0.55"');
  });
});

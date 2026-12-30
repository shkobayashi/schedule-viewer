import { describe, expect, it } from "vitest";
import { parseDate } from "../../../model/dates";
import { paletteFor } from "../../../model/palette";
import type { Task, VisibleRow } from "../../../model/types";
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
  it("returns empty when content height is not positive", () => {
    const rows: VisibleRow[] = [{ type: "task", task, y: 0 }];
    expect(
      renderHtmlLightning(rows, "2026-04-01", [], 24, 40, 0, dateToX, stroke),
    ).toBe("");
  });

  // feature: VIEW-07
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
});
import { describe, expect, it } from "vitest";
import { parseDate } from "../../../shared/date/dates";
import { DAY_MS } from "../../../shared/date/utcDays";
import { paletteFor } from "../../../shared/design/palette";
import { renderSummaryBarSvg } from "./htmlSummaryBar";

describe("renderSummaryBarSvg", () => {
  // feature: VIEW-03
  // spec: VIEW-03-HTML-SPLIT-SVG
  it("draws covered rects one gap line and both caps", () => {
    const origin = parseDate("2026-01-01").getTime();
    const dateToX = (date: Date) => ((date.getTime() - origin) / DAY_MS) * 10;
    const { chart } = paletteFor("light");
    const svg = renderSummaryBarSvg(
      {
        start: "2026-01-01",
        end: "2026-01-04",
        covered: [
          { start: "2026-01-01", end: "2026-01-01" },
          { start: "2026-01-03", end: "2026-01-04" },
        ],
      },
      10,
      32,
      16,
      dateToX,
      chart.summaryCovered,
      chart.summaryGap,
    );
    expect(svg).toContain(
      `<rect x="0" y="23" width="10" height="6" fill="${chart.summaryCovered}"/>`,
    );
    expect(svg).toContain(
      `<rect x="20" y="23" width="20" height="6" fill="${chart.summaryCovered}"/>`,
    );
    expect(svg).toContain(
      `<line x1="0" y1="26" x2="20" y2="26" stroke="${chart.summaryGap}" stroke-width="1" stroke-dasharray="4 3"/>`,
    );
    expect(svg).toContain(
      `<polygon points="0,29 5,34 0,34" fill="${chart.summaryCovered}"/>`,
    );
    expect(svg).toContain(
      `<polygon points="40,29 35,34 40,34" fill="${chart.summaryCovered}"/>`,
    );
  });
});
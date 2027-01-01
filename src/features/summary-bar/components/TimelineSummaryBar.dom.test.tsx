// @vitest-environment jsdom
import { render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { parseDate } from "../../../shared/date/dates";
import { paletteFor } from "../../../shared/design/palette";
import { createReactKonvaDomMock } from "../../../test-support/reactKonvaDomMock";
import type { KonvaMockDomElement } from "../../../test-support/reactKonvaDomMockNodes";
import { DAY_MS } from "../../../shared/date/utcDays";
import type { SummarySpan } from "../model/summary";
import { TimelineSummaryBar } from "./TimelineSummaryBar";

vi.mock("react-konva", async () => {
  const { createReactKonvaDomMock: createMock } = await import(
    "../../../test-support/reactKonvaDomMock"
  );
  return createMock();
});

const chart = paletteFor("light").chart;

const origin = parseDate("2026-01-01").getTime();
const dateToX = (date: Date) => ((date.getTime() - origin) / DAY_MS) * 10;

function renderSummaryBar(summary: SummarySpan) {
  const { Stage, Layer } = createReactKonvaDomMock();
  return render(
    <Stage>
      <Layer>
        <TimelineSummaryBar
          summary={summary}
          y={10}
          rowHeight={32}
          barHeight={16}
          dateToX={dateToX}
          chart={chart}
        />
      </Layer>
    </Stage>,
  );
}

function summaryGroupWrap(container: HTMLElement): KonvaMockDomElement {
  const layer = container.querySelector('[data-konva-node="Layer"]');
  expect(layer).not.toBeNull();
  const groups = layer!.querySelectorAll(':scope > [data-konva-node="Group"]');
  expect(groups).toHaveLength(1);
  return groups[0] as KonvaMockDomElement;
}

describe("TimelineSummaryBar (DOM)", () => {
  // feature: VIEW-03
  // spec: VIEW-03-DRAW-SPLIT
  it("draws two covered rects one dashed gap and two caps for a split summary", () => {
    const { container } = renderSummaryBar({
      start: "2026-01-01",
      end: "2026-01-04",
      covered: [
        { start: "2026-01-01", end: "2026-01-01" },
        { start: "2026-01-03", end: "2026-01-04" },
      ],
    });

    const wrap = summaryGroupWrap(container);
    const groupNode = wrap.konvaMockNode;
    expect(groupNode).toBeDefined();
    expect(groupNode!.x()).toBe(0);

    const rects = wrap.querySelectorAll('[data-konva-node="Rect"]');
    expect(rects).toHaveLength(2);
    const firstRect = rects[0] as KonvaMockDomElement;
    expect(firstRect.konvaMockNode!.x()).toBe(0);
    expect(firstRect).toHaveAttribute("data-konva-width", "10");
    const secondRect = rects[1] as KonvaMockDomElement;
    expect(secondRect.konvaMockNode!.x()).toBe(20);
    expect(secondRect).toHaveAttribute("data-konva-width", "20");

    const lines = wrap.querySelectorAll('[data-konva-node="Line"]');
    expect(lines).toHaveLength(3);
    const dashedGapLines = [...lines].filter(
      (node) =>
        node.getAttribute("data-konva-dash") === JSON.stringify([4, 3]),
    );
    expect(dashedGapLines).toHaveLength(1);

    expect(wrap).not.toHaveAttribute("data-konva-draggable", "true");
    expect(wrap.querySelectorAll('[data-konva-draggable="true"]')).toHaveLength(
      0,
    );
  });

  // feature: VIEW-03
  // spec: VIEW-03-DRAW-CONTINUOUS
  it("draws one covered rect and two caps without a dashed gap when spans are continuous", () => {
    const { container } = renderSummaryBar({
      start: "2026-01-01",
      end: "2026-01-02",
      covered: [{ start: "2026-01-01", end: "2026-01-02" }],
    });

    const wrap = summaryGroupWrap(container);
    const groupNode = wrap.konvaMockNode;
    expect(groupNode).toBeDefined();
    expect(groupNode!.x()).toBe(0);

    const rects = wrap.querySelectorAll('[data-konva-node="Rect"]');
    expect(rects).toHaveLength(1);
    const rect = rects[0] as KonvaMockDomElement;
    expect(rect.konvaMockNode!.x()).toBe(0);
    expect(rect).toHaveAttribute("data-konva-width", "20");

    const lines = wrap.querySelectorAll('[data-konva-node="Line"]');
    expect(lines).toHaveLength(2);
    const dashedLines = [...lines].filter((node) =>
      node.hasAttribute("data-konva-dash"),
    );
    expect(dashedLines).toHaveLength(0);
  });
});
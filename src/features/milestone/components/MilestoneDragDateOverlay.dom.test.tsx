import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { ChartPalette } from "../../../model/palette";
import { layoutMilestoneDateChip } from "../model/milestoneDateChip";
import {
  MilestoneDragDateOverlay,
  type MilestoneDragDatePreview,
} from "./MilestoneDragDateOverlay";

const chart: ChartPalette = {
  dragDateFill: "#FFFFFF",
  dragDateStroke: "#cccccc",
  textPrimary: "#111111",
} as ChartPalette;

const overlayMetrics = {
  bandTopPx: 48,
  chartWidth: 800,
  pxPerDay: 10,
  dateFontSize: 11,
  datePadX: 4,
  datePadY: 2,
  dateGap: 4,
  chart,
};

function basePreview(
  overrides: Partial<MilestoneDragDatePreview>,
): MilestoneDragDatePreview {
  return {
    id: "m1",
    originIsoDate: "2026-05-01",
    originX: 100,
    currentX: 114,
    diamondY: 16,
    diamondSize: 12,
    ...overrides,
  };
}

function renderDragOverlay(preview: MilestoneDragDatePreview | null) {
  const { container } = render(
    <MilestoneDragDateOverlay preview={preview} {...overlayMetrics} />,
  );
  return container;
}

describe("MilestoneDragDateOverlay", () => {
  it("places the drag date chip centered above the diamond", () => {
    const diamondX = 114;
    const diamondY = 16;
    const diamondSize = 12;
    const preview = basePreview({ currentX: diamondX, diamondY, diamondSize });
    const { bandTopPx, chartWidth, dateFontSize, datePadX, datePadY, dateGap } =
      overlayMetrics;
    const container = renderDragOverlay(preview);
    const chip = container.querySelector(
      '[data-milestone-date-chip="drag"]',
    ) as HTMLElement;
    expect(chip).not.toBeNull();
    const dateText = "5/2";
    const layout = layoutMilestoneDateChip({
      dateText,
      fontSize: dateFontSize,
      padX: datePadX,
      padY: datePadY,
      gap: dateGap,
      chartWidth,
      diamondX,
      diamondY,
      diamondSize,
    });
    expect(chip.style.left).toBe(`${layout.leftPx}px`);
    expect(chip.style.top).toBe(`${bandTopPx + layout.topPx}px`);
  });

  it("shows the drag date chip after horizontal movement", () => {
    const container = renderDragOverlay(
      basePreview({ currentX: 114 }),
    );
    const chip = container.querySelector('[data-milestone-date-chip="drag"]');
    expect(chip).not.toBeNull();
    expect(screen.getByText("5/2")).toBeInTheDocument();
  });

  it("hides the drag date chip when preview is null", () => {
    const container = renderDragOverlay(null);
    expect(
      container.querySelector('[data-milestone-date-chip="drag"]'),
    ).toBeNull();
    expect(container.querySelector(".milestone-date-chip")).toBeNull();
  });

  it("updates the drag date chip text from the rounded preview date", () => {
    const preview14 = basePreview({ currentX: 114 });
    const preview15 = basePreview({ currentX: 115 });

    const { rerender } = render(
      <MilestoneDragDateOverlay preview={preview14} {...overlayMetrics} />,
    );
    expect(screen.getByText("5/2")).toBeInTheDocument();

    rerender(
      <MilestoneDragDateOverlay preview={preview15} {...overlayMetrics} />,
    );
    expect(screen.getByText("5/3")).toBeInTheDocument();
    expect(screen.queryByText("5/2")).toBeNull();
  });
});
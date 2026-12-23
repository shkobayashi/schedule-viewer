import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { ChartPalette } from "../../../model/palette";
import type { ResolvedMilestoneHover } from "../model/milestoneHoverLabel";
import { MilestoneHoverOverlay } from "./MilestoneHoverOverlay";

const chart: ChartPalette = {
  dragDateFill: "#FFFFFF",
  dragDateStroke: "#cccccc",
  textPrimary: "#111111",
  milestoneDiamond: "#2244aa",
} as ChartPalette;

const overlayMetrics = {
  bandTopPx: 48,
  chartWidth: 800,
  fontSize: 11,
  dateFontSize: 11,
  datePadX: 4,
  datePadY: 2,
  dateGap: 4,
  chart,
  bandBackground: "#f0f0f0",
};

function baseHover(
  overrides: Partial<ResolvedMilestoneHover>,
): ResolvedMilestoneHover {
  return {
    id: "m1",
    fullName: "MS",
    labelX: 73,
    labelTopY: 9,
    dateIso: "2026-05-01",
    dateText: "5/1",
    truncated: false,
    displayName: "MS",
    diamondX: 60,
    diamondY: 16,
    diamondSize: 12,
    nameLeftPx: 73,
    nameWidthPx: 20,
    nameTopPx: 9,
    nameHeightPx: 11,
    ...overrides,
  };
}

function renderOverlay(hover: ResolvedMilestoneHover | null) {
  const { container } = render(
    <MilestoneHoverOverlay hover={hover} {...overlayMetrics} />,
  );
  return container;
}

describe("MilestoneHoverOverlay", () => {
  it("shows only the date chip for a short name", () => {
    const container = renderOverlay(
      baseHover({
        fullName: "MS",
        displayName: "MS",
        truncated: false,
        dateText: "5/1",
      }),
    );
    expect(container.querySelector(".milestone-hover-overlay")).toBeNull();
    expect(
      container.querySelector('[data-milestone-date-chip="hover"]'),
    ).not.toBeNull();
    expect(screen.getByText("5/1")).toBeInTheDocument();
  });

  it("shows only the date chip for an empty name", () => {
    const container = renderOverlay(
      baseHover({
        fullName: "",
        displayName: "",
        truncated: false,
        dateText: "5/1",
        nameWidthPx: 0,
      }),
    );
    expect(container.querySelector(".milestone-hover-overlay")).toBeNull();
    expect(screen.getByText("5/1")).toBeInTheDocument();
  });

  it("shows the full name and the date chip for a truncated name", () => {
    const longName = "Very long milestone name that truncates on the band";
    const container = renderOverlay(
      baseHover({
        fullName: longName,
        displayName: "Very long mi…",
        truncated: true,
        dateText: "5/1",
      }),
    );
    expect(container.querySelector(".milestone-hover-overlay")).not.toBeNull();
    expect(screen.getByText(longName)).toBeInTheDocument();
    expect(screen.getByText("5/1")).toBeInTheDocument();
  });

  it("hides the overlay when hover is null", () => {
    const container = renderOverlay(null);
    expect(container.querySelector(".milestone-hover-overlay")).toBeNull();
    expect(container.querySelector(".milestone-date-chip")).toBeNull();
  });
});
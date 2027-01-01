import { describe, expect, it } from "vitest";
import {
  SIDEBAR_WIDTH_DEFAULT,
  SIDEBAR_WIDTH_MIN,
  adjustSidebarWidth,
  appliedSidebarWidth,
  nudgeSidebarWidth,
  parseSidebarWidth,
  resizeSidebarWidth,
} from "./sidebarWidth";

describe("parseSidebarWidth", () => {
  it("uses 260 when nothing is stored", () => {
    expect(parseSidebarWidth(null)).toBe(SIDEBAR_WIDTH_DEFAULT);
    expect(parseSidebarWidth("")).toBe(SIDEBAR_WIDTH_DEFAULT);
    expect(parseSidebarWidth("  ")).toBe(SIDEBAR_WIDTH_DEFAULT);
  });

  // feature: NAV-06
  it("rejects values that are not numbers", () => {
    expect(parseSidebarWidth("oops")).toBe(SIDEBAR_WIDTH_DEFAULT);
    expect(parseSidebarWidth("NaN")).toBe(SIDEBAR_WIDTH_DEFAULT);
  });

  // feature: NAV-06
  it("clamps stored widths below 140", () => {
    expect(parseSidebarWidth("100")).toBe(SIDEBAR_WIDTH_MIN);
    expect(parseSidebarWidth("-20")).toBe(SIDEBAR_WIDTH_MIN);
  });

  // feature: NAV-06
  it("rounds to the nearest pixel", () => {
    expect(parseSidebarWidth("250.6")).toBe(251);
    expect(parseSidebarWidth("250.4")).toBe(250);
  });
});

describe("appliedSidebarWidth", () => {
  // feature: NAV-06
  it("keeps the preferred width when the chart still fits", () => {
    expect(appliedSidebarWidth(240, 800, 1)).toBe(240);
    expect(appliedSidebarWidth(190, 800, 1.5)).toBe(190);
  });

  // feature: NAV-06
  it("shrinks only the applied width when the window is tight", () => {
    expect(appliedSidebarWidth(300, 400, 1)).toBe(200);
    expect(appliedSidebarWidth(190, 400, 2)).toBe(100);
  });

  // feature: NAV-06
  it("returns the preferred width before the main area is measured", () => {
    expect(appliedSidebarWidth(240, 0, 1)).toBe(240);
    expect(appliedSidebarWidth(100, 0, 1)).toBe(SIDEBAR_WIDTH_MIN);
  });
});

describe("resizeSidebarWidth", () => {
  // feature: NAV-06
  it("stays inside the minimum and the chart floor", () => {
    expect(resizeSidebarWidth(100, 800, 1)).toBe(SIDEBAR_WIDTH_MIN);
    expect(resizeSidebarWidth(700, 500, 1)).toBe(300);
    expect(resizeSidebarWidth(250.2, 800, 1)).toBe(250);
  });

  // feature: NAV-06
  it("does not replace the preferred width when the minimum cannot fit", () => {
    expect(resizeSidebarWidth(220, 300, 1)).toBe(220);
  });
});

describe("adjustSidebarWidth", () => {
  // feature: NAV-06
  it("shrinks from the requested width", () => {
    expect(adjustSidebarWidth(300, 180, 400, 1)).toBe(180);
  });

  // feature: NAV-06
  it("keeps the preferred width when a drag cannot move the edge", () => {
    expect(adjustSidebarWidth(300, 250, 400, 1)).toBe(300);
    expect(adjustSidebarWidth(190, 100, 400, 2)).toBe(190);
  });
});

describe("nudgeSidebarWidth", () => {
  // feature: NAV-06
  it("shrinks from the visible width", () => {
    expect(nudgeSidebarWidth(300, -8, 400, 1)).toBe(192);
  });

  // feature: NAV-06
  it("grows from the visible width when the chart has room", () => {
    expect(nudgeSidebarWidth(180, 8, 800, 1)).toBe(188);
  });

  // feature: NAV-06
  it("keeps the preferred width when a key cannot move the edge", () => {
    expect(nudgeSidebarWidth(300, 8, 400, 1)).toBe(300);
    expect(nudgeSidebarWidth(190, -8, 400, 2)).toBe(190);
  });
});

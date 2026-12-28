import { describe, expect, it } from "vitest";
import { contrastRatio } from "./contrast";
import { paletteFor } from "./palette";

describe("palette contrast", () => {
  it("meets text contrast on primary and danger buttons", () => {
    const light = paletteFor("light").css;
    const dark = paletteFor("dark").css;
    expect(contrastRatio(light.onAccent, light.accent)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(light.dangerOn, light.danger)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(dark.onAccent, dark.accent)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(dark.dangerOn, dark.danger)).toBeGreaterThanOrEqual(4.5);
  });

  it("meets text contrast for danger labels on surfaces", () => {
    const dark = paletteFor("dark").css;
    expect(contrastRatio(dark.dangerText, dark.panel)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(dark.dangerText, dark.surface)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(dark.dangerText, dark.bg)).toBeGreaterThanOrEqual(4.5);
  });

  // feature: VIEW-02
  it("meets text contrast for bar labels", () => {
    const light = paletteFor("light").chart;
    const dark = paletteFor("dark").chart;
    expect(
      contrastRatio(light.barLabelMuted, light.statusNotStarted.bg),
    ).toBeGreaterThanOrEqual(4.5);
    expect(
      contrastRatio(light.barLabelMuted, light.statusInProgress.bg),
    ).toBeGreaterThanOrEqual(4.5);
    expect(
      contrastRatio(light.barLabelOnFill, light.statusDone.bg),
    ).toBeGreaterThanOrEqual(4.5);
    expect(
      contrastRatio(dark.barLabelMuted, dark.statusNotStarted.bg),
    ).toBeGreaterThanOrEqual(4.5);
    expect(
      contrastRatio(dark.barLabelOnFill, dark.statusDone.bg),
    ).toBeGreaterThanOrEqual(4.5);
  });

  it("meets non-text contrast for light not-started bars", () => {
    const chart = paletteFor("light").chart;
    expect(contrastRatio(chart.statusNotStarted.border, chart.exportBg)).toBeGreaterThanOrEqual(
      3,
    );
    expect(
      contrastRatio(chart.statusNotStarted.border, chart.nonWorking),
    ).toBeGreaterThanOrEqual(3);
  });

  // feature: VIEW-15
  it("meets contrast for connection arcs", () => {
    const light = paletteFor("light").chart;
    const dark = paletteFor("dark").chart;
    expect(contrastRatio(light.connectionArc, light.exportBg)).toBeGreaterThanOrEqual(3);
    expect(contrastRatio(light.connectionArc, light.nonWorking)).toBeGreaterThanOrEqual(3);
    expect(contrastRatio(light.connectionArcLabel, light.exportBg)).toBeGreaterThanOrEqual(4.5);
    expect(
      contrastRatio(light.connectionArcHalo, light.statusDone.bg),
    ).toBeGreaterThanOrEqual(3);
    expect(contrastRatio(dark.connectionArc, dark.exportBg)).toBeGreaterThanOrEqual(3);
    expect(contrastRatio(dark.connectionArc, dark.nonWorking)).toBeGreaterThanOrEqual(3);
    expect(contrastRatio(dark.connectionArcLabel, dark.exportBg)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(dark.connectionArcHalo, dark.statusDone.bg)).toBeGreaterThanOrEqual(3);
  });

  // feature: EDIT-24
  it("meets non-text contrast for speech bubble borders", () => {
    const light = paletteFor("light").css;
    const dark = paletteFor("dark").css;
    const darkChart = paletteFor("dark").chart;
    expect(light.speechBubbleBorder).toBe("#3f3f46");
    expect(dark.speechBubbleBorder).toBe("#8a94a6");
    expect(light.border).toBe("#3f3f46");
    expect(dark.border).toBe("#3d4049");
    expect(contrastRatio(dark.speechBubbleBorder, dark.surface)).toBeGreaterThanOrEqual(3);
    expect(contrastRatio(dark.speechBubbleBorder, dark.bg)).toBeGreaterThanOrEqual(3);
    expect(contrastRatio(dark.speechBubbleBorder, dark.panel)).toBeGreaterThanOrEqual(3);
    expect(contrastRatio(dark.speechBubbleBorder, darkChart.exportBg)).toBeGreaterThanOrEqual(3);
    expect(contrastRatio(dark.speechBubbleBorder, dark.milestoneBand)).toBeGreaterThanOrEqual(3);
    expect(contrastRatio(dark.speechBubbleBorder, darkChart.groupRow)).toBeGreaterThanOrEqual(3);
    expect(contrastRatio(light.speechBubbleBorder, light.surface)).toBeGreaterThanOrEqual(3);
    expect(contrastRatio(light.speechBubbleBorder, light.bg)).toBeGreaterThanOrEqual(3);
    expect(contrastRatio("#3d4049", dark.surface)).toBeLessThan(3);
    expect(contrastRatio("#3d4049", paletteFor("dark").css.surface)).toBeLessThan(3);
  });
});

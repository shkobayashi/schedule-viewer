import { describe, expect, it } from "vitest";
import { hatchPatternMarkup, hatchStripeColor } from "./hatch";

describe("hatchStripeColor", () => {
  // feature: VIEW-12
  it("returns hatch stripe colors for builtin status fills in light and dark", () => {
    expect(hatchStripeColor("#E2E6ED", "light")).toBe("#b0b3b9");
    expect(hatchStripeColor("#DEE3FB", "light")).toBe("#adb1c4");
    expect(hatchStripeColor("#247A55", "light")).toBe("#1c5f42");
    expect(hatchStripeColor("#454b5c", "dark")).toBe("#6e7380");
    expect(hatchStripeColor("#2e3344", "dark")).toBe("#5c606d");
    expect(hatchStripeColor("#3d9a72", "dark")).toBe("#68b091");

    expect(hatchStripeColor("#E2E6ED", "light")).not.toBe("#838589");
    expect(hatchStripeColor("#DEE3FB", "light")).not.toBe("#818492");
    expect(hatchStripeColor("#247A55", "light")).not.toBe("#154731");
    expect(hatchStripeColor("#454b5c", "dark")).not.toBe("#9397a0");
    expect(hatchStripeColor("#2e3344", "dark")).not.toBe("#868993");
    expect(hatchStripeColor("#3d9a72", "dark")).not.toBe("#8ec4ad");
  });

  // feature: VIEW-12
  it("keeps hatch fallback colors when the fill is not hex", () => {
    expect(hatchStripeColor("not-a-color", "light")).toBe("#5c6578");
    expect(hatchStripeColor("not-a-color", "dark")).toBe("#e6e8ee");
  });
});

describe("hatchPatternMarkup", () => {
  // feature: VIEW-12, EXPORT-01
  it("pattern markup uses the light in-progress hatch stroke", () => {
    const lightInProgress = hatchPatternMarkup("#DEE3FB", "light");
    expect(lightInProgress).toContain('stroke="#adb1c4"');
    expect(lightInProgress).not.toContain('stroke="#818492"');
    expect(lightInProgress).toContain('width="8"');
    expect(lightInProgress).toContain('stroke-width="1.5"');

    const darkInProgress = hatchPatternMarkup("#2e3344", "dark");
    expect(darkInProgress).toContain('stroke="#5c606d"');
  });
});
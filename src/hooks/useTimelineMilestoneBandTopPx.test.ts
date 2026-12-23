// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { measureTimelineMilestoneBandTopPx } from "./useTimelineMilestoneBandTopPx";

describe("measureTimelineMilestoneBandTopPx", () => {
  it("uses the milestone band host offsetTop, not the Konva header layout height", () => {
    const timeline = document.createElement("div");
    timeline.className = "timeline";

    const header = document.createElement("div");
    header.className = "timeline-header";
    Object.defineProperty(header, "offsetHeight", { value: 40, configurable: true });
    timeline.appendChild(header);

    const host = document.createElement("div");
    host.className = "timeline-milestone-band-host";
    Object.defineProperty(host, "offsetTop", { value: 40, configurable: true });
    timeline.appendChild(host);

    document.body.appendChild(timeline);
    expect(measureTimelineMilestoneBandTopPx(timeline, 48)).toBe(40);
    document.body.removeChild(timeline);
  });

  it("falls back to the rendered header height when the band host is absent", () => {
    const timeline = document.createElement("div");
    timeline.className = "timeline";

    const header = document.createElement("div");
    header.className = "timeline-header";
    Object.defineProperty(header, "offsetHeight", { value: 40, configurable: true });
    timeline.appendChild(header);

    document.body.appendChild(timeline);
    expect(measureTimelineMilestoneBandTopPx(timeline, 48)).toBe(40);
    document.body.removeChild(timeline);
  });
});
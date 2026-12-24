import { describe, expect, it } from "vitest";
import {
  CHART_LAYER_BAND,
  CHART_LAYER_BAND_HOVER,
  CHART_LAYER_BODY,
  CHART_LAYER_CHART_BUBBLES,
  CHART_LAYER_EXPLAIN_BALLOONS,
  CHART_LAYER_HEADER,
  CHART_LAYER_ORDER,
  CHART_LAYER_Z_INDEX_BAND_HOVER,
  CHART_LAYER_Z_INDEX_CHART_BUBBLES,
  CHART_LAYER_Z_INDEX_EXPLAIN_BALLOONS,
} from "./chartLayers";

describe("chartLayers", () => {
  it("lists chart layers from header through explain balloons", () => {
    expect(CHART_LAYER_ORDER).toEqual([
      CHART_LAYER_HEADER,
      CHART_LAYER_BAND,
      CHART_LAYER_BODY,
      CHART_LAYER_CHART_BUBBLES,
      CHART_LAYER_BAND_HOVER,
      CHART_LAYER_EXPLAIN_BALLOONS,
    ]);
    expect(CHART_LAYER_HEADER).toBe("layer-header");
    expect(CHART_LAYER_BAND).toBe("layer-band");
    expect(CHART_LAYER_BODY).toBe("layer-body");
    expect(CHART_LAYER_CHART_BUBBLES).toBe("layer-chart-bubbles");
    expect(CHART_LAYER_BAND_HOVER).toBe("layer-band-hover");
    expect(CHART_LAYER_EXPLAIN_BALLOONS).toBe("layer-explain-balloons");
  });

  it("keeps explain balloons above chart bubbles and band hover", () => {
    expect(CHART_LAYER_Z_INDEX_EXPLAIN_BALLOONS).toBe(6);
    expect(CHART_LAYER_Z_INDEX_CHART_BUBBLES).toBe(4);
    expect(CHART_LAYER_Z_INDEX_BAND_HOVER).toBe(4);
  });
});
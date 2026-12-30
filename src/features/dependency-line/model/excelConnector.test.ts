import { describe, expect, it } from "vitest";
import {
  excelConnectorBentAdj1,
  excelConnectorDescriptor,
  excelConnectorStraight,
  excelConnectorStrokeRgb,
} from "./excelConnector";

describe("excelConnector", () => {
  // feature: EXPORT-05
  // spec: EXPORT-05-CONNECTOR-STRAIGHT
  it("uses straight connector on the same row", () => {
    expect(excelConnectorStraight(true)).toBe(true);
    expect(excelConnectorStraight(false)).toBe(false);
  });

  // feature: EXPORT-05
  // spec: EXPORT-05-CONNECTOR-COLOR
  it("picks stroke color from broken flag only", () => {
    expect(excelConnectorStrokeRgb(false)).toBe("8A94A6");
    expect(excelConnectorStrokeRgb(true)).toBe("C4351A");
  });

  // feature: EXPORT-05
  // spec: EXPORT-05-CONNECTOR-ELBOW-12
  it("places bent elbow 12px from the predecessor when the gap is wide enough", () => {
    expect(excelConnectorBentAdj1(100, 200)).toBe(12_000);
  });

  // feature: EXPORT-05
  // spec: EXPORT-05-CONNECTOR-ELBOW-MID
  it("places bent elbow at the midpoint when the gap is narrower than 12px", () => {
    expect(excelConnectorBentAdj1(100, 105)).toBe(50_000);
  });

  // feature: EXPORT-05
  // spec: EXPORT-05-CONNECTOR-DESC-STRAIGHT
  it("descriptor uses straight geometry on the same row", () => {
    const d = excelConnectorDescriptor(false, true, 100, 200);
    expect(d.straight).toBe(true);
    expect(d.bentAdj1).toBe(50_000);
    expect(d.strokeRgb).toBe("8A94A6");
    expect(d.broken).toBe(false);
  });

  // feature: EXPORT-05
  // spec: EXPORT-05-CONNECTOR-DESC-BENT
  it("descriptor uses bent geometry across rows", () => {
    const d = excelConnectorDescriptor(true, false, 100, 200);
    expect(d.straight).toBe(false);
    expect(d.bentAdj1).toBe(12_000);
    expect(d.strokeRgb).toBe("C4351A");
    expect(d.broken).toBe(true);
  });
});

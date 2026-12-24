import { describe, expect, it } from "vitest";
import type {
  ChartContentPoint,
  ChartStagePoint,
  ChartViewportPoint,
  ClientPoint,
  KonvaAbsolutePoint,
} from "./chartCoordinates";

describe("chartCoordinates", () => {
  it("names the five chart coordinate spaces", () => {
    const content: ChartContentPoint = { x: 1, y: 2 };
    const viewport: ChartViewportPoint = { x: 3, y: 4 };
    const stage: ChartStagePoint = { x: 5, y: 6 };
    const konvaAbsolute: KonvaAbsolutePoint = { x: 7, y: 8 };
    const client: ClientPoint = { x: 9, y: 10 };

    expect(content).toEqual({ x: 1, y: 2 });
    expect(viewport).toEqual({ x: 3, y: 4 });
    expect(stage).toEqual({ x: 5, y: 6 });
    expect(konvaAbsolute).toEqual({ x: 7, y: 8 });
    expect(client).toEqual({ x: 9, y: 10 });
  });
});
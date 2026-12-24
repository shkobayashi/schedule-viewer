import { describe, expect, it } from "vitest";
import {
  clientOffsetInRect,
  clientPointInRect,
  clientToStage,
  stageToClient,
} from "./chartClientMap";

const stageRect = { left: 10, top: 20, right: 110, bottom: 220 };

describe("chartClientMap", () => {
  it("maps client coordinates into the stage with clientToStage", () => {
    expect(clientToStage(15, 25, stageRect)).toEqual({ x: 5, y: 5 });
  });

  it("maps stage coordinates back to client with stageToClient", () => {
    expect(stageToClient(5, 5, stageRect)).toEqual({ x: 15, y: 25 });
  });

  it("round-trips client and stage through the stage rect", () => {
    const stage = clientToStage(15, 25, stageRect);
    expect(stageToClient(stage.x, stage.y, stageRect)).toEqual({ x: 15, y: 25 });
  });

  it("matches clientOffsetInRect to clientToStage", () => {
    expect(clientOffsetInRect(15, 25, stageRect)).toEqual(
      clientToStage(15, 25, stageRect),
    );
  });

  it("detects points inside and outside the client rect", () => {
    expect(clientPointInRect(10, 20, stageRect)).toBe(true);
    expect(clientPointInRect(110, 220, stageRect)).toBe(true);
    expect(clientPointInRect(9, 25, stageRect)).toBe(false);
  });

  it("treats each client rect edge as inside", () => {
    expect(clientPointInRect(10, 120, stageRect)).toBe(true);
    expect(clientPointInRect(60, 20, stageRect)).toBe(true);
    expect(clientPointInRect(60, 220, stageRect)).toBe(true);
    expect(clientPointInRect(110, 120, stageRect)).toBe(true);
  });

  it("treats points just outside each client rect edge as outside", () => {
    expect(clientPointInRect(9, 120, stageRect)).toBe(false);
    expect(clientPointInRect(60, 19, stageRect)).toBe(false);
    expect(clientPointInRect(60, 221, stageRect)).toBe(false);
    expect(clientPointInRect(111, 120, stageRect)).toBe(false);
  });
});
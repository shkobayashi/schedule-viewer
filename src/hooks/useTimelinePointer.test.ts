import { describe, expect, it } from "vitest";
import {
  clientOffsetInRect,
  clientToStage,
} from "../shared/chart-space/model/chartClientMap";
import {
  clientRect,
  clientX,
  clientY,
  stageX,
  stageY,
} from "../shared/chart-space/chartSpaceFixture";

describe("useTimelinePointer", () => {
  it("maps band pointer through clientToStage to the shared fixture stage point", () => {
    const bandLocal = clientToStage(clientX, clientY, clientRect);
    expect(bandLocal).toEqual({ x: stageX, y: stageY });
    expect(bandLocal).toEqual(
      clientOffsetInRect(clientX, clientY, clientRect),
    );
  });
});
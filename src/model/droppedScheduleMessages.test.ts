import { describe, expect, it } from "vitest";
import { DROP_SCHEDULE_INVALID_SELECTION } from "./droppedScheduleMessages";

describe("droppedScheduleMessages", () => {
  it("uses drop wording when more than one schedule json path is dropped", () => {
    expect(DROP_SCHEDULE_INVALID_SELECTION).toBe(
      "スケジュールの JSON は、1つだけドロップしてください。",
    );
  });
});
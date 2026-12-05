import { describe, expect, it } from "vitest";
import { requestChartLink } from "./chartLinkMode";

const TASK_A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const TASK_B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

describe("requestChartLink", () => {
  it("no-ops when idle without a selected task", () => {
    expect(
      requestChartLink(
        { linkSourceId: null, linkKind: null },
        "predecessor",
        null,
      ),
    ).toEqual({ linkSourceId: null, linkKind: null, linkError: null });
  });

  it("enters predecessor mode from idle", () => {
    expect(
      requestChartLink(
        { linkSourceId: null, linkKind: null },
        "predecessor",
        TASK_A,
      ),
    ).toEqual({
      linkSourceId: TASK_A,
      linkKind: "predecessor",
      linkError: null,
    });
  });

  it("exits when the same kind is already active", () => {
    expect(
      requestChartLink(
        { linkSourceId: TASK_A, linkKind: "predecessor" },
        "predecessor",
        TASK_A,
      ),
    ).toEqual({ linkSourceId: null, linkKind: null, linkError: null });
  });

  it("switches kind and keeps the source", () => {
    expect(
      requestChartLink(
        { linkSourceId: TASK_A, linkKind: "predecessor" },
        "connection",
        TASK_B,
      ),
    ).toEqual({
      linkSourceId: TASK_A,
      linkKind: "connection",
      linkError: null,
    });
  });

  it("enters connection mode from idle", () => {
    expect(
      requestChartLink(
        { linkSourceId: null, linkKind: null },
        "connection",
        TASK_A,
      ),
    ).toEqual({
      linkSourceId: TASK_A,
      linkKind: "connection",
      linkError: null,
    });
  });
});
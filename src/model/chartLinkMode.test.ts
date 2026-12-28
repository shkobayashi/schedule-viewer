import { describe, expect, it } from "vitest";
import {
  chartLinkChartStateAfterSelectionChange,
  EMPTY_CHART_LINK_CHART_STATE,
  requestChartLink,
  shouldSidebarMilestoneGroupToggle,
  shouldSidebarTaskRowSelect,
} from "./chartLinkMode";

const TASK_A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const TASK_B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

describe("requestChartLink", () => {
  // feature: EDIT-12, EDIT-23
  it("no-ops when idle without a selected task", () => {
    expect(
      requestChartLink(
        { linkSourceId: null, linkKind: null },
        "predecessor",
        null,
      ),
    ).toEqual({ linkSourceId: null, linkKind: null, linkError: null });
  });

  // feature: EDIT-12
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

  // feature: EDIT-12, EDIT-23
  it("exits when the same kind is already active", () => {
    expect(
      requestChartLink(
        { linkSourceId: TASK_A, linkKind: "predecessor" },
        "predecessor",
        TASK_A,
      ),
    ).toEqual({ linkSourceId: null, linkKind: null, linkError: null });
  });

  // feature: EDIT-12, EDIT-23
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

  // feature: EDIT-23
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

describe("chartLinkChartStateAfterSelectionChange", () => {
  it("clears all link UI fields when selection leaves the source", () => {
    expect(
      chartLinkChartStateAfterSelectionChange(
        {
          linkSourceId: TASK_A,
          linkKind: "connection",
          linkError: "err",
          chartConnectionOtherId: TASK_B,
        },
        TASK_B,
      ),
    ).toEqual(EMPTY_CHART_LINK_CHART_STATE);
  });

  it("clears orphan link kind after the source was already cleared", () => {
    expect(
      chartLinkChartStateAfterSelectionChange(
        {
          linkSourceId: null,
          linkKind: "connection",
          linkError: null,
          chartConnectionOtherId: null,
        },
        TASK_B,
      ),
    ).toEqual(EMPTY_CHART_LINK_CHART_STATE);
  });
});

describe("sidebar link click guards", () => {
  it("uses the row as a connection target only in connection mode", () => {
    const target = () => {};
    expect(shouldSidebarTaskRowSelect(null, target)).toBe(true);
    expect(shouldSidebarTaskRowSelect("predecessor", target)).toBe(true);
    expect(shouldSidebarTaskRowSelect("connection", target)).toBe(false);
    expect(shouldSidebarTaskRowSelect("connection", undefined)).toBe(true);
  });

  it("blocks milestone group toggles while any link mode is active", () => {
    expect(shouldSidebarMilestoneGroupToggle(null)).toBe(true);
    expect(shouldSidebarMilestoneGroupToggle("predecessor")).toBe(false);
    expect(shouldSidebarMilestoneGroupToggle("connection")).toBe(false);
  });
});
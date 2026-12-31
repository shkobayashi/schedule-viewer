import { describe, expect, it } from "vitest";
import {
  BUILTIN_STATUS_ITEMS,
  defaultStatusId,
  isDoneStatus,
  labelColorOn,
  NEUTRAL_STATUS_COLOR,
  statusColorFor,
  statusLabel,
  type StatusItem,
} from "./statusCatalog";

const review: StatusItem = {
  id: "review",
  name: "確認待ち",
  color: {
    light: { bg: "#FFF3C4", border: "#B58900" },
    dark: { bg: "#4a4020", border: "#d9b43a" },
  },
  role: "started",
  description: "作業は終わり、確認を待っている。",
};
const shipped: StatusItem = {
  id: "shipped",
  name: "出荷済み",
  color: {
    light: { bg: "#D6F0E0", border: "#2f7d57" },
    dark: { bg: "#254434", border: "#5fbf8f" },
  },
  role: "done",
  description: "出荷した。",
};
const parked: StatusItem = {
  id: "parked",
  name: "保留",
  color: {
    light: { bg: "#E2E6ED", border: "#7d8799" },
    dark: { bg: "#454b5c", border: "#8a94a6" },
  },
  role: "unmanaged",
  description: "進捗を追わない。",
};
const custom = [...BUILTIN_STATUS_ITEMS, review, shipped, parked];

describe("built-in statuses", () => {
  // feature: SET-08, VIEW-02
  it("keeps the ids and roles of the old three values", () => {
    expect(BUILTIN_STATUS_ITEMS.map((s) => [s.id, s.role])).toEqual([
      ["not-started", "not-started"],
      ["in-progress", "started"],
      ["done", "done"],
    ]);
  });
});

describe("status lookups", () => {
  // feature: SET-08, VIEW-02
  it("shows the id of an unknown status and treats it as neutral", () => {
    expect(statusLabel(custom, "mystery")).toBe("mystery");
    expect(isDoneStatus(custom, "mystery")).toBe(false);
    expect(statusColorFor(custom, "mystery", "light")).toEqual(
      NEUTRAL_STATUS_COLOR.light,
    );
  });

  // feature: VIEW-05
  it("reads done from the item role", () => {
    expect(isDoneStatus(custom, "done")).toBe(true);
    expect(isDoneStatus(custom, "shipped")).toBe(true);
    expect(isDoneStatus(custom, "review")).toBe(false);
    expect(isDoneStatus(custom, "parked")).toBe(false);
  });

  // feature: SET-08
  it("picks not-started as the default, else the first non-done item", () => {
    expect(defaultStatusId(custom)).toBe("not-started");
    expect(defaultStatusId([shipped, review])).toBe("review");
    expect(defaultStatusId([shipped, parked])).toBe("parked");
    expect(defaultStatusId([shipped])).toBe("shipped");
  });

  // feature: VIEW-02
  it("picks the label color with the higher contrast", () => {
    expect(labelColorOn("#247A55", "#FFFFFF", "#1F2937")).toBe("#FFFFFF");
    expect(labelColorOn("#E2E6ED", "#FFFFFF", "#1F2937")).toBe("#1F2937");
  });
});

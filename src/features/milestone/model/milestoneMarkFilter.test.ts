import { describe, expect, it } from "vitest";
import {
  filterMilestoneMarksByQuery,
  milestoneMarkFilterLabel,
} from "./milestoneMarkFilter";
import type { Milestone } from "../../../model/types";

const GROUP = "00000000-0000-4000-8000-000000000001";
const MS_A = "00000000-0000-4000-8000-0000000000a1";
const MS_B = "00000000-0000-4000-8000-0000000000b1";

const milestones: Milestone[] = [
  { id: MS_A, name: "承認", date: "2026-04-01", confidence: "committed", groupId: GROUP },
  { id: MS_B, name: "β版", date: "2026-05-15", confidence: "tentative", groupId: GROUP },
];

describe("milestoneMarkFilter", () => {
  it("formats label as name and date in parentheses", () => {
    expect(milestoneMarkFilterLabel(milestones[0])).toBe("承認（2026-04-01）");
  });

  it("returns all milestones for empty or whitespace query", () => {
    expect(filterMilestoneMarksByQuery(milestones, "")).toEqual(milestones);
    expect(filterMilestoneMarksByQuery(milestones, "   ")).toEqual(milestones);
  });

  it("filters by name or date substring", () => {
    expect(filterMilestoneMarksByQuery(milestones, "承認")).toEqual([milestones[0]]);
    expect(filterMilestoneMarksByQuery(milestones, "2026-05")).toEqual([milestones[1]]);
    expect(filterMilestoneMarksByQuery(milestones, "版")).toEqual([milestones[1]]);
  });
});
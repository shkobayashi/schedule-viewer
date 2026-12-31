import { describe, expect, it } from "vitest";
import { connectionPairKey } from "../../dependency-line/model/connectionGraph";
import {
  connectionBubbleTargetIdsOrdered,
  connectionLinkExistsInDocument,
  predecessorLinkExistsInDocument,
  speechBubbleLineTargetPairKey,
} from "./bubbleLinkTarget";
import {
  SCHEDULE_SCHEMA_VERSION,
  type ScheduleDocument,
} from "../../../core/schedule/types";

const TASK = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const TASK_B = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaab";
const CATEGORY = "c1000001-0000-4000-8000-000000000001";
const GROUP = "d1000001-0000-4000-8000-000000000001";

function taskDoc(extra?: Partial<ScheduleDocument>): ScheduleDocument {
  return {
    schemaVersion: SCHEDULE_SCHEMA_VERSION,
    title: "t",
    milestoneGroups: [],
    milestones: [],
    categories: [
      {
        id: CATEGORY,
        name: "C",
        groups: [
          {
            id: GROUP,
            name: "G",
            tasks: [
              {
                id: TASK,
                name: "Alpha",
                start: "2026-01-01",
                end: "2026-01-02",
                assigneeIds: [],
                status: "not-started",
                progress: 0,
                confidence: "committed",
                predecessors: [TASK_B],
                milestoneId: null,
              },
              {
                id: TASK_B,
                name: "Beta",
                start: "2026-01-02",
                end: "2026-01-03",
                assigneeIds: [],
                status: "not-started",
                progress: 0,
                confidence: "committed",
                predecessors: [],
                milestoneId: null,
              },
            ],
          },
        ],
      },
    ],
    ...extra,
  };
}

describe("bubbleLinkTarget", () => {
  // feature: EDIT-24
  it("predecessorLinkExistsInDocument_trueWhenListed", () => {
    const doc = taskDoc();
    expect(predecessorLinkExistsInDocument(doc, TASK_B, TASK)).toBe(true);
    expect(
      predecessorLinkExistsInDocument(doc, TASK, TASK_B),
    ).toBe(false);
  });

  // feature: EDIT-24
  it("connectionLinkExistsInDocument_matchesEitherOrder", () => {
    const doc = taskDoc({
      connections: [{ label: "pair", taskIds: [TASK, TASK_B] }],
    });
    expect(connectionLinkExistsInDocument(doc, TASK, TASK_B)).toBe(true);
    expect(connectionLinkExistsInDocument(doc, TASK_B, TASK)).toBe(true);
    expect(connectionLinkExistsInDocument(taskDoc(), TASK, TASK_B)).toBe(false);
  });

  // feature: EDIT-24
  it("connectionBubbleTargetIdsOrdered_nullWhenSameId", () => {
    expect(connectionBubbleTargetIdsOrdered(TASK, TASK)).toBeNull();
    const ordered = connectionBubbleTargetIdsOrdered(TASK_B, TASK);
    expect(ordered).toEqual({ id: TASK, peer: TASK_B });
  });

  // feature: EDIT-24
  it("speechBubbleLineTargetPairKey_distinguishesPredecessorAndConnection", () => {
    const predKey = speechBubbleLineTargetPairKey({
      kind: "predecessor",
      id: TASK,
      peer: TASK_B,
    });
    expect(predKey.startsWith("pred:")).toBe(true);
    const connKey = speechBubbleLineTargetPairKey({
      kind: "connection",
      id: TASK,
      peer: TASK_B,
    });
    expect(connKey.startsWith("conn:")).toBe(true);
    expect(connKey).toBe(
      `conn:${connectionPairKey(TASK, TASK_B)}`,
    );
  });
});
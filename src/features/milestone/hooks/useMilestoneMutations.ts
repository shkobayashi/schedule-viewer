// 責務: マイルストンの追加、編集、削除、日付移動、確度の確定を文書へ反映する。
import {
  useCallback,
  type Dispatch,
  type SetStateAction,
} from "react";
import type {
  DocumentCommit,
  DocumentCommitControls,
} from "../../../core/schedule/documentCommit";
import type { DocumentSnapshot } from "../../../core/schedule/history";
import type { Milestone, ScheduleId } from "../../../core/schedule/types";
import { parseDate } from "../../../shared/date/dates";
import { addDays, isoDate } from "../../../shared/date/utcDays";
import { removeBubblesForDeletedMilestones } from "../../speech-bubble/model/bubbles";
import {
  collectScheduleIds,
  uniqueScheduleId,
} from "../../task-edit/model/tasks";
import type { ScheduleFilters } from "../../filter/model/scheduleFilters";
import {
  appendMilestone,
  applyMilestoneEdit,
  ensureMilestoneGroupForAdd,
  milestoneFilterAfterDelete,
  removeMilestone,
  validateNewMilestone,
} from "../model/milestones";

export type UseMilestoneMutationsParams = {
  commitDocument: DocumentCommit;
  commitMilestones: DocumentCommitControls["commitMilestones"];
  documentRef: { current: DocumentSnapshot };
  editingMilestoneId: ScheduleId | null;
  setEditingMilestoneId: Dispatch<SetStateAction<ScheduleId | null>>;
  hiddenMilestoneGroupIds: readonly ScheduleId[];
  setHiddenMilestoneGroupIds: Dispatch<SetStateAction<ScheduleId[]>>;
  setHiddenMilestoneIds: Dispatch<SetStateAction<ScheduleId[]>>;
  setFilters: Dispatch<SetStateAction<ScheduleFilters>>;
};

export function useMilestoneMutations({
  commitDocument,
  commitMilestones,
  documentRef,
  editingMilestoneId,
  setEditingMilestoneId,
  hiddenMilestoneGroupIds,
  setHiddenMilestoneGroupIds,
  setHiddenMilestoneIds,
  setFilters,
}: UseMilestoneMutationsParams) {
  const moveMilestoneByDays = useCallback(
    (id: ScheduleId, deltaDays: number) => {
      if (deltaDays === 0) return;
      commitMilestones((prev) =>
        prev.map((milestone) =>
          milestone.id === id
            ? {
                ...milestone,
                date: isoDate(addDays(parseDate(milestone.date), deltaDays)),
              }
            : milestone,
        ),
      );
    },
    [commitMilestones],
  );

  const saveMilestoneEdit = useCallback(
    (patch: {
      name: string;
      date: string;
      confidence: Milestone["confidence"];
      groupId: ScheduleId;
    }) => {
      if (!patch.date || editingMilestoneId == null) return false;
      const current = documentRef.current;
      const before = current.milestones.find(
        (milestone) => milestone.id === editingMilestoneId,
      );
      if (before == null) return false;
      const nextMilestones = applyMilestoneEdit(
        current.milestones,
        editingMilestoneId,
        current.milestoneGroups,
        patch,
      );
      const after = nextMilestones.find(
        (milestone) => milestone.id === editingMilestoneId,
      );
      if (after == null) return false;
      commitMilestones(() => nextMilestones);
      if (
        before.groupId !== after.groupId &&
        hiddenMilestoneGroupIds.includes(after.groupId)
      ) {
        setHiddenMilestoneGroupIds((prev) =>
          prev.filter((id) => id !== after.groupId),
        );
      }
      setEditingMilestoneId(null);
      return true;
    },
    [
      commitMilestones,
      documentRef,
      editingMilestoneId,
      hiddenMilestoneGroupIds,
      setEditingMilestoneId,
      setHiddenMilestoneGroupIds,
    ],
  );

  const setMilestoneConfidence = useCallback(
    (id: ScheduleId, confidence: Milestone["confidence"]) => {
      commitMilestones((prev) =>
        prev.map((milestone) =>
          milestone.id === id ? { ...milestone, confidence } : milestone,
        ),
      );
    },
    [commitMilestones],
  );

  const addMilestone = useCallback(
    (input: {
      name: string;
      date: string;
      confidence: Milestone["confidence"];
      groupId: ScheduleId | null;
    }): string | null => {
      const message = validateNewMilestone(input);
      if (message) return message;
      const id = uniqueScheduleId(
        collectScheduleIds(
          documentRef.current.categories,
          documentRef.current.milestoneGroups,
          documentRef.current.milestones,
        ),
      );
      commitDocument((current) => {
        const taken = collectScheduleIds(
          current.categories,
          current.milestoneGroups,
          current.milestones,
        );
        taken.add(id);
        const ensured = ensureMilestoneGroupForAdd(
          current.milestoneGroups,
          taken,
          () => uniqueScheduleId(taken),
          input.groupId,
        );
        const milestone: Milestone = {
          id,
          name: input.name.trim(),
          date: input.date,
          confidence: input.confidence,
          groupId: ensured.groupId,
        };
        return {
          ...current,
          milestoneGroups: ensured.milestoneGroups,
          milestones: appendMilestone(current.milestones, milestone),
        };
      });
      return null;
    },
    [commitDocument, documentRef],
  );

  const deleteMilestone = useCallback(
    (id: ScheduleId) => {
      const deletedMilestones = new Set<ScheduleId>([id]);
      commitDocument((current) => {
        const next = removeMilestone(
          current.categories,
          current.milestones,
          id,
        );
        return {
          ...current,
          categories: next.categories,
          milestones: next.milestones,
          bubbles: removeBubblesForDeletedMilestones(
            current.bubbles,
            deletedMilestones,
          ),
        };
      });
      setFilters((prev) => ({
        ...prev,
        milestone: milestoneFilterAfterDelete(prev.milestone, id),
      }));
      setHiddenMilestoneIds((prev) => prev.filter((item) => item !== id));
    },
    [commitDocument, setFilters, setHiddenMilestoneIds],
  );

  return {
    moveMilestoneByDays,
    saveMilestoneEdit,
    setMilestoneConfidence,
    addMilestone,
    deleteMilestone,
  };
}

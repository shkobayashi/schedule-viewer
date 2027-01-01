// 責務: マイルストン編集の対象を保持し、開閉と文書差し替え時の整理を扱う。
import { useCallback, useMemo, useState } from "react";
import type { DocumentSnapshot } from "../../../core/schedule/history";
import type { Milestone, ScheduleId } from "../../../core/schedule/types";

export type UseMilestoneEditDialogsParams = {
  milestones: Milestone[];
};

export function useMilestoneEditDialogs({
  milestones,
}: UseMilestoneEditDialogsParams) {
  const [editingMilestoneId, setEditingMilestoneId] = useState<ScheduleId | null>(
    null,
  );

  const pruneMilestoneEditForDocument = useCallback((snapshot: DocumentSnapshot) => {
    setEditingMilestoneId((current) =>
      current != null &&
      snapshot.milestones.some((milestone) => milestone.id === current)
        ? current
        : null,
    );
  }, []);

  const openMilestoneEdit = useCallback((id: ScheduleId) => {
    setEditingMilestoneId(id);
  }, []);

  const closeMilestoneEdit = useCallback(() => {
    setEditingMilestoneId(null);
  }, []);

  const editingMilestone = useMemo(
    () => milestones.find((milestone) => milestone.id === editingMilestoneId) ?? null,
    [editingMilestoneId, milestones],
  );

  return {
    editingMilestoneId,
    setEditingMilestoneId,
    pruneMilestoneEditForDocument,
    openMilestoneEdit,
    closeMilestoneEdit,
    editingMilestone,
  };
}

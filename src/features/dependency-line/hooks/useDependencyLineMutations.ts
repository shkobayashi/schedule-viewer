// 責務: 前後関係と繋がりの追加、更新、削除を文書へ反映する。
import { useCallback } from "react";
import type {
  DocumentCommit,
  DocumentCommitControls,
} from "../../../core/schedule/documentCommit";
import type { DocumentSnapshot } from "../../../core/schedule/history";
import type { ScheduleId } from "../../../core/schedule/types";
import {
  dropPredecessorLinkInOutline,
  tryAddPredecessorLinkInOutline,
} from "../../hierarchy-edit/model/outlineTasks";
import {
  removeBubblesForDeletedConnection,
  removeBubblesForDeletedPredecessorLink,
} from "../../speech-bubble/model/bubbles";
import {
  removeConnectionByPair,
  tryAddConnection,
  tryUpdateConnectionLabel,
} from "../model/connectionGraph";
import {
  dropPredecessorLink,
  tryAddPredecessorLink,
} from "../model/dependencyGraph";

export type UseDependencyLineMutationsParams = {
  commitDocument: DocumentCommit;
  commitCategories: DocumentCommitControls["commitCategories"];
  documentRef: { current: DocumentSnapshot };
  title: string;
  usesOutlineStorage: boolean;
};

export function useDependencyLineMutations({
  commitDocument,
  commitCategories,
  documentRef,
  title,
  usesOutlineStorage,
}: UseDependencyLineMutationsParams) {
  const addPredecessorLink = useCallback(
    (predecessorId: ScheduleId, successorId: ScheduleId): string | null => {
      const current = documentRef.current;
      if (usesOutlineStorage && current.outline != null) {
        const result = tryAddPredecessorLinkInOutline(
          current.outline,
          current.milestones,
          title,
          predecessorId,
          successorId,
        );
        if (!result.ok) return result.message;
        commitDocument((doc) => ({ ...doc, outline: result.outline }));
        return null;
      }
      const result = tryAddPredecessorLink(
        current.categories,
        predecessorId,
        successorId,
      );
      if (!result.ok) return result.message;
      commitCategories(() => result.categories);
      return null;
    },
    [commitCategories, commitDocument, documentRef, title, usesOutlineStorage],
  );

  const removePredecessorLink = useCallback(
    (predecessorId: ScheduleId, successorId: ScheduleId) => {
      const current = documentRef.current;
      if (usesOutlineStorage && current.outline != null) {
        commitDocument((doc) => ({
          ...doc,
          outline: dropPredecessorLinkInOutline(
            doc.outline ?? [],
            predecessorId,
            successorId,
          ),
          bubbles: removeBubblesForDeletedPredecessorLink(
            doc.bubbles,
            predecessorId,
            successorId,
          ),
        }));
        return;
      }
      commitDocument((doc) => ({
        ...doc,
        categories: dropPredecessorLink(
          doc.categories,
          predecessorId,
          successorId,
        ),
        bubbles: removeBubblesForDeletedPredecessorLink(
          doc.bubbles,
          predecessorId,
          successorId,
        ),
      }));
    },
    [commitDocument, documentRef, usesOutlineStorage],
  );

  const addTaskConnection = useCallback(
    (
      anchorTaskId: ScheduleId,
      otherTaskId: ScheduleId,
      label: string,
    ): string | null => {
      const result = tryAddConnection(
        documentRef.current.connections,
        anchorTaskId,
        otherTaskId,
        label,
      );
      if (!result.ok) return result.message;
      commitDocument((doc) => ({ ...doc, connections: result.connections }));
      return null;
    },
    [commitDocument, documentRef],
  );

  const updateTaskConnectionLabel = useCallback(
    (
      anchorTaskId: ScheduleId,
      otherTaskId: ScheduleId,
      label: string,
    ): string | null => {
      const result = tryUpdateConnectionLabel(
        documentRef.current.connections,
        anchorTaskId,
        otherTaskId,
        label,
      );
      if (!result.ok) return result.message;
      commitDocument((doc) => ({ ...doc, connections: result.connections }));
      return null;
    },
    [commitDocument, documentRef],
  );

  const removeTaskConnection = useCallback(
    (a: ScheduleId, b: ScheduleId) => {
      commitDocument((doc) => ({
        ...doc,
        connections: removeConnectionByPair(doc.connections, a, b),
        bubbles: removeBubblesForDeletedConnection(doc.bubbles, a, b),
      }));
    },
    [commitDocument],
  );

  return {
    addPredecessorLink,
    removePredecessorLink,
    addTaskConnection,
    updateTaskConnectionLabel,
    removeTaskConnection,
  };
}

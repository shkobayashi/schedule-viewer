// 責務: スケジュール名の確定を文書へ反映する。
import { useCallback } from "react";
import type { DocumentCommit } from "../../../core/schedule/documentCommit";
import type { DocumentSnapshot } from "../../../core/schedule/history";
import {
  resolveScheduleTitleCommit,
  type ScheduleTitleCommitResult,
} from "../../task-edit/model/scheduleTitleEdit";

export type UseScheduleTitleCommitParams = {
  documentRef: { current: DocumentSnapshot };
  setTitle: (title: string) => void;
  commitDocument: DocumentCommit;
  blockDocumentEditsRef?: { current: boolean };
};

export function useScheduleTitleCommit({
  documentRef,
  setTitle,
  commitDocument,
  blockDocumentEditsRef,
}: UseScheduleTitleCommitParams) {
  const commitTitle = useCallback(
    (rawInput: string): ScheduleTitleCommitResult => {
      const resolved = resolveScheduleTitleCommit(
        documentRef.current.title,
        rawInput,
      );
      if (resolved.kind !== "changed") {
        return resolved;
      }
      if (blockDocumentEditsRef?.current) {
        return { kind: "unchanged" };
      }
      commitDocument((current) => ({ ...current, title: resolved.title }));
      setTitle(resolved.title);
      return resolved;
    },
    [blockDocumentEditsRef, commitDocument, documentRef, setTitle],
  );

  const getDocumentTitle = useCallback(
    () => documentRef.current.title,
    [documentRef],
  );

  return {
    commitTitle,
    getDocumentTitle,
  };
}

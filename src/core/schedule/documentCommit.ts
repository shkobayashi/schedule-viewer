import type { DocumentSnapshot } from "./documentSnapshot";
import type { Category, Milestone } from "./types";

/** 文書を変える確定。機能のフックは document のフックを読まず、この型を組み立て側から受け取る。 */
export type DocumentCommit = (
  buildNext: (current: DocumentSnapshot) => DocumentSnapshot,
) => void;

/** 確定と取り消し。実装は document、渡しは画面の組み立て。 */
export type DocumentCommitControls = {
  commitDocument: DocumentCommit;
  commitCategories: (update: (prev: Category[]) => Category[]) => void;
  commitMilestones: (update: (prev: Milestone[]) => Milestone[]) => void;
  undo: () => boolean;
  redo: () => boolean;
};

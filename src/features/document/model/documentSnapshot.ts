// 責務: スケジュール文書から取り消し用の控えを作る。
import { cloneBubbles } from "../../speech-bubble/model/bubbles";
import { cloneCategories } from "../../../core/schedule/cloneCategories";
import { cloneConnections } from "../../dependency-line/model/connectionGraph";
import { cloneOutlineRoot } from "../../../core/schedule/hierarchy";
import type { DocumentSnapshot } from "../../../core/schedule/history";
import { SCHEDULE_SCHEMA_VERSION } from "../../../core/schedule/types";
import type {
  Category,
  Milestone,
  MilestoneGroup,
  ScheduleDocument,
} from "../../../core/schedule/types";

export function snapshotFromDocument(doc: ScheduleDocument): DocumentSnapshot {
  return {
    title: doc.title,
    categories: cloneCategories(doc.categories ?? []),
    milestoneGroups: doc.milestoneGroups.map((group) => ({ ...group })),
    milestones: doc.milestones.map((milestone) => ({ ...milestone })),
    connections: cloneConnections(doc.connections),
    bubbles: cloneBubbles(doc.bubbles),
    levels: doc.levels?.map((level) => ({ ...level })),
    outline:
      doc.outline != null ? cloneOutlineRoot(doc.outline) : undefined,
  };
}

export function initialDocumentSnapshot(
  title: string,
  categories: Category[],
  milestoneGroups: MilestoneGroup[],
  milestones: Milestone[],
): DocumentSnapshot {
  return snapshotFromDocument({
    schemaVersion: SCHEDULE_SCHEMA_VERSION,
    title,
    categories,
    milestoneGroups,
    milestones,
  });
}

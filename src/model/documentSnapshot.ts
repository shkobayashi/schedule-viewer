import { cloneOutlineRoot } from "../core/schedule/hierarchy";
import { cloneBubbles } from "../features/speech-bubble/model/bubbles";
import { cloneConnections } from "../features/dependency-line/model/connectionGraph";
import { cloneCategories } from "./tasks";
import type {
  Category,
  Milestone,
  MilestoneGroup,
  OutlineRoot,
  ScheduleLevelDef,
  SpeechBubble,
  TaskConnection,
} from "../core/schedule/types";

export type DocumentSnapshot = {
  title: string;
  categories: Category[];
  milestoneGroups: MilestoneGroup[];
  milestones: Milestone[];
  connections?: TaskConnection[];
  bubbles?: SpeechBubble[];
  levels?: ScheduleLevelDef[];
  outline?: OutlineRoot;
};

export function cloneSnapshot(snapshot: DocumentSnapshot): DocumentSnapshot {
  return {
    title: snapshot.title,
    categories: cloneCategories(snapshot.categories),
    milestoneGroups: snapshot.milestoneGroups.map((group) => ({ ...group })),
    milestones: snapshot.milestones.map((milestone) => ({ ...milestone })),
    connections: cloneConnections(snapshot.connections),
    bubbles: cloneBubbles(snapshot.bubbles),
    levels: snapshot.levels?.map((level) => ({ ...level })),
    outline:
      snapshot.outline != null ? cloneOutlineRoot(snapshot.outline) : undefined,
  };
}

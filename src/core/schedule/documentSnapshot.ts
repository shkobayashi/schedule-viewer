import { cloneOutlineRoot } from "./hierarchy";
import { cloneCategories } from "./cloneCategories";
import type {
  Category,
  Milestone,
  MilestoneGroup,
  OutlineRoot,
  ScheduleLevelDef,
  SpeechBubble,
  TaskConnection,
} from "./types";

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

function cloneConnections(
  connections: readonly TaskConnection[] | undefined,
): TaskConnection[] | undefined {
  if (connections == null) return undefined;
  return connections.map((connection) => ({
    taskIds: [connection.taskIds[0], connection.taskIds[1]],
    label: connection.label,
  }));
}

function cloneBubbles(
  bubbles: readonly SpeechBubble[] | undefined,
): SpeechBubble[] | undefined {
  if (bubbles == null) return undefined;
  return bubbles.map((bubble) => ({
    id: bubble.id,
    target:
      bubble.target.kind === "predecessor" || bubble.target.kind === "connection"
        ? {
            kind: bubble.target.kind,
            id: bubble.target.id,
            peer: bubble.target.peer,
          }
        : { kind: bubble.target.kind, id: bubble.target.id },
    attach: { side: bubble.attach.side, ratio: bubble.attach.ratio },
    dx: bubble.dx,
    dy: bubble.dy,
    width: bubble.width,
    text: bubble.text,
    ...(bubble.fill !== undefined ? { fill: bubble.fill } : {}),
    ...(bubble.textColor !== undefined ? { textColor: bubble.textColor } : {}),
    ...(bubble.bold === true ? { bold: true as const } : {}),
    ...(bubble.fontSize !== undefined ? { fontSize: bubble.fontSize } : {}),
    ...(bubble.textAlign !== undefined ? { textAlign: bubble.textAlign } : {}),
  }));
}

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

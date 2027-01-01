// 責務: 開いている文書の控えと、画面が読む文書の状態を保持する。
import { useRef, useState, type MutableRefObject } from "react";
import type { DocumentSnapshot } from "../../../core/schedule/history";
import type {
  Category,
  Milestone,
  MilestoneGroup,
} from "../../../core/schedule/types";
import { initialDocumentSnapshot } from "../model/documentSnapshot";

export type UseScheduleDocumentStateParams = {
  initialTitle: string;
  initialCategories: Category[];
  initialMilestoneGroups: MilestoneGroup[];
  initialMilestones: Milestone[];
};

export type ScheduleDocumentSetters = {
  setTitle: (title: string) => void;
  setCategories: (categories: Category[]) => void;
  setMilestoneGroups: (groups: MilestoneGroup[]) => void;
  setMilestones: (milestones: Milestone[]) => void;
  setLevels: (levels: DocumentSnapshot["levels"]) => void;
  setOutline: (outline: DocumentSnapshot["outline"]) => void;
  setConnections: (connections: DocumentSnapshot["connections"]) => void;
  setBubbles: (bubbles: DocumentSnapshot["bubbles"]) => void;
};

export function useScheduleDocumentState({
  initialTitle,
  initialCategories,
  initialMilestoneGroups,
  initialMilestones,
}: UseScheduleDocumentStateParams): ScheduleDocumentSetters & {
  documentRef: MutableRefObject<DocumentSnapshot>;
  title: string;
  categories: Category[];
  milestoneGroups: MilestoneGroup[];
  milestones: Milestone[];
  levels: DocumentSnapshot["levels"];
  outline: DocumentSnapshot["outline"];
  connections: DocumentSnapshot["connections"];
  bubbles: DocumentSnapshot["bubbles"];
} {
  const documentRef = useRef(
    initialDocumentSnapshot(
      initialTitle,
      initialCategories,
      initialMilestoneGroups,
      initialMilestones,
    ),
  );
  const [title, setTitle] = useState(() => initialTitle);
  const [categories, setCategories] = useState(
    () => documentRef.current.categories,
  );
  const [milestoneGroups, setMilestoneGroups] = useState(
    () => documentRef.current.milestoneGroups,
  );
  const [milestones, setMilestones] = useState(
    () => documentRef.current.milestones,
  );
  const [levels, setLevels] = useState(() => documentRef.current.levels);
  const [outline, setOutline] = useState(() => documentRef.current.outline);
  const [connections, setConnections] = useState(
    () => documentRef.current.connections,
  );
  const [bubbles, setBubbles] = useState(() => documentRef.current.bubbles);

  return {
    documentRef,
    title,
    setTitle,
    categories,
    setCategories,
    milestoneGroups,
    setMilestoneGroups,
    milestones,
    setMilestones,
    levels,
    setLevels,
    outline,
    setOutline,
    connections,
    setConnections,
    bubbles,
    setBubbles,
  };
}

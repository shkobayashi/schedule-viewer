import { BUILTIN_STATUS_ITEMS, defaultStatusId, type StatusItem } from "../model/statusCatalog";
import { useCallback, useEffect, useMemo, useRef, useState, type MutableRefObject } from "react";
import { useToday } from "./useToday";
import {
  addDays,
  isoDate,
  parseDate,
} from "../model/dates";
import {
  brokenLinkTaskIds,
  brokenLinkTaskIdsFromTasks,
  dropPredecessorLink,
  tryAddPredecessorLink,
} from "../model/dependencies";
import {
  removeConnectionByPair,
  removeConnectionsForDeletedTasks,
  tryAddConnection,
  tryUpdateConnectionLabel,
} from "../model/connections";
import {
  bubbleRetargetWouldCycle,
  collectDisappearingRowIdsForCategory,
  collectDisappearingRowIdsForOutlineBranch,
  directChildrenOfBubble,
  moveSpeechBubbleToEnd,
  parseSpeechBubbleColor,
  parseSpeechBubbleTextAlign,
  mergeBubbleRemoval,
  removeBubblesForDeletedConnection,
  removeBubblesForDeletedMilestones,
  removeBubblesForDeletedPredecessorLink,
  removeBubblesForDeletedRows,
  removeBubblesForDeletedTasks,
  removeSpeechBubble,
  removeSpeechBubbleAndDescendants,
  replaceSpeechBubble,
  type SpeechBubblePatch,
  SPEECH_BUBBLE_DEFAULT_ATTACH,
  SPEECH_BUBBLE_DEFAULT_DX,
  SPEECH_BUBBLE_DEFAULT_DY,
  SPEECH_BUBBLE_DEFAULT_TEXT,
  SPEECH_BUBBLE_DEFAULT_WIDTH,
  speechBubblesOrEmpty,
  stepVisibleSpeechBubbleSelection,
  visibleSpeechBubbleOrder,
} from "../model/bubbles";
import type { BubbleAttach } from "../model/types";
import { type DocumentSnapshot } from "../model/history";
import {
  collectTasksFromDocument,
  findTaskInDocument,
  hierarchyLayoutContext,
  levelBannerText,
  scheduleStoresTasksInOutline,
  taskParentBranchesInOutline,
} from "../model/hierarchy";
import {
  applyLevelEditorCommit,
  documentHasExplicitLevels,
  levelDefsForEditor,
} from "../model/hierarchyLevelEdit";
import { defaultFieldValuesForNewTask } from "../model/fieldDefinitionEdit";
import {
  findOutlineTaskOwner,
  insertTaskInOutline,
  mapAllTasksInOutline,
  moveTaskToOutlineParent,
  addTaskTagInOutline,
  dropPredecessorLinkInOutline,
  outlineAfterDuplicate,
  outlineAfterTaskEdit,
  removeTaskFromOutline,
  removeTaskTagInOutline,
  reorderTaskInOutlineParent,
  tasksInOutlineParent,
  collectOutlineIds,
  tryAddPredecessorLinkInOutline,
} from "../model/outlineTasks";
import {
  appendOutlineChildBranch,
  appendOutlineHeadingAtLevel,
  canDeleteOutlineBranch,
  findOutlineBranchLevelIndex,
  findOutlineBranchName,
  insertOutlineSiblingAfter,
  removeOutlineBranch,
  renameOutlineBranch,
} from "../model/outlineCrud";
import {
  categoryCollapseKey,
  computeVisibleRows,
  findTaskById,
  groupCollapseKey,
  relaxFiltersForNewTask,
} from "../model/rows";
import { applyTaskNote } from "../model/taskNote";
import {
  setTaskTodosInOutline,
  setTaskTodosOnCategories,
} from "../model/taskTodos";
import {
  fieldDefByKey,
  parseTaskFieldInput,
  setTaskFieldValueInOutline,
  setTaskFieldValueOnCategories,
} from "../model/taskFields";
import {
  explainTaskIdsForFilter,
  displayedCollapsedBubbleSet,
  displayedCollapsedSet,
  explanationViewActive,
} from "../model/explainView";
import {
  explanationOverlayActive,
  explanationSessionActive,
} from "../model/explainOverlay";
import { buildDisplayVisibleRowsWithExplanationTrials } from "../model/explainOverlayPatterns";
import {
  type ExplanationScrollPlan,
  type PlanExplanationScrollInput,
} from "../model/explainOverlayLayout";
import {
  initialDocumentSnapshot,
} from "./schedule/documentSnapshot";
import {
  useScheduleDocumentCommit,
  type ScheduleDocumentCommitBridge,
} from "./schedule/useScheduleDocumentCommit";
import { pruneSelectionAndLineageForDocument } from "./schedule/scheduleViewPrune";
import { useScheduleSelection } from "./schedule/useScheduleSelection";
import { useScheduleExplain } from "./schedule/useScheduleExplain";
import { useScheduleFilters } from "./schedule/useScheduleFilters";
import { useScheduleLineage } from "./schedule/useScheduleLineage";
import {
  resolveScheduleTitleCommit,
  type ScheduleTitleCommitResult,
} from "../model/scheduleTitleEdit";
import {
  appendMilestone,
  applyMilestoneEdit,
  ensureMilestoneGroupForAdd,
  milestoneFilterAfterDelete,
  removeMilestone,
  validateNewMilestone,
} from "../model/milestones";
import {
  addTaskTag,
  categoriesAfterDuplicate,
  categoriesAfterTaskEdit,
  collectScheduleIds,
  findTaskOwner,
  insertTask,
  mapTasks,
  removeTaskTag,
  removeTask,
  renameCategory,
  renameGroup,
  appendCategoryAtEnd,
  appendLegacyHeadingFromToolbar,
  appendGroupToCategory,
  canDeleteCategory,
  canDeleteGroup,
  insertCategoryAfter,
  insertGroupAfter,
  moveGroupToCategory,
  moveTaskToGroup,
  removeCategory,
  removeGroup,
  reorderCategories,
  reorderTaskInGroup,
  uniqueScheduleId,
  validateNewTask,
  validateTaskEdit,
  type TaskEditPatch,
} from "../model/tasks";
import {
  categoryIndex,
  categoryInsertMarkerY,
  visibleCategorySpans,
} from "../model/categoryOrder";
import {
  groupInsertMarkerY,
  visibleGroupSpans,
} from "../model/groupOrder";
import {
  insertMarkerY,
  taskIndexInGroup,
  visibleGroupTaskRows,
} from "../model/taskOrder";
import type { Member } from "../model/memberTypes";
import {
  SCHEDULE_SCHEMA_VERSION,
  type Category,
  type Milestone,
  type MilestoneGroup,
  type OutlineRoot,
  type ScheduleId,
  type ScheduleLevelDef,
  type SpeechBubble,
  type Task,
  type TaskConnection,
  type TaskTodoItem,
  type VisibleRow,
} from "../model/types";
import {
  applyBulkTaskEdit,
  applyBulkTaskEditOutline,
  type BulkTaskDraft,
} from "../model/bulkTaskEdit";
import {
  emptyTaskSelection,
  removeDeletedTasksFromSelection,
  singleTaskSelection,
} from "../model/taskSelection";

type EditingHierarchy =
  | { kind: "category" | "group" | "outline"; id: ScheduleId };

export type AddingHierarchy =
  | { kind: "category"; afterCategoryId: ScheduleId }
  | { kind: "category-end" }
  | { kind: "group"; categoryId: ScheduleId; afterGroupId: ScheduleId | null }
  | { kind: "outline-toolbar" }
  | { kind: "outline-sibling"; afterBranchId: ScheduleId }
  | { kind: "outline-child"; parentBranchId: ScheduleId };

function collectTakenIds(snapshot: DocumentSnapshot): Set<ScheduleId> {
  const taken = collectScheduleIds(
    snapshot.categories,
    snapshot.milestoneGroups,
    snapshot.milestones,
  );
  if (snapshot.outline != null) {
    for (const id of collectOutlineIds(snapshot.outline)) {
      taken.add(id);
    }
  }
  return taken;
}

function hierarchyLevelLabel(
  levels: ScheduleLevelDef[] | undefined,
  levelIndex: number | null,
  fallback: string,
): string {
  if (levels == null || levelIndex == null) return fallback;
  return levels[levelIndex]?.name ?? fallback;
}

function findDeletingHierarchyTarget(
  categories: Category[],
  outline: OutlineRoot | undefined,
  levels: ScheduleLevelDef[] | undefined,
  deleting: { kind: "category" | "group" | "outline"; id: ScheduleId } | null,
): { label: string; name: string } | null {
  if (deleting == null) return null;
  if (deleting.kind === "category") {
    const category = categories.find((item) => item.id === deleting.id);
    if (!category) return null;
    return { label: "カテゴリ", name: category.name };
  }
  if (deleting.kind === "outline") {
    const name = outline ? findOutlineBranchName(outline, deleting.id) : null;
    if (!name) return null;
    const levelIndex = outline
      ? findOutlineBranchLevelIndex(outline, deleting.id)
      : null;
    return {
      label: hierarchyLevelLabel(levels, levelIndex, "階層"),
      name,
    };
  }
  for (const category of categories) {
    const group = category.groups.find((item) => item.id === deleting.id);
    if (group) return { label: "グループ", name: group.name };
  }
  return null;
}

function findHierarchyTarget(
  categories: Category[],
  outline: OutlineRoot | undefined,
  levels: ScheduleLevelDef[] | undefined,
  editing: EditingHierarchy | null,
): { title: string; name: string } | null {
  if (editing == null) return null;
  if (editing.kind === "category") {
    const category = categories.find((item) => item.id === editing.id);
    if (!category) return null;
    return { title: "カテゴリ名", name: category.name };
  }
  if (editing.kind === "outline") {
    const name = outline ? findOutlineBranchName(outline, editing.id) : null;
    if (!name) return null;
    const levelIndex = outline
      ? findOutlineBranchLevelIndex(outline, editing.id)
      : null;
    const label = hierarchyLevelLabel(levels, levelIndex, "階層");
    return { title: `${label}名`, name };
  }
  for (const category of categories) {
    const group = category.groups.find((item) => item.id === editing.id);
    if (group) return { title: "グループ名", name: group.name };
  }
  return null;
}

export function useSchedule(
  initialTitle: string,
  initialCategories: Category[],
  initialMilestoneGroups: MilestoneGroup[],
  initialMilestones: Milestone[],
  rowHeight: number,
  memberCatalog: Member[] | null,
  memberCatalogSettled: boolean,
  blockDocumentEditsRef?: { current: boolean },
  onHistoryUndoApplied?: (landed: DocumentSnapshot) => void,
  onHistoryRedoApplied?: (landed: DocumentSnapshot) => void,
  statuses: readonly StatusItem[] = BUILTIN_STATUS_ITEMS,
  statusCatalogSettled = true,
  effectiveFieldDefs: readonly import("../model/types").ScheduleFieldDef[] = [],
  fieldExtensionCatalogSettled = true,
  explainOverlayRuntime?: MutableRefObject<{
    getPlanInput: () => PlanExplanationScrollInput | null;
    applyScroll: (plan: ExplanationScrollPlan) => void;
  } | null>,
) {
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
  const [levels, setLevels] = useState<ScheduleLevelDef[] | undefined>(
    () => documentRef.current.levels,
  );
  const [outline, setOutline] = useState<OutlineRoot | undefined>(
    () => documentRef.current.outline,
  );
  const [connections, setConnections] = useState<
    TaskConnection[] | undefined
  >(() => documentRef.current.connections);
  const [bubbles, setBubbles] = useState<SpeechBubble[] | undefined>(
    () => documentRef.current.bubbles,
  );
  const [selectedBubbleIds, setSelectedBubbleIds] = useState<ScheduleId[]>(
    () => [],
  );
  const skipBubbleAutoSelectIdsRef = useRef<ReadonlySet<ScheduleId>>(new Set());
  const setSelectedBubbleId = useCallback((bubbleId: ScheduleId | null) => {
    setSelectedBubbleIds(bubbleId == null ? [] : [bubbleId]);
  }, []);
  const [editingMilestoneId, setEditingMilestoneId] = useState<ScheduleId | null>(
    null,
  );
  const [editingHierarchy, setEditingHierarchy] = useState<EditingHierarchy | null>(
    null,
  );
  const [addingHierarchy, setAddingHierarchy] = useState<AddingHierarchy | null>(
    null,
  );
  const [deletingHierarchy, setDeletingHierarchy] = useState<
    { kind: "category" | "group" | "outline"; id: ScheduleId } | null
  >(null);
  const prunedHiddenMilestoneGroupIdsRef = useRef<ScheduleId[]>([]);
  const displayedCollapsedRef = useRef<ReadonlySet<string>>(new Set());
  const visibleRowsRef = useRef<VisibleRow[]>([]);

  const {
    taskSelection,
    setTaskSelection,
    selectedTaskIds,
    selectedTaskId,
    selectTask,
    selectTaskWithClick,
    selectTaskFromContextMenu,
    navigateTaskSelection,
    clearSelection,
  } = useScheduleSelection();

  const {
    explanationView,
    setExplanationView,
    explanationViewRef,
    explanationOverlay,
    setExplanationOverlay,
    explanationOverlayRef,
    clearExplanationSession,
    clearExplanationView,
    clearExplanationOnHumanViewChange,
    runExplainViewAction,
    runExplainOverlayAction,
  } = useScheduleExplain({
    documentRef,
    prunedHiddenMilestoneGroupIdsRef,
    setTaskSelection,
    displayedCollapsedRef,
    visibleRowsRef,
    explainOverlayRuntime,
  });

  const {
    filters,
    setFilters,
    searchField,
    setSearchField,
    collapsed,
    setCollapsed,
    collapsedRef,
    displayedCollapsed,
    hiddenMilestoneGroupIds,
    setHiddenMilestoneGroupIds,
    setHiddenMilestoneIds,
    prunedHiddenMilestoneGroupIds,
    prunedHiddenMilestoneIds,
    hiddenMilestoneIdSet,
    visibleMilestoneGroupIds,
    milestonesForBandLayout,
    memberMap,
    assigneeFilterOptions,
    knownMemberIds,
    scheduleTags,
    toggleCollapsed,
    updateFilters,
    patchFieldFilter,
    updateFieldFilters,
    setFilterViewState,
    getFilterViewState,
    applyPartialFilterViewState,
    collapsedBubbleIds,
    collapsedBubbleIdSet,
    displayedCollapsedBubbleIdSet,
    toggleSpeechBubbleCollapsed,
    expandSpeechBubble,
    replaceCollapsedBubbleIds,
    setMilestoneGroupVisible,
    showAllMilestoneGroups,
    showOnlyMilestoneGroup,
    setMilestoneMarkVisible,
    showAllMilestoneMarks,
    showOnlyMilestoneMark,
    setSearchFieldFromUi,
    bubblesHidden,
    hideSpeechBubbles,
    showSpeechBubbles,
    toggleSpeechBubblesHidden,
  } = useScheduleFilters({
    title,
    categories,
    milestoneGroups,
    milestones,
    levels,
    outline,
    memberCatalog,
    memberCatalogSettled,
    statuses,
    statusCatalogSettled,
    effectiveFieldDefs,
    fieldExtensionCatalogSettled,
    explanationView,
    clearExplanationOnHumanViewChange,
    setTaskSelection,
    clearSpeechBubbleSelection: () => setSelectedBubbleId(null),
  });

  displayedCollapsedRef.current = displayedCollapsed;
  prunedHiddenMilestoneGroupIdsRef.current = prunedHiddenMilestoneGroupIds;

  const {
    lineageTaskId,
    setLineageTaskId,
    lineageIncludesConnections,
    setLineageIncludesConnections,
    lineageIds,
    lineageTask,
    toggleLineage,
    showLineage,
    showLineageWithConnections,
    clearLineage,
  } = useScheduleLineage({
    documentRef,
    title,
    categories,
    milestoneGroups,
    milestones,
    levels,
    outline,
    connections,
    selectedTaskId,
    clearExplanationOnHumanViewChange,
  });

  const [duplicatingTaskId, setDuplicatingTaskId] = useState<ScheduleId | null>(
    null,
  );
  const [editingNoteTaskId, setEditingNoteTaskId] = useState<ScheduleId | null>(
    null,
  );
  const explainTaskIds = useMemo(
    () => explainTaskIdsForFilter(explanationView),
    [explanationView],
  );
  const [reorderPreview, setReorderPreview] = useState<
    | {
        kind: "task";
        taskId: ScheduleId;
        targetGroupId: ScheduleId;
        insertIndex: number;
      }
    | { kind: "category"; categoryId: ScheduleId; insertIndex: number }
    | {
        kind: "group";
        groupId: ScheduleId;
        targetCategoryId: ScheduleId;
        insertIndex: number;
      }
    | null
  >(null);
  const [diskEpoch, setDiskEpoch] = useState(0);
  const [hierarchyEditorRelaxedMismatch, setHierarchyEditorRelaxedMismatch] =
    useState(false);
  const today = useToday();

  const pruneUiForDocument = useCallback((snapshot: DocumentSnapshot) => {
    setTaskSelection((current) =>
      pruneSelectionAndLineageForDocument(snapshot, current, null).taskSelection,
    );
    setDuplicatingTaskId((current) =>
      current != null &&
      findTaskInDocument(snapshot.categories, snapshot.outline, current)
        ? current
        : null,
    );
    setEditingNoteTaskId((current) =>
      current != null &&
      findTaskInDocument(snapshot.categories, snapshot.outline, current)
        ? current
        : null,
    );
    setLineageTaskId((current) => {
      const pruned = pruneSelectionAndLineageForDocument(
        snapshot,
        emptyTaskSelection(),
        current,
      );
      if (pruned.clearLineageIncludesConnections) {
        setLineageIncludesConnections(false);
      }
      return pruned.lineageTaskId;
    });
    setEditingMilestoneId((current) =>
      current != null &&
      snapshot.milestones.some((milestone) => milestone.id === current)
        ? current
        : null,
    );
    setEditingHierarchy((current) => {
      if (current == null) return null;
      if (current.kind === "category") {
        return snapshot.categories.some((category) => category.id === current.id)
          ? current
          : null;
      }
      const exists = snapshot.categories.some((category) =>
        category.groups.some((group) => group.id === current.id),
      );
      return exists ? current : null;
    });
    setSelectedBubbleIds((current) => {
      const liveIds = new Set(
        snapshot.bubbles?.map((bubble) => bubble.id) ?? [],
      );
      return current.filter((id) => liveIds.has(id));
    });
  }, [setLineageIncludesConnections]);

  const documentCommitBridgeRef = useRef<ScheduleDocumentCommitBridge>(null!);
  documentCommitBridgeRef.current = {
    setTitle,
    setCategories,
    setMilestoneGroups,
    setMilestones,
    setLevels,
    setOutline,
    setConnections,
    setBubbles,
    setHiddenMilestoneGroupIds,
    setHiddenMilestoneIds,
    setTaskSelection,
    setLineageTaskId,
    setDuplicatingTaskId,
    setEditingNoteTaskId,
    setEditingMilestoneId,
    setEditingHierarchy,
    setAddingHierarchy,
    setDeletingHierarchy,
    setCollapsed,
    setFilters,
    setSearchField,
    setExplanationView,
    setExplanationOverlay,
    setDiskEpoch,
    setReorderPreview,
    pruneUiForDocument,
    skipBubbleAutoSelectIdsRef,
    applyPartialFilterViewState,
    clearExplanationSession,
    explanationViewRef,
    explanationOverlayRef,
  } as ScheduleDocumentCommitBridge;

  const {
    historyUi,
    commitDocument,
    commitCategories,
    commitMilestones,
    getDocumentSnapshot,
    getCanonicalJson,
    replaceScheduleDocument,
    applyMergedDocument,
    replaceDocument,
    reloadDocumentFromDisk,
    undo,
    redo,
  } = useScheduleDocumentCommit({
    initialTitle,
    initialCategories,
    initialMilestoneGroups,
    initialMilestones,
    effectiveFieldDefs,
    documentRef,
    bridgeRef: documentCommitBridgeRef,
    blockDocumentEditsRef,
    onHistoryUndoApplied,
    onHistoryRedoApplied,
  });

  const commitLevelDefinitions = useCallback(
    (draft: ScheduleLevelDef[], hadDocumentLevels: boolean) => {
      if (blockDocumentEditsRef?.current) return;
      commitDocument((current) => {
        const result = applyLevelEditorCommit(
          current,
          draft,
          hadDocumentLevels,
        );
        setHierarchyEditorRelaxedMismatch(result.editorRelaxedMismatch);
        return result.next;
      });
    },
    [blockDocumentEditsRef, commitDocument],
  );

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
    [blockDocumentEditsRef, commitDocument],
  );

  const hierarchyLayout = useMemo(
    () =>
      hierarchyLayoutContext({
        schemaVersion: SCHEDULE_SCHEMA_VERSION,
        title,
        categories,
        milestoneGroups,
        milestones,
        levels,
        outline,
      }),
    [categories, levels, milestoneGroups, milestones, outline, title],
  );

  const hierarchyLayoutForMenus = useMemo(
    () =>
      hierarchyEditorRelaxedMismatch
        ? { ...hierarchyLayout, aligned: true }
        : hierarchyLayout,
    [hierarchyEditorRelaxedMismatch, hierarchyLayout],
  );

  useEffect(() => {
    if (hierarchyLayout.aligned) {
      setHierarchyEditorRelaxedMismatch(false);
    }
  }, [hierarchyLayout.aligned]);

  const hierarchyRowOptions = useMemo(
    () => ({
      levels: levels ?? null,
      outline,
      useLegacyCategoryRows: hierarchyLayout.useLegacyCategoryRows,
      levelCount: hierarchyLayout.levelCount,
    }),
    [hierarchyLayout, levels, outline],
  );

  const hierarchyLevelBanner = useMemo(() => {
    if (levels == null || levels.length === 0) return null;
    if (!hierarchyLayout.aligned) return null;
    return levelBannerText(levels);
  }, [hierarchyLayout.aligned, levels]);

  const usesOutlineStorage = useMemo(
    () =>
      scheduleStoresTasksInOutline({
        categories,
        levels,
        outline,
      }),
    [categories, levels, outline],
  );

  const taskParentBranches = useMemo(() => {
    if (!usesOutlineStorage || outline == null || levels == null) return [];
    if (levels.length <= 1) return [];
    return taskParentBranchesInOutline(outline, levels.length);
  }, [levels, outline, usesOutlineStorage]);

  const getDocumentTitle = useCallback(() => documentRef.current.title, [documentRef]);

  const baseVisibleRows = useMemo(
    () =>
      computeVisibleRows(
        categories,
        filters,
        displayedCollapsed,
        today,
        memberMap,
        rowHeight,
        lineageIds,
        statuses,
        hierarchyRowOptions,
        effectiveFieldDefs,
        explainTaskIds,
      ),
    [
      categories,
      displayedCollapsed,
      effectiveFieldDefs,
      explainTaskIds,
      filters,
      hierarchyRowOptions,
      lineageIds,
      memberMap,
      rowHeight,
      statuses,
      today,
    ],
  );

  const displayOutline = useMemo(() => {
    if (!usesOutlineStorage || outline == null || reorderPreview?.kind !== "task") {
      return outline;
    }
    const levelCount = hierarchyLayout.levelCount;
    const owner = findOutlineTaskOwner(
      outline,
      reorderPreview.taskId,
      levelCount,
    );
    if (owner == null) return outline;
    if (
      levelCount === 1 ||
      owner.parentBranchId === reorderPreview.targetGroupId
    ) {
      return reorderTaskInOutlineParent(
        outline,
        reorderPreview.taskId,
        reorderPreview.insertIndex,
        levelCount,
      );
    }
    if (!hierarchyLayout.aligned) return outline;
    return moveTaskToOutlineParent(
      outline,
      reorderPreview.taskId,
      reorderPreview.targetGroupId,
      reorderPreview.insertIndex,
      levelCount,
    );
  }, [
    hierarchyLayout.aligned,
    hierarchyLayout.levelCount,
    outline,
    reorderPreview,
    usesOutlineStorage,
  ]);

  const displayCategories = useMemo(() => {
    if (reorderPreview == null) return categories;
    if (reorderPreview.kind === "task") {
      if (usesOutlineStorage) return categories;
      const owner = findTaskOwner(categories, reorderPreview.taskId);
      if (owner?.groupId === reorderPreview.targetGroupId) {
        return reorderTaskInGroup(
          categories,
          reorderPreview.taskId,
          reorderPreview.insertIndex,
        );
      }
      return moveTaskToGroup(
        categories,
        reorderPreview.taskId,
        reorderPreview.targetGroupId,
        reorderPreview.insertIndex,
      );
    }
    if (reorderPreview.kind === "group") {
      return moveGroupToCategory(
        categories,
        reorderPreview.groupId,
        reorderPreview.targetCategoryId,
        reorderPreview.insertIndex,
      );
    }
    return reorderCategories(
      categories,
      reorderPreview.categoryId,
      reorderPreview.insertIndex,
    );
  }, [categories, reorderPreview, usesOutlineStorage]);

  const hierarchyRowOptionsForDisplay = useMemo(
    () => ({
      levels: levels ?? null,
      outline: displayOutline,
      useLegacyCategoryRows: hierarchyLayout.useLegacyCategoryRows,
      levelCount: hierarchyLayout.levelCount,
    }),
    [displayOutline, hierarchyLayout, levels],
  );

  const visibleRows = useMemo(
    () =>
      computeVisibleRows(
        displayCategories,
        filters,
        displayedCollapsed,
        today,
        memberMap,
        rowHeight,
        lineageIds,
        statuses,
        hierarchyRowOptionsForDisplay,
        effectiveFieldDefs,
        explainTaskIds,
      ),
    [
      displayedCollapsed,
      displayCategories,
      effectiveFieldDefs,
      explainTaskIds,
      filters,
      hierarchyRowOptionsForDisplay,
      lineageIds,
      memberMap,
      rowHeight,
      statuses,
      today,
    ],
  );
  visibleRowsRef.current = visibleRows;

  const displayVisibleRows = useMemo(() => {
    if (
      !explanationOverlayActive(explanationOverlay) ||
      explanationOverlay.patterns.length === 0
    ) {
      return visibleRows;
    }
    return buildDisplayVisibleRowsWithExplanationTrials(
      visibleRows,
      explanationOverlay.patterns,
      rowHeight,
    );
  }, [explanationOverlay, rowHeight, visibleRows]);
  const displayVisibleRowsRef = useRef(displayVisibleRows);
  displayVisibleRowsRef.current = displayVisibleRows;

  const cancelReorder = useCallback(() => {
    setReorderPreview(null);
  }, [setReorderPreview]);

  const previewTaskReorder = useCallback(
    (taskId: ScheduleId, targetGroupId: ScheduleId, insertIndex: number) => {
      if (blockDocumentEditsRef?.current) return;
      setReorderPreview({
        kind: "task",
        taskId,
        targetGroupId,
        insertIndex,
      });
    },
    [blockDocumentEditsRef, setReorderPreview],
  );

  const commitTaskReorder = useCallback(
    (taskId: ScheduleId, targetGroupId: ScheduleId, insertIndex: number) => {
      if (blockDocumentEditsRef?.current) {
        setReorderPreview(null);
        return;
      }
      setReorderPreview(null);
      if (usesOutlineStorage && outline != null) {
        const levelCount = hierarchyLayout.levelCount;
        const owner = findOutlineTaskOwner(outline, taskId, levelCount);
        if (owner == null) return;
        const sameParent =
          levelCount === 1 ||
          owner.parentBranchId === targetGroupId;
        if (sameParent) {
          const currentIndex = tasksInOutlineParent(
            outline,
            owner.parentBranchId,
            levelCount,
          ).findIndex((task) => task.id === taskId);
          if (currentIndex === insertIndex) return;
          commitDocument((current) => ({
            ...current,
            outline: reorderTaskInOutlineParent(
              current.outline ?? [],
              taskId,
              insertIndex,
              levelCount,
            ),
          }));
          return;
        }
        if (!hierarchyLayout.aligned) return;
        const next = moveTaskToOutlineParent(
          outline,
          taskId,
          targetGroupId,
          insertIndex,
          levelCount,
        );
        commitDocument((current) => ({ ...current, outline: next }));
        return;
      }
      const owner = findTaskOwner(categories, taskId);
      if (owner == null) return;
      if (owner.groupId === targetGroupId) {
        const currentIndex = taskIndexInGroup(categories, taskId);
        if (currentIndex == null || currentIndex === insertIndex) return;
        commitCategories((prev) =>
          reorderTaskInGroup(prev, taskId, insertIndex),
        );
        return;
      }
      if (!hierarchyLayout.aligned) return;
      const next = moveTaskToGroup(
        categories,
        taskId,
        targetGroupId,
        insertIndex,
      );
      if (next === categories) return;
      commitCategories(() => next);
    },
    [
      blockDocumentEditsRef,
      categories,
      commitCategories,
      commitDocument,
      hierarchyLayout.aligned,
      hierarchyLayout.levelCount,
      outline,
      setReorderPreview,
      usesOutlineStorage,
    ],
  );

  const previewCategoryReorder = useCallback(
    (categoryId: ScheduleId, insertIndex: number) => {
      if (blockDocumentEditsRef?.current) return;
      setReorderPreview({ kind: "category", categoryId, insertIndex });
    },
    [blockDocumentEditsRef, setReorderPreview],
  );

  const commitCategoryReorder = useCallback(
    (categoryId: ScheduleId, insertIndex: number) => {
      if (blockDocumentEditsRef?.current) {
        setReorderPreview(null);
        return;
      }
      const currentIndex = categoryIndex(categories, categoryId);
      setReorderPreview(null);
      if (currentIndex == null || currentIndex === insertIndex) return;
      commitCategories((prev) => reorderCategories(prev, categoryId, insertIndex));
    },
    [blockDocumentEditsRef, categories, commitCategories, setReorderPreview],
  );

  const previewGroupReorder = useCallback(
    (
      groupId: ScheduleId,
      targetCategoryId: ScheduleId,
      insertIndex: number,
    ) => {
      if (blockDocumentEditsRef?.current) return;
      setReorderPreview({
        kind: "group",
        groupId,
        targetCategoryId,
        insertIndex,
      });
    },
    [blockDocumentEditsRef, setReorderPreview],
  );

  const commitGroupReorder = useCallback(
    (
      groupId: ScheduleId,
      targetCategoryId: ScheduleId,
      insertIndex: number,
    ) => {
      if (blockDocumentEditsRef?.current) {
        setReorderPreview(null);
        return;
      }
      setReorderPreview(null);
      const next = moveGroupToCategory(
        categories,
        groupId,
        targetCategoryId,
        insertIndex,
      );
      if (next === categories) return;
      commitCategories(() => next);
    },
    [blockDocumentEditsRef, categories, commitCategories, setReorderPreview],
  );

  const reorderInsertMarkerY = useMemo(() => {
    if (reorderPreview == null) return null;
    if (reorderPreview.kind === "category") {
      const spans = visibleCategorySpans(displayCategories, visibleRows, rowHeight);
      if (spans == null) return null;
      return categoryInsertMarkerY(reorderPreview.insertIndex, spans);
    }
    if (reorderPreview.kind === "group") {
      const spans = visibleGroupSpans(
        displayCategories,
        reorderPreview.targetCategoryId,
        visibleRows,
        rowHeight,
      );
      if (spans == null) return null;
      return groupInsertMarkerY(reorderPreview.insertIndex, spans);
    }
    const owner = findTaskOwner(displayCategories, reorderPreview.taskId);
    if (owner == null) return null;
    const groupRows = visibleGroupTaskRows(
      displayCategories,
      reorderPreview.targetGroupId,
      visibleRows,
    );
    if (groupRows == null) return null;
    return insertMarkerY(
      reorderPreview.insertIndex,
      rowHeight,
      groupRows,
    );
  }, [displayCategories, reorderPreview, rowHeight, visibleRows]);

  const moveTaskByDays = useCallback(
    (taskId: ScheduleId, deltaDays: number) => {
      if (deltaDays === 0) return;
      if (usesOutlineStorage) {
        commitDocument((current) => ({
          ...current,
          outline: mapAllTasksInOutline(current.outline ?? [], (task) => {
            if (task.id !== taskId) return task;
            return {
              ...task,
              start: isoDate(addDays(parseDate(task.start), deltaDays)),
              end: isoDate(addDays(parseDate(task.end), deltaDays)),
            };
          }),
        }));
        return;
      }
      commitCategories((prev) =>
        mapTasks(prev, (task) => {
          if (task.id !== taskId) return task;
          return {
            ...task,
            start: isoDate(addDays(parseDate(task.start), deltaDays)),
            end: isoDate(addDays(parseDate(task.end), deltaDays)),
          };
        }),
      );
    },
    [commitCategories, commitDocument, usesOutlineStorage],
  );

  const moveSelectedTasksByDays = useCallback(
    (taskIds: readonly ScheduleId[], deltaDays: number) => {
      if (deltaDays === 0 || taskIds.length === 0) return;
      const idSet = new Set(taskIds);
      if (usesOutlineStorage) {
        commitDocument((current) => ({
          ...current,
          outline: mapAllTasksInOutline(current.outline ?? [], (task) => {
            if (!idSet.has(task.id)) return task;
            return {
              ...task,
              start: isoDate(addDays(parseDate(task.start), deltaDays)),
              end: isoDate(addDays(parseDate(task.end), deltaDays)),
            };
          }),
        }));
        return;
      }
      commitCategories((prev) =>
        mapTasks(prev, (task) => {
          if (!idSet.has(task.id)) return task;
          return {
            ...task,
            start: isoDate(addDays(parseDate(task.start), deltaDays)),
            end: isoDate(addDays(parseDate(task.end), deltaDays)),
          };
        }),
      );
    },
    [commitCategories, commitDocument, usesOutlineStorage],
  );

  const setTaskStart = useCallback(
    (taskId: ScheduleId, start: string) => {
      if (usesOutlineStorage) {
        commitDocument((current) => ({
          ...current,
          outline: mapAllTasksInOutline(current.outline ?? [], (task) => {
            if (task.id !== taskId) return task;
            const end = start > task.end ? start : task.end;
            return { ...task, start, end };
          }),
        }));
        return;
      }
      commitCategories((prev) =>
        mapTasks(prev, (task) => {
          if (task.id !== taskId) return task;
          const end = start > task.end ? start : task.end;
          return { ...task, start, end };
        }),
      );
    },
    [commitCategories, commitDocument, usesOutlineStorage],
  );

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

  const openMilestoneEdit = useCallback((id: ScheduleId) => {
    setEditingMilestoneId(id);
  }, []);

  const closeMilestoneEdit = useCallback(() => {
    setEditingMilestoneId(null);
  }, []);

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
    [commitMilestones, editingMilestoneId, hiddenMilestoneGroupIds],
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

  const editingMilestone = useMemo(
    () => milestones.find((milestone) => milestone.id === editingMilestoneId) ?? null,
    [editingMilestoneId, milestones],
  );

  const openHierarchyEdit = useCallback(
    (kind: "category" | "group" | "outline", id: ScheduleId) => {
      setEditingHierarchy({ kind, id });
    },
    [],
  );

  const closeHierarchyEdit = useCallback(() => {
    setEditingHierarchy(null);
  }, []);

  const saveHierarchyName = useCallback(
    (rawName: string): string | null => {
      if (editingHierarchy == null) return "名前を保存できませんでした";
      if (editingHierarchy.kind === "outline") {
        const current = documentRef.current;
        if (current.outline == null) return "名前を保存できませんでした";
        const result = renameOutlineBranch(
          current.outline,
          editingHierarchy.id,
          rawName,
        );
        if (result.error) return result.error;
        if (result.changed) {
          commitDocument((doc) => ({ ...doc, outline: result.outline }));
        }
        setEditingHierarchy(null);
        return null;
      }
      const current = documentRef.current.categories;
      const result =
        editingHierarchy.kind === "category"
          ? renameCategory(current, editingHierarchy.id, rawName)
          : renameGroup(current, editingHierarchy.id, rawName);
      if (result.error) return result.error;
      if (result.changed) {
        commitCategories(() => result.categories);
      }
      setEditingHierarchy(null);
      return null;
    },
    [commitCategories, commitDocument, editingHierarchy],
  );

  const addingHierarchyTarget = useMemo((): {
    title: string;
    initialName: string;
  } | null => {
    if (addingHierarchy == null) return null;
    if (addingHierarchy.kind === "outline-toolbar") return null;
    if (addingHierarchy.kind === "category" || addingHierarchy.kind === "category-end") {
      return { title: "カテゴリを追加", initialName: "" };
    }
    if (addingHierarchy.kind === "group") {
      return { title: "グループを追加", initialName: "" };
    }
    if (addingHierarchy.kind === "outline-sibling" && outline != null) {
      const levelIndex = findOutlineBranchLevelIndex(
        outline,
        addingHierarchy.afterBranchId,
      );
      const label = hierarchyLevelLabel(levels, levelIndex, "階層");
      return { title: `${label}を追加`, initialName: "" };
    }
    if (addingHierarchy.kind === "outline-child" && outline != null) {
      const parentIndex = findOutlineBranchLevelIndex(
        outline,
        addingHierarchy.parentBranchId,
      );
      const childIndex =
        parentIndex == null ? null : parentIndex + 1;
      const label = hierarchyLevelLabel(levels, childIndex, "階層");
      return { title: `${label}を追加`, initialName: "" };
    }
    return { title: "階層を追加", initialName: "" };
  }, [addingHierarchy, levels, outline]);

  const openAddCategoryAfter = useCallback((afterCategoryId: ScheduleId) => {
    setAddingHierarchy({ kind: "category", afterCategoryId });
  }, []);

  const openAddCategoryAtEnd = useCallback(() => {
    setAddingHierarchy({ kind: "category-end" });
  }, []);

  const openAddOutlineHeadingFromToolbar = useCallback(() => {
    setAddingHierarchy({ kind: "outline-toolbar" });
  }, []);

  const openAddOutlineSiblingAfter = useCallback((afterBranchId: ScheduleId) => {
    setAddingHierarchy({ kind: "outline-sibling", afterBranchId });
  }, []);

  const openAddOutlineChild = useCallback((parentBranchId: ScheduleId) => {
    setAddingHierarchy({ kind: "outline-child", parentBranchId });
  }, []);

  const openAddGroupToCategory = useCallback((categoryId: ScheduleId) => {
    setAddingHierarchy({ kind: "group", categoryId, afterGroupId: null });
  }, []);

  const openAddGroupAfter = useCallback((afterGroupId: ScheduleId) => {
    for (const category of documentRef.current.categories) {
      if (category.groups.some((group) => group.id === afterGroupId)) {
        setAddingHierarchy({
          kind: "group",
          categoryId: category.id,
          afterGroupId,
        });
        return;
      }
    }
  }, []);

  const closeAddingHierarchy = useCallback(() => {
    setAddingHierarchy(null);
  }, []);

  const saveHierarchyAdd = useCallback(
    (rawName: string): string | null => {
      if (addingHierarchy == null) return "追加できませんでした";
      if (addingHierarchy.kind === "outline-toolbar") {
        return "追加できませんでした";
      }
      const current = documentRef.current;
      const taken = collectTakenIds(current);
      const allocateId = () => {
        const id = uniqueScheduleId(taken);
        taken.add(id);
        return id;
      };
      if (
        addingHierarchy.kind === "outline-sibling" ||
        addingHierarchy.kind === "outline-child"
      ) {
        if (current.outline == null || levels == null || levels.length <= 1) {
          return "追加できませんでした";
        }
        const levelCount = levels.length;
        const newBranchId = allocateId();
        const result =
          addingHierarchy.kind === "outline-sibling"
            ? insertOutlineSiblingAfter(
                current.outline,
                addingHierarchy.afterBranchId,
                levelCount,
                levels,
                rawName,
                newBranchId,
                allocateId,
              )
            : appendOutlineChildBranch(
                current.outline,
                addingHierarchy.parentBranchId,
                levelCount,
                levels,
                rawName,
                newBranchId,
                allocateId,
              );
        if (result.error) return result.error;
        if (result.changed) {
          commitDocument((doc) => ({ ...doc, outline: result.outline }));
        }
        setAddingHierarchy(null);
        return null;
      }
      if (addingHierarchy.kind === "category") {
        const newCategoryId = allocateId();
        const newGroupId = allocateId();
        const result = insertCategoryAfter(
          current.categories,
          addingHierarchy.afterCategoryId,
          rawName,
          newCategoryId,
          newGroupId,
        );
        if (result.error) return result.error;
        if (result.changed) {
          commitCategories(() => result.categories);
        }
        setAddingHierarchy(null);
        return null;
      }
      if (addingHierarchy.kind === "category-end") {
        const newCategoryId = allocateId();
        const newGroupId = allocateId();
        const result = appendCategoryAtEnd(
          current.categories,
          rawName,
          newCategoryId,
          newGroupId,
        );
        if (result.error) return result.error;
        if (result.changed) {
          commitCategories(() => result.categories);
        }
        setAddingHierarchy(null);
        return null;
      }
      if (addingHierarchy.kind === "group") {
        const newGroupId = allocateId();
        const result =
          addingHierarchy.afterGroupId == null
            ? appendGroupToCategory(
                current.categories,
                addingHierarchy.categoryId,
                rawName,
                newGroupId,
              )
            : insertGroupAfter(
                current.categories,
                addingHierarchy.afterGroupId,
                rawName,
                newGroupId,
              );
        if (result.error) return result.error;
        if (result.changed) {
          commitCategories(() => result.categories);
        }
        setAddingHierarchy(null);
        return null;
      }
      return "追加できませんでした";
    },
    [addingHierarchy, commitCategories, commitDocument, levels],
  );

  const outlineHeadingAddOpen = addingHierarchy?.kind === "outline-toolbar";

  const saveOutlineHeadingAdd = useCallback(
    (
      levelIndex: number,
      parentBranchId: ScheduleId | null,
      rawName: string,
    ): string | null => {
      const current = documentRef.current;
      if (hierarchyLayout.useLegacyCategoryRows) {
        const taken = collectTakenIds(current);
        const allocateId = () => {
          const id = uniqueScheduleId(taken);
          taken.add(id);
          return id;
        };
        const newCategoryId = allocateId();
        const newGroupId = allocateId();
        const result = appendLegacyHeadingFromToolbar(
          current.categories,
          levelIndex,
          parentBranchId,
          rawName,
          newCategoryId,
          newGroupId,
        );
        if (result.error) return result.error;
        if (result.changed) {
          commitCategories(() => result.categories);
        }
        setAddingHierarchy(null);
        return null;
      }
      if (current.outline == null || levels == null || levels.length <= 1) {
        return "追加できませんでした";
      }
      const levelCount = levels.length;
      const taken = collectTakenIds(current);
      const allocateId = () => {
        const id = uniqueScheduleId(taken);
        taken.add(id);
        return id;
      };
      const newBranchId = allocateId();
      const result = appendOutlineHeadingAtLevel(
        current.outline,
        levelCount,
        levels,
        levelIndex,
        parentBranchId,
        rawName,
        newBranchId,
        allocateId,
      );
      if (result.error) return result.error;
      if (result.changed) {
        commitDocument((doc) => ({ ...doc, outline: result.outline }));
      }
      setAddingHierarchy(null);
      return null;
    },
    [commitCategories, commitDocument, hierarchyLayout.useLegacyCategoryRows, levels],
  );

  const openDeleteHierarchy = useCallback(
    (kind: "category" | "group" | "outline", id: ScheduleId) => {
      setDeletingHierarchy({ kind, id });
    },
    [],
  );

  const closeDeleteHierarchy = useCallback(() => {
    setDeletingHierarchy(null);
  }, []);

  const deletingHierarchyTarget = useMemo(
    () =>
      findDeletingHierarchyTarget(categories, outline, levels, deletingHierarchy),
    [categories, deletingHierarchy, levels, outline],
  );

  const confirmDeleteHierarchy = useCallback(() => {
    if (deletingHierarchy == null) return;
    const { kind, id } = deletingHierarchy;
    setDeletingHierarchy(null);
    if (kind === "outline") {
      commitDocument((current) => {
        if (current.outline == null) return current;
        const deleted = collectDisappearingRowIdsForOutlineBranch(current.outline, id);
        return {
          ...current,
          outline: removeOutlineBranch(current.outline, id),
          bubbles: removeBubblesForDeletedRows(current.bubbles, deleted),
        };
      });
      return;
    }
    commitDocument((current) => {
      const deleted =
        kind === "category"
          ? collectDisappearingRowIdsForCategory(current.categories, id)
          : new Set<ScheduleId>([id]);
      return {
        ...current,
        categories:
          kind === "category"
            ? removeCategory(current.categories, id)
            : removeGroup(current.categories, id),
        bubbles: removeBubblesForDeletedRows(current.bubbles, deleted),
      };
    });
  }, [commitDocument, deletingHierarchy]);

  const editingHierarchyTarget = useMemo(
    () => findHierarchyTarget(categories, outline, levels, editingHierarchy),
    [categories, editingHierarchy, levels, outline],
  );

  const setTaskEnd = useCallback(
    (taskId: ScheduleId, end: string) => {
      const update = (task: Task) => {
        if (task.id !== taskId) return task;
        const next = end < task.start ? task.start : end;
        return { ...task, end: next };
      };
      if (usesOutlineStorage) {
        commitDocument((current) => ({
          ...current,
          outline: mapAllTasksInOutline(current.outline ?? [], update),
        }));
        return;
      }
      commitCategories((prev) => mapTasks(prev, update));
    },
    [commitCategories, commitDocument, usesOutlineStorage],
  );

  const shiftTaskEndByDays = useCallback(
    (taskId: ScheduleId, deltaDays: number) => {
      if (deltaDays === 0) return;
      const update = (task: Task) => {
        if (task.id !== taskId) return task;
        const end = isoDate(addDays(parseDate(task.end), deltaDays));
        const next = end < task.start ? task.start : end;
        return { ...task, end: next };
      };
      if (usesOutlineStorage) {
        commitDocument((current) => ({
          ...current,
          outline: mapAllTasksInOutline(current.outline ?? [], update),
        }));
        return;
      }
      commitCategories((prev) => mapTasks(prev, update));
    },
    [commitCategories, commitDocument, usesOutlineStorage],
  );

  const openEditDialog = useCallback(
    (task: Task) => {
      setDuplicatingTaskId(null);
      selectTask(task.id);
    },
    [selectTask],
  );

  const openDuplicateDialog = useCallback((taskId: ScheduleId) => {
    setEditingNoteTaskId(null);
    setDuplicatingTaskId(taskId);
  }, []);

  const closeDuplicateDialog = useCallback(() => {
    setDuplicatingTaskId(null);
  }, []);

  const openTaskNoteDialog = useCallback((taskId: ScheduleId) => {
    setEditingNoteTaskId(taskId);
  }, []);

  const closeTaskNoteDialog = useCallback(() => {
    setEditingNoteTaskId(null);
  }, []);

  const setTaskConfidence = useCallback(
    (taskId: ScheduleId, confidence: Task["confidence"]) => {
      const update = (task: Task) =>
        task.id === taskId ? { ...task, confidence } : task;
      if (usesOutlineStorage) {
        commitDocument((current) => ({
          ...current,
          outline: mapAllTasksInOutline(current.outline ?? [], update),
        }));
        return;
      }
      commitCategories((prev) => mapTasks(prev, update));
    },
    [commitCategories, commitDocument, usesOutlineStorage],
  );

  const saveTaskNote = useCallback(
    (taskId: ScheduleId, rawNote: string) => {
      const update = (task: Task) =>
        task.id === taskId ? applyTaskNote(task, rawNote) : task;
      if (usesOutlineStorage) {
        commitDocument((current) => ({
          ...current,
          outline: mapAllTasksInOutline(current.outline ?? [], update),
        }));
        return;
      }
      commitCategories((prev) => mapTasks(prev, update));
    },
    [commitCategories, commitDocument, usesOutlineStorage],
  );

  const applyTaskPatch = useCallback(
    (taskId: ScheduleId, patch: TaskEditPatch): string | null => {
      const roundedProgress = Math.round(patch.progress);
      const fieldError = validateTaskEdit({
        name: patch.name,
        start: patch.start,
        end: patch.end,
        progress: roundedProgress,
      });
      if (fieldError) {
        return fieldError;
      }
      const current = documentRef.current;
      if (usesOutlineStorage && current.outline != null) {
        const result = outlineAfterTaskEdit(
          current.outline,
          current.milestones,
          title,
          taskId,
          { ...patch, progress: roundedProgress },
        );
        if (!result.ok) return result.message;
        commitDocument((doc) => ({ ...doc, outline: result.outline }));
        return null;
      }
      const result = categoriesAfterTaskEdit(
        current.categories,
        current.milestones,
        title,
        taskId,
        { ...patch, progress: roundedProgress },
      );
      if (!result.ok) return result.message;
      commitCategories(() => result.categories);
      return null;
    },
    [commitCategories, commitDocument, title, usesOutlineStorage],
  );

  const applyBulkTaskDraft = useCallback(
    (taskIds: readonly ScheduleId[], draft: BulkTaskDraft): string | null => {
      const current = documentRef.current;
      if (usesOutlineStorage && current.outline != null) {
        const result = applyBulkTaskEditOutline(
          current.outline,
          current.milestones,
          title,
          taskIds,
          draft,
        );
        if (!result.ok) return result.message;
        commitDocument((doc) => ({
          ...doc,
          outline: result.outline,
        }));
        return null;
      }
      const result = applyBulkTaskEdit(
        current.categories,
        current.milestones,
        title,
        taskIds,
        draft,
      );
      if (!result.ok) return result.message;
      commitDocument((doc) => ({
        ...doc,
        categories: result.categories,
      }));
      return null;
    },
    [commitDocument, title, usesOutlineStorage],
  );

  const appendTaskTag = useCallback(
    (taskId: ScheduleId, rawTag: string): string | null => {
      const current = documentRef.current;
      if (usesOutlineStorage && current.outline != null) {
        let duplicate = false;
        commitDocument((doc) => {
          const result = addTaskTagInOutline(doc.outline ?? [], taskId, rawTag);
          duplicate = result.duplicate;
          return { ...doc, outline: result.outline };
        });
        if (duplicate) return "このタスクには、同じタグが付いています。";
        return null;
      }
      let duplicate = false;
      commitCategories((prev) => {
        const result = addTaskTag(prev, taskId, rawTag);
        duplicate = result.duplicate;
        return result.categories;
      });
      if (duplicate) return "このタスクには、同じタグが付いています。";
      return null;
    },
    [commitCategories, commitDocument, usesOutlineStorage],
  );

  const setTaskFieldValue = useCallback(
    (taskId: ScheduleId, fieldKey: string, raw: string): string | null => {
      const current = documentRef.current;
      const def = fieldDefByKey(effectiveFieldDefs, fieldKey);
      if (def == null) {
        return "追加項目の定義がありません";
      }
      const parsed = parseTaskFieldInput(def, raw);
      if (!parsed.ok) return parsed.message;
      const task = findTaskInDocument(
        current.categories,
        current.outline,
        taskId,
      );
      if (task == null) return "タスクがありません";
      const currentValue = task.fieldValues?.[fieldKey];
      const nextValue = parsed.value;
      if (currentValue === nextValue) return null;
      if (currentValue === undefined && nextValue === undefined) return null;
      if (usesOutlineStorage && current.outline != null) {
        commitDocument((doc) => ({
          ...doc,
          outline: setTaskFieldValueInOutline(
            doc.outline ?? [],
            taskId,
            def,
            nextValue,
          ),
        }));
        return null;
      }
      commitCategories((prev) =>
        setTaskFieldValueOnCategories(prev, taskId, def, nextValue),
      );
      return null;
    },
    [commitCategories, commitDocument, effectiveFieldDefs, usesOutlineStorage],
  );

  const setTaskTodos = useCallback(
    (taskId: ScheduleId, items: TaskTodoItem[]) => {
      const current = documentRef.current;
      if (usesOutlineStorage && current.outline != null) {
        commitDocument((doc) => ({
          ...doc,
          outline: setTaskTodosInOutline(doc.outline ?? [], taskId, items),
        }));
        return null;
      }
      commitCategories((prev) =>
        setTaskTodosOnCategories(prev, taskId, items),
      );
      return null;
    },
    [commitCategories, commitDocument, usesOutlineStorage],
  );

  const dropTaskTag = useCallback(
    (taskId: ScheduleId, tag: string) => {
      const current = documentRef.current;
      if (usesOutlineStorage && current.outline != null) {
        commitDocument((doc) => ({
          ...doc,
          outline: removeTaskTagInOutline(doc.outline ?? [], taskId, tag),
        }));
        return;
      }
      commitCategories((prev) => removeTaskTag(prev, taskId, tag));
    },
    [commitCategories, commitDocument, usesOutlineStorage],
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
    [commitDocument],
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
    [commitDocument],
  );

  const addTask = useCallback(
    (input: {
      name: string;
      start: string;
      end: string;
      category: string;
      group: string;
      parentBranchId?: ScheduleId;
    }) => {
      const current = documentRef.current;
      const currentCategories = current.categories;
      if (
        usesOutlineStorage &&
        current.outline != null &&
        current.levels != null
      ) {
        const levelCount = current.levels.length;
        const parentBranchId =
          levelCount === 1 ? null : input.parentBranchId ?? null;
        if (levelCount > 1 && parentBranchId == null) return null;
        if (!input.name.trim()) return null;
        const taken = collectScheduleIds(
          currentCategories,
          current.milestoneGroups,
          current.milestones,
        );
        for (const outlineId of collectOutlineIds(current.outline)) {
          taken.add(outlineId);
        }
        const name = input.name.trim();
        const id = uniqueScheduleId(taken);
        const fieldValues = defaultFieldValuesForNewTask(effectiveFieldDefs);
        const task: Task = {
          id,
          name,
          start: input.start,
          end: input.end,
          assigneeIds: [],
          status: defaultStatusId(statuses),
          progress: 0,
          confidence: "tentative",
          predecessors: [],
          milestoneId: null,
          ...(fieldValues != null ? { fieldValues } : {}),
        };
        commitDocument((doc) => ({
          ...doc,
          outline: insertTaskInOutline(
            doc.outline ?? [],
            task,
            parentBranchId,
            levelCount,
          ),
        }));
        setFilters((prev) =>
          relaxFiltersForNewTask(prev, task, today, memberMap, undefined, statuses, effectiveFieldDefs),
        );
        setLineageTaskId(null);
        setTaskSelection(singleTaskSelection(id));
        setDuplicatingTaskId(null);
        return id;
      }
      if (validateNewTask(input, currentCategories)) return null;
      const name = input.name.trim();
      const id = uniqueScheduleId(
        collectScheduleIds(
          currentCategories,
          current.milestoneGroups,
          current.milestones,
        ),
      );
      const fieldValues = defaultFieldValuesForNewTask(effectiveFieldDefs);
      const task: Task = {
        id,
        name,
        start: input.start,
        end: input.end,
        assigneeIds: [],
        status: defaultStatusId(statuses),
        progress: 0,
        confidence: "tentative",
        predecessors: [],
        milestoneId: null,
        ...(fieldValues != null ? { fieldValues } : {}),
      };
      const place = { category: input.category, group: input.group };
      const category = currentCategories.find((item) => item.name === place.category);
      const group = category?.groups.find((item) => item.name === place.group);
      commitCategories((prev) => insertTask(prev, task, place));
      setCollapsed((prev) => {
        const next = new Set(prev);
        if (category) next.delete(categoryCollapseKey(category.id));
        if (group) next.delete(groupCollapseKey(group.id));
        return next;
      });
      setFilters((prev) =>
        relaxFiltersForNewTask(prev, task, today, memberMap, undefined, statuses, effectiveFieldDefs),
      );
      setLineageTaskId(null);
      setTaskSelection(singleTaskSelection(id));
      setDuplicatingTaskId(null);
      return id;
    },
    [commitCategories, commitDocument, effectiveFieldDefs, memberMap, statuses, today, usesOutlineStorage],
  );

  const duplicateTask = useCallback(
    (patch: TaskEditPatch): { ok: true; id: ScheduleId } | { ok: false; error: string } => {
      if (duplicatingTaskId == null) {
        return { ok: false, error: "複製元のタスクがありません。" };
      }
      const roundedProgress = Math.round(patch.progress);
      const fieldError = validateTaskEdit({
        name: patch.name,
        start: patch.start,
        end: patch.end,
        progress: roundedProgress,
      });
      if (fieldError) return { ok: false, error: fieldError };
      const current = documentRef.current;
      const taken = collectScheduleIds(
        current.categories,
        current.milestoneGroups,
        current.milestones,
      );
      if (current.outline != null) {
        for (const outlineId of collectOutlineIds(current.outline)) {
          taken.add(outlineId);
        }
      }
      const id = uniqueScheduleId(taken);
      if (
        usesOutlineStorage &&
        current.outline != null &&
        current.levels != null
      ) {
        const result = outlineAfterDuplicate(
          current.outline,
          current.milestones,
          title,
          duplicatingTaskId,
          id,
          { ...patch, progress: roundedProgress },
          current.levels.length,
        );
        if (!result.ok) return { ok: false, error: result.message };
        const saved = findTaskInDocument(
          current.categories,
          result.outline,
          id,
        );
        commitDocument((doc) => ({
          ...doc,
          outline: result.outline,
        }));
        if (saved) {
          const tasks = collectTasksFromDocument({
            schemaVersion: SCHEDULE_SCHEMA_VERSION,
            title,
            categories: current.categories,
            milestoneGroups: current.milestoneGroups,
            milestones: current.milestones,
            levels: current.levels,
            outline: result.outline,
          });
          setFilters((prev) =>
            relaxFiltersForNewTask(
              prev,
              saved,
              today,
              memberMap,
              brokenLinkTaskIdsFromTasks(tasks),
              statuses,
              effectiveFieldDefs,
            ),
          );
        }
        setLineageTaskId(null);
        setTaskSelection(singleTaskSelection(id));
        setDuplicatingTaskId(null);
        return { ok: true, id };
      }
      const result = categoriesAfterDuplicate(
        current.categories,
        current.milestones,
        title,
        duplicatingTaskId,
        id,
        { ...patch, progress: roundedProgress },
      );
      if (!result.ok) return { ok: false, error: result.message };
      const owner = findTaskOwner(current.categories, duplicatingTaskId);
      const saved = findTaskById(result.categories, id);
      commitDocument((doc) => ({
        ...doc,
        categories: result.categories,
      }));
      if (owner) {
        setCollapsed((prev) => {
          const next = new Set(prev);
          next.delete(categoryCollapseKey(owner.categoryId));
          next.delete(groupCollapseKey(owner.groupId));
          return next;
        });
      }
      if (saved) {
        setFilters((prev) =>
          relaxFiltersForNewTask(
            prev,
            saved,
            today,
            memberMap,
            brokenLinkTaskIds(result.categories),
            statuses,
            effectiveFieldDefs,
          ),
        );
      }
      setLineageTaskId(null);
      setTaskSelection(singleTaskSelection(id));
      setDuplicatingTaskId(null);
      return { ok: true, id };
    },
    [
      commitCategories,
      commitDocument,
      duplicatingTaskId,
      memberMap,
      statuses,
      title,
      today,
      usesOutlineStorage,
    ],
  );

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
    [commitCategories, commitDocument, title, usesOutlineStorage],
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
    [commitDocument, usesOutlineStorage],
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
    [commitDocument],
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
    [commitDocument],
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

  const [speechBubbleAutoEditId, setSpeechBubbleAutoEditId] =
    useState<ScheduleId | null>(null);
  const clearSpeechBubbleAutoEdit = useCallback(() => {
    setSpeechBubbleAutoEditId(null);
  }, []);
  const [speechBubbleRequestEditId, setSpeechBubbleRequestEditId] =
    useState<ScheduleId | null>(null);
  const clearSpeechBubbleRequestEdit = useCallback(() => {
    setSpeechBubbleRequestEditId(null);
  }, []);
  const [speechBubbleEditingId, setSpeechBubbleEditingId] =
    useState<ScheduleId | null>(null);
  const [speechBubbleEditDraftText, setSpeechBubbleEditDraftText] =
    useState("");
  const speechBubbleEditEscapeRestoreRef = useRef("");
  const requestSpeechBubbleEdit = useCallback(
    (bubbleId?: ScheduleId) => {
      const id = bubbleId ?? selectedBubbleIds[0];
      if (id == null) return;
      if (collapsedBubbleIdSet.has(id)) {
        expandSpeechBubble(id);
      }
      setSpeechBubbleRequestEditId(id);
    },
    [collapsedBubbleIdSet, expandSpeechBubble, selectedBubbleIds],
  );
  const stepSpeechBubbleSelection = useCallback(
    (
      visibleRows: readonly VisibleRow[],
      visibleBubbleIds: ReadonlySet<ScheduleId>,
      direction: "prev" | "next",
    ) => {
      const order = visibleSpeechBubbleOrder(
        bubbles,
        visibleBubbleIds,
        visibleRows,
      );
      const current = selectedBubbleIds[0] ?? null;
      const next = stepVisibleSpeechBubbleSelection(order, current, direction);
      if (next != null) setSelectedBubbleId(next);
    },
    [bubbles, selectedBubbleIds, setSelectedBubbleId],
  );

  const createSpeechBubbleForRow = useCallback(
    (rowId: ScheduleId) => {
      let createdId: ScheduleId | null = null;
      commitDocument((doc) => {
        const taken = collectScheduleIds(
          doc.categories,
          doc.milestoneGroups,
          doc.milestones,
        );
        for (const existing of doc.bubbles ?? []) taken.add(existing.id);
        const bubble: SpeechBubble = {
          id: uniqueScheduleId(taken),
          target: { kind: "row", id: rowId },
          attach: SPEECH_BUBBLE_DEFAULT_ATTACH,
          dx: SPEECH_BUBBLE_DEFAULT_DX,
          dy: SPEECH_BUBBLE_DEFAULT_DY,
          width: SPEECH_BUBBLE_DEFAULT_WIDTH,
          text: SPEECH_BUBBLE_DEFAULT_TEXT,
        };
        createdId = bubble.id;
        const list = speechBubblesOrEmpty(doc.bubbles);
        return { ...doc, bubbles: [...list, bubble] };
      });
      if (createdId != null) {
        applyPartialFilterViewState({ bubblesHidden: false });
        setSpeechBubbleAutoEditId(createdId);
      }
    },
    [applyPartialFilterViewState, commitDocument],
  );

  const createSpeechBubbleForBar = useCallback(
    (taskId: ScheduleId, attach: SpeechBubble["attach"]) => {
      let createdId: ScheduleId | null = null;
      commitDocument((doc) => {
        const taken = collectScheduleIds(
          doc.categories,
          doc.milestoneGroups,
          doc.milestones,
        );
        for (const existing of doc.bubbles ?? []) taken.add(existing.id);
        const bubble: SpeechBubble = {
          id: uniqueScheduleId(taken),
          target: { kind: "bar", id: taskId },
          attach,
          dx: SPEECH_BUBBLE_DEFAULT_DX,
          dy: SPEECH_BUBBLE_DEFAULT_DY,
          width: SPEECH_BUBBLE_DEFAULT_WIDTH,
          text: SPEECH_BUBBLE_DEFAULT_TEXT,
        };
        createdId = bubble.id;
        const list = speechBubblesOrEmpty(doc.bubbles);
        return { ...doc, bubbles: [...list, bubble] };
      });
      if (createdId != null) {
        applyPartialFilterViewState({ bubblesHidden: false });
        setSpeechBubbleAutoEditId(createdId);
      }
    },
    [applyPartialFilterViewState, commitDocument],
  );

  const commitSpeechBubbleText = useCallback(
    (bubbleId: ScheduleId, text: string) => {
      commitDocument((doc) => {
        const list = speechBubblesOrEmpty(doc.bubbles);
        const next = replaceSpeechBubble(list, bubbleId, { text });
        if (next == null) return doc;
        return { ...doc, bubbles: next };
      });
    },
    [commitDocument],
  );

  const beginSpeechBubbleTextEdit = useCallback((bubble: SpeechBubble) => {
    setSpeechBubbleEditingId(bubble.id);
    setSpeechBubbleEditDraftText(bubble.text);
    speechBubbleEditEscapeRestoreRef.current = bubble.text;
  }, []);

  const cancelSpeechBubbleTextEdit = useCallback(() => {
    setSpeechBubbleEditDraftText(speechBubbleEditEscapeRestoreRef.current);
    setSpeechBubbleEditingId(null);
  }, []);

  const commitSpeechBubbleTextEdit = useCallback(
    (bubbleId: ScheduleId) => {
      const trimmed = speechBubbleEditDraftText;
      if (trimmed.trim().length === 0) {
        setSpeechBubbleEditDraftText(speechBubbleEditEscapeRestoreRef.current);
        setSpeechBubbleEditingId(null);
        return;
      }
      const bubble = bubbles?.find((item) => item.id === bubbleId);
      if (bubble != null && bubble.text !== trimmed) {
        commitSpeechBubbleText(bubbleId, trimmed);
      }
      setSpeechBubbleEditingId(null);
    },
    [bubbles, commitSpeechBubbleText, speechBubbleEditDraftText],
  );

  const commitSpeechBubbleMove = useCallback(
    (
      bubbleId: ScheduleId,
      dx: number,
      dy: number,
      touchOrder: boolean,
    ) => {
      commitDocument((doc) => {
        const list = speechBubblesOrEmpty(doc.bubbles);
        const bubble = list.find((item) => item.id === bubbleId);
        if (bubble == null) return doc;
        const alreadyLast = list[list.length - 1]?.id === bubbleId;
        const sameGeometry = bubble.dx === dx && bubble.dy === dy;
        if (sameGeometry && (!touchOrder || alreadyLast)) return doc;
        let next =
          replaceSpeechBubble(list, bubbleId, { dx, dy }) ?? [...list];
        if (touchOrder && !alreadyLast) {
          next = moveSpeechBubbleToEnd(next, bubbleId);
        }
        return { ...doc, bubbles: next };
      });
    },
    [commitDocument],
  );

  const commitSpeechBubbleRetarget = useCallback(
    (
      bubbleId: ScheduleId,
      target: SpeechBubble["target"],
      attach: BubbleAttach,
      dx: number,
      dy: number,
    ) => {
      commitDocument((doc) => {
        const list = speechBubblesOrEmpty(doc.bubbles);
        const bubble = list.find((item) => item.id === bubbleId);
        if (bubble == null) return doc;
        if (
          target.kind === "bubble" &&
          bubbleRetargetWouldCycle(list, bubbleId, target.id)
        ) {
          return doc;
        }
        const unchanged =
          bubble.target.kind === target.kind &&
          bubble.target.id === target.id &&
          bubble.attach.side === attach.side &&
          bubble.attach.ratio === attach.ratio &&
          bubble.dx === dx &&
          bubble.dy === dy;
        if (unchanged) return doc;
        const next = replaceSpeechBubble(list, bubbleId, {
          target,
          attach,
          dx,
          dy,
        });
        if (next == null) return doc;
        return { ...doc, bubbles: next };
      });
    },
    [commitDocument],
  );

  const commitSpeechBubbleWidth = useCallback(
    (bubbleId: ScheduleId, width: number) => {
      commitDocument((doc) => {
        const list = speechBubblesOrEmpty(doc.bubbles);
        let next = replaceSpeechBubble(list, bubbleId, { width }) ?? list;
        next = moveSpeechBubbleToEnd(next, bubbleId);
        return { ...doc, bubbles: next };
      });
    },
    [commitDocument],
  );

  const commitSpeechBubbleStyle = useCallback(
    (
      bubbleId: ScheduleId,
      patch: Pick<
        SpeechBubblePatch,
        "fill" | "textColor" | "bold" | "fontSize" | "textAlign"
      >,
    ) => {
      commitDocument((doc) => {
        const list = speechBubblesOrEmpty(doc.bubbles);
        const normalized: SpeechBubblePatch = {};
        if ("fill" in patch) {
          if (patch.fill === null) normalized.fill = null;
          else {
            const color = parseSpeechBubbleColor(patch.fill);
            if (color == null) return doc;
            normalized.fill = color;
          }
        }
        if ("textColor" in patch) {
          if (patch.textColor === null) normalized.textColor = null;
          else {
            const color = parseSpeechBubbleColor(patch.textColor);
            if (color == null) return doc;
            normalized.textColor = color;
          }
        }
        if ("bold" in patch) {
          normalized.bold =
            patch.bold === true ? true : patch.bold === null ? null : false;
        }
        if ("fontSize" in patch) {
          normalized.fontSize = patch.fontSize;
        }
        if ("textAlign" in patch) {
          if (patch.textAlign === null || patch.textAlign === "left") {
            normalized.textAlign = null;
          } else if (
            patch.textAlign === "center" ||
            patch.textAlign === "right"
          ) {
            const align = parseSpeechBubbleTextAlign(patch.textAlign);
            if (align == null) return doc;
            normalized.textAlign = align;
          } else {
            return doc;
          }
        }
        const next = replaceSpeechBubble(list, bubbleId, normalized);
        if (next == null) return doc;
        return { ...doc, bubbles: next };
      });
    },
    [commitDocument],
  );

  const deleteSpeechBubble = useCallback(
    (bubbleId: ScheduleId) => {
      setSelectedBubbleIds((prev) => prev.filter((id) => id !== bubbleId));
      commitDocument((doc) => {
        const list = speechBubblesOrEmpty(doc.bubbles);
        const children = directChildrenOfBubble(list, bubbleId);
        if (children.length === 0) {
          return { ...doc, bubbles: removeSpeechBubble(doc.bubbles, bubbleId) };
        }
        return {
          ...doc,
          bubbles: removeSpeechBubbleAndDescendants(list, bubbleId),
        };
      });
    },
    [commitDocument],
  );

  const deleteTask = useCallback(
    (taskId: ScheduleId) => {
      const deleted = new Set<ScheduleId>([taskId]);
      if (usesOutlineStorage) {
        commitDocument((current) => ({
          ...current,
          outline: removeTaskFromOutline(current.outline ?? [], taskId),
          connections: removeConnectionsForDeletedTasks(
            current.connections,
            deleted,
          ),
          bubbles: mergeBubbleRemoval(
            current.bubbles,
            (value) => removeBubblesForDeletedRows(value, deleted),
            (value) => removeBubblesForDeletedTasks(value, deleted),
          ),
        }));
      } else {
        commitDocument((current) => ({
          ...current,
          categories: removeTask(current.categories, taskId),
          connections: removeConnectionsForDeletedTasks(
            current.connections,
            deleted,
          ),
          bubbles: mergeBubbleRemoval(
            current.bubbles,
            (value) => removeBubblesForDeletedRows(value, deleted),
            (value) => removeBubblesForDeletedTasks(value, deleted),
          ),
        }));
      }
      setTaskSelection((current) =>
        removeDeletedTasksFromSelection(current, deleted),
      );
      setDuplicatingTaskId((current) => (current === taskId ? null : current));
      setEditingNoteTaskId((current) => (current === taskId ? null : current));
      setLineageTaskId((current) => (current === taskId ? null : current));
    },
    [commitDocument, usesOutlineStorage],
  );

  const deleteTasks = useCallback(
    (taskIds: readonly ScheduleId[]) => {
      if (taskIds.length === 0) return;
      const deleted = new Set(taskIds);
      if (usesOutlineStorage) {
        commitDocument((current) => {
          let nextOutline = current.outline ?? [];
          for (const taskId of taskIds) {
            nextOutline = removeTaskFromOutline(nextOutline, taskId);
          }
          return {
            ...current,
            outline: nextOutline,
            connections: removeConnectionsForDeletedTasks(
              current.connections,
              deleted,
            ),
            bubbles: mergeBubbleRemoval(
              current.bubbles,
              (value) => removeBubblesForDeletedRows(value, deleted),
              (value) => removeBubblesForDeletedTasks(value, deleted),
            ),
          };
        });
      } else {
        commitDocument((current) => {
          let nextCategories = current.categories;
          for (const taskId of taskIds) {
            nextCategories = removeTask(nextCategories, taskId);
          }
          return {
            ...current,
            categories: nextCategories,
            connections: removeConnectionsForDeletedTasks(
              current.connections,
              deleted,
            ),
            bubbles: mergeBubbleRemoval(
              current.bubbles,
              (value) => removeBubblesForDeletedRows(value, deleted),
              (value) => removeBubblesForDeletedTasks(value, deleted),
            ),
          };
        });
      }
      setTaskSelection((current) =>
        removeDeletedTasksFromSelection(current, deleted),
      );
      setDuplicatingTaskId((current) =>
        current != null && deleted.has(current) ? null : current,
      );
      setEditingNoteTaskId((current) =>
        current != null && deleted.has(current) ? null : current,
      );
      setLineageTaskId((current) =>
        current != null && deleted.has(current) ? null : current,
      );
    },
    [commitDocument, usesOutlineStorage],
  );

  const duplicatingTask = useMemo(
    () => findTaskInDocument(categories, outline, duplicatingTaskId),
    [categories, duplicatingTaskId, outline],
  );

  const editingNoteTask = useMemo(
    () => findTaskInDocument(categories, outline, editingNoteTaskId),
    [categories, editingNoteTaskId, outline],
  );

  return {
    title,
    categories,
    milestoneGroups,
    visibleMilestoneGroupIds,
    hiddenMilestoneGroupIds: prunedHiddenMilestoneGroupIds,
    hiddenMilestoneIds: prunedHiddenMilestoneIds,
    hiddenMilestoneIdSet,
    setMilestoneGroupVisible,
    showAllMilestoneGroups,
    showOnlyMilestoneGroup,
    setMilestoneMarkVisible,
    showAllMilestoneMarks,
    showOnlyMilestoneMark,
    milestones,
    milestonesForBandLayout,
    editingMilestone,
    editingHierarchyTarget,
    openHierarchyEdit,
    closeHierarchyEdit,
    saveHierarchyName,
    addingHierarchyTarget,
    openAddCategoryAfter,
    openAddCategoryAtEnd,
    openAddGroupToCategory,
    openAddGroupAfter,
    openAddOutlineHeadingFromToolbar,
    outlineHeadingAddOpen,
    openAddOutlineSiblingAfter,
    openAddOutlineChild,
    closeAddingHierarchy,
    saveHierarchyAdd,
    saveOutlineHeadingAdd,
    canDeleteCategory: (id: ScheduleId) => canDeleteCategory(categories, id),
    canDeleteGroup: (id: ScheduleId) => canDeleteGroup(categories, id),
    canDeleteOutlineBranch: (id: ScheduleId) =>
      outline != null && canDeleteOutlineBranch(outline, id),
    openDeleteHierarchy,
    closeDeleteHierarchy,
    deletingHierarchyTarget,
    confirmDeleteHierarchy,
    moveMilestoneByDays,
    openMilestoneEdit,
    closeMilestoneEdit,
    saveMilestoneEdit,
    setMilestoneConfidence,
    assigneeFilterOptions,
    visibleRows,
    displayVisibleRows,
    baseVisibleRows,
    reorderPreview,
    reorderInsertMarkerY,
    previewTaskReorder,
    commitTaskReorder,
    previewCategoryReorder,
    commitCategoryReorder,
    previewGroupReorder,
    commitGroupReorder,
    cancelReorder,
    toggleCollapsed,
    collapsed,
    filters,
    searchField,
    setSearchField: setSearchFieldFromUi,
    setFilterViewState,
    getFilterViewState,
    applyPartialFilterViewState,
    collapsedBubbleIds,
    collapsedBubbleIdSet,
    displayedCollapsedBubbleIdSet,
    toggleSpeechBubbleCollapsed,
    expandSpeechBubble,
    replaceCollapsedBubbleIds,
    bubblesHidden,
    hideSpeechBubbles,
    showSpeechBubbles,
    toggleSpeechBubblesHidden,
    knownMemberIds,
    updateFilters,
    patchFieldFilter,
    updateFieldFilters,
    taskSelection,
    selectedTaskIds,
    selectedTaskId,
    selectTask,
    selectTaskWithClick,
    selectTaskFromContextMenu,
    navigateTaskSelection,
    clearSelection,
    setTaskSelection,
    lineageTask,
    lineageTaskId,
    setLineageTaskId,
    lineageIncludesConnections,
    lineageIds,
    toggleLineage,
    showLineage,
    showLineageWithConnections,
    clearLineage,
    moveTaskByDays,
    moveSelectedTasksByDays,
    setTaskStart,
    setTaskEnd,
    shiftTaskEndByDays,
    openEditDialog,
    openDuplicateDialog,
    closeDuplicateDialog,
    duplicatingTask,
    applyTaskPatch,
    applyBulkTaskDraft,
    appendTaskTag,
    dropTaskTag,
    setTaskTodos,
    setTaskFieldValue,
    fieldDefs: effectiveFieldDefs,
    scheduleTags,
    duplicateTask,
    setTaskConfidence,
    editingNoteTask,
    openTaskNoteDialog,
    closeTaskNoteDialog,
    saveTaskNote,
    addTask,
    addPredecessorLink,
    removePredecessorLink,
    addTaskConnection,
    updateTaskConnectionLabel,
    removeTaskConnection,
    deleteTask,
    deleteTasks,
    addMilestone,
    deleteMilestone,
    replaceDocument,
    replaceScheduleDocument,
    applyMergedDocument,
    reloadDocumentFromDisk,
    commitTitle,
    getCanonicalJson,
    getDocumentTitle,
    diskEpoch,
    undo,
    redo,
    getCollapsedForMcp: () => collapsedRef.current,
    getDisplayedCollapsedForMcp: () =>
      displayedCollapsedSet(collapsedRef.current, explanationViewRef.current),
    getCollapsedBubbleIdsForMcp: () => collapsedBubbleIdSet,
    getDisplayedCollapsedBubbleIdsForMcp: () =>
      displayedCollapsedBubbleSet(
        collapsedBubbleIdSet,
        explanationViewRef.current,
      ),
    explanationView,
    explanationOverlay,
    explanationOverlayRef,
    explanationActive: explanationViewActive(explanationView),
    explanationOverlayActive: explanationOverlayActive(explanationOverlay),
    explanationSessionActive: explanationSessionActive(
      explanationViewActive(explanationView),
      explanationOverlay,
    ),
    clearExplanationView,
    runExplainViewAction,
    runExplainOverlayAction,
    canUndo: historyUi.canUndo,
    canRedo: historyUi.canRedo,
    today,
    levels,
    outline,
    connections,
    bubbles,
    selectedBubbleIds,
    setSelectedBubbleId,
    skipBubbleAutoSelectIdsRef,
    createSpeechBubbleForRow,
    createSpeechBubbleForBar,
    speechBubbleAutoEditId,
    clearSpeechBubbleAutoEdit,
    speechBubbleRequestEditId,
    clearSpeechBubbleRequestEdit,
    speechBubbleEditingId,
    setSpeechBubbleEditingId,
    speechBubbleEditDraftText,
    setSpeechBubbleEditDraftText,
    speechBubbleEditEscapeRestoreRef,
    beginSpeechBubbleTextEdit,
    cancelSpeechBubbleTextEdit,
    commitSpeechBubbleTextEdit,
    requestSpeechBubbleEdit,
    stepSpeechBubbleSelection,
    commitSpeechBubbleText,
    commitSpeechBubbleMove,
    commitSpeechBubbleRetarget,
    commitSpeechBubbleWidth,
    commitSpeechBubbleStyle,
    deleteSpeechBubble,
    hierarchyLayout,
    hierarchyLayoutForMenus,
    hierarchyLevelBanner,
    usesOutlineStorage,
    taskParentBranches,
    allowCrossParentTaskMove: hierarchyLayoutForMenus.aligned,
    commitLevelDefinitions,
    getDocumentSnapshot,
    levelDefsForEditor: () =>
      levelDefsForEditor({ levels: documentRef.current.levels }),
    documentHasExplicitLevels: () =>
      documentHasExplicitLevels(documentRef.current),
  };
}

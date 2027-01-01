import { rowSpeechBubbleAddOffer } from "../features/speech-bubble/model/bubbleLayout";
import type { SpeechBubbleAddOffer } from "../features/speech-bubble/model/bubbleSnapAnchor";
import { BUILTIN_STATUS_ITEMS, type StatusItem } from "../core/catalog/statusCatalog";
import { useCallback, useMemo, useRef, useState, type MutableRefObject } from "react";
import { useToday } from "./useToday";
import {
  parseDate,
} from "../shared/date/dates";
import {
  addDays,
  isoDate,
} from "../shared/date/utcDays";
import {
  dropPredecessorLink,
  tryAddPredecessorLink,
} from "../features/dependency-line/model/dependencyGraph";
import {
  removeConnectionByPair,
  tryAddConnection,
  tryUpdateConnectionLabel,
} from "../features/dependency-line/model/connectionGraph";
import {
  bubbleRetargetWouldCycle,
  directChildrenOfBubble,
  moveSpeechBubbleToEnd,
  parseSpeechBubbleColor,
  removeBubblesForDeletedConnection,
  removeBubblesForDeletedMilestones,
  removeBubblesForDeletedPredecessorLink,
  removeSpeechBubble,
  removeSpeechBubbleAndDescendants,
  replaceSpeechBubble,
  type SpeechBubblePatch,
  SPEECH_BUBBLE_DEFAULT_DX,
  SPEECH_BUBBLE_DEFAULT_DY,
  SPEECH_BUBBLE_DEFAULT_TEXT,
  SPEECH_BUBBLE_DEFAULT_WIDTH,
  speechBubblesOrEmpty,
  stepVisibleSpeechBubbleSelection,
  visibleSpeechBubbleOrder,
} from "../features/speech-bubble/model/bubbles";
import { soleSelectedBubbleId } from "../features/speech-bubble/model/speechBubbleSelection";
import type { BubbleAttach } from "../core/schedule/types";
import { type DocumentSnapshot } from "../core/schedule/history";
import {
  hierarchyLayoutContext,
  levelBannerText,
  scheduleStoresTasksInOutline,
  taskParentBranchesInOutline,
} from "../core/schedule/hierarchy";
import {
  documentHasExplicitLevels,
  levelDefsForEditor,
} from "../features/hierarchy-edit/model/hierarchyLevelEdit";
import {
  findOutlineTaskOwner,
  moveTaskToOutlineParent,
  dropPredecessorLinkInOutline,
  reorderTaskInOutlineParent,
  tasksInOutlineParent,
  tryAddPredecessorLinkInOutline,
} from "../features/hierarchy-edit/model/outlineTasks";
import {
  canDeleteOutlineBranch,
} from "../features/hierarchy-edit/model/outlineCrud";
import { useHierarchyEditDialogs } from "../features/hierarchy-edit/hooks/useHierarchyEditDialogs";
import { useHierarchyEditMutations } from "../features/hierarchy-edit/hooks/useHierarchyEditMutations";
import {
  computeVisibleRows,
} from "../features/row/model/rows";
import {
  explainTaskIdsForFilter,
  displayedCollapsedBubbleSet,
  displayedCollapsedSet,
  explanationViewActive,
} from "../features/explain/model/explainView";
import {
  explanationOverlayActive,
  explanationSessionActive,
} from "../features/explain/model/explainOverlay";
import { buildDisplayVisibleRowsWithExplanationTrials } from "../features/explain/model/explainOverlayPatterns";
import {
  type ExplanationScrollPlan,
  type PlanExplanationScrollInput,
} from "../features/explain/model/explainOverlayLayout";
import {
  useScheduleDocumentCommit,
  type ScheduleDocumentCommitBridge,
} from "../features/document/hooks/useScheduleDocumentCommit";
import { useScheduleDocumentState } from "../features/document/hooks/useScheduleDocumentState";
import {
  pruneBubbleSelectionForDocument,
  pruneSelectionAndLineageForDocument,
} from "../features/document/model/scheduleViewPrune";
import { useScheduleBubbleSelection } from "../features/document/hooks/useScheduleBubbleSelection";
import { useScheduleSelection } from "../features/document/hooks/useScheduleSelection";
import { useTaskEditCommit } from "../features/task-edit/hooks/useTaskEditCommit";
import { useTaskEditDialogs } from "../features/task-edit/hooks/useTaskEditDialogs";
import { useTaskEditMutations } from "../features/task-edit/hooks/useTaskEditMutations";
import { useScheduleExplain } from "../features/explain/hooks/useScheduleExplain";
import { useScheduleFilters } from "../features/filter/hooks/useScheduleFilters";
import { useScheduleLineage } from "../features/filter/hooks/useScheduleLineage";
import {
  resolveScheduleTitleCommit,
  type ScheduleTitleCommitResult,
} from "../features/task-edit/model/scheduleTitleEdit";
import {
  appendMilestone,
  applyMilestoneEdit,
  ensureMilestoneGroupForAdd,
  milestoneFilterAfterDelete,
  removeMilestone,
  validateNewMilestone,
} from "../features/milestone/model/milestones";
import {
  collectScheduleIds,
  findTaskOwner,
  canDeleteCategory,
  canDeleteGroup,
  moveGroupToCategory,
  moveTaskToGroup,
  reorderCategories,
  reorderTaskInGroup,
  uniqueScheduleId,
} from "../features/task-edit/model/tasks";
import {
  categoryIndex,
  categoryInsertMarkerY,
  visibleCategorySpans,
} from "../features/row/model/categoryOrder";
import {
  groupInsertMarkerY,
  visibleGroupSpans,
} from "../features/row/model/groupOrder";
import {
  insertMarkerY,
  taskIndexInGroup,
  visibleGroupTaskRows,
} from "../features/row/model/taskOrder";
import type { Member } from "../core/catalog/memberTypes";
import {
  SCHEDULE_SCHEMA_VERSION,
  type Category,
  type Milestone,
  type MilestoneGroup,
  type ScheduleId,
  type SpeechBubble,
} from "../core/schedule/types";
import type { VisibleRow } from "../model/types";
import {
  applyBulkTaskEdit,
  applyBulkTaskEditOutline,
  type BulkTaskDraft,
} from "../features/task-edit/model/bulkTaskEdit";
import {
  emptyTaskSelection,
} from "../features/task-edit/model/taskSelection";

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
  effectiveFieldDefs: readonly import("../core/schedule/types").ScheduleFieldDef[] = [],
  fieldExtensionCatalogSettled = true,
  explainOverlayRuntime?: MutableRefObject<{
    getPlanInput: () => PlanExplanationScrollInput | null;
    applyScroll: (plan: ExplanationScrollPlan) => void;
  } | null>,
) {
  const {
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
  } = useScheduleDocumentState({
    initialTitle,
    initialCategories,
    initialMilestoneGroups,
    initialMilestones,
  });
  const {
    selectedBubbleIds,
    setSelectedBubbleIds,
    setSelectedBubbleId,
    skipBubbleAutoSelectIdsRef,
  } = useScheduleBubbleSelection();
  const [editingMilestoneId, setEditingMilestoneId] = useState<ScheduleId | null>(
    null,
  );
  const {
    editingHierarchy,
    setEditingHierarchy,
    addingHierarchy,
    setAddingHierarchy,
    deletingHierarchy,
    setDeletingHierarchy,
    pruneHierarchyDialogsForDocument,
    openHierarchyEdit,
    closeHierarchyEdit,
    addingHierarchyTarget,
    openAddCategoryAfter,
    openAddCategoryAtEnd,
    openAddOutlineHeadingFromToolbar,
    openAddOutlineSiblingAfter,
    openAddOutlineChild,
    openAddGroupToCategory,
    openAddGroupAfter,
    closeAddingHierarchy,
    outlineHeadingAddOpen,
    openDeleteHierarchy,
    closeDeleteHierarchy,
    deletingHierarchyTarget,
    editingHierarchyTarget,
  } = useHierarchyEditDialogs({
    categories,
    outline,
    levels,
    documentRef,
  });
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

  const {
    duplicatingTaskId,
    setDuplicatingTaskId,
    setEditingNoteTaskId,
    pruneTaskEditDialogsForDocument,
    openEditDialog,
    openDuplicateDialog,
    closeDuplicateDialog,
    openTaskNoteDialog,
    closeTaskNoteDialog,
    duplicatingTask,
    editingNoteTask,
  } = useTaskEditDialogs({
    categories,
    outline,
    selectTask,
  });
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
  const today = useToday();

  const pruneUiForDocument = useCallback((snapshot: DocumentSnapshot) => {
    setTaskSelection((current) =>
      pruneSelectionAndLineageForDocument(snapshot, current, null).taskSelection,
    );
    pruneTaskEditDialogsForDocument(snapshot);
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
    pruneHierarchyDialogsForDocument(snapshot);
    setSelectedBubbleIds((current) =>
      pruneBubbleSelectionForDocument(snapshot, current),
    );
  }, [pruneHierarchyDialogsForDocument, pruneTaskEditDialogsForDocument, setLineageIncludesConnections, setLineageTaskId, setSelectedBubbleIds, setTaskSelection]);

  const documentSettersRef = useRef({
    setTitle,
    setCategories,
    setMilestoneGroups,
    setMilestones,
    setLevels,
    setOutline,
    setConnections,
    setBubbles,
  });
  documentSettersRef.current = {
    setTitle,
    setCategories,
    setMilestoneGroups,
    setMilestones,
    setLevels,
    setOutline,
    setConnections,
    setBubbles,
  };

  const selectionSettersRef = useRef({
    setTaskSelection,
  });
  selectionSettersRef.current = {
    setTaskSelection,
  };

  const documentCommitBridgeRef = useRef<ScheduleDocumentCommitBridge>(null!);
  documentCommitBridgeRef.current = {
    setHiddenMilestoneGroupIds,
    setHiddenMilestoneIds,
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
    documentSettersRef,
    selectionSettersRef,
    bridgeRef: documentCommitBridgeRef,
    blockDocumentEditsRef,
    onHistoryUndoApplied,
    onHistoryRedoApplied,
  });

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

  const {
    hierarchyEditorRelaxedMismatch,
    commitLevelDefinitions,
    saveHierarchyName,
    saveHierarchyAdd,
    saveOutlineHeadingAdd,
    confirmDeleteHierarchy,
  } = useHierarchyEditMutations({
    commitDocument,
    commitCategories,
    documentRef,
    blockDocumentEditsRef,
    levels,
    useLegacyCategoryRows: hierarchyLayout.useLegacyCategoryRows,
    hierarchyLayoutAligned: hierarchyLayout.aligned,
    editingHierarchy,
    setEditingHierarchy,
    addingHierarchy,
    setAddingHierarchy,
    deletingHierarchy,
    setDeletingHierarchy,
  });

  const hierarchyLayoutForMenus = useMemo(
    () =>
      hierarchyEditorRelaxedMismatch
        ? { ...hierarchyLayout, aligned: true }
        : hierarchyLayout,
    [hierarchyEditorRelaxedMismatch, hierarchyLayout],
  );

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

  const {
    moveTaskByDays,
    moveSelectedTasksByDays,
    setTaskStart,
    setTaskEnd,
    shiftTaskEndByDays,
    setTaskConfidence,
    saveTaskNote,
    applyTaskPatch,
    appendTaskTag,
    setTaskFieldValue,
    setTaskTodos,
    dropTaskTag,
  } = useTaskEditCommit({
    commitDocument,
    commitCategories,
    documentRef,
    usesOutlineStorage,
    title,
    effectiveFieldDefs,
  });

  const { addTask, duplicateTask, deleteTask, deleteTasks } = useTaskEditMutations({
    commitDocument,
    commitCategories,
    documentRef,
    usesOutlineStorage,
    title,
    effectiveFieldDefs,
    statuses,
    memberMap,
    today,
    duplicatingTaskId,
    setDuplicatingTaskId,
    setEditingNoteTaskId,
    setFilters,
    setCollapsed,
    setLineageTaskId,
    setTaskSelection,
  });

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
    [commitMilestones, documentRef, editingMilestoneId, hiddenMilestoneGroupIds],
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
    [commitDocument, documentRef, title, usesOutlineStorage],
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
    [commitDocument],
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
  const requestSpeechBubbleEdit = useCallback(
    (bubbleId?: ScheduleId) => {
      const id = bubbleId ?? soleSelectedBubbleId(selectedBubbleIds);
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
      const current = soleSelectedBubbleId(selectedBubbleIds);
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
        const offer = rowSpeechBubbleAddOffer(rowId);
        const bubble: SpeechBubble = {
          id: uniqueScheduleId(taken),
          target: offer.target,
          attach: offer.attach,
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

  const createSpeechBubbleFromOffer = useCallback(
    (offer: SpeechBubbleAddOffer) => {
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
          target: offer.target,
          attach: offer.attach,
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
      createSpeechBubbleFromOffer({
        target: { kind: "bar", id: taskId },
        attach,
      });
    },
    [createSpeechBubbleFromOffer],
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
        let next = replaceSpeechBubble(list, bubbleId, { dx, dy });
        if (next == null) next = list;
        if (touchOrder && !alreadyLast) {
          next = moveSpeechBubbleToEnd(next, bubbleId);
        }
        if (next === list) return doc;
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
    (bubbleId: ScheduleId, width: number, dx?: number) => {
      if (width < 72) return;
      commitDocument((doc) => {
        const list = speechBubblesOrEmpty(doc.bubbles);
        const patch: { width: number; dx?: number } = { width };
        if (dx !== undefined) patch.dx = dx;
        let next = replaceSpeechBubble(list, bubbleId, patch) ?? list;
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
          normalized.textAlign = patch.textAlign;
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
    [commitDocument, setSelectedBubbleIds],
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
    setSelectedBubbleIds,
    setSelectedBubbleId,
    skipBubbleAutoSelectIdsRef,
    createSpeechBubbleForRow,
    createSpeechBubbleForBar,
    createSpeechBubbleFromOffer,
    speechBubbleAutoEditId,
    clearSpeechBubbleAutoEdit,
    speechBubbleRequestEditId,
    clearSpeechBubbleRequestEdit,
    speechBubbleEditingId,
    setSpeechBubbleEditingId,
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

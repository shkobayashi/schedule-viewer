// 責務: 絞り込み条件と表示状態を保持し、変更を画面へ渡す。

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type Dispatch,
  type SetStateAction,
} from "react";
import type { StatusItem } from "../../../core/catalog/statusCatalog";
import {
  applyFieldFilterPatch,
  pruneFieldFilters,
  type FieldFilterCondition,
} from "../model/fieldFilters";
import {
  hiddenMilestoneGroupIdsForShowOnly,
  hiddenMilestoneIdsForShowOnly,
  pruneHiddenMilestoneGroupIds,
  pruneHiddenMilestoneIds,
} from "../model/filterChips";
import {
  collapsedIdsFromSet,
  defaultScheduleFilterViewState,
  type ScheduleFilterViewState,
  type SearchField,
} from "../model/scheduleFilterPersistence";
import {
  displayedCollapsedBubbleSet,
  displayedCollapsedSet,
  resolveExplanationMilestoneBand,
} from "../../explain/model/explainView";
import type { ExplanationViewState } from "../../explain/model/explainView";
import {
  duplicateMemberNames,
  memberMapFromList,
  memberOptionLabel,
} from "../../catalogs/model/assigneeDisplay";
import type { Member } from "../../../core/catalog/memberTypes";
import { collectTagsFromTasks, pruneSelectedTags } from "../../../core/schedule/taskTags";
import { collectTasksFromDocument } from "../../../core/schedule/hierarchy";
import {
  SCHEDULE_SCHEMA_VERSION,
  type Category,
  type Milestone,
  type MilestoneGroup,
  type OutlineRoot,
  type ScheduleId,
  type ScheduleLevelDef,
} from "../../../core/schedule/types";
import { NO_MILESTONE_FILTER, UNASSIGNED_FILTER } from "../model/scheduleFilters";
import type { ScheduleFilters } from "../model/scheduleFilters";
import { emptyTaskSelection } from "../../task-edit/model/taskSelection";
import { mergeFilterViewCollapsedSet } from "./scheduleFilterViewApply";
import type { ScheduleFieldDef } from "../../../core/schedule/types";

export type UseScheduleFiltersParams = {
  title: string;
  categories: Category[];
  milestoneGroups: MilestoneGroup[];
  milestones: Milestone[];
  levels: ScheduleLevelDef[] | undefined;
  outline: OutlineRoot | undefined;
  memberCatalog: Member[] | null;
  memberCatalogSettled: boolean;
  statuses: readonly StatusItem[];
  statusCatalogSettled: boolean;
  effectiveFieldDefs: readonly ScheduleFieldDef[];
  fieldExtensionCatalogSettled: boolean;
  explanationView: ExplanationViewState | null;
  clearExplanationOnHumanViewChange: () => void;
  setTaskSelection: Dispatch<
    SetStateAction<import("../../task-edit/model/taskSelection").TaskSelectionState>
  >;
  clearSpeechBubbleSelection: () => void;
};

export function useScheduleFilters({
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
  clearSpeechBubbleSelection,
}: UseScheduleFiltersParams) {
  const [filters, setFilters] = useState<ScheduleFilters>(
    () => defaultScheduleFilterViewState().filters,
  );
  const [searchField, setSearchField] = useState<SearchField>("name");
  const [hiddenMilestoneGroupIds, setHiddenMilestoneGroupIds] = useState<
    ScheduleId[]
  >([]);
  const [hiddenMilestoneIds, setHiddenMilestoneIds] = useState<ScheduleId[]>(
    [],
  );
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(
    () => new Set(),
  );
  const [collapsedBubbleIds, setCollapsedBubbleIds] = useState<ScheduleId[]>(
    [],
  );
  const [bubblesHidden, setBubblesHidden] = useState(false);
  const collapsedBubbleIdSet = useMemo(
    () => new Set(collapsedBubbleIds),
    [collapsedBubbleIds],
  );
  const collapsedRef = useRef(collapsed);
  collapsedRef.current = collapsed;

  const displayedCollapsed = useMemo(
    () => displayedCollapsedSet(collapsed, explanationView),
    [collapsed, explanationView],
  );

  const displayedCollapsedBubbleIdSet = useMemo(
    () => displayedCollapsedBubbleSet(collapsedBubbleIdSet, explanationView),
    [collapsedBubbleIdSet, explanationView],
  );

  const memberMap = useMemo(
    () => memberMapFromList(memberCatalog),
    [memberCatalog],
  );

  const assigneeFilterOptions = useMemo(() => {
    if (!memberCatalog || memberCatalog.length === 0) return [];
    const dupes = duplicateMemberNames(memberCatalog);
    return memberCatalog.map((member) => ({
      id: member.id,
      label: memberOptionLabel(member, dupes),
    }));
  }, [memberCatalog]);

  const knownMemberIds = useMemo(
    () => new Set(memberCatalog?.map((member) => member.id) ?? []),
    [memberCatalog],
  );

  const knownMilestoneIds = useMemo(
    () => new Set(milestones.map((milestone) => milestone.id)),
    [milestones],
  );

  const scheduleTags = useMemo(() => {
    const tasks = collectTasksFromDocument({
      schemaVersion: SCHEDULE_SCHEMA_VERSION,
      title,
      categories,
      milestoneGroups,
      milestones,
      levels,
      outline,
    });
    return collectTagsFromTasks(tasks);
  }, [categories, levels, milestoneGroups, milestones, outline, title]);

  useEffect(() => {
    if (!statusCatalogSettled) return;
    if (
      filters.status === "all" ||
      filters.status === "not-done" ||
      statuses.some((item) => item.id === filters.status)
    ) {
      return;
    }
    setFilters((prev) => ({ ...prev, status: "all" }));
  }, [filters.status, statusCatalogSettled, statuses]);

  useEffect(() => {
    if (!memberCatalogSettled) return;
    if (
      filters.assignee === "all" ||
      filters.assignee === UNASSIGNED_FILTER ||
      knownMemberIds.has(filters.assignee)
    ) {
      return;
    }
    setFilters((prev) => ({ ...prev, assignee: "all" }));
  }, [filters.assignee, knownMemberIds, memberCatalogSettled]);

  useEffect(() => {
    if (
      filters.milestone === "all" ||
      filters.milestone === NO_MILESTONE_FILTER ||
      knownMilestoneIds.has(filters.milestone)
    ) {
      return;
    }
    setFilters((prev) => ({ ...prev, milestone: "all" }));
  }, [filters.milestone, knownMilestoneIds]);

  useEffect(() => {
    const pruned = pruneSelectedTags(filters.tags, scheduleTags);
    if (
      pruned.length === filters.tags.length &&
      pruned.every((tag, index) => tag === filters.tags[index])
    ) {
      return;
    }
    setFilters((prev) => ({ ...prev, tags: pruned }));
  }, [filters.tags, scheduleTags]);

  useEffect(() => {
    if (!fieldExtensionCatalogSettled) return;
    const current = filters.fieldFilters ?? {};
    const pruned = pruneFieldFilters(effectiveFieldDefs, current);
    if (pruned === current) return;
    const same =
      Object.keys(pruned).length === Object.keys(current).length &&
      Object.entries(pruned).every(([key, value]) => current[key] === value);
    if (same) return;
    setFilters((prev) => ({ ...prev, fieldFilters: pruned }));
  }, [effectiveFieldDefs, fieldExtensionCatalogSettled, filters.fieldFilters]);

  const prunedHiddenMilestoneGroupIds = useMemo(
    () => pruneHiddenMilestoneGroupIds(hiddenMilestoneGroupIds, milestoneGroups),
    [hiddenMilestoneGroupIds, milestoneGroups],
  );

  const prunedHiddenMilestoneIds = useMemo(
    () => pruneHiddenMilestoneIds(hiddenMilestoneIds, milestones),
    [hiddenMilestoneIds, milestones],
  );

  useEffect(() => {
    if (prunedHiddenMilestoneGroupIds.length === hiddenMilestoneGroupIds.length) {
      return;
    }
    setHiddenMilestoneGroupIds(prunedHiddenMilestoneGroupIds);
  }, [hiddenMilestoneGroupIds, prunedHiddenMilestoneGroupIds]);

  useEffect(() => {
    if (prunedHiddenMilestoneIds.length === hiddenMilestoneIds.length) {
      return;
    }
    setHiddenMilestoneIds(prunedHiddenMilestoneIds);
  }, [hiddenMilestoneIds, prunedHiddenMilestoneIds]);

  const hiddenMilestoneGroupIdSet = useMemo(
    () => new Set(prunedHiddenMilestoneGroupIds),
    [prunedHiddenMilestoneGroupIds],
  );

  const hiddenMilestoneIdSet = useMemo(
    () => new Set(prunedHiddenMilestoneIds),
    [prunedHiddenMilestoneIds],
  );

  const explanationMilestoneBand = useMemo(
    () =>
      resolveExplanationMilestoneBand(
        { milestoneGroups, milestones },
        explanationView,
        hiddenMilestoneGroupIdSet,
      ),
    [
      explanationView,
      hiddenMilestoneGroupIdSet,
      milestoneGroups,
      milestones,
    ],
  );

  const visibleMilestoneGroupIds = explanationMilestoneBand.visibleGroupIds;
  const milestonesForBandLayout = explanationMilestoneBand.milestones;

  const toggleCollapsed = useCallback(
    (key: string) => {
      clearExplanationOnHumanViewChange();
      setCollapsed((prev) => {
        const next = new Set(prev);
        if (next.has(key)) next.delete(key);
        else next.add(key);
        collapsedRef.current = next;
        return next;
      });
    },
    [clearExplanationOnHumanViewChange],
  );

  const updateFilters = useCallback(
    (patch: Partial<ScheduleFilters>) => {
      clearExplanationOnHumanViewChange();
      setFilters((prev) => ({ ...prev, ...patch }));
      setTaskSelection(emptyTaskSelection());
    },
    [clearExplanationOnHumanViewChange, setTaskSelection],
  );

  const updateFieldFilters = useCallback(
    (build: (prev: ScheduleFilters) => ScheduleFilters["fieldFilters"]) => {
      clearExplanationOnHumanViewChange();
      setFilters((prev) => ({
        ...prev,
        fieldFilters: build(prev),
      }));
      setTaskSelection(emptyTaskSelection());
    },
    [clearExplanationOnHumanViewChange, setTaskSelection],
  );

  const patchFieldFilter = useCallback(
    (def: ScheduleFieldDef, patch: Partial<FieldFilterCondition>) => {
      updateFieldFilters((prev) => applyFieldFilterPatch(prev, def, patch));
    },
    [updateFieldFilters],
  );

  const setFilterViewState = useCallback((state: ScheduleFilterViewState) => {
    setFilters({
      ...state.filters,
      tags: [...state.filters.tags],
    });
    setSearchField(state.searchField);
    setHiddenMilestoneGroupIds([...state.hiddenMilestoneGroupIds]);
    setHiddenMilestoneIds([...state.hiddenMilestoneIds]);
    setCollapsed((prev) => {
      const next = mergeFilterViewCollapsedSet(
        prev,
        state.collapsedCategoryIds,
        state.collapsedGroupIds,
      );
      collapsedRef.current = next;
      return next;
    });
    setCollapsedBubbleIds([...state.collapsedBubbleIds]);
    setBubblesHidden(state.bubblesHidden);
  }, []);

  const applyPartialFilterViewState = useCallback(
    (update: {
      filters?: ScheduleFilterViewState["filters"];
      searchField?: ScheduleFilterViewState["searchField"];
      hiddenMilestoneGroupIds?: ScheduleId[];
      hiddenMilestoneIds?: ScheduleId[];
      collapsed?: ReadonlySet<string>;
      collapsedBubbleIds?: ScheduleId[];
      bubblesHidden?: boolean;
    }) => {
      if (update.filters !== undefined) {
        setFilters({
          ...update.filters,
          tags: [...update.filters.tags],
        });
      }
      if (update.searchField !== undefined) {
        setSearchField(update.searchField);
      }
      if (update.hiddenMilestoneGroupIds !== undefined) {
        setHiddenMilestoneGroupIds([...update.hiddenMilestoneGroupIds]);
      }
      if (update.hiddenMilestoneIds !== undefined) {
        setHiddenMilestoneIds([...update.hiddenMilestoneIds]);
      }
      if (update.collapsed !== undefined) {
        const next = new Set(update.collapsed);
        collapsedRef.current = next;
        setCollapsed(next);
      }
      if (update.collapsedBubbleIds !== undefined) {
        setCollapsedBubbleIds([...update.collapsedBubbleIds]);
      }
      if (update.bubblesHidden !== undefined) {
        setBubblesHidden(update.bubblesHidden);
      }
    },
    [],
  );

  const getFilterViewState = useCallback((): ScheduleFilterViewState => {
    const { collapsedCategoryIds, collapsedGroupIds } =
      collapsedIdsFromSet(collapsed);
    return {
      filters,
      searchField,
      hiddenMilestoneGroupIds: prunedHiddenMilestoneGroupIds,
      hiddenMilestoneIds: prunedHiddenMilestoneIds,
      collapsedCategoryIds,
      collapsedGroupIds,
      collapsedBubbleIds: [...collapsedBubbleIds].sort(),
      bubblesHidden,
    };
  }, [
    bubblesHidden,
    collapsed,
    collapsedBubbleIds,
    filters,
    prunedHiddenMilestoneGroupIds,
    prunedHiddenMilestoneIds,
    searchField,
  ]);

  const toggleSpeechBubbleCollapsed = useCallback(
    (bubbleId: ScheduleId) => {
      const duringExplanation = explanationView != null;
      const collapsedOnScreen =
        duringExplanation && displayedCollapsedBubbleIdSet.has(bubbleId);

      clearExplanationOnHumanViewChange();

      setCollapsedBubbleIds((prev) => {
        if (duringExplanation) {
          if (collapsedOnScreen) {
            return prev.filter((id) => id !== bubbleId);
          }
          return prev.includes(bubbleId)
            ? prev
            : [...prev, bubbleId].sort();
        }
        if (prev.includes(bubbleId)) {
          return prev.filter((id) => id !== bubbleId);
        }
        return [...prev, bubbleId].sort();
      });
    },
    [
      clearExplanationOnHumanViewChange,
      displayedCollapsedBubbleIdSet,
      explanationView,
    ],
  );

  const expandSpeechBubble = useCallback((bubbleId: ScheduleId) => {
    setCollapsedBubbleIds((prev) =>
      prev.includes(bubbleId) ? prev.filter((id) => id !== bubbleId) : prev,
    );
  }, []);

  const replaceCollapsedBubbleIds = useCallback((ids: readonly ScheduleId[]) => {
    setCollapsedBubbleIds([...ids].sort());
  }, []);

  const setMilestoneGroupVisible = useCallback(
    (groupId: ScheduleId, visible: boolean) => {
      clearExplanationOnHumanViewChange();
      setHiddenMilestoneGroupIds((prev) => {
        const hidden = prev.includes(groupId);
        if (visible && hidden) return prev.filter((id) => id !== groupId);
        if (!visible && !hidden) return [...prev, groupId];
        return prev;
      });
    },
    [clearExplanationOnHumanViewChange],
  );

  const showAllMilestoneGroups = useCallback(() => {
    clearExplanationOnHumanViewChange();
    setHiddenMilestoneGroupIds([]);
  }, [clearExplanationOnHumanViewChange]);

  const setMilestoneMarkVisible = useCallback(
    (milestoneId: ScheduleId, visible: boolean) => {
      setHiddenMilestoneIds((prev) => {
        const hidden = prev.includes(milestoneId);
        if (visible && hidden) return prev.filter((id) => id !== milestoneId);
        if (!visible && !hidden) return [...prev, milestoneId];
        return prev;
      });
    },
    [],
  );

  const showAllMilestoneMarks = useCallback(() => {
    setHiddenMilestoneIds([]);
  }, []);

  const showOnlyMilestoneMark = useCallback(
    (milestoneId: ScheduleId) => {
      setHiddenMilestoneIds(
        hiddenMilestoneIdsForShowOnly(
          milestoneId,
          milestones,
          visibleMilestoneGroupIds,
        ),
      );
    },
    [milestones, visibleMilestoneGroupIds],
  );

  const showOnlyMilestoneGroup = useCallback(
    (groupId: ScheduleId) => {
      clearExplanationOnHumanViewChange();
      setHiddenMilestoneGroupIds(
        hiddenMilestoneGroupIdsForShowOnly(groupId, milestoneGroups),
      );
    },
    [clearExplanationOnHumanViewChange, milestoneGroups],
  );

  const setSearchFieldFromUi = useCallback(
    (field: SearchField) => {
      clearExplanationOnHumanViewChange();
      setSearchField(field);
    },
    [clearExplanationOnHumanViewChange],
  );

  const hideSpeechBubbles = useCallback(() => {
    clearExplanationOnHumanViewChange();
    setBubblesHidden(true);
    clearSpeechBubbleSelection();
  }, [clearExplanationOnHumanViewChange, clearSpeechBubbleSelection]);

  const showSpeechBubbles = useCallback(() => {
    clearExplanationOnHumanViewChange();
    setBubblesHidden(false);
  }, [clearExplanationOnHumanViewChange]);

  const toggleSpeechBubblesHidden = useCallback(() => {
    if (bubblesHidden) {
      showSpeechBubbles();
      return;
    }
    hideSpeechBubbles();
  }, [bubblesHidden, hideSpeechBubbles, showSpeechBubbles]);

  return {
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
    hiddenMilestoneIds,
    setHiddenMilestoneIds,
    prunedHiddenMilestoneGroupIds,
    prunedHiddenMilestoneIds,
    hiddenMilestoneGroupIdSet,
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
  };
}

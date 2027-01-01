// 責務: 絞り込みパネルの条件欄と候補一覧を描く。

import { StatusOptions } from "../../../shared/ui/StatusOptions";
import { statusLabel, type StatusItem } from "../../../core/catalog/statusCatalog";
import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type RefObject,
} from "react";
import { createPortal } from "react-dom";
import {
  buildMilestoneFilterList,
  filterMilestonesByQuery,
  formatMilestoneOptionLabel,
  initialMilestoneFilterActiveIndex,
  milestoneFilterClosedLabel,
  milestoneFilterValueFromOption,
  stepMilestoneFieldActiveIndex,
  type MilestoneFilterListState,
  type MilestoneFilterOption,
} from "../../milestone/model/milestoneField";
import { filterTagsByQuery } from "../../../core/schedule/taskTags";
import type {
  Milestone,
  MilestoneGroup,
  ScheduleId,
} from "../../../core/schedule/types";
import { UNASSIGNED_FILTER, UNASSIGNED_LABEL } from "../model/scheduleFilters";
import type { ConfidenceFilter, OverdueFilter, RelationFilter, ScheduleFilters, StatusFilter } from "../model/scheduleFilters";
import { anchorBelowRect, menuShiftForRect } from "../../../shared/ui/anchoredMenu";
import type { AssigneeFilterOption } from "./assigneeFilterOption";
import {
  FilterComboDropdown,
  FilterPanelScrollRefContext,
  isFilterComboDropdownTarget,
} from "./filterComboDropdown";
import {
  filterPanelVerticalPaddingPx,
  filterSearchListMaxHeightPx,
  readUiScale,
} from "./filterListMetrics";
import {
  filterPanelHeightLayout,
  filterPanelMaxOuterHeightPx,
} from "./filterPanelLayout";
import { FilterFieldFiltersSection } from "./FilterFieldFiltersSection";
import type { FieldFilterCondition } from "../model/fieldFilters";
import type { ScheduleFieldDef } from "../../../core/schedule/types";

const FILTER_TAG_LIST_MAX_ROWS = 6;

function filterMilestoneStatusHeightPx(): number {
  const s = readUiScale();
  return 6 * s * 2 + 13 * s * 1.5 + 1;
}

function filterMilestoneDropdownMaxHeightPx(
  anchorBottom: number,
  listState: MilestoneFilterListState,
): number {
  const listBudget = filterSearchListMaxHeightPx(
    anchorBottom,
    FILTER_TAG_LIST_MAX_ROWS,
  );
  let extra = 0;
  if (listState.noMatches || listState.truncated) {
    extra += filterMilestoneStatusHeightPx();
  }
  return listBudget + extra;
}

type FilterTagFieldProps = {
  scheduleTags: string[];
  selectedTags: string[];
  onTagsChange: (tags: string[]) => void;
};

function FilterTagField({
  scheduleTags,
  selectedTags,
  onTagsChange,
}: FilterTagFieldProps) {
  const inputId = useId();
  const listId = `${inputId}-list`;
  const [query, setQuery] = useState("");
  const [listOpen, setListOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [listMaxHeight, setListMaxHeight] = useState<number | undefined>(
    undefined,
  );
  const inputRef = useRef<HTMLInputElement>(null);
  const comboRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const [clearAnnouncement, setClearAnnouncement] = useState("");

  const candidates = useMemo(
    () => filterTagsByQuery(scheduleTags, query),
    [scheduleTags, query],
  );

  const toggleTag = (tag: string) => {
    const selected = new Set(selectedTags);
    if (selected.has(tag)) selected.delete(tag);
    else selected.add(tag);
    onTagsChange(scheduleTags.filter((item) => selected.has(item)));
  };

  const clearSelectedTags = () => {
    onTagsChange([]);
    setClearAnnouncement("");
    queueMicrotask(() => setClearAnnouncement("タグの選択を外しました"));
    inputRef.current?.focus();
  };

  const updateListMaxHeight = () => {
    const input = inputRef.current;
    if (!input) return;
    const bottom = input.getBoundingClientRect().bottom + 4 * readUiScale();
    setListMaxHeight(
      filterSearchListMaxHeightPx(bottom, FILTER_TAG_LIST_MAX_ROWS),
    );
  };

  useLayoutEffect(() => {
    if (!listOpen) return;
    updateListMaxHeight();
    const onResize = () => updateListMaxHeight();
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [listOpen, query]);

  useLayoutEffect(() => {
    if (!listOpen || !listRef.current) return;
    const list = listRef.current;
    const row = list.querySelector<HTMLElement>(
      `[data-tag-index="${activeIndex}"]`,
    );
    if (!row) return;
    const rowTop = row.offsetTop;
    const rowBottom = rowTop + row.offsetHeight;
    if (rowTop < list.scrollTop) {
      list.scrollTop = rowTop;
    } else if (rowBottom > list.scrollTop + list.clientHeight) {
      list.scrollTop = rowBottom - list.clientHeight;
    }
  }, [activeIndex, listOpen, candidates.length]);

  const onInputKeyDown = (event: ReactKeyboardEvent<HTMLInputElement>) => {
    const composing =
      event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229;

    if (event.key === "ArrowDown") {
      if (composing) return;
      event.preventDefault();
      event.stopPropagation();
      if (!listOpen) {
        setActiveIndex(0);
        setListOpen(true);
        return;
      }
      setActiveIndex((prev) => Math.min(prev + 1, Math.max(candidates.length - 1, 0)));
      return;
    }
    if (event.key === "ArrowUp") {
      if (composing) return;
      event.preventDefault();
      event.stopPropagation();
      if (!listOpen) {
        setActiveIndex(Math.max(candidates.length - 1, 0));
        setListOpen(true);
        return;
      }
      setActiveIndex((prev) => Math.max(prev - 1, 0));
      return;
    }
    if (event.key === "Enter") {
      if (composing) return;
      if (!listOpen) return;
      event.preventDefault();
      event.stopPropagation();
      const tag = candidates[activeIndex];
      if (tag) toggleTag(tag);
      return;
    }
    if (event.key === "Escape" && listOpen) {
      event.preventDefault();
      event.stopPropagation();
      setListOpen(false);
    }
  };

  const activeOptionId =
    listOpen && candidates[activeIndex]
      ? `${listId}-opt-${activeIndex}`
      : undefined;

  const showClearTags = selectedTags.length > 0;

  return (
    <div className="filter-panel-field filter-panel-tags filter-panel-field-span">
      <div className="filter-panel-tag-heading">
        <label className="filter-panel-tag-label" htmlFor={inputId}>タグ</label>
        {showClearTags ? (
          <button
            type="button"
            className="filter-clear-all"
            aria-label="タグの選択を外す"
            onMouseDown={(e) => e.preventDefault()}
            onClick={clearSelectedTags}
          >
            選択を外す
          </button>
        ) : null}
      </div>
      <div className="filter-panel-sr-only" role="status" aria-live="polite">
        {clearAnnouncement}
      </div>
      <div className="filter-panel-tag-combo" ref={comboRef}>
        <input
          ref={inputRef}
          id={inputId}
          type="text"
          className="filter-panel-tag-input"
          role="combobox"
          aria-expanded={listOpen}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={activeOptionId}
          placeholder="タグ名で検索"
          autoComplete="off"
          spellCheck={false}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setActiveIndex(0);
            setListOpen(true);
          }}
          onFocus={() => setListOpen(true)}
          onBlur={() => setListOpen(false)}
          onClick={() => {
            if (!listOpen) setListOpen(true);
          }}
          onKeyDown={onInputKeyDown}
        />
        <FilterComboDropdown open={listOpen} anchorRef={inputRef}>
          <ul
            id={listId}
            ref={listRef}
            className="filter-panel-tag-options"
            role="listbox"
            aria-multiselectable="true"
            style={
              listMaxHeight != null ? { maxHeight: listMaxHeight } : undefined
            }
          >
            {candidates.length > 0 ? (
              candidates.map((tag, index) => {
                const checked = selectedTags.includes(tag);
                const active = index === activeIndex;
                return (
                  <li
                    key={tag}
                    id={`${listId}-opt-${index}`}
                    role="option"
                    aria-selected={checked}
                    data-tag-index={index}
                    className={
                      active
                        ? "filter-panel-tag-option filter-panel-tag-option-active"
                        : "filter-panel-tag-option"
                    }
                    title={tag}
                    onMouseDown={(e) => e.preventDefault()}
                    onMouseEnter={() => setActiveIndex(index)}
                    onClick={() => toggleTag(tag)}
                  >
                    <span className="filter-panel-tag-option-check" aria-hidden="true">
                      <input type="checkbox" readOnly tabIndex={-1} checked={checked} />
                    </span>
                    <span className="filter-panel-tag-option-label">{tag}</span>
                  </li>
                );
              })
            ) : (
              <li
                className="filter-panel-tag-none"
                role="status"
                aria-live="polite"
              >
                該当するタグはありません
              </li>
            )}
          </ul>
        </FilterComboDropdown>
      </div>
    </div>
  );
}

type FilterMilestoneMarkFieldProps = {
  milestones: Milestone[];
  hiddenMilestoneIds: ScheduleId[];
  onMilestoneMarkVisible: (milestoneId: ScheduleId, visible: boolean) => void;
  onShowAllMilestoneMarks: () => void;
};

function FilterMilestoneMarkField({
  milestones,
  hiddenMilestoneIds,
  onMilestoneMarkVisible,
  onShowAllMilestoneMarks,
}: FilterMilestoneMarkFieldProps) {
  const inputId = useId();
  const listId = `${inputId}-list`;
  const [query, setQuery] = useState("");
  const [listOpen, setListOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [listMaxHeight, setListMaxHeight] = useState<number | undefined>(
    undefined,
  );
  const inputRef = useRef<HTMLInputElement>(null);
  const comboRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const [clearAnnouncement, setClearAnnouncement] = useState("");

  const hiddenSet = useMemo(
    () => new Set(hiddenMilestoneIds),
    [hiddenMilestoneIds],
  );

  const candidates = useMemo(
    () => filterMilestonesByQuery(milestones, query),
    [milestones, query],
  );

  const toggleMark = (milestoneId: ScheduleId) => {
    onMilestoneMarkVisible(milestoneId, hiddenSet.has(milestoneId));
  };

  const showAllMarks = () => {
    onShowAllMilestoneMarks();
    setClearAnnouncement("");
    queueMicrotask(() => setClearAnnouncement("帯の印をすべて表示に戻しました"));
    inputRef.current?.focus();
  };

  const updateListMaxHeight = () => {
    const combo = comboRef.current;
    if (!combo) return;
    const input = inputRef.current;
    const bottom = input
      ? input.getBoundingClientRect().bottom + 4 * readUiScale()
      : combo.getBoundingClientRect().bottom;
    setListMaxHeight(
      filterSearchListMaxHeightPx(bottom, FILTER_TAG_LIST_MAX_ROWS),
    );
  };

  useLayoutEffect(() => {
    if (!listOpen) return;
    updateListMaxHeight();
    const onResize = () => updateListMaxHeight();
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [listOpen, query]);

  useLayoutEffect(() => {
    if (!listOpen || !listRef.current) return;
    const list = listRef.current;
    const row = list.querySelector<HTMLElement>(
      `[data-milestone-mark-index="${activeIndex}"]`,
    );
    if (!row) return;
    const rowTop = row.offsetTop;
    const rowBottom = rowTop + row.offsetHeight;
    if (rowTop < list.scrollTop) {
      list.scrollTop = rowTop;
    } else if (rowBottom > list.scrollTop + list.clientHeight) {
      list.scrollTop = rowBottom - list.clientHeight;
    }
  }, [activeIndex, listOpen, candidates.length]);

  const onInputKeyDown = (event: ReactKeyboardEvent<HTMLInputElement>) => {
    const composing =
      event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229;

    if (event.key === "ArrowDown") {
      if (composing) return;
      event.preventDefault();
      event.stopPropagation();
      if (!listOpen) {
        setActiveIndex(0);
        setListOpen(true);
        return;
      }
      setActiveIndex((prev) => Math.min(prev + 1, Math.max(candidates.length - 1, 0)));
      return;
    }
    if (event.key === "ArrowUp") {
      if (composing) return;
      event.preventDefault();
      event.stopPropagation();
      if (!listOpen) {
        setActiveIndex(Math.max(candidates.length - 1, 0));
        setListOpen(true);
        return;
      }
      setActiveIndex((prev) => Math.max(prev - 1, 0));
      return;
    }
    if (event.key === "Enter") {
      if (composing) return;
      if (!listOpen) return;
      event.preventDefault();
      event.stopPropagation();
      const milestone = candidates[activeIndex];
      if (milestone) toggleMark(milestone.id);
      return;
    }
    if (event.key === "Escape" && listOpen) {
      event.preventDefault();
      event.stopPropagation();
      setListOpen(false);
    }
  };

  const activeOptionId =
    listOpen && candidates[activeIndex]
      ? `${listId}-opt-${activeIndex}`
      : undefined;

  const showShowAll = hiddenMilestoneIds.length > 0;

  return (
    <div className="filter-panel-field filter-panel-tags filter-panel-field-span">
      <div className="filter-panel-tag-heading">
        <label className="filter-panel-tag-label" htmlFor={inputId}>
          帯の印
        </label>
        {showShowAll ? (
          <button
            type="button"
            className="filter-clear-all"
            aria-label="帯の印をすべて表示"
            onMouseDown={(e) => e.preventDefault()}
            onClick={showAllMarks}
          >
            すべて表示
          </button>
        ) : null}
      </div>
      <div className="filter-panel-sr-only" role="status" aria-live="polite">
        {clearAnnouncement}
      </div>
      <div className="filter-panel-tag-combo" ref={comboRef}>
        <input
          ref={inputRef}
          id={inputId}
          type="text"
          className="filter-panel-tag-input"
          role="combobox"
          aria-expanded={listOpen}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={activeOptionId}
          placeholder="名前か日付で検索"
          autoComplete="off"
          spellCheck={false}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setActiveIndex(0);
            setListOpen(true);
          }}
          onFocus={() => setListOpen(true)}
          onBlur={() => setListOpen(false)}
          onClick={() => {
            if (!listOpen) setListOpen(true);
          }}
          onKeyDown={onInputKeyDown}
        />
        {listOpen ? (
          <ul
            id={listId}
            ref={listRef}
            className="filter-panel-tag-options"
            role="listbox"
            aria-multiselectable="true"
            style={
              listMaxHeight != null ? { maxHeight: listMaxHeight } : undefined
            }
          >
            {candidates.length > 0 ? (
              candidates.map((milestone, index) => {
                const checked = !hiddenSet.has(milestone.id);
                const active = index === activeIndex;
                const label = formatMilestoneOptionLabel(milestone);
                return (
                  <li
                    key={milestone.id}
                    id={`${listId}-opt-${index}`}
                    role="option"
                    aria-selected={checked}
                    data-milestone-mark-index={index}
                    className={
                      active
                        ? "filter-panel-tag-option filter-panel-tag-option-active"
                        : "filter-panel-tag-option"
                    }
                    title={label}
                    onMouseDown={(e) => e.preventDefault()}
                    onMouseEnter={() => setActiveIndex(index)}
                    onClick={() => toggleMark(milestone.id)}
                  >
                    <span className="filter-panel-tag-option-check" aria-hidden="true">
                      <input type="checkbox" readOnly tabIndex={-1} checked={checked} />
                    </span>
                    <span className="filter-panel-tag-option-label">{label}</span>
                  </li>
                );
              })
            ) : (
              <li
                className="filter-panel-tag-none"
                role="status"
                aria-live="polite"
              >
                該当するマイルストンはありません
              </li>
            )}
          </ul>
        ) : null}
      </div>
    </div>
  );
}

type FilterMilestoneFieldProps = {
  filterValue: string;
  milestones: Milestone[];
  onMilestoneChange: (value: string) => void;
};

function filterMilestoneOptionLabel(option: MilestoneFilterOption): string {
  if (option.kind === "all") return "すべて";
  if (option.kind === "none") return "なし";
  return option.label;
}

function filterMilestoneOptionKey(option: MilestoneFilterOption): string {
  if (option.kind === "all") return "all";
  if (option.kind === "none") return "none";
  return option.id;
}

function FilterMilestoneField({
  filterValue,
  milestones,
  onMilestoneChange,
}: FilterMilestoneFieldProps) {
  const inputId = useId();
  const listId = `${inputId}-list`;
  const inputRef = useRef<HTMLInputElement>(null);
  const comboRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const [listOpen, setListOpen] = useState(false);
  const [filterQuery, setFilterQuery] = useState("");
  const [inputText, setInputText] = useState(() =>
    milestoneFilterClosedLabel(filterValue, milestones),
  );
  const [typing, setTyping] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [listMaxHeight, setListMaxHeight] = useState<number | undefined>(
    undefined,
  );

  const closedLabel = useMemo(
    () => milestoneFilterClosedLabel(filterValue, milestones),
    [filterValue, milestones],
  );

  const listState = useMemo(
    () => buildMilestoneFilterList(milestones, filterQuery),
    [filterQuery, milestones],
  );

  const syncActiveToList = (query: string) => {
    const list = buildMilestoneFilterList(milestones, query);
    setActiveIndex(
      initialMilestoneFilterActiveIndex(filterValue, list, query),
    );
  };

  useEffect(() => {
    if (listOpen) return;
    setInputText(closedLabel);
    setFilterQuery("");
    setTyping(false);
  }, [closedLabel, listOpen]);

  useLayoutEffect(() => {
    if (!listOpen) return;
    const applyMaxHeight = () => {
      const input = inputRef.current;
      if (!input) return;
      const bottom = input.getBoundingClientRect().bottom + 4 * readUiScale();
      setListMaxHeight(
        filterMilestoneDropdownMaxHeightPx(bottom, listState),
      );
    };
    applyMaxHeight();
    const onResize = () => applyMaxHeight();
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [listOpen, listState]);

  useLayoutEffect(() => {
    if (!listOpen || !listRef.current || activeIndex < 0) return;
    if (listState.options.length === 0) return;
    const list = listRef.current;
    const row = list.querySelector<HTMLElement>(
      `[data-filter-milestone-index="${activeIndex}"]`,
    );
    if (!row) return;
    const listRect = list.getBoundingClientRect();
    const rowRect = row.getBoundingClientRect();
    if (rowRect.top < listRect.top) {
      list.scrollTop -= listRect.top - rowRect.top;
    } else if (rowRect.bottom > listRect.bottom) {
      list.scrollTop += rowRect.bottom - listRect.bottom;
    }
  }, [activeIndex, listOpen, listState.options.length, listMaxHeight]);

  const selectAllInput = () => {
    const input = inputRef.current;
    if (!input) return;
    input.setSelectionRange(0, input.value.length);
  };

  const commitOption = (option: MilestoneFilterOption) => {
    const next = milestoneFilterValueFromOption(option);
    if (next !== filterValue) {
      onMilestoneChange(next);
    }
    setListOpen(false);
    setFilterQuery("");
    setTyping(false);
    setInputText(milestoneFilterClosedLabel(next, milestones));
  };

  const onFocus = () => {
    setListOpen(true);
    setFilterQuery("");
    setTyping(false);
    setInputText(closedLabel);
    syncActiveToList("");
    queueMicrotask(() => selectAllInput());
  };

  const onBlur = () => {
    setListOpen(false);
    setFilterQuery("");
    setTyping(false);
    setInputText(closedLabel);
  };

  const onInputChange = (text: string) => {
    setTyping(true);
    setFilterQuery(text);
    setInputText(text);
    setListOpen(true);
    syncActiveToList(text);
  };

  const onInputKeyDown = (event: ReactKeyboardEvent<HTMLInputElement>) => {
    const composing =
      event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229;

    if (!typing && (event.key === "ArrowLeft" || event.key === "ArrowRight")) {
      event.preventDefault();
      selectAllInput();
      return;
    }

    if (event.key === "ArrowDown") {
      if (composing) return;
      event.preventDefault();
      event.stopPropagation();
      if (!listOpen) {
        setListOpen(true);
        syncActiveToList(filterQuery);
        return;
      }
      setActiveIndex((prev) =>
        stepMilestoneFieldActiveIndex(
          prev,
          listState.options.length,
          "down",
        ),
      );
      return;
    }
    if (event.key === "ArrowUp") {
      if (composing) return;
      event.preventDefault();
      event.stopPropagation();
      if (!listOpen) {
        setListOpen(true);
        syncActiveToList(filterQuery);
        return;
      }
      setActiveIndex((prev) =>
        stepMilestoneFieldActiveIndex(prev, listState.options.length, "up"),
      );
      return;
    }
    if (event.key === "Enter") {
      if (composing) return;
      if (!listOpen) return;
      event.preventDefault();
      event.stopPropagation();
      if (listState.noMatches || activeIndex < 0) return;
      const option = listState.options[activeIndex];
      if (option) commitOption(option);
      return;
    }
    if (event.key === "Escape" && listOpen) {
      event.preventDefault();
      event.stopPropagation();
      setListOpen(false);
      setFilterQuery("");
      setTyping(false);
      setInputText(closedLabel);
      queueMicrotask(() => selectAllInput());
    }
  };

  const activeOptionId =
    listOpen && activeIndex >= 0 && listState.options[activeIndex]
      ? `${listId}-opt-${activeIndex}`
      : undefined;

  const listboxId =
    listOpen && listState.options.length > 0 ? listId : undefined;

  return (
    <div className="filter-panel-field filter-panel-milestone">
      <label className="filter-panel-milestone-label" htmlFor={inputId}>
        マイルストン
      </label>
      <div className="filter-panel-milestone-combo" ref={comboRef}>
        <input
          ref={inputRef}
          id={inputId}
          type="text"
          className="filter-panel-milestone-input"
          role="combobox"
          aria-expanded={listOpen}
          aria-controls={listboxId}
          aria-autocomplete="list"
          aria-activedescendant={activeOptionId}
          autoComplete="off"
          spellCheck={false}
          value={inputText}
          onChange={(e) => onInputChange(e.target.value)}
          onFocus={onFocus}
          onBlur={onBlur}
          onMouseDown={(e) => {
            if (!typing && listOpen) e.preventDefault();
          }}
          onClick={() => {
            if (!typing) selectAllInput();
            if (!listOpen) setListOpen(true);
          }}
          onKeyDown={onInputKeyDown}
        />
        <FilterComboDropdown
          open={listOpen}
          anchorRef={inputRef}
          className="filter-panel-milestone-dropdown"
          style={
            listMaxHeight != null ? { maxHeight: listMaxHeight } : undefined
          }
        >
          {listState.options.length > 0 ? (
            <ul
              id={listId}
              ref={listRef}
              className="filter-panel-milestone-options"
              role="listbox"
            >
              {listState.options.map((option, index) => {
                const active = index === activeIndex;
                return (
                  <li key={filterMilestoneOptionKey(option)}>
                    <button
                      type="button"
                      role="option"
                      id={`${listId}-opt-${index}`}
                      data-filter-milestone-index={index}
                      aria-selected={active}
                      className={
                        active
                          ? "filter-panel-milestone-option filter-panel-milestone-option-active"
                          : "filter-panel-milestone-option"
                      }
                      tabIndex={-1}
                      onMouseDown={(e) => e.preventDefault()}
                      onMouseEnter={() => setActiveIndex(index)}
                      onClick={() => commitOption(option)}
                    >
                      {filterMilestoneOptionLabel(option)}
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : null}
          {listState.noMatches ? (
            <p
              className="filter-panel-milestone-status"
              role="status"
              aria-live="polite"
            >
              一致するマイルストンがありません
            </p>
          ) : null}
          {listState.truncated ? (
            <p
              className="filter-panel-milestone-status"
              role="status"
              aria-live="polite"
            >
              さらに絞り込んでください
            </p>
          ) : null}
        </FilterComboDropdown>
      </div>
    </div>
  );
}

type FilterPanelProps = {
  open: boolean;
  onClose: () => void;
  anchorRef: RefObject<HTMLElement | null>;
  filters: ScheduleFilters;
  milestones: Milestone[];
  milestoneGroups: MilestoneGroup[];
  hiddenMilestoneGroupIds: ScheduleId[];
  hiddenMilestoneIds: ScheduleId[];
  onMilestoneGroupVisible: (groupId: ScheduleId, visible: boolean) => void;
  onMilestoneMarkVisible: (milestoneId: ScheduleId, visible: boolean) => void;
  onShowAllMilestoneMarks: () => void;
  assigneeFilterOptions: AssigneeFilterOption[];
  statuses: readonly StatusItem[];
  scheduleTags: string[];
  scheduleFields?: readonly ScheduleFieldDef[];
  onFiltersChange: (patch: Partial<ScheduleFilters>) => void;
  onPatchFieldFilter: (
    def: ScheduleFieldDef,
    patch: Partial<FieldFilterCondition>,
  ) => void;
  onUpdateFieldFilters: (
    build: (prev: ScheduleFilters) => ScheduleFilters["fieldFilters"],
  ) => void;
};

export function FilterPanel({
  open,
  onClose,
  anchorRef,
  filters,
  milestones,
  milestoneGroups,
  hiddenMilestoneGroupIds,
  hiddenMilestoneIds,
  onMilestoneGroupVisible,
  onMilestoneMarkVisible,
  onShowAllMilestoneMarks,
  assigneeFilterOptions,
  statuses,
  scheduleTags,
  scheduleFields,
  onFiltersChange,
  onPatchFieldFilter,
  onUpdateFieldFilters,
}: FilterPanelProps) {
  const hiddenMilestoneGroupSet = new Set(hiddenMilestoneGroupIds);
  const panelRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState({ left: 0, top: 0 });
  const [shift, setShift] = useState({ x: 0, y: 0 });
  const [panelScrolls, setPanelScrolls] = useState(false);
  const [panelOuterHeight, setPanelOuterHeight] = useState<number | undefined>(
    undefined,
  );

  const layoutSignature = useMemo(
    () =>
      JSON.stringify({
        assignee: filters.assignee,
        status: filters.status,
        confidence: filters.confidence,
        overdue: filters.overdue,
        relation: filters.relation,
        milestone: filters.milestone,
        tags: filters.tags,
        fieldFilters: filters.fieldFilters,
        milestoneGroupCount: milestoneGroups.length,
        tagCount: scheduleTags.length,
        fieldDefCount: scheduleFields?.length ?? 0,
      }),
    [
      filters,
      milestoneGroups.length,
      scheduleFields?.length,
      scheduleTags.length,
    ],
  );

  useLayoutEffect(() => {
    if (!open || !anchorRef.current) return;
    setPosition(anchorBelowRect(anchorRef.current));
    setShift({ x: 0, y: 0 });
    setPanelScrolls(false);
    setPanelOuterHeight(undefined);
  }, [anchorRef, open]);

  const measurePanelLayout = useCallback(() => {
    const panel = panelRef.current;
    const grid = gridRef.current;
    if (!panel || !grid || !open) return;
    const maxOuter = filterPanelMaxOuterHeightPx(
      position.top,
      window.innerHeight,
    );
    const padding = filterPanelVerticalPaddingPx();
    const layout = filterPanelHeightLayout(
      grid.scrollHeight,
      padding,
      maxOuter,
    );
    setPanelScrolls(layout.scrolls);
    setPanelOuterHeight(layout.outerHeight);
    const width = panel.offsetWidth;
    const next = menuShiftForRect(
      position.left,
      position.top,
      width,
      layout.outerHeight,
    );
    setShift((prev) =>
      prev.x === next.x && prev.y === next.y ? prev : next,
    );
  }, [open, position.left, position.top]);

  useLayoutEffect(() => {
    if (!open) return;
    measurePanelLayout();
    const grid = gridRef.current;
    if (!grid) return;
    const observer = new ResizeObserver(() => measurePanelLayout());
    observer.observe(grid);
    const onResize = () => measurePanelLayout();
    window.addEventListener("resize", onResize);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", onResize);
    };
  }, [layoutSignature, measurePanelLayout, open]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (
        target instanceof Element &&
        (target.closest(".date-popover") ||
          isFilterComboDropdownTarget(target))
      ) {
        return;
      }
      if (anchorRef.current?.contains(target) || panelRef.current?.contains(target)) {
        return;
      }
      const active = document.activeElement;
      if (
        active instanceof HTMLSelectElement &&
        panelRef.current?.contains(active)
      ) {
        return;
      }
      onClose();
    };
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [anchorRef, onClose, open]);

  if (!open) return null;

  const panelClassName = panelScrolls
    ? "filter-panel filter-panel--fixed filter-panel--scrollable"
    : "filter-panel filter-panel--fixed";

  return createPortal(
    <FilterPanelScrollRefContext.Provider value={scrollRef}>
      <div
        className={panelClassName}
        ref={panelRef}
        style={{
          left: position.left + shift.x,
          top: position.top + shift.y,
          maxHeight:
            panelScrolls && panelOuterHeight != null
              ? panelOuterHeight
              : undefined,
        }}
      >
        <div className="filter-panel-scroll" ref={scrollRef}>
          <p className="settings-note filter-panel-scope-note">
            このウィンドウだけの絞り込みです。
          </p>
          <div className="filter-panel-grid" ref={gridRef}>
        <label className="filter-panel-field">
          <span>担当者</span>
          <select
            aria-label="担当者"
            value={filters.assignee}
            onChange={(e) => onFiltersChange({ assignee: e.target.value })}
          >
            <option value="all">すべて</option>
            <option value={UNASSIGNED_FILTER}>{UNASSIGNED_LABEL}</option>
            {assigneeFilterOptions.map((option) => (
              <option key={option.id} value={option.id}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
        <label className="filter-panel-field">
          <span>ステータス</span>
          <select
            aria-label="ステータス"
            value={filters.status}
            onChange={(e) =>
              onFiltersChange({ status: e.target.value as StatusFilter })
            }
          >
            <option value="all">すべて</option>
            <option value="not-done">完了以外</option>
            <StatusOptions
              statuses={statuses}
              current={
                filters.status === "all" || filters.status === "not-done"
                  ? undefined
                  : filters.status
              }
              currentLabel={
                filters.status === "all" || filters.status === "not-done"
                  ? undefined
                  : statusLabel(statuses, filters.status)
              }
            />
          </select>
        </label>
        <label className="filter-panel-field">
          <span>確度</span>
          <select
            aria-label="確度"
            value={filters.confidence}
            onChange={(e) =>
              onFiltersChange({ confidence: e.target.value as ConfidenceFilter })
            }
          >
            <option value="all">すべて</option>
            <option value="tentative">未確定</option>
            <option value="committed">確定</option>
          </select>
        </label>
        <label className="filter-panel-field">
          <span>期限</span>
          <select
            aria-label="期限"
            value={filters.overdue}
            onChange={(e) =>
              onFiltersChange({ overdue: e.target.value as OverdueFilter })
            }
          >
            <option value="all">すべて</option>
            <option value="overdue">期限超過</option>
          </select>
        </label>
        <label className="filter-panel-field">
          <span>前後</span>
          <select
            aria-label="前後"
            value={filters.relation}
            onChange={(e) =>
              onFiltersChange({ relation: e.target.value as RelationFilter })
            }
          >
            <option value="all">すべて</option>
            <option value="broken">破綻のみ</option>
          </select>
        </label>
        <FilterMilestoneField
          filterValue={filters.milestone}
          milestones={milestones}
          onMilestoneChange={(milestone) => onFiltersChange({ milestone })}
        />
        {scheduleTags.length === 0 ? (
          <div className="filter-panel-field filter-panel-tags filter-panel-field-span">
            <span>タグ</span>
            <p className="filter-panel-empty-tags" role="status">
              タグはありません
            </p>
          </div>
        ) : (
          <FilterTagField
            scheduleTags={scheduleTags}
            selectedTags={filters.tags}
            onTagsChange={(tags) => onFiltersChange({ tags })}
          />
        )}
        {milestones.length > 0 ? (
          <FilterMilestoneMarkField
            milestones={milestones}
            hiddenMilestoneIds={hiddenMilestoneIds}
            onMilestoneMarkVisible={onMilestoneMarkVisible}
            onShowAllMilestoneMarks={onShowAllMilestoneMarks}
          />
        ) : null}
        {milestoneGroups.length > 0 ? (
          <div className="filter-panel-field filter-panel-milestone-groups">
            <span>帯の線</span>
            <div className="filter-panel-checks">
              {milestoneGroups.map((group) => (
                <label key={group.id} className="filter-panel-check">
                  <input
                    type="checkbox"
                    checked={!hiddenMilestoneGroupSet.has(group.id)}
                    onChange={(e) =>
                      onMilestoneGroupVisible(group.id, e.target.checked)
                    }
                  />
                  <span>{group.name}</span>
                </label>
              ))}
            </div>
          </div>
        ) : null}
        {scheduleFields != null && scheduleFields.length > 0 ? (
          <FilterFieldFiltersSection
            scheduleFields={scheduleFields}
            filters={filters}
            onPatchFieldFilter={onPatchFieldFilter}
            onUpdateFieldFilters={onUpdateFieldFilters}
          />
        ) : null}
          </div>
        </div>
      </div>
    </FilterPanelScrollRefContext.Provider>,
    document.getElementById("root") ?? document.body,
  );
}

// @vitest-environment jsdom
import { fireEvent, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { ExplanationOverlayState } from "../../explain/model/explainOverlay";
import type { ScheduleId } from "../../../core/schedule/types";
import type { VisibleRow } from "../../row/model/visibleRow";
import {
  CAT_ID,
  defaultRows,
  guideIndex,
  groupRow,
  categoryRow,
  hierarchyOutlineRow,
  HIERARCHY_ID,
  MILESTONE_GROUP_ID,
  MILESTONE_ID,
  renderSidebar,
  rollupText,
  SIDEBAR_COLUMNS_ALL,
  SIDEBAR_COLUMNS_OFF,
  taskChosa,
  taskJissou,
  TASK_CHOSA_ID,
  TASK_JISSO_ID,
  taskRowByName,
} from "../../../test-support/sidebarDomTestHelpers";

describe("Sidebar dom render", () => {
  // feature: VIEW-03, NAV-04
  // spec: VIEW-03-SIDEBAR-ROLLUP-DRAW NAV-04-SIDEBAR-TRIANGLE-DRAW
  it("shows category grip collapse triangle name and rollup 60%", () => {
    const { container } = renderSidebar();
    const design = categoryRow(container);
    const upstream = groupRow(container);

    expect(
      within(design).getByRole("button", { name: "カテゴリを並べ替える" }),
    ).toBeTruthy();
    expect(within(design).getByRole("button", { name: "設計 を折りたたむ" }).textContent).toBe(
      "▼",
    );
    expect(within(design).getByText("設計")).toBeTruthy();
    expect(rollupText(design)).toBe("60%");
    expect(rollupText(upstream)).toBe("40%");
  });

  // feature: VIEW-03, NAV-04
  // spec: VIEW-03-SIDEBAR-ROLLUP-DRAW NAV-04-SIDEBAR-TRIANGLE-DRAW
  it("shows group grip collapse triangle name and rollup 40%", () => {
    const { container } = renderSidebar();
    const design = categoryRow(container);
    const upstream = groupRow(container);

    expect(
      within(upstream).getByRole("button", { name: "グループを並べ替える" }),
    ).toBeTruthy();
    expect(
      within(upstream).getByRole("button", { name: "上流 を折りたたむ" }).textContent,
    ).toBe("▼");
    expect(within(upstream).getByText("上流")).toBeTruthy();
    expect(rollupText(upstream)).toBe("40%");
    expect(rollupText(design)).toBe("60%");
  });

  // feature: VIEW-03, NAV-04
  // spec: VIEW-03-SIDEBAR-ROLLUP-DRAW NAV-04-SIDEBAR-TRIANGLE-DRAW
  it("shows outline heading grip collapse triangle name and rollup 15%", () => {
    const outlineRows: VisibleRow[] = [
      {
        type: "hierarchy",
        id: HIERARCHY_ID,
        label: "見出し",
        y: 0,
        collapsed: false,
        summary: null,
        rollupPercent: 15,
        levelIndex: 1,
        depth: 1,
        rowKind: "middle",
        ancestorIds: [],
      },
    ];
    const { container } = renderSidebar({
      rows: outlineRows,
      levelCount: 3,
      usesOutlineStorage: true,
    });
    const heading = hierarchyOutlineRow(container);
    const grip = within(heading).getByRole("button", { name: "階層を並べ替える" });

    expect(grip.getAttribute("aria-disabled")).toBe("true");
    expect(
      within(heading).getByRole("button", { name: "見出し を折りたたむ" }).textContent,
    ).toBe("▼");
    expect(within(heading).getByText("見出し")).toBeTruthy();
    expect(rollupText(heading)).toBe("15%");
  });

  // feature: VIEW-03
  // spec: VIEW-03-SIDEBAR-ROLLUP-DRAW
  it("hides rollup percent when rollupPercent is null", () => {
    const { container, rerenderSidebar } = renderSidebar();
    const design = categoryRow(container);
    const upstream = groupRow(container);
    expect(rollupText(design)).toBe("60%");
    expect(rollupText(upstream)).toBe("40%");

    const rowsWithoutRollup: VisibleRow[] = [
      {
        ...(defaultRows[0] as Extract<VisibleRow, { type: "category" }>),
        rollupPercent: null,
      },
      defaultRows[1]!,
      defaultRows[2]!,
      defaultRows[3]!,
    ];
    rerenderSidebar({ rows: rowsWithoutRollup });

    const designAfter = categoryRow(container);
    const upstreamAfter = groupRow(container);
    expect(designAfter.querySelector(".row-rollup-percent")).toBeNull();
    expect(rollupText(upstreamAfter)).toBe("40%");
  });

  // feature: SET-01
  // spec: SET-01-SIDEBAR-EXTRA-COLUMNS
  it("shows extra columns as 04/02, 04/04, 3日, 25%", () => {
    const { container, rerenderSidebar } = renderSidebar();
    expect(container.querySelector(".sidebar-col.start")).toBeNull();

    rerenderSidebar({ sidebarColumns: SIDEBAR_COLUMNS_ALL });

    const chosa = taskRowByName(container, "調査");
    const jissou = taskRowByName(container, "実装");
    expect(within(chosa).getByTitle("開始").textContent).toBe("04/02");
    expect(within(chosa).getByTitle("終了").textContent).toBe("04/04");
    expect(within(chosa).getByTitle("日数").textContent).toBe("3日");
    expect(within(chosa).getByTitle("進捗").textContent).toBe("25%");
    expect(within(chosa).getByTitle("進行中").textContent).toBe("進行中");
    expect(within(jissou).getByTitle("進捗").textContent).toBe("70%");
  });

  // feature: VIEW-10
  // spec: VIEW-10-SIDEBAR-ASSIGNEE-DRAW
  it("shows unassigned badge on a task with no assignee", () => {
    const { container } = renderSidebar();
    const chosa = taskRowByName(container, "調査");
    expect(chosa.querySelector(".assignee-badge")?.textContent).toBe("未割当");
  });

  // feature: VIEW-05
  // spec: VIEW-05-SIDEBAR-OVERDUE-DRAW
  it("marks overdue task name and leaves a task ending today unmarked", () => {
    const rows: VisibleRow[] = [
      defaultRows[0]!,
      defaultRows[1]!,
      {
        type: "task",
        task: { ...taskChosa, end: "2026-04-04" },
        y: 64,
      },
      {
        type: "task",
        task: { ...taskJissou, end: "2026-04-05" },
        y: 96,
      },
    ];
    const { container } = renderSidebar({ rows, today: "2026-04-05" });
    const chosa = taskRowByName(container, "調査");
    const jissou = taskRowByName(container, "実装");
    expect(chosa.querySelector(".row-label")?.classList.contains("overdue")).toBe(true);
    expect(jissou.querySelector(".row-label")?.classList.contains("overdue")).toBe(false);
  });

  // feature: VIEW-06
  // spec: VIEW-06-SIDEBAR-OVERRUN-DRAW
  it("shows milestone exceed mark only when task end is after the milestone", () => {
    const milestones = [
      {
        id: MILESTONE_ID,
        name: "MS1",
        date: "2026-04-03",
        confidence: "committed" as const,
        groupId: MILESTONE_GROUP_ID,
      },
    ];
    const exceededRows: VisibleRow[] = [
      defaultRows[0]!,
      defaultRows[1]!,
      {
        type: "task",
        task: { ...taskChosa, milestoneId: MILESTONE_ID, end: "2026-04-04" },
        y: 64,
      },
      defaultRows[3]!,
    ];
    const { container, rerenderSidebar } = renderSidebar({ rows: exceededRows, milestones });
    const chosaExceeded = taskRowByName(container, "調査");
    expect(within(chosaExceeded).getByLabelText("超過")).toBeTruthy();

    const okRows: VisibleRow[] = [
      defaultRows[0]!,
      defaultRows[1]!,
      {
        type: "task",
        task: { ...taskChosa, milestoneId: MILESTONE_ID, end: "2026-04-03" },
        y: 64,
      },
      defaultRows[3]!,
    ];
    rerenderSidebar({ rows: okRows, milestones });
    const chosaOk = taskRowByName(container, "調査");
    expect(chosaOk.querySelector('[aria-label="超過"]')).toBeNull();
  });

  // feature: VIEW-16
  // spec: VIEW-16-SIDEBAR-EXPLAIN-MARK
  it("shows explanation mark class on the marked task row", () => {
    const overlay: ExplanationOverlayState = {
      translucent: true,
      marks: [{ taskId: TASK_CHOSA_ID, kind: "change", label: "変更" }],
      patterns: [],
    };
    const { container } = renderSidebar({ explanationOverlay: overlay });
    const chosa = taskRowByName(container, "調査");
    const jissou = taskRowByName(container, "実装");
    expect(chosa.classList.contains("sidebar-row--explanation-mark")).toBe(true);
    expect(chosa.classList.contains("sidebar-row--explanation-mark-change")).toBe(true);
    expect(jissou.classList.contains("sidebar-row--explanation-mark")).toBe(false);
    expect(jissou.classList.contains("sidebar-row--explanation-mark-change")).toBe(false);
  });

  // feature: VIEW-11
  // spec: VIEW-11-SIDEBAR-NOTE-BUTTON
  it("shows empty and filled note buttons", () => {
    const onOpenTaskNote = vi.fn<(taskId: ScheduleId) => void>();
    const { container, rerenderSidebar } = renderSidebar({ onOpenTaskNote });
    const chosaEmpty = taskRowByName(container, "調査");
    const emptyBtn = within(chosaEmpty).getByRole("button", { name: "ノートを追加" });
    expect(emptyBtn.classList.contains("empty")).toBe(true);

    const rowsWithNote: VisibleRow[] = [
      defaultRows[0]!,
      defaultRows[1]!,
      { type: "task", task: { ...taskChosa, note: "メモ" }, y: 64 },
      defaultRows[3]!,
    ];
    rerenderSidebar({ rows: rowsWithNote });

    const chosaFilled = taskRowByName(container, "調査");
    const filledBtn = within(chosaFilled).getByRole("button", {
      name: "ノートを表示・編集",
    });
    expect(filledBtn.classList.contains("has-note")).toBe(true);
    fireEvent.click(filledBtn);
    expect(onOpenTaskNote).toHaveBeenCalledTimes(1);
    expect(onOpenTaskNote).toHaveBeenCalledWith(TASK_CHOSA_ID);
  });

  // feature: VIEW-13
  // spec: VIEW-13-SIDEBAR-STATUS-DRAW
  it("shows known status label and unknown status id badge", () => {
    const { container, rerenderSidebar } = renderSidebar({
      sidebarColumns: { ...SIDEBAR_COLUMNS_OFF, status: true },
    });
    const chosaKnown = taskRowByName(container, "調査");
    expect(within(chosaKnown).getByText("進行中")).toBeTruthy();

    const legacyRows: VisibleRow[] = [
      defaultRows[0]!,
      defaultRows[1]!,
      { type: "task", task: { ...taskChosa, status: "legacy" }, y: 64 },
      defaultRows[3]!,
    ];
    rerenderSidebar({ rows: legacyRows });

    const chosaLegacy = taskRowByName(container, "調査");
    const badge = chosaLegacy.querySelector(".status-unknown-badge");
    expect(badge?.textContent).toBe("legacy");
    expect(badge?.getAttribute("aria-label")).toBe("一覧に無いステータス、legacy");
  });

  // feature: VIEW-01
  // spec: VIEW-01-SIDEBAR-GUIDE-DRAW
  it("draws hierarchy guide lines for category group and last task", () => {
    const { container } = renderSidebar();
    const design = categoryRow(container);
    const upstream = groupRow(container);
    const jissou = taskRowByName(container, "実装");

    const designRail = design.querySelector(".hierarchy-guide-rail");
    expect(designRail).not.toBeNull();
    expect((designRail as HTMLElement).style.getPropertyValue("--guide-step")).toBe("5");

    const designStem = design.querySelector(".hierarchy-guide-line.stem");
    expect(designStem).not.toBeNull();
    expect(guideIndex(designStem!)).toBe("0");

    const upstreamFull = upstream.querySelector(".hierarchy-guide-line.full");
    expect(upstreamFull).not.toBeNull();
    expect(guideIndex(upstreamFull!)).toBe("0");

    const upstreamStem = upstream.querySelector(".hierarchy-guide-line.stem");
    expect(upstreamStem).not.toBeNull();
    expect(guideIndex(upstreamStem!)).toBe("1");
    expect(upstream.querySelector(".hierarchy-guide-elbow")).not.toBeNull();

    const jissouHalves = [...jissou.querySelectorAll(".hierarchy-guide-line.half")];
    expect(jissouHalves.map((line) => guideIndex(line)).sort()).toEqual(["0", "1"]);
    expect(jissou.querySelector(".hierarchy-guide-elbow")).not.toBeNull();
  });

  // feature: EDIT-22
  // spec: EDIT-22-SIDEBAR-TODO-COUNT
  it("shows todo count 1/2 on a task with todos and hides it on 調査", () => {
    const rows: VisibleRow[] = [
      defaultRows[0]!,
      defaultRows[1]!,
      defaultRows[2]!,
      {
        type: "task",
        task: {
          ...taskJissou,
          todos: [
            { text: "完了した項目", done: true },
            { text: "未完了の項目", done: false },
          ],
        },
        y: 96,
      },
    ];
    const { container } = renderSidebar({ rows });
    const jissou = taskRowByName(container, "実装");
    const chosa = taskRowByName(container, "調査");
    expect(jissou.querySelector(".task-todo-count")?.textContent).toBe("1/2");
    expect(chosa.querySelector(".task-todo-count")).toBeNull();
    expect(within(chosa).queryByText("1/2")).toBeNull();
  });

  // feature: NAV-04
  // spec: NAV-04-SIDEBAR-TRIANGLE-DRAW
  it("shows collapsed category triangle and expand label", () => {
    const { container, rerenderSidebar } = renderSidebar();
    const design = categoryRow(container);
    expect(within(design).getByRole("button", { name: "設計 を折りたたむ" }).textContent).toBe(
      "▼",
    );

    const collapsedRows: VisibleRow[] = [
      {
        ...(defaultRows[0] as Extract<VisibleRow, { type: "category" }>),
        collapsed: true,
      },
      defaultRows[1]!,
      defaultRows[2]!,
      defaultRows[3]!,
    ];
    rerenderSidebar({ rows: collapsedRows });

    const designCollapsed = categoryRow(container);
    expect(within(designCollapsed).getByRole("button", { name: "設計 を展開" }).textContent).toBe(
      "▶",
    );
  });

  // feature: EDIT-01
  // spec: EDIT-01-SIDEBAR-ROW-SELECT
  it("selects 実装 on row click and ignores the same row grip", () => {
    const { container, onSelectTask } = renderSidebar();
    const jissou = taskRowByName(container, "実装");
    fireEvent.click(jissou);
    expect(onSelectTask).toHaveBeenCalledTimes(1);
    expect(onSelectTask).toHaveBeenCalledWith(TASK_JISSO_ID, {
      shiftKey: false,
      metaKey: false,
      ctrlKey: false,
    });

    const grip = within(jissou).getByRole("button", { name: "タスクを並べ替える" });
    fireEvent.click(grip);
    expect(onSelectTask).toHaveBeenCalledTimes(1);
  });

  // feature: EDIT-13
  // spec: EDIT-13-SIDEBAR-HIERARCHY-DBLCLICK
  it("opens rename on 設計 double click and ignores 実装 double click", () => {
    const { container, onHierarchyDoubleClick } = renderSidebar();
    const design = categoryRow(container);
    fireEvent.doubleClick(design);
    expect(onHierarchyDoubleClick).toHaveBeenCalledTimes(1);
    expect(onHierarchyDoubleClick).toHaveBeenCalledWith("category", CAT_ID);

    const jissou = taskRowByName(container, "実装");
    fireEvent.doubleClick(jissou);
    expect(onHierarchyDoubleClick).toHaveBeenCalledTimes(1);
  });
});
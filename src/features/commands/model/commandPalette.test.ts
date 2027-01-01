import { describe, expect, it } from "vitest";
import {
  buildCommandPaletteItems,
  filterCommandPaletteItems,
  moveCommandPaletteHighlight,
  type CommandPaletteCommandId,
} from "./commandPalette";
import {
  COMMAND_PALETTE_OPERATION_IDS,
  OPERATION_ID,
} from "../../../shared/operations/operationIds";

const idle = {
  fileBusy: false,
  isTauriDesktop: false,
  recentFilesStore: { schedules: [], workspaces: [] },
  storeDistribution: false,
  canUndo: true,
  canRedo: false,
  selectedTaskId: "t1",
  selectedTaskCount: 1,
  linkSourceId: null,
  linkKind: null,
  lineageActive: false,
  selectedBubbleId: null,
  speechBubbleTextEditing: false,
  speechBubbleTargetRowId: null,
  speechBubbleTargetRowKind: null,
  visibleSpeechBubbleCount: 0,
  bubblesHidden: false,
  filterPanelOpen: false,
};

describe("filterCommandPaletteItems", () => {
  it("returns all items for empty query", () => {
    const items = buildCommandPaletteItems(idle);
    expect(filterCommandPaletteItems(items, "").length).toBe(items.length);
  });

  it("matches label substring", () => {
    const items = buildCommandPaletteItems(idle);
    const filtered = filterCommandPaletteItems(items, "差分");
    expect(
      filtered
        .filter((item) => item.kind === "command")
        .map((item) => item.id),
    ).toEqual(["showDiff", "copyDiff"]);
  });
});

describe("moveCommandPaletteHighlight", () => {
  it("wraps at ends", () => {
    expect(moveCommandPaletteHighlight(0, -1, 3)).toBe(2);
    expect(moveCommandPaletteHighlight(2, 1, 3)).toBe(0);
  });
});

describe("buildCommandPaletteItems", () => {
  it("hides open in a new window outside the desktop app", () => {
    const commandId = (item: { kind: string; id?: string }) =>
      item.kind === "command" ? item.id : null;
    expect(
      buildCommandPaletteItems(idle).some(
        (item) => commandId(item) === "openNewWindow",
      ),
    ).toBe(false);
    expect(
      buildCommandPaletteItems({ ...idle, isTauriDesktop: true }).some(
        (item) => commandId(item) === "openNewWindow",
      ),
    ).toBe(true);
  });

  it("disables file commands when busy", () => {
    const items = buildCommandPaletteItems({ ...idle, fileBusy: true });
    expect(
      items.find((item) => item.kind === "command" && item.id === "open")?.enabled,
    ).toBe(false);
    expect(
      items.find((item) => item.kind === "command" && item.id === "editTitle")
        ?.enabled,
    ).toBe(false);
    expect(
      items.find((item) => item.kind === "command" && item.id === "find")?.enabled,
    ).toBe(true);
  });

  it("labels search focus as 検索", () => {
    expect(
      buildCommandPaletteItems(idle).find(
        (item) => item.kind === "command" && item.id === "find",
      )?.label,
    ).toBe("検索");
  });

  it("uses formal edit and delete labels", () => {
    const items = buildCommandPaletteItems(idle);
    expect(
      items.find((item) => item.kind === "command" && item.id === "editTask")
        ?.label,
    ).toBe("編集");
    expect(
      items.find((item) => item.kind === "command" && item.id === "deleteTask")
        ?.label,
    ).toBe("削除");
    expect(
      items.find(
        (item) => item.kind === "command" && item.id === "duplicateTask",
      )?.label,
    ).toBe("複製");
  });

  // feature: EDIT-23, NAV-07
  it("includes add connection command with shortcut hint via shortcuts module", () => {
    const items = buildCommandPaletteItems(idle);
    const addConnection = items.find(
      (item) => item.kind === "command" && item.id === "addConnection",
    );
    expect(addConnection?.label).toBe("繋がり");
    expect(addConnection?.enabled).toBe(true);
    const connectionMode = buildCommandPaletteItems({
      ...idle,
      selectedTaskId: null,
      selectedTaskCount: 0,
      linkSourceId: "t1",
      linkKind: "connection",
    });
    expect(
      connectionMode.find(
        (item) => item.kind === "command" && item.id === "addConnection",
      )?.enabled,
    ).toBe(true);
    const idleNoSelection = buildCommandPaletteItems({
      ...idle,
      selectedTaskId: null,
      selectedTaskCount: 0,
    });
    expect(
      idleNoSelection.find(
        (item) => item.kind === "command" && item.id === "addConnection",
      )?.enabled,
    ).toBe(false);
  });

  // feature: NAV-07, EDIT-20
  it("includes edit title command", () => {
    const items = buildCommandPaletteItems(idle);
    expect(
      items.find((item) => item.kind === "command" && item.id === "editTitle")
        ?.label,
    ).toBe("タイトルを変更");
  });

  // feature: NAV-07
  it("disables add and duplicate commands in link mode without selection", () => {
    const linked = buildCommandPaletteItems({ ...idle, linkSourceId: "t1" });
    expect(
      linked.find((item) => item.kind === "command" && item.id === "addTask")
        ?.enabled,
    ).toBe(false);
    expect(
      linked.find(
        (item) => item.kind === "command" && item.id === "addMilestone",
      )?.enabled,
    ).toBe(false);
    expect(
      linked.find(
        (item) => item.kind === "command" && item.id === "duplicateTask",
      )?.enabled,
    ).toBe(false);
    const noSelection = buildCommandPaletteItems({
      ...idle,
      selectedTaskId: null,
      selectedTaskCount: 0,
    });
    expect(
      noSelection.find(
        (item) => item.kind === "command" && item.id === "duplicateTask",
      )?.enabled,
    ).toBe(false);
    expect(
      noSelection.find((item) => item.kind === "command" && item.id === "addTask")
        ?.enabled,
    ).toBe(true);
  });

  // feature: FILE-09, NAV-07
  it("inserts recent files after open on desktop", () => {
    const items = buildCommandPaletteItems({
      ...idle,
      isTauriDesktop: true,
      recentFilesStore: {
        schedules: ["/x/a.json", "/y/b.json"],
        workspaces: [],
      },
    });
    const labels = items.map((item) => item.label);
    expect(labels.slice(0, 4)).toEqual([
      "開く",
      "最近開いたファイル スケジュール a.json",
      "最近開いたファイル スケジュール b.json",
      "履歴を消す",
    ]);
    expect(labels[4]).toBe("新しいウィンドウで開く");
  });

  it("keeps recent open enabled while busy but disables open from history", () => {
    const items = buildCommandPaletteItems({
      ...idle,
      isTauriDesktop: true,
      fileBusy: true,
      recentFilesStore: { schedules: ["/x/a.json"], workspaces: [] },
    });
    expect(
      items.find((item) => item.kind === "openRecent")?.enabled,
    ).toBe(false);
    expect(
      items.find(
        (item) => item.kind === "command" && item.id === "clearRecentHistory",
      )?.enabled,
    ).toBe(true);
  });

  // feature: EDIT-24
  it("enables speech bubble commands from task row and bubble selection", () => {
    const withTask = buildCommandPaletteItems({
      ...idle,
      speechBubbleTargetRowId: "t1",
      speechBubbleTargetRowKind: "task",
    });
    expect(
      withTask.find(
        (item) => item.kind === "command" && item.id === "addSpeechBubble",
      )?.enabled,
    ).toBe(true);
  });

  // feature: EDIT-24
  it("disables speech bubble add in link mode and enables edit when a bubble is selected", () => {
    const linked = buildCommandPaletteItems({ ...idle, linkSourceId: "t1" });
    expect(
      linked.find(
        (item) => item.kind === "command" && item.id === "addSpeechBubble",
      )?.enabled,
    ).toBe(false);
    const withBubble = buildCommandPaletteItems({
      ...idle,
      selectedBubbleId: "b1",
      visibleSpeechBubbleCount: 2,
    });
    expect(
      withBubble.find(
        (item) => item.kind === "command" && item.id === "editSpeechBubble",
      )?.enabled,
    ).toBe(true);
    expect(
      withBubble.find(
        (item) =>
          item.kind === "command" && item.id === "deleteSpeechBubble",
      )?.enabled,
    ).toBe(true);
    expect(
      buildCommandPaletteItems({
        ...idle,
        selectedBubbleId: "b1",
        visibleSpeechBubbleCount: 2,
        speechBubbleTextEditing: true,
      }).find(
        (item) => item.kind === "command" && item.id === "editSpeechBubble",
      )?.enabled,
    ).toBe(false);
  });

  // feature: EDIT-24
  it("toggleBubblesHidden_labelShowsCurrentState", () => {
    const shown = buildCommandPaletteItems({ ...idle, bubblesHidden: false });
    const hidden = buildCommandPaletteItems({ ...idle, bubblesHidden: true });
    const pick = (items: ReturnType<typeof buildCommandPaletteItems>) =>
      items.find(
        (item) => item.kind === "command" && item.id === "toggleBubblesHidden",
      );
    expect(pick(shown)?.label).toBe("吹き出しを隠す");
    expect(pick(hidden)?.label).toBe("吹き出しを表示");
  });

  it("palette_togglesBoldOnSelectedBubble", () => {
    const withBubble = buildCommandPaletteItems({
      ...idle,
      selectedBubbleId: "b1",
      visibleSpeechBubbleCount: 1,
    });
    expect(
      withBubble.find(
        (item) =>
          item.kind === "command" && item.id === "toggleSpeechBubbleBold",
      )?.enabled,
    ).toBe(true);
    expect(
      buildCommandPaletteItems({
        ...idle,
        selectedBubbleId: "b1",
        visibleSpeechBubbleCount: 1,
        speechBubbleTextEditing: true,
      }).find(
        (item) =>
          item.kind === "command" && item.id === "toggleSpeechBubbleBold",
      )?.enabled,
    ).toBe(false);
  });

  it("omits recent entries when empty or not desktop", () => {
    expect(
      buildCommandPaletteItems({
        ...idle,
        isTauriDesktop: true,
        recentFilesStore: { schedules: [], workspaces: [] },
      }).some((item) => item.kind === "openRecent"),
    ).toBe(false);
    expect(
      buildCommandPaletteItems({
        ...idle,
        recentFilesStore: { schedules: ["/a.json"], workspaces: [] },
      }).some((item) => item.kind === "openRecent"),
    ).toBe(false);
  });

  // feature: NAV-07
  it("aligns command palette IDs with OPERATION_ID values", () => {
    for (const id of COMMAND_PALETTE_OPERATION_IDS) {
      expect(id).toBe(OPERATION_ID[id as keyof typeof OPERATION_ID]);
      const paletteId = id as CommandPaletteCommandId;
      expect(paletteId).toBe(id);
    }
  });
});

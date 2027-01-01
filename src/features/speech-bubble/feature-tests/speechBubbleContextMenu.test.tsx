import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { parseSpeechBubbleColor, replaceSpeechBubble } from "../model/bubbles";
import {
  createDocumentHistory,
  pushDocumentHistory,
  undoDocumentHistory,
  type DocumentHistory,
  type DocumentSnapshot,
} from "../../../core/schedule/history";
import type { SpeechBubble } from "../../../core/schedule/types";
import {
  buildContextMenuItems,
  type ContextMenuItemHandlers,
} from "../../commands/operations/contextMenuItems";
import type { ContextMenuItem } from "../../commands/model/contextMenuTypes";
import { OPERATION_ID } from "../../../shared/operations/operationIds";
import { ContextMenu } from "../../commands/components/ContextMenu";

const BUBBLE_ID = "a1000001-0000-4000-8000-000000000001";

const baseBubble: SpeechBubble = {
  id: BUBBLE_ID,
  target: { kind: "row", id: "e1000001-0000-4000-8000-000000000001" },
  attach: { side: "right" as const, ratio: 0.5 },
  dx: 12,
  dy: -40,
  width: 160,
  text: "文",
};

function snapshot(bubbles?: SpeechBubble[]): DocumentSnapshot {
  return {
    title: "t",
    categories: [],
    milestoneGroups: [],
    milestones: [],
    bubbles,
  };
}

function commitSpeechBubbleStyleInSnapshot(
  doc: DocumentSnapshot,
  bubbleId: string,
  patch: {
    fill?: string | null;
    textColor?: string | null;
    bold?: true | false | null;
    fontSize?: import("../model/bubbles").SpeechBubbleFontSizePatch;
  },
): DocumentSnapshot {
  const list = doc.bubbles ?? [];
  const normalized: {
    fill?: string | null;
    textColor?: string | null;
    bold?: true | false | null;
    fontSize?: import("../model/bubbles").SpeechBubbleFontSizePatch;
  } = {};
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
    normalized.bold = patch.bold === true ? true : patch.bold === null ? null : false;
  }
  if ("fontSize" in patch) {
    normalized.fontSize = patch.fontSize;
  }
  const next = replaceSpeechBubble(list, bubbleId, normalized);
  if (next == null) return doc;
  return { ...doc, bubbles: next };
}

function createSpeechBubbleStyleHarness(initial: SpeechBubble[]) {
  let current = snapshot(initial);
  let history: DocumentHistory = createDocumentHistory();

  const commitSpeechBubbleStyle: ContextMenuItemHandlers["commitSpeechBubbleStyle"] =
    (bubbleId, patch) => {
      const next = commitSpeechBubbleStyleInSnapshot(current, bubbleId, patch);
      const pushed = pushDocumentHistory(history, current, next);
      if (pushed == null) return;
      history = pushed.history;
      if (pushed.applied != null) current = pushed.applied;
    };

  return {
    get current() {
      return current;
    },
    get history() {
      return history;
    },
    commitSpeechBubbleStyle,
    undo() {
      const undone = undoDocumentHistory(history, current);
      if (undone == null) return null;
      history = undone.history;
      current = undone.snapshot;
      return undone.snapshot;
    },
  };
}

function speechBubbleHandlers(
  commitSpeechBubbleStyle = vi.fn(),
): ContextMenuItemHandlers {
  return {
    setMilestoneMarkVisible: vi.fn(),
    showOnlyMilestoneMark: vi.fn(),
    openMilestoneEdit: vi.fn(),
    setMilestoneConfidence: vi.fn(),
    setDeleteMilestoneId: vi.fn(),
    removeTaskConnection: vi.fn(),
    removePredecessorLink: vi.fn(),
    openAddMilestone: vi.fn(),
    setMilestoneGroupVisible: vi.fn(),
    showOnlyMilestoneGroup: vi.fn(),
    openHierarchyEdit: vi.fn(),
    openAddCategoryAfter: vi.fn(),
    openAddGroupToCategory: vi.fn(),
    openAddGroupAfter: vi.fn(),
    openAddOutlineSiblingAfter: vi.fn(),
    openAddOutlineChild: vi.fn(),
    openDeleteHierarchy: vi.fn(),
    setDeleteOpen: vi.fn(),
    openTaskForEdit: vi.fn(),
    openDuplicateDialog: vi.fn(),
    setTaskConfidence: vi.fn(),
    openTaskNoteDialog: vi.fn(),
    clearLineage: vi.fn(),
    showLineage: vi.fn(),
    startConnectionLink: vi.fn(),
    createSpeechBubbleForRow: vi.fn(),
    createSpeechBubbleForTaskContextMenu: vi.fn(),
    createSpeechBubbleForLinkContextMenu: vi.fn(),
    createSpeechBubbleForMilestoneContextMenu: vi.fn(),
    createSpeechBubbleForBubbleContextMenu: vi.fn(),
    deleteSpeechBubble: vi.fn(),
    toggleSpeechBubbleCollapsed: vi.fn(),
    commitSpeechBubbleStyle,
  };
}

function bubbleMenuItems(
  bubble: SpeechBubble,
  speechBubbleTextEditing: boolean,
  handlers: ContextMenuItemHandlers = speechBubbleHandlers(),
  speechBubbleCollapsed = false,
) {
  return buildContextMenuItems({
    target: { kind: "speechBubble", bubbleId: bubble.id },
    speechBubbleContextMenu: { clientX: 120, clientY: 80 },
    categories: [],
    outline: null,
    levels: null,
    milestones: [],
    hierarchyAligned: false,
    visibleMilestoneGroupIds: new Set(),
    hiddenMilestoneIdSet: new Set(),
    selectedTaskCount: 0,
    lineageTaskId: null,
    commandKey: false,
    canDeleteOutlineBranch: () => false,
    bubbles: [bubble],
    speechBubbleTextEditing,
    speechBubbleCollapsed,
    colorScheme: "light",
    handlers,
  });
}

function selectMenuItem(items: ContextMenuItem[], id: string): void {
  const item = items.find((entry) => entry.type === "item" && entry.id === id);
  if (item == null || item.type !== "item") {
    throw new Error(`missing item ${id}`);
  }
  item.onSelect();
}

describe("speechBubbleMenu", () => {
  // spec: EDIT-24-MENU-STYLE
  it("speechBubbleMenu_offersFillAndTextColorInputs", () => {
    const items = bubbleMenuItems(baseBubble, false);
    const fill = items.find(
      (item) =>
        item.type === "color" && item.id === OPERATION_ID.speechBubbleFillColor,
    );
    const text = items.find(
      (item) =>
        item.type === "color" && item.id === OPERATION_ID.speechBubbleTextColor,
    );
    expect(fill?.type).toBe("color");
    if (fill?.type === "color") expect(fill.label).toBe("地の色");
    expect(text?.type).toBe("color");
    if (text?.type === "color") expect(text.label).toBe("文字色");

    render(
      <ContextMenu x={0} y={0} items={items} onClose={() => undefined} />,
    );
    expect(screen.getByLabelText("地の色")).toHaveAttribute("type", "color");
    expect(screen.getByLabelText("文字色")).toHaveAttribute("type", "color");
  });

  it("speechBubbleMenu_commitsFillOnBubble", () => {
    const commitSpeechBubbleStyle = vi.fn();
    const items = buildContextMenuItems({
      target: { kind: "speechBubble", bubbleId: BUBBLE_ID },
      categories: [],
      outline: null,
      levels: null,
      milestones: [],
      hierarchyAligned: false,
      visibleMilestoneGroupIds: new Set(),
      hiddenMilestoneIdSet: new Set(),
      selectedTaskCount: 0,
      lineageTaskId: null,
      commandKey: false,
      canDeleteOutlineBranch: () => false,
      bubbles: [baseBubble],
      speechBubbleTextEditing: false,
      speechBubbleCollapsed: false,
      colorScheme: "light",
      handlers: speechBubbleHandlers(commitSpeechBubbleStyle),
    });
    const fill = items.find(
      (item) =>
        item.type === "color" && item.id === OPERATION_ID.speechBubbleFillColor,
    );
    expect(fill?.type).toBe("color");
    if (fill?.type === "color") {
      fill.onChange("#aabbcc");
    }
    expect(commitSpeechBubbleStyle).toHaveBeenCalledWith(BUBBLE_ID, {
      fill: "#aabbcc",
    });
  });

  it("speechBubbleMenu_commitsTextColorOnBubble", () => {
    const commitSpeechBubbleStyle = vi.fn();
    const items = buildContextMenuItems({
      target: { kind: "speechBubble", bubbleId: BUBBLE_ID },
      categories: [],
      outline: null,
      levels: null,
      milestones: [],
      hierarchyAligned: false,
      visibleMilestoneGroupIds: new Set(),
      hiddenMilestoneIdSet: new Set(),
      selectedTaskCount: 0,
      lineageTaskId: null,
      commandKey: false,
      canDeleteOutlineBranch: () => false,
      bubbles: [baseBubble],
      speechBubbleTextEditing: false,
      speechBubbleCollapsed: false,
      colorScheme: "light",
      handlers: speechBubbleHandlers(commitSpeechBubbleStyle),
    });
    const text = items.find(
      (item) =>
        item.type === "color" &&
        item.id === OPERATION_ID.speechBubbleTextColor,
    );
    expect(text?.type).toBe("color");
    if (text?.type === "color") {
      text.onChange("#112233");
    }
    expect(commitSpeechBubbleStyle).toHaveBeenCalledWith(BUBBLE_ID, {
      textColor: "#112233",
    });
  });

  it("speechBubbleMenu_resetToDefaultRemovesFillKey", () => {
    const bubble = { ...baseBubble, fill: "#aabbcc" };
    const harness = createSpeechBubbleStyleHarness([bubble]);
    const items = bubbleMenuItems(bubble, false, {
      ...speechBubbleHandlers(),
      commitSpeechBubbleStyle: harness.commitSpeechBubbleStyle,
    });
    selectMenuItem(items, OPERATION_ID.resetSpeechBubbleFill);
    expect(harness.current.bubbles?.[0]?.fill).toBeUndefined();
  });

  it("speechBubbleMenu_resetToDefaultRemovesTextColorKey", () => {
    const bubble = { ...baseBubble, textColor: "#112233" };
    const harness = createSpeechBubbleStyleHarness([bubble]);
    const items = bubbleMenuItems(bubble, false, {
      ...speechBubbleHandlers(),
      commitSpeechBubbleStyle: harness.commitSpeechBubbleStyle,
    });
    selectMenuItem(items, OPERATION_ID.resetSpeechBubbleTextColor);
    expect(harness.current.bubbles?.[0]?.textColor).toBeUndefined();
  });

  it("speechBubbleMenu_hidesFillResetWhenFillUnset", () => {
    const items = bubbleMenuItems(baseBubble, false);
    expect(
      items.some(
        (item) =>
          item.type === "item" &&
          item.id === OPERATION_ID.resetSpeechBubbleFill,
      ),
    ).toBe(false);
  });

  it("speechBubbleMenu_hidesTextColorResetWhenTextColorUnset", () => {
    const items = bubbleMenuItems(baseBubble, false);
    expect(
      items.some(
        (item) =>
          item.type === "item" &&
          item.id === OPERATION_ID.resetSpeechBubbleTextColor,
      ),
    ).toBe(false);
  });

  // spec: EDIT-24-MENU-STYLE
  it("speechBubbleMenu_hidesBoldAndSizeWhileTextEditing", () => {
    const items = bubbleMenuItems(baseBubble, true);
    expect(
      items.some((item) => item.id === OPERATION_ID.speechBubbleFillColor),
    ).toBe(false);
    expect(
      items.some((item) => item.id === OPERATION_ID.speechBubbleTextColor),
    ).toBe(false);
    expect(
      items.some((item) => item.id === OPERATION_ID.speechBubbleBold),
    ).toBe(false);
    expect(
      items.some((item) => item.id === OPERATION_ID.speechBubbleFontSizeSm),
    ).toBe(false);
    expect(
      items.some((item) => item.id === OPERATION_ID.deleteSpeechBubble),
    ).toBe(true);
  });

  it("speechBubbleMenu_togglesBoldViaMenu", () => {
    const commitSpeechBubbleStyle = vi.fn();
    const items = bubbleMenuItems(baseBubble, false, {
      ...speechBubbleHandlers(),
      commitSpeechBubbleStyle,
    });
    selectMenuItem(items, OPERATION_ID.speechBubbleBold);
    expect(commitSpeechBubbleStyle).toHaveBeenCalledWith(BUBBLE_ID, {
      bold: true,
    });
    const boldBubble = { ...baseBubble, bold: true as const };
    const itemsOn = bubbleMenuItems(boldBubble, false, {
      ...speechBubbleHandlers(),
      commitSpeechBubbleStyle,
    });
    selectMenuItem(itemsOn, OPERATION_ID.speechBubbleBold);
    expect(commitSpeechBubbleStyle).toHaveBeenCalledWith(BUBBLE_ID, {
      bold: false,
    });
  });

  it("speechBubbleMenu_setsFontSizeViaMenu", () => {
    const commitSpeechBubbleStyle = vi.fn();
    const items = bubbleMenuItems(baseBubble, false, {
      ...speechBubbleHandlers(),
      commitSpeechBubbleStyle,
    });
    selectMenuItem(items, OPERATION_ID.speechBubbleFontSizeLg);
    expect(commitSpeechBubbleStyle).toHaveBeenCalledWith(BUBBLE_ID, {
      fontSize: "lg",
    });
  });

  it("speechBubbleMenu_setsFontSizeSmViaMenu", () => {
    const harness = createSpeechBubbleStyleHarness([baseBubble]);
    const items = bubbleMenuItems(baseBubble, false, {
      ...speechBubbleHandlers(),
      commitSpeechBubbleStyle: harness.commitSpeechBubbleStyle,
    });
    selectMenuItem(items, OPERATION_ID.speechBubbleFontSizeSm);
    expect(harness.current.bubbles?.[0]?.fontSize).toBe("sm");
  });

  it("speechBubbleMenu_setsFontSizeMdViaMenu", () => {
    const bubble = { ...baseBubble, fontSize: "lg" as const };
    const harness = createSpeechBubbleStyleHarness([bubble]);
    const items = bubbleMenuItems(bubble, false, {
      ...speechBubbleHandlers(),
      commitSpeechBubbleStyle: harness.commitSpeechBubbleStyle,
    });
    selectMenuItem(items, OPERATION_ID.speechBubbleFontSizeMd);
    expect(harness.current.bubbles?.[0]?.fontSize).toBeUndefined();
  });

  it("speechBubbleMenu_colorInputFiresChangeInDom", () => {
    const commitSpeechBubbleStyle = vi.fn();
    const items = buildContextMenuItems({
      target: { kind: "speechBubble", bubbleId: BUBBLE_ID },
      categories: [],
      outline: null,
      levels: null,
      milestones: [],
      hierarchyAligned: false,
      visibleMilestoneGroupIds: new Set(),
      hiddenMilestoneIdSet: new Set(),
      selectedTaskCount: 0,
      lineageTaskId: null,
      commandKey: false,
      canDeleteOutlineBranch: () => false,
      bubbles: [baseBubble],
      speechBubbleTextEditing: false,
      speechBubbleCollapsed: false,
      colorScheme: "light",
      handlers: speechBubbleHandlers(commitSpeechBubbleStyle),
    });
    render(
      <ContextMenu x={0} y={0} items={items} onClose={() => undefined} />,
    );
    const input = screen.getByLabelText("地の色");
    fireEvent.change(input, { target: { value: "#fedcba" } });
    expect(commitSpeechBubbleStyle).toHaveBeenCalledTimes(1);
    expect(commitSpeechBubbleStyle).toHaveBeenCalledWith(BUBBLE_ID, {
      fill: "#fedcba",
    });
  });

  it("speechBubbleMenu_undoRestoresPreviousFillAfterColorChange", () => {
    const bubble = { ...baseBubble, fill: "#111111", textColor: "#222222" };
    const harness = createSpeechBubbleStyleHarness([bubble]);
    const items = bubbleMenuItems(bubble, false, {
      ...speechBubbleHandlers(),
      commitSpeechBubbleStyle: harness.commitSpeechBubbleStyle,
    });
    render(
      <ContextMenu x={0} y={0} items={items} onClose={() => undefined} />,
    );
    const input = screen.getByLabelText("地の色");
    fireEvent.input(input, { target: { value: "#aaaaaa" } });
    fireEvent.input(input, { target: { value: "#bbbbbb" } });
    fireEvent.input(input, { target: { value: "#cccccc" } });
    expect(harness.current.bubbles?.[0]?.fill).toBe("#111111");
    expect(harness.history.past).toHaveLength(0);

    fireEvent.change(input, { target: { value: "#aabbcc" } });
    expect(harness.current.bubbles?.[0]?.fill).toBe("#aabbcc");
    expect(harness.history.past).toHaveLength(1);

    const undone = harness.undo();
    expect(undone?.bubbles?.[0]?.fill).toBe("#111111");
    expect(harness.undo()).toBeNull();
  });

  it("speechBubbleMenu_undoRestoresBoldAndSizeAfterMenuChange", () => {
    const bubble = { ...baseBubble, bold: true as const, fontSize: "lg" as const };
    const harness = createSpeechBubbleStyleHarness([bubble]);
    const items = bubbleMenuItems(bubble, false, {
      ...speechBubbleHandlers(),
      commitSpeechBubbleStyle: harness.commitSpeechBubbleStyle,
    });
    selectMenuItem(items, OPERATION_ID.speechBubbleBold);
    expect(harness.current.bubbles?.[0]?.bold).toBeUndefined();
    expect(harness.current.bubbles?.[0]?.fontSize).toBe("lg");
    expect(harness.history.past).toHaveLength(1);

    const undone = harness.undo();
    expect(undone?.bubbles?.[0]?.bold).toBe(true);
    expect(undone?.bubbles?.[0]?.fontSize).toBe("lg");
    expect(harness.undo()).toBeNull();
  });

  // feature: EDIT-24
  it("speechBubbleMenu_showsCollapseLabelWhenExpanded", () => {
    const toggleSpeechBubbleCollapsed = vi.fn();
    const items = bubbleMenuItems(
      baseBubble,
      false,
      { ...speechBubbleHandlers(), toggleSpeechBubbleCollapsed },
      false,
    );
    render(
      <ContextMenu x={0} y={0} items={items} onClose={() => undefined} />,
    );
    const collapseMenuEntry = items.find(
      (item) =>
        item.type === "item" &&
        item.id === OPERATION_ID.toggleSpeechBubbleCollapsed,
    );
    expect(
      collapseMenuEntry?.type === "item" ? collapseMenuEntry.label : undefined,
    ).toBe("畳む");
    const menuitem = screen.getByRole("menuitem", { name: "畳む" });
    fireEvent.click(menuitem);
    expect(toggleSpeechBubbleCollapsed).toHaveBeenCalledTimes(1);
    expect(toggleSpeechBubbleCollapsed).toHaveBeenCalledWith(BUBBLE_ID);
  });

  // feature: EDIT-24
  it("speechBubbleMenu_showsExpandLabelWhenCollapsed", () => {
    const items = bubbleMenuItems(baseBubble, false, speechBubbleHandlers(), true);
    render(
      <ContextMenu x={0} y={0} items={items} onClose={() => undefined} />,
    );
    const expandMenuEntry = items.find(
      (item) =>
        item.type === "item" &&
        item.id === OPERATION_ID.toggleSpeechBubbleCollapsed,
    );
    expect(
      expandMenuEntry?.type === "item" ? expandMenuEntry.label : undefined,
    ).toBe("広げる");
    expect(screen.getByRole("menuitem", { name: "広げる" })).toBeInTheDocument();
  });

  // feature: EDIT-24
  it("speechBubbleMenu_hidesCollapseItemWhileTextEditing", () => {
    const items = bubbleMenuItems(baseBubble, true);
    render(
      <ContextMenu x={0} y={0} items={items} onClose={() => undefined} />,
    );
    expect(screen.queryByRole("menuitem", { name: "畳む" })).not.toBeInTheDocument();
    expect(screen.queryByRole("menuitem", { name: "広げる" })).not.toBeInTheDocument();
    expect(screen.getByRole("menuitem", { name: "削除" })).toBeInTheDocument();
  });

  it("speechBubbleMenu_offersAddWhenNotEditing", () => {
    for (const speechBubbleCollapsed of [false, true]) {
      const items = bubbleMenuItems(
        baseBubble,
        false,
        speechBubbleHandlers(),
        speechBubbleCollapsed,
      );
      const addItem = items.find(
        (item) => item.type === "item" && item.id === OPERATION_ID.addSpeechBubble,
      );
      expect(addItem?.type).toBe("item");
      if (addItem?.type === "item") {
        expect(addItem.label).toBe("吹き出しを追加");
      }
    }
  });

  // spec: EDIT-24-ADD-NO-MENU-WHILE-EDIT
  it("speechBubbleMenu_hidesAddItemWhileTextEditing", () => {
    const items = bubbleMenuItems(baseBubble, true);
    expect(
      items.some(
        (item) => item.type === "item" && item.id === OPERATION_ID.addSpeechBubble,
      ),
    ).toBe(false);
  });
});
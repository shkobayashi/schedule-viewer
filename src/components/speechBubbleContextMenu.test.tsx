import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import {
  createDocumentHistory,
  pushDocumentHistory,
  undoDocumentHistory,
  type DocumentSnapshot,
} from "../model/history";
import { replaceSpeechBubble } from "../model/bubbles";
import type { SpeechBubble } from "../model/types";
import {
  buildContextMenuItems,
  type ContextMenuItemHandlers,
} from "../operations/contextMenuItems";
import { OPERATION_ID } from "../operations/operationIds";
import { ContextMenu } from "./ContextMenu";

const BUBBLE_ID = "a1000001-0000-4000-8000-000000000001";

const baseBubble: SpeechBubble = {
  id: BUBBLE_ID,
  target: { kind: "row", id: "e1000001-0000-4000-8000-000000000001" },
  anchor: "e",
  dx: 12,
  dy: -40,
  width: 160,
  text: "文",
};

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
    deleteSpeechBubble: vi.fn(),
    commitSpeechBubbleStyle,
  };
}

function bubbleMenuItems(
  bubble: SpeechBubble,
  speechBubbleTextEditing: boolean,
) {
  return buildContextMenuItems({
    target: { kind: "speechBubble", bubbleId: bubble.id },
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
    colorScheme: "light",
    handlers: speechBubbleHandlers(),
  });
}

describe("speechBubbleMenu", () => {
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
    const items = bubbleMenuItems(bubble, false);
    expect(
      items.some(
        (item) =>
          item.type === "item" &&
          item.id === OPERATION_ID.resetSpeechBubbleFill,
      ),
    ).toBe(true);
    const next = replaceSpeechBubble([bubble], BUBBLE_ID, { fill: null });
    expect(next?.[0]?.fill).toBeUndefined();
  });

  it("speechBubbleMenu_hidesStyleWhileTextEditing", () => {
    const items = bubbleMenuItems(baseBubble, true);
    expect(
      items.some((item) => item.id === OPERATION_ID.speechBubbleFillColor),
    ).toBe(false);
    expect(
      items.some((item) => item.id === OPERATION_ID.speechBubbleTextColor),
    ).toBe(false);
    expect(
      items.some((item) => item.id === OPERATION_ID.deleteSpeechBubble),
    ).toBe(true);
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
      colorScheme: "light",
      handlers: speechBubbleHandlers(commitSpeechBubbleStyle),
    });
    render(
      <ContextMenu x={0} y={0} items={items} onClose={() => undefined} />,
    );
    const input = screen.getByLabelText("地の色");
    fireEvent.change(input, { target: { value: "#fedcba" } });
    expect(commitSpeechBubbleStyle).toHaveBeenCalledWith(BUBBLE_ID, {
      fill: "#fedcba",
    });
  });
});

describe("speechBubbleStyle commit (menu path)", () => {
  function snapshot(bubbles?: SpeechBubble[]): DocumentSnapshot {
    return {
      title: "t",
      categories: [],
      milestoneGroups: [],
      milestones: [],
      bubbles,
    };
  }

  it("speechBubbleMenu_undoRestoresPreviousFillAfterColorChange", () => {
    const current = snapshot([
      { ...baseBubble, fill: "#111111", textColor: "#222222" },
    ]);
    const withFill = snapshot([
      { ...baseBubble, fill: "#aabbcc", textColor: "#222222" },
    ]);
    const pushed = pushDocumentHistory(
      createDocumentHistory(),
      current,
      withFill,
    );
    const undone = undoDocumentHistory(pushed!.history, pushed!.applied!);
    expect(undone?.snapshot.bubbles?.[0]?.fill).toBe("#111111");
  });
});
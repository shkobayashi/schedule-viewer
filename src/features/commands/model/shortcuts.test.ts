import { describe, expect, it } from "vitest";
import {
  blocksBrowserShortcut,
  blocksEditShortcut,
  blocksLinkShortcut,
  chartScrollOffset,
  fileShortcutHint,
  linkShortcutHint,
  matchAddMilestoneShortcut,
  matchAddTaskShortcut,
  matchDuplicateTaskShortcut,
  matchReorderTaskShortcut,
  noteShortcutHint,
  matchAppShortcut,
  matchConnectionLinkShortcut,
  matchChartScroll,
  matchDisplayScale,
  matchGoToday,
  matchOpenSettings,
  matchOpenShortcutsHelp,
  matchRenameF2,
  matchSpeechBubbleCollapseShortcut,
  matchSpeechBubbleStepShortcut,
  matchToggleConfidence,
  matchToggleFilterPanel,
  matchToggleLineage,
  matchViewTier,
  shortcutReferenceColumnGroups,
  usesCommandKey,
  type ShortcutContext,
  type ShortcutKeyEvent,
} from "./shortcuts";

const idle: ShortcutContext = {
  dialogOpen: false,
  blocksEditKeys: false,
  blocksLinkKeys: false,
};
const typing: ShortcutContext = {
  dialogOpen: false,
  blocksEditKeys: true,
  blocksLinkKeys: true,
};
const dialog: ShortcutContext = {
  dialogOpen: true,
  blocksEditKeys: false,
  blocksLinkKeys: false,
};
const buttonFocus: ShortcutContext = {
  dialogOpen: false,
  blocksEditKeys: true,
  blocksLinkKeys: false,
};

function key(
  name: string,
  mods: Partial<Pick<ShortcutKeyEvent, "ctrlKey" | "metaKey" | "shiftKey" | "altKey">> = {},
): ShortcutKeyEvent {
  return {
    key: name,
    ctrlKey: false,
    metaKey: false,
    shiftKey: false,
    altKey: false,
    ...mods,
  };
}

describe("matchOpenShortcutsHelp", () => {
  it("opens from ? and F1, and not while typing or in a dialog", () => {
    expect(matchOpenShortcutsHelp(key("?"), idle)).toBe(true);
    expect(matchOpenShortcutsHelp(key("？"), idle)).toBe(true);
    expect(matchOpenShortcutsHelp(key("F1"), idle)).toBe(true);
    expect(matchOpenShortcutsHelp(key("F1"), typing)).toBe(false);
    expect(matchOpenShortcutsHelp(key("F1"), dialog)).toBe(false);
    expect(matchOpenShortcutsHelp(key("F1"), buttonFocus)).toBe(false);
    expect(matchOpenShortcutsHelp(key("F1", { shiftKey: true }), idle)).toBe(false);
    expect(matchOpenShortcutsHelp(key("F1", { ctrlKey: true }), idle)).toBe(false);
  });
});

describe("matchAppShortcut", () => {
  // feature: FILE-01, FILE-02, FILE-03, NAV-05
  it("maps save, save as, open, and find", () => {
    expect(matchAppShortcut(key("s", { ctrlKey: true }), idle)).toBe("save");
    expect(matchAppShortcut(key("S", { metaKey: true }), idle)).toBe("save");
    expect(matchAppShortcut(key("s", { ctrlKey: true, shiftKey: true }), idle)).toBe(
      "saveAs",
    );
    expect(matchAppShortcut(key("o", { ctrlKey: true }), idle)).toBe("open");
    expect(matchAppShortcut(key("f", { metaKey: true }), idle)).toBe("find");
  });

  // feature: FILE-02
  it("keeps file shortcuts while typing and drops them in a dialog", () => {
    expect(matchAppShortcut(key("s", { ctrlKey: true }), typing)).toBe("save");
    expect(matchAppShortcut(key("s", { ctrlKey: true, shiftKey: true }), typing)).toBe(
      "saveAs",
    );
    expect(matchAppShortcut(key("o", { ctrlKey: true }), typing)).toBe("open");
    expect(matchAppShortcut(key("f", { ctrlKey: true }), typing)).toBe("find");
    expect(matchAppShortcut(key("s", { ctrlKey: true }), dialog)).toBeNull();
    expect(matchAppShortcut(key("o", { metaKey: true }), dialog)).toBeNull();
    expect(matchAppShortcut(key("f", { ctrlKey: true }), dialog)).toBeNull();
  });

  // feature: EDIT-04, EDIT-09
  it("maps Enter and Delete only when edit keys are free", () => {
    expect(matchAppShortcut(key("Enter"), idle)).toBe("edit");
    expect(matchAppShortcut(key("Delete"), idle)).toBe("delete");
    expect(matchAppShortcut(key("Backspace"), idle)).toBe("delete");
    expect(matchAppShortcut(key("Enter"), typing)).toBeNull();
    expect(matchAppShortcut(key("Delete"), typing)).toBeNull();
    expect(matchAppShortcut(key("Backspace"), dialog)).toBeNull();
  });

  // feature: EDIT-23
  it("maps Ctrl+Alt+L for chart connection link unless a field or dialog has focus", () => {
    expect(
      matchConnectionLinkShortcut(key("l", { ctrlKey: true, altKey: true }), {
        dialogOpen: false,
        blocksLinkKeys: false,
      }),
    ).toBe(true);
    expect(
      matchConnectionLinkShortcut(key("l", { metaKey: true, altKey: true }), {
        dialogOpen: false,
        blocksLinkKeys: false,
      }),
    ).toBe(true);
    expect(
      matchConnectionLinkShortcut(key("l", { ctrlKey: true, altKey: true }), {
        dialogOpen: true,
        blocksLinkKeys: false,
      }),
    ).toBe(false);
    expect(
      matchConnectionLinkShortcut(key("l", { ctrlKey: true, altKey: true }), {
        dialogOpen: false,
        blocksLinkKeys: true,
      }),
    ).toBe(false);
    expect(
      matchConnectionLinkShortcut(key("l", { ctrlKey: true, shiftKey: true }), {
        dialogOpen: false,
        blocksLinkKeys: false,
      }),
    ).toBe(false);
    expect(
      matchConnectionLinkShortcut(key("l", { ctrlKey: true, altKey: true }), {
        dialogOpen: false,
        blocksLinkKeys: false,
      }),
    ).toBe(true);
    expect(
      matchConnectionLinkShortcut(key("l", { ctrlKey: true }), {
        dialogOpen: false,
        blocksLinkKeys: false,
      }),
    ).toBe(false);
  });

  // feature: EDIT-12
  it("maps command L for drawing a link unless a field or dialog has focus", () => {
    expect(matchAppShortcut(key("l", { ctrlKey: true }), idle)).toBe("link");
    expect(matchAppShortcut(key("L", { metaKey: true }), idle)).toBe("link");
    expect(matchAppShortcut(key("l", { ctrlKey: true }), buttonFocus)).toBe("link");
    expect(matchAppShortcut(key("l"), idle)).toBeNull();
    expect(matchAppShortcut(key("l", { ctrlKey: true }), typing)).toBeNull();
    expect(matchAppShortcut(key("l", { metaKey: true }), dialog)).toBeNull();
    expect(matchAppShortcut(key("l", { ctrlKey: true, shiftKey: true }), idle)).toBeNull();
    expect(matchAppShortcut(key("l", { altKey: true }), idle)).toBeNull();
    expect(matchAppShortcut(key("l", { ctrlKey: true, altKey: true }), idle)).toBeNull();
  });

  // feature: EDIT-06
  it("maps command N for the selected task note unless a field or dialog has focus", () => {
    expect(matchAppShortcut(key("n", { ctrlKey: true }), idle)).toBe("note");
    expect(matchAppShortcut(key("N", { metaKey: true }), idle)).toBe("note");
    expect(matchAppShortcut(key("n", { ctrlKey: true }), buttonFocus)).toBe("note");
    expect(matchAppShortcut(key("n"), idle)).toBeNull();
    expect(matchAppShortcut(key("n", { ctrlKey: true }), typing)).toBeNull();
    expect(matchAppShortcut(key("n", { metaKey: true }), dialog)).toBeNull();
    expect(matchAppShortcut(key("n", { ctrlKey: true, shiftKey: true }), idle)).toBeNull();
    expect(matchAppShortcut(key("n", { altKey: true }), idle)).toBeNull();
    expect(matchAppShortcut(key("n", { ctrlKey: true, altKey: true }), idle)).toBeNull();
  });

  // feature: EDIT-10
  it("ignores undo, zoom-like modifiers, and alt combinations", () => {
    expect(matchAppShortcut(key("z", { ctrlKey: true }), idle)).toBeNull();
    expect(matchAppShortcut(key("y", { ctrlKey: true }), idle)).toBeNull();
    expect(matchAppShortcut(key("s", { ctrlKey: true, altKey: true }), idle)).toBeNull();
    expect(matchAppShortcut(key("Enter", { ctrlKey: true }), idle)).toBeNull();
    expect(matchAppShortcut(key("Enter", { shiftKey: true }), idle)).toBeNull();
    expect(matchAppShortcut(key("o", { ctrlKey: true, shiftKey: true }), idle)).toBe(
      "openNew",
    );
  });
});

describe("matchDisplayScale", () => {
  // feature: SET-01
  it("maps plus, equals, and minus with ctrl or meta", () => {
    expect(matchDisplayScale(key("+", { ctrlKey: true }))).toBe("in");
    expect(matchDisplayScale(key("=", { metaKey: true }))).toBe("in");
    expect(matchDisplayScale(key("+", { ctrlKey: true, shiftKey: true }))).toBe("in");
    expect(matchDisplayScale(key("-", { ctrlKey: true }))).toBe("out");
    expect(matchDisplayScale(key("-", { metaKey: true }))).toBe("out");
    expect(matchDisplayScale(key("+", { ctrlKey: true, metaKey: true }))).toBe("in");
  });

  // feature: SET-01
  it("ignores underscore, alt, a bare key, and zero", () => {
    expect(matchDisplayScale(key("_", { ctrlKey: true, shiftKey: true }))).toBeNull();
    expect(matchDisplayScale(key("+", { ctrlKey: true, altKey: true }))).toBeNull();
    expect(matchDisplayScale(key("-", { altKey: true, metaKey: true }))).toBeNull();
    expect(matchDisplayScale(key("+"))).toBeNull();
    expect(matchDisplayScale(key("-"))).toBeNull();
    expect(matchDisplayScale(key("0", { ctrlKey: true }))).toBeNull();
  });
});

describe("matchChartScroll", () => {
  // feature: NAV-01
  it("scrolls one row with ctrl or meta and an arrow", () => {
    expect(matchChartScroll(key("ArrowUp", { ctrlKey: true }), idle)).toBe("up");
    expect(matchChartScroll(key("ArrowDown", { metaKey: true }), idle)).toBe("down");
    expect(matchChartScroll(key("ArrowLeft", { ctrlKey: true }), idle)).toBe("left");
    expect(matchChartScroll(key("ArrowRight", { metaKey: true }), idle)).toBe("right");
    expect(chartScrollOffset("up", 32)).toEqual({ x: 0, y: -32 });
    expect(chartScrollOffset("down", 32)).toEqual({ x: 0, y: 32 });
    expect(chartScrollOffset("left", 32)).toEqual({ x: -32, y: 0 });
    expect(chartScrollOffset("right", 32)).toEqual({ x: 32, y: 0 });
  });

  // feature: NAV-01
  it("scrolls while an edit key target is focused", () => {
    expect(matchChartScroll(key("ArrowDown", { ctrlKey: true }), typing)).toBe("down");
    expect(matchChartScroll(key("ArrowRight", { metaKey: true }), typing)).toBe("right");
  });

  // feature: NAV-01
  it("does not scroll for a bare arrow, shift, alt, or a dialog", () => {
    expect(matchChartScroll(key("ArrowDown"), idle)).toBeNull();
    expect(matchChartScroll(key("ArrowLeft", { shiftKey: true }), idle)).toBeNull();
    expect(
      matchChartScroll(key("ArrowRight", { ctrlKey: true, shiftKey: true }), idle),
    ).toBeNull();
    expect(
      matchChartScroll(key("ArrowUp", { metaKey: true, altKey: true }), idle),
    ).toBeNull();
    expect(matchChartScroll(key("ArrowDown", { ctrlKey: true }), dialog)).toBeNull();
    expect(matchChartScroll(key("Enter", { ctrlKey: true }), idle)).toBeNull();
  });

  // feature: NAV-01
  it("scrolls when both ctrl and meta are held", () => {
    expect(
      matchChartScroll(key("ArrowLeft", { ctrlKey: true, metaKey: true }), idle),
    ).toBe("left");
  });
});

describe("blocksBrowserShortcut", () => {
  // feature: FILE-02, NAV-05, EDIT-06
  it("marks save, open, find, and note so the browser action can be cancelled", () => {
    expect(blocksBrowserShortcut(key("s", { ctrlKey: true }))).toBe(true);
    expect(blocksBrowserShortcut(key("n", { ctrlKey: true }))).toBe(true);
    expect(blocksBrowserShortcut(key("N", { metaKey: true }))).toBe(true);
    expect(blocksBrowserShortcut(key("n", { ctrlKey: true, shiftKey: true }))).toBe(
      false,
    );
    expect(blocksBrowserShortcut(key("n", { ctrlKey: true, altKey: true }))).toBe(
      false,
    );
    expect(blocksBrowserShortcut(key("n"))).toBe(false);
    expect(blocksBrowserShortcut(key("S", { metaKey: true, shiftKey: true }))).toBe(
      true,
    );
    expect(blocksBrowserShortcut(key("o", { ctrlKey: true }))).toBe(true);
    expect(blocksBrowserShortcut(key("f", { metaKey: true }))).toBe(true);
    expect(blocksBrowserShortcut(key("s", { ctrlKey: true, altKey: true }))).toBe(
      false,
    );
    expect(blocksBrowserShortcut(key("o", { ctrlKey: true, shiftKey: true }))).toBe(
      true,
    );
    expect(blocksBrowserShortcut(key("z", { ctrlKey: true }))).toBe(false);
    expect(blocksBrowserShortcut(key("Enter"))).toBe(false);
  });
});

describe("blocksEditShortcut", () => {
  // feature: EDIT-04
  it("blocks text fields, buttons, and links", () => {
    expect(blocksEditShortcut({ tagName: "INPUT", isContentEditable: false })).toBe(
      true,
    );
    expect(blocksEditShortcut({ tagName: "TEXTAREA", isContentEditable: false })).toBe(
      true,
    );
    expect(blocksEditShortcut({ tagName: "SELECT", isContentEditable: false })).toBe(
      true,
    );
    expect(blocksEditShortcut({ tagName: "BUTTON", isContentEditable: false })).toBe(
      true,
    );
    expect(blocksEditShortcut({ tagName: "A", isContentEditable: false })).toBe(true);
    expect(blocksEditShortcut({ tagName: "DIV", isContentEditable: true })).toBe(true);
    expect(blocksEditShortcut({ tagName: "DIV", isContentEditable: false })).toBe(
      false,
    );
  });
});

describe("blocksLinkShortcut", () => {
  // feature: EDIT-12
  it("blocks fields but not buttons", () => {
    expect(blocksLinkShortcut({ tagName: "INPUT", isContentEditable: false })).toBe(
      true,
    );
    expect(blocksLinkShortcut({ tagName: "TEXTAREA", isContentEditable: false })).toBe(
      true,
    );
    expect(blocksLinkShortcut({ tagName: "SELECT", isContentEditable: false })).toBe(
      true,
    );
    expect(blocksLinkShortcut({ tagName: "BUTTON", isContentEditable: false })).toBe(
      false,
    );
    expect(blocksLinkShortcut({ tagName: "DIV", isContentEditable: true })).toBe(true);
    expect(blocksLinkShortcut({ tagName: "DIV", isContentEditable: false })).toBe(
      false,
    );
  });
});

describe("linkShortcutHint", () => {
  // feature: EDIT-12
  it("uses the command key on mac and ctrl elsewhere", () => {
    expect(linkShortcutHint(true)).toBe("⌘L");
    expect(linkShortcutHint(false)).toBe("Ctrl+L");
  });
});

describe("noteShortcutHint", () => {
  // feature: EDIT-06
  it("uses the command key for the note hint", () => {
    expect(noteShortcutHint(true)).toBe("⌘N");
    expect(noteShortcutHint(false)).toBe("Ctrl+N");
  });
});

describe("task workflow shortcuts", () => {
  // feature: EDIT-07, EDIT-08, EDIT-14, EDIT-15
  it("matches add, milestone, duplicate, and reorder keys", () => {
    expect(matchAddTaskShortcut(key("Enter", { ctrlKey: true }), idle)).toBe(true);
    expect(matchAddTaskShortcut(key("Insert"), idle)).toBe(true);
    expect(matchAddTaskShortcut(key("Enter", { ctrlKey: true, shiftKey: true }), idle)).toBe(
      false,
    );
    expect(matchAddMilestoneShortcut(key("Enter", { ctrlKey: true, shiftKey: true }), idle)).toBe(
      true,
    );
    expect(matchDuplicateTaskShortcut(key("ArrowDown", { altKey: true, shiftKey: true }), idle)).toBe(
      true,
    );
    expect(
      matchDuplicateTaskShortcut(key("ArrowUp", { altKey: true, shiftKey: true }), idle),
    ).toBe(false);
    expect(matchReorderTaskShortcut(key("ArrowUp", { altKey: true }), idle)).toBe("up");
    expect(matchReorderTaskShortcut(key("ArrowDown", { altKey: true }), idle)).toBe("down");
    expect(matchAddTaskShortcut(key("Enter", { ctrlKey: true }), typing)).toBe(false);
    expect(matchReorderTaskShortcut(key("ArrowDown", { altKey: true }), dialog)).toBeNull();
  });
});

describe("frequent operation shortcuts", () => {
  const modNav = {
    dialogOpen: false,
    blocksLinkKeys: false,
    linkSourceId: null,
    selectedTaskCount: 1,
  };
  const editNav = {
    dialogOpen: false,
    blocksEditKeys: false,
    selectedTaskCount: 1,
  };

  it("opens settings with Ctrl+, or ⌘,", () => {
    expect(matchOpenSettings(key(",", { ctrlKey: true }), modNav)).toBe(true);
    expect(matchOpenSettings(key(",", { metaKey: true }), modNav)).toBe(true);
    expect(matchOpenSettings(key(",", { ctrlKey: true, shiftKey: true }), modNav)).toBe(
      false,
    );
  });

  it("goes to today with T when not typing", () => {
    expect(matchGoToday(key("t"), editNav)).toBe(true);
    expect(matchGoToday(key("T"), editNav)).toBe(true);
    expect(matchGoToday(key("t", { ctrlKey: true }), editNav)).toBe(false);
    expect(matchGoToday(key("t"), { ...editNav, blocksEditKeys: true })).toBe(
      false,
    );
    expect(matchGoToday(key("t"), { ...editNav, dialogOpen: true })).toBe(false);
    expect(matchGoToday(key("t"), { ...editNav, commandPaletteOpen: true })).toBe(
      false,
    );
  });

  it("sets view tier with Ctrl/Cmd+1..4", () => {
    expect(matchViewTier(key("1", { ctrlKey: true }), modNav)).toBe("day");
    expect(matchViewTier(key("4", { metaKey: true }), modNav)).toBe("fit");
    expect(matchViewTier(key("5", { ctrlKey: true }), modNav)).toBeNull();
  });

  it("toggles filter panel with Ctrl/Cmd+Shift+F", () => {
    expect(matchToggleFilterPanel(key("f", { ctrlKey: true, shiftKey: true }), modNav)).toBe(
      true,
    );
    expect(matchToggleFilterPanel(key("f", { ctrlKey: true }), modNav)).toBe(false);
  });

  it("toggles lineage with Ctrl/Cmd+Shift+L when one task is selected", () => {
    expect(matchToggleLineage(key("l", { ctrlKey: true, shiftKey: true }), modNav)).toBe(
      true,
    );
    expect(
      matchToggleLineage(key("l", { ctrlKey: true, shiftKey: true }), {
        ...modNav,
        selectedTaskCount: 0,
      }),
    ).toBe(false);
  });

  it("toggles confidence with Ctrl/Cmd+Shift+U", () => {
    expect(matchToggleConfidence(key("u", { ctrlKey: true, shiftKey: true }), modNav)).toBe(
      true,
    );
  });

  // feature: EDIT-24
  it("renames with F2 for a single selection without a bubble selected", () => {
    expect(matchRenameF2(key("F2"), editNav)).toBe(true);
    expect(matchRenameF2(key("F2"), { ...editNav, selectedTaskCount: 2 })).toBe(false);
    expect(
      matchRenameF2(key("F2"), { ...editNav, selectedBubbleCount: 1 }),
    ).toBe(false);
  });

  // feature: EDIT-24, NAV-08
  it("does not step speech bubbles when visible count is zero including hidden bubbles", () => {
    const ctx = {
      dialogOpen: false,
      blocksEditKeys: false,
      filterPanelOpen: false,
      linkSourceId: null,
      speechBubbleTextEditing: false,
      visibleSpeechBubbleCount: 0,
    };
    expect(
      matchSpeechBubbleStepShortcut(
        key("ArrowDown", { ctrlKey: true, altKey: true }),
        ctx,
      ),
    ).toBeNull();
    expect(
      matchSpeechBubbleCollapseShortcut(
        key("ArrowLeft", { ctrlKey: true, altKey: true }),
        ctx,
      ),
    ).toBe(false);
  });

  // feature: EDIT-24
  it("steps speech bubbles with Ctrl+Alt+Up and Down", () => {
    const ctx = {
      dialogOpen: false,
      blocksEditKeys: false,
      filterPanelOpen: false,
      linkSourceId: null,
      speechBubbleTextEditing: false,
      visibleSpeechBubbleCount: 2,
    };
    expect(
      matchSpeechBubbleStepShortcut(key("ArrowUp", { ctrlKey: true, altKey: true }), ctx),
    ).toBe("prev");
    expect(
      matchSpeechBubbleStepShortcut(
        key("ArrowDown", { ctrlKey: true, altKey: true }),
        ctx,
      ),
    ).toBe("next");
    expect(
      matchSpeechBubbleStepShortcut(
        key("ArrowDown", { ctrlKey: true, altKey: true }),
        { ...ctx, filterPanelOpen: true },
      ),
    ).toBeNull();
  });

  it("matchSpeechBubbleCollapseShortcut_matchesCtrlAltLeft", () => {
    const ctx = {
      dialogOpen: false,
      blocksEditKeys: false,
      filterPanelOpen: false,
      linkSourceId: null,
      speechBubbleTextEditing: false,
      visibleSpeechBubbleCount: 1,
    };
    expect(
      matchSpeechBubbleCollapseShortcut(
        key("ArrowLeft", { ctrlKey: true, altKey: true }),
        ctx,
      ),
    ).toBe(true);
    expect(
      matchSpeechBubbleCollapseShortcut(
        key("ArrowRight", { ctrlKey: true, altKey: true }),
        ctx,
      ),
    ).toBe(false);
  });
});

describe("shortcutReferenceColumnGroups", () => {
  // feature: EDIT-24
  it("lists speech bubble edit and step shortcuts under 編集", () => {
    const edit = shortcutReferenceColumnGroups(false).end.find(
      (g) => g.title === "編集",
    );
    expect(edit?.rows.some((row) => row.action === "吹き出しを編集")).toBe(true);
    expect(edit?.rows.some((row) => row.action.includes("前の吹き出し"))).toBe(
      true,
    );
  });

  it("keeps zoom keys short and moves the sidebar note under the action", () => {
    const nav = shortcutReferenceColumnGroups(false).start.find(
      (g) => g.title === "表示とナビゲーション",
    );
    const zoom = nav?.rows.find((row) => row.action === "ズーム");
    expect(zoom?.keys).toBe("Ctrl+ホイール");
    expect(zoom?.keys).not.toContain("一覧");
    expect(zoom?.actionNote).toMatch(/左端の日付/);
  });
});

describe("fileShortcutHint", () => {
  // feature: EDIT-12
  it("uses the command key on Apple platforms", () => {
    expect(usesCommandKey("MacIntel")).toBe(true);
    expect(usesCommandKey("iPhone")).toBe(true);
    expect(usesCommandKey("Win32")).toBe(false);
    expect(usesCommandKey("Linux x86_64")).toBe(false);
    expect(fileShortcutHint("open", true)).toBe("⌘O");
    expect(fileShortcutHint("save", true)).toBe("⌘S");
    expect(fileShortcutHint("saveAs", true)).toBe("⌘⇧S");
    expect(fileShortcutHint("open", false)).toBe("Ctrl+O");
    expect(fileShortcutHint("save", false)).toBe("Ctrl+S");
    expect(fileShortcutHint("saveAs", false)).toBe("Ctrl+Shift+S");
  });
});

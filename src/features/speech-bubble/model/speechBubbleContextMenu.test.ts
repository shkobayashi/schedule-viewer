// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { speechBubbleContextMenuDecision } from "./speechBubbleContextMenu";

const editingId = "bubble-editing";

function editingShellWithTextarea(): {
  shell: HTMLDivElement;
  textarea: HTMLTextAreaElement;
} {
  const shell = document.createElement("div");
  shell.className = "sidebar-bubble";
  shell.setAttribute("data-bubble-id", editingId);
  const textarea = document.createElement("textarea");
  textarea.className = "sidebar-bubble-textarea";
  shell.appendChild(textarea);
  return { shell, textarea };
}

describe("speechBubbleContextMenuDecision", () => {
  it("speechBubbleContextMenuDecision_notEditingOpensBubbleMenuAndSelects", () => {
    const body = document.createElement("div");
    body.className = "sidebar-bubble-body";
    expect(
      speechBubbleContextMenuDecision({
        target: body,
        editingBubbleId: null,
        linkMode: false,
        guardLinkMode: false,
      }),
    ).toEqual({ kind: "bubble-menu", select: true });
    expect(
      speechBubbleContextMenuDecision({
        target: body,
        editingBubbleId: null,
        linkMode: true,
        guardLinkMode: false,
      }),
    ).toEqual({ kind: "bubble-menu", select: true });
  });

  it("speechBubbleContextMenuDecision_editingTextareaKeepsNative", () => {
    const { shell, textarea } = editingShellWithTextarea();
    document.body.appendChild(shell);
    try {
      expect(
        speechBubbleContextMenuDecision({
          target: textarea,
          editingBubbleId: editingId,
          linkMode: false,
          guardLinkMode: false,
        }),
      ).toEqual({ kind: "keep-native" });
    } finally {
      shell.remove();
    }
  });

  it("speechBubbleContextMenuDecision_linkModePassOnlyWhenGuard", () => {
    const body = document.createElement("div");
    body.className = "sidebar-bubble-body";
    expect(
      speechBubbleContextMenuDecision({
        target: body,
        editingBubbleId: null,
        linkMode: true,
        guardLinkMode: true,
      }),
    ).toEqual({ kind: "pass" });
    expect(
      speechBubbleContextMenuDecision({
        target: body,
        editingBubbleId: null,
        linkMode: true,
        guardLinkMode: false,
      }),
    ).toEqual({ kind: "bubble-menu", select: true });
  });

  // feature: EDIT-24
  // spec: EDIT-24-MENU-TOGGLE-NO-SELECT
  it("speechBubbleContextMenuDecision_collapseToggleDoesNotSelect", () => {
    const toggle = document.createElement("button");
    toggle.className = "sidebar-bubble-toggle";
    expect(
      speechBubbleContextMenuDecision({
        target: toggle,
        editingBubbleId: null,
        linkMode: false,
        guardLinkMode: false,
      }),
    ).toEqual({ kind: "bubble-menu", select: false });
  });

  // feature: EDIT-24
  it("speechBubbleContextMenuDecision_collapseToggleCollapsedMarkerDoesNotSelect", () => {
    const marker = document.createElement("button");
    marker.className = "sidebar-bubble-toggle sidebar-bubble-collapsed-marker";
    expect(
      speechBubbleContextMenuDecision({
        target: marker,
        editingBubbleId: null,
        linkMode: false,
        guardLinkMode: false,
      }),
    ).toEqual({ kind: "bubble-menu", select: false });
  });

  // feature: EDIT-24
  it("speechBubbleContextMenuDecision_edgeBodyTextTailSelect", () => {
    const classes = [
      "sidebar-bubble-edge-hit",
      "sidebar-bubble-body",
      "sidebar-bubble-text",
      "sidebar-bubble-tail-hit",
    ] as const;
    for (const className of classes) {
      const el = document.createElement("div");
      el.className = className;
      expect(
        speechBubbleContextMenuDecision({
          target: el,
          editingBubbleId: null,
          linkMode: false,
          guardLinkMode: false,
        }),
      ).toEqual({ kind: "bubble-menu", select: true });
    }
  });

  // feature: EDIT-24
  it("speechBubbleContextMenuDecision_linkModeExpandedToggleDoesNotSelect", () => {
    const toggle = document.createElement("button");
    toggle.className = "sidebar-bubble-toggle";
    expect(
      speechBubbleContextMenuDecision({
        target: toggle,
        editingBubbleId: null,
        linkMode: true,
        guardLinkMode: false,
      }),
    ).toEqual({ kind: "bubble-menu", select: false });
  });

  // feature: EDIT-24
  it("speechBubbleContextMenuDecision_editingOtherToggleDoesNotSelect", () => {
    const otherId = "bubble-other";
    const toggle = document.createElement("button");
    toggle.className = "sidebar-bubble-toggle";
    toggle.setAttribute("data-bubble-id", otherId);
    document.body.appendChild(toggle);
    try {
      expect(
        speechBubbleContextMenuDecision({
          target: toggle,
          editingBubbleId: editingId,
          linkMode: false,
          guardLinkMode: false,
        }),
      ).toEqual({ kind: "suppress" });
    } finally {
      toggle.remove();
    }
  });
});
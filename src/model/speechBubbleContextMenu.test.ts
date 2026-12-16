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
});
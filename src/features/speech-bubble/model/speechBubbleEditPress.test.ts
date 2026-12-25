// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { speechBubbleEditPressDecision } from "./speechBubbleEditPress";

const editingId = "bubble-editing";
const otherId = "bubble-other";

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

describe("speechBubbleEditPressDecision", () => {
  it("speechBubbleEditPressDecision keeps the editing textarea for pointerdown click and contextmenu", () => {
    const { shell, textarea } = editingShellWithTextarea();
    document.body.appendChild(shell);
    try {
      const textNode = document.createTextNode("hello");
      textarea.appendChild(textNode);
      for (const eventType of [
        "pointerdown",
        "click",
        "contextmenu",
      ] as const) {
        expect(
          speechBubbleEditPressDecision({
            eventType,
            target: textarea,
            editingBubbleId: editingId,
          }),
        ).toBe("keep");
        expect(
          speechBubbleEditPressDecision({
            eventType,
            target: textNode,
            editingBubbleId: editingId,
          }),
        ).toBe("keep");
      }
    } finally {
      shell.remove();
    }
  });

  it("speechBubbleEditPressDecision commits and prevents bubble row canvas and menu", () => {
    const { shell } = editingShellWithTextarea();
    const edgeRight = document.createElement("div");
    edgeRight.className = "sidebar-bubble-edge-hit";
    edgeRight.setAttribute("data-bubble-edge", "right");
    shell.appendChild(edgeRight);

    const row = document.createElement("div");
    row.className = "sidebar-row";

    const canvas = document.createElement("canvas");

    const konva = document.createElement("div");
    konva.className = "konvajs-content";
    const konvaInner = document.createElement("div");
    konva.appendChild(konvaInner);

    const konvaHit = document.createElement("div");
    konvaHit.setAttribute("data-konva-hit", "");

    const menu = document.createElement("div");
    menu.setAttribute("role", "menu");

    const menuitem = document.createElement("div");
    menuitem.setAttribute("role", "menuitem");

    const otherShell = document.createElement("div");
    otherShell.className = "sidebar-bubble";
    otherShell.setAttribute("data-bubble-id", otherId);
    const otherTextarea = document.createElement("textarea");
    otherTextarea.className = "sidebar-bubble-textarea";
    otherShell.appendChild(otherTextarea);

    document.body.append(
      shell,
      row,
      canvas,
      konva,
      konvaHit,
      menu,
      menuitem,
      otherShell,
    );
    try {
      for (const target of [
        edgeRight,
        row,
        canvas,
        konvaInner,
        konvaHit,
        menu,
        menuitem,
        otherTextarea,
      ]) {
        expect(
          speechBubbleEditPressDecision({
            eventType: "pointerdown",
            target,
            editingBubbleId: editingId,
          }),
        ).toBe("commit-and-prevent");
      }
    } finally {
      shell.remove();
      row.remove();
      canvas.remove();
      konva.remove();
      konvaHit.remove();
      menu.remove();
      menuitem.remove();
      otherShell.remove();
    }
  });

  it("speechBubbleEditPressDecision commits and passes undo today and diff handle", () => {
    const plainButton = document.createElement("button");
    const diffHandle = document.createElement("button");
    diffHandle.className = "diff-strip-handle";
    document.body.append(plainButton, diffHandle);
    try {
      expect(
        speechBubbleEditPressDecision({
          eventType: "pointerdown",
          target: plainButton,
          editingBubbleId: editingId,
        }),
      ).toBe("commit-and-pass");
      expect(
        speechBubbleEditPressDecision({
          eventType: "pointerdown",
          target: diffHandle,
          editingBubbleId: editingId,
        }),
      ).toBe("commit-and-pass");
      expect(
        speechBubbleEditPressDecision({
          eventType: "pointerdown",
          target: null,
          editingBubbleId: editingId,
        }),
      ).toBe("commit-and-pass");
    } finally {
      plainButton.remove();
      diffHandle.remove();
    }
  });

  it("speechBubbleEditPressDecision ignores when not editing and ignores the toggle", () => {
    const { shell, textarea } = editingShellWithTextarea();
    const toggle = document.createElement("button");
    toggle.className = "sidebar-bubble-toggle";
    toggle.setAttribute("data-bubble-id", otherId);
    const marker = document.createElement("button");
    marker.className = "sidebar-bubble-collapsed-marker";
    marker.setAttribute("data-bubble-id", otherId);
    document.body.append(shell, toggle, marker);
    try {
      expect(
        speechBubbleEditPressDecision({
          eventType: "pointerdown",
          target: textarea,
          editingBubbleId: null,
        }),
      ).toBe("ignore");
      expect(
        speechBubbleEditPressDecision({
          eventType: "pointerdown",
          target: toggle,
          editingBubbleId: editingId,
        }),
      ).toBe("ignore");
      expect(
        speechBubbleEditPressDecision({
          eventType: "pointerdown",
          target: marker,
          editingBubbleId: editingId,
        }),
      ).toBe("ignore");
    } finally {
      shell.remove();
      toggle.remove();
      marker.remove();
    }
  });

  // feature: EDIT-24
  it("speechBubbleEditPressDecision_collapseToggleButton2PointerDownCommits", () => {
    const toggle = document.createElement("button");
    toggle.className = "sidebar-bubble-toggle";
    toggle.setAttribute("data-bubble-id", otherId);
    const marker = document.createElement("button");
    marker.className = "sidebar-bubble-collapsed-marker";
    marker.setAttribute("data-bubble-id", otherId);
    document.body.append(toggle, marker);
    try {
      for (const target of [toggle, marker]) {
        expect(
          speechBubbleEditPressDecision({
            eventType: "pointerdown",
            target,
            editingBubbleId: editingId,
            button: 2,
          }),
        ).toBe("commit-and-prevent");
      }
    } finally {
      toggle.remove();
      marker.remove();
    }
  });

  // feature: EDIT-24
  it("speechBubbleEditPressDecision_collapseToggleButton0PointerDownIgnores", () => {
    const toggle = document.createElement("button");
    toggle.className = "sidebar-bubble-toggle";
    toggle.setAttribute("data-bubble-id", otherId);
    const marker = document.createElement("button");
    marker.className = "sidebar-bubble-collapsed-marker";
    marker.setAttribute("data-bubble-id", otherId);
    document.body.append(toggle, marker);
    try {
      for (const target of [toggle, marker]) {
        expect(
          speechBubbleEditPressDecision({
            eventType: "pointerdown",
            target,
            editingBubbleId: editingId,
            button: 0,
          }),
        ).toBe("ignore");
      }
    } finally {
      toggle.remove();
      marker.remove();
    }
  });

  // feature: EDIT-24
  it("speechBubbleEditPressDecision_collapseToggleContextMenuCommits", () => {
    const toggle = document.createElement("button");
    toggle.className = "sidebar-bubble-toggle";
    toggle.setAttribute("data-bubble-id", otherId);
    const marker = document.createElement("button");
    marker.className = "sidebar-bubble-collapsed-marker";
    marker.setAttribute("data-bubble-id", otherId);
    document.body.append(toggle, marker);
    try {
      for (const target of [toggle, marker]) {
        expect(
          speechBubbleEditPressDecision({
            eventType: "contextmenu",
            target,
            editingBubbleId: editingId,
          }),
        ).toBe("commit-and-prevent");
      }
    } finally {
      toggle.remove();
      marker.remove();
    }
  });
});
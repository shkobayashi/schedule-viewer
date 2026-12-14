import { fireEvent, screen, waitFor } from "@testing-library/react";
import { expect } from "vitest";

export function speechBubbleBody(root: HTMLElement): HTMLElement {
  const body = root.querySelector(".sidebar-bubble-body");
  if (!(body instanceof HTMLElement)) {
    throw new Error("speech bubble body missing");
  }
  return body;
}

export function speechBubbleCollapsedMarker(
  root: HTMLElement,
): HTMLElement {
  const marker = root.querySelector(".sidebar-bubble-collapsed-marker");
  if (!(marker instanceof HTMLElement)) {
    throw new Error("speech bubble collapsed marker missing");
  }
  return marker;
}

export async function openSpeechBubbleContextMenu(root: HTMLElement) {
  const target =
    root.querySelector(".sidebar-bubble-body") ??
    root.querySelector(".sidebar-bubble-collapsed-marker");
  if (!(target instanceof HTMLElement)) {
    throw new Error("speech bubble context-menu target missing");
  }
  fireEvent.contextMenu(target, { clientX: 140, clientY: 140 });
  await screen.findByRole("menu");
}

export async function chooseSpeechBubbleTextAlign(label: "左" | "中央" | "右") {
  fireEvent.click(screen.getByRole("menuitemcheckbox", { name: label }));
  await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
}

export function expectComputedTextAlign(
  element: HTMLElement,
  align: "start" | "center" | "right" | "left",
) {
  const value = getComputedStyle(element).textAlign;
  if (align === "start") {
    expect(value === "start" || value === "left").toBe(true);
    return;
  }
  expect(value).toBe(align);
}
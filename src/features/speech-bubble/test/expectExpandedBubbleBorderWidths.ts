import { expect } from "vitest";

export function expectExpandedBubbleBorderWidths(
  el: HTMLElement,
  width: string,
): void {
  expect(el.style.borderTopWidth).toBe(width);
  expect(el.style.borderRightWidth).toBe(width);
  expect(el.style.borderBottomWidth).toBe(width);
  expect(el.style.borderLeftWidth).toBe(width);
}
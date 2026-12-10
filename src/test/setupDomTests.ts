import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

// jsdom は offsetParent を常に null にする。CatalogEditorOverlay の Tab 循環は
// offsetParent !== null の要素だけを対象にするため、表示中の要素は親を返す。
Object.defineProperty(HTMLElement.prototype, "offsetParent", {
  configurable: true,
  get() {
    const element = this as HTMLElement;
    if (!element.isConnected) return null;
    const view = element.ownerDocument.defaultView;
    const style = view?.getComputedStyle(element);
    if (style?.display === "none" || style?.visibility === "hidden") {
      return null;
    }
    return element.parentElement;
  },
});

const nativeGetBoundingClientRect = HTMLElement.prototype.getBoundingClientRect;
HTMLElement.prototype.getBoundingClientRect = function (this: HTMLElement) {
  const native = nativeGetBoundingClientRect.call(this);
  if (!this.classList.contains("sidebar-bubble")) return native;
  const timelineBody = this.closest(".timeline-body");
  const chartLeft =
    timelineBody instanceof HTMLElement
      ? nativeGetBoundingClientRect.call(timelineBody).left
      : 0;
  const offsetLeft = Number.parseFloat(this.style.left);
  const width = Number.parseFloat(this.style.width);
  if (Number.isNaN(offsetLeft)) return native;
  const left = chartLeft + offsetLeft;
  const w = Number.isNaN(width) ? native.width : width;
  return new DOMRect(left, native.top, w, native.height);
};

afterEach(() => {
  cleanup();
});

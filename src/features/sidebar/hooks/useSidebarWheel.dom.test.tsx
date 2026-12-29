/** @vitest-environment jsdom */
import { act, fireEvent, renderHook } from "@testing-library/react";
import type { RefObject } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useSidebarWheel } from "./useSidebarWheel";

const sidebarRect = {
  left: 52,
  right: 268,
  top: 28,
  bottom: 400,
  width: 216,
  height: 372,
};

const viewportRect = {
  left: 52,
  right: 268,
  top: 88,
  bottom: 312,
  width: 216,
  height: 224,
};

function domRect(fields: {
  left: number;
  right: number;
  top: number;
  bottom: number;
  width: number;
  height: number;
}): DOMRect {
  return {
    ...fields,
    x: fields.left,
    y: fields.top,
    toJSON: () => ({}),
  } as DOMRect;
}

function mountWheelHook(): {
  unmount: () => void;
  sidebar: HTMLDivElement;
  onWheelRows: ReturnType<typeof vi.fn>;
} {
  const onWheelRows = vi.fn();
  const sidebar = document.createElement("div");
  const viewport = document.createElement("div");
  document.body.appendChild(sidebar);
  document.body.appendChild(viewport);

  vi.spyOn(sidebar, "getBoundingClientRect").mockReturnValue(domRect(sidebarRect));
  vi.spyOn(viewport, "getBoundingClientRect").mockReturnValue(domRect(viewportRect));

  const sidebarRef: RefObject<HTMLDivElement> = { current: sidebar };
  const viewportRef: RefObject<HTMLDivElement> = { current: viewport };

  const { unmount } = renderHook(() =>
    useSidebarWheel({ sidebarRef, viewportRef, onWheelRows }),
  );

  return { unmount, sidebar, onWheelRows };
}

function dispatchWheel(
  sidebar: HTMLDivElement,
  fields: { clientX: number; clientY: number; deltaY: number },
): void {
  act(() => {
    fireEvent.wheel(sidebar, fields);
  });
}

describe("useSidebarWheel", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    document.body.innerHTML = "";
  });

  // feature: NAV-01
  // spec: NAV-01-SIDEBAR-WHEEL
  it("calls onWheelRows for a wheel inside the list viewport", () => {
    const { sidebar, onWheelRows } = mountWheelHook();

    dispatchWheel(sidebar, { clientX: 140, clientY: 176, deltaY: 36 });
    expect(onWheelRows).toHaveBeenCalledTimes(1);
    expect(onWheelRows.mock.calls[0]![0].deltaY).toBe(36);
  });

  // feature: NAV-01
  // spec: NAV-01-SIDEBAR-WHEEL
  it("ignores wheel in the header, on the bottom edge, and on the right edge", () => {
    const { sidebar, onWheelRows } = mountWheelHook();

    dispatchWheel(sidebar, { clientX: 140, clientY: 176, deltaY: 36 });
    expect(onWheelRows).toHaveBeenCalledTimes(1);

    dispatchWheel(sidebar, { clientX: 140, clientY: 60, deltaY: 24 });
    expect(onWheelRows).toHaveBeenCalledTimes(1);

    dispatchWheel(sidebar, { clientX: 140, clientY: 312, deltaY: 24 });
    expect(onWheelRows).toHaveBeenCalledTimes(1);

    dispatchWheel(sidebar, { clientX: 268, clientY: 176, deltaY: 24 });
    expect(onWheelRows).toHaveBeenCalledTimes(1);
  });

  // feature: NAV-01
  // spec: NAV-01-SIDEBAR-WHEEL
  it("calls onWheelRows for a wheel on the left edge of the sidebar", () => {
    const { sidebar, onWheelRows } = mountWheelHook();

    dispatchWheel(sidebar, { clientX: 52, clientY: 176, deltaY: 36 });
    expect(onWheelRows).toHaveBeenCalledTimes(1);
  });

  // feature: NAV-01
  // spec: NAV-01-SIDEBAR-WHEEL
  it("does not call onWheelRows after unmount", () => {
    const { sidebar, onWheelRows, unmount } = mountWheelHook();

    dispatchWheel(sidebar, { clientX: 140, clientY: 176, deltaY: 36 });
    expect(onWheelRows).toHaveBeenCalledTimes(1);

    unmount();

    dispatchWheel(sidebar, { clientX: 140, clientY: 176, deltaY: 36 });
    expect(onWheelRows).toHaveBeenCalledTimes(1);
  });
});
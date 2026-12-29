/** @vitest-environment jsdom */
import { act, renderHook } from "@testing-library/react";
import type {
  KeyboardEvent as ReactKeyboardEvent,
  PointerEvent as ReactPointerEvent,
} from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useSidebarWidthResize } from "./useSidebarWidthResize";

function createResizeTarget(): HTMLDivElement {
  const target = document.createElement("div");
  if (typeof target.setPointerCapture !== "function") {
    target.setPointerCapture = vi.fn();
  }
  if (typeof target.hasPointerCapture !== "function") {
    target.hasPointerCapture = vi.fn(() => false);
  }
  if (typeof target.releasePointerCapture !== "function") {
    target.releasePointerCapture = vi.fn();
  }
  target.focus = vi.fn();
  return target;
}

function pointerEvent(
  currentTarget: HTMLDivElement,
  fields: { button: number; clientX: number; pointerId: number },
): ReactPointerEvent<HTMLDivElement> {
  return {
    button: fields.button,
    clientX: fields.clientX,
    pointerId: fields.pointerId,
    currentTarget,
  } as unknown as ReactPointerEvent<HTMLDivElement>;
}

function keyEvent(
  fields: { key: string; metaKey?: boolean; ctrlKey?: boolean },
): ReactKeyboardEvent<HTMLDivElement> {
  return {
    key: fields.key,
    metaKey: fields.metaKey ?? false,
    ctrlKey: fields.ctrlKey ?? false,
    preventDefault: vi.fn(),
  } as unknown as ReactKeyboardEvent<HTMLDivElement>;
}

function mountWidthResizeHook(options: { sidebarWidth: number; uiScale: number }) {
  const onChange = vi.fn();
  const onCommit = vi.fn();
  const onReset = vi.fn();
  const onNudge = vi.fn();
  const target = createResizeTarget();

  const { result, unmount } = renderHook(
    ({ sidebarWidth, uiScale }) =>
      useSidebarWidthResize({
        uiScale,
        sidebarWidth,
        onChange,
        onCommit,
        onReset,
        onNudge,
      }),
    { initialProps: options },
  );

  return { result, unmount, target, onChange, onCommit, onReset, onNudge };
}

describe("useSidebarWidthResize", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    document.body.style.cursor = "";
    document.body.style.userSelect = "";
  });

  // feature: NAV-06
  // spec: NAV-06-SIDEBAR-WIDTH
  it("applies uiScale when dragging the width handle", () => {
    const { result, target, onChange, onCommit } = mountWidthResizeHook({
      sidebarWidth: 248,
      uiScale: 1.5,
    });

    act(() => {
      result.current.onPointerDown(
        pointerEvent(target, { button: 0, clientX: 140, pointerId: 3 }),
      );
    });
    act(() => {
      result.current.onPointerMove(
        pointerEvent(target, { button: 0, clientX: 164, pointerId: 3 }),
      );
    });
    expect(onChange).toHaveBeenCalledWith(264);
    act(() => {
      result.current.onPointerUp(
        pointerEvent(target, { button: 0, clientX: 164, pointerId: 3 }),
      );
    });
    expect(onCommit).toHaveBeenCalledTimes(1);
  });

  // feature: NAV-06
  // spec: NAV-06-SIDEBAR-WIDTH
  it("nudges width on ArrowLeft but not with meta", () => {
    const { result, onNudge } = mountWidthResizeHook({
      sidebarWidth: 200,
      uiScale: 1,
    });

    act(() => {
      result.current.onKeyDown(keyEvent({ key: "ArrowLeft" }));
    });
    expect(onNudge).toHaveBeenCalledWith(-8);

    act(() => {
      result.current.onKeyDown(keyEvent({ key: "ArrowLeft", metaKey: true }));
    });
    expect(onNudge).toHaveBeenCalledTimes(1);
  });

  // feature: NAV-06
  // spec: NAV-06-SIDEBAR-WIDTH
  it("ignores non-primary button on pointer down", () => {
    const { result, target, unmount, onChange } = mountWidthResizeHook({
      sidebarWidth: 248,
      uiScale: 1,
    });

    act(() => {
      result.current.onPointerDown(
        pointerEvent(target, { button: 0, clientX: 140, pointerId: 4 }),
      );
    });
    expect(result.current.dragging).toBe(true);
    act(() => {
      result.current.onPointerUp(
        pointerEvent(target, { button: 0, clientX: 140, pointerId: 4 }),
      );
    });
    unmount();

    const second = mountWidthResizeHook({ sidebarWidth: 248, uiScale: 1 });
    act(() => {
      second.result.current.onPointerDown(
        pointerEvent(second.target, { button: 2, clientX: 140, pointerId: 5 }),
      );
    });
    expect(second.result.current.dragging).toBe(false);
    act(() => {
      second.result.current.onPointerMove(
        pointerEvent(second.target, { button: 2, clientX: 164, pointerId: 5 }),
      );
    });
    expect(onChange).not.toHaveBeenCalled();
    expect(second.onChange).not.toHaveBeenCalled();
  });

  // feature: NAV-06
  // spec: NAV-06-SIDEBAR-WIDTH
  it("treats uiScale 0 as scale 1 for drag delta", () => {
    const { result, target, onChange } = mountWidthResizeHook({
      sidebarWidth: 232,
      uiScale: 0,
    });

    act(() => {
      result.current.onPointerDown(
        pointerEvent(target, { button: 0, clientX: 90, pointerId: 6 }),
      );
    });
    act(() => {
      result.current.onPointerMove(
        pointerEvent(target, { button: 0, clientX: 114, pointerId: 6 }),
      );
    });
    expect(onChange).toHaveBeenCalledWith(256);
  });

  // feature: NAV-06
  // spec: NAV-06-SIDEBAR-WIDTH
  it("commits on pointer up and on pointer cancel after a moved drag", () => {
    const { result, target, onCommit } = mountWidthResizeHook({
      sidebarWidth: 248,
      uiScale: 1.5,
    });

    act(() => {
      result.current.onPointerDown(
        pointerEvent(target, { button: 0, clientX: 140, pointerId: 7 }),
      );
    });
    act(() => {
      result.current.onPointerMove(
        pointerEvent(target, { button: 0, clientX: 164, pointerId: 7 }),
      );
    });
    act(() => {
      result.current.onPointerUp(
        pointerEvent(target, { button: 0, clientX: 164, pointerId: 7 }),
      );
    });
    expect(onCommit).toHaveBeenCalledTimes(1);

    onCommit.mockClear();

    act(() => {
      result.current.onPointerDown(
        pointerEvent(target, { button: 0, clientX: 140, pointerId: 8 }),
      );
    });
    act(() => {
      result.current.onPointerMove(
        pointerEvent(target, { button: 0, clientX: 164, pointerId: 8 }),
      );
    });
    act(() => {
      result.current.onPointerCancel(
        pointerEvent(target, { button: 0, clientX: 164, pointerId: 8 }),
      );
    });
    expect(onCommit).toHaveBeenCalledTimes(1);
  });
});
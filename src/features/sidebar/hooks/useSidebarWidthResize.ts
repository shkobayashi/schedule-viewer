// 責務: 一覧幅の境界のドラッグ、キー、ダブルクリックを扱う。
import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { SIDEBAR_WIDTH_KEY_STEP } from "../../settings/model/sidebarWidth";

export function useSidebarWidthResize({
  uiScale,
  sidebarWidth,
  onChange,
  onCommit,
  onReset,
  onNudge,
}: {
  uiScale: number;
  sidebarWidth: number;
  onChange: (unscaled: number) => void;
  onCommit: () => void;
  onReset: () => void;
  onNudge: (delta: number) => void;
}) {
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startWidth: number;
    scale: number;
    moved: boolean;
  } | null>(null);
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    return () => {
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
    };
  }, []);

  const finishDrag = (pointerId: number, target: HTMLDivElement) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== pointerId) return;
    dragRef.current = null;
    setDragging(false);
    document.body.style.cursor = "";
    document.body.style.userSelect = "";
    if (drag.moved) onCommit();
    if (target.hasPointerCapture(pointerId)) {
      target.releasePointerCapture(pointerId);
    }
  };

  const onKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.ctrlKey || event.metaKey) return;
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      onNudge(-SIDEBAR_WIDTH_KEY_STEP);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      onNudge(SIDEBAR_WIDTH_KEY_STEP);
    }
  };

  return {
    dragging,
    onPointerDown: (event: React.PointerEvent<HTMLDivElement>) => {
      if (event.button !== 0) return;
      event.currentTarget.focus({ preventScroll: true });
      event.currentTarget.setPointerCapture(event.pointerId);
      dragRef.current = {
        pointerId: event.pointerId,
        startX: event.clientX,
        startWidth: sidebarWidth,
        scale: uiScale > 0 ? uiScale : 1,
        moved: false,
      };
      setDragging(true);
      document.body.style.cursor = "col-resize";
      document.body.style.userSelect = "none";
    },
    onPointerMove: (event: React.PointerEvent<HTMLDivElement>) => {
      const drag = dragRef.current;
      if (!drag || drag.pointerId !== event.pointerId) return;
      if (Math.abs(event.clientX - drag.startX) > 2) drag.moved = true;
      if (!drag.moved) return;
      onChange(drag.startWidth + (event.clientX - drag.startX) / drag.scale);
    },
    onPointerUp: (event: React.PointerEvent<HTMLDivElement>) =>
      finishDrag(event.pointerId, event.currentTarget),
    onPointerCancel: (event: React.PointerEvent<HTMLDivElement>) =>
      finishDrag(event.pointerId, event.currentTarget),
    onLostPointerCapture: (event: React.PointerEvent<HTMLDivElement>) =>
      finishDrag(event.pointerId, event.currentTarget),
    onDoubleClick: (event: React.MouseEvent<HTMLDivElement>) => {
      event.preventDefault();
      onReset();
    },
    onKeyDown,
  };
}
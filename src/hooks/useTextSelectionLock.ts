import { useEffect } from "react";
import { isTextEntryElement } from "../model/textSelectionLock";

export function useTextSelectionLock() {
  useEffect(() => {
    const onSelectStart = (event: Event) => {
      if (!isTextEntryElement(event.target)) {
        event.preventDefault();
      }
    };

    const onPointerDown = (event: PointerEvent) => {
      if (!isTextEntryElement(event.target)) {
        window.getSelection()?.removeAllRanges();
      }
    };

    const onDragStart = (event: DragEvent) => {
      if (!isTextEntryElement(event.target)) {
        event.preventDefault();
      }
    };

    document.addEventListener("selectstart", onSelectStart, true);
    document.addEventListener("pointerdown", onPointerDown, true);
    document.addEventListener("dragstart", onDragStart, true);

    return () => {
      document.removeEventListener("selectstart", onSelectStart, true);
      document.removeEventListener("pointerdown", onPointerDown, true);
      document.removeEventListener("dragstart", onDragStart, true);
    };
  }, []);
}
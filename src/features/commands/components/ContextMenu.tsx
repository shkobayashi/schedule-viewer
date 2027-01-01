// 責務: 右クリックメニューを描き、項目の選択と閉じる操作を扱う。

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  collectContextMenuObstacles,
  menuShiftForRectWithObstacles,
} from "../../../shared/ui/anchoredMenu";
import { focusMenuEdge, moveMenuFocus } from "../../../shared/ui/menuFocus";
import type { ContextMenuItem } from "../model/contextMenuTypes";

export type { ContextMenuItem } from "../model/contextMenuTypes";

type ContextMenuProps = {
  x: number;
  y: number;
  items: ContextMenuItem[];
  onClose: () => void;
};

type ColorMenuItem = Extract<ContextMenuItem, { type: "color" }>;

function ContextMenuColorInput({ item }: { item: ColorMenuItem }) {
  const [preview, setPreview] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const onChangeRef = useRef(item.onChange);
  onChangeRef.current = item.onChange;

  useEffect(() => {
    setPreview(null);
  }, [item.value]);

  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    const onNativeChange = () => {
      const value = el.value;
      setPreview(null);
      onChangeRef.current(value);
    };
    el.addEventListener("change", onNativeChange);
    return () => el.removeEventListener("change", onNativeChange);
  }, [item.id]);

  return (
    <input
      ref={inputRef}
      type="color"
      value={preview ?? item.value}
      aria-label={item.label}
      onPointerDown={(event) => event.stopPropagation()}
      onClick={(event) => event.stopPropagation()}
      onInput={(event) => setPreview(event.currentTarget.value)}
    />
  );
}

export function ContextMenu({ x, y, items, onClose }: ContextMenuProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [shift, setShift] = useState({ x: 0, y: 0 });
  const itemsKey = items.map((item) => item.id).join("\0");

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const next = menuShiftForRectWithObstacles(
      x,
      y,
      el.offsetWidth,
      el.offsetHeight,
      collectContextMenuObstacles(),
    );
    setShift((prev) =>
      prev.x === next.x && prev.y === next.y ? prev : next,
    );
  }, [x, y, itemsKey]);

  useEffect(() => {
    const onPointerDown = (event: MouseEvent) => {
      if (event.button === 2) return;
      if (ref.current?.contains(event.target as Node)) return;
      onClose();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        onClose();
        return;
      }
      if (!ref.current) return;
      if (
        moveMenuFocus(ref.current, event.key, {
          altKey: event.altKey,
          shiftKey: event.shiftKey,
          ctrlKey: event.ctrlKey,
          metaKey: event.metaKey,
        })
      ) {
        event.preventDefault();
        event.stopPropagation();
      }
    };
    const onDismiss = () => onClose();
    let raf = 0;
    raf = window.requestAnimationFrame(() => {
      if (ref.current) focusMenuEdge(ref.current, "first");
      document.addEventListener("mousedown", onPointerDown);
    });
    document.addEventListener("keydown", onKeyDown);
    window.addEventListener("scroll", onDismiss, true);
    window.addEventListener("wheel", onDismiss, { capture: true });
    return () => {
      window.cancelAnimationFrame(raf);
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("scroll", onDismiss, true);
      window.removeEventListener("wheel", onDismiss, { capture: true });
    };
  }, [onClose]);

  return createPortal(
    <div
      ref={ref}
      className="context-menu"
      role="menu"
      style={{ left: x + shift.x, top: y + shift.y }}
      onContextMenu={(event) => event.preventDefault()}
    >
      {items.map((item) =>
        item.type === "separator" ? (
          <div key={item.id} className="context-menu-sep" role="separator" />
        ) : item.type === "label" ? (
          <div key={item.id} className="context-menu-heading" role="presentation">
            {item.label}
          </div>
        ) : item.type === "color" ? (
          <label
            key={item.id}
            className="context-menu-color"
            data-menu-item-host="true"
          >
            <span className="context-menu-color-label">{item.label}</span>
            <ContextMenuColorInput item={item} />
          </label>
        ) : (
          <button
            key={item.id}
            type="button"
            role={item.checked != null ? "menuitemcheckbox" : "menuitem"}
            aria-checked={item.checked != null ? item.checked : undefined}
            className={item.danger ? "danger" : undefined}
            onClick={() => {
              onClose();
              item.onSelect();
            }}
          >
            <span className="context-menu-label">
              {item.checked != null ? (
                <span className="context-menu-check" aria-hidden="true">
                  {item.checked ? "✓" : ""}
                </span>
              ) : item.icon ? (
                <span className="context-menu-icon" aria-hidden="true">
                  {item.icon}
                </span>
              ) : null}
              <span>{item.label}</span>
            </span>
            {item.shortcut ? (
              <span className="menu-shortcut">{item.shortcut}</span>
            ) : null}
          </button>
        ),
      )}
    </div>,
    document.getElementById("root") ?? document.body,
  );
}

// 責務: 行の左端の握りを描く。
import { useState, type PointerEvent as ReactPointerEvent } from "react";
import { GripVertical } from "lucide-react";

export function RowGrip({
  canReorder,
  label,
  onPointerDown,
}: {
  canReorder: boolean;
  label: string;
  onPointerDown: (event: ReactPointerEvent<HTMLDivElement>) => void;
}) {
  const [hoverGrabCursor, setHoverGrabCursor] = useState(false);
  const showGrabCursor = canReorder || hoverGrabCursor;

  const keepGrabCursor = () => {
    if (canReorder) setHoverGrabCursor(true);
  };

  return (
    <div
      className={`row-grip${showGrabCursor ? " can-reorder" : ""}`}
      role="button"
      tabIndex={-1}
      aria-label={label}
      aria-disabled={!canReorder}
      onPointerEnter={keepGrabCursor}
      onPointerMove={keepGrabCursor}
      onPointerLeave={() => setHoverGrabCursor(false)}
      onPointerDown={(event) => {
        if (event.button !== 0) return;
        event.preventDefault();
        event.stopPropagation();
        onPointerDown(event);
      }}
      onClick={(event) => event.stopPropagation()}
      onDoubleClick={(event) => event.stopPropagation()}
      onContextMenu={(event) => {
        event.preventDefault();
        event.stopPropagation();
      }}
    >
      <GripVertical size={14} strokeWidth={2.25} aria-hidden="true" />
    </div>
  );
}
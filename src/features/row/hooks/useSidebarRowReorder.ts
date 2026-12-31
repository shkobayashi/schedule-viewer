// 責務: 左一覧の握りドラッグによる行の並べ替え開始、プレビュー、確定、取り消しを扱う。

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
} from "react";
import {
  canReorderCategory,
  categoryBand,
  insertIndexForCategoryReorder,
  isContentYInCategoryBand,
  visibleCategorySpans,
} from "../model/categoryOrder";
import {
  canReorderGroup,
  resolveGroupDropTarget,
} from "../model/groupOrder";
import {
  canReorderTaskInOutlineParent,
  resolveTaskDropTargetWithOutline,
} from "../model/outlineTaskOrder";
import { rowInReorderDragBlock } from "../model/reorderDragBlock";
import {
  canReorderTaskInGroup,
  classifyHandleDrag,
  resolveTaskDropTarget,
} from "../model/taskOrder";
import { reorderPointerContentYForDocumentRows } from "../../explain/model/explainOverlayPatterns";
import { viewportYToContentY } from "../../../shared/chart-space/model/chartVerticalMap";
import type {
  Category,
  OutlineRoot,
  ScheduleId,
} from "../../../core/schedule/types";
import type { VisibleRow } from "../../../model/types";

export type SidebarRowDragGhost = {
  kind: "category" | "group" | "task";
  id: ScheduleId;
  top: number;
};

type RowDragState = {
  pointerId: number;
  kind: "category" | "group" | "task";
  id: ScheduleId;
  downEl: HTMLDivElement;
  startX: number;
  startY: number;
  grabOffsetY: number;
  mode: "pending" | "reorder" | "ignore";
  canReorder: boolean;
  lastPreviewKey: string | null;
  detach: () => void;
};

export function useSidebarRowReorder(input: {
  viewportRef: RefObject<HTMLDivElement | null>;
  categories: Category[];
  outline?: OutlineRoot;
  levelCount: number;
  usesOutlineStorage: boolean;
  allowCrossParentTaskMove: boolean;
  rows: VisibleRow[];
  reorderBaseRows: VisibleRow[];
  scrollY: number;
  rowHeight: number;
  canEditDocument: boolean;
  onPreviewTaskReorder: (
    taskId: ScheduleId,
    targetGroupId: ScheduleId,
    insertIndex: number,
  ) => void;
  onCommitTaskReorder: (
    taskId: ScheduleId,
    targetGroupId: ScheduleId,
    insertIndex: number,
  ) => void;
  onPreviewCategoryReorder: (categoryId: ScheduleId, insertIndex: number) => void;
  onCommitCategoryReorder: (categoryId: ScheduleId, insertIndex: number) => void;
  onPreviewGroupReorder: (
    groupId: ScheduleId,
    targetCategoryId: ScheduleId,
    insertIndex: number,
  ) => void;
  onCommitGroupReorder: (
    groupId: ScheduleId,
    targetCategoryId: ScheduleId,
    insertIndex: number,
  ) => void;
  onCancelReorder: () => void;
  onReorderDragActiveChange?: (active: boolean) => void;
}) {
  const {
    viewportRef,
    categories,
    outline,
    levelCount,
    usesOutlineStorage,
    allowCrossParentTaskMove,
    rows,
    reorderBaseRows,
    scrollY,
    rowHeight,
    canEditDocument,
    onPreviewTaskReorder,
    onCommitTaskReorder,
    onPreviewCategoryReorder,
    onCommitCategoryReorder,
    onPreviewGroupReorder,
    onCommitGroupReorder,
    onCancelReorder,
    onReorderDragActiveChange,
  } = input;

  const rowDragRef = useRef<RowDragState | null>(null);
  const [dragGhost, setDragGhost] = useState<SidebarRowDragGhost | null>(null);

  const displayContentYFromPointer = useCallback(
    (clientY: number) => {
      const viewport = viewportRef.current;
      if (!viewport) return 0;
      const box = viewport.getBoundingClientRect();
      const viewportY = clientY - box.top;
      return viewportYToContentY(viewportY, scrollY);
    },
    [scrollY, viewportRef],
  );

  const contentYFromPointer = useCallback(
    (clientY: number) =>
      reorderPointerContentYForDocumentRows({
        displayContentY: displayContentYFromPointer(clientY),
        displayRows: rows,
        rowHeight,
      }),
    [displayContentYFromPointer, rowHeight, rows],
  );

  const pointerOnStickyHeader = useCallback((clientX: number, clientY: number) => {
    const el = document.elementFromPoint(clientX, clientY);
    return el?.closest(".sidebar-sticky-clip") != null;
  }, []);

  const resolveReorderInsert = useCallback(
    (
      taskId: ScheduleId,
      clientX: number,
      clientY: number,
    ): { targetGroupId: ScheduleId; insertIndex: number } | null => {
      if (pointerOnStickyHeader(clientX, clientY)) return null;
      const contentY = contentYFromPointer(clientY);
      return resolveTaskDropTargetWithOutline(
        contentY,
        rowHeight,
        taskId,
        categories,
        reorderBaseRows,
        outline,
        levelCount,
        usesOutlineStorage,
        allowCrossParentTaskMove,
        resolveTaskDropTarget,
      );
    },
    [
      allowCrossParentTaskMove,
      categories,
      contentYFromPointer,
      levelCount,
      outline,
      pointerOnStickyHeader,
      reorderBaseRows,
      rowHeight,
      usesOutlineStorage,
    ],
  );

  const resolveCategoryInsert = useCallback(
    (categoryId: ScheduleId, clientX: number, clientY: number): number | null => {
      const spans = visibleCategorySpans(categories, reorderBaseRows, rowHeight);
      if (spans == null) return null;
      const band = categoryBand(spans);
      if (band == null) return null;
      const contentY = contentYFromPointer(clientY);
      if (!isContentYInCategoryBand(contentY, band)) return null;
      if (pointerOnStickyHeader(clientX, clientY)) return null;
      return insertIndexForCategoryReorder(contentY, spans, categoryId);
    },
    [
      categories,
      contentYFromPointer,
      pointerOnStickyHeader,
      reorderBaseRows,
      rowHeight,
    ],
  );

  const resolveGroupInsert = useCallback(
    (
      groupId: ScheduleId,
      clientX: number,
      clientY: number,
    ): { targetCategoryId: ScheduleId; insertIndex: number } | null => {
      if (pointerOnStickyHeader(clientX, clientY)) return null;
      const contentY = contentYFromPointer(clientY);
      return resolveGroupDropTarget(
        contentY,
        rowHeight,
        groupId,
        categories,
        reorderBaseRows,
      );
    },
    [
      categories,
      contentYFromPointer,
      pointerOnStickyHeader,
      reorderBaseRows,
      rowHeight,
    ],
  );

  const reorderAllowed = useCallback(
    (kind: "category" | "group" | "task", id: ScheduleId) => {
      if (!canEditDocument) return false;
      if (kind === "category") {
        return canReorderCategory(categories, id, reorderBaseRows, rowHeight);
      }
      if (kind === "group") {
        return canReorderGroup(categories, id, reorderBaseRows, rowHeight);
      }
      if (usesOutlineStorage && outline != null) {
        return canReorderTaskInOutlineParent(
          outline,
          levelCount,
          id,
          reorderBaseRows,
        );
      }
      return canReorderTaskInGroup(categories, id, reorderBaseRows);
    },
    [
      canEditDocument,
      categories,
      levelCount,
      outline,
      reorderBaseRows,
      rowHeight,
      usesOutlineStorage,
    ],
  );

  const previewRowReorder = useCallback(
    (drag: RowDragState, clientX: number, clientY: number) => {
      if (drag.kind === "task") {
        const target = resolveReorderInsert(drag.id, clientX, clientY);
        if (target == null) return;
        const key = `${target.targetGroupId}:${target.insertIndex}`;
        if (key === drag.lastPreviewKey) return;
        drag.lastPreviewKey = key;
        onPreviewTaskReorder(drag.id, target.targetGroupId, target.insertIndex);
        return;
      }
      if (drag.kind === "category") {
        const insertIndex = resolveCategoryInsert(drag.id, clientX, clientY);
        if (insertIndex == null) return;
        const key = String(insertIndex);
        if (key === drag.lastPreviewKey) return;
        drag.lastPreviewKey = key;
        onPreviewCategoryReorder(drag.id, insertIndex);
        return;
      }
      const target = resolveGroupInsert(drag.id, clientX, clientY);
      if (target == null) return;
      const key = `${target.targetCategoryId}:${target.insertIndex}`;
      if (key === drag.lastPreviewKey) return;
      drag.lastPreviewKey = key;
      onPreviewGroupReorder(drag.id, target.targetCategoryId, target.insertIndex);
    },
    [
      onPreviewCategoryReorder,
      onPreviewGroupReorder,
      onPreviewTaskReorder,
      resolveCategoryInsert,
      resolveGroupInsert,
      resolveReorderInsert,
    ],
  );

  const finishRowDrag = useCallback(
    (pointerId: number, clientX: number, clientY: number, commit: boolean) => {
      const drag = rowDragRef.current;
      if (!drag || drag.pointerId !== pointerId) return;
      const wasReorder = drag.mode === "reorder";
      drag.detach();
      rowDragRef.current = null;
      if (wasReorder) {
        onReorderDragActiveChange?.(false);
      }
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
      setDragGhost(null);
      if (drag.downEl.isConnected && drag.downEl.hasPointerCapture(pointerId)) {
        drag.downEl.releasePointerCapture(pointerId);
      }
      const viewport = viewportRef.current;
      if (viewport?.hasPointerCapture(pointerId)) {
        viewport.releasePointerCapture(pointerId);
      }
      if (drag.mode === "pending") {
        return;
      }
      if (drag.mode !== "reorder") return;
      if (!commit) {
        onCancelReorder();
        return;
      }
      if (drag.kind === "task") {
        const target = resolveReorderInsert(drag.id, clientX, clientY);
        if (target == null) onCancelReorder();
        else onCommitTaskReorder(drag.id, target.targetGroupId, target.insertIndex);
        return;
      }
      if (drag.kind === "category") {
        const insertIndex = resolveCategoryInsert(drag.id, clientX, clientY);
        if (insertIndex == null) onCancelReorder();
        else onCommitCategoryReorder(drag.id, insertIndex);
        return;
      }
      const groupTarget = resolveGroupInsert(drag.id, clientX, clientY);
      if (groupTarget == null) onCancelReorder();
      else {
        onCommitGroupReorder(
          drag.id,
          groupTarget.targetCategoryId,
          groupTarget.insertIndex,
        );
      }
    },
    [
      onCancelReorder,
      onCommitCategoryReorder,
      onCommitGroupReorder,
      onCommitTaskReorder,
      onReorderDragActiveChange,
      resolveCategoryInsert,
      resolveGroupInsert,
      resolveReorderInsert,
      viewportRef,
    ],
  );

  const onRowPointerMove = useCallback(
    (event: { pointerId: number; clientX: number; clientY: number }) => {
      const drag = rowDragRef.current;
      if (!drag || drag.pointerId !== event.pointerId) return;
      const dx = event.clientX - drag.startX;
      const dy = event.clientY - drag.startY;
      if (drag.mode === "pending") {
        const gesture = classifyHandleDrag(dx, dy, drag.canReorder);
        if (gesture === "pending") return;
        drag.mode = gesture;
        if (gesture !== "reorder") return;
        onReorderDragActiveChange?.(true);
        document.body.style.cursor = "grabbing";
        const viewport = viewportRef.current;
        if (viewport != null) {
          try {
            viewport.setPointerCapture(event.pointerId);
          } catch {
            // 握り側の監視が残っていれば、並べ替えは続ける。
          }
        }
      }
      if (drag.mode !== "reorder") return;
      previewRowReorder(drag, event.clientX, event.clientY);
      const viewport = viewportRef.current;
      if (viewport == null) return;
      const raw = event.clientY - viewport.getBoundingClientRect().top - drag.grabOffsetY;
      const maxTop = Math.max(0, viewport.clientHeight - rowHeight);
      const top = Math.round(Math.min(Math.max(0, raw), maxTop));
      setDragGhost((current) => {
        if (
          current != null &&
          current.kind === drag.kind &&
          current.id === drag.id &&
          current.top === top
        ) {
          return current;
        }
        return { kind: drag.kind, id: drag.id, top };
      });
    },
    [
      onReorderDragActiveChange,
      previewRowReorder,
      rowHeight,
      viewportRef,
    ],
  );

  const beginRowDrag = useCallback(
    (
      kind: "category" | "group" | "task",
      id: ScheduleId,
      event: ReactPointerEvent<HTMLDivElement>,
    ) => {
      const viewport = viewportRef.current;
      if (!viewport) return;
      try {
        event.currentTarget.setPointerCapture(event.pointerId);
      } catch {
        // ポインタが既に無効なときは、window の監視だけで続ける。
      }
      document.body.style.userSelect = "none";
      const downEl = event.currentTarget;
      const rowEl = downEl.closest(".sidebar-row");
      const rowTop =
        rowEl instanceof HTMLElement ? rowEl.getBoundingClientRect().top : event.clientY;
      const onMove = (native: PointerEvent) => {
        onRowPointerMove(native);
      };
      const onGripMove = (native: PointerEvent) => {
        onRowPointerMove(native);
      };
      const onUp = (native: PointerEvent) => {
        rowDragRef.current?.detach();
        finishRowDrag(native.pointerId, native.clientX, native.clientY, true);
      };
      const onCancel = (native: PointerEvent) => {
        rowDragRef.current?.detach();
        finishRowDrag(native.pointerId, 0, 0, false);
      };
      const detach = () => {
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
        window.removeEventListener("pointercancel", onCancel);
        downEl.removeEventListener("pointermove", onGripMove);
      };
      rowDragRef.current = {
        pointerId: event.pointerId,
        kind,
        id,
        downEl,
        startX: event.clientX,
        startY: event.clientY,
        grabOffsetY: event.clientY - rowTop,
        mode: "pending",
        canReorder: reorderAllowed(kind, id),
        lastPreviewKey: null,
        detach,
      };
      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp);
      window.addEventListener("pointercancel", onCancel);
      downEl.addEventListener("pointermove", onGripMove);
    },
    [finishRowDrag, onRowPointerMove, reorderAllowed, viewportRef],
  );

  const isRowHiddenByDragGhost = useCallback(
    (row: VisibleRow) => {
      if (dragGhost == null) return false;
      return rowInReorderDragBlock(row, rows, dragGhost.kind, dragGhost.id);
    },
    [dragGhost, rows],
  );

  const onViewportLostPointerCapture = useCallback(
    (pointerId: number) => {
      if (rowDragRef.current?.mode === "reorder") return;
      rowDragRef.current?.detach();
      finishRowDrag(pointerId, 0, 0, false);
    },
    [finishRowDrag],
  );

  useEffect(() => {
    return () => {
      rowDragRef.current?.detach();
      rowDragRef.current = null;
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
    };
  }, []);

  return {
    beginRowDrag,
    reorderAllowed,
    dragGhost,
    isRowHiddenByDragGhost,
    onViewportLostPointerCapture,
  };
}
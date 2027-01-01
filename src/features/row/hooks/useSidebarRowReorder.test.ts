/** @vitest-environment jsdom */
import { act, renderHook } from "@testing-library/react";
import {
  createRef,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
} from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { computeVisibleRows } from "../model/rows";
import { useSidebarRowReorder } from "./useSidebarRowReorder";
import type {
  Category,
  Task,
} from "../../../core/schedule/types";
import type { ScheduleFilters } from "../../filter/model/scheduleFilters";

const ROW_HEIGHT = 32;
const SCROLL_Y = 64;
const VIEWPORT_TOP = 100;
const VIEWPORT_HEIGHT = 400;
const POINTER_ID = 7;

const CAT = "00000000-0000-4000-8000-000000000001";
const GRP = "00000000-0000-4000-8000-000000000002";
const CAT_A = "00000000-0000-4000-8000-000000000001";
const CAT_B = "00000000-0000-4000-8000-000000000002";
const CAT_C = "00000000-0000-4000-8000-000000000003";
const GRP_A = "00000000-0000-4000-8000-000000000011";
const GRP_B = "00000000-0000-4000-8000-000000000012";
const GRP_C = "00000000-0000-4000-8000-000000000013";
const TASK_A = "00000000-0000-4000-8000-00000000000a";
const TASK_B = "00000000-0000-4000-8000-00000000000b";
const TASK_C = "00000000-0000-4000-8000-00000000000c";

const filters: ScheduleFilters = {
  assignee: "all",
  status: "all",
  confidence: "all",
  overdue: "all",
  relation: "all",
  milestone: "all",
  tags: [],
  search: "",
  noteSearch: "",
};

function task(id: string, name: string): Task {
  return {
    id,
    name,
    start: "2026-04-01",
    end: "2026-04-05",
    assigneeIds: [],
    status: "not-started",
    progress: 0,
    confidence: "committed",
    predecessors: [],
    milestoneId: null,
  };
}

function singleGroupCategories(): Category[] {
  return [
    {
      id: CAT,
      name: "設計",
      groups: [
        {
          id: GRP,
          name: "上流",
          tasks: [task(TASK_A, "A"), task(TASK_B, "B"), task(TASK_C, "C")],
        },
      ],
    },
  ];
}

function threeCategorySample(): Category[] {
  return [
    {
      id: CAT_A,
      name: "企画",
      groups: [{ id: GRP_A, name: "グループ", tasks: [task(TASK_A, "A")] }],
    },
    {
      id: CAT_B,
      name: "設計",
      groups: [{ id: GRP_B, name: "グループ", tasks: [task(TASK_B, "B")] }],
    },
    {
      id: CAT_C,
      name: "実装",
      groups: [{ id: GRP_C, name: "グループ", tasks: [task(TASK_C, "C")] }],
    },
  ];
}

function clientYForContentY(contentY: number): number {
  return VIEWPORT_TOP + (contentY - SCROLL_Y);
}

function dispatchPointerMove(clientX: number, clientY: number) {
  act(() => {
    window.dispatchEvent(
      new PointerEvent("pointermove", {
        pointerId: POINTER_ID,
        clientX,
        clientY,
        bubbles: true,
      }),
    );
  });
}

function dispatchPointerUp(clientX: number, clientY: number) {
  act(() => {
    window.dispatchEvent(
      new PointerEvent("pointerup", {
        pointerId: POINTER_ID,
        clientX,
        clientY,
        bubbles: true,
      }),
    );
  });
}

type HookCallbacks = {
  onPreviewTaskReorder: ReturnType<typeof vi.fn>;
  onCommitTaskReorder: ReturnType<typeof vi.fn>;
  onPreviewCategoryReorder: ReturnType<typeof vi.fn>;
  onCommitCategoryReorder: ReturnType<typeof vi.fn>;
  onPreviewGroupReorder: ReturnType<typeof vi.fn>;
  onCommitGroupReorder: ReturnType<typeof vi.fn>;
  onCancelReorder: ReturnType<typeof vi.fn>;
};

function mountReorderHook(input: {
  categories: Category[];
  viewportRef: RefObject<HTMLDivElement | null>;
}) {
  const rows = computeVisibleRows(
    input.categories,
    filters,
    new Set(),
    "2026-04-01",
    null,
    ROW_HEIGHT,
  );
  const onPreviewTaskReorder = vi.fn();
  const onCommitTaskReorder = vi.fn();
  const onPreviewCategoryReorder = vi.fn();
  const onCommitCategoryReorder = vi.fn();
  const onPreviewGroupReorder = vi.fn();
  const onCommitGroupReorder = vi.fn();
  const onCancelReorder = vi.fn();
  const { result } = renderHook(() =>
    useSidebarRowReorder({
      viewportRef: input.viewportRef,
      categories: input.categories,
      levelCount: 1,
      usesOutlineStorage: false,
      allowCrossParentTaskMove: false,
      rows,
      reorderBaseRows: rows,
      scrollY: SCROLL_Y,
      rowHeight: ROW_HEIGHT,
      canEditDocument: true,
      onPreviewTaskReorder,
      onCommitTaskReorder,
      onPreviewCategoryReorder,
      onCommitCategoryReorder,
      onPreviewGroupReorder,
      onCommitGroupReorder,
      onCancelReorder,
    }),
  );
  return {
    result,
    rows,
    callbacks: {
      onPreviewTaskReorder,
      onCommitTaskReorder,
      onPreviewCategoryReorder,
      onCommitCategoryReorder,
      onPreviewGroupReorder,
      onCommitGroupReorder,
      onCancelReorder,
    } satisfies HookCallbacks,
  };
}

function createGripHarness(rowTop: number) {
  const viewportRef = createRef<HTMLDivElement | null>();
  const viewport = document.createElement("div");
  viewport.style.height = `${VIEWPORT_HEIGHT}px`;
  Object.defineProperty(viewport, "clientHeight", {
    configurable: true,
    value: VIEWPORT_HEIGHT,
  });
  vi.spyOn(viewport, "getBoundingClientRect").mockReturnValue({
    x: 0,
    y: VIEWPORT_TOP,
    top: VIEWPORT_TOP,
    left: 0,
    right: 320,
    bottom: VIEWPORT_TOP + VIEWPORT_HEIGHT,
    width: 320,
    height: VIEWPORT_HEIGHT,
    toJSON: () => ({}),
  });
  viewport.setPointerCapture = vi.fn();
  viewport.hasPointerCapture = vi.fn(() => false);
  viewport.releasePointerCapture = vi.fn();
  document.body.appendChild(viewport);
  viewportRef.current = viewport;

  const row = document.createElement("div");
  row.className = "sidebar-row";
  vi.spyOn(row, "getBoundingClientRect").mockReturnValue({
    x: 0,
    y: rowTop,
    top: rowTop,
    left: 0,
    right: 320,
    bottom: rowTop + ROW_HEIGHT,
    width: 320,
    height: ROW_HEIGHT,
    toJSON: () => ({}),
  });
  const grip = document.createElement("div");
  grip.setPointerCapture = vi.fn();
  grip.hasPointerCapture = vi.fn(() => true);
  grip.releasePointerCapture = vi.fn();
  row.appendChild(grip);
  viewport.appendChild(row);

  return { viewportRef, grip, viewport, row, cleanup: () => viewport.remove() };
}

function beginGripDrag(
  result: ReturnType<typeof mountReorderHook>["result"],
  grip: HTMLDivElement,
  kind: "category" | "group" | "task",
  id: string,
  clientX: number,
  clientY: number,
) {
  act(() => {
    result.current.beginRowDrag(kind, id, {
      pointerId: POINTER_ID,
      clientX,
      clientY,
      currentTarget: grip,
    } as unknown as ReactPointerEvent<HTMLDivElement>);
  });
}

describe("useSidebarRowReorder", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    document.body.innerHTML = "";
    const plainHitTarget = document.createElement("span");
    document.elementFromPoint = vi.fn(() => plainHitTarget);
  });

  // feature: EDIT-15
  it("converts pointer content Y with viewportYToContentY", () => {
    // viewport top 100, scrollY 64, rowHeight 32, pointer clientY 180 → content Y 144
    const categories = singleGroupCategories();
    const { viewportRef, grip, cleanup } = createGripHarness(
      clientYForContentY(64),
    );
    const { result, callbacks } = mountReorderHook({ categories, viewportRef });
    try {
      const downY = clientYForContentY(64) + 8;
      beginGripDrag(result, grip, "task", TASK_A, 40, downY);
      dispatchPointerMove(40, 180);
      expect(callbacks.onPreviewTaskReorder).toHaveBeenCalledWith(TASK_A, GRP, 2);
    } finally {
      cleanup();
    }
  });

  // feature: EDIT-15, EDIT-16, EDIT-17
  // spec: EDIT-15-THRESHOLD-3PX
  it("starts reorder only after the pointer moves more than 3px", () => {
    const categories = singleGroupCategories();
    const { viewportRef, grip, cleanup } = createGripHarness(
      clientYForContentY(64),
    );
    const { result, callbacks } = mountReorderHook({ categories, viewportRef });
    try {
      const downY = clientYForContentY(64) + 8;
      beginGripDrag(result, grip, "task", TASK_A, 40, downY);
      dispatchPointerMove(44, downY);
      expect(callbacks.onPreviewTaskReorder).toHaveBeenCalledWith(TASK_A, GRP, 0);

      act(() => {
        window.dispatchEvent(
          new PointerEvent("pointercancel", {
            pointerId: POINTER_ID,
            bubbles: true,
          }),
        );
      });
      callbacks.onPreviewTaskReorder.mockClear();
      callbacks.onCommitTaskReorder.mockClear();
      callbacks.onCancelReorder.mockClear();

      beginGripDrag(result, grip, "task", TASK_A, 40, downY);
      dispatchPointerMove(43, downY);
      expect(callbacks.onPreviewTaskReorder).not.toHaveBeenCalled();
      dispatchPointerUp(43, downY);
      expect(callbacks.onCommitTaskReorder).not.toHaveBeenCalled();
      expect(callbacks.onCancelReorder).not.toHaveBeenCalled();
    } finally {
      cleanup();
    }
  });

  // feature: EDIT-16
  it("returns null insert when the pointer is on a sticky header", () => {
    const categories = threeCategorySample();
    const clientX = 48;
    const clientY = clientYForContentY(100);
    const { viewportRef, grip, cleanup } = createGripHarness(clientYForContentY(96));
    const { result, callbacks } = mountReorderHook({ categories, viewportRef });
    const plain = document.createElement("span");
    const stickyChild = document.createElement("span");
    const stickyClip = document.createElement("div");
    stickyClip.className = "sidebar-sticky-clip";
    stickyClip.appendChild(stickyChild);
    document.body.appendChild(stickyClip);

    try {
      vi.mocked(document.elementFromPoint).mockReturnValue(plain);
      beginGripDrag(result, grip, "category", CAT_B, clientX, clientY - 4);
      dispatchPointerMove(clientX, clientY);
      expect(callbacks.onPreviewCategoryReorder).toHaveBeenCalledWith(CAT_B, 1);
      expect(callbacks.onCommitCategoryReorder).not.toHaveBeenCalled();

      act(() => {
        window.dispatchEvent(
          new PointerEvent("pointercancel", {
            pointerId: POINTER_ID,
            bubbles: true,
          }),
        );
      });
      callbacks.onPreviewCategoryReorder.mockClear();
      callbacks.onCommitCategoryReorder.mockClear();
      callbacks.onCancelReorder.mockClear();

      vi.mocked(document.elementFromPoint).mockReturnValue(stickyChild);
      beginGripDrag(result, grip, "category", CAT_B, clientX, clientY - 4);
      dispatchPointerMove(clientX, clientY);
      expect(callbacks.onPreviewCategoryReorder).not.toHaveBeenCalled();
      dispatchPointerUp(clientX, clientY);
      expect(callbacks.onCommitCategoryReorder).not.toHaveBeenCalled();
      expect(callbacks.onCancelReorder).toHaveBeenCalledTimes(1);
    } finally {
      cleanup();
    }
  });

  // feature: EDIT-15
  it("does not cancel an in-progress reorder on viewport lostpointercapture", () => {
    const categories = singleGroupCategories();
    const { viewportRef, grip, cleanup } = createGripHarness(
      clientYForContentY(64),
    );
    const { result, callbacks } = mountReorderHook({ categories, viewportRef });
    try {
      const downY = clientYForContentY(64) + 8;
      beginGripDrag(result, grip, "task", TASK_A, 40, downY);
      dispatchPointerMove(40, 180);
      expect(callbacks.onPreviewTaskReorder).toHaveBeenCalledWith(TASK_A, GRP, 2);
      expect(callbacks.onCancelReorder).not.toHaveBeenCalled();

      act(() => {
        result.current.onViewportLostPointerCapture(POINTER_ID);
      });
      expect(callbacks.onCancelReorder).not.toHaveBeenCalled();
      expect(result.current.dragGhost).not.toBeNull();

      dispatchPointerMove(40, 148);
      expect(callbacks.onPreviewTaskReorder).toHaveBeenLastCalledWith(TASK_A, GRP, 1);

      dispatchPointerUp(40, 148);
      expect(callbacks.onCancelReorder).not.toHaveBeenCalled();
      expect(callbacks.onCommitTaskReorder).toHaveBeenCalledWith(TASK_A, GRP, 1);
    } finally {
      cleanup();
    }
  });
});
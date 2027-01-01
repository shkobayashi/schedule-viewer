/** @vitest-environment jsdom */
import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { SAMPLE_CATEGORY_IDS, SAMPLE_GROUP_IDS, SAMPLE_TASK_IDS } from "../../../sample/ids";
import { useRowReorderPreview } from "./useRowReorderPreview";

describe("useRowReorderPreview", () => {
  // feature: EDIT-15, EDIT-16, EDIT-17
  it("stores task, category, and group previews, and clears them", () => {
    const { result } = renderHook(() => useRowReorderPreview({}));
    act(() => {
      result.current.previewTaskReorder(SAMPLE_TASK_IDS.t01, SAMPLE_GROUP_IDS.asIs, 1);
    });
    expect(result.current.reorderPreview).toEqual({
      kind: "task",
      taskId: SAMPLE_TASK_IDS.t01,
      targetGroupId: SAMPLE_GROUP_IDS.asIs,
      insertIndex: 1,
    });
    act(() => {
      result.current.previewCategoryReorder(SAMPLE_CATEGORY_IDS.requirements, 2);
    });
    expect(result.current.reorderPreview?.kind).toBe("category");
    act(() => {
      result.current.previewGroupReorder(
        SAMPLE_GROUP_IDS.asIs,
        SAMPLE_CATEGORY_IDS.requirements,
        1,
      );
    });
    expect(result.current.reorderPreview?.kind).toBe("group");
    act(() => {
      result.current.cancelReorder();
    });
    expect(result.current.reorderPreview).toBeNull();
  });

  // feature: EDIT-15
  it("ignores a preview while document edits are blocked", () => {
    const blocked = { current: true };
    const { result } = renderHook(() =>
      useRowReorderPreview({ blockDocumentEditsRef: blocked }),
    );
    act(() => {
      result.current.previewTaskReorder(SAMPLE_TASK_IDS.t01, SAMPLE_GROUP_IDS.asIs, 1);
    });
    expect(result.current.reorderPreview).toBeNull();
  });
});

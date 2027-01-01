/** @vitest-environment jsdom */
import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { useScheduleBubbleSelection } from "./useScheduleBubbleSelection";

describe("useScheduleBubbleSelection", () => {
  it("starts empty and can select one bubble", () => {
    const { result } = renderHook(() => useScheduleBubbleSelection());
    expect(result.current.selectedBubbleIds).toEqual([]);

    act(() => {
      result.current.setSelectedBubbleId("bubble-1");
    });
    expect(result.current.selectedBubbleIds).toEqual(["bubble-1"]);
  });

  it("clears the selection when the id is null", () => {
    const { result } = renderHook(() => useScheduleBubbleSelection());
    act(() => {
      result.current.setSelectedBubbleIds(["bubble-1", "bubble-2"]);
      result.current.setSelectedBubbleId(null);
    });
    expect(result.current.selectedBubbleIds).toEqual([]);
  });
});

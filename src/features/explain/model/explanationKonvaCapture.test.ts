import { describe, expect, it, vi } from "vitest";
import {
  hideExplanationKonvaLayersForCapture,
  registerExplanationKonvaCapture,
} from "./explanationKonvaCapture";

describe("hideExplanationKonvaLayersForCapture", () => {
  it("restores only layers hidden at capture start", () => {
    const first = { hide: vi.fn(), show: vi.fn() };
    const second = { hide: vi.fn(), show: vi.fn() };
    registerExplanationKonvaCapture(first);
    registerExplanationKonvaCapture(second);
    const restore = hideExplanationKonvaLayersForCapture();
    expect(first.hide).toHaveBeenCalled();
    expect(second.hide).toHaveBeenCalled();
    const third = { hide: vi.fn(), show: vi.fn() };
    registerExplanationKonvaCapture(third);
    restore();
    expect(first.show).toHaveBeenCalled();
    expect(second.show).toHaveBeenCalled();
    expect(third.show).not.toHaveBeenCalled();
  });

  // feature: MCP-01
  it("stops hiding a layer after unregister and still hides a registered layer", () => {
    const kept = { hide: vi.fn(), show: vi.fn() };
    const removed = { hide: vi.fn(), show: vi.fn() };
    const unregisterKept = registerExplanationKonvaCapture(kept);
    const unregisterRemoved = registerExplanationKonvaCapture(removed);
    unregisterRemoved();
    const restore = hideExplanationKonvaLayersForCapture();
    expect(kept.hide).toHaveBeenCalledTimes(1);
    expect(removed.hide).not.toHaveBeenCalled();
    restore();
    expect(kept.show).toHaveBeenCalledTimes(1);
    expect(removed.show).not.toHaveBeenCalled();
    unregisterKept();
  });
});

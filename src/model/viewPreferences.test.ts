import { afterEach, describe, expect, it, vi } from "vitest";
import {
  BUBBLE_BORDER_WIDTH_LS_KEY,
  parseSidebarColumns,
  readBubbleBorderWidth,
  writeBubbleBorderWidth,
} from "./viewPreferences";

vi.mock("@tauri-apps/api/core", () => ({
  isTauri: () => false,
}));

const memory = new Map<string, string>();

function installLocalStorage() {
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => memory.get(key) ?? null,
    setItem: (key: string, value: string) => {
      memory.set(key, value);
    },
    removeItem: (key: string) => {
      memory.delete(key);
    },
  });
}

afterEach(() => {
  memory.clear();
  vi.unstubAllGlobals();
});

describe("parseSidebarColumns", () => {
  it("treats a missing status key as off", () => {
    expect(
      parseSidebarColumns(
        JSON.stringify({ start: true, end: false, duration: false, progress: false }),
      ).status,
    ).toBe(false);
  });

  it("reads status when explicitly true", () => {
    expect(
      parseSidebarColumns(
        JSON.stringify({
          start: false,
          end: false,
          duration: false,
          progress: false,
          status: true,
        }),
      ).status,
    ).toBe(true);
  });
});

describe("bubble border width preference", () => {
  it("stores the bubble border width in localStorage", () => {
    installLocalStorage();
    writeBubbleBorderWidth("thin");
    expect(memory.get(BUBBLE_BORDER_WIDTH_LS_KEY)).toBe("thin");
    expect(readBubbleBorderWidth()).toBe("thin");
    writeBubbleBorderWidth("normal");
    expect(readBubbleBorderWidth()).toBe("normal");
  });
});

import { afterEach, describe, expect, it, vi } from "vitest";
import {
  SIDEBAR_WIDTH_DEFAULT,
  SIDEBAR_WIDTH_LS_KEY,
} from "../model/sidebarWidth";
import { readSidebarWidth, writeSidebarWidth } from "./sidebarWidth";
import {
  resetDesktopWindowDisplayCacheForTests,
  setDesktopWindowDisplayCache,
} from "../../window/model/windowDisplayDesktopBridge";
import { DEFAULT_WINDOW_DISPLAY_STATE } from "../../window/model/windowDisplayTypes";

const tauriEnv = vi.hoisted(() => ({ desktop: false }));

vi.mock("@tauri-apps/api/core", () => ({
  isTauri: () => tauriEnv.desktop,
  invoke: vi.fn(),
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
  tauriEnv.desktop = false;
  memory.clear();
  resetDesktopWindowDisplayCacheForTests();
  vi.unstubAllGlobals();
});

describe("sidebar width persistence", () => {
  // feature: NAV-06
  it("stores a custom width and clears the key at the default", () => {
    installLocalStorage();
    writeSidebarWidth(240);
    expect(memory.get(SIDEBAR_WIDTH_LS_KEY)).toBe("240");
    expect(readSidebarWidth()).toBe(240);
    writeSidebarWidth(SIDEBAR_WIDTH_DEFAULT);
    expect(memory.has(SIDEBAR_WIDTH_LS_KEY)).toBe(false);
    expect(readSidebarWidth()).toBe(SIDEBAR_WIDTH_DEFAULT);
  });

  // feature: NAV-06
  it("ignores localStorage failures", () => {
    vi.stubGlobal("localStorage", {
      getItem: () => {
        throw new Error("nope");
      },
      setItem: () => {
        throw new Error("nope");
      },
      removeItem: () => {
        throw new Error("nope");
      },
    });
    expect(readSidebarWidth()).toBe(SIDEBAR_WIDTH_DEFAULT);
    expect(() => writeSidebarWidth(240)).not.toThrow();
  });
});

describe("per-window sidebar width", () => {
  it("reads 240 on one entry and 260 default on another without migration snapshot", () => {
    installLocalStorage();
    memory.set(SIDEBAR_WIDTH_LS_KEY, "190");
    tauriEnv.desktop = true;
    setDesktopWindowDisplayCache({
      ...DEFAULT_WINDOW_DISPLAY_STATE,
      sidebarWidth: 240,
    });
    expect(readSidebarWidth()).toBe(240);
    resetDesktopWindowDisplayCacheForTests();
    setDesktopWindowDisplayCache({
      ...DEFAULT_WINDOW_DISPLAY_STATE,
    });
    memory.set(SIDEBAR_WIDTH_LS_KEY, "240");
    expect(readSidebarWidth()).toBe(260);
  });
});

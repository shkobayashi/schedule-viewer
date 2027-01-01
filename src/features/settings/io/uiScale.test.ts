import { afterEach, describe, expect, it, vi } from "vitest";
import { DISPLAY_SCALE_LS_KEY } from "../model/uiScale";
import {
  readDisplayScalePreference,
  writeDisplayScalePreference,
} from "./uiScale";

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

describe("display scale persistence", () => {
  // feature: SET-01
  it("stores fixed ratios and persists auto", () => {
    installLocalStorage();
    writeDisplayScalePreference(1.25);
    expect(memory.get(DISPLAY_SCALE_LS_KEY)).toBe("1.25");
    expect(readDisplayScalePreference()).toBe(1.25);
    writeDisplayScalePreference("auto");
    expect(memory.get(DISPLAY_SCALE_LS_KEY)).toBe("auto");
    expect(readDisplayScalePreference()).toBe("auto");
  });
});

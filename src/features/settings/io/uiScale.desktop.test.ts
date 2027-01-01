/** @vitest-environment jsdom */
import { afterEach, describe, expect, it, vi } from "vitest";
import { SETTINGS_REVISION_KEY } from "../../../model/sharedSettingsRevision";
import {
  resetDesktopWindowDisplayCacheForTests,
  setDesktopWindowDisplayCache,
} from "../../window/model/windowDisplayDesktopBridge";
import { DEFAULT_WINDOW_DISPLAY_STATE } from "../../window/model/windowDisplayTypes";
import { writeDisplayScalePreference } from "./uiScale";

vi.mock("@tauri-apps/api/core", () => ({
  isTauri: () => true,
}));

describe("desktop display scale persistence", () => {
  afterEach(() => {
    resetDesktopWindowDisplayCacheForTests();
    localStorage.clear();
  });

  it("does not bump settings-revision when persisting display scale", () => {
    setDesktopWindowDisplayCache(DEFAULT_WINDOW_DISPLAY_STATE);
    writeDisplayScalePreference(1.5);
    expect(localStorage.getItem(SETTINGS_REVISION_KEY)).toBeNull();
  });
});

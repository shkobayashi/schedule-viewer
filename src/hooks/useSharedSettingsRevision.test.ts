/** @vitest-environment jsdom */
import { renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AUTO_UPDATE_LS_KEY } from "../model/autoUpdate";
import { COLOR_SCHEME_LS_KEY } from "../model/colorScheme";
import {
  SETTINGS_REVISION_KEY,
  SHARED_SETTINGS_REVISION_EVENT,
} from "../model/sharedSettingsRevision";
import { DISPLAY_SCALE_LS_KEY } from "../model/uiScale";
import {
  ROW_DENSITY_LS_KEY,
  SHOW_LIGHTNING_LS_KEY,
  SIDEBAR_COLUMNS_LS_KEY,
} from "../model/viewPreferences";
import { SIDEBAR_WIDTH_LS_KEY } from "../model/sidebarWidth";
import {
  EXCEL_EXPORT_COLUMNS_LS_KEY,
  EXCEL_EXPORT_FIELD_COLUMNS_LS_KEY,
} from "../model/excelExportColumns";
import { SHARED_STORAGE_KEYS, useSharedSettingsRevision } from "./useSharedSettingsRevision";

type RevisionHandler = (key: string | null) => void;
let revisionEventHandler: RevisionHandler | undefined;

vi.mock("@tauri-apps/api/core", () => ({
  isTauri: () => true,
}));

vi.mock("@tauri-apps/api/event", () => ({
  listen: vi.fn(
    (_event: string, handler: (event: { payload: { key: string } }) => void) => {
      revisionEventHandler = (key) => handler({ payload: { key: key ?? SETTINGS_REVISION_KEY } });
      return Promise.resolve(() => {
        revisionEventHandler = undefined;
      });
    },
  ),
}));

describe("useSharedSettingsRevision", () => {
  beforeEach(() => {
    revisionEventHandler = undefined;
    localStorage.clear();
  });

  it("refreshes on Tauri shared-settings-revision events, not same-window storage writes", () => {
    const onRevision = vi.fn();
    renderHook(() => useSharedSettingsRevision(onRevision));

    localStorage.setItem(SETTINGS_REVISION_KEY, "1");
    expect(onRevision).not.toHaveBeenCalled();

    expect(revisionEventHandler).toBeDefined();
    revisionEventHandler?.(SETTINGS_REVISION_KEY);
    expect(onRevision).toHaveBeenCalledWith(SETTINGS_REVISION_KEY);
  });

  it("listens for the shared-settings-revision event name", async () => {
    const { listen } = await import("@tauri-apps/api/event");
    renderHook(() => useSharedSettingsRevision(() => undefined));
    expect(listen).toHaveBeenCalledWith(
      SHARED_SETTINGS_REVISION_EVENT,
      expect.any(Function),
    );
  });
});

describe("SHARED_STORAGE_KEYS", () => {
  it("keeps app-scope keys only", () => {
    expect(SHARED_STORAGE_KEYS.has(COLOR_SCHEME_LS_KEY)).toBe(true);
    expect(SHARED_STORAGE_KEYS.has(AUTO_UPDATE_LS_KEY)).toBe(true);
    expect(SHARED_STORAGE_KEYS.has(SETTINGS_REVISION_KEY)).toBe(true);
    expect(SHARED_STORAGE_KEYS.has(DISPLAY_SCALE_LS_KEY)).toBe(false);
    expect(SHARED_STORAGE_KEYS.has(SIDEBAR_WIDTH_LS_KEY)).toBe(false);
    expect(SHARED_STORAGE_KEYS.has(ROW_DENSITY_LS_KEY)).toBe(false);
    expect(SHARED_STORAGE_KEYS.has(SHOW_LIGHTNING_LS_KEY)).toBe(false);
    expect(SHARED_STORAGE_KEYS.has(SIDEBAR_COLUMNS_LS_KEY)).toBe(false);
    expect(EXCEL_EXPORT_COLUMNS_LS_KEY).toBeTruthy();
    expect(SHARED_STORAGE_KEYS.has(EXCEL_EXPORT_COLUMNS_LS_KEY)).toBe(false);
    expect(SHARED_STORAGE_KEYS.has(EXCEL_EXPORT_FIELD_COLUMNS_LS_KEY)).toBe(false);
  });
});
/** @vitest-environment jsdom */
import { renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AUTO_UPDATE_LS_KEY } from "../features/app-update/model/autoUpdate";
import { COLOR_SCHEME_LS_KEY } from "../features/settings/model/colorScheme";
import {
  SETTINGS_REVISION_KEY,
  SHARED_SETTINGS_REVISION_EVENT,
  type SharedSettingsRevisionPayload,
} from "../features/settings/model/sharedSettingsRevision";
import { DISPLAY_SCALE_LS_KEY } from "../features/settings/model/uiScale";
import {
  ROW_DENSITY_LS_KEY,
  SHOW_LIGHTNING_LS_KEY,
  SIDEBAR_COLUMNS_LS_KEY,
} from "../features/settings/model/viewPreferences";
import { SIDEBAR_WIDTH_LS_KEY } from "../features/settings/model/sidebarWidth";
import {
  EXCEL_EXPORT_COLUMNS_LS_KEY,
  EXCEL_EXPORT_FIELD_COLUMNS_LS_KEY,
} from "../features/export/model/excelExportColumns";
import { SHARED_STORAGE_KEYS, useSharedSettingsRevision } from "./useSharedSettingsRevision";

const { emitMock, setSharedSettingsListenHandler, getSharedSettingsListenHandler } = vi.hoisted(
  () => {
    const emitMock = vi.fn(() => Promise.resolve());
    let sharedSettingsListenHandler:
      | ((event: { payload: SharedSettingsRevisionPayload }) => void)
      | undefined;
    return {
      emitMock,
      setSharedSettingsListenHandler: (
        handler: ((event: { payload: SharedSettingsRevisionPayload }) => void) | undefined,
      ) => {
        sharedSettingsListenHandler = handler;
      },
      getSharedSettingsListenHandler: () => sharedSettingsListenHandler,
    };
  },
);

vi.mock("@tauri-apps/api/core", () => ({
  isTauri: () => true,
}));

vi.mock("@tauri-apps/api/window", () => ({
  getCurrentWindow: () => ({ label: "main" }),
}));

vi.mock("@tauri-apps/api/event", () => ({
  emit: emitMock,
  listen: vi.fn(
    (
      _event: string,
      handler: (event: { payload: SharedSettingsRevisionPayload }) => void,
    ) => {
      setSharedSettingsListenHandler(handler);
      return Promise.resolve(() => {
        setSharedSettingsListenHandler(undefined);
      });
    },
  ),
}));

const peerRevisionPayload = (revision: string): SharedSettingsRevisionPayload => ({
  key: SETTINGS_REVISION_KEY,
  sourceLabel: "schedule-2",
  revision,
});

describe("useSharedSettingsRevision", () => {
  beforeEach(() => {
    setSharedSettingsListenHandler(undefined);
    emitMock.mockClear();
    localStorage.clear();
    vi.resetModules();
  });

  it("refreshes on peer Tauri shared-settings-revision events, not same-window storage writes", () => {
    const onRevision = vi.fn();
    renderHook(() => useSharedSettingsRevision(onRevision));

    localStorage.setItem(SETTINGS_REVISION_KEY, "1");
    expect(onRevision).not.toHaveBeenCalled();

    expect(getSharedSettingsListenHandler()).toBeDefined();
    getSharedSettingsListenHandler()?.({ payload: peerRevisionPayload("1") });
    expect(onRevision).toHaveBeenCalledWith(SETTINGS_REVISION_KEY);
  });

  it("ignores shared-settings-revision events from the same window label", () => {
    const onRevision = vi.fn();
    renderHook(() => useSharedSettingsRevision(onRevision));

    getSharedSettingsListenHandler()?.({
      payload: {
        key: SETTINGS_REVISION_KEY,
        sourceLabel: "main",
        revision: "1",
      },
    });
    expect(onRevision).not.toHaveBeenCalled();
  });

  it("does not re-emit when handling a peer shared-settings-revision event", async () => {
    const { bumpSharedSettingsRevision } = await import(
      "../features/settings/io/sharedSettingsRevision"
    );
    const onRevision = vi.fn();
    renderHook(() => useSharedSettingsRevision(onRevision));

    bumpSharedSettingsRevision();
    expect(emitMock).toHaveBeenCalledTimes(1);
    emitMock.mockClear();

    getSharedSettingsListenHandler()?.({ payload: peerRevisionPayload("2") });

    expect(onRevision).toHaveBeenCalledWith(SETTINGS_REVISION_KEY);
    expect(emitMock).not.toHaveBeenCalled();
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
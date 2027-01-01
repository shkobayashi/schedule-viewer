/** @vitest-environment jsdom */
import { beforeEach, describe, expect, it, vi } from "vitest";

const emitMock = vi.fn(() => Promise.resolve());

vi.mock("@tauri-apps/api/event", () => ({
  emit: emitMock,
}));

vi.mock("@tauri-apps/api/core", () => ({
  isTauri: () => true,
}));

vi.mock("@tauri-apps/api/window", () => ({
  getCurrentWindow: () => ({ label: "main" }),
}));

describe("bumpSharedSettingsRevision", () => {
  beforeEach(() => {
    emitMock.mockClear();
    localStorage.clear();
  });

  it("emits cross-window revision after localStorage bump", async () => {
    const { bumpSharedSettingsRevision } = await import("./sharedSettingsRevision");
    const { SETTINGS_REVISION_KEY, SHARED_SETTINGS_REVISION_EVENT } = await import(
      "../model/sharedSettingsRevision"
    );

    bumpSharedSettingsRevision();

    const revision = localStorage.getItem(SETTINGS_REVISION_KEY);
    expect(revision).not.toBeNull();
    expect(emitMock).toHaveBeenCalledWith(SHARED_SETTINGS_REVISION_EVENT, {
      key: SETTINGS_REVISION_KEY,
      sourceLabel: "main",
      revision,
    });
  });
});

/** @vitest-environment jsdom */
import { beforeEach, describe, expect, it, vi } from "vitest";

const emitMock = vi.fn((_event: string, _payload?: unknown) => Promise.resolve());

vi.mock("@tauri-apps/api/event", () => ({
  emit: emitMock,
}));

vi.mock("@tauri-apps/api/core", () => ({
  isTauri: () => true,
}));

describe("bumpSharedSettingsRevision", () => {
  beforeEach(() => {
    emitMock.mockClear();
    localStorage.clear();
  });

  it("emits cross-window revision after localStorage bump", async () => {
    const { bumpSharedSettingsRevision, SETTINGS_REVISION_KEY, SHARED_SETTINGS_REVISION_EVENT } =
      await import("./sharedSettingsRevision");

    bumpSharedSettingsRevision();

    expect(localStorage.getItem(SETTINGS_REVISION_KEY)).not.toBeNull();
    expect(emitMock).toHaveBeenCalledWith(SHARED_SETTINGS_REVISION_EVENT, {
      key: SETTINGS_REVISION_KEY,
    });
  });
});
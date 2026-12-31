/** @vitest-environment jsdom */
import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  defaultScheduleFilterViewState,
  serializeScheduleFilterPersistence,
  type ScheduleFilterViewState,
} from "../../features/filter/model/scheduleFilterPersistence";
import {
  SCHEDULE_SCHEMA_VERSION,
  type ScheduleDocument,
  type SpeechBubble,
} from "../../core/schedule/types";
import { useScheduleFilterPersistence } from "./useScheduleFilterPersistence";

const invokeMock = vi.fn();

vi.mock("@tauri-apps/api/core", () => ({
  invoke: (...args: unknown[]) => invokeMock(...args),
}));

vi.mock("@tauri-apps/api/event", () => ({
  listen: async () => () => undefined,
}));

vi.mock("../../model/scheduleFile", () => ({
  isTauri: () => true,
}));

const PATH = "/data/schedule.json";
const FIELDS: never[] = [];

function inProgressView(): ScheduleFilterViewState {
  const view = defaultScheduleFilterViewState();
  view.filters.status = "in-progress";
  return view;
}

function hookOptions(overrides: {
  filterViewSnapshot: string;
  getFilterViewState: () => ScheduleFilterViewState;
}) {
  const persistSuppressedRef = { current: false };
  return {
    options: {
      filePath: PATH,
      filterViewSnapshot: overrides.filterViewSnapshot,
      startupSettled: true,
      memberCatalogSettled: true,
      fieldExtensionCatalogSettled: true,
      pruneContext: {
        categories: [],
        milestones: [],
        milestoneGroups: [],
        fields: FIELDS,
        knownMemberIds: new Set<string>(),
      },
      getFilterViewState: overrides.getFilterViewState,
      setFilterViewState: () => undefined,
      setErrorMessageText: () => undefined,
      filePathRef: { current: PATH },
      persistSuppressedRef,
    },
    persistSuppressedRef,
  };
}

describe("useScheduleFilterPersistence persist suppress generation", () => {
  beforeEach(() => {
    invokeMock.mockReset();
    invokeMock.mockImplementation(async (cmd: string) => {
      if (cmd === "delete_schedule_filter") return;
      if (cmd === "write_schedule_filter") return;
      throw new Error(`unexpected invoke ${cmd}`);
    });
  });

  it("writes the live non-default filter when the snapshot moved during suppress", async () => {
    const defaultView = defaultScheduleFilterViewState();
    const liveView = inProgressView();
    let currentView = defaultView;
    const { options, persistSuppressedRef } = hookOptions({
      filterViewSnapshot: JSON.stringify(defaultView),
      getFilterViewState: () => currentView,
    });

    const { result, rerender } = renderHook(
      ({ snapshot }) =>
        useScheduleFilterPersistence({
          ...options,
          filterViewSnapshot: snapshot,
        }),
      { initialProps: { snapshot: JSON.stringify(defaultView) } },
    );

    act(() => {
      result.current.beginPersistSuppress();
      persistSuppressedRef.current = true;
    });

    currentView = liveView;
    rerender({ snapshot: JSON.stringify(liveView) });

    await act(async () => {
      result.current.endPersistSuppress(defaultView);
      await Promise.resolve();
    });

    expect(invokeMock).toHaveBeenCalledWith(
      "write_schedule_filter",
      expect.objectContaining({
        contents: expect.stringContaining('"status":"in-progress"'),
      }),
    );
    expect(invokeMock).not.toHaveBeenCalledWith(
      "delete_schedule_filter",
      expect.anything(),
    );
  });

  it("deletes the filter file when suppress ends without a snapshot move and restore is default", async () => {
    const defaultView = defaultScheduleFilterViewState();
    const { options, persistSuppressedRef } = hookOptions({
      filterViewSnapshot: JSON.stringify(defaultView),
      getFilterViewState: () => defaultView,
    });

    const { result } = renderHook(() =>
      useScheduleFilterPersistence(options),
    );

    act(() => {
      result.current.beginPersistSuppress();
      persistSuppressedRef.current = true;
    });

    await act(async () => {
      result.current.endPersistSuppress(defaultView);
      await Promise.resolve();
    });

    expect(invokeMock).toHaveBeenCalledWith("delete_schedule_filter", {
      path: PATH,
    });
    expect(invokeMock).not.toHaveBeenCalledWith(
      "write_schedule_filter",
      expect.anything(),
    );
  });
});

describe("useScheduleFilterPersistence restore", () => {
  const bubble = (id: string): SpeechBubble => ({
    id,
    target: { kind: "row", id: "t1" },
    attach: { side: "right" as const, ratio: 0.5 },
    dx: 0,
    dy: 0,
    width: 160,
    text: "keep",
  });

  const emptyDocument = (): ScheduleDocument => ({
    schemaVersion: SCHEDULE_SCHEMA_VERSION,
    title: "",
    categories: [],
    milestones: [],
    milestoneGroups: [],
    bubbles: [bubble("b1")],
  });

  beforeEach(() => {
    invokeMock.mockReset();
    invokeMock.mockImplementation(async (cmd: string) => {
      if (cmd === "read_schedule_filter") {
        const view = defaultScheduleFilterViewState();
        view.collapsedBubbleIds = ["b1", "ghost"];
        return serializeScheduleFilterPersistence(PATH, view);
      }
      if (cmd === "delete_schedule_filter") return;
      if (cmd === "write_schedule_filter") return;
      throw new Error(`unexpected invoke ${cmd}`);
    });
  });

  it("restoreFiltersForPath_prunesStaleCollapsedBubbleIds", async () => {
    const defaultView = defaultScheduleFilterViewState();
    let restored: ScheduleFilterViewState | undefined;
    const { options } = hookOptions({
      filterViewSnapshot: JSON.stringify(defaultView),
      getFilterViewState: () => defaultView,
    });

    const { result } = renderHook(() =>
      useScheduleFilterPersistence({
        ...options,
        setFilterViewState: (state) => {
          restored = state;
        },
      }),
    );

    await act(async () => {
      await result.current.restoreFiltersForPath(PATH, emptyDocument());
    });

    expect(restored?.collapsedBubbleIds).toEqual(["b1"]);
  });

  // feature: SYNC-03, EDIT-24
  it("restores bubblesHidden and keeps collapsed ids", async () => {
    const defaultView = defaultScheduleFilterViewState();
    let restored: ScheduleFilterViewState | undefined;
    invokeMock.mockImplementation(async (cmd: string) => {
      if (cmd === "read_schedule_filter") {
        const view = defaultScheduleFilterViewState();
        view.collapsedBubbleIds = ["b1", "ghost"];
        view.bubblesHidden = true;
        return serializeScheduleFilterPersistence(PATH, view);
      }
      if (cmd === "delete_schedule_filter") return;
      if (cmd === "write_schedule_filter") return;
      throw new Error(`unexpected invoke ${cmd}`);
    });
    const { options } = hookOptions({
      filterViewSnapshot: JSON.stringify(defaultView),
      getFilterViewState: () => defaultView,
    });

    const { result } = renderHook(() =>
      useScheduleFilterPersistence({
        ...options,
        setFilterViewState: (state) => {
          restored = state;
        },
      }),
    );

    await act(async () => {
      await result.current.restoreFiltersForPath(PATH, emptyDocument());
    });

    expect(restored?.bubblesHidden).toBe(true);
    expect(restored?.collapsedBubbleIds).toEqual(["b1"]);
  });
});
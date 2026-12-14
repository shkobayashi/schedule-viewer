/** @vitest-environment jsdom */
import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  DEFAULT_WINDOW_DISPLAY_STATE,
  type WindowDisplayState,
} from "../model/windowDisplayState";
import { useWindowDisplayPersistence } from "./useWindowDisplayPersistence";

const invokeMock = vi.fn();

vi.mock("@tauri-apps/api/core", () => ({
  invoke: (...args: unknown[]) => invokeMock(...args),
}));

vi.mock("../model/scheduleFile", () => ({
  isTauri: () => true,
}));

describe("useWindowDisplayPersistence", () => {
  beforeEach(() => {
    invokeMock.mockReset();
    let storedScale = "1";
    invokeMock.mockImplementation(async (cmd: string, args?: { state?: { displayScale: string } }) => {
      if (cmd === "migrate_window_display") return;
      if (cmd === "read_window_display_state") {
        return {
          displayScale: storedScale,
          rowDensity: "comfortable",
          bubbleBorderWidth: "normal",
          showLightning: true,
          sidebarColumns: {
            start: false,
            end: false,
            duration: false,
            progress: false,
            status: false,
          },
          sidebarWidth: 260,
          excelColumns: DEFAULT_WINDOW_DISPLAY_STATE.excelColumns,
          excelFieldColumns: {},
        };
      }
      if (cmd === "write_window_display_state" && args?.state) {
        storedScale = args.state.displayScale;
        await new Promise((resolve) => setTimeout(resolve, 30));
        return;
      }
      throw new Error(`unexpected invoke ${cmd}`);
    });
  });

  it("hydrates once when the error callback identity changes", async () => {
    const applyCalls: number[] = [];
    let sinkVersion = 0;
    const { rerender } = renderHook(
      ({ sinkVersion: version }) => {
        const applySnapshot = () => {
          applyCalls.push(1);
        };
        return useWindowDisplayPersistence({
          getSnapshot: () => ({
            ...DEFAULT_WINDOW_DISPLAY_STATE,
            displayScale: 1.25,
          }),
          applySnapshot,
          setErrorMessageText: () => {
            void version;
          },
          windowAliveRef: { current: true },
        });
      },
      { initialProps: { sinkVersion: 0 } },
    );

    await waitFor(() => expect(applyCalls).toHaveLength(1));

    sinkVersion += 1;
    rerender({ sinkVersion });
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 50));
    });
    expect(applyCalls.length).toBe(1);
  });

  it("drops a debounced write superseded by path change epoch", async () => {
    let storedScale = "1";
    invokeMock.mockImplementation(async (cmd: string, args?: { state?: { displayScale: string } }) => {
      if (cmd === "migrate_window_display") return;
      if (cmd === "read_window_display_state") {
        return {
          displayScale: storedScale,
          rowDensity: "comfortable",
          bubbleBorderWidth: "normal",
          showLightning: true,
          sidebarColumns: DEFAULT_WINDOW_DISPLAY_STATE.sidebarColumns,
          sidebarWidth: 260,
          excelColumns: DEFAULT_WINDOW_DISPLAY_STATE.excelColumns,
          excelFieldColumns: {},
        };
      }
      if (cmd === "write_window_display_state" && args?.state) {
        storedScale = args.state.displayScale;
        return;
      }
      throw new Error(`unexpected invoke ${cmd}`);
    });

    const windowAliveRef = { current: true };
    const { result } = renderHook(() =>
      useWindowDisplayPersistence({
        getSnapshot: () => ({
          ...DEFAULT_WINDOW_DISPLAY_STATE,
          displayScale: 1.5,
        }),
        applySnapshot: () => {},
        setErrorMessageText: () => {},
        windowAliveRef,
      }),
    );

    await waitFor(() => expect(invokeMock).toHaveBeenCalledWith("read_window_display_state"));

    await act(async () => {
      result.current.schedulePersist();
      await result.current.invalidatePendingWrites();
    });
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 450));
    });

    const writes = invokeMock.mock.calls.filter(
      (call) => call[0] === "write_window_display_state",
    );
    expect(writes).toHaveLength(0);
    expect(storedScale).toBe("1");
  });

  it("persists an edited scale through the write queue", async () => {
    let storedScale = "1";
    invokeMock.mockImplementation(async (cmd: string, args?: { state?: { displayScale: string } }) => {
      if (cmd === "migrate_window_display") return;
      if (cmd === "read_window_display_state") {
        return {
          displayScale: storedScale,
          rowDensity: "comfortable",
          bubbleBorderWidth: "normal",
          showLightning: true,
          sidebarColumns: DEFAULT_WINDOW_DISPLAY_STATE.sidebarColumns,
          sidebarWidth: 260,
          excelColumns: DEFAULT_WINDOW_DISPLAY_STATE.excelColumns,
          excelFieldColumns: {},
        };
      }
      if (cmd === "write_window_display_state" && args?.state) {
        storedScale = args.state.displayScale;
        return;
      }
      throw new Error(`unexpected invoke ${cmd}`);
    });

    const windowAliveRef = { current: true };
    const { result } = renderHook(() =>
      useWindowDisplayPersistence({
        getSnapshot: () => ({
          ...DEFAULT_WINDOW_DISPLAY_STATE,
          displayScale: 2,
        }),
        applySnapshot: () => {},
        setErrorMessageText: () => {},
        windowAliveRef,
      }),
    );

    await waitFor(() => expect(invokeMock).toHaveBeenCalledWith("read_window_display_state"));

    await act(async () => {
      result.current.schedulePersist();
      await new Promise((resolve) => setTimeout(resolve, 450));
    });

  await waitFor(() =>
      expect(
        invokeMock.mock.calls.some(
          (call) =>
            call[0] === "write_window_display_state" &&
            (call[1] as { state: { displayScale: string } }).state.displayScale === "2",
        ),
      ).toBe(true),
    );
    expect(storedScale).toBe("2");
  });

  it("does not persist after a failed read leaves hydration incomplete", async () => {
    invokeMock.mockImplementation(async (cmd: string) => {
      if (cmd === "migrate_window_display") return;
      if (cmd === "read_window_display_state") {
        throw new Error("read failed");
      }
      if (cmd === "write_window_display_state") {
        throw new Error("write should not run");
      }
      throw new Error(`unexpected invoke ${cmd}`);
    });

    const windowAliveRef = { current: true };
    const applyCalls: WindowDisplayState[] = [];
    const { result } = renderHook(() =>
      useWindowDisplayPersistence({
        getSnapshot: () => ({
          ...DEFAULT_WINDOW_DISPLAY_STATE,
          displayScale: 1.5,
        }),
        applySnapshot: (state) => {
          applyCalls.push(state);
        },
        setErrorMessageText: () => {},
        windowAliveRef,
      }),
    );

    await waitFor(() => expect(applyCalls.length).toBe(1));
    expect(applyCalls[0]?.displayScale).toBe(
      DEFAULT_WINDOW_DISPLAY_STATE.displayScale,
    );

    await act(async () => {
      result.current.schedulePersist();
      await new Promise((resolve) => setTimeout(resolve, 450));
    });

    const writes = invokeMock.mock.calls.filter(
      (call) => call[0] === "write_window_display_state",
    );
    expect(writes).toHaveLength(0);
  });
});
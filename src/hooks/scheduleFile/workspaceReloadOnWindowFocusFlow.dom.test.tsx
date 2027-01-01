import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { documentToJsonString } from "../../core/schedule/serialize";
import {
  ScheduleFileFlowHarness,
} from "../../test-support/scheduleFileFlowHarness";
import { createSaveFlowEnv, installDomFlowPrereqs, seedRegressionCatalogs } from "../../test-support/fileSaveFlowTestEnv";
import { FLOW_SCHEDULE_PATH } from "../../test-support/scheduleFileFlowInvoke";
import { loadRegressionSchedule, readRegressionText } from "../../test-support/searchErrorKeysFixtures";

const invoke = vi.hoisted(() => vi.fn());

const reloadWorkspaceFromDiskMock = vi.hoisted(() => vi.fn());

type FocusHandler = (event: { payload: boolean }) => void;
const focusHandlers = vi.hoisted(() => ({
  current: undefined as FocusHandler | undefined,
}));

const WORKSPACE_PATH = "/tmp/regression/workspace.json";

const eventHandlers = vi.hoisted(
  () => new Map<string, (...args: unknown[]) => void>(),
);

vi.mock("@tauri-apps/api/core", () => ({
  isTauri: () => true,
  invoke,
}));

vi.mock("@tauri-apps/api/window", () => ({
  getCurrentWindow: () => ({
    label: "main",
    setFocus: vi.fn(),
    close: vi.fn(),
    onCloseRequested: () => Promise.resolve(() => undefined),
    onFocusChanged: (handler: FocusHandler) => {
      focusHandlers.current = handler;
      return Promise.resolve(() => {
        focusHandlers.current = undefined;
      });
    },
    onDragDropEvent: () => Promise.resolve(() => undefined),
    setTitle: vi.fn().mockResolvedValue(undefined),
  }),
}));

vi.mock("@tauri-apps/api/app", () => ({
  getVersion: async () => "1.4.1",
}));

vi.mock("@tauri-apps/api/event", () => ({
  listen: vi.fn(async (event: string, handler: (...args: unknown[]) => void) => {
    eventHandlers.set(event, handler);
    return () => {
      eventHandlers.delete(event);
    };
  }),
}));

vi.mock("../../features/workspace/io/workspaceLoad", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("../../features/workspace/io/workspaceLoad")>();
  return {
    ...actual,
    reloadWorkspaceFromDisk: (...args: unknown[]) =>
      reloadWorkspaceFromDiskMock(...args),
  };
});

async function windowGainsFocus() {
  const handler = focusHandlers.current;
  if (!handler) {
    throw new Error("onFocusChanged handler was not registered");
  }
  await act(async () => {
    handler({ payload: true });
    await Promise.resolve();
  });
}

async function emitWorkspaceReload(workspacePath: string) {
  const handler = eventHandlers.get("workspace-reload");
  if (!handler) {
    throw new Error("workspace-reload listener was not registered");
  }
  await act(async () => {
    handler({ payload: workspacePath });
    await Promise.resolve();
  });
}

async function resolveStartupInAct(
  flow: ReturnType<typeof createSaveFlowEnv>,
  read?: Parameters<ReturnType<typeof createSaveFlowEnv>["resolveStartup"]>[0],
) {
  await act(async () => {
    flow.resolveStartup(read);
  });
}

describe("workspace reload on window focus", () => {
  beforeEach(() => {
    installDomFlowPrereqs();
    seedRegressionCatalogs(readRegressionText);
    invoke.mockReset();
    reloadWorkspaceFromDiskMock.mockReset();
    reloadWorkspaceFromDiskMock.mockResolvedValue({
      kind: "bindingOnly",
      binding: { workspacePath: WORKSPACE_PATH },
    });
    focusHandlers.current = undefined;
    eventHandlers.clear();
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    localStorage.clear();
  });

  it("does not reload from disk while startup recovery is unsettled", async () => {
    const doc = loadRegressionSchedule("smoke.schedule.json");
    const flow = createSaveFlowEnv(doc);
    flow.holdStartup({
      path: FLOW_SCHEDULE_PATH,
      sample: false,
      contents: documentToJsonString(doc),
    });
    invoke.mockImplementation(flow.invoke);
    render(
      <ScheduleFileFlowHarness
        initialDocument={doc}
        getWorkspacePath={() => WORKSPACE_PATH}
      />,
    );
    expect(screen.getByTestId("startup-settled")).toHaveTextContent("no");
    await windowGainsFocus();
    expect(reloadWorkspaceFromDiskMock).not.toHaveBeenCalled();
  });

  it("reloads exactly once after startup settles when focus arrived earlier", async () => {
    const doc = loadRegressionSchedule("smoke.schedule.json");
    const flow = createSaveFlowEnv(doc);
    flow.holdStartup({
      path: FLOW_SCHEDULE_PATH,
      sample: false,
      contents: documentToJsonString(doc),
    });
    invoke.mockImplementation(flow.invoke);
    render(
      <ScheduleFileFlowHarness
        initialDocument={doc}
        getWorkspacePath={() => WORKSPACE_PATH}
      />,
    );
    await windowGainsFocus();
    expect(reloadWorkspaceFromDiskMock).not.toHaveBeenCalled();
    await resolveStartupInAct(flow);
    await waitFor(() => {
      expect(screen.getByTestId("startup-settled")).toHaveTextContent("yes");
    });
    await waitFor(() => {
      expect(reloadWorkspaceFromDiskMock).toHaveBeenCalledTimes(1);
    });
    expect(reloadWorkspaceFromDiskMock.mock.calls[0]?.[0]).toBe(WORKSPACE_PATH);
  });

  it("does not reload after startup when no focus happened during recovery", async () => {
    const doc = loadRegressionSchedule("smoke.schedule.json");
    const flow = createSaveFlowEnv(doc);
    flow.holdStartup({
      path: FLOW_SCHEDULE_PATH,
      sample: false,
      contents: documentToJsonString(doc),
    });
    invoke.mockImplementation(flow.invoke);
    render(
      <ScheduleFileFlowHarness
        initialDocument={doc}
        getWorkspacePath={() => WORKSPACE_PATH}
      />,
    );
    await resolveStartupInAct(flow);
    await waitFor(() => {
      expect(screen.getByTestId("startup-settled")).toHaveTextContent("yes");
    });
    expect(reloadWorkspaceFromDiskMock).not.toHaveBeenCalled();
  });

  it("reloads once at settle when focus arrived before a workspace path was bound", async () => {
    const doc = loadRegressionSchedule("smoke.schedule.json");
    const flow = createSaveFlowEnv(doc);
    flow.holdStartup({
      path: FLOW_SCHEDULE_PATH,
      sample: false,
      contents: documentToJsonString(doc),
    });
    invoke.mockImplementation(flow.invoke);
    const workspacePathRef: { current: string | null } = { current: null };
    render(
      <ScheduleFileFlowHarness
        initialDocument={doc}
        getWorkspacePath={() => workspacePathRef.current}
      />,
    );
    await windowGainsFocus();
    expect(reloadWorkspaceFromDiskMock).not.toHaveBeenCalled();
    workspacePathRef.current = WORKSPACE_PATH;
    await resolveStartupInAct(flow);
    await waitFor(() => {
      expect(screen.getByTestId("startup-settled")).toHaveTextContent("yes");
    });
    await waitFor(() => {
      expect(reloadWorkspaceFromDiskMock).toHaveBeenCalledTimes(1);
    });
    expect(reloadWorkspaceFromDiskMock.mock.calls[0]?.[0]).toBe(WORKSPACE_PATH);
  });

  it("reloads only once when workspace-reload runs before startup settles", async () => {
    const doc = loadRegressionSchedule("smoke.schedule.json");
    const flow = createSaveFlowEnv(doc);
    flow.holdStartup({
      path: FLOW_SCHEDULE_PATH,
      sample: false,
      contents: documentToJsonString(doc),
    });
    invoke.mockImplementation(flow.invoke);
    render(
      <ScheduleFileFlowHarness
        initialDocument={doc}
        getWorkspacePath={() => WORKSPACE_PATH}
      />,
    );
    await windowGainsFocus();
    expect(reloadWorkspaceFromDiskMock).not.toHaveBeenCalled();
    await emitWorkspaceReload(WORKSPACE_PATH);
    expect(reloadWorkspaceFromDiskMock).toHaveBeenCalledTimes(1);
    await resolveStartupInAct(flow);
    await waitFor(() => {
      expect(screen.getByTestId("startup-settled")).toHaveTextContent("yes");
    });
    expect(reloadWorkspaceFromDiskMock).toHaveBeenCalledTimes(1);
  });
});
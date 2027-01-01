/** @vitest-environment jsdom */
import { act, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { parseScheduleText } from "../features/schedule-file/model/parseScheduleText";
import { documentToJsonString } from "../core/schedule/serialize";
import {
  FileSaveFlowHarness,
  type FileSaveFlowHandle,
} from "../test-support/fileSaveFlowHarness";
import {
  createSaveFlowEnv,
  installDomFlowPrereqs,
  seedRegressionCatalogs,
  smokeDocument,
  TASK_DESIGN,
  FLOW_SCHEDULE_PATH,
  type FileSaveFlowInvoke,
} from "../test-support/fileSaveFlowTestEnv";
import type { ScheduleFileTauriInvoke } from "../test-support/scheduleFileFlowInvoke";
import {
  beginMcpWindowCloseUnregisterWait,
  isMcpWindowCloseUnregisterWaitActive,
  MCP_CLOSE_ABORTED_BEFORE_UNREGISTER,
  resetMcpWindowCloseCoordinationForTest,
} from "../features/window/model/windowCloseCoordination";

const invoke = vi.hoisted(() => vi.fn<ScheduleFileTauriInvoke>());

const eventHandlers = vi.hoisted(
  () => new Map<string, (payload?: unknown) => void>(),
);

const closeRequestedHandler = vi.hoisted(() => ({
  current:
    null as
      | ((event: { preventDefault: () => void }) => void | Promise<void>)
      | null,
}));

const destroyWindowMock = vi.hoisted(() => vi.fn(async () => {}));

vi.mock("@tauri-apps/api/core", () => ({
  isTauri: () => true,
  invoke,
}));

vi.mock("@tauri-apps/api/window", () => ({
  getCurrentWindow: () => ({
    label: "main",
    setFocus: vi.fn(),
    onCloseRequested: (handler: typeof closeRequestedHandler.current) => {
      closeRequestedHandler.current = handler;
      return Promise.resolve(() => {
        closeRequestedHandler.current = null;
      });
    },
    onDragDropEvent: () => Promise.resolve(() => {}),
    close: vi.fn(),
    destroy: destroyWindowMock,
    onFocusChanged: () => Promise.resolve(() => {}),
  }),
}));

vi.mock("@tauri-apps/api/app", () => ({
  getVersion: async () => "1.4.1",
}));

vi.mock("@tauri-apps/api/event", () => ({
  listen: vi.fn(async (event: string, handler: (payload?: unknown) => void) => {
    eventHandlers.set(event, handler);
    return () => eventHandlers.delete(event);
  }),
}));

async function requestWindowClose(): Promise<void> {
  const event = { preventDefault: vi.fn() };
  await closeRequestedHandler.current?.(event);
}

async function expectOnCloseEarlyExitRejectsMcpWait(
  trigger: () => Promise<void>,
): Promise<void> {
  resetMcpWindowCloseCoordinationForTest();
  const wait = beginMcpWindowCloseUnregisterWait();
  const rejectionAssert = expect(wait).rejects.toThrow(
    MCP_CLOSE_ABORTED_BEFORE_UNREGISTER,
  );
  await trigger();
  await rejectionAssert;
  expect(isMcpWindowCloseUnregisterWaitActive()).toBe(false);
}

async function mountOpenSmoke(): Promise<{
  flow: FileSaveFlowInvoke;
  ref: React.RefObject<FileSaveFlowHandle | null>;
}> {
  const doc = smokeDocument();
  const docJson = documentToJsonString(doc);
  const flow = createSaveFlowEnv(doc);
  flow.setDisk(FLOW_SCHEDULE_PATH, docJson);
  invoke.mockImplementation(flow.invoke);
  let handle: FileSaveFlowHandle | null = null;
  const ref = {
    get current() {
      return handle;
    },
    set current(value: FileSaveFlowHandle | null) {
      handle = value;
    },
  } as React.RefObject<FileSaveFlowHandle | null>;
  flow.holdStartup();
  render(<FileSaveFlowHarness ref={ref} initialDocument={doc} />);
  flow.resolveStartup({ path: null, sample: true, contents: null });
  await waitFor(() => {
    expect(screen.getByTestId("startup-settled")).toHaveTextContent("yes");
  });
  await waitFor(() => expect(ref.current).not.toBeNull());
  const parsed = parseScheduleText(docJson);
  if (!parsed.ok) throw new Error(parsed.message);
  await act(async () => {
    ref.current!.openSavedAtPath(FLOW_SCHEDULE_PATH, docJson);
    await invoke("accept_opened_schedule", {
      path: FLOW_SCHEDULE_PATH,
      contents: parsed.canonicalJson,
    });
  });
  return { flow, ref };
}

async function mountSampleBeforeStartupSettled(): Promise<{
  flow: FileSaveFlowInvoke;
  ref: React.RefObject<FileSaveFlowHandle | null>;
}> {
  const doc = smokeDocument();
  const flow = createSaveFlowEnv(doc);
  invoke.mockImplementation(flow.invoke);
  let handle: FileSaveFlowHandle | null = null;
  const ref = {
    get current() {
      return handle;
    },
    set current(value: FileSaveFlowHandle | null) {
      handle = value;
    },
  } as React.RefObject<FileSaveFlowHandle | null>;
  flow.holdStartup();
  render(<FileSaveFlowHarness ref={ref} initialDocument={doc} />);
  await waitFor(() => expect(ref.current).not.toBeNull());
  expect(screen.getByTestId("startup-settled")).toHaveTextContent("no");
  return { flow, ref };
}

describe("useScheduleFile onCloseRequested MCP wait settlement", () => {
  beforeEach(() => {
    installDomFlowPrereqs();
    seedRegressionCatalogs();
    invoke.mockReset();
    eventHandlers.clear();
    closeRequestedHandler.current = null;
    destroyWindowMock.mockClear();
    resetMcpWindowCloseCoordinationForTest();
  });

  afterEach(() => {
    localStorage.clear();
    resetMcpWindowCloseCoordinationForTest();
  });

  it("rejects when dirty close opens the discard prompt (file open)", async () => {
    const { ref } = await mountOpenSmoke();
    await waitFor(() => {
      act(() => {
        ref.current?.setTaskEnd(TASK_DESIGN, "2026-04-10");
      });
    });
    await expectOnCloseEarlyExitRejectsMcpWait(async () => {
      await requestWindowClose();
      await screen.findByRole("dialog");
    });
  });

  it("rejects when startup recovery has not settled (sample, no path)", async () => {
    await mountSampleBeforeStartupSettled();
    await expectOnCloseEarlyExitRejectsMcpWait(requestWindowClose);
  });

  it("rejects when window_close_quit_equivalent never succeeds", async () => {
    const { flow } = await mountOpenSmoke();
    flow.setWindowCloseProbe({ kind: "rejectForever" });
    await expectOnCloseEarlyExitRejectsMcpWait(requestWindowClose);
  });

  it("rejects when a second close arrives while the first is still deciding", async () => {
    const { flow } = await mountOpenSmoke();
    flow.setWindowCloseProbe({ kind: "hangUntilRelease" });
    resetMcpWindowCloseCoordinationForTest();
    const wait = beginMcpWindowCloseUnregisterWait();
    const rejectionAssert = expect(wait).rejects.toThrow(
      MCP_CLOSE_ABORTED_BEFORE_UNREGISTER,
    );
    void requestWindowClose();
    await waitFor(() => {
      expect(flow.commandLog).toContain("window_close_quit_equivalent");
    });
    await requestWindowClose();
    await rejectionAssert;
    flow.releaseWindowCloseProbe(false);
    expect(isMcpWindowCloseUnregisterWaitActive()).toBe(false);
  });

  it("rejects when application update recovery is in progress", async () => {
    const { flow } = await mountOpenSmoke();
    flow.setRecoveryCloseAction("delete");
    flow.setHangCommand("complete_application_update_recovery");
    resetMcpWindowCloseCoordinationForTest();
    const wait = beginMcpWindowCloseUnregisterWait();
    const rejectionAssert = expect(wait).rejects.toThrow(
      MCP_CLOSE_ABORTED_BEFORE_UNREGISTER,
    );
    eventHandlers.get("application-update-write-recovery")?.();
    await waitFor(() => {
      expect(flow.commandLog).toContain("complete_application_update_recovery");
    });
    await requestWindowClose();
    await rejectionAssert;
    flow.setHangCommand(null);
  });
});
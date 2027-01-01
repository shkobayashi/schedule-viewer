/** @vitest-environment jsdom */
import { act, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { parseScheduleText } from "../../features/schedule-file/model/parseScheduleText";
import { documentToJsonString } from "../../core/schedule/serialize";
import {
  FileSaveFlowHarness,
  type FileSaveFlowHandle,
} from "../../test-support/fileSaveFlowHarness";
import {
  FLOW_SCHEDULE_PATH,
  TASK_DESIGN,
  createSaveFlowEnv,
  installDomFlowPrereqs,
  seedRegressionCatalogs,
  smokeDocument,
  type FileSaveFlowInvoke,
} from "../../test-support/fileSaveFlowTestEnv";
import type { ScheduleFileTauriInvoke } from "../../test-support/scheduleFileFlowInvoke";

const invoke = vi.hoisted(() => vi.fn<ScheduleFileTauriInvoke>());

vi.mock("@tauri-apps/api/core", () => ({
  isTauri: () => true,
  invoke,
}));

vi.mock("@tauri-apps/api/window", () => ({
  getCurrentWindow: () => ({
    label: "main",
    setFocus: vi.fn(),
    onCloseRequested: () => Promise.resolve(() => {}),
    onDragDropEvent: () => Promise.resolve(() => {}),
    close: vi.fn(),
    destroy: vi.fn(),
    onFocusChanged: () => Promise.resolve(() => {}),
  }),
}));

vi.mock("@tauri-apps/api/app", () => ({
  getVersion: async () => "1.4.1",
}));

vi.mock("@tauri-apps/api/event", () => ({
  listen: vi.fn(async () => () => {}),
}));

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

async function setDesignEnd(
  ref: React.RefObject<FileSaveFlowHandle | null>,
  end: string,
) {
  await waitFor(() => {
    act(() => {
      ref.current?.setTaskEnd(TASK_DESIGN, end);
    });
    expect(screen.getByTestId("design-end")).toHaveTextContent(end);
  });
}

describe("fileSaveFlow bubblesHidden and undo", () => {
  beforeEach(() => {
    installDomFlowPrereqs();
    seedRegressionCatalogs();
    invoke.mockReset();
  });

  afterEach(() => {
    localStorage.clear();
  });

  it("hideAndShowSpeechBubbles_leaveDocumentAndUndoUnchanged", async () => {
    const { ref } = await mountOpenSmoke();
    const schedule = ref.current!.schedule;
    const jsonBefore = schedule.getCanonicalJson();
    expect(ref.current!.canUndo()).toBe(false);

    act(() => {
      schedule.hideSpeechBubbles();
      schedule.showSpeechBubbles();
    });
    expect(schedule.getCanonicalJson()).toBe(jsonBefore);
    expect(ref.current!.canUndo()).toBe(false);
    expect(schedule.undo()).toBe(false);

    await setDesignEnd(ref, "2026-04-10");
    expect(ref.current!.canUndo()).toBe(true);

    act(() => {
      schedule.hideSpeechBubbles();
      schedule.showSpeechBubbles();
    });
    expect(schedule.getCanonicalJson()).not.toBe(jsonBefore);
    expect(ref.current!.canUndo()).toBe(true);

    act(() => {
      expect(schedule.undo()).toBe(true);
    });
    await waitFor(() => {
      expect(screen.getByTestId("design-end")).not.toHaveTextContent("2026-04-10");
    });
    expect(schedule.getCanonicalJson()).toBe(jsonBefore);
  });
});
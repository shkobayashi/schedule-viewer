import {
  act,
  cleanup,
  fireEvent,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SPEECH_BUBBLE_DEFAULT_DX } from "../../features/speech-bubble/model/bubbles";
import { parseScheduleText } from "../../features/schedule-file/model/parseScheduleText";
import type { ScheduleDocument } from "../../core/schedule/types";
import {
  expandSidebarUntilTask,
  flushMicrotasks,
  installMatchMedia,
  mountApp,
} from "../../test-support/appDomMount";
import {
  installDomFlowPrereqs,
  seedRegressionCatalogs,
  TASK_DESIGN,
} from "../../test-support/scheduleFileFlowTestEnv";
import type { ScheduleFileTauriInvoke } from "../../test-support/scheduleFileFlowInvoke";
import { readRegressionText } from "../../test-support/searchErrorKeysFixtures";

const DROP_INVALID_MSG = "スケジュールの JSON は、1つだけドロップしてください。";

function dataTransferWithText(text: string): DataTransfer {
  const store = new Map<string, string>();
  return {
    files: { length: 0, item: () => null } as unknown as FileList,
    types: text.length > 0 ? ["text/plain"] : [],
    dropEffect: "none",
    effectAllowed: "all",
    items: [] as unknown as DataTransferItemList,
    setData: (type: string, value: string) => {
      store.set(type, value);
    },
    getData: (type: string) => store.get(type) ?? "",
    clearData: () => store.clear(),
    setDragImage: () => undefined,
  } as unknown as DataTransfer;
}

function emptyDataTransfer(): DataTransfer {
  return dataTransferWithText("");
}

function dataTransferWithUriList(url: string): DataTransfer {
  const store = new Map<string, string>([["text/uri-list", url]]);
  return {
    files: { length: 0, item: () => null } as unknown as FileList,
    types: ["text/uri-list"],
    dropEffect: "none",
    effectAllowed: "all",
    items: [] as unknown as DataTransferItemList,
    setData: (type: string, value: string) => {
      store.set(type, value);
    },
    getData: (type: string) => store.get(type) ?? "",
    clearData: () => store.clear(),
    setDragImage: () => undefined,
  } as unknown as DataTransfer;
}

vi.mock("react-konva", () => {
  const Pass = ({ children }: { children?: React.ReactNode }) => <>{children}</>;
  const Empty = () => null;
  return {
    Stage: Pass,
    Layer: Pass,
    Group: Pass,
    Rect: Empty,
    Line: Empty,
    Text: Empty,
    Arrow: Empty,
    RegularPolygon: Empty,
    Shape: Empty,
  };
});

vi.mock("@tauri-apps/plugin-updater", () => ({
  check: vi.fn(async () => null),
}));

vi.mock("@tauri-apps/plugin-process", () => ({
  relaunch: vi.fn(),
}));

const invoke = vi.hoisted(() => vi.fn<ScheduleFileTauriInvoke>());

type DragDropHandler = (event: {
  payload: {
    type: string;
    paths: string[];
    position: { x: number; y: number };
  };
}) => void | Promise<void>;

const dragDropHandlers = vi.hoisted(() => [] as DragDropHandler[]);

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
    onFocusChanged: () => Promise.resolve(() => undefined),
    onDragDropEvent: (handler: DragDropHandler) => {
      dragDropHandlers.push(handler);
      return Promise.resolve(() => {
        const index = dragDropHandlers.indexOf(handler);
        if (index >= 0) dragDropHandlers.splice(index, 1);
      });
    },
    setTitle: vi.fn().mockResolvedValue(undefined),
  }),
}));

vi.mock("@tauri-apps/api/app", () => ({
  getVersion: async () => "1.12.1",
}));

vi.mock("@tauri-apps/api/event", () => ({
  listen: vi.fn(async () => () => undefined),
}));

function scheduleJsonWithExistingBubble(): string {
  const parsed = parseScheduleText(readRegressionText("smoke.schedule.json"));
  if (!parsed.ok) throw new Error(parsed.message);
  const doc = JSON.parse(parsed.canonicalJson) as ScheduleDocument;
  doc.bubbles = [
    {
      id: "f1000001-0000-4000-8000-000000000099",
      target: { kind: "row", id: TASK_DESIGN },
      attach: { side: "right", ratio: 0.5 },
      dx: SPEECH_BUBBLE_DEFAULT_DX,
      dy: -40,
      width: 160,
      text: "既存の吹き出し",
    },
  ];
  return JSON.stringify(doc);
}

function validatedScheduleWithTitle(title: string): string {
  const parsed = parseScheduleText(readRegressionText("smoke.schedule.json"));
  if (!parsed.ok) throw new Error(parsed.message);
  const doc = JSON.parse(parsed.canonicalJson) as ScheduleDocument;
  doc.title = title;
  if (doc.bubbles?.[0] != null) {
    doc.bubbles[0] = { ...doc.bubbles[0], text: "ドロップ後の吹き出し" };
  }
  const canon = parseScheduleText(JSON.stringify(doc));
  if (!canon.ok) throw new Error(canon.message);
  return canon.canonicalJson;
}

async function mountBubbleSchedule() {
  const path = "/tmp/schedule-window-drop/bubble.json";
  const { flow } = await mountApp(
    { path, contents: scheduleJsonWithExistingBubble() },
    invoke,
  );
  await expandSidebarUntilTask("設計");
  await waitFor(() => {
    expect(screen.getByText("既存の吹き出し")).toBeInTheDocument();
  });
  expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
  return { flow, path };
}

async function invokeTauriDrop(paths: string[]) {
  await waitFor(() => expect(dragDropHandlers.length).toBeGreaterThan(0));
  const handler = dragDropHandlers[dragDropHandlers.length - 1];
  await act(async () => {
    await handler({
      payload: { type: "drop", paths, position: { x: 8, y: 16 } },
    });
  });
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
  });
}

function dropErrorCount(): number {
  return screen.queryAllByText(DROP_INVALID_MSG).length;
}

describe("schedule window drop (FILE-08)", () => {
  beforeEach(() => {
    localStorage.clear();
    installDomFlowPrereqs();
    seedRegressionCatalogs(readRegressionText);
    installMatchMedia();
    dragDropHandlers.length = 0;
    invoke.mockReset();
  });

  afterEach(() => {
    cleanup();
  });

  // feature: FILE-08
  it("scheduleDrop_textHasNoError", async () => {
    await mountBubbleSchedule();
    const dataTransfer = dataTransferWithText("メモ");
    fireEvent.dragOver(window, {
      dataTransfer,
      bubbles: true,
      cancelable: true,
    });
    fireEvent.drop(window, {
      dataTransfer,
      bubbles: true,
      cancelable: true,
    });
    await invokeTauriDrop([]);
    expect(dropErrorCount()).toBe(0);
    expect(screen.getByText("既存の吹き出し")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
  });

  // feature: FILE-08
  it("scheduleDrop_linkHasNoError", async () => {
    await mountBubbleSchedule();
    const dataTransfer = dataTransferWithUriList(
      "https://example.invalid/schedule",
    );
    fireEvent.drop(window, {
      dataTransfer,
      bubbles: true,
      cancelable: true,
    });
    expect(dropErrorCount()).toBe(0);
    expect(screen.getByText("既存の吹き出し")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
  });

  // feature: FILE-08
  it("scheduleDrop_elementHasNoError", async () => {
    await mountBubbleSchedule();
    const row = document.querySelector(".sidebar-row.task");
    if (!(row instanceof HTMLElement)) throw new Error("task row missing");
    const dataTransfer = emptyDataTransfer();
    fireEvent.dragStart(row, {
      dataTransfer,
      bubbles: true,
      cancelable: true,
    });
    fireEvent.drop(window, {
      dataTransfer,
      bubbles: true,
      cancelable: true,
    });
    expect(dropErrorCount()).toBe(0);
    expect(screen.getByText("既存の吹き出し")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
  });

  // feature: FILE-08
  it("scheduleDrop_oneJsonStillOpens", async () => {
    const { flow } = await mountBubbleSchedule();
    const dropJson = validatedScheduleWithTitle("開いたドロップ");
    flow.setDisk("/tmp/drop-one.json", dropJson);
    await invokeTauriDrop(["/tmp/drop-one.json"]);
    await flushMicrotasks(80);
    await waitFor(() => {
      expect(screen.getByText("開いたドロップ")).toBeInTheDocument();
    });
    expect(dropErrorCount()).toBe(0);
    expect(screen.queryByText("既存の吹き出し")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
  }, 15000);

  // feature: FILE-08
  it("scheduleDrop_twoFilesStillErrors", async () => {
    await mountBubbleSchedule();
    await invokeTauriDrop(["/tmp/a.json", "/tmp/b.json"]);
    expect(dropErrorCount()).toBe(1);
    expect(screen.getByText("既存の吹き出し")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "取り消し" })).toBeDisabled();
    expect(screen.queryByText("開いたドロップ")).not.toBeInTheDocument();
  });
});
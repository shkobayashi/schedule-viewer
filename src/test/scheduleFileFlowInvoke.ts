import { vi } from "vitest";
import { documentToJsonString } from "../core/schedule/serialize";
import type {
  PendingScheduleWindowOpen,
  WindowStartupRead,
} from "../features/window/model/windowSessionTypes";
import type { PollScheduleFileUpdateResult } from "../features/schedule-file/io/scheduleFileIo";
import type { ScheduleDocument } from "../core/schedule/types";

export const FLOW_SCHEDULE_PATH = "/tmp/regression/plan.json";
export const FLOW_WINDOW_LABEL = "main";

export function recoveryDraftStoreKey(label: string, path: string): string {
  return `${label}\0${path}`;
}

function catalogInfos(storageKey: string): { id: string; label: string }[] {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return [];
    const stored = JSON.parse(raw) as Record<string, string>;
    return Object.keys(stored)
      .sort((a, b) => a.localeCompare(b, "ja"))
      .map((id) => ({ id, label: id }));
  } catch {
    return [];
  }
}

function catalogText(storageKey: string, catalogId: string): string | null {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return null;
    const stored = JSON.parse(raw) as Record<string, string>;
    return stored[catalogId] ?? null;
  } catch {
    return null;
  }
}

function selectedFieldExtensionIds(): string[] {
  const raw = localStorage.getItem("schedule-viewer/field-extensions/selected");
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((id): id is string => typeof id === "string");
  } catch {
    return [];
  }
}

type Deferred<T> = {
  promise: Promise<T>;
  resolve: (value: T) => void;
  reject: (error: unknown) => void;
};

function createDeferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

export type ScheduleFileTauriInvoke = (
  command: string,
  args?: Record<string, unknown>,
) => Promise<unknown>;

export type ScheduleFileFlowInvoke = {
  invoke: ReturnType<typeof vi.fn<ScheduleFileTauriInvoke>>;
  holdStartup: (read?: Partial<WindowStartupRead>) => void;
  resolveStartup: (read?: Partial<WindowStartupRead>) => void;
  rejectStartup: (error?: unknown) => void;
  queuePoll: (update: PollScheduleFileUpdateResult | null) => void;
  resolveNextPoll: (update?: PollScheduleFileUpdateResult | null) => void;
  resetPollQueue: () => void;
  setStartupRead: (read: Partial<WindowStartupRead>) => void;
  filterStore: Map<string, string>;
  recoveryStore: Map<string, string>;
  ackedDisk: string[];
  setPendingScheduleOpen: (pending: PendingScheduleWindowOpen | null) => void;
  clearLastSchedulePathCalls: number;
  setReadJsonFileMissing: (paths: Iterable<string>) => void;
  seedWindowDisplayState: (
    state: Record<string, unknown>,
    options?: { displayMigrated?: boolean },
  ) => void;
};

export function createScheduleFileFlowInvoke(
  document: ScheduleDocument,
): ScheduleFileFlowInvoke {
  const canonical = documentToJsonString(document);
  const filterStore = new Map<string, string>();
  const recoveryStore = new Map<string, string>();
  const ackedDisk: string[] = [];
  let startupDeferred: Deferred<WindowStartupRead> | null = null;
  let startupRead: WindowStartupRead = {
    path: null,
    workspacePath: null,
    sample: true,
    transientMain: false,
    contents: null,
    error: null,
    draftText: null,
  };
  let pollWaiters: Array<(value: PollScheduleFileUpdateResult | null) => void> =
    [];
  let pollQueue: Array<PollScheduleFileUpdateResult | null> = [];
  let pendingScheduleOpen: PendingScheduleWindowOpen | null = null;
  let clearLastSchedulePathCalls = 0;
  let readJsonFileMissing = new Set<string>();
  let windowDisplayState = {
    displayScale: "1",
    rowDensity: "comfortable",
    bubbleBorderWidth: "standard",
    showLightning: true,
    sidebarColumns: {
      start: false,
      end: false,
      duration: false,
      progress: false,
      status: false,
    },
    sidebarWidth: 260,
    excelColumns: {
      assignee: false,
      start: true,
      end: true,
      status: false,
      predecessors: false,
      progress: false,
      todos: false,
      note: true,
    },
    excelFieldColumns: {} as Record<string, boolean>,
  };
  let displayMigrated = false;

  let windowUiState = {
    pxPerDay: 22,
    scrollX: 0,
    scrollY: 0,
    selectedTaskIds: [] as string[],
    lineageTaskId: null as string | null,
  };

  const defaultStartupForOpen = (): WindowStartupRead => ({
    path: FLOW_SCHEDULE_PATH,
    workspacePath: null,
    sample: false,
    transientMain: false,
    contents: canonical,
    error: null,
    draftText: null,
  });

  const invoke = vi.fn<ScheduleFileTauriInvoke>(async (command, args) => {
    switch (command) {
      case "read_window_startup":
        if (startupDeferred) return startupDeferred.promise;
        return startupRead;
      case "take_pending_schedule_window_open":
        return pendingScheduleOpen;
      case "ack_pending_schedule_window_open":
        pendingScheduleOpen = null;
        return;
      case "clear_last_schedule_path":
        clearLastSchedulePathCalls += 1;
        return;
      case "record_pending_workspace_startup_stage":
        return;
      case "poll_schedule_file_update": {
        if (pollQueue.length > 0) {
          return pollQueue.shift() ?? null;
        }
        return new Promise<PollScheduleFileUpdateResult | null>((resolve) => {
          pollWaiters.push(resolve);
        });
      }
      case "acknowledge_schedule_file_contents":
        if (typeof args?.contents === "string") {
          ackedDisk.push(args.contents);
        }
        return;
      case "accept_opened_schedule":
      case "register_window_focus":
      case "report_startup_settled":
      case "report_external_schedule_drop_ready":
      case "recovery_close_action":
      case "recovery_live_action":
      case "release_schedule_filter":
      case "sync_application_update_ui":
      case "cancel_application_update":
      case "accept_application_update":
      case "request_application_update":
      case "begin_application_update_install":
      case "list_open_window_labels":
        return ["main"];
      case "window_close_quit_equivalent":
        return false;
      case "read_focused_window_label":
        return "main";
      case "is_any_schedule_window_focused":
        return true;
      case "delete_schedule_recovery": {
        const path = String(args?.path ?? "");
        recoveryStore.delete(recoveryDraftStoreKey(FLOW_WINDOW_LABEL, path));
        return;
      }
      case "write_schedule_recovery": {
        if (typeof args?.contents === "string") {
          const payload = JSON.parse(args.contents) as { path?: string };
          const path = payload.path ?? FLOW_SCHEDULE_PATH;
          recoveryStore.set(
            recoveryDraftStoreKey(FLOW_WINDOW_LABEL, path),
            args.contents,
          );
        }
        return;
      }
      case "read_schedule_recovery": {
        const path = String(args?.path ?? "");
        return recoveryStore.get(recoveryDraftStoreKey(FLOW_WINDOW_LABEL, path)) ?? null;
      }
      case "read_schedule_filter":
        return filterStore.get(String(args?.path ?? "")) ?? null;
      case "write_schedule_filter":
        if (typeof args?.contents === "string") {
          filterStore.set(FLOW_SCHEDULE_PATH, args.contents);
        }
        return;
      case "delete_schedule_filter":
        filterStore.delete(String(args?.path ?? ""));
        return;
      case "read_window_ui_state":
        return windowUiState;
      case "write_window_ui_state":
        if (args?.state && typeof args.state === "object") {
          windowUiState = args.state as typeof windowUiState;
        }
        return;
      case "migrate_window_display":
        if (!displayMigrated && args?.snapshot && typeof args.snapshot === "object") {
          const snap = args.snapshot as typeof windowDisplayState;
          windowDisplayState = { ...snap };
          displayMigrated = true;
        }
        return;
      case "read_window_display_state":
        return windowDisplayState;
      case "write_window_display_state":
        if (args?.state && typeof args.state === "object") {
          const wire = args.state as typeof windowDisplayState;
          windowDisplayState = { ...wire };
        }
        return;
      case "read_recent_files":
        return { schedules: [], workspaces: [] };
      case "clear_recent_files":
        return { schedules: [], workspaces: [] };
      case "record_recent_files":
        return undefined;
      case "open_schedule_file":
        return null;
      case "get_members_settings":
        return {
          selectedCatalogId: localStorage.getItem("schedule-viewer/members/selected"),
          catalogs: catalogInfos("schedule-viewer/members/catalogs"),
        };
      case "read_member_catalog":
        return catalogText(
          "schedule-viewer/members/catalogs",
          String(args?.catalogId ?? ""),
        );
      case "get_statuses_settings":
        return {
          selectedCatalogId: localStorage.getItem("schedule-viewer/statuses/selected"),
          catalogs: catalogInfos("schedule-viewer/statuses/catalogs"),
        };
      case "read_status_catalog":
        return catalogText(
          "schedule-viewer/statuses/catalogs",
          String(args?.catalogId ?? ""),
        );
      case "get_colors_settings":
        return {
          selectedCatalogId: localStorage.getItem("schedule-viewer/colors/selected"),
          catalogs: catalogInfos("schedule-viewer/colors/catalogs"),
        };
      case "read_color_catalog":
        return catalogText(
          "schedule-viewer/colors/catalogs",
          String(args?.catalogId ?? ""),
        );
      case "get_calendars_settings":
        return {
          selectedCatalogId: localStorage.getItem("schedule-viewer/calendars/selected"),
          catalogs: catalogInfos("schedule-viewer/calendars/catalogs"),
        };
      case "read_calendar_catalog":
        return catalogText(
          "schedule-viewer/calendars/catalogs",
          String(args?.catalogId ?? ""),
        );
      case "get_field_extensions_settings":
        return {
          selectedCatalogIds: selectedFieldExtensionIds(),
          catalogs: catalogInfos("schedule-viewer/field-extensions/catalogs"),
        };
      case "read_field_extension_catalog":
        return catalogText(
          "schedule-viewer/field-extensions/catalogs",
          String(args?.catalogId ?? ""),
        );
      case "read_json_file_limited": {
        const path = String(args?.path ?? "");
        if (readJsonFileMissing.has(path)) {
          throw new Error("SCHEDULE_FILE_NOT_FOUND");
        }
        return "{}";
      }
      case "import_member_catalog":
      case "import_status_catalog":
      case "import_color_catalog":
      case "import_calendar_catalog":
      case "import_field_extension_catalog":
      case "set_selected_member_catalog":
      case "adopt_member_catalog_if_plain_unset":
      case "set_selected_status_catalog":
      case "set_selected_color_catalog":
      case "set_selected_calendar_catalog":
      case "set_selected_field_extension_catalogs":
      case "claim_member_catalog_edit":
      case "claim_color_catalog_edit":
      case "claim_field_extension_edit":
        return { claimed: true };
      case "release_member_catalog_edit":
      case "release_status_catalog_edit":
      case "release_color_catalog_edit":
      case "release_field_extension_edit":
        return undefined;
      case "focus_schedule_window":
        return;
      default:
        return null;
    }
  });

  return {
    invoke,
    filterStore,
    recoveryStore,
    ackedDisk,
    holdStartup(read) {
      startupDeferred = createDeferred<WindowStartupRead>();
      if (read) startupRead = { ...startupRead, ...read };
    },
    resolveStartup(read) {
      const payload: WindowStartupRead = {
        ...defaultStartupForOpen(),
        ...startupRead,
        ...read,
      };
      if (startupDeferred) {
        startupDeferred.resolve(payload);
        startupDeferred = null;
      } else {
        startupRead = payload;
      }
    },
    rejectStartup(error = new Error("startup failed")) {
      if (!startupDeferred) throw new Error("startup is not held");
      startupDeferred.reject(error);
      startupDeferred = null;
    },
    setStartupRead(read) {
      startupRead = { ...startupRead, ...read };
    },
    queuePoll(update) {
      pollQueue.push(update);
    },
    resolveNextPoll(update = null) {
      const waiter = pollWaiters.shift();
      if (waiter) {
        waiter(update);
        return;
      }
      pollQueue.push(update);
    },
    resetPollQueue() {
      pollQueue = [];
      pollWaiters = [];
    },
    setPendingScheduleOpen(pending) {
      pendingScheduleOpen = pending;
    },
    get clearLastSchedulePathCalls() {
      return clearLastSchedulePathCalls;
    },
    setReadJsonFileMissing(paths) {
      readJsonFileMissing = new Set(paths);
    },
    seedWindowDisplayState(state, options) {
      windowDisplayState = { ...windowDisplayState, ...state };
      if (options?.displayMigrated !== undefined) {
        displayMigrated = options.displayMigrated;
      }
    },
  };
}

import { dirname, join } from "node:path";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { expect } from "vitest";
import App from "../app/App";
import { parseScheduleText } from "../features/schedule-file/model/parseScheduleText";
import type { ScheduleDocument } from "../core/schedule/types";
import { EXTERNAL_RELOAD_POLL_MS } from "../features/schedule-file/model/constants";
import { createAppDomInvoke, type AppDomInvoke } from "./appDomInvoke";
import { pollJson } from "./scheduleFileFlowTestEnv";
import type { ScheduleFileTauriInvoke } from "./scheduleFileFlowInvoke";

export function installMatchMedia() {
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    writable: true,
    value: (query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    }),
  });
}

export async function dismissFirstRunIfPresent() {
  const close = screen.queryByRole("button", { name: "閉じる" });
  if (
    close &&
    (screen.queryByText("次の 3 つを終えましょう") ||
      screen.queryByText("サンプルを表示しています"))
  ) {
    fireEvent.click(close);
  }
}

export async function waitForAppReady() {
  await screen.findByTitle("メニュー", {}, { timeout: 8000 });
}

export function renderApp() {
  return render(<App />);
}

async function settleAfterPoll() {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
}

export async function driveExternalPoll(flow: AppDomInvoke, document: ScheduleDocument) {
  flow.queuePoll(pollJson(document));
  await act(async () => {
    await new Promise<void>((resolve) => {
      window.setTimeout(resolve, EXTERNAL_RELOAD_POLL_MS + 50);
    });
  });
  await settleAfterPoll();
}

export async function flushMicrotasks(times = 40) {
  await act(async () => {
    for (let i = 0; i < times; i += 1) {
      await Promise.resolve();
    }
  });
}

export async function expandSidebarUntilTask(taskName: string) {
  for (let attempt = 0; attempt < 12; attempt += 1) {
    const taskRow = screen.queryByText(taskName)?.closest(".sidebar-row.task");
    if (taskRow) return;
    const expanders = screen
      .queryAllByRole("button")
      .filter((btn) => btn.getAttribute("aria-label")?.endsWith("を展開"));
    if (expanders.length === 0) break;
    fireEvent.click(expanders[0]!);
    await flushMicrotasks(5);
  }
  await waitFor(() => expect(screen.getByText(taskName)).toBeInTheDocument());
}

export function pressKey(target: EventTarget, init: KeyboardEventInit) {
  const event = new KeyboardEvent("keydown", {
    bubbles: true,
    cancelable: true,
    ...init,
  });
  act(() => {
    target.dispatchEvent(event);
  });
  return event;
}

function ensureMeasurableRect(target: Element): DOMRect {
  const rect = target.getBoundingClientRect();
  if (rect.width > 0 && rect.height > 0) {
    return rect;
  }
  const stub = new DOMRect(50, 50, 20, 20);
  target.getBoundingClientRect = () => stub;
  return stub;
}

function clientCenter(target: Element): { clientX: number; clientY: number } {
  const rect = ensureMeasurableRect(target);
  return {
    clientX: rect.left + rect.width / 2,
    clientY: rect.top + rect.height / 2,
  };
}

function layoutSlotKey(seed: Element): string | null {
  const host =
    seed.closest(".sidebar-bubble-collapsed-marker") ??
    seed.closest(".sidebar-bubble");
  if (!(host instanceof HTMLElement)) {
    return null;
  }
  const key = [
    host.style.left,
    host.style.top,
    host.style.width,
    host.style.height,
  ].join("|");
  if (key === "|||") {
    return null;
  }
  return key;
}

function toggleButtonFromHit(el: HTMLElement): HTMLElement | null {
  if (
    el.matches("button.sidebar-bubble-toggle, button.sidebar-bubble-collapsed-marker")
  ) {
    return el;
  }
  const btn = el.closest(
    "button.sidebar-bubble-toggle, button.sidebar-bubble-collapsed-marker",
  );
  return btn instanceof HTMLElement && btn.isConnected ? btn : null;
}

function toggleButtonFromSlotHost(host: HTMLElement): HTMLElement | null {
  if (host.matches("button.sidebar-bubble-collapsed-marker")) {
    return host;
  }
  const inner = host.querySelector("button.sidebar-bubble-toggle");
  if (inner instanceof HTMLElement && inner.isConnected) {
    return inner;
  }
  return null;
}

function resolveSecondClickTarget(
  clientX: number,
  clientY: number,
  seed: Element,
): Element {
  if (seed.isConnected) {
    return seed;
  }
  if (typeof document.elementFromPoint === "function") {
    const fromPoint = document.elementFromPoint(clientX, clientY);
    if (
      fromPoint instanceof HTMLElement &&
      fromPoint.isConnected &&
      fromPoint !== document.documentElement &&
      fromPoint !== document.body
    ) {
      return fromPoint;
    }
  }
  return document.body;
}

function resolveDblclickTarget(
  clientX: number,
  clientY: number,
  seed: Element,
  slot: string | null,
): Element {
  if (seed.isConnected) {
    return seed;
  }
  if (typeof document.elementFromPoint === "function") {
    const fromPoint = document.elementFromPoint(clientX, clientY);
    if (fromPoint instanceof HTMLElement && fromPoint.isConnected) {
      const toggle = toggleButtonFromHit(fromPoint);
      if (toggle) {
        return toggle;
      }
    }
  }
  if (slot !== null) {
    const hosts = document.querySelectorAll(
      ".sidebar-bubble, .sidebar-bubble-collapsed-marker",
    );
    for (let i = 0; i < hosts.length; i += 1) {
      const host = hosts[i];
      if (!(host instanceof HTMLElement) || !host.isConnected) {
        continue;
      }
      if (layoutSlotKey(host) !== slot) {
        continue;
      }
      const toggle = toggleButtonFromSlotHost(host);
      if (toggle) {
        return toggle;
      }
    }
  }
  return document.body;
}

function patchDblclickStopPropagation(dblclick: MouseEvent): void {
  const nativeStopPropagation = dblclick.stopPropagation.bind(dblclick);
  dblclick.stopPropagation = () => {
    nativeStopPropagation();
    Object.defineProperty(dblclick, "cancelBubble", {
      configurable: true,
      value: dblclick.cancelBubble,
    });
  };
}

export function dispatchPrimaryPointerDrag(
  target: Element,
  options: {
    pointerId?: number;
    startClientX?: number;
    startClientY?: number;
    endClientX: number;
    endClientY: number;
    thresholdPx: number;
    moveUpOnWindow?: boolean;
  },
): void {
  const pointerId = options.pointerId ?? 1;
  const startX = options.startClientX ?? 120;
  const startY = options.startClientY ?? 120;
  const thresholdX = startX + options.thresholdPx + 1;
  const moveUpTarget = options.moveUpOnWindow ? window : target;
  const pointerAt = (clientX: number, clientY: number, buttons?: number) => ({
    bubbles: true,
    button: 0,
    buttons: buttons ?? 0,
    pointerId,
    clientX,
    clientY,
  });
  act(() => {
    fireEvent.pointerDown(target, pointerAt(startX, startY, 1));
    fireEvent.pointerMove(moveUpTarget, pointerAt(thresholdX, startY, 1));
    fireEvent.pointerMove(
      moveUpTarget,
      pointerAt(options.endClientX, options.endClientY, 1),
    );
    fireEvent.pointerUp(moveUpTarget, pointerAt(options.endClientX, options.endClientY));
  });
}

export function realPrimaryClick(
  target: Element,
  init?: { clientX?: number; clientY?: number; shiftKey?: boolean },
): void {
  const center =
    init?.clientX != null && init?.clientY != null
      ? { clientX: init.clientX, clientY: init.clientY }
      : clientCenter(target);
  dispatchPrimaryClick(
    target,
    1,
    center.clientX,
    center.clientY,
    init?.shiftKey ?? false,
  );
}

function dispatchPrimaryClick(
  target: Element,
  detail: number,
  clientX: number,
  clientY: number,
  shiftKey = false,
): void {
  const modifier = shiftKey ? { shiftKey: true as const } : {};
  const pointer = {
    bubbles: true,
    button: 0,
    clientX,
    clientY,
    pointerId: 1,
    pointerType: "mouse",
    ...modifier,
  };
  const mouse = { bubbles: true, button: 0, clientX, clientY, detail, ...modifier };
  act(() => {
    fireEvent.pointerDown(target, pointer);
    fireEvent.mouseDown(target, mouse);
    fireEvent.pointerUp(target, pointer);
    fireEvent.mouseUp(target, mouse);
    fireEvent.click(target, mouse);
  });
}

export type RealDoubleClickOptions = {
  afterFirstClick?: () => void | Promise<void>;
  shiftKey?: boolean;
  clientX?: number;
  clientY?: number;
};

export async function realDoubleClick(
  target: Element,
  options: RealDoubleClickOptions = {},
): Promise<MouseEvent> {
  const shiftKey = options.shiftKey ?? false;
  const { clientX, clientY } =
    options.clientX != null && options.clientY != null
      ? { clientX: options.clientX, clientY: options.clientY }
      : clientCenter(target);
  const slot = layoutSlotKey(target);
  dispatchPrimaryClick(target, 1, clientX, clientY, shiftKey);
  await flushMicrotasks(5);
  await options.afterFirstClick?.();
  const secondTarget = resolveSecondClickTarget(clientX, clientY, target);
  dispatchPrimaryClick(secondTarget, 2, clientX, clientY, shiftKey);
  await flushMicrotasks(5);
  const dblclickTarget = resolveDblclickTarget(clientX, clientY, target, slot);
  const dblclick = new MouseEvent("dblclick", {
    bubbles: true,
    cancelable: true,
    detail: 2,
    button: 0,
    clientX,
    clientY,
    ...(shiftKey ? { shiftKey: true } : {}),
  });
  patchDblclickStopPropagation(dblclick);
  act(() => {
    dblclickTarget.dispatchEvent(dblclick);
  });
  return dblclick;
}

export function realContextMenu(
  target: HTMLElement,
  clientX: number,
  clientY: number,
): void {
  act(() => {
    fireEvent.pointerDown(target, {
      bubbles: true,
      cancelable: true,
      button: 2,
      buttons: 2,
      clientX,
      clientY,
      pointerId: 1,
      pointerType: "mouse",
    });
    fireEvent.pointerUp(target, {
      bubbles: true,
      cancelable: true,
      button: 2,
      buttons: 0,
      clientX,
      clientY,
      pointerId: 1,
      pointerType: "mouse",
    });
    fireEvent.contextMenu(target, {
      bubbles: true,
      cancelable: true,
      clientX,
      clientY,
    });
  });
}

export async function mountApp(
  startup: {
    path: string;
    workspacePath?: string | null;
    contents: string;
  },
  invoke: ReturnType<typeof import("vitest").vi.fn<ScheduleFileTauriInvoke>>,
  options: {
    onWorkspaceReload?: (workspacePath: string) => void;
    prepareFlow?: (flow: import("./appDomInvoke").AppDomInvoke) => void;
  } = {},
) {
  const parsed = parseScheduleText(startup.contents);
  if (!parsed.ok) throw new Error(parsed.message);
  const flow = createAppDomInvoke(parsed.document);
  options.prepareFlow?.(flow);
  if (options.onWorkspaceReload) {
    flow.setOnWorkspaceReload(options.onWorkspaceReload);
  }
  const startupRead = {
    path: startup.path,
    workspacePath: startup.workspacePath ?? null,
    sample: false as const,
    contents: startup.contents,
    error: null,
    draftText: null,
    transientMain: false,
  };
  flow.setStartupRead(startupRead);
  flow.setDisk(startup.path, startup.contents);
  invoke.mockImplementation((command, args) => flow.invoke(command, args));
  flow.holdStartup();
  render(<App />);
  await act(async () => {
    flow.resolveStartup(startupRead);
    await flow.invoke("accept_opened_schedule", {
      path: startup.path,
      contents: startup.contents,
    });
  });
  await waitForAppReady();
  await dismissFirstRunIfPresent();
  return { flow, document: parsed.document };
}

export async function mountWorkspaceApp(
  options: {
    document: ScheduleDocument;
    workspacePath: string;
    schedulePath: string;
    scheduleContents: string;
    waitForTaskLabel: string;
    prepareFlow?: (flow: AppDomInvoke) => void;
  },
  invoke: ReturnType<typeof import("vitest").vi.fn<ScheduleFileTauriInvoke>>,
) {
  const flow = createAppDomInvoke(options.document);
  const startupRead = {
    path: options.schedulePath,
    workspacePath: options.workspacePath,
    sample: false as const,
    contents: options.scheduleContents,
    error: null,
    draftText: null,
    transientMain: false,
  };
  options.prepareFlow?.(flow);
  flow.setStartupRead(startupRead);
  flow.setDisk(options.schedulePath, options.scheduleContents);
  invoke.mockImplementation((command, args) => flow.invoke(command, args));
  flow.holdStartup();
  render(<App />);
  await act(async () => {
    flow.resolveStartup(startupRead);
    await flow.invoke("accept_opened_schedule", {
      path: options.schedulePath,
      contents: options.scheduleContents,
    });
  });
  await waitForAppReady();
  await waitFor(() =>
    expect(screen.getByText(options.waitForTaskLabel)).toBeInTheDocument(),
  );
  await dismissFirstRunIfPresent();
  return flow;
}

export function openMenu() {
  fireEvent.click(screen.getByTitle("メニュー"));
}

export async function openSettingsSection(section: string) {
  openMenu();
  const menus = await screen.findAllByRole("menu");
  const menu = menus[menus.length - 1]!;
  const settingsItem = within(menu)
    .getAllByRole("menuitem")
    .find((item) => {
      const text = item.textContent?.replace(/\s+/g, "") ?? "";
      return text === "設定" || text.startsWith("設定⌘") || text.startsWith("設定Ctrl");
    });
  if (!settingsItem) throw new Error("設定メニューが見つかりません");
  fireEvent.click(settingsItem);
  await flushMicrotasks(20);
  const settings = await screen.findByRole("dialog", { name: "設定" }, { timeout: 8000 });
  fireEvent.click(within(settings).getByRole("button", { name: section }));
  return settings;
}

export async function saveViaShortcut() {
  pressKey(window, { key: "s", ctrlKey: true });
}

export async function openCommandPalette() {
  pressKey(window, { key: "k", ctrlKey: true });
  return screen.findByRole("dialog", { name: "コマンド" });
}

export function seedFieldsWorkspaceOnFlow(
  flow: AppDomInvoke,
  wsPath: string,
  schedulePath: string,
  readExampleText: (relative: string) => string,
  canonicalText: (text: string) => string,
  options: { editableRelative?: string; editableBody?: string } = {},
) {
  const ws: Record<string, unknown> = {
    schemaVersion: 1,
    schedule: "schedule.json",
    fieldExtensions: ["sample.fields.json"],
  };
  if (options.editableRelative) {
    ws.editableFieldExtension = options.editableRelative;
  }
  flow.setDisk(wsPath, `${JSON.stringify(ws, null, 2)}\n`);
  flow.setDisk(schedulePath, canonicalText(readExampleText("fields.schedule.json")));
  flow.setDisk(
    join(dirname(wsPath), "sample.fields.json"),
    readExampleText("fields/sample.fields.json"),
  );
  if (options.editableRelative && options.editableBody) {
    flow.setDisk(join(dirname(wsPath), options.editableRelative), options.editableBody);
  }
}

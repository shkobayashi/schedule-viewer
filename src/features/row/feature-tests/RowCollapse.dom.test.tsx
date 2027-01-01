import { cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { parseScheduleText } from "../../schedule-file/model/parseScheduleText";
import {
  installMatchMedia,
  mountApp,
} from "../../../test-support/appDomMount";
import {
  installDomFlowPrereqs,
  seedRegressionCatalogs,
} from "../../../test-support/scheduleFileFlowTestEnv";
import type { ScheduleFileTauriInvoke } from "../../../test-support/scheduleFileFlowInvoke";
import { readRegressionText } from "../../../test-support/searchErrorKeysFixtures";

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
    onDragDropEvent: () => Promise.resolve(() => undefined),
    setTitle: vi.fn().mockResolvedValue(undefined),
  }),
}));

vi.mock("@tauri-apps/api/app", () => ({
  getVersion: async () => "1.12.1",
}));

vi.mock("@tauri-apps/api/event", () => ({
  listen: vi.fn(async () => () => undefined),
}));

function sidebarTaskRow(taskName: string): HTMLElement {
  for (const row of document.querySelectorAll(".sidebar-row.task")) {
    if (!(row instanceof HTMLElement)) continue;
    const label = row.querySelector(".row-label-text");
    if (label?.textContent === taskName) return row;
  }
  throw new Error(`sidebar task row missing: ${taskName}`);
}

function querySidebarTaskRow(taskName: string): HTMLElement | null {
  for (const row of document.querySelectorAll(".sidebar-row.task")) {
    if (!(row instanceof HTMLElement)) continue;
    const label = row.querySelector(".row-label-text");
    if (label?.textContent === taskName) return row;
  }
  return null;
}

describe("row collapse (NAV-04)", () => {
  beforeEach(() => {
    installDomFlowPrereqs();
    installMatchMedia();
    seedRegressionCatalogs(readRegressionText);
    if (!Element.prototype.scrollIntoView) {
      Element.prototype.scrollIntoView = () => undefined;
    }
    document.documentElement.style.setProperty("--s", "1");
  });

  afterEach(() => {
    cleanup();
  });

  // feature: NAV-04
  // spec: NAV-04-HIDE-DESCENDANTS NAV-04-TRIANGLE-TOGGLE
  it("hides descendant tasks when collapsing 計画 and shows 調査 again after expand", async () => {
    const scheduleText = readRegressionText("smoke.schedule.json");
    const parsed = parseScheduleText(scheduleText);
    if (!parsed.ok) throw new Error(parsed.message);
    const path = "/tmp/row-collapse/nav-04-smoke.json";
    await mountApp({ path, contents: parsed.canonicalJson }, invoke);

    expect(sidebarTaskRow("調査")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "計画 を折りたたむ" }));

    await waitFor(() => {
      expect(querySidebarTaskRow("調査")).toBeNull();
    });

    fireEvent.click(screen.getByRole("button", { name: "計画 を展開" }));

    await waitFor(() => {
      expect(querySidebarTaskRow("調査")).not.toBeNull();
    });
    expect(sidebarTaskRow("調査")).toBeTruthy();
  });

  // feature: NAV-04
  // spec: NAV-04-HIDE-DESCENDANTS
  it("hides descendant tasks when collapsing 前半", async () => {
    const scheduleText = readRegressionText("smoke.schedule.json");
    const parsed = parseScheduleText(scheduleText);
    if (!parsed.ok) throw new Error(parsed.message);
    const path = "/tmp/row-collapse/nav-04-group-front.json";
    await mountApp({ path, contents: parsed.canonicalJson }, invoke);

    expect(sidebarTaskRow("調査")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "前半 を折りたたむ" }));

    await waitFor(() => {
      expect(querySidebarTaskRow("調査")).toBeNull();
    });
  });
});
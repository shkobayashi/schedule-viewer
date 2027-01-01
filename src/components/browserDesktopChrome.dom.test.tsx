import { useEffect, useState } from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { isTauri } from "@tauri-apps/api/core";
import { AppMenu } from "../features/commands/components/AppMenu";
import { CommandPalette } from "../features/commands/components/CommandPalette";
import { FirstRunHintCard } from "../features/onboarding/components/FirstRunHintCard";
import { SettingsDesktopSectionButtons } from "../app/layout/SettingsDesktopSectionButtons";
import { SettingsDialog } from "../app/layout/SettingsDialog";
import { DEFAULT_SIDEBAR_COLUMNS } from "../features/settings/model/viewPreferences";
import { useDesktopFirstRunSession } from "../features/onboarding/hooks/useDesktopFirstRunSession";
import {
  scheduleFilePoll,
  scheduleFilterWrite,
  shouldAttachDesktopFileBridge,
} from "../features/schedule-file/model/browserFileBridge";
import { EXTERNAL_RELOAD_POLL_MS, RECOVERY_DEBOUNCE_MS } from "../features/schedule-file/model/constants";
import { installBrowserFileDropGuard } from "../features/schedule-file/io/browserFileDropGuard";
import {
  desktopFirstRunVisibility,
  isDesktopFirstRunRuntime,
} from "../features/onboarding/model/firstRunGuidance";

vi.mock("@tauri-apps/api/core", () => ({
  isTauri: vi.fn(() => false),
  invoke: vi.fn(),
}));

vi.mock("@tauri-apps/api/app", () => ({
  getVersion: vi.fn(async () => "1.12.1"),
}));

function FirstRunProbe({
  mode,
  tauri,
  dirty,
}: {
  mode: string;
  tauri: boolean;
  dirty: boolean;
}) {
  const session = useDesktopFirstRunSession();
  const chrome = desktopFirstRunVisibility({
    desktopRuntime: isDesktopFirstRunRuntime(tauri, mode),
    dismissed: session.dismissed,
    checklist: session.checklist,
    startupSettled: true,
    saveHintCompleted: session.saveHintCompleted,
    isDirty: dirty,
    commandKey: false,
    recentMenuEmpty: true,
  });
  return (
    <div>
      {chrome.showCard ? (
        <FirstRunHintCard
          commandKey={false}
          showingSample
          checklist={session.checklist}
          showPrepareLlmSteps={false}
          hasOpenedScheduleFile={session.checklist.prepareSchedule}
          onDismiss={session.dismiss}
          onPrepareWithLlm={() => undefined}
          onOpenExistingJson={() => undefined}
          onOpenGuide={() => session.markStep("guide")}
          onOpenMcpSettings={() => session.markStep("mcp")}
        />
      ) : null}
      {chrome.saveHint ? <p>{chrome.saveHint}</p> : null}
      <button type="button" onClick={() => session.markStep("prepareSchedule")}>
        ファイルを開いた
      </button>
      <button type="button" onClick={session.markSaved}>
        保存する
      </button>
    </div>
  );
}

const menuHandlers = {
  onOpen: vi.fn(),
  onSave: vi.fn(),
  onSaveAs: vi.fn(),
  onExportHtml: vi.fn(),
  onShowJson: vi.fn(),
  onShowDiff: vi.fn(),
  onCopyDiff: vi.fn(),
  onOpenSettings: vi.fn(),
  onOpenGuide: vi.fn(),
  onOpenShortcuts: vi.fn(),
  onOpenRecent: vi.fn(),
  onClearRecentHistory: vi.fn(),
};

describe("desktop first-run wiring", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.mocked(isTauri).mockReturnValue(false);
  });

  afterEach(() => {
    localStorage.clear();
  });

  // feature: NAV-09
  it("hides the first-run card after dismiss across a remount", () => {
    const first = render(<FirstRunProbe mode="development" tauri dirty={false} />);
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "閉じる" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    first.unmount();
    render(<FirstRunProbe mode="development" tauri dirty={false} />);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  // feature: NAV-09
  it("shows the save hint while the document is dirty and clears it after save", () => {
    render(<FirstRunProbe mode="development" tauri dirty />);
    expect(screen.getByText("保存は ☰ または Ctrl+S")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "保存する" }));
    expect(screen.queryByText("保存は ☰ または Ctrl+S")).not.toBeInTheDocument();
  });

  // feature: NAV-09
  it("keeps the card when only the prepare item is checked", () => {
    render(<FirstRunProbe mode="development" tauri dirty={false} />);
    fireEvent.click(screen.getByRole("button", { name: "ある JSON を開く" }));
    expect(screen.getByRole("button", { name: "LLM で作る" })).toBeEnabled();
    fireEvent.click(screen.getByRole("button", { name: "ファイルを開いた" }));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "LLM で作る" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "操作の案内を読む" })).toBeEnabled();
    fireEvent.click(screen.getByRole("button", { name: "操作の案内を読む" }));
    fireEvent.click(screen.getByRole("button", { name: "LLM（MCP）とつなぐ" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  // feature: NAV-09
  it("omits the first-run card and save hint in the browser runtime", () => {
    render(<FirstRunProbe mode="development" tauri={false} dirty />);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.queryByText("保存は ☰ または Ctrl+S")).not.toBeInTheDocument();
    expect(screen.queryByText("はじめての起動")).not.toBeInTheDocument();
  });

  // feature: NAV-09
  it("shows the first-run card in the screenshot runtime without Tauri", () => {
    render(<FirstRunProbe mode="manual-screenshot" tauri={false} dirty={false} />);
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByText("はじめての起動")).toBeInTheDocument();
  });
});

describe("browser menu and settings", () => {
  beforeEach(() => {
    vi.mocked(isTauri).mockReturnValue(false);
    Element.prototype.scrollIntoView = () => undefined;
  });

  // feature: NAV-09, FILE-09
  it("shows a disabled recent-files row and the empty hint on the desktop menu", () => {
    vi.mocked(isTauri).mockReturnValue(true);
    render(
      <AppMenu
        {...menuHandlers}
        recentFilesStore={{ schedules: [], workspaces: [] }}
        recentFilesEmptyHint="ファイルを開くとここに並びます"
      />,
    );
    fireEvent.click(screen.getByTitle("メニュー"));
    const recent = screen.getByRole("menuitem", { name: /最近開いたファイル/ });
    expect(recent).toBeDisabled();
    expect(screen.getByText("ファイルを開くとここに並びます")).toBeInTheDocument();
    expect(screen.queryByRole("menuitem", { name: "履歴を消す" })).not.toBeInTheDocument();
  });

  // feature: FILE-09
  it("omits recent files and clear history from the browser menu and palette", () => {
    render(
      <AppMenu
        {...menuHandlers}
        recentFilesStore={{
          schedules: ["/tmp/a.json"],
          workspaces: [],
        }}
        recentFilesEmptyHint={null}
      />,
    );
    fireEvent.click(screen.getByTitle("メニュー"));
    expect(screen.queryByRole("menuitem", { name: /最近開いたファイル/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("menuitem", { name: "履歴を消す" })).not.toBeInTheDocument();

    render(
      <CommandPalette
        open
        onClose={vi.fn()}
        onRun={vi.fn()}
        context={{
          fileBusy: false,
          isTauriDesktop: false,
          recentFilesStore: {
            schedules: ["/tmp/a.json"],
            workspaces: [],
          },
          storeDistribution: false,
          canUndo: false,
          canRedo: false,
          selectedTaskId: null,
          selectedTaskCount: 0,
          linkSourceId: null,
          linkKind: null,
          lineageActive: false,
          selectedBubbleId: null,
          speechBubbleTextEditing: false,
          speechBubbleTargetRowId: null,
          speechBubbleTargetRowKind: null,
          visibleSpeechBubbleCount: 0,
          bubblesHidden: false,
          filterPanelOpen: false,
        }}
      />,
    );
    expect(screen.queryByRole("option", { name: /最近開いたファイル/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("option", { name: "履歴を消す" })).not.toBeInTheDocument();
    expect(screen.queryByText("a.json")).not.toBeInTheDocument();
  });

  const settingsCatalog = {
    settings: { selectedCatalogId: null, catalogs: [] },
    selectedCatalogLabel: null,
    onImport: vi.fn(async () => {}),
    onSelectCatalog: vi.fn(async () => {}),
    onDeleteCatalog: vi.fn(async () => {}),
    onOpenEditor: vi.fn(),
  };

  function renderSettingsDialog() {
    return render(
      <SettingsDialog
        open
        memberCatalog={settingsCatalog}
        statusCatalog={settingsCatalog}
        colorCatalog={settingsCatalog}
        calendarCatalog={{
          settings: { selectedCatalogId: null, catalogs: [] },
          selectedCatalogLabel: null,
          loadError: null,
          onImport: async () => {},
          onSelectCatalog: async () => {},
          onDeleteCatalog: async () => {},
          onCreateBlank: async () => {},
          onCopySelected: async () => {},
          readSelectedBody: async () => null,
        }}
        displayScalePreference="auto"
        onDisplayScaleChange={vi.fn()}
        colorSchemePreference="system"
        onColorSchemeChange={vi.fn()}
        rowDensity="comfortable"
        onRowDensityChange={vi.fn()}
        bubbleBorderWidth="standard"
        onBubbleBorderWidthChange={vi.fn()}
        showLightningLine={false}
        onShowLightningLineChange={vi.fn()}
        sidebarColumns={DEFAULT_SIDEBAR_COLUMNS}
        onSidebarColumnsChange={vi.fn()}
        onClose={vi.fn()}
      />,
    );
  }

  // feature: MCP-01
  it("opens settings in the browser without the screen-state button and shows that button when tauri is on", () => {
    vi.mocked(isTauri).mockReturnValue(false);
    const { rerender } = renderSettingsDialog();
    const dialog = screen.getByRole("dialog", { name: "設定" });
    expect(
      within(dialog).queryByRole("button", { name: "画面の状態を渡す" }),
    ).not.toBeInTheDocument();
    vi.mocked(isTauri).mockReturnValue(true);
    rerender(
      <SettingsDialog
        open
        memberCatalog={settingsCatalog}
        statusCatalog={settingsCatalog}
        colorCatalog={settingsCatalog}
        calendarCatalog={{
          settings: { selectedCatalogId: null, catalogs: [] },
          selectedCatalogLabel: null,
          loadError: null,
          onImport: async () => {},
          onSelectCatalog: async () => {},
          onDeleteCatalog: async () => {},
          onCreateBlank: async () => {},
          onCopySelected: async () => {},
          readSelectedBody: async () => null,
        }}
        displayScalePreference="auto"
        onDisplayScaleChange={vi.fn()}
        colorSchemePreference="system"
        onColorSchemeChange={vi.fn()}
        rowDensity="comfortable"
        onRowDensityChange={vi.fn()}
        bubbleBorderWidth="standard"
        onBubbleBorderWidthChange={vi.fn()}
        showLightningLine={false}
        onShowLightningLineChange={vi.fn()}
        sidebarColumns={DEFAULT_SIDEBAR_COLUMNS}
        onSidebarColumnsChange={vi.fn()}
        onClose={vi.fn()}
      />,
    );
    expect(
      within(screen.getByRole("dialog", { name: "設定" })).getByRole("button", {
        name: "画面の状態を渡す",
      }),
    ).toBeInTheDocument();
  });

  // feature: NAV-09
  it("omits the screen-state settings section in the browser", () => {
    const { rerender } = render(
      <SettingsDesktopSectionButtons section="display" onSelect={vi.fn()} />,
    );
    expect(screen.queryByRole("button", { name: "画面の状態を渡す" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "更新" })).not.toBeInTheDocument();
    vi.mocked(isTauri).mockReturnValue(true);
    rerender(<SettingsDesktopSectionButtons section="display" onSelect={vi.fn()} />);
    expect(screen.getByRole("button", { name: "画面の状態を渡す" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "更新" })).toBeInTheDocument();
  });
});

describe("FILE-12 save workspace menu", () => {
  beforeEach(() => {
    Element.prototype.scrollIntoView = () => undefined;
  });

  // feature: FILE-12
  it("omits 設定ファイルを保存 from the browser menu and palette", () => {
    vi.mocked(isTauri).mockReturnValue(false);
    render(<AppMenu {...menuHandlers} onSaveWorkspace={vi.fn()} />);
    fireEvent.click(screen.getByTitle("メニュー"));
    expect(
      screen.queryByRole("menuitem", { name: "設定ファイルを保存" }),
    ).not.toBeInTheDocument();
    render(
      <CommandPalette
        open
        onClose={vi.fn()}
        onRun={vi.fn()}
        context={{
          fileBusy: false,
          isTauriDesktop: false,
          recentFilesStore: { schedules: [], workspaces: [] },
          storeDistribution: false,
          canUndo: false,
          canRedo: false,
          selectedTaskId: null,
          selectedTaskCount: 0,
          linkSourceId: null,
          linkKind: null,
          lineageActive: false,
          selectedBubbleId: null,
          speechBubbleTextEditing: false,
          speechBubbleTargetRowId: null,
          speechBubbleTargetRowKind: null,
          visibleSpeechBubbleCount: 0,
          bubblesHidden: false,
          filterPanelOpen: false,
        }}
      />,
    );
    expect(
      screen.queryByRole("option", { name: "設定ファイルを保存" }),
    ).not.toBeInTheDocument();
  });

  // feature: FILE-12
  it("shows 設定ファイルを保存 after 別名保存 on the desktop menu", () => {
    vi.mocked(isTauri).mockReturnValue(true);
    render(<AppMenu {...menuHandlers} onSaveWorkspace={vi.fn()} />);
    fireEvent.click(screen.getByTitle("メニュー"));
    const items = screen.getAllByRole("menuitem").map((el) => el.textContent ?? "");
    const saveAsIndex = items.findIndex((t) => t.includes("別名保存"));
    const saveWsIndex = items.findIndex((t) => t.includes("設定ファイルを保存"));
    expect(saveAsIndex).toBeGreaterThanOrEqual(0);
    expect(saveWsIndex).toBeGreaterThan(saveAsIndex);
  });

  // feature: FILE-12
  it("disables 設定ファイルを保存 while file actions are locked", () => {
    vi.mocked(isTauri).mockReturnValue(true);
    render(
      <AppMenu
        {...menuHandlers}
        fileBusy
        onSaveWorkspace={vi.fn()}
      />,
    );
    fireEvent.click(screen.getByTitle("メニュー"));
    const item = screen.getByRole("menuitem", { name: "設定ファイルを保存" });
    expect(item).toBeDisabled();
  });
});

function BrowserWatchProbe() {
  const [polls, setPolls] = useState(0);
  const [writes, setWrites] = useState(0);
  useEffect(() => {
    const stopPoll = scheduleFilePoll(false, "/tmp/regression.schedule.json", () => {
      setPolls((count) => count + 1);
    }, EXTERNAL_RELOAD_POLL_MS);
    const stopWrite = scheduleFilterWrite(false, "/tmp/regression.schedule.json", () => {
      setWrites((count) => count + 1);
    }, RECOVERY_DEBOUNCE_MS);
    return () => {
      stopPoll();
      stopWrite();
    };
  }, []);
  return (
    <p>
      {polls}/{writes}/{shouldAttachDesktopFileBridge(false) ? "購読" : "購読しない"}
    </p>
  );
}

describe("browser does not watch or open dropped files", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  // feature: FILE-08
  it("prevents the browser from navigating when a file is dropped", () => {
    installBrowserFileDropGuard();
    const drop = new Event("drop", { bubbles: true, cancelable: true });
    const dragover = new Event("dragover", { bubbles: true, cancelable: true });
    window.dispatchEvent(dragover);
    window.dispatchEvent(drop);
    expect(dragover.defaultPrevented).toBe(true);
    expect(drop.defaultPrevented).toBe(true);
  });

  // feature: FILE-08
  it("does not subscribe to schedule drops outside Tauri", () => {
    const subscribe = vi.fn(() => () => undefined);
    expect(shouldAttachDesktopFileBridge(false)).toBe(false);
    if (shouldAttachDesktopFileBridge(false)) subscribe();
    expect(subscribe).not.toHaveBeenCalled();
    expect(shouldAttachDesktopFileBridge(true)).toBe(true);
  });

  // feature: SYNC-03, SYNC-01
  it("does not poll an external file or write filters in the browser", async () => {
    render(<BrowserWatchProbe />);
    await vi.advanceTimersByTimeAsync(EXTERNAL_RELOAD_POLL_MS * 4 + RECOVERY_DEBOUNCE_MS);
    expect(screen.getByText("0/0/購読しない")).toBeInTheDocument();
  });
});

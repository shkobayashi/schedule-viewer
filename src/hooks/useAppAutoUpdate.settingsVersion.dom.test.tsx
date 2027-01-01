import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { SettingsDialog } from "../app/layout/SettingsDialog";
import { DEFAULT_SIDEBAR_COLUMNS } from "../features/settings/model/viewPreferences";

vi.mock("@tauri-apps/api/core", () => ({
  isTauri: () => true,
  invoke: vi.fn(),
}));

vi.mock("@tauri-apps/api/app", () => ({
  getVersion: async () => "1.4.1",
}));

const catalog = {
  settings: { selectedCatalogId: null, catalogs: [] },
  selectedCatalogLabel: null,
  onImport: vi.fn(async () => {}),
  onSelectCatalog: vi.fn(async () => {}),
  onDeleteCatalog: vi.fn(async () => {}),
  onOpenEditor: vi.fn(),
};

describe("settings version in update flow harness", () => {
  beforeEach(() => {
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
  });

  // feature: SET-07
  it("TC-SET-07: shows the version on display, members, and updates in settings", async () => {
    render(
      <SettingsDialog
        open
        memberCatalog={catalog}
        statusCatalog={catalog}
        colorCatalog={catalog}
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
    const dialog = screen.getByRole("dialog", { name: "設定" });
    expect(await screen.findByText("バージョン 1.4.1")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "メンバー" }));
    expect(dialog).toHaveTextContent("バージョン 1.4.1");
    fireEvent.click(screen.getByRole("button", { name: "更新" }));
    expect(dialog).toHaveTextContent("バージョン 1.4.1");
  });
});

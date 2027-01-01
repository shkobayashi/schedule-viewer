import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import {
  catalogSelectionClearedMessage,
  MEMBER_CATALOG_LOAD_FAILURE_STATUS_LABEL,
} from "../../features/catalogs/model/catalogSelectionCleared";
import { BUILTIN_STATUS_ITEMS } from "../../core/catalog/statusCatalog";
import { StatusBar } from "./StatusBar";

describe("StatusBar cleared catalog notices", () => {
  it("shows the statuses cleared sentence and built-in three stay available via catalog hook", () => {
    render(
      <StatusBar
        fileName="plan.schedule.json"
        saveStatus="保存済み"
        saveStatusClickable={false}
        onSaveStatusClick={vi.fn()}
        membersCatalogLabel={null}
        membersCatalogError={null}
        statusesCatalogError={catalogSelectionClearedMessage("statuses")}
        fieldExtensionsCatalogError={null}
        calendarError={null}
        colorsCatalogError={null}
        tier="week"
        visibleTaskCount={1}
        totalTaskCount={1}
        showDeferredReload={false}
        onDeferredReload={vi.fn()}
        onOpenSettingsMembers={vi.fn()}
        onOpenSettingsCalendar={vi.fn()}
        onOpenShortcuts={vi.fn()}
      />,
    );
    expect(
      screen.getByText(catalogSelectionClearedMessage("statuses")),
    ).toBeInTheDocument();
    expect(BUILTIN_STATUS_ITEMS).toHaveLength(3);
  });

  it("shows the short member load-failure label with detail in title", () => {
    render(
      <StatusBar
        fileName="plan.schedule.json"
        saveStatus="保存済み"
        saveStatusClickable={false}
        onSaveStatusClick={vi.fn()}
        membersCatalogLabel={null}
        membersCatalogError="スキーマバージョン: 1 である必要があります"
        statusesCatalogError={null}
        fieldExtensionsCatalogError={null}
        calendarError={null}
        colorsCatalogError={null}
        tier="week"
        visibleTaskCount={1}
        totalTaskCount={1}
        showDeferredReload={false}
        onDeferredReload={vi.fn()}
        onOpenSettingsMembers={vi.fn()}
        onOpenSettingsCalendar={vi.fn()}
        onOpenShortcuts={vi.fn()}
      />,
    );
    const button = screen.getByRole("button", {
      name: MEMBER_CATALOG_LOAD_FAILURE_STATUS_LABEL,
    });
    expect(button).toHaveAttribute(
      "title",
      "スキーマバージョン: 1 である必要があります",
    );
  });
});
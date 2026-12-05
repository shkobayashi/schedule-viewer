import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { catalogSelectionClearedMessage } from "../model/catalogSelectionCleared";
import { BUILTIN_STATUS_ITEMS } from "../model/statusCatalog";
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
});
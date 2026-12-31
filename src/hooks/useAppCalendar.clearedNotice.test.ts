/** @vitest-environment jsdom */
import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { catalogSelectionClearedMessage } from "../features/catalogs/model/catalogSelectionCleared";
import * as calendarAppData from "../features/catalogs/io/calendarAppData";
import { useAppCalendar } from "./useAppCalendar";

describe("useAppCalendar cleared notice", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  // feature: SET-03c
  it("shows the cleared sentence when the selected catalog disappears", async () => {
    const load = vi.spyOn(calendarAppData, "loadAppCalendarSettings");
    const read = vi.spyOn(calendarAppData, "readCalendarCatalog");
    const select = vi.spyOn(calendarAppData, "setSelectedCalendarCatalog");

    load
      .mockResolvedValueOnce({
        selectedCatalogId: "jp-2026",
        catalogs: [
          { id: "jp-2026", label: "jp-2026" },
          { id: "other", label: "other" },
        ],
      })
      .mockResolvedValueOnce({
        selectedCatalogId: null,
        catalogs: [{ id: "other", label: "other" }],
      })
      .mockResolvedValueOnce({
        selectedCatalogId: "other",
        catalogs: [{ id: "other", label: "other" }],
      });
    read.mockResolvedValue({
      schemaVersion: 1,
      weekends: ["sat", "sun"],
      nonWorkingDays: [],
      workingDays: [],
    });
    select.mockResolvedValue(undefined);

    const { result } = renderHook(() => useAppCalendar());

    await waitFor(() => {
      expect(result.current.settings.selectedCatalogId).toBe("jp-2026");
    });

    await act(async () => {
      await result.current.refresh();
    });

    await waitFor(() => {
      expect(result.current.error).toBe(catalogSelectionClearedMessage("calendars"));
    });

    await act(async () => {
      await result.current.selectCatalog("other");
    });

    await waitFor(() => {
      expect(result.current.error).toBeNull();
    });
  });
});
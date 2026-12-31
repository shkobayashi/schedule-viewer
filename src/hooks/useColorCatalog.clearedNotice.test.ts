/** @vitest-environment jsdom */
import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { catalogSelectionClearedMessage } from "../features/catalogs/model/catalogSelectionCleared";
import * as colorAppData from "../features/catalogs/io/colorAppData";
import { useColorCatalog } from "./useColorCatalog";

describe("useColorCatalog cleared notice", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("clears the status-bar sentence when the user selects another catalog", async () => {
    const load = vi.spyOn(colorAppData, "loadAppColorsSettings");
    const read = vi.spyOn(colorAppData, "readColorCatalog");
    const select = vi.spyOn(colorAppData, "setSelectedColorCatalog");

    load
      .mockResolvedValueOnce({
        selectedCatalogId: "gone",
        catalogs: [
          { id: "gone", label: "Gone" },
          { id: "other", label: "Other" },
        ],
      })
      .mockResolvedValueOnce({
        selectedCatalogId: null,
        catalogs: [{ id: "other", label: "Other" }],
      })
      .mockResolvedValueOnce({
        selectedCatalogId: "other",
        catalogs: [{ id: "other", label: "Other" }],
      });
    read.mockResolvedValue({ schemaVersion: 1, colors: [] });
    select.mockResolvedValue(undefined);

    const { result } = renderHook(() => useColorCatalog());

    await waitFor(() => {
      expect(result.current.settings.selectedCatalogId).toBe("gone");
    });

    await act(async () => {
      await result.current.refresh();
    });

    await waitFor(() => {
      expect(result.current.error).toBe(catalogSelectionClearedMessage("colors"));
    });

    await act(async () => {
      await result.current.selectCatalog("other");
    });

    await waitFor(() => {
      expect(result.current.error).toBeNull();
    });
  });
});
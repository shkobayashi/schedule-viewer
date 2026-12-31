/** @vitest-environment jsdom */
import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { catalogSelectionClearedMessage } from "../features/catalogs/model/catalogSelectionCleared";
import { BUILTIN_STATUS_ITEMS } from "../core/catalog/statusCatalog";
import * as statusAppData from "../features/catalogs/io/statusAppData";
import { useStatusCatalog } from "./useStatusCatalog";

describe("useStatusCatalog cleared notice", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(statusAppData, "seedBuiltinStatusCatalogOnce").mockResolvedValue(
      false,
    );
    vi.spyOn(statusAppData, "readStatusCatalog").mockResolvedValue({
      schemaVersion: 2,
      statuses: [...BUILTIN_STATUS_ITEMS],
    });
  });

  it("exposes the built-in three and the cleared sentence after the list is removed", async () => {
    const load = vi.spyOn(statusAppData, "loadAppStatusesSettings");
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
      });

    const { result } = renderHook(() => useStatusCatalog());

    await waitFor(() => {
      expect(result.current.settings.selectedCatalogId).toBe("gone");
    });

    await act(async () => {
      await result.current.refresh();
    });

    await waitFor(() => {
      expect(result.current.statuses).toEqual(BUILTIN_STATUS_ITEMS);
      expect(result.current.error).toBe(
        catalogSelectionClearedMessage("statuses"),
      );
    });
  });
});
import { beforeEach, describe, expect, it, vi } from "vitest";

const invokeMock = vi.hoisted(() => vi.fn().mockResolvedValue(undefined));

vi.mock("@tauri-apps/api/core", () => ({
  invoke: invokeMock,
  isTauri: () => true,
}));

describe("adoptMemberCatalogIfPlainUnset", () => {
  beforeEach(() => {
    invokeMock.mockClear();
  });

  it("invokes adopt_member_catalog_if_plain_unset with the catalog id", async () => {
    const { adoptMemberCatalogIfPlainUnset } = await import("./memberAppData");
    await adoptMemberCatalogIfPlainUnset("sample-team");
    expect(invokeMock).toHaveBeenCalledWith(
      "adopt_member_catalog_if_plain_unset",
      { catalogId: "sample-team" },
    );
  });
});
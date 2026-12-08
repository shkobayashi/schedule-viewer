import { afterEach, describe, expect, it, vi } from "vitest";
import * as memberAppData from "./memberAppData";
import {
  adoptMemberCatalogIfPlainUnset,
  deleteMemberCatalog,
  importMemberCatalog,
  readMemberCatalog,
  seedSampleMemberCatalogOnce,
  stripUtf8Bom,
} from "./memberAppData";

const memory = new Map<string, string>();

function installLocalStorage() {
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => memory.get(key) ?? null,
    setItem: (key: string, value: string) => {
      memory.set(key, value);
    },
    removeItem: (key: string) => {
      memory.delete(key);
    },
  });
}

afterEach(() => {
  memory.clear();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

/** App.tsx と同じ: 今回 seed したときだけ adopt する。 */
async function memberCatalogStartupLikeApp(
  catalogId: string,
  sample: string,
): Promise<void> {
  const seeded = await seedSampleMemberCatalogOnce(catalogId, sample);
  if (seeded) {
    await adoptMemberCatalogIfPlainUnset(catalogId);
  }
}

describe("stripUtf8Bom", () => {
  it("drops a leading BOM and leaves other text unchanged", () => {
    expect(stripUtf8Bom("\uFEFF{\"a\":1}")).toBe('{"a":1}');
    expect(stripUtf8Bom('{"a":1}')).toBe('{"a":1}');
  });
});

describe("member catalog storage", () => {
  it("stores imported JSON without a BOM and reads it back", async () => {
    installLocalStorage();
    const body = `${"\uFEFF"}{"schemaVersion":1,"members":[{"id":"a","name":"田中"}]}`;
    await importMemberCatalog("team", body, false);
    const doc = await readMemberCatalog("team");
    expect(doc?.members[0]?.name).toBe("田中");
    expect(memory.get("schedule-viewer/members/catalogs")).not.toContain("\uFEFF");
  });

  it("imports the sample only once when two seeds overlap", async () => {
    installLocalStorage();
    const sample = '{"schemaVersion":1,"members":[{"id":"a","name":"田中"}]}';
    const [first, second] = await Promise.all([
      seedSampleMemberCatalogOnce("sample", sample),
      seedSampleMemberCatalogOnce("sample", sample),
    ]);
    expect((await readMemberCatalog("sample"))?.members).toHaveLength(1);
    expect(first || second).toBe(true);
    expect(first && second).toBe(false);
  });

  it("returns true on the first seed and false on later launches", async () => {
    installLocalStorage();
    const sample = '{"schemaVersion":1,"members":[{"id":"a","name":"田中"}]}';
    expect(await seedSampleMemberCatalogOnce("sample", sample)).toBe(true);
    expect(await seedSampleMemberCatalogOnce("sample", sample)).toBe(false);
  });

  it("returns true when catalog already exists but this webview seed flag is unset", async () => {
    installLocalStorage();
    const sample = '{"schemaVersion":1,"members":[{"id":"a","name":"田中"}]}';
    await importMemberCatalog("sample-team", sample, false);
    expect(memory.has("schedule-viewer/members/sample-seeded")).toBe(false);
    expect(await seedSampleMemberCatalogOnce("sample-team", sample)).toBe(true);
  });

  it("turns a storage failure into a user-facing error", async () => {
    vi.stubGlobal("localStorage", {
      getItem: () => null,
      setItem: () => {
        throw new Error("quota");
      },
      removeItem: () => {},
    });
    await expect(
      importMemberCatalog(
        "team",
        '{"schemaVersion":1,"members":[]}',
        false,
      ),
    ).rejects.toThrow("ブラウザの保存領域に書けませんでした。");
  });

  it("does not restore a sample catalog after it was removed", async () => {
    installLocalStorage();
    const sample = '{"schemaVersion":1,"members":[]}';
    expect(await seedSampleMemberCatalogOnce("sample", sample)).toBe(true);
    await deleteMemberCatalog("sample");
    expect(await seedSampleMemberCatalogOnce("sample", sample)).toBe(false);
    expect(await readMemberCatalog("sample")).toBeNull();
  });

  it("returns null when browser storage holds an empty body", async () => {
    installLocalStorage();
    await importMemberCatalog("empty", "", false);
    expect(await readMemberCatalog("empty")).toBeNull();
  });

  it("calls adopt when seed runs on this launch", async () => {
    installLocalStorage();
    const adoptSpy = vi
      .spyOn(memberAppData, "adoptMemberCatalogIfPlainUnset")
      .mockResolvedValue(undefined);
    const sample = '{"schemaVersion":1,"members":[{"id":"a","name":"田中"}]}';
    await memberCatalogStartupLikeApp("sample-team", sample);
    expect(adoptSpy).toHaveBeenCalledWith("sample-team");
  });

  it("lets both plain windows adopt on the first-run session", async () => {
    installLocalStorage();
    const sample = '{"schemaVersion":1,"members":[{"id":"a","name":"田中"}]}';
    const adoptSpy = vi
      .spyOn(memberAppData, "adoptMemberCatalogIfPlainUnset")
      .mockResolvedValue(undefined);
    await memberCatalogStartupLikeApp("sample-team", sample);
    expect(adoptSpy).toHaveBeenCalledTimes(1);
    memory.delete("schedule-viewer/members/sample-seeded");
    adoptSpy.mockClear();
    await memberCatalogStartupLikeApp("sample-team", sample);
    expect(adoptSpy).toHaveBeenCalledWith("sample-team");
  });

  it("does not call adopt when seed already ran on a prior launch", async () => {
    installLocalStorage();
    const sample = '{"schemaVersion":1,"members":[{"id":"a","name":"田中"}]}';
    expect(await seedSampleMemberCatalogOnce("sample-team", sample)).toBe(true);
    const adoptSpy = vi
      .spyOn(memberAppData, "adoptMemberCatalogIfPlainUnset")
      .mockResolvedValue(undefined);
    await memberCatalogStartupLikeApp("sample-team", sample);
    expect(adoptSpy).not.toHaveBeenCalled();
  });

  it("does not adopt on a later launch after the user cleared catalog selection", async () => {
    installLocalStorage();
    const sample = '{"schemaVersion":1,"members":[{"id":"a","name":"田中"}]}';
    await memberCatalogStartupLikeApp("sample-team", sample);
    memory.delete("schedule-viewer/members/selected");
    const adoptSpy = vi
      .spyOn(memberAppData, "adoptMemberCatalogIfPlainUnset")
      .mockResolvedValue(undefined);
    await memberCatalogStartupLikeApp("sample-team", sample);
    expect(adoptSpy).not.toHaveBeenCalled();
  });
});

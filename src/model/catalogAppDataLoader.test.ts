import { afterEach, describe, expect, it, vi } from "vitest";
import * as memberAppData from "./memberAppData";
import {
  BROWSER_STORAGE_ERROR,
  DUPLICATE_CATALOG_ERROR,
  EMPTY_CATALOG_ID_ERROR,
  createCatalogAppDataAccess,
  createCatalogSeedOnce,
} from "./catalogAppDataLoader";

const memory = new Map<string, string>();

function installMemberLikeLocalStorage() {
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

function memberLikeBrowserAccess() {
  return createCatalogAppDataAccess({
    browser: {
      catalogs: "schedule-viewer/members/catalogs",
      selected: "schedule-viewer/members/selected",
      seedFlag: "schedule-viewer/members/sample-seeded",
    },
    tauri: {
      getSettings: "get_members_settings",
      readCatalog: "read_member_catalog",
      importCatalog: "import_member_catalog",
      deleteCatalog: "delete_member_catalog",
      setSelectedCatalog: "set_selected_member_catalog",
      saveJson: "save_member_catalog_json",
      writeAtPath: "write_member_at_path",
    },
    maxImportBytes: 1024 * 1024,
    importTooLargeError: "too big",
    defaultIdFromFilename: "members",
  });
}

/** 両方が空一覧を読み終わるまで import を止め、本番の同時 seed 競合を再現する。 */
function memberLikeBrowserAccessWithImportRaceGate() {
  const base = memberLikeBrowserAccess();
  let emptyCatalogListReads = 0;
  let releaseImports: (() => void) | undefined;
  const importsUnblocked = new Promise<void>((resolve) => {
    releaseImports = resolve;
  });

  return {
    ...base,
    async loadAppSettings() {
      const settings = await base.loadAppSettings();
      if (settings.catalogs.length === 0) {
        emptyCatalogListReads += 1;
        if (emptyCatalogListReads >= 2) {
          releaseImports?.();
        }
      }
      return settings;
    },
    async importCatalog(
      catalogId: string,
      contents: string,
      overwrite: boolean,
    ) {
      await importsUnblocked;
      return base.importCatalog(catalogId, contents, overwrite);
    },
  };
}

afterEach(() => {
  memory.clear();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("catalogAppDataLoader", () => {
  // feature: SET-02, SET-08, SET-09
  it("exposes C0-pinned catalog import error strings", () => {
    expect(EMPTY_CATALOG_ID_ERROR).toBe("カタログ名が空です。");
    expect(DUPLICATE_CATALOG_ERROR).toBe("同じ名前のカタログが既にあります。");
    expect(BROWSER_STORAGE_ERROR).toBe(
      "ブラウザの保存領域に書けませんでした。",
    );
  });

  // feature: SET-02
  it("defaults catalog id from filename", () => {
    const access = createCatalogAppDataAccess({
      browser: {
        catalogs: "schedule-viewer/test/catalogs",
        selected: "schedule-viewer/test/selected",
      },
      tauri: {
        getSettings: "get_test_settings",
        readCatalog: "read_test",
        importCatalog: "import_test",
        deleteCatalog: "delete_test",
        setSelectedCatalog: "set_selected_test",
        saveJson: "save_test_json",
        writeAtPath: "write_test_at_path",
      },
      maxImportBytes: 1024,
      importTooLargeError: "too big",
      defaultIdFromFilename: "fallback",
    });
    expect(access.catalogIdFromFilename("  ")).toBe("fallback");
    expect(access.catalogIdFromFilename("team.json")).toBe("team");
  });

  // feature: SET-02, SET-08, SET-09
  it("treats empty browser catalog body as missing", async () => {
    const memory = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => memory.get(key) ?? null,
      setItem: (key: string, value: string) => {
        memory.set(key, value);
      },
      removeItem: (key: string) => {
        memory.delete(key);
      },
    });
    const access = createCatalogAppDataAccess({
      browser: {
        catalogs: "schedule-viewer/test-empty/catalogs",
        selected: "schedule-viewer/test-empty/selected",
      },
      tauri: {
        getSettings: "get_test_settings",
        readCatalog: "read_test",
        importCatalog: "import_test",
        deleteCatalog: "delete_test",
        setSelectedCatalog: "set_selected_test",
        saveJson: "save_test_json",
        writeAtPath: "write_test_at_path",
      },
      maxImportBytes: 1024,
      importTooLargeError: "too big",
      defaultIdFromFilename: "fallback",
    });
    await access.importCatalog("team", "", false);
    await expect(access.readCatalogText("team")).resolves.toBeNull();
    vi.unstubAllGlobals();
  });

  it("lets two concurrent seeds finish when the second import hits duplicate", async () => {
    installMemberLikeLocalStorage();
    const access = memberLikeBrowserAccessWithImportRaceGate();
    const setSelectedSpy = vi.spyOn(access, "setSelectedCatalog");
    const inFlightA = { current: null as Promise<boolean> | null };
    const inFlightB = { current: null as Promise<boolean> | null };
    const seedA = createCatalogSeedOnce(access, inFlightA);
    const seedB = createCatalogSeedOnce(access, inFlightB);
    const sample =
      '{"schemaVersion":1,"members":[{"id":"tanaka","name":"田中"}]}';

    const [first, second] = await Promise.all([
      seedA("sample-team", sample),
      seedB("sample-team", sample),
    ]);

    expect(first).toBe(true);
    expect(second).toBe(true);
    expect(setSelectedSpy).toHaveBeenCalledTimes(1);
    expect((await access.loadAppSettings()).catalogs).toHaveLength(1);
  });

  it("runs adopt for both windows after a duplicate seed race", async () => {
    installMemberLikeLocalStorage();
    const access = memberLikeBrowserAccessWithImportRaceGate();
    const inFlightA = { current: null as Promise<boolean> | null };
    const inFlightB = { current: null as Promise<boolean> | null };
    const seedA = createCatalogSeedOnce(access, inFlightA);
    const seedB = createCatalogSeedOnce(access, inFlightB);
    const sample =
      '{"schemaVersion":1,"members":[{"id":"tanaka","name":"田中"}]}';
    const adoptSpy = vi
      .spyOn(memberAppData, "adoptMemberCatalogIfPlainUnset")
      .mockResolvedValue(undefined);

    const startup = async (
      seed: (catalogId: string, contents: string) => Promise<boolean>,
    ) => {
      await seed("sample-team", sample);
      await memberAppData.adoptMemberCatalogIfPlainUnset("sample-team");
    };

    await Promise.all([startup(seedA), startup(seedB)]);
    expect(adoptSpy).toHaveBeenCalledTimes(2);
  });
});

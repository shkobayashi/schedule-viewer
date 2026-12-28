import { afterEach, describe, expect, it, vi } from "vitest";
import {
  deleteCalendarCatalog,
  importCalendarCatalog,
  loadAppCalendarSettings,
  readCalendarCatalog,
  setSelectedCalendarCatalog,
} from "./calendarAppData";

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

const validCalendar = JSON.stringify({
  schemaVersion: 1,
  weekends: ["sat", "sun"],
  nonWorkingDays: [{ date: "2026-01-01", name: "元日" }],
  workingDays: [],
});

afterEach(() => {
  memory.clear();
  vi.unstubAllGlobals();
});

describe("calendar app storage", () => {
  // feature: SET-03
  it("stores imported JSON under calendars and reads it back", async () => {
    installLocalStorage();
    await importCalendarCatalog("jp-2026", validCalendar, false);
    await setSelectedCalendarCatalog("jp-2026");
    const doc = await readCalendarCatalog("jp-2026");
    expect(doc?.nonWorkingDays[0]?.date).toBe("2026-01-01");
    const settings = await loadAppCalendarSettings();
    expect(settings.selectedCatalogId).toBe("jp-2026");
    expect(settings.catalogs.map((c) => c.id)).toContain("jp-2026");
  });

  // feature: SET-03, SET-03b
  it("keeps two catalogs when deleting one selection only clears the selected id", async () => {
    installLocalStorage();
    await importCalendarCatalog("a", validCalendar, false);
    await importCalendarCatalog("b", validCalendar, false);
    await setSelectedCalendarCatalog("a");
    await deleteCalendarCatalog("a");
    const settings = await loadAppCalendarSettings();
    expect(settings.catalogs.map((c) => c.id)).toEqual(["b"]);
    expect(settings.selectedCatalogId).toBeNull();
    expect(await readCalendarCatalog("b")).not.toBeNull();
  });

  // feature: SET-03
  it("migrates legacy body and label keys once", async () => {
    installLocalStorage();
    memory.set("schedule-viewer/calendar/body", validCalendar);
    memory.set("schedule-viewer/calendar/label", "jp-2026.calendar.json");
    const settings = await loadAppCalendarSettings();
    expect(settings.catalogs.map((c) => c.id)).toEqual(["jp-2026"]);
    expect(settings.selectedCatalogId).toBe("jp-2026");
    expect(memory.has("schedule-viewer/calendar/body")).toBe(false);
    const again = await loadAppCalendarSettings();
    expect(again.catalogs.map((c) => c.id)).toEqual(["jp-2026"]);
  });
});
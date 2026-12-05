import { describe, expect, it } from "vitest";
import {
  defaultScheduleFilterViewState,
  parseScheduleFilterPersistence,
  serializeScheduleFilterPersistence,
  viewStateFromPersistence,
} from "./scheduleFilterPersistence";

const PATH = "/tmp/project/schedule.json";

type WindowFilterEntry = {
  label: string;
  viewJson: string | null;
};

function applyViewToEntry(
  entries: WindowFilterEntry[],
  label: string,
  view: ReturnType<typeof defaultScheduleFilterViewState>,
): WindowFilterEntry[] {
  const json = serializeScheduleFilterPersistence(PATH, view);
  return entries.map((entry) =>
    entry.label === label ? { ...entry, viewJson: json } : entry,
  );
}

function readViewForLabel(entries: WindowFilterEntry[], label: string) {
  const entry = entries.find((item) => item.label === label);
  if (!entry?.viewJson) return defaultScheduleFilterViewState();
  const parsed = parseScheduleFilterPersistence(entry.viewJson, PATH);
  if (!parsed.ok) return defaultScheduleFilterViewState();
  return viewStateFromPersistence(parsed.data);
}

describe("per-window filter persistence", () => {
  it("keeps two entries on the same path independent", () => {
    let entries: WindowFilterEntry[] = [
      { label: "main", viewJson: null },
      { label: "schedule-2", viewJson: null },
    ];
    const mainView = defaultScheduleFilterViewState();
    mainView.filters.assignee = "member-a";
    entries = applyViewToEntry(entries, "main", mainView);
    const otherView = readViewForLabel(entries, "schedule-2");
    expect(otherView.filters.assignee).toBe("all");
    expect(readViewForLabel(entries, "main").filters.assignee).toBe("member-a");
  });
});
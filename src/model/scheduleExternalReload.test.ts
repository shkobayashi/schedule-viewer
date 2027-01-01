import { describe, expect, it } from "vitest";
import {
  decideExternalReload,
  shouldKeepExternalReloadConfirmation,
} from "./scheduleExternalReload";
import { serializeScheduleDocument } from "../features/schedule-file/model/serializeScheduleDocument";
import {
  sampleCategories,
  sampleMilestoneGroups,
  sampleMilestones,
  SAMPLE_PROJECT_TITLE,
} from "../sample/schedule";

const baselineJson = serializeScheduleDocument(
  SAMPLE_PROJECT_TITLE,
  sampleCategories,
  sampleMilestoneGroups,
  sampleMilestones,
);

function withTitle(title: string): string {
  const data = JSON.parse(baselineJson) as { title: string };
  data.title = title;
  return JSON.stringify(data, null, 2);
}

describe("decideExternalReload", () => {
  // feature: SYNC-01
  it("returns invalid for broken JSON", () => {
    const result = decideExternalReload("{", baselineJson, false);
    expect(result.kind).toBe("invalid");
  });

  // feature: SYNC-01, FILE-04
  it("returns noop when canonical matches baseline", () => {
    const formatted = withTitle(SAMPLE_PROJECT_TITLE);
    const result = decideExternalReload(formatted, baselineJson, false);
    expect(result.kind).toBe("noop");
  });

  // feature: SYNC-01
  it("returns confirm when dirty and content differs", () => {
    const disk = withTitle("別タイトル");
    const result = decideExternalReload(disk, baselineJson, true);
    expect(result).toEqual({ kind: "confirm", diskContents: disk });
  });

  // feature: SYNC-01
  it("returns confirm when an edit dialog is open", () => {
    const disk = withTitle("別タイトル");
    const result = decideExternalReload(disk, baselineJson, false, true);
    expect(result).toEqual({ kind: "confirm", diskContents: disk });
  });

  // feature: SYNC-01, EDIT-21
  it("keeps a confirmation after an edit dialog saw the change", () => {
    expect(
      shouldKeepExternalReloadConfirmation({
        editDialogOpen: false,
        promptOpen: false,
        changeSeenWhileEditing: true,
      }),
    ).toBe(true);
    expect(
      shouldKeepExternalReloadConfirmation({
        editDialogOpen: false,
        promptOpen: true,
        changeSeenWhileEditing: false,
      }),
    ).toBe(true);
    expect(
      shouldKeepExternalReloadConfirmation({
        editDialogOpen: true,
        promptOpen: false,
        changeSeenWhileEditing: false,
      }),
    ).toBe(true);
  });

  // feature: SYNC-01, EDIT-21
  it("applies when no edit dialog saw the change and no confirmation is open", () => {
    expect(
      shouldKeepExternalReloadConfirmation({
        editDialogOpen: false,
        promptOpen: false,
        changeSeenWhileEditing: false,
      }),
    ).toBe(false);
  });

  // feature: SYNC-01
  it("returns apply when clean and content differs", () => {
    const disk = withTitle("別タイトル");
    const result = decideExternalReload(disk, baselineJson, false);
    expect(result.kind).toBe("apply");
    if (result.kind === "apply") {
      expect(result.document.title).toBe("別タイトル");
      expect(result.canonicalJson).not.toBe(baselineJson);
    }
  });
});

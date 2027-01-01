import { describe, expect, it } from "vitest";
import {
  decideRecoveryStartup,
  parseRecoveryDraft,
  startupContentKind,
} from "./scheduleRecovery";
import { serializeScheduleDocument } from "../features/schedule-file/model/serializeScheduleDocument";
import {
  SCHEDULE_FILE_NOT_FOUND,
  scheduleParentDirectory,
} from "./scheduleFile";
import {
  sampleScheduleParts,
  SAMPLE_PROJECT_TITLE,
} from "../sample/schedule";
import { SAMPLE_REFERENCE_TODAY } from "../sample/anchorSample";

const sampleParts = sampleScheduleParts(SAMPLE_REFERENCE_TODAY);
const baselineJson = serializeScheduleDocument(
  SAMPLE_PROJECT_TITLE,
  sampleParts.categories,
  sampleParts.milestoneGroups,
  sampleParts.milestones,
);

function draftJson(documentJson: string): string {
  return JSON.stringify({
    path: "/tmp/plan.json",
    baselineJson,
    documentJson,
  });
}

function withTitle(title: string): string {
  const data = JSON.parse(baselineJson) as { title: string };
  data.title = title;
  return JSON.stringify(data, null, 2);
}

describe("parseRecoveryDraft", () => {
  // feature: SYNC-03
  it("accepts a valid draft", () => {
    const doc = withTitle("編集中");
    const result = parseRecoveryDraft(draftJson(doc));
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.draft.path).toBe("/tmp/plan.json");
      expect(result.draft.documentJson).toBe(doc);
    }
  });

  // feature: SYNC-03
  it("rejects invalid document JSON", () => {
    const result = parseRecoveryDraft(
      draftJson("{"),
    );
    expect(result.ok).toBe(false);
  });
});

describe("scheduleParentDirectory", () => {
  // feature: SYNC-03
  it("returns the parent and skips a bare filename", () => {
    expect(scheduleParentDirectory("/tmp/plan.json")).toBe("/tmp");
    expect(scheduleParentDirectory("C:\\plans\\plan.json")).toBe("C:\\plans");
    expect(scheduleParentDirectory("plan.json")).toBeNull();
    expect(scheduleParentDirectory("/plan.json")).toBeNull();
  });
});

describe("decideRecoveryStartup", () => {
  const path = "/tmp/plan.json";

  // feature: SYNC-03
  it("returns none when nothing was open", () => {
    expect(decideRecoveryStartup(null, null, null, null).kind).toBe("none");
  });

  // feature: SYNC-03
  it("opens the saved file when there is no draft", () => {
    const action = decideRecoveryStartup(path, null, baselineJson, null);
    expect(action.kind).toBe("openSaved");
    if (action.kind === "openSaved") {
      expect(action.path).toBe(path);
      expect(action.baselineJson).toBe(baselineJson);
      expect(action.ignoredDraft).toBe(false);
    }
  });

  // feature: SYNC-03, FILE-04
  it("opens a saved file when only formatting differs", () => {
    const minified = JSON.stringify(JSON.parse(baselineJson));
    const action = decideRecoveryStartup(path, null, minified, null);
    expect(action.kind).toBe("openSaved");
    if (action.kind === "openSaved") {
      expect(action.baselineJson).toBe(baselineJson);
    }
  });

  // feature: SYNC-03
  it("restores when disk matches baseline", () => {
    const doc = withTitle("編集中");
    const action = decideRecoveryStartup(
      path,
      draftJson(doc),
      baselineJson,
      null,
    );
    expect(action.kind).toBe("restore");
    if (action.kind === "restore") {
      expect(action.document.title).toBe("編集中");
      expect(action.baselineJson).toBe(baselineJson);
    }
  });

  // feature: SYNC-03
  it("returns conflict when disk differs from baseline", () => {
    const doc = withTitle("編集中");
    const disk = withTitle("LLM更新");
    const action = decideRecoveryStartup(
      path,
      draftJson(doc),
      disk,
      null,
    );
    expect(action.kind).toBe("conflict");
  });

  // feature: SYNC-03
  it("returns invalidDraft for broken draft wrapper", () => {
    const action = decideRecoveryStartup(path, "{", baselineJson, null);
    expect(action.kind).toBe("invalidDraft");
  });

  // feature: SYNC-03
  it("returns missingWithEdits when the file is gone and a draft exists", () => {
    const doc = withTitle("編集中");
    const action = decideRecoveryStartup(
      path,
      draftJson(doc),
      null,
      SCHEDULE_FILE_NOT_FOUND,
    );
    expect(action.kind).toBe("missingWithEdits");
    if (action.kind === "missingWithEdits") {
      expect(action.document.title).toBe("編集中");
      expect(action.path).toBe(path);
    }
  });

  // feature: SYNC-03
  it("returns missingNotice when the saved file is gone", () => {
    const action = decideRecoveryStartup(
      path,
      null,
      null,
      SCHEDULE_FILE_NOT_FOUND,
    );
    expect(action.kind).toBe("missingNotice");
    if (action.kind === "missingNotice") {
      expect(action.ignoredDraft).toBe(false);
    }
  });

  // feature: SYNC-03
  it("uses the draft path when no last path was stored", () => {
    const doc = withTitle("編集中");
    const action = decideRecoveryStartup(null, draftJson(doc), baselineJson, null);
    expect(action.kind).toBe("restore");
    if (action.kind === "restore") {
      expect(action.path).toBe(path);
    }
  });

  // feature: SYNC-03
  it("ignores a draft for a different path and opens the remembered file", () => {
    const other = JSON.stringify({
      path: "/tmp/other.json",
      baselineJson,
      documentJson: withTitle("編集中"),
    });
    const action = decideRecoveryStartup(path, other, baselineJson, null);
    expect(action.kind).toBe("openSaved");
    if (action.kind === "openSaved") {
      expect(action.path).toBe(path);
      expect(action.ignoredDraft).toBe(true);
    }
  });

  // feature: SYNC-03, FILE-04
  it("restores when disk formatting differs but canonical matches", () => {
    const doc = withTitle("編集中");
    const minified = JSON.stringify(JSON.parse(baselineJson));
    const action = decideRecoveryStartup(path, draftJson(doc), minified, null);
    expect(action.kind).toBe("restore");
    if (action.kind === "restore") {
      expect(action.baselineJson).toBe(baselineJson);
    }
  });

  // feature: SYNC-03
  it("returns invalidDisk when the file fails validation", () => {
    const doc = withTitle("編集中");
    const action = decideRecoveryStartup(
      path,
      draftJson(doc),
      "{",
      null,
    );
    expect(action.kind).toBe("invalidDisk");
  });
});

describe("startupContentKind", () => {
  const path = "/tmp/plan.json";

  it("paints sample when nothing was open", () => {
    const action = decideRecoveryStartup(null, null, null, null);
    expect(startupContentKind(action, false)).toBe("sample");
  });

  it("paints the document when opening the saved file", () => {
    const action = decideRecoveryStartup(path, null, baselineJson, null);
    expect(startupContentKind(action, false)).toBe("document");
  });

  it("paints the document when restoring unsaved edits", () => {
    const doc = withTitle("編集中");
    const action = decideRecoveryStartup(
      path,
      draftJson(doc),
      baselineJson,
      null,
    );
    expect(startupContentKind(action, false)).toBe("document");
  });

  it("holds the body until the user chooses", () => {
    const doc = withTitle("編集中");
    const disk = withTitle("LLM更新");
    const action = decideRecoveryStartup(
      path,
      draftJson(doc),
      disk,
      null,
    );
    expect(startupContentKind(action, false)).toBe("hold");
  });

  it("paints sample when the file is missing and there is no draft", () => {
    const action = decideRecoveryStartup(
      path,
      null,
      null,
      SCHEDULE_FILE_NOT_FOUND,
    );
    expect(startupContentKind(action, false)).toBe("sample");
  });

  it("paints the document when the file is missing and a draft exists", () => {
    const doc = withTitle("編集中");
    const action = decideRecoveryStartup(
      path,
      draftJson(doc),
      null,
      SCHEDULE_FILE_NOT_FOUND,
    );
    expect(startupContentKind(action, false)).toBe("document");
  });

  it("paints sample when the draft is invalid", () => {
    const action = decideRecoveryStartup(path, "{", baselineJson, null);
    expect(startupContentKind(action, false)).toBe("sample");
  });

  it("paints sample when the file fails validation", () => {
    const doc = withTitle("編集中");
    const action = decideRecoveryStartup(
      path,
      draftJson(doc),
      "{",
      null,
    );
    expect(startupContentKind(action, false)).toBe("sample");
  });

  it("holds the body for a transient main window", () => {
    const action = decideRecoveryStartup(null, null, null, null);
    expect(startupContentKind(action, true)).toBe("hold");
  });
});

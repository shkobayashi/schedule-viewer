import { describe, expect, it } from "vitest";
import {
  catalogAppliedNote,
  catalogRemoveConfirmLines,
  catalogSavedMessage,
  catalogSaveErrorMessage,
  catalogSubtitle,
  colorCatalogEditorCopy,
  memberCatalogEditorCopy,
  statusCatalogEditorCopy,
} from "./catalogEditorCopy";

describe("catalogEditorCopy", () => {
  // feature: SET-02
  it("builds member applied notes for app modes", () => {
    expect(
      catalogAppliedNote(memberCatalogEditorCopy, {
        mode: "app",
        appliedCatalogId: "team",
        editingCatalogId: "team",
        workspaceAppliedNote: "",
      }),
    ).toBe(memberCatalogEditorCopy.appliedThis);
    expect(
      catalogAppliedNote(memberCatalogEditorCopy, {
        mode: "app",
        appliedCatalogId: null,
        editingCatalogId: "team",
        workspaceAppliedNote: "",
      }),
    ).toBe(memberCatalogEditorCopy.appliedNone);
  });

  // feature: SET-08
  it("adds dirty and in-use lines to remove confirm", () => {
    const lines = catalogRemoveConfirmLines(statusCatalogEditorCopy, {
      dirty: true,
      appliedCatalogId: "team",
      editingCatalogId: "team",
    });
    expect(lines[0]).toBe(statusCatalogEditorCopy.removeConfirmLead);
    expect(lines).toContain("下書きは保存しません。");
    expect(lines).toContain(statusCatalogEditorCopy.removeConfirmInUseExtra);
  });

  // feature: SET-08
  it("uses status workspace subtitle with file label", () => {
    expect(
      catalogSubtitle(statusCatalogEditorCopy, {
        mode: "workspace",
        workspaceFileLabel: "proj/statuses.json",
      }),
    ).toBe(
      "設定ファイルのステータス（proj/statuses.json）の項目を編集します。",
    );
  });

  // feature: SET-02, SET-08, SET-09
  it("formats save messages", () => {
    expect(catalogSavedMessage("team")).toBe("「team」を保存しました。");
    expect(catalogSaveErrorMessage(new Error("bad"))).toBe("bad");
    expect(catalogSaveErrorMessage(null)).toBe("保存に失敗しました。");
  });

  // feature: SET-09
  it("pins color radio group name", () => {
    expect(colorCatalogEditorCopy.radioGroupName).toBe("colorCatalogEdit");
  });
});

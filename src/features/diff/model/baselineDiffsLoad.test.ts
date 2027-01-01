import { beforeEach, describe, expect, it, vi } from "vitest";
import { documentToJsonString } from "../../../core/schedule/serialize";
import type {
  Category,
  ScheduleDocument,
  Task,
} from "../../../core/schedule/types";
import { SCHEDULE_SCHEMA_VERSION } from "../../../core/schedule/types";
import { loadBaselineDiffsText } from "./baselineDiffsLoad";

const tauri = vi.hoisted(() => ({
  isTauri: true,
  readOpen: vi.fn<() => Promise<string>>(),
}));

vi.mock("@tauri-apps/api/core", () => ({
  isTauri: () => tauri.isTauri,
}));

const fileRead = {
  resolveComparisonPath: async (filePath: string | null) => filePath,
  readOpenFile: () => tauri.readOpen(),
};

function load(
  filePath: string | null,
  baselineJson: string,
  screenJson: string,
) {
  return loadBaselineDiffsText(
    filePath,
    baselineJson,
    screenJson,
    undefined,
    fileRead,
  );
}

const TASK_A = "00000000-0000-4000-8000-00000000000a";
const CAT_A = "c1000001-0000-4000-8000-000000000001";
const GRP_A = "d1000001-0000-4000-8000-000000000001";
const PATH = "/data/plan.json";

function task(overrides: Partial<Task> & Pick<Task, "id" | "name">): Task {
  return {
    start: "2026-04-01",
    end: "2026-04-10",
    assigneeIds: [],
    status: "not-started",
    progress: 0,
    confidence: "committed",
    predecessors: [],
    milestoneId: null,
    ...overrides,
  };
}

function doc(categories: Category[], title = "計画"): ScheduleDocument {
  return {
    schemaVersion: SCHEDULE_SCHEMA_VERSION,
    title,
    milestoneGroups: [],
    milestones: [],
    categories,
  };
}

function design(tasks: Task[]): Category[] {
  return [{ id: CAT_A, name: "設計", groups: [{ id: GRP_A, name: "上流", tasks }] }];
}

const baseline = doc(design([task({ id: TASK_A, name: "基本設計" })]));
const screen = doc(design([task({ id: TASK_A, name: "基本設計rev" })]));
const baselineJson = documentToJsonString(baseline);
const screenJson = documentToJsonString(screen);
const CLASSIFICATION_TEXT = [
  "画面:",
  "",
  "変更 基本設計rev (00000000-0000-4000-8000-00000000000a)",
  "  場所: 設計 / 上流",
  "  name: 基本設計 → 基本設計rev",
  "",
  "ファイル: plan.json",
  "",
  "差はありません",
  "",
  "分類:",
  "画面のみ 変更 基本設計rev (00000000-0000-4000-8000-00000000000a)",
].join("\n");

describe("loadBaselineDiffsText", () => {
  beforeEach(() => {
    tauri.isTauri = true;
    tauri.readOpen.mockReset();
    tauri.readOpen.mockResolvedValue(baselineJson);
  });

  // feature: FILE-07
  it("returns the no-file message without Tauri and the classification text with Tauri", async () => {
    tauri.isTauri = false;
    await expect(load(PATH, baselineJson, screenJson)).resolves.toEqual({
      ok: false,
      message: "比べるファイルがありません",
      isError: false,
    });
    await expect(load(null, baselineJson, screenJson)).resolves.toEqual({
      ok: false,
      message: "比べるファイルがありません",
      isError: false,
    });

    tauri.isTauri = true;
    await expect(load(PATH, baselineJson, screenJson)).resolves.toEqual({
      ok: true,
      text: CLASSIFICATION_TEXT,
    });
  });

  // feature: FILE-07
  it("returns parse errors for baseline, screen, and file JSON", async () => {
    await expect(load(PATH, "{", screenJson)).resolves.toEqual({
      ok: false,
      message: "JSON の形式が正しくありません。",
      isError: true,
    });
    await expect(load(PATH, baselineJson, "{")).resolves.toEqual({
      ok: false,
      message: "JSON の形式が正しくありません。",
      isError: true,
    });
    tauri.readOpen.mockResolvedValue("{");
    await expect(load(PATH, baselineJson, screenJson)).resolves.toEqual({
      ok: false,
      message: "JSON の形式が正しくありません。",
      isError: true,
    });

    tauri.readOpen.mockResolvedValue(baselineJson);
    await expect(load(PATH, baselineJson, screenJson)).resolves.toEqual({
      ok: true,
      text: CLASSIFICATION_TEXT,
    });
  });

  // feature: FILE-07
  it("returns the read error and the classification text for the same documents", async () => {
    tauri.readOpen.mockRejectedValue(new Error("ディスクを読めません。"));
    await expect(load(PATH, baselineJson, screenJson)).resolves.toEqual({
      ok: false,
      message: "ディスクを読めません。",
      isError: true,
    });

    tauri.readOpen.mockResolvedValue(baselineJson);
    await expect(load(PATH, baselineJson, screenJson)).resolves.toEqual({
      ok: true,
      text: CLASSIFICATION_TEXT,
    });
  });
});

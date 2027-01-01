// 責務: 開いているファイルを読み、画面との差分を返す。

import { errorMessage } from "../../../shared/ui/errorMessage";
import {
  canCompareScheduleDiffOnDisk,
  readOpenScheduleFileForDiff,
} from "../io/scheduleDiffFileRead";
import {
  NO_OPEN_SCHEDULE_FILE_MESSAGE,
  collectScheduleDiffEntries,
  formatScheduleDiff,
} from "./scheduleDiff";
import type { ScheduleDiffEntry } from "./scheduleDiffEntry";

import { parseScheduleText } from "../../schedule-file/model/parseScheduleText";
import { safeScheduleJsonFilename } from "../../schedule-file/model/scheduleFileName";
import type { ScheduleFieldDef } from "../../../core/schedule/types";

export type OpenScheduleFileRead = {
  resolveComparisonPath: (filePath: string | null) => Promise<string | null>;
  readOpenFile: () => Promise<string>;
};

export type ScheduleDiffLoadResult =
  | { ok: true; text: string; entries: ScheduleDiffEntry[] }
  | { ok: false; message: string; isError: boolean };

export async function loadScheduleDiffText(
  filePath: string | null,
  screenJson: string,
  fields: readonly ScheduleFieldDef[] | undefined,
  fileRead: OpenScheduleFileRead,
): Promise<ScheduleDiffLoadResult> {
  const resolvedPath = await fileRead.resolveComparisonPath(filePath);
  const canCompareOnDisk =
    resolvedPath != null && canCompareScheduleDiffOnDisk();
  if (!canCompareOnDisk) {
    return {
      ok: false,
      message: NO_OPEN_SCHEDULE_FILE_MESSAGE,
      isError: false,
    };
  }
  const filename = safeScheduleJsonFilename(resolvedPath);
  try {
    const fileText = await readOpenScheduleFileForDiff(fileRead.readOpenFile);
    const fileParsed = parseScheduleText(fileText);
    if (!fileParsed.ok) {
      return {
        ok: false,
        message: fileParsed.message,
        isError: true,
      };
    }
    const screenParsed = parseScheduleText(screenJson);
    if (!screenParsed.ok) {
      return {
        ok: false,
        message: screenParsed.message,
        isError: true,
      };
    }
    const screenDoc = screenParsed.document;
    const fileDoc = fileParsed.document;
    return {
      ok: true,
      text: formatScheduleDiff(screenDoc, fileDoc, filename, fields),
      entries: collectScheduleDiffEntries(screenDoc, fileDoc, fields),
    };
  } catch (error: unknown) {
    return {
      ok: false,
      message: errorMessage(error, "ファイルを読めません。"),
      isError: true,
    };
  }
}

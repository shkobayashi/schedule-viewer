// 責務: 開いているファイルを読み、起点・画面・ファイルの分類を返す。

import { formatBaselineDiffsText } from "./baselineDiffs";
import {
  canCompareScheduleDiffOnDisk,
  readOpenScheduleFileForDiff,
} from "../io/scheduleDiffFileRead";
import { errorMessage } from "../../../shared/ui/errorMessage";
import { NO_OPEN_SCHEDULE_FILE_MESSAGE } from "./scheduleDiff";
import { parseScheduleText } from "../../schedule-file/model/parseScheduleText";
import { safeScheduleJsonFilename } from "../../schedule-file/model/scheduleFileName";
import type { ScheduleFieldDef } from "../../../core/schedule/types";
import type { OpenScheduleFileRead } from "./scheduleDiffLoad";

export type BaselineDiffsLoadResult =
  | { ok: true; text: string }
  | { ok: false; message: string; isError: boolean };

export async function loadBaselineDiffsText(
  filePath: string | null,
  baselineJson: string,
  screenJson: string,
  fields: readonly ScheduleFieldDef[] | undefined,
  fileRead: OpenScheduleFileRead,
): Promise<BaselineDiffsLoadResult> {
  const canCompareOnDisk =
    filePath != null && canCompareScheduleDiffOnDisk();
  if (!canCompareOnDisk) {
    return {
      ok: false,
      message: NO_OPEN_SCHEDULE_FILE_MESSAGE,
      isError: false,
    };
  }
  const filename = safeScheduleJsonFilename(filePath);

  const baselineParsed = parseScheduleText(baselineJson);
  if (!baselineParsed.ok) {
    return {
      ok: false,
      message: baselineParsed.message,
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
    return {
      ok: true,
      text: formatBaselineDiffsText(
        baselineParsed.document,
        screenParsed.document,
        fileParsed.document,
        filename,
        fields,
      ),
    };
  } catch (error: unknown) {
    return {
      ok: false,
      message: errorMessage(error, "ファイルを読めません。"),
      isError: true,
    };
  }
}

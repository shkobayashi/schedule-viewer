// 責務: スケジュールを開いたあとの後処理オプションの型を持つ。
import type { FileBoundViewOpenOptions } from "../../settings/model/fileBoundViewCarryOver";

/** スケジュールを開いたあとの後処理オプション（useScheduleFile と起動復旧の共有型）。 */
export type ApplyOpenedFileOptions = FileBoundViewOpenOptions & {
  recordRecent?: boolean;
};

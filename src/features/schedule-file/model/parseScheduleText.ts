// 責務: スケジュール JSON の文字列を解析し、検証済み文書と正規化 JSON を返す。
import { documentToJsonString } from "../../../core/schedule/serialize";
import type { ScheduleDocument } from "../../../core/schedule/types";
import {
  formatValidationErrors,
  validateSchedule,
} from "./validateSchedule";

export type ParseScheduleResult =
  | { ok: true; document: ScheduleDocument; canonicalJson: string }
  | { ok: false; message: string };

export function parseScheduleText(text: string): ParseScheduleResult {
  const normalized = text.replace(/^\uFEFF/, "");
  let data: unknown;
  try {
    data = JSON.parse(normalized);
  } catch {
    return { ok: false, message: "JSON の形式が正しくありません。" };
  }

  const result = validateSchedule(data);
  if (!result.ok) {
    return {
      ok: false,
      message: formatValidationErrors(result.errors),
    };
  }

  const canonicalJson = documentToJsonString(result.document);
  return { ok: true, document: result.document, canonicalJson };
}

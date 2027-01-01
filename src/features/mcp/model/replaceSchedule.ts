// 責務: MCP の replace_schedule の入力を検証し、置き換えの可否を返す。
import type { DocumentSnapshot } from "../../../core/schedule/history";
import {
  MCP_OPERATION_STARTUP_NOT_SETTLED,
  REPLACE_SCHEDULE_RECOVERY_DIALOG_OPEN,
  REPLACE_SCHEDULE_STARTUP_NOT_SETTLED,
  REPLACE_SCHEDULE_UI_BUSY,
} from "./mcpOperationGate";
import { MCP_SCREEN_CONTEXT_MAX_BYTES } from "./screenContext";
import { parseScheduleText } from "../../schedule-file/model/parseScheduleText";
import { MAX_SCHEDULE_BYTES } from "../../schedule-file/model/scheduleFileLimits";
import type { ScheduleDocument } from "../../../core/schedule/types";

export const REPLACE_SCHEDULE_APPLIED_TOAST =
  "画面に反映しました。内容を確認して、問題なければ保存してください。";

export const REPLACE_SCHEDULE_APPLIED_BASELINE_SAME_TOAST =
  "画面に反映しました。";

export type McpReplaceUiBlockingInput = import("./mcpOperationGate").McpUiBlockingInput;

export {
  assessMcpReplaceUiBlocking,
  REPLACE_SCHEDULE_RECOVERY_DIALOG_OPEN,
  REPLACE_SCHEDULE_STARTUP_NOT_SETTLED,
  REPLACE_SCHEDULE_UI_BUSY,
} from "./mcpOperationGate";

export const REPLACE_SCHEDULE_TOO_LARGE =
  "スケジュールが大きすぎるため、置き換えられません。";

export const REPLACE_SCHEDULE_INVALID_JSON =
  "スケジュールの JSON として読めないので、置き換えられません。";

export const REPLACE_SCHEDULE_DIFF_TOO_LARGE =
  "差分が大きすぎるため、差分テキストは返せません。";

export type ReplaceScheduleGateInput = {
  startupSettled: boolean;
  /** 起動復旧の衝突・ファイル無し・不正控えのダイアログが開いている */
  startupRecoveryDialogOpen: boolean;
  uiBlocking: boolean;
};

export type ReplaceScheduleGateResult =
  | { ok: true }
  | { ok: false; message: string };

export function assessReplaceScheduleGate(
  input: ReplaceScheduleGateInput,
): ReplaceScheduleGateResult {
  if (!input.startupSettled) {
    return { ok: false, message: REPLACE_SCHEDULE_STARTUP_NOT_SETTLED };
  }
  if (input.startupRecoveryDialogOpen) {
    return { ok: false, message: REPLACE_SCHEDULE_RECOVERY_DIALOG_OPEN };
  }
  if (input.uiBlocking) {
    return { ok: false, message: REPLACE_SCHEDULE_UI_BUSY };
  }
  return { ok: true };
}

export const REPLACE_SCHEDULE_REJECT_REASON = {
  startupRecovery: "startup_recovery",
} as const;

export type ReplaceScheduleRejectReason =
  (typeof REPLACE_SCHEDULE_REJECT_REASON)[keyof typeof REPLACE_SCHEDULE_REJECT_REASON];

export function messageForReplaceScheduleDocumentReject(
  result: Extract<ReplaceScheduleDocumentResult, { outcome: "rejected" }>,
): string {
  switch (result.reason) {
    case REPLACE_SCHEDULE_REJECT_REASON.startupRecovery:
      return REPLACE_SCHEDULE_STARTUP_NOT_SETTLED;
  }
}

export function editPlanDocumentRejectMessage(): string {
  return MCP_OPERATION_STARTUP_NOT_SETTLED;
}

export type ReplaceScheduleDocumentResult =
  | {
      outcome: "applied";
      screenJson: string;
      before: DocumentSnapshot;
      after: DocumentSnapshot;
    }
  | { outcome: "unchanged"; screenJson: string }
  | { outcome: "rejected"; reason: ReplaceScheduleRejectReason };

export type ReplaceScheduleParseOk = {
  ok: true;
  document: ScheduleDocument;
  canonicalJson: string;
};

export type ReplaceScheduleParseFail = {
  ok: false;
  message: string;
};

export function replaceScheduleByteLength(text: string): number {
  return new TextEncoder().encode(text).length;
}

export function parseReplaceScheduleText(
  text: string,
): ReplaceScheduleParseOk | ReplaceScheduleParseFail {
  const byteLength = replaceScheduleByteLength(text);
  if (byteLength > MAX_SCHEDULE_BYTES) {
    return { ok: false, message: REPLACE_SCHEDULE_TOO_LARGE };
  }
  const normalized = text.replace(/^\uFEFF/, "");
  let data: unknown;
  try {
    data = JSON.parse(normalized);
  } catch {
    return { ok: false, message: REPLACE_SCHEDULE_INVALID_JSON };
  }
  const serialized =
    typeof data === "string" ? data : JSON.stringify(data);
  const parsed = parseScheduleText(serialized);
  if (!parsed.ok) {
    return { ok: false, message: parsed.message };
  }
  return {
    ok: true,
    document: parsed.document,
    canonicalJson: parsed.canonicalJson,
  };
}

/** MCP の `tools/call` はスケジュール JSON 全体を arguments に渡す。 */
export function parseReplaceScheduleArguments(
  argumentsValue: unknown,
): ReplaceScheduleParseOk | ReplaceScheduleParseFail {
  if (argumentsValue == null) {
    return { ok: false, message: REPLACE_SCHEDULE_INVALID_JSON };
  }
  if (typeof argumentsValue === "string") {
    return parseReplaceScheduleText(argumentsValue);
  }
  try {
    return parseReplaceScheduleText(JSON.stringify(argumentsValue));
  } catch {
    return { ok: false, message: REPLACE_SCHEDULE_INVALID_JSON };
  }
}

export function canonicalJsonEqual(a: string, b: string): boolean {
  return a === b;
}

export type ReplaceScheduleDiffCapResult = {
  text: string;
  diffOmitted: boolean;
};

export function capReplaceScheduleDiffText(
  diffText: string,
  maxBytes = MCP_SCREEN_CONTEXT_MAX_BYTES,
): ReplaceScheduleDiffCapResult {
  if (replaceScheduleByteLength(diffText) <= maxBytes) {
    return { text: diffText, diffOmitted: false };
  }
  return { text: REPLACE_SCHEDULE_DIFF_TOO_LARGE, diffOmitted: true };
}

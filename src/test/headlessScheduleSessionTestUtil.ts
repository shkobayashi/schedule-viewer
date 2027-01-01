import { expect } from "vitest";
import { parseScheduleText } from "../features/schedule-file/model/parseScheduleText";
import type { ScheduleDocument } from "../core/schedule/types";
import type { HeadlessSchedule } from "./headlessScheduleSession";

export async function commitDocument(
  session: HeadlessSchedule,
  document: ScheduleDocument,
) {
  const result = await session.run({ tool: "commitDocument", document });
  expect(result.ok, result.message).toBe(true);
  return result;
}

export function parseDoc(json: string): ScheduleDocument {
  const parsed = parseScheduleText(json);
  if (!parsed.ok) throw new Error(parsed.message);
  return parsed.document;
}

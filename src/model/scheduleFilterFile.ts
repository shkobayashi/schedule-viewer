import { isTauri } from "./scheduleFile";
import { invokeHarnessDiag } from "./mcpHarnessDiag";

export async function readScheduleFilterViaTauri(
  path?: string,
): Promise<string | null> {
  if (!isTauri()) return null;
  return invokeHarnessDiag<string | null>("read_schedule_filter", { path: path ?? null });
}

export async function writeScheduleFilterViaTauri(
  contents: string,
): Promise<void> {
  if (!isTauri()) return;
  await invokeHarnessDiag("write_schedule_filter", { contents });
}

export async function deleteScheduleFilterViaTauri(path: string): Promise<void> {
  if (!isTauri()) return;
  await invokeHarnessDiag("delete_schedule_filter", { path });
}

export async function releaseScheduleFilterViaTauri(path: string): Promise<void> {
  if (!isTauri()) return;
  await invokeHarnessDiag("release_schedule_filter", { path });
}

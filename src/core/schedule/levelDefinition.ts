import type { ScheduleLevelDef } from "./types";

/** 空白だけの `instruction` を外す。 */
export function normalizeLevelDefinition(level: ScheduleLevelDef): ScheduleLevelDef {
  const instruction = level.instruction?.trim();
  const base: ScheduleLevelDef = {
    name: level.name.trim(),
    meaning: level.meaning.trim(),
  };
  if (!instruction) {
    return base;
  }
  return { ...base, instruction };
}

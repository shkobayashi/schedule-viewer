/**
 * src/features/<feature>/docs/spec-units.json がある機能名を列挙する。
 */
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";

export function listFeaturesWithSpecUnits(root: string): string[] {
  const featuresRoot = join(root, "src", "features");
  if (!existsSync(featuresRoot)) {
    return [];
  }
  const names: string[] = [];
  for (const entry of readdirSync(featuresRoot, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const specPath = join(featuresRoot, entry.name, "docs", "spec-units.json");
    if (existsSync(specPath)) {
      names.push(entry.name);
    }
  }
  return names.sort();
}
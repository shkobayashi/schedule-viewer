/**
 * src/features/<feature>/docs/spec-units.json がある機能名を列挙する。
 */
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";

export const SPEECH_BUBBLE_FEATURE = "speech-bubble";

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

export function unsupportedFeatureFtMapMessage(feature: string): string {
  return (
    `機能 «${feature}» の ft-map 生成・検査はこの PR では未実装です（` +
    `src/features/${feature}/docs/spec-units.json があります）。` +
    `現時点で対応しているのは «${SPEECH_BUBBLE_FEATURE}» のみです。`
  );
}
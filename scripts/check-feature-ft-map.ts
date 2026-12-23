/**
 * spec-units.json がある機能ごとに ft-map の SSOT 整合を検査する汎用 CLI。
 * 現時点では吹き出しのみ実装。ほかの機能はエラーで終了する。
 */
import { spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  SPEECH_BUBBLE_FEATURE,
  listFeaturesWithSpecUnits,
  unsupportedFeatureFtMapMessage,
} from "./feature-ft-map-lib.ts";

const scriptsDir = dirname(fileURLToPath(import.meta.url));
const defaultRoot = join(scriptsDir, "..");
const root = process.argv[2] ?? defaultRoot;

const features = listFeaturesWithSpecUnits(root);
if (features.length === 0) {
  console.log("check-feature-ft-map: spec-units.json を持つ機能はありません");
  process.exit(0);
}

for (const feature of features) {
  if (feature !== SPEECH_BUBBLE_FEATURE) {
    console.error("check-feature-ft-map failed:");
    console.error(`  - ${unsupportedFeatureFtMapMessage(feature)}`);
    process.exit(1);
  }
  const result = spawnSync(
    "npx",
    ["tsx", join(scriptsDir, "check-speech-bubble-ft-map.ts"), root],
    { cwd: root, encoding: "utf8" },
  );
  if (result.status !== 0) {
    process.stderr.write(result.stderr || "");
    process.stdout.write(result.stdout || "");
    process.exit(result.status ?? 1);
  }
  process.stdout.write(result.stdout || "");
}
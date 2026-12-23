/**
 * spec-units.json がある機能ごとに ft-map の SSOT 整合を検査する汎用 CLI。
 */
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { getFeatureFtMapConfig } from "./feature-ft-map-configs.ts";
import { listFeaturesWithSpecUnits } from "./feature-ft-map-lib.ts";
import { loadGlobalCatalogIdSets, missingFeatureFtMapConfigMessage, runFeatureFtMapCheck } from "./feature-ft-map.ts";

const scriptsDir = dirname(fileURLToPath(import.meta.url));
const defaultRoot = join(scriptsDir, "..");
const root = process.argv[2] ?? defaultRoot;

const features = listFeaturesWithSpecUnits(root);
if (features.length === 0) {
  console.log("check-feature-ft-map: spec-units.json を持つ機能はありません");
  process.exit(0);
}

const { byFeature } = loadGlobalCatalogIdSets(root);

for (const featureId of features) {
  const config = getFeatureFtMapConfig(featureId);
  if (config == null) {
    console.error("check-feature-ft-map failed:");
    console.error(`  - ${missingFeatureFtMapConfigMessage(featureId)}`);
    process.exit(1);
  }
  const result = runFeatureFtMapCheck(root, config, {
    featureSpecific: false,
    catalogsByFeature: byFeature,
  });
  if (!result.ok) {
    console.error(`check-feature-ft-map failed (${featureId}):`);
    for (const error of result.errors) console.error(`  - ${error}`);
    process.exit(1);
  }
  if (result.successLine) console.log(result.successLine);
}
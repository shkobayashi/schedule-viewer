/**
 * spec-units.json がある機能ごとに ft-map.md を生成する汎用 CLI。
 */
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { writeFileSync } from "node:fs";
import { getFeatureFtMapConfig } from "./feature-ft-map-configs.ts";
import { listFeaturesWithSpecUnits } from "./feature-ft-map-lib.ts";
import { buildCollectOptions, missingFeatureFtMapConfigMessage, renderFtMap } from "./feature-ft-map.ts";

const scriptsDir = dirname(fileURLToPath(import.meta.url));
const defaultRoot = join(scriptsDir, "..");
const root = process.argv[2] ?? defaultRoot;

const features = listFeaturesWithSpecUnits(root);
if (features.length === 0) {
  console.log("generate-feature-ft-map: spec-units.json を持つ機能はありません");
  process.exit(0);
}

for (const featureId of features) {
  const config = getFeatureFtMapConfig(featureId);
  if (config == null) {
    console.error(missingFeatureFtMapConfigMessage(featureId));
    process.exit(1);
  }
  try {
    const markdown = renderFtMap(
      root,
      config,
      buildCollectOptions(root, config, false),
    );
    writeFileSync(join(root, config.ftMapRel), markdown, "utf8");
    console.log(`wrote ${config.ftMapRel} (${markdown.length} chars)`);
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exit(1);
  }
}
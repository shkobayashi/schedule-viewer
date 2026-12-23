/**
 * 吹き出し仕様単位の SSOT（spec-units.json と試験内 `// spec:`）と、
 * 生成物 ft-map.md の整合を見る。
 */
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { speechBubbleFtMapConfig } from "./feature-ft-map-configs.ts";
import { runFeatureFtMapCheck } from "./feature-ft-map.ts";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const root = process.argv[2] ?? repoRoot;

const result = runFeatureFtMapCheck(root, speechBubbleFtMapConfig, { featureSpecific: true });

if (!result.ok) {
  console.error("check-speech-bubble-ft-map failed:");
  for (const error of result.errors) console.error(`  - ${error}`);
  process.exit(1);
}

console.log(result.successLine);
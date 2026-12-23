/**
 * 吹き出し ft-map.md を spec-units.json と試験の // spec: 注釈から生成する CLI。
 */
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { FT_MAP_REL, renderSpeechBubbleFtMap } from "./speech-bubble-ft-map.ts";

const defaultRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const root = process.argv[2] ?? defaultRoot;

try {
  const markdown = renderSpeechBubbleFtMap(root);
  const outPath = join(root, FT_MAP_REL);
  writeFileSync(outPath, markdown, "utf8");
  console.log(`wrote ${FT_MAP_REL} (${markdown.length} chars)`);
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
}
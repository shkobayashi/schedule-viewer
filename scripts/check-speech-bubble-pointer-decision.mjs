#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

const files = [
  "src/components/SidebarBubbles.tsx",
  "src/components/SpeechBubbleLayer.tsx",
  "src/components/SpeechBubbleBox.tsx",
  "src/components/ChartBarBubbles.tsx",
  "src/components/ChartMilestoneBubbles.tsx",
  "src/components/ChartLinkBubbles.tsx",
  "src/components/ChartBubbleRetargetChrome.tsx",
  "src/hooks/useSpeechBubbleSelectionGesture.ts",
];

const patterns = [
  /\.closest\(/,
  /\.matches\(/,
  /\.classList/,
  /event\.target\s*!==\s*event\.currentTarget/,
  /event\.target\s*===\s*event\.currentTarget/,
];

let failed = false;

for (const relative of files) {
  const path = join(root, relative);
  const source = readFileSync(path, "utf8");
  for (const pattern of patterns) {
    if (pattern.test(source)) {
      console.error(`${relative}: forbidden pattern ${pattern}`);
      failed = true;
    }
  }
}

process.exit(failed ? 1 : 0);
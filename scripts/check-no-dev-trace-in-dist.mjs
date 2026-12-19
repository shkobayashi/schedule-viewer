#!/usr/bin/env node
import { readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

export const DEV_TRACE_MARKERS = [
  "speech-bubble-pointer-trace",
  "ポインター操作を記録する",
  "記録をファイルに保存",
  "記録をコピー",
  "オフのときは記録しません",
  "保存をキャンセルしました",
  "saveSpeechBubblePointerTraceFile",
  "copySpeechBubblePointerTrace",
  "noteSpeechBubblePointerGesture",
  "useSpeechBubblePointerTrace",
  "isSpeechBubblePointerTraceDevBuild",
  "SpeechBubblePointerTraceSettings",
  "buildSpeechBubblePointerTraceExport",
];

/**
 * @param {string} text
 * @returns {string[]}
 */
export function findDevTraceMarkers(text) {
  /** @type {string[]} */
  const found = [];
  for (const marker of DEV_TRACE_MARKERS) {
    if (text.includes(marker)) {
      found.push(marker);
    }
  }
  return found;
}

/**
 * @param {string} dir
 * @returns {string[]}
 */
export function scanDirectoryForDevTrace(dir) {
  let stat;
  try {
    stat = statSync(dir);
  } catch {
    throw new Error(`not a directory: ${dir}`);
  }
  if (!stat.isDirectory()) {
    throw new Error(`not a directory: ${dir}`);
  }

  /** @type {string[]} */
  const hits = [];

  function walk(current) {
    for (const entry of readdirSync(current, { withFileTypes: true })) {
      const fullPath = join(current, entry.name);
      if (entry.isDirectory()) {
        walk(fullPath);
      } else if (entry.isFile()) {
        const text = readFileSync(fullPath, "utf8");
        for (const marker of findDevTraceMarkers(text)) {
          hits.push(`${fullPath}: ${marker}`);
        }
      }
    }
  }

  walk(dir);
  return hits;
}

function main() {
  const distDir = join(root, "dist");

  let stat;
  try {
    stat = statSync(distDir);
  } catch {
    console.error("check-no-dev-trace-in-dist: dist がありません");
    process.exit(1);
    return;
  }
  if (!stat.isDirectory()) {
    console.error("check-no-dev-trace-in-dist: dist がありません");
    process.exit(1);
    return;
  }

  const hits = scanDirectoryForDevTrace(distDir);
  if (hits.length > 0) {
    console.error("check-no-dev-trace-in-dist: 本番成果物に診断の印があります");
    for (const hit of hits) {
      console.error(hit);
    }
    process.exit(1);
    return;
  }

  process.exit(0);
}

const isDirectRun =
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href;

if (isDirectRun) {
  main();
}
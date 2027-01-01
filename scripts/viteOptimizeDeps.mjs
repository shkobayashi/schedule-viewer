import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = fileURLToPath(new URL("..", import.meta.url));
const srcRoot = path.join(repoRoot, "src");

const runtimeSourcePattern = /\.(ts|tsx|js)$/;
const excludedSourcePattern = /\.(test|dom\.test)\.(ts|tsx)$/;

/** @param {string} specifier */
function isBareRuntimeSpecifier(specifier) {
  if (!specifier || specifier.startsWith(".") || specifier.startsWith("node:")) {
    return false;
  }
  return true;
}

/**
 * Collect bare runtime import specifiers from `src/` production sources.
 * Skips every directory whose basename is `test` or `test-support`
 * (e.g. feature `test` harness dirs, `src/test-support`)
 * and production-excluded test file suffixes (`*.test.ts`, `*.dom.test.ts`, etc.).
 * @returns {Set<string>}
 */
export function scanRuntimeBareSpecifiersFromSrc() {
  /** @type {Set<string>} */
  const specifiers = new Set();

  /** @param {string} dir */
  function walk(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const absolute = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (entry.name === "test" || entry.name === "test-support") {
          continue;
        }
        walk(absolute);
        continue;
      }
      if (!runtimeSourcePattern.test(entry.name) || excludedSourcePattern.test(entry.name)) {
        continue;
      }
      const text = fs.readFileSync(absolute, "utf8");
      collectBareSpecifiersFromSource(text, specifiers);
    }
  }

  walk(srcRoot);
  return specifiers;
}

/**
 * @param {string} source
 * @param {Set<string>} into
 */
function collectBareSpecifiersFromSource(source, into) {
  const withoutTypeOnly = source.replace(
    /import\s+type\s+[\s\S]*?from\s+['"][^'"]+['"]\s*;?/g,
    "",
  );
  const staticImport =
    /(?:^|\n)\s*import\s+(?!type\b)(?:[\s\S]*?\sfrom\s+)?['"]([^'"]+)['"]/g;
  const dynamicImport = /import\s*\(\s*['"]([^'"]+)['"]\s*\)/g;
  const exportFrom = /export\s+(?:[\s\S]*?\sfrom\s+)?['"]([^'"]+)['"]/g;

  for (const re of [staticImport, dynamicImport, exportFrom]) {
    re.lastIndex = 0;
    let match;
    while ((match = re.exec(withoutTypeOnly)) !== null) {
      const specifier = match[1];
      if (isBareRuntimeSpecifier(specifier)) {
        into.add(specifier);
      }
    }
  }
}

/** Closed prebundle list for Vite dev (explicit discovery off). */
const runtimeIncludeFromSrc = [
  "ajv-formats/dist/formats.js",
  "ajv/dist/runtime/equal.js",
  "ajv/dist/runtime/ucs2length.js",
  "lucide-react",
  "modern-screenshot",
  "react",
  "react-dom",
  "react-dom/client",
  "react-konva",
  "react/jsx-dev-runtime",
  "react/jsx-runtime",
  "@tauri-apps/api/app",
  "@tauri-apps/api/core",
  "@tauri-apps/api/event",
  "@tauri-apps/api/menu",
  "@tauri-apps/api/webviewWindow",
  "@tauri-apps/api/window",
  "@tauri-apps/plugin-opener",
  "@tauri-apps/plugin-process",
  "@tauri-apps/plugin-updater",
];

export const devOptimizeDeps = {
  noDiscovery: true,
  holdUntilCrawlEnd: true,
  include: runtimeIncludeFromSrc,
};
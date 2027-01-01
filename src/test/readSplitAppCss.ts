import { readFileSync } from "node:fs";

const SHARED_AFTER_APP_CSS = new Set([
  "../shared/design/appChrome.css",
  "../shared/ui/primitives.css",
]);

function cssPathFromMainImport(rel: string): string {
  if (rel.startsWith("./")) return `src/app/${rel.slice(2)}`;
  return `src/${rel.slice("../".length)}`;
}

/** 分けた App.css 相当を、main.tsx と同じ順でつなぐ。 */
export function readSplitAppCss(): string {
  const main = readFileSync("src/app/main.tsx", "utf8");
  const imports = [...main.matchAll(/^import "([^"]+\.css)";$/gm)]
    .map((match) => match[1])
    .filter((rel) => !SHARED_AFTER_APP_CSS.has(rel));
  return imports.map((rel) => readFileSync(cssPathFromMainImport(rel), "utf8")).join("");
}

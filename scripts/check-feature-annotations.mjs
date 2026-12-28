/**
 * `// feature:` 注釈と外部仕様・自動テスト一覧の機能 ID 整合を検査する。
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { collectAutoListMatchedRowAnnotationErrors } from "./feature-annotation-auto-list-match.ts";

const defaultRepoRoot = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");

const SCAN_ROOTS = ["src", "scripts", "src-tauri"];
const SOURCE_FILE_PATTERN = /\.(tsx?|mts|cts|mjs|cjs|js|rs)$/;

/** @type {Readonly<Record<string, string>>} */
export const NON_EXTERNAL_FEATURE_ID_EXCEPTIONS = {
  "CMD-01": "自動テスト一覧にだけある旧 ID",
  FILTER: "自動テスト一覧にだけある旧 ID",
  "HIER-01": "自動テスト一覧にだけある旧 ID",
  "HIER-06": "自動テスト一覧にだけある旧 ID",
  "MCP-425": "自動テスト一覧にだけある旧 ID",
  "MX-O-4": "自動テスト一覧の回帰 ID",
  "MX-O-75": "自動テスト一覧の回帰 ID",
  "MX-O-86": "自動テスト一覧の回帰 ID",
  "RG-F5-2": "自動テスト一覧の回帰 ID",
  "SET-02b": "自動テスト一覧にだけある旧 ID",
  "SET-03b": "自動テスト一覧にだけある旧 ID",
  "SET-03c": "自動テスト一覧にだけある旧 ID",
  "TC-EDIT-07i": "自動テスト一覧の手動ケース ID",
  "TC-EXPORT-03": "自動テスト一覧の手動ケース ID",
  "TC-FILE-07": "自動テスト一覧の手動ケース ID",
  "TC-VIEW-04d": "自動テスト一覧の手動ケース ID",
  "TC-WIN-03": "自動テスト一覧の手動ケース ID",
  "VIEW-17": "自動テスト一覧にだけある旧 ID",
};

/** @type {Readonly<Record<string, string>>} */
export const LEFTOVER_AUTO_LIST_ID_EXCEPTIONS = {
  "FILE-11": "自動テスト一覧の要約行にしか無く、この PR では試験へ注釈を付けていない",
};

/**
 * @param {string} root
 * @returns {Set<string>}
 */
export function parseExternalSpecFeatureIds(root) {
  const text = fs.readFileSync(path.join(root, "docs/external-spec.md"), "utf8");
  /** @type {Set<string>} */
  const ids = new Set();
  for (const match of text.matchAll(/^### ([A-Z]+-\d+)\s/gm)) {
    ids.add(match[1]);
  }
  return ids;
}

/**
 * @param {string} cell
 * @returns {string[]}
 */
export function parseFeatureIdsFromAutoListCell(cell) {
  if (cell == null) return [];
  const trimmed = cell.trim();
  if (trimmed === "" || trimmed === "-" || trimmed.startsWith("—")) return [];
  const withoutParens = trimmed.replace(/\s*\([^)]*\)/g, "").trim();
  return withoutParens
    .split(/[,、]/)
    .map((part) => part.trim())
    .filter((part) => part.length > 0 && part !== "—" && part !== "-");
}

/**
 * @param {string} testSpecText
 * @returns {Set<string>}
 */
export function parseAutoTestListIds(testSpecText) {
  const start = testSpecText.indexOf("## 自動テスト一覧");
  const end = testSpecText.indexOf("## 自動テストが無いところ");
  if (start < 0 || end < 0 || end <= start) {
    return new Set();
  }
  const section = testSpecText.slice(start, end);
  /** @type {Set<string>} */
  const ids = new Set();
  for (const line of section.split("\n")) {
    if (!line.startsWith("|")) continue;
    if (/^\|\s*---/.test(line)) continue;
    if (/^\|\s*ファイル\s*\|/.test(line)) continue;
    if (/^\|\s*テスト\s*\|/.test(line)) continue;
    const cells = line
      .split("|")
      .slice(1, -1)
      .map((cell) => cell.trim());
    if (cells.length < 2) continue;
    const idCell = cells[cells.length - 1];
    for (const id of parseFeatureIdsFromAutoListCell(idCell)) {
      ids.add(id);
    }
  }
  return ids;
}

/**
 * @param {string} root
 * @returns {Set<string>}
 */
export function collectSpecUnitsFeatureIds(root) {
  /** @type {Set<string>} */
  const ids = new Set();
  const featuresDir = path.join(root, "src/features");
  if (!fs.existsSync(featuresDir)) return ids;
  for (const featureName of fs.readdirSync(featuresDir)) {
    const catalogPath = path.join(
      featuresDir,
      featureName,
      "docs",
      "spec-units.json",
    );
    if (!fs.existsSync(catalogPath)) continue;
    const catalog = JSON.parse(fs.readFileSync(catalogPath, "utf8"));
    if (!Array.isArray(catalog.units)) continue;
    for (const unit of catalog.units) {
      if (typeof unit.featureId === "string" && unit.featureId.length > 0) {
        ids.add(unit.featureId);
      }
    }
  }
  return ids;
}

/**
 * @param {string} text
 * @param {string} id
 */
export function featureIdAppearsInRegressionTc(text, id) {
  const escaped = id.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const re = new RegExp(`(^|[^A-Z0-9-])${escaped}([^A-Z0-9-]|$)`);
  return re.test(text);
}

/**
 * @param {string} line
 * @returns {string[] | null}
 */
function parseFeatureAnnotationIds(line) {
  const match = line.match(/^\s*\/\/\s*feature:\s*(.+?)\s*$/);
  if (match == null) return null;
  return match[1]
    .split(",")
    .map((id) => id.trim())
    .filter((id) => id.length > 0);
}

/**
 * @param {string} line
 */
function isSkippableLineAfterFeature(line) {
  const trimmed = line.trim();
  if (trimmed === "") return true;
  if (/^\s*\/\/\s*spec:/.test(line)) return true;
  if (/^\s*#\[[^\]]*\]/.test(line)) return true;
  return false;
}

/**
 * @param {string} line
 */
function firstQuotedString(line) {
  const match = line.match(/["'`]([^"'`]+)["'`]/);
  return match?.[1] ?? null;
}

/**
 * @param {string} line
 */
function isItOrTestEachLine(line) {
  return /^\s*(?:it|test)\.each\b/.test(line);
}

function isBareItOrTestOpen(line) {
  return (
    /^\s*(?:it|test)\s*\(/.test(line) &&
    !isItOrTestEachLine(line) &&
    firstQuotedString(line) == null
  );
}

/**
 * @param {string[]} lines
 * @param {number} openLineIndex
 */
function readMultilineItTestTitle(lines, openLineIndex) {
  for (let k = openLineIndex + 1; k < lines.length; k++) {
    const nextLine = lines[k];
    if (isSkippableLineAfterFeature(nextLine)) continue;
    const title = firstQuotedString(nextLine);
    if (title != null) return title;
    break;
  }
  return null;
}

/**
 * @param {string} line
 */
function eachTitleFromLine(line) {
  const invokeMatch = line.match(/\)\s*\(\s*(["'`])([^"'`]+)\1/);
  if (invokeMatch != null) {
    const title = invokeMatch[2];
    return title === "%s" ? null : title;
  }
  const trimmed = line.trim();
  if (/^["'`]/.test(trimmed) && !trimmed.startsWith("[")) {
    const quoted = firstQuotedString(line);
    if (quoted != null && quoted !== "%s") return quoted;
  }
  return null;
}

/**
 * @param {string[]} lines
 * @param {number} eachLineIndex
 */
function readEachBlockTitle(lines, eachLineIndex) {
  for (let k = eachLineIndex; k < lines.length; k++) {
    const line = lines[k];
    if (k > eachLineIndex && isSkippableLineAfterFeature(line)) continue;
    const title = eachTitleFromLine(line);
    if (title != null) return title;
    if (/=>/.test(line)) return null;
  }
  return null;
}

/**
 * @param {string} line
 */
function testNameFromLine(line) {
  if (/^\s*(?:it|test)\s*\(/.test(line)) {
    const quoted = firstQuotedString(line);
    if (quoted != null && quoted !== "%s") return quoted;
  }
  if (isItOrTestEachLine(line)) return null;
  const fnMatch = line.match(/^\s*fn\s+(\w+)/);
  return fnMatch?.[1] ?? null;
}

/**
 * @param {string[]} lines
 * @param {number} annotationIndex
 */
export function readTestNameAfterFeatureAnnotation(lines, annotationIndex) {
  for (let j = annotationIndex + 1; j < lines.length; j++) {
    const candidate = lines[j];
    if (isSkippableLineAfterFeature(candidate)) continue;

    if (isItOrTestEachLine(candidate)) {
      return readEachBlockTitle(lines, j) ?? "(each)";
    }

    if (isBareItOrTestOpen(candidate)) {
      return readMultilineItTestTitle(lines, j);
    }

    const direct = testNameFromLine(candidate);
    if (direct != null) return direct;

    const fnMatch = candidate.match(/^\s*fn\s+(\w+)/);
    if (fnMatch) return fnMatch[1] ?? null;

    break;
  }
  return null;
}

/**
 * @param {string} current
 * @param {string} root
 * @param {(rel: string) => void} onFile
 */
function walkSourceFiles(current, root, onFile) {
  if (!fs.existsSync(current)) return;
  for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
    const absolute = path.join(current, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === "node_modules" || entry.name === "target") continue;
      walkSourceFiles(absolute, root, onFile);
      continue;
    }
    if (!SOURCE_FILE_PATTERN.test(entry.name)) continue;
    onFile(path.relative(root, absolute).split(path.sep).join("/"));
  }
}

/**
 * @param {string} root
 * @returns {{ annotatedIds: Set<string>; annotationSites: Array<{ rel: string; line: number; ids: string[] }> }}
 */
export function collectFeatureAnnotationSites(root) {
  /** @type {Set<string>} */
  const annotatedIds = new Set();
  /** @type {Array<{ rel: string; line: number; ids: string[] }>} */
  const annotationSites = [];

  for (const scanRoot of SCAN_ROOTS) {
    walkSourceFiles(path.join(root, scanRoot), root, (rel) => {
      const absolute = path.join(root, rel);
      const lines = fs.readFileSync(absolute, "utf8").split(/\r?\n/);
      for (let i = 0; i < lines.length; i++) {
        const ids = parseFeatureAnnotationIds(lines[i]);
        if (ids == null) continue;
        for (const id of ids) annotatedIds.add(id);
        annotationSites.push({ rel, line: i + 1, ids });
      }
    });
  }

  return { annotatedIds, annotationSites };
}

/**
 * @param {string} root
 * @returns {string[]}
 */
export function collectFeatureAnnotationErrors(root) {
  /** @type {string[]} */
  const errors = [];

  const externalSpecIds = parseExternalSpecFeatureIds(root);
  const allowedAnnotationIds = new Set([
    ...externalSpecIds,
    ...Object.keys(NON_EXTERNAL_FEATURE_ID_EXCEPTIONS),
  ]);
  const regressionTcText = fs.readFileSync(
    path.join(root, "docs/regression-tc.md"),
    "utf8",
  );
  const testSpecText = fs.readFileSync(
    path.join(root, "docs/test-spec.md"),
    "utf8",
  );
  const specUnitsFeatureIds = collectSpecUnitsFeatureIds(root);
  const autoListIds = parseAutoTestListIds(testSpecText);
  const { annotatedIds, annotationSites } = collectFeatureAnnotationSites(root);

  for (const id of externalSpecIds) {
    if (annotatedIds.has(id)) continue;
    if (specUnitsFeatureIds.has(id)) continue;
    if (featureIdAppearsInRegressionTc(regressionTcText, id)) continue;
    errors.push(
      `external-spec の機能 ID ${id} が // feature:、spec-units の featureId、regression-tc.md のいずれにも無い`,
    );
  }

  for (const site of annotationSites) {
    for (const token of site.ids) {
      if (!allowedAnnotationIds.has(token)) {
        errors.push(
          `${site.rel}:${site.line} の // feature: に未知の ID ${token}（例外表にも external-spec にも無い）`,
        );
      }
    }
    const lines = fs.readFileSync(path.join(root, site.rel), "utf8").split(/\r?\n/);
    const testName = readTestNameAfterFeatureAnnotation(lines, site.line - 1);
    if (testName == null) {
      errors.push(
        `${site.rel}:${site.line} の // feature: の直後に it( / test( / it.each / test.each / fn が無い`,
      );
    }
  }

  for (const id of autoListIds) {
    if (annotatedIds.has(id)) continue;
    if (Object.prototype.hasOwnProperty.call(LEFTOVER_AUTO_LIST_ID_EXCEPTIONS, id)) {
      continue;
    }
    errors.push(
      `自動テスト一覧の機能 ID ${id} が // feature: 注釈に無く、leftover 例外表にも無い`,
    );
  }

  errors.push(
    ...collectAutoListMatchedRowAnnotationErrors(root, {
      leftoverListIds: new Set(Object.keys(LEFTOVER_AUTO_LIST_ID_EXCEPTIONS)),
    }),
  );

  return errors;
}

/**
 * @param {string} root
 */
export function runCheckFeatureAnnotations(root = defaultRepoRoot) {
  const errors = collectFeatureAnnotationErrors(root);
  if (errors.length > 0) {
    console.error("check-feature-annotations failed:");
    for (const err of errors) {
      console.error(`  - ${err}`);
    }
    process.exit(1);
  }
  const { annotatedIds } = collectFeatureAnnotationSites(root);
  console.log(
    `check-feature-annotations ok (${annotatedIds.size} distinct annotated feature IDs)`,
  );
}

const isMain =
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMain) {
  const rootArg = process.argv[2];
  runCheckFeatureAnnotations(rootArg ? path.resolve(rootArg) : defaultRepoRoot);
}
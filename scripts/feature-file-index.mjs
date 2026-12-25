import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const FEATURE_FILE_INDEX_START = "<!-- feature-file-index:start -->";
export const FEATURE_FILE_INDEX_END = "<!-- feature-file-index:end -->";

export const CHART_SPACE_DIR_REL = "src/shared/chart-space";
export const CHART_SPACE_AGENTS_REL = `${CHART_SPACE_DIR_REL}/AGENTS.md`;

const RESPONSIBILITY_PREFIX = "// 責務: ";

const JAPANESE_RE =
  /[\u3040-\u309F\u30A0-\u30FF\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF]/u;

const EXCLUDED_TEST_SUFFIXES = [
  ".guard.test.ts",
  ".dom.test.tsx",
  ".chrome.test.tsx",
  ".test.tsx",
  ".test.ts",
];

/**
 * @param {string} sourceText
 * @param {string} relPath
 * @returns {{ ok: true, text: string } | { ok: false, reason: string }}
 */
export function parseFeatureFileResponsibility(sourceText, relPath) {
  const lines = sourceText.split(/\r?\n/u);
  const firstNonEmpty = lines.find((line) => line.trim() !== "");
  if (firstNonEmpty === undefined) {
    return {
      ok: false,
      reason: `${relPath}: 先頭に // 責務: 行がありません`,
    };
  }
  if (!firstNonEmpty.startsWith(RESPONSIBILITY_PREFIX)) {
    return {
      ok: false,
      reason: `${relPath}: 先頭の非空行が // 責務: ではありません`,
    };
  }
  const text = firstNonEmpty.slice(RESPONSIBILITY_PREFIX.length);
  if (text.length === 0) {
    return {
      ok: false,
      reason: `${relPath}: 責務の説明が空です`,
    };
  }
  if (!JAPANESE_RE.test(text)) {
    return {
      ok: false,
      reason: `${relPath}: 責務の説明に日本語が含まれていません`,
    };
  }
  if (text.includes("|")) {
    return {
      ok: false,
      reason: `${relPath}: 責務の説明に | を含められません`,
    };
  }
  if (!text.endsWith("。")) {
    return {
      ok: false,
      reason: `${relPath}: 責務の説明は 。 で終わる必要があります`,
    };
  }
  const codePointCount = [...text].length;
  if (codePointCount > 80) {
    return {
      ok: false,
      reason: `${relPath}: 責務の説明は 80 文字以内です（現在 ${codePointCount} 文字）`,
    };
  }
  return { ok: true, text };
}

/**
 * @param {string} fileName
 * @returns {boolean}
 */
function isExcludedTestFile(fileName) {
  return EXCLUDED_TEST_SUFFIXES.some((suffix) => fileName.endsWith(suffix));
}

/**
 * @param {string} featureRelativePosix
 * @returns {boolean}
 */
function shouldIncludeFeatureRelativePath(featureRelativePosix) {
  const base = path.posix.basename(featureRelativePosix);
  if (base === "AGENTS.md") {
    return false;
  }
  if (
    featureRelativePosix.startsWith("docs/") &&
    featureRelativePosix.endsWith(".md")
  ) {
    return false;
  }
  if (isExcludedTestFile(base)) {
    return false;
  }
  return (
    featureRelativePosix.endsWith(".ts") || featureRelativePosix.endsWith(".tsx")
  );
}

/**
 * @param {string} dirAbs
 * @param {string} scopeDirAbs
 * @param {string[]} acc
 */
function walkScopeDir(dirAbs, scopeDirAbs, acc) {
  for (const entry of fs.readdirSync(dirAbs, { withFileTypes: true })) {
    const abs = path.join(dirAbs, entry.name);
    if (entry.isDirectory()) {
      walkScopeDir(abs, scopeDirAbs, acc);
      continue;
    }
    if (!entry.isFile()) {
      continue;
    }
    const scopeRel = path
      .relative(scopeDirAbs, abs)
      .split(path.sep)
      .join("/");
    if (shouldIncludeFeatureRelativePath(scopeRel)) {
      acc.push(scopeRel);
    }
  }
}

/**
 * @param {string} root
 * @returns {string[]}
 */
export function listFeatureDirectoryNames(root) {
  const featuresRoot = path.join(root, "src/features");
  if (!fs.existsSync(featuresRoot)) {
    return [];
  }
  /** @type {string[]} */
  const names = [];
  for (const entry of fs.readdirSync(featuresRoot, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      names.push(entry.name);
    }
  }
  names.sort((a, b) => a.localeCompare(b, "en"));
  return names;
}

/**
 * @param {string} root
 * @param {string} scopeDirRel posix path from repo root
 * @returns {string[]}
 */
function collectScopeFileIndexTargets(root, scopeDirRel) {
  const scopeDirAbs = path.join(root, ...scopeDirRel.split("/"));
  if (!fs.existsSync(scopeDirAbs)) {
    return [];
  }
  /** @type {string[]} */
  const relPaths = [];
  walkScopeDir(scopeDirAbs, scopeDirAbs, relPaths);
  relPaths.sort((a, b) => a.localeCompare(b, "en"));
  return relPaths;
}

/**
 * @param {string} root
 * @param {string} featureName
 * @returns {string[]}
 */
export function collectFeatureFileIndexTargets(root, featureName) {
  return collectScopeFileIndexTargets(root, `src/features/${featureName}`);
}

/**
 * @param {string} root
 * @returns {string[]}
 */
export function collectChartSpaceFileIndexTargets(root) {
  return collectScopeFileIndexTargets(root, CHART_SPACE_DIR_REL);
}

/**
 * @param {{ featureRelPath: string, text: string }[]} entries
 * @returns {string}
 */
export function renderFeatureFileIndexMarkdown(entries) {
  const sorted = [...entries].sort((a, b) =>
    a.featureRelPath.localeCompare(b.featureRelPath, "en"),
  );
  const lines = ["| ファイル | 責務 |", "| --- | --- |"];
  for (const { featureRelPath, text } of sorted) {
    lines.push(
      `| [${featureRelPath}](${featureRelPath}) | ${text} |`,
    );
  }
  return `${lines.join("\n")}\n`;
}

/**
 * @param {string} agentsMarkdown
 * @returns {{ ok: true, inner: string } | { ok: false, reason: string }}
 */
export function readGeneratedIndexBlock(agentsMarkdown) {
  const startIdx = agentsMarkdown.indexOf(FEATURE_FILE_INDEX_START);
  const endIdx = agentsMarkdown.indexOf(FEATURE_FILE_INDEX_END);
  if (startIdx === -1) {
    return { ok: false, reason: "feature-file-index:start マーカーがありません" };
  }
  if (endIdx === -1) {
    return { ok: false, reason: "feature-file-index:end マーカーがありません" };
  }
  if (endIdx < startIdx) {
    return {
      ok: false,
      reason: "feature-file-index マーカーの順序が不正です",
    };
  }
  let inner = agentsMarkdown.slice(
    startIdx + FEATURE_FILE_INDEX_START.length,
    endIdx,
  );
  if (inner.startsWith("\n")) {
    inner = inner.slice(1);
  }
  if (inner.endsWith("\n")) {
    inner = inner.slice(0, -1);
  }
  return { ok: true, inner };
}

/**
 * @param {string} agentsMarkdown
 * @param {string} blockInner
 * @returns {string}
 */
export function writeGeneratedIndexBlock(agentsMarkdown, blockInner) {
  const read = readGeneratedIndexBlock(agentsMarkdown);
  if (!read.ok) {
    throw new Error(read.reason);
  }
  const startIdx = agentsMarkdown.indexOf(FEATURE_FILE_INDEX_START);
  const endIdx = agentsMarkdown.indexOf(FEATURE_FILE_INDEX_END);
  const normalizedInner = blockInner.replace(/\r\n/g, "\n").trimEnd();
  const replacement = `${FEATURE_FILE_INDEX_START}\n${normalizedInner}\n${FEATURE_FILE_INDEX_END}`;
  return (
    agentsMarkdown.slice(0, startIdx) +
    replacement +
    agentsMarkdown.slice(endIdx + FEATURE_FILE_INDEX_END.length)
  );
}

/**
 * @param {string} root
 * @param {string} scopeDirRel
 * @returns {{ entries: { featureRelPath: string, text: string }[], errors: string[] }}
 */
function buildScopeIndexEntries(root, scopeDirRel) {
  /** @type {string[]} */
  const errors = [];
  const scopeDirAbs = path.join(root, ...scopeDirRel.split("/"));
  const targets = collectScopeFileIndexTargets(root, scopeDirRel);
  /** @type {{ featureRelPath: string, text: string }[]} */
  const entries = [];

  for (const scopeRelPath of targets) {
    const abs = path.join(scopeDirAbs, scopeRelPath);
    const repoRel = `${scopeDirRel}/${scopeRelPath}`;
    let sourceText;
    try {
      sourceText = fs.readFileSync(abs, "utf8");
    } catch {
      errors.push(`${repoRel}: ファイルを読めません`);
      continue;
    }
    const parsed = parseFeatureFileResponsibility(sourceText, repoRel);
    if (!parsed.ok) {
      errors.push(parsed.reason);
      continue;
    }
    entries.push({ featureRelPath: scopeRelPath, text: parsed.text });
  }

  return { entries, errors };
}

/**
 * @param {string} root
 * @param {string} featureName
 * @returns {{ entries: { featureRelPath: string, text: string }[], errors: string[] }}
 */
function buildFeatureIndexEntries(root, featureName) {
  return buildScopeIndexEntries(root, `src/features/${featureName}`);
}

/**
 * @param {string} root
 * @returns {{ entries: { featureRelPath: string, text: string }[], errors: string[] }}
 */
function buildChartSpaceIndexEntries(root) {
  return buildScopeIndexEntries(root, CHART_SPACE_DIR_REL);
}

/**
 * @param {string} root
 * @param {string} agentsRel
 * @param {{ entries: { featureRelPath: string, text: string }[], errors: string[] }} built
 * @param {string[]} errors
 */
function validateAgentsIndexBlock(root, agentsRel, built, errors) {
  const agentsAbs = path.join(root, agentsRel);
  if (!fs.existsSync(agentsAbs)) {
    errors.push(`${agentsRel}: AGENTS.md がありません`);
    return;
  }
  const agentsMarkdown = fs.readFileSync(agentsAbs, "utf8");
  const blockRead = readGeneratedIndexBlock(agentsMarkdown);
  if (!blockRead.ok) {
    errors.push(`${agentsRel}: ${blockRead.reason}`);
    return;
  }

  errors.push(...built.errors);
  if (built.errors.length > 0) {
    return;
  }

  const expectedInner = renderFeatureFileIndexMarkdown(built.entries)
    .replace(/\r\n/g, "\n")
    .trimEnd();
  const actualInner = blockRead.inner.replace(/\r\n/g, "\n").trimEnd();
  if (actualInner !== expectedInner) {
    errors.push(`${agentsRel}: ファイル索引が最新ではありません`);
  }
}

/**
 * @param {string} root
 * @param {string} agentsRel
 * @param {{ entries: { featureRelPath: string, text: string }[], errors: string[] }} built
 * @param {string[]} errors
 */
function writeAgentsIndexBlock(root, agentsRel, built, errors) {
  const agentsAbs = path.join(root, agentsRel);
  if (!fs.existsSync(agentsAbs)) {
    errors.push(`${agentsRel}: AGENTS.md がありません`);
    return;
  }
  const agentsMarkdown = fs.readFileSync(agentsAbs, "utf8");
  const blockRead = readGeneratedIndexBlock(agentsMarkdown);
  if (!blockRead.ok) {
    errors.push(`${agentsRel}: ${blockRead.reason}`);
    return;
  }

  errors.push(...built.errors);
  if (built.errors.length > 0) {
    return;
  }

  const inner = renderFeatureFileIndexMarkdown(built.entries).trimEnd();
  const updated = writeGeneratedIndexBlock(agentsMarkdown, inner);
  fs.writeFileSync(agentsAbs, updated, "utf8");
}

function chartSpaceScopeExists(root) {
  return fs.existsSync(path.join(root, ...CHART_SPACE_DIR_REL.split("/")));
}

/**
 * @param {string} root
 * @returns {string[]}
 */
export function collectFeatureFileIndexErrors(root) {
  /** @type {string[]} */
  const errors = [];

  for (const featureName of listFeatureDirectoryNames(root)) {
    const agentsRel = `src/features/${featureName}/AGENTS.md`;
    const built = buildFeatureIndexEntries(root, featureName);
    validateAgentsIndexBlock(root, agentsRel, built, errors);
  }

  if (chartSpaceScopeExists(root)) {
    const built = buildChartSpaceIndexEntries(root);
    validateAgentsIndexBlock(root, CHART_SPACE_AGENTS_REL, built, errors);
  }

  return errors;
}

/**
 * @param {string} root
 * @returns {string[]}
 */
export function checkFeatureFileIndex(root) {
  return collectFeatureFileIndexErrors(root);
}

/**
 * @param {string} root
 * @returns {string[]}
 */
export function writeFeatureFileIndex(root) {
  /** @type {string[]} */
  const errors = [];

  for (const featureName of listFeatureDirectoryNames(root)) {
    const agentsRel = `src/features/${featureName}/AGENTS.md`;
    const built = buildFeatureIndexEntries(root, featureName);
    writeAgentsIndexBlock(root, agentsRel, built, errors);
  }

  if (chartSpaceScopeExists(root)) {
    const built = buildChartSpaceIndexEntries(root);
    writeAgentsIndexBlock(root, CHART_SPACE_AGENTS_REL, built, errors);
  }

  return errors;
}

/**
 * @param {string[]} argv
 * @returns {"check" | "write"}
 */
function parseCliMode(argv) {
  if (argv.includes("--write")) {
    return "write";
  }
  if (argv.includes("--check")) {
    return "check";
  }
  return "check";
}

function runCli() {
  const repoRoot = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
  const mode = parseCliMode(process.argv.slice(2));

  if (mode === "write") {
    const errors = writeFeatureFileIndex(repoRoot);
    if (errors.length > 0) {
      for (const err of errors) {
        process.stderr.write(`${err}\n`);
      }
      process.exit(1);
    }
    return;
  }

  const errors = checkFeatureFileIndex(repoRoot);
  if (errors.length > 0) {
    for (const err of errors) {
      process.stderr.write(`${err}\n`);
    }
    process.exit(1);
  }
}

const scriptPath = fileURLToPath(import.meta.url);
const invokedPath = process.argv[1]
  ? path.resolve(process.argv[1])
  : "";
if (invokedPath === scriptPath) {
  runCli();
}
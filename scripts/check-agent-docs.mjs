/**
 * Issue #553 item 7: relative file links, SKILL frontmatter, and slim
 * implement-change / review-pr layout for agent-facing docs.
 * Not a full Markdown parser — fenced code is stripped; link targets must exist on disk.
 * In-document #anchors are not verified.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { collectFeatureFileIndexErrors } from "./feature-file-index.mjs";

const defaultRepoRoot = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");

const LINK_PATTERN = /!?\[[^\]]*\]\(([^)]+)\)/g;

/** @type {readonly (readonly [number, number])[]} */
export const REQUIRED_CLAUSE_MOVE_PAIRS = [
  [52, 55],
  [53, 56],
  [54, 57],
];

export const CLAUSE_MOVE_SPLIT_REL = "docs/agents-implement-change-51-split.md";
export const IMPLEMENT_CHANGE_SCREEN_REL =
  ".cursor/skills/implement-change/references/screen.md";

/** Live screen clauses 51–57 (51–54 are the old-51 split; 55–57 are moved old 52–54). */
export const SCREEN_CLAUSE_IDS_51_57 = [51, 52, 53, 54, 55, 56, 57];

const MOVE_TABLE_SECTION_HEADING = /^## 旧 52/m;

/**
 * @param {string} root
 * @returns {string[]}
 */
export function collectAgentDocRelPaths(root) {
  /** @type {string[]} */
  const relPaths = ["AGENTS.md"];

  const docsDir = path.join(root, "docs");
  for (const name of fs.readdirSync(docsDir)) {
    if (name.startsWith("agents-") && name.endsWith(".md")) {
      relPaths.push(`docs/${name}`);
    }
  }
  const featureNotesDir = path.join(root, "docs/feature-notes");
  if (fs.existsSync(featureNotesDir)) {
    for (const name of fs.readdirSync(featureNotesDir)) {
      if (name.endsWith(".md")) {
        relPaths.push(`docs/feature-notes/${name}`);
      }
    }
  }

  const architecturePrinciplesRel = "docs/architecture-principles.md";
  if (fs.existsSync(path.join(root, architecturePrinciplesRel))) {
    relPaths.push(architecturePrinciplesRel);
  }

  const rulesDir = path.join(root, ".cursor/rules");
  if (fs.existsSync(rulesDir)) {
    for (const name of fs.readdirSync(rulesDir)) {
      if (name.endsWith(".mdc")) {
        relPaths.push(`.cursor/rules/${name}`);
      }
    }
  }

  const skillsDir = path.join(root, ".cursor/skills");
  if (!fs.existsSync(skillsDir)) {
    return relPaths.sort();
  }
  for (const skillName of fs.readdirSync(skillsDir)) {
    const skillRoot = path.join(skillsDir, skillName);
    if (!fs.statSync(skillRoot).isDirectory()) {
      continue;
    }
    const skillMd = path.join(skillRoot, "SKILL.md");
    if (fs.existsSync(skillMd)) {
      relPaths.push(`.cursor/skills/${skillName}/SKILL.md`);
    }
    const skillReferenceMd = path.join(skillRoot, "reference.md");
    if (fs.existsSync(skillReferenceMd)) {
      relPaths.push(`.cursor/skills/${skillName}/reference.md`);
    }
    const referencesDir = path.join(skillRoot, "references");
    if (fs.existsSync(referencesDir)) {
      for (const refName of fs.readdirSync(referencesDir)) {
        if (refName.endsWith(".md")) {
          relPaths.push(`.cursor/skills/${skillName}/references/${refName}`);
        }
      }
    }
  }

  const featuresDir = path.join(root, "src/features");
  if (fs.existsSync(featuresDir)) {
    for (const featureName of fs.readdirSync(featuresDir)) {
      const featureRoot = path.join(featuresDir, featureName);
      if (!fs.statSync(featureRoot).isDirectory()) {
        continue;
      }
      const featureAgents = path.join(featureRoot, "AGENTS.md");
      if (fs.existsSync(featureAgents)) {
        relPaths.push(`src/features/${featureName}/AGENTS.md`);
      }
      const featureDocsDir = path.join(featureRoot, "docs");
      if (fs.existsSync(featureDocsDir)) {
        for (const docName of fs.readdirSync(featureDocsDir)) {
          if (docName.endsWith(".md")) {
            relPaths.push(`src/features/${featureName}/docs/${docName}`);
          }
        }
      }
    }
  }

  const sharedAgentsRel = "src/shared/AGENTS.md";
  if (fs.existsSync(path.join(root, sharedAgentsRel))) {
    relPaths.push(sharedAgentsRel);
  }

  const chartSpaceAgentsRel = "src/shared/chart-space/AGENTS.md";
  if (fs.existsSync(path.join(root, chartSpaceAgentsRel))) {
    relPaths.push(chartSpaceAgentsRel);
  }

  for (const rel of [
    "src/core/AGENTS.md",
    "src/app/AGENTS.md",
    "src/test-support/AGENTS.md",
  ]) {
    if (fs.existsSync(path.join(root, rel))) {
      relPaths.push(rel);
    }
  }

  return relPaths.sort();
}

/**
 * @param {string} root
 * @returns {string[]}
 */
export function collectAgentsMdRelPaths(root) {
  /** @type {string[]} */
  const relPaths = [];
  if (fs.existsSync(path.join(root, "AGENTS.md"))) {
    relPaths.push("AGENTS.md");
  }
  const featuresDir = path.join(root, "src/features");
  if (fs.existsSync(featuresDir)) {
    for (const featureName of fs.readdirSync(featuresDir)) {
      const featureRoot = path.join(featuresDir, featureName);
      if (!fs.statSync(featureRoot).isDirectory()) {
        continue;
      }
      const rel = `src/features/${featureName}/AGENTS.md`;
      if (fs.existsSync(path.join(root, rel))) {
        relPaths.push(rel);
      }
    }
  }
  const sharedRel = "src/shared/AGENTS.md";
  if (fs.existsSync(path.join(root, sharedRel))) {
    relPaths.push(sharedRel);
  }
  const chartSpaceRel = "src/shared/chart-space/AGENTS.md";
  if (fs.existsSync(path.join(root, chartSpaceRel))) {
    relPaths.push(chartSpaceRel);
  }
  for (const rel of [
    "src/core/AGENTS.md",
    "src/app/AGENTS.md",
    "src/test-support/AGENTS.md",
  ]) {
    if (fs.existsSync(path.join(root, rel))) {
      relPaths.push(rel);
    }
  }
  return relPaths.sort();
}

const ROOT_AGENTS_MAX_BYTES = 12000;
const FEATURE_AGENTS_MAX_BYTES = 16000;

/**
 * @param {string} relPath
 * @returns {number | null}
 */
export function agentsMdMaxBytes(relPath) {
  if (relPath === "AGENTS.md") {
    return ROOT_AGENTS_MAX_BYTES;
  }
  if (
    relPath.startsWith("src/features/") &&
    relPath.endsWith("/AGENTS.md")
  ) {
    return FEATURE_AGENTS_MAX_BYTES;
  }
  if (relPath === "src/shared/AGENTS.md") {
    return FEATURE_AGENTS_MAX_BYTES;
  }
  if (relPath === "src/shared/chart-space/AGENTS.md") {
    return FEATURE_AGENTS_MAX_BYTES;
  }
  if (
    relPath === "src/core/AGENTS.md" ||
    relPath === "src/app/AGENTS.md" ||
    relPath === "src/test-support/AGENTS.md"
  ) {
    return FEATURE_AGENTS_MAX_BYTES;
  }
  return null;
}

/**
 * @param {string} root
 * @returns {string[]}
 */
export function collectAgentsSizeErrors(root) {
  /** @type {string[]} */
  const errors = [];
  for (const relPath of collectAgentsMdRelPaths(root)) {
    const maxBytes = agentsMdMaxBytes(relPath);
    if (maxBytes === null) {
      continue;
    }
    const bytes = fs.statSync(path.join(root, relPath)).size;
    if (bytes > maxBytes) {
      errors.push(
        `${relPath}: AGENTS.md exceeds ${maxBytes} bytes (found ${bytes})`,
      );
    }
  }
  return errors;
}

/** Finished-PR narrative phrases in AGENTS.md (Issue #490 is intentionally allowed). */
const AGENTS_HISTORY_CHECKS = [
  { label: "PR number", pattern: /PR\s*[#＃]?\s*\d+/ },
  { label: "フェーズ分け", pattern: /フェーズ分け/ },
  { label: "全4本の PR", pattern: /全4本の PR/ },
];

/**
 * @param {string} root
 * @returns {string[]}
 */
export function collectAgentsHistoryErrors(root) {
  /** @type {string[]} */
  const errors = [];
  for (const relPath of collectAgentsMdRelPaths(root)) {
    const content = fs.readFileSync(path.join(root, relPath), "utf8");
    for (const { label, pattern } of AGENTS_HISTORY_CHECKS) {
      if (pattern.test(content)) {
        errors.push(
          `${relPath}: AGENTS.md must not contain finished PR history (${label})`,
        );
      }
    }
  }
  return errors;
}

/**
 * @param {string} markdown
 */
export function stripFencedCodeBlocks(markdown) {
  return markdown.replace(/```[\s\S]*?```/g, "").replace(/~~~[\s\S]*?~~~/g, "");
}

/**
 * Remove inline backtick spans so example links inside `...` are not validated.
 * @param {string} markdown
 */
export function stripInlineCodeSpans(markdown) {
  return markdown.replace(/`[^`\n]+`/g, "");
}

/**
 * @param {string} markdown
 */
export function markdownForLinkScan(markdown) {
  return stripInlineCodeSpans(stripFencedCodeBlocks(markdown));
}

/**
 * @param {string} markdown
 * @returns {string[]}
 */
export function extractMarkdownLinkTargets(markdown) {
  /** @type {string[]} */
  const targets = [];
  for (const match of markdown.matchAll(LINK_PATTERN)) {
    targets.push(match[1].trim());
  }
  return targets;
}

/**
 * @param {string} url
 */
export function isExternalOrSpecialUrl(url) {
  return /^(https?:|mailto:|tel:|data:)/i.test(url);
}

/**
 * @param {string} yaml
 * @param {string} field
 */
export function readYamlScalar(yaml, field) {
  const folded = yaml.match(
    new RegExp(`^${field}:\\s*>[^\\n]*\\n((?:[ \\t].*(?:\\n|$))*)`, "m"),
  );
  if (folded) {
    return folded[1]
      .split(/\r?\n/)
      .map((line) => line.replace(/^\s+/, ""))
      .filter((line) => line.length > 0)
      .join(" ")
      .trim();
  }
  const literal = yaml.match(
    new RegExp(`^${field}:\\s*\\|[^\\n]*\\n((?:[ \\t].*(?:\\n|$))*)`, "m"),
  );
  if (literal) {
    return literal[1]
      .split(/\r?\n/)
      .map((line) => line.replace(/^\s+/, ""))
      .join("\n")
      .trim();
  }
  const lineMatch = yaml.match(new RegExp(`^${field}:\\s*(.+)$`, "m"));
  if (!lineMatch) {
    return null;
  }
  let value = lineMatch[1].trim();
  if (
    (value.startsWith('"') && value.endsWith('"')) ||
    (value.startsWith("'") && value.endsWith("'"))
  ) {
    value = value.slice(1, -1);
  }
  return value;
}

/**
 * @param {string} content
 * @param {string} relPath
 * @returns {string[]}
 */
export function validateSkillFrontmatter(content, relPath) {
  if (!relPath.endsWith("/SKILL.md") && !relPath.endsWith("SKILL.md")) {
    return [];
  }
  const match = content.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!match) {
    return [`${relPath}: SKILL.md must start with YAML frontmatter`];
  }
  const yaml = match[1];
  const errors = [];
  const name = readYamlScalar(yaml, "name");
  if (name === null || name.length === 0) {
    errors.push(`${relPath}: frontmatter "name" is required`);
  }
  const description = readYamlScalar(yaml, "description");
  if (description === null || description.length === 0) {
    errors.push(`${relPath}: frontmatter "description" is required`);
  }
  return errors;
}

/**
 * @param {string} root
 * @param {string} sourceRel
 * @param {string} url
 * @returns {{ ok: true, target: string } | { ok: false, reason: string }}
 */
export function resolveRelativeFileLink(root, sourceRel, url) {
  const trimmed = url.trim();
  if (isExternalOrSpecialUrl(trimmed)) {
    return { ok: true, target: "" };
  }
  const hashIndex = trimmed.indexOf("#");
  const pathPart = hashIndex >= 0 ? trimmed.slice(0, hashIndex) : trimmed;
  if (pathPart.length === 0) {
    return { ok: true, target: "" };
  }
  if (pathPart.includes("://")) {
    return { ok: true, target: "" };
  }

  const sourceDir = path.dirname(path.join(root, sourceRel));
  const resolved = path.normalize(path.join(sourceDir, pathPart));
  const relativeToRoot = path.relative(root, resolved);
  if (relativeToRoot.startsWith("..") || path.isAbsolute(relativeToRoot)) {
    return { ok: false, reason: `link escapes repository: ${url}` };
  }

  if (!fs.existsSync(resolved)) {
    return { ok: false, reason: `broken relative link: ${url}` };
  }
  const stat = fs.statSync(resolved);
  if (!stat.isFile() && !stat.isDirectory()) {
    return { ok: false, reason: `link target is missing: ${url}` };
  }
  return { ok: true, target: resolved };
}

/**
 * @param {string} line
 */
function normalizedClauseMoveTableLine(line) {
  return line.trimStart();
}

/**
 * @param {string} line
 */
function lineLooksLikeClauseMoveTableRow(line) {
  return normalizedClauseMoveTableLine(line).startsWith("|");
}

/**
 * @param {string} left
 * @param {string} right
 */
function isLegitimateMoveTableHeader(left, right) {
  return (
    left.includes("旧") &&
    left.includes("番号") &&
    right.includes("新") &&
    right.includes("番号")
  );
}

/**
 * @param {string} line
 * @param {{ beforeDataRows: boolean }} context
 * @returns {"separator" | "header" | { old: number, new: number } | { malformed: true, raw: string }}
 */
function parseClauseMoveTableRow(line, { beforeDataRows }) {
  const normalized = normalizedClauseMoveTableLine(line);
  const match = normalized.match(/^\|\s*([^|]+?)\s*\|\s*([^|]+?)\s*\|/);
  if (!match) {
    return { malformed: true, raw: line.trim() };
  }
  const left = match[1].trim();
  const right = match[2].trim();
  if (/^[-:\s]+$/.test(left) && /^[-:\s]+$/.test(right)) {
    return "separator";
  }
  if (isLegitimateMoveTableHeader(left, right) && beforeDataRows) {
    return "header";
  }
  if (!/^\d+$/.test(left) || !/^\d+$/.test(right)) {
    return { malformed: true, raw: line.trim() };
  }
  return { old: Number(left), new: Number(right) };
}

/**
 * @param {string} markdown
 * @returns {{ pairs: [number, number][], errors: string[] }}
 */
export function parseClauseMoveTable(markdown) {
  /** @type {string[]} */
  const errors = [];
  const sectionIndex = markdown.search(MOVE_TABLE_SECTION_HEADING);
  if (sectionIndex < 0) {
    return {
      pairs: [],
      errors: ["missing move-table section heading (## 旧 52…)"],
    };
  }

  /** @type {[number, number][]} */
  const pairs = [];
  const lines = markdown.slice(sectionIndex).split(/\r?\n/);
  let tableStarted = false;

  for (const line of lines) {
    if (line.match(MOVE_TABLE_SECTION_HEADING) && !line.trimStart().startsWith("|")) {
      continue;
    }
    if (line.startsWith("## ") && !line.match(MOVE_TABLE_SECTION_HEADING)) {
      if (tableStarted) {
        break;
      }
      continue;
    }
    if (!lineLooksLikeClauseMoveTableRow(line)) {
      if (tableStarted) {
        if (line.trim().length === 0) {
          continue;
        }
        break;
      }
      continue;
    }

    const row = parseClauseMoveTableRow(line, {
      beforeDataRows: pairs.length === 0,
    });
    if (row === "separator" || row === "header") {
      tableStarted = true;
      continue;
    }
    if ("malformed" in row) {
      errors.push(`move table malformed row: ${row.raw}`);
      tableStarted = true;
      continue;
    }
    tableStarted = true;
    pairs.push([row.old, row.new]);
  }

  /** @type {Map<number, number>} */
  const byOld = new Map();
  /** @type {Map<number, number>} */
  const byNew = new Map();
  for (const [oldId, newId] of pairs) {
    if (byOld.has(oldId)) {
      errors.push(`move table duplicate old clause ${oldId}`);
    } else {
      byOld.set(oldId, newId);
    }
    if (byNew.has(newId)) {
      errors.push(`move table duplicate new clause ${newId}`);
    } else {
      byNew.set(newId, oldId);
    }
  }

  for (const [requiredOld, requiredNew] of REQUIRED_CLAUSE_MOVE_PAIRS) {
    if (byOld.get(requiredOld) !== requiredNew) {
      errors.push(
        `move table missing or wrong required pair ${requiredOld}→${requiredNew}`,
      );
    }
  }

  return { pairs, errors };
}

/**
 * @param {string} markdown
 * @param {string} [relPath]
 * @returns {string[]}
 */
export function validateScreenClauses51to57(
  markdown,
  relPath = IMPLEMENT_CHANGE_SCREEN_REL,
) {
  /** @type {string[]} */
  const errors = [];
  for (const clauseId of SCREEN_CLAUSE_IDS_51_57) {
    const pattern = new RegExp(`^${clauseId}\\. `, "gm");
    const count = [...markdown.matchAll(pattern)].length;
    if (count !== 1) {
      errors.push(
        `${relPath}: clause ${clauseId} must appear exactly once (found ${count})`,
      );
    }
  }
  return errors;
}

const IMPLEMENT_CHANGE_SKILL_REL = ".cursor/skills/implement-change";
const IMPLEMENT_CHANGE_REFERENCE_FILES = [
  "screen.md",
  "state.md",
  "tests.md",
  "docs.md",
];
/** @type {Readonly<Record<string, string>>} */
const IMPLEMENT_CHANGE_REFERENCE_HEADINGS = {
  "screen.md": "## 画面と操作",
  "state.md": "## 状態・モデル・描画・Tauri",
  "tests.md": "## テストと確認",
  "docs.md": "## 文書",
};
const REVIEW_PR_SKILL_REL = ".cursor/skills/review-pr";
const LEGACY_REVIEW_IMPLEMENTATION_REL = ".cursor/skills/review-implementation";

/**
 * @param {string} root
 * @returns {string[]}
 */
export function collectSlimSkillStructureErrors(root) {
  /** @type {string[]} */
  const errors = [];
  const entryRel = `${IMPLEMENT_CHANGE_SKILL_REL}/SKILL.md`;
  const entryAbs = path.join(root, entryRel);

  if (!fs.existsSync(entryAbs)) {
    errors.push(`${entryRel}: file not found`);
  } else {
    const entry = fs.readFileSync(entryAbs, "utf8");
    if (!/^## 着手前/m.test(entry)) {
      errors.push(`${entryRel}: missing ## 着手前`);
    }
    if (!/^## 完了条件/m.test(entry)) {
      errors.push(`${entryRel}: missing ## 完了条件`);
    }
    for (const refName of IMPLEMENT_CHANGE_REFERENCE_FILES) {
      const escaped = refName.replaceAll(".", "\\.");
      if (!new RegExp(`\\]\\(references/${escaped}\\)`).test(entry)) {
        errors.push(`${entryRel}: must link to references/${refName}`);
      }
    }
  }

  for (const refName of IMPLEMENT_CHANGE_REFERENCE_FILES) {
    const refRel = `${IMPLEMENT_CHANGE_SKILL_REL}/references/${refName}`;
    const refAbs = path.join(root, refRel);
    if (!fs.existsSync(refAbs)) {
      errors.push(`${refRel}: file not found`);
      continue;
    }
    const text = fs.readFileSync(refAbs, "utf8");
    const heading = IMPLEMENT_CHANGE_REFERENCE_HEADINGS[refName];
    const headingRe = new RegExp(
      heading.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
      "g",
    );
    const count = [...text.matchAll(headingRe)].length;
    if (count !== 1) {
      errors.push(
        `${refRel}: heading must appear exactly once (found ${count})`,
      );
    }
  }

  const reviewSkillRel = `${REVIEW_PR_SKILL_REL}/SKILL.md`;
  const reviewRefRel = `${REVIEW_PR_SKILL_REL}/reference.md`;
  if (!fs.existsSync(path.join(root, reviewSkillRel))) {
    errors.push(`${reviewSkillRel}: file not found`);
  }
  if (!fs.existsSync(path.join(root, reviewRefRel))) {
    errors.push(`${reviewRefRel}: file not found`);
  }

  if (fs.existsSync(path.join(root, LEGACY_REVIEW_IMPLEMENTATION_REL))) {
    errors.push(
      `${LEGACY_REVIEW_IMPLEMENTATION_REL}: directory must not exist (use review-pr)`,
    );
  }

  errors.push(...collectRestoredUniversalRuleErrors(root));

  return errors;
}

/** @type {readonly string[]} */
export const RESTORED_UNIVERSAL_RULE_PHRASES = [
  "keyCode",
  "229",
  "blur",
  "4.5:1",
  "3:1",
  ":root",
  "表示モードとの交点",
  "未対応",
  "compilerOptions.types",
  "P-AG-04",
  "offsetParent",
  "instanceof Element",
  "head SHA",
  "JSON_SKILL_NAMES",
  "関係のないプロセスへシグナルを送らない",
  "ゾーンを主語",
  "元の入口の主語",
  "描くコンポーネントがその状態を読む",
  "独立した状態機械",
  "コンポーネントが残り state が残る",
  "サイズ上限、検証、エラー処理",
  "REVIEW.md の指摘",
  "ファイルを書かない例外",
  "足さない判断だけを書いて完了にしない",
];

const FEATURE_NOTES_INDEX_HEADING = "機能フォルダへ移す前の領域メモ";

/**
 * @param {string} root
 * @param {string} rel
 * @returns {string}
 */
function readIfExists(root, rel) {
  const abs = path.join(root, rel);
  return fs.existsSync(abs) ? fs.readFileSync(abs, "utf8") : "";
}

/**
 * Slim skeleton checks cannot see dropped body rules. Keep the untested
 * universal phrases in implement-change or feature-notes, and keep readers
 * pointing at the feature-notes index.
 * @param {string} root
 * @returns {string[]}
 */
export function collectRestoredUniversalRuleErrors(root) {
  /** @type {string[]} */
  const errors = [];
  const skillRels = [
    `${IMPLEMENT_CHANGE_SKILL_REL}/SKILL.md`,
    ...IMPLEMENT_CHANGE_REFERENCE_FILES.map(
      (name) => `${IMPLEMENT_CHANGE_SKILL_REL}/references/${name}`,
    ),
  ];
  const skillPresent = skillRels.every((rel) =>
    fs.existsSync(path.join(root, rel)),
  );
  if (!skillPresent) {
    return errors;
  }

  let corpus = skillRels.map((rel) => readIfExists(root, rel)).join("\n");
  const agentsDocsAndTestsRel = "docs/agents-docs-and-tests.md";
  if (fs.existsSync(path.join(root, agentsDocsAndTestsRel))) {
    corpus += `\n${readIfExists(root, agentsDocsAndTestsRel)}`;
  }
  const notesDir = path.join(root, "docs/feature-notes");
  if (fs.existsSync(notesDir)) {
    for (const name of fs.readdirSync(notesDir)) {
      if (name.endsWith(".md")) {
        corpus += `\n${fs.readFileSync(path.join(notesDir, name), "utf8")}`;
      }
    }
  }
  for (const phrase of RESTORED_UNIVERSAL_RULE_PHRASES) {
    if (!corpus.includes(phrase)) {
      errors.push(
        `slim implement-change and feature-notes must keep universal rule phrase: ${phrase}`,
      );
    }
  }

  for (const rel of [
    ".cursor/agents/builder.md",
    ".cursor/skills/review-pr/SKILL.md",
  ]) {
    const text = readIfExists(root, rel);
    if (!text) {
      continue;
    }
    if (!text.includes(FEATURE_NOTES_INDEX_HEADING)) {
      errors.push(
        `${rel}: must read feature-notes via agents-agent-index 「${FEATURE_NOTES_INDEX_HEADING}」`,
      );
    }
    if (text.includes("同名ファイル")) {
      errors.push(
        `${rel}: must not tell readers to open a same-named feature-notes file`,
      );
    }
  }

  const map = readIfExists(root, "docs/agents-doc-update-map.md");
  if (map && !map.includes("reference.md")) {
    errors.push(
      "docs/agents-doc-update-map.md: agent markdown row must include skill-root reference.md",
    );
  }

  const reviewRef = readIfExists(root, ".cursor/skills/review-pr/reference.md");
  if (reviewRef) {
    for (const phrase of ["表示モードとの交点", "対象外", "未記載"]) {
      if (!reviewRef.includes(phrase)) {
        errors.push(
          `.cursor/skills/review-pr/reference.md: must keep intersection check phrase: ${phrase}`,
        );
      }
    }
  }

  return errors;
}

export function collectLinkErrors(root) {
  const errors = [];
  for (const relPath of collectAgentDocRelPaths(root)) {
    const abs = path.join(root, relPath);
    const content = fs.readFileSync(abs, "utf8");
    errors.push(...validateSkillFrontmatter(content, relPath));
    const stripped = markdownForLinkScan(content);
    for (const url of extractMarkdownLinkTargets(stripped)) {
      const result = resolveRelativeFileLink(root, relPath, url);
      if (!result.ok) {
        errors.push(`${relPath}: ${result.reason}`);
      }
    }
  }
  return errors;
}

/**
 * @param {string} root
 */
export function printAlwaysOnByteSizes(root) {
  /** @type {string[]} */
  const targets = ["AGENTS.md"];
  const rulesDir = path.join(root, ".cursor/rules");
  for (const name of fs.readdirSync(rulesDir)) {
    if (!name.endsWith(".mdc")) {
      continue;
    }
    const rel = `.cursor/rules/${name}`;
    const text = fs.readFileSync(path.join(root, rel), "utf8");
    if (/^alwaysApply:\s*true\s*$/m.test(text)) {
      targets.push(rel);
    }
  }
  for (const rel of targets) {
    const bytes = fs.statSync(path.join(root, rel)).size;
    console.log(`${rel}: ${bytes} bytes`);
  }
}

/**
 * @param {string} root
 */
export function runCheckAgentDocs(root = defaultRepoRoot) {
  printAlwaysOnByteSizes(root);
  const errors = [
    ...collectLinkErrors(root),
    ...collectSlimSkillStructureErrors(root),
    ...collectFeatureFileIndexErrors(root),
    ...collectAgentsSizeErrors(root),
    ...collectAgentsHistoryErrors(root),
  ];
  if (errors.length > 0) {
    console.error("check-agent-docs failed:");
    for (const err of errors) {
      console.error(`  - ${err}`);
    }
    process.exit(1);
  }
  console.log(
    `check-agent-docs ok (${collectAgentDocRelPaths(root).length} agent-doc files; links, frontmatter, slim skills, feature file index, AGENTS size/history)`,
  );
}

const isMain =
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMain) {
  const rootArg = process.argv[2];
  runCheckAgentDocs(rootArg ? path.resolve(rootArg) : defaultRepoRoot);
}

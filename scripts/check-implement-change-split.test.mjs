import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import {
  collectAgentDocRelPaths,
  collectLinkErrors,
  validateSkillFrontmatter,
} from "./check-agent-docs.mjs";

const repoRoot = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const skillRoot = ".cursor/skills/implement-change";
const entryRel = `${skillRoot}/SKILL.md`;
const selfPath = fileURLToPath(import.meta.url);

function readRel(rel) {
  return fs.readFileSync(path.join(repoRoot, rel), "utf8");
}

function assertNoHistoricalGitOrSubprocessHarness() {
  const selfSource = fs.readFileSync(selfPath, "utf8");
  for (const line of selfSource.split("\n")) {
    if (!line.startsWith("import ")) {
      continue;
    }
    assert.doesNotMatch(
      line,
      /(?:^|\/)child_process/,
      `import must not use child_process: ${line}`,
    );
  }
  assert.doesNotMatch(selfSource, /\bexecSync\s*\(/);
  assert.doesNotMatch(selfSource, /\bspawnSync\s*\(/);
  assert.doesNotMatch(selfSource, /\bspawn\s*\(/);
}

test("implement-change references are scanned by the agent-doc checker", () => {
  assertNoHistoricalGitOrSubprocessHarness();
  const rels = collectAgentDocRelPaths(repoRoot);
  for (const name of ["screen.md", "state.md", "docs.md", "tests.md"]) {
    const expected = `${skillRoot}/references/${name}`;
    assert.ok(
      rels.includes(expected),
      `collectAgentDocRelPaths must include ${expected}`,
    );
  }
  const errors = collectLinkErrors(repoRoot);
  const skillErrors = errors.filter((e) => e.includes(skillRoot));
  assert.deepEqual(
    skillErrors,
    [],
    `implement-change link/frontmatter errors: ${skillErrors.join("; ")}`,
  );
});

test("reference files do not require skill frontmatter", () => {
  for (const name of ["screen.md", "state.md", "docs.md", "tests.md"]) {
    const rel = `${skillRoot}/references/${name}`;
    const content = readRel(rel);
    const errors = validateSkillFrontmatter(content, rel);
    assert.deepEqual(errors, []);
    assert.doesNotMatch(content, /^---\r?\nname:/m);
  }
  const entryErrors = validateSkillFrontmatter(readRel(entryRel), entryRel);
  assert.deepEqual(entryErrors, []);
});

test("entry keeps before-start and completion and omits moved headings", () => {
  const entry = readRel(entryRel);
  assert.match(entry, /^---\r?\nname: implement-change/m);
  assert.match(entry, /^## 着手前$/m);
  assert.match(entry, /^## 完了条件$/m);
  assert.match(entry, /## どの節を読むか/);
  assert.doesNotMatch(entry, /^## 画面と操作/m);
  assert.doesNotMatch(entry, /^## 状態・モデル・描画・Tauri/m);
  assert.doesNotMatch(entry, /^## 文書（原則/m);
  assert.doesNotMatch(entry, /^## テストと確認/m);
  assert.doesNotMatch(entry, /^利用者に見える挙動/m);
});

test("slim implement-change reference headings size and entry links", () => {
  const headings = [
    { file: "screen.md", heading: "## 画面と操作" },
    { file: "state.md", heading: "## 状態・モデル・描画・Tauri" },
    { file: "tests.md", heading: "## テストと確認" },
    { file: "docs.md", heading: "## 文書" },
  ];
  const entry = readRel(entryRel);
  let totalChars = entry.length;
  for (const { file, heading } of headings) {
    const rel = `${skillRoot}/references/${file}`;
    const text = readRel(rel);
    totalChars += text.length;
    const headingRe = new RegExp(heading.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "g");
    assert.equal(
      [...text.matchAll(headingRe)].length,
      1,
      `${rel} heading once`,
    );
    assert.match(
      entry,
      new RegExp(`\\]\\(references/${file.replace(".", "\\.")}\\)`),
      `entry links ${file}`,
    );
  }
  assert.ok(
    totalChars >= 5000 && totalChars <= 6000,
    `character count ${totalChars} must be 5000–6000`,
  );
});

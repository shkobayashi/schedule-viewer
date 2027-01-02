import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import test from "node:test";
import { fileURLToPath } from "node:url";
import {
  CLAUSE_MOVE_SPLIT_REL,
  collectAgentDocRelPaths,
  collectAgentsHistoryErrors,
  collectAgentsSizeErrors,
  collectLinkErrors,
  collectRestoredUniversalRuleErrors,
  collectSlimSkillStructureErrors,
  extractMarkdownLinkTargets,
  markdownForLinkScan,
  parseClauseMoveTable,
  resolveRelativeFileLink,
  stripFencedCodeBlocks,
  validateSkillFrontmatter,
} from "./check-agent-docs.mjs";
import { collectFeatureFileIndexErrors } from "./feature-file-index.mjs";

const repoRoot = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");

const repoSplitDoc = fs.readFileSync(
  path.join(repoRoot, CLAUSE_MOVE_SPLIT_REL),
  "utf8",
);

function clauseTableErrors(splitMarkdown) {
  return parseClauseMoveTable(splitMarkdown).errors;
}

function writeMinimalAgentDocRoot(root) {
  fs.mkdirSync(path.join(root, "docs"), { recursive: true });
  fs.mkdirSync(path.join(root, ".cursor/rules"), { recursive: true });
  fs.writeFileSync(path.join(root, "AGENTS.md"), "agent doc checker fixture root\n");
}

function tempRepoRoot() {
  return fs.mkdtempSync(path.join(os.tmpdir(), "check-agent-docs-"));
}

/** @param {number} byteLength */
function asciiBytes(byteLength) {
  return "x".repeat(byteLength);
}

test("stripFencedCodeBlocks removes fenced links", () => {
  const md = "See [ok](ok.md)\n```md\n[hidden](missing.md)\n```\n";
  const stripped = stripFencedCodeBlocks(md);
  assert.deepEqual(extractMarkdownLinkTargets(stripped), ["ok.md"]);
});

test("collectAgentDocRelPaths includes architecture-principles.md when present", () => {
  const root = tempRepoRoot();
  writeMinimalAgentDocRoot(root);
  fs.mkdirSync(path.join(root, ".cursor/skills"), { recursive: true });
  assert.ok(
    !collectAgentDocRelPaths(root).includes("docs/architecture-principles.md"),
  );
  fs.writeFileSync(
    path.join(root, "docs/architecture-principles.md"),
    "architecture principles stub\n",
  );
  const rels = collectAgentDocRelPaths(root);
  assert.ok(rels.includes("docs/architecture-principles.md"));
});

test("broken relative link in architecture-principles.md fails", () => {
  const root = tempRepoRoot();
  writeMinimalAgentDocRoot(root);
  fs.mkdirSync(path.join(root, ".cursor/skills"), { recursive: true });
  fs.writeFileSync(
    path.join(root, "docs/architecture-principles.md"),
    "[x](missing-target.md)\n",
  );
  const errors = collectLinkErrors(root);
  assert.ok(errors.some((e) => e.includes("docs/architecture-principles.md")));
  assert.ok(errors.some((e) => e.includes("broken relative link")));
});

test("collectAgentDocRelPaths includes nested feature AGENTS and docs", () => {
  const root = tempRepoRoot();
  writeMinimalAgentDocRoot(root);
  fs.mkdirSync(path.join(root, ".cursor/skills"), { recursive: true });
  fs.mkdirSync(path.join(root, "src/features/demo"), { recursive: true });
  fs.mkdirSync(path.join(root, "src/features/demo/docs"), { recursive: true });
  fs.writeFileSync(path.join(root, "src/features/demo/AGENTS.md"), "nested agents\n");
  fs.writeFileSync(path.join(root, "src/features/demo/docs/guide.md"), "guide\n");
  const rels = collectAgentDocRelPaths(root);
  assert.ok(rels.includes("src/features/demo/AGENTS.md"));
  assert.ok(rels.includes("src/features/demo/docs/guide.md"));
});

test("collectAgentDocRelPaths includes chart-space AGENTS.md when present", () => {
  const root = tempRepoRoot();
  writeMinimalAgentDocRoot(root);
  fs.mkdirSync(path.join(root, ".cursor/skills"), { recursive: true });
  assert.ok(
    !collectAgentDocRelPaths(root).includes("src/shared/chart-space/AGENTS.md"),
  );
  fs.mkdirSync(path.join(root, "src/shared/chart-space"), { recursive: true });
  fs.writeFileSync(
    path.join(root, "src/shared/chart-space/AGENTS.md"),
    "chart-space agents stub\n",
  );
  const rels = collectAgentDocRelPaths(root);
  assert.ok(rels.includes("src/shared/chart-space/AGENTS.md"));
});

test("collectAgentDocRelPaths includes shared AGENTS.md when present", () => {
  const root = tempRepoRoot();
  writeMinimalAgentDocRoot(root);
  fs.mkdirSync(path.join(root, ".cursor/skills"), { recursive: true });
  assert.ok(
    !collectAgentDocRelPaths(root).includes("src/shared/AGENTS.md"),
  );
  fs.mkdirSync(path.join(root, "src/shared"), { recursive: true });
  fs.writeFileSync(
    path.join(root, "src/shared/AGENTS.md"),
    "shared agents stub\n",
  );
  const rels = collectAgentDocRelPaths(root);
  assert.ok(rels.includes("src/shared/AGENTS.md"));
});

test("collectAgentDocRelPaths includes core, app, and test-support AGENTS.md when present", () => {
  const root = tempRepoRoot();
  writeMinimalAgentDocRoot(root);
  fs.mkdirSync(path.join(root, ".cursor/skills"), { recursive: true });
  const layerPaths = [
    "src/core/AGENTS.md",
    "src/app/AGENTS.md",
    "src/test-support/AGENTS.md",
  ];
  for (const rel of layerPaths) {
    assert.ok(!collectAgentDocRelPaths(root).includes(rel));
  }
  fs.mkdirSync(path.join(root, "src/core"), { recursive: true });
  fs.mkdirSync(path.join(root, "src/app"), { recursive: true });
  fs.mkdirSync(path.join(root, "src/test-support"), { recursive: true });
  fs.writeFileSync(path.join(root, "src/core/AGENTS.md"), "core agents stub\n");
  fs.writeFileSync(path.join(root, "src/app/AGENTS.md"), "app agents stub\n");
  fs.writeFileSync(
    path.join(root, "src/test-support/AGENTS.md"),
    "test-support agents stub\n",
  );
  const rels = collectAgentDocRelPaths(root);
  for (const rel of layerPaths) {
    assert.ok(rels.includes(rel));
  }
});

test("collectAgentDocRelPaths includes feature-notes and skill-root reference.md", () => {
  const root = tempRepoRoot();
  writeMinimalAgentDocRoot(root);
  fs.mkdirSync(path.join(root, "docs/feature-notes"), { recursive: true });
  fs.writeFileSync(path.join(root, "docs/feature-notes/demo.md"), "note\n");
  fs.mkdirSync(path.join(root, ".cursor/skills/demo"), { recursive: true });
  fs.writeFileSync(path.join(root, ".cursor/skills/demo/reference.md"), "ref\n");
  const rels = collectAgentDocRelPaths(root);
  assert.ok(rels.includes("docs/feature-notes/demo.md"));
  assert.ok(rels.includes(".cursor/skills/demo/reference.md"));
});

test("broken relative link in nested feature doc fails", () => {
  const root = tempRepoRoot();
  writeMinimalAgentDocRoot(root);
  fs.mkdirSync(path.join(root, ".cursor/skills"), { recursive: true });
  fs.mkdirSync(path.join(root, "src/features/demo/docs"), { recursive: true });
  fs.writeFileSync(
    path.join(root, "src/features/demo/docs/broken.md"),
    "[x](missing-target.md)\n",
  );
  const errors = collectLinkErrors(root);
  assert.ok(
    errors.some((e) => e.includes("src/features/demo/docs/broken.md")),
  );
  assert.ok(errors.some((e) => e.includes("broken relative link")));
});

test("resolveRelativeFileLink rejects broken relative link", () => {
  const root = tempRepoRoot();
  const docsDir = path.join(root, "docs");
  fs.mkdirSync(docsDir, { recursive: true });
  fs.mkdirSync(path.join(root, ".cursor/skills"), { recursive: true });
  fs.mkdirSync(path.join(root, ".cursor/rules"), { recursive: true });
  fs.writeFileSync(path.join(root, "AGENTS.md"), "stub\n");
  fs.writeFileSync(
    path.join(docsDir, "agents-a.md"),
    "[x](../missing.md)\n",
  );
  const errors = collectLinkErrors(root);
  assert.ok(errors.some((e) => e.includes("broken relative link")));
});

test("validateSkillFrontmatter rejects missing description", () => {
  const content = `---
name: sample-skill
---

# body
`;
  const errors = validateSkillFrontmatter(content, ".cursor/skills/sample/SKILL.md");
  assert.deepEqual(errors, [
    '.cursor/skills/sample/SKILL.md: frontmatter "description" is required',
  ]);
});

test("valid relative links and frontmatter pass in fixture tree", () => {
  const root = tempRepoRoot();
  fs.writeFileSync(path.join(root, "AGENTS.md"), "[map](docs/agents-map.md)\n");
  fs.mkdirSync(path.join(root, "docs"), { recursive: true });
  fs.writeFileSync(path.join(root, "docs", "agents-map.md"), "ok\n");
  fs.mkdirSync(path.join(root, ".cursor/skills/demo"), { recursive: true });
  fs.writeFileSync(
    path.join(root, ".cursor/skills/demo/SKILL.md"),
    `---
name: demo
description: Demo skill for fixture.
---

[rule](../../rules/demo.mdc)
`,
  );
  fs.mkdirSync(path.join(root, ".cursor/rules"), { recursive: true });
  fs.writeFileSync(path.join(root, ".cursor/rules/demo.mdc"), "ok\n");
  const errors = collectLinkErrors(root);
  assert.deepEqual(errors, []);
});

test("check-agent-docs passes on repository agent-doc tree", () => {
  const result = spawnSync(process.execPath, ["scripts/check-agent-docs.mjs"], {
    encoding: "utf8",
    cwd: repoRoot,
  });
  assert.equal(
    result.status,
    0,
    result.stderr || result.stdout || "check-agent-docs exited non-zero",
  );
  assert.match(result.stdout, /AGENTS\.md: \d+ bytes/);
});

test("resolveRelativeFileLink accepts external URL without file check", () => {
  const root = tempRepoRoot();
  const result = resolveRelativeFileLink(
    root,
    "AGENTS.md",
    "https://example.com/doc.md",
  );
  assert.equal(result.ok, true);
});

test("resolveRelativeFileLink accepts existing directory target", () => {
  const root = tempRepoRoot();
  fs.mkdirSync(path.join(root, "docs"), { recursive: true });
  fs.writeFileSync(path.join(root, "AGENTS.md"), "stub\n");
  const result = resolveRelativeFileLink(root, "AGENTS.md", "docs");
  assert.equal(result.ok, true);
});

test("inline backtick link is ignored after fence strip", () => {
  const md = "Example `[broken](missing.md)` in prose.\n";
  const stripped = markdownForLinkScan(md);
  assert.deepEqual(extractMarkdownLinkTargets(stripped), []);
});

test("unquoted broken prose link still fails", () => {
  const root = tempRepoRoot();
  fs.mkdirSync(path.join(root, "docs"), { recursive: true });
  fs.mkdirSync(path.join(root, ".cursor/skills"), { recursive: true });
  fs.mkdirSync(path.join(root, ".cursor/rules"), { recursive: true });
  fs.writeFileSync(path.join(root, "AGENTS.md"), "stub\n");
  fs.writeFileSync(
    path.join(root, "docs", "agents-a.md"),
    "See [x](no-such.md) in prose.\n",
  );
  const errors = collectLinkErrors(root);
  assert.ok(errors.some((e) => e.includes("broken relative link")));
});

test("validateSkillFrontmatter rejects empty quoted description", () => {
  const content = `---
name: sample-skill
description: ""
---

# body
`;
  const errors = validateSkillFrontmatter(content, ".cursor/skills/sample/SKILL.md");
  assert.deepEqual(errors, [
    '.cursor/skills/sample/SKILL.md: frontmatter "description" is required',
  ]);
});

test("clause move table rejects destination 58 for old 54", () => {
  const split = repoSplitDoc.replace("| 54 | 57 |", "| 54 | 58 |");
  const errors = clauseTableErrors(split);
  assert.ok(
    errors.some((e) => e.includes("missing or wrong required pair 54→57")),
    errors.join("; "),
  );
});

test("clause move table rejects missing pair for old 52", () => {
  const split = repoSplitDoc.replace(/\| 52 \| 55 \|\n/, "");
  const errors = clauseTableErrors(split);
  assert.ok(
    errors.some((e) => e.includes("missing or wrong required pair 52→55")),
    errors.join("; "),
  );
});

test("clause move table rejects duplicate new 55", () => {
  const split = repoSplitDoc.replace(
    "| 54 | 57 |",
    "| 54 | 57 |\n| 99 | 55 |",
  );
  const errors = clauseTableErrors(split);
  assert.ok(
    errors.some((e) => e.includes("duplicate new clause 55")),
    errors.join("; "),
  );
});

test("clause move table rejects duplicate old 52", () => {
  const split = repoSplitDoc.replace("| 52 | 55 |", "| 52 | 55 |\n| 52 | 56 |");
  const errors = clauseTableErrors(split);
  assert.ok(
    errors.some((e) => e.includes("duplicate old clause 52")),
    errors.join("; "),
  );
});

test("clause move table rejects indented duplicate new 55", () => {
  const split = repoSplitDoc.replace(
    "| 54 | 57 |",
    "| 54 | 57 |\n | 99 | 55 |",
  );
  const errors = clauseTableErrors(split);
  assert.ok(
    errors.some((e) => e.includes("duplicate new clause 55")),
    errors.join("; "),
  );
});

test("clause move table rejects single-cell malformed row", () => {
  const split = repoSplitDoc.replace(
    "| 53 | 56 |",
    "| 53 | 56 |\n| not-a-pair |",
  );
  const errors = clauseTableErrors(split);
  assert.ok(
    errors.some((e) => e.includes("malformed row")),
    errors.join("; "),
  );
});

test("clause move table accepts indented valid mapping row", () => {
  const split = repoSplitDoc.replace("| 53 | 56 |", " | 53 | 56 |");
  assert.deepEqual(clauseTableErrors(split), []);
});

test("clause move table rejects mixed numeric and new header cell after data", () => {
  const split = repoSplitDoc.replace(
    "| 54 | 57 |",
    "| 54 | 57 |\n| 99 | 新番号 |",
  );
  const errors = clauseTableErrors(split);
  assert.ok(
    errors.some((e) => e.includes("malformed row")),
    errors.join("; "),
  );
});

test("clause move table rejects mixed old header cell and numeric after data", () => {
  const split = repoSplitDoc.replace(
    "| 54 | 57 |",
    "| 54 | 57 |\n| 旧番号 | 99 |",
  );
  const errors = clauseTableErrors(split);
  assert.ok(
    errors.some((e) => e.includes("malformed row")),
    errors.join("; "),
  );
});

test("clause move table rejects repeated header row after data", () => {
  const split = repoSplitDoc.replace(
    "| 54 | 57 |",
    "| 54 | 57 |\n| 旧番号 | 新番号 |",
  );
  const errors = clauseTableErrors(split);
  assert.ok(
    errors.some((e) => e.includes("malformed row")),
    errors.join("; "),
  );
});

test("clause move table accepts extra mapping rows after required pairs", () => {
  const split = repoSplitDoc.replace(
    "| 54 | 57 |",
    "| 54 | 57 |\n| 60 | 70 |",
  );
  assert.deepEqual(clauseTableErrors(split), []);
});

test("clause move table rejects malformed mapping row", () => {
  const split = repoSplitDoc.replace(
    "| 53 | 56 |",
    "| fifty-three | fifty-six |",
  );
  const errors = clauseTableErrors(split);
  assert.ok(
    errors.some((e) => e.includes("malformed row")),
    errors.join("; "),
  );
  assert.ok(
    errors.some((e) => e.includes("missing or wrong required pair 53→56")),
    errors.join("; "),
  );
});

test("repository slim skill structure passes", () => {
  assert.deepEqual(collectSlimSkillStructureErrors(repoRoot), []);
});

test("repository restored universal rule phrases remain", () => {
  assert.deepEqual(collectRestoredUniversalRuleErrors(repoRoot), []);
});

test("universal rule phrase check fails when keyCode 229 is removed", () => {
  const root = tempRepoRoot();
  writeMinimalAgentDocRoot(root);
  fs.cpSync(
    path.join(repoRoot, ".cursor/skills/implement-change"),
    path.join(root, ".cursor/skills/implement-change"),
    { recursive: true },
  );
  fs.cpSync(
    path.join(repoRoot, "docs/feature-notes"),
    path.join(root, "docs/feature-notes"),
    { recursive: true },
  );
  fs.copyFileSync(
    path.join(repoRoot, "docs/agents-docs-and-tests.md"),
    path.join(root, "docs/agents-docs-and-tests.md"),
  );
  const screenRel = ".cursor/skills/implement-change/references/screen.md";
  const screenAbs = path.join(root, screenRel);
  const original = fs.readFileSync(screenAbs, "utf8");
  fs.writeFileSync(screenAbs, original.replaceAll("keyCode", "imeKey").replaceAll("229", "0"));
  const errors = collectRestoredUniversalRuleErrors(root);
  assert.ok(
    errors.some((e) => e.includes("keyCode")),
    errors.join("; "),
  );
  assert.ok(
    errors.some((e) => e.includes("229")),
    errors.join("; "),
  );
});

test("universal rule phrase check fails when intersection review is removed", () => {
  const root = tempRepoRoot();
  writeMinimalAgentDocRoot(root);
  fs.cpSync(
    path.join(repoRoot, ".cursor/skills/implement-change"),
    path.join(root, ".cursor/skills/implement-change"),
    { recursive: true },
  );
  fs.cpSync(
    path.join(repoRoot, "docs/feature-notes"),
    path.join(root, "docs/feature-notes"),
    { recursive: true },
  );
  fs.copyFileSync(
    path.join(repoRoot, "docs/agents-docs-and-tests.md"),
    path.join(root, "docs/agents-docs-and-tests.md"),
  );
  fs.mkdirSync(path.join(root, ".cursor/skills/review-pr"), { recursive: true });
  fs.writeFileSync(
    path.join(root, ".cursor/skills/review-pr/reference.md"),
    "no intersection check\n",
  );
  const errors = collectRestoredUniversalRuleErrors(root);
  assert.ok(
    errors.some((e) => e.includes("表示モードとの交点")),
    errors.join("; "),
  );
});

test("repository feature file index is fresh", () => {
  assert.deepEqual(collectFeatureFileIndexErrors(repoRoot), []);
});

test("check-agent-docs command fails on slim skill structure mutation", () => {
  const root = tempRepoRoot();
  writeMinimalAgentDocRoot(root);
  fs.mkdirSync(path.join(root, ".cursor/skills"), { recursive: true });
  const script = path.join(repoRoot, "scripts/check-agent-docs.mjs");
  const result = spawnSync(process.execPath, [script, root], {
    encoding: "utf8",
    cwd: repoRoot,
  });
  assert.notEqual(result.status, 0, result.stdout || "expected non-zero exit");
  assert.match(result.stderr, /check-agent-docs failed|must not exist|not found/);
});

test("collectAgentsSizeErrors fails when root AGENTS.md exceeds 12000 bytes", () => {
  const root = tempRepoRoot();
  fs.writeFileSync(path.join(root, "AGENTS.md"), asciiBytes(12001));
  const errors = collectAgentsSizeErrors(root);
  assert.ok(
    errors.some((e) => e.startsWith("AGENTS.md:") && e.includes("12000")),
    errors.join("; "),
  );
});

test("collectAgentsSizeErrors allows root AGENTS.md at 12000 bytes", () => {
  const root = tempRepoRoot();
  fs.writeFileSync(path.join(root, "AGENTS.md"), asciiBytes(12000));
  assert.deepEqual(collectAgentsSizeErrors(root), []);
});

test("collectAgentsSizeErrors fails when feature AGENTS.md exceeds 16000 bytes", () => {
  const root = tempRepoRoot();
  fs.mkdirSync(path.join(root, "src/features/demo"), { recursive: true });
  fs.writeFileSync(
    path.join(root, "src/features/demo/AGENTS.md"),
    asciiBytes(16001),
  );
  const errors = collectAgentsSizeErrors(root);
  assert.ok(
    errors.some(
      (e) =>
        e.startsWith("src/features/demo/AGENTS.md:") && e.includes("16000"),
    ),
    errors.join("; "),
  );
});

test("collectAgentsSizeErrors fails when chart-space AGENTS.md exceeds 16000 bytes", () => {
  const root = tempRepoRoot();
  fs.mkdirSync(path.join(root, "src/shared/chart-space"), { recursive: true });
  fs.writeFileSync(
    path.join(root, "src/shared/chart-space/AGENTS.md"),
    asciiBytes(16001),
  );
  const errors = collectAgentsSizeErrors(root);
  assert.ok(
    errors.some(
      (e) =>
        e.startsWith("src/shared/chart-space/AGENTS.md:") &&
        e.includes("16000"),
    ),
    errors.join("; "),
  );
});

test("collectAgentsSizeErrors fails when shared AGENTS.md exceeds 16000 bytes", () => {
  const root = tempRepoRoot();
  fs.mkdirSync(path.join(root, "src/shared"), { recursive: true });
  fs.writeFileSync(
    path.join(root, "src/shared/AGENTS.md"),
    asciiBytes(16001),
  );
  const errors = collectAgentsSizeErrors(root);
  assert.ok(
    errors.some(
      (e) =>
        e.startsWith("src/shared/AGENTS.md:") &&
        e.includes("16000"),
    ),
    errors.join("; "),
  );
});

test("collectAgentsSizeErrors fails when core, app, and test-support AGENTS.md exceed 16000 bytes", () => {
  const layerDirs = [
    ["src/core", "src/core/AGENTS.md"],
    ["src/app", "src/app/AGENTS.md"],
    ["src/test-support", "src/test-support/AGENTS.md"],
  ];
  for (const [dir, rel] of layerDirs) {
    const root = tempRepoRoot();
    fs.mkdirSync(path.join(root, dir), { recursive: true });
    fs.writeFileSync(path.join(root, rel), asciiBytes(16001));
    const errors = collectAgentsSizeErrors(root);
    assert.ok(
      errors.some((e) => e.startsWith(`${rel}:`) && e.includes("16000")),
      `${rel}: ${errors.join("; ")}`,
    );
  }
});

test("collectAgentsSizeErrors ignores oversized ft-map.md", () => {
  const root = tempRepoRoot();
  fs.writeFileSync(path.join(root, "AGENTS.md"), "within limit\n");
  fs.mkdirSync(path.join(root, "src/features/demo/docs"), { recursive: true });
  fs.writeFileSync(
    path.join(root, "src/features/demo/docs/ft-map.md"),
    asciiBytes(50000),
  );
  assert.deepEqual(collectAgentsSizeErrors(root), []);
});

test("collectAgentsHistoryErrors fails when AGENTS.md contains PR 1", () => {
  const root = tempRepoRoot();
  fs.writeFileSync(path.join(root, "AGENTS.md"), "merged in PR 1.\n");
  const errors = collectAgentsHistoryErrors(root);
  assert.ok(
    errors.some(
      (e) => e.includes("AGENTS.md") && e.includes("finished PR history"),
    ),
    errors.join("; "),
  );
});

test("collectAgentsHistoryErrors fails when AGENTS.md contains PR #1", () => {
  const root = tempRepoRoot();
  fs.writeFileSync(path.join(root, "AGENTS.md"), "merged in PR #1.\n");
  const errors = collectAgentsHistoryErrors(root);
  assert.ok(
    errors.some(
      (e) => e.includes("AGENTS.md") && e.includes("finished PR history"),
    ),
    errors.join("; "),
  );
});

test("collectAgentsHistoryErrors fails when AGENTS.md contains PR#12", () => {
  const root = tempRepoRoot();
  fs.writeFileSync(path.join(root, "AGENTS.md"), "see PR#12 for context.\n");
  const errors = collectAgentsHistoryErrors(root);
  assert.ok(
    errors.some(
      (e) => e.includes("AGENTS.md") && e.includes("finished PR history"),
    ),
    errors.join("; "),
  );
});

test("collectAgentsHistoryErrors fails when AGENTS.md contains PR ＃914", () => {
  const root = tempRepoRoot();
  fs.writeFileSync(path.join(root, "AGENTS.md"), "merged in PR ＃914.\n");
  const errors = collectAgentsHistoryErrors(root);
  assert.ok(
    errors.some(
      (e) => e.includes("AGENTS.md") && e.includes("finished PR history"),
    ),
    errors.join("; "),
  );
});

test("collectAgentsHistoryErrors fails when AGENTS.md contains フェーズ分け", () => {
  const root = tempRepoRoot();
  fs.writeFileSync(
    path.join(root, "AGENTS.md"),
    "次のフェーズ分けで進める。\n",
  );
  const errors = collectAgentsHistoryErrors(root);
  assert.ok(
    errors.some((e) => e.includes("フェーズ分け")),
    errors.join("; "),
  );
});

test("collectAgentsHistoryErrors allows Issue #490 in root AGENTS.md", () => {
  const root = tempRepoRoot();
  fs.writeFileSync(
    path.join(root, "AGENTS.md"),
    "分析と Issue #490 の作業記録: docs/agents-d0-inventory.md\n",
  );
  assert.deepEqual(collectAgentsHistoryErrors(root), []);
});

test("repository AGENTS.md files are within size limits and have no finished PR history", () => {
  assert.deepEqual(collectAgentsSizeErrors(repoRoot), []);
  assert.deepEqual(collectAgentsHistoryErrors(repoRoot), []);
});

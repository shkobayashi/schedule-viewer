import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import {
  collectFeatureAnnotationErrors,
  runCheckFeatureAnnotations,
} from "./check-feature-annotations.mjs";

const repoRoot = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");

/** @returns {string} */
function tempRoot() {
  return fs.mkdtempSync(path.join(os.tmpdir(), "check-feature-annotations-"));
}

/**
 * @param {string} root
 * @param {{
 *   externalSpec?: string;
 *   testSpec?: string;
 *   regressionTc?: string;
 *   sourceRel?: string;
 *   sourceBody?: string;
 * }} options
 */
function writeMinimalFixture(
  root,
  {
    externalSpec = "### EDIT-07 例\n",
    testSpec = `## 自動テスト一覧\n### Vitest\n| ファイル | ケース | 機能 ID |\n| --- | --- | --- |\n| \`src/sample.test.ts\` | \`sample\` | EDIT-07 |\n\n## 自動テストが無いところ\n`,
    regressionTc = "| TC | EDIT-07 | | | | | |\n",
    sourceRel = "src/sample.test.ts",
    sourceBody = `// feature: EDIT-07\nit("sample", () => {});\n`,
  } = {},
) {
  fs.mkdirSync(path.join(root, "docs"), { recursive: true });
  fs.writeFileSync(path.join(root, "docs/external-spec.md"), externalSpec);
  fs.writeFileSync(path.join(root, "docs/test-spec.md"), testSpec);
  fs.writeFileSync(path.join(root, "docs/regression-tc.md"), regressionTc);
  fs.mkdirSync(path.dirname(path.join(root, sourceRel)), { recursive: true });
  fs.writeFileSync(path.join(root, sourceRel), sourceBody);
}

/**
 * @param {string[]} errors
 * @param {RegExp} pattern
 */
function assertSomeErrorMatches(errors, pattern) {
  assert.ok(
    errors.some((err) => pattern.test(err)),
    `expected an error matching ${pattern}: ${errors.join("; ")}`,
  );
}

test("repository feature annotations pass the checker", () => {
  runCheckFeatureAnnotations(repoRoot);
});

test("checker fails when one // feature: annotation is removed", () => {
  const root = tempRoot();
  const sourceRel = "src/sample.test.ts";
  writeMinimalFixture(root, {
    sourceRel,
    regressionTc: "| TC | TC-NAV-01 | | | | | |\n",
  });
  assert.deepEqual(collectFeatureAnnotationErrors(root), []);
  const sourcePath = path.join(root, sourceRel);
  fs.writeFileSync(sourcePath, 'it("sample", () => {});\n');
  const errors = collectFeatureAnnotationErrors(root);
  assertSomeErrorMatches(errors, /EDIT-07/);
});

test("checker fails when a // feature: ID is shifted to EDIT-0", () => {
  const root = tempRoot();
  const sourceRel = "src/sample.test.ts";
  writeMinimalFixture(root, { sourceRel });
  assert.deepEqual(collectFeatureAnnotationErrors(root), []);
  const sourcePath = path.join(root, sourceRel);
  fs.writeFileSync(
    sourcePath,
    '// feature: EDIT-0\nit("sample", () => {});\n',
  );
  const errors = collectFeatureAnnotationErrors(root);
  assertSomeErrorMatches(errors, /EDIT-0/);
});

test("checker fails on an unknown // feature: ID that is not in the exception table", () => {
  const root = tempRoot();
  writeMinimalFixture(root, {
    sourceBody: "// feature: NOT-A-REAL-ID\nit(\"sample\", () => {});\n",
  });
  const errors = collectFeatureAnnotationErrors(root);
  assertSomeErrorMatches(errors, /NOT-A-REAL-ID/);
});

test("checker fails when a // feature: line is not followed by a test", () => {
  const root = tempRoot();
  writeMinimalFixture(root, {
    sourceBody: "// feature: EDIT-07\nconst orphan = true;\n",
  });
  const errors = collectFeatureAnnotationErrors(root);
  assertSomeErrorMatches(
    errors,
    /直後に it\( \/ test\( \/ it\.each \/ test\.each \/ fn が無い/,
  );
});

test("checker passes when the auto test list section is absent from test-spec", () => {
  const root = tempRoot();
  writeMinimalFixture(root, {
    testSpec: "## 自動テストが無いところ\n",
  });
  assert.deepEqual(collectFeatureAnnotationErrors(root), []);
});

test("checker passes when a list row is removed but source annotations remain", () => {
  const root = tempRoot();
  writeMinimalFixture(root, {
    testSpec: `## 自動テスト一覧\n### Vitest\n| ファイル | ケース | 機能 ID |\n| --- | --- | --- |\n\n## 自動テストが無いところ\n`,
  });
  assert.deepEqual(collectFeatureAnnotationErrors(root), []);
});

test("checker does not fail when a feature ID appears only in the auto test list", () => {
  const root = tempRoot();
  writeMinimalFixture(root, {
    externalSpec: "### EDIT-07 例\n### FILE-11 書き出し\n",
    testSpec: `## 自動テスト一覧\n### Vitest\n| ファイル | ケース | 機能 ID |\n| --- | --- | --- |\n| \`src/sample.test.ts\` | \`sample\` | EDIT-07 |\n| \`src/other.test.ts\` | \`other\` | FILE-11 |\n\n## 自動テストが無いところ\n`,
    regressionTc: "| TC | EDIT-07, FILE-11 | | | | | |\n",
    sourceBody: "// feature: EDIT-07\nit(\"sample\", () => {});\n",
  });
  const errors = collectFeatureAnnotationErrors(root);
  assert.deepEqual(errors, []);
});
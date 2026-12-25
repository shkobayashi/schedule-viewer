import assert from "node:assert/strict";
import { execSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import {
  LEFTOVER_AUTO_LIST_ID_EXCEPTIONS,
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
  writeMinimalFixture(root, { sourceRel });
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

test("checker accepts a leftover-only list ID that is in the leftover exception table", () => {
  const root = tempRoot();
  writeMinimalFixture(root, {
    externalSpec: "### EDIT-07 例\n### FILE-11 書き出し\n",
    testSpec: `## 自動テスト一覧\n### Vitest\n| ファイル | ケース | 機能 ID |\n| --- | --- | --- |\n| \`src/sample.test.ts\` | \`sample\` | EDIT-07 |\n| \`src/other.test.ts\` | \`other\` | FILE-11 |\n\n## 自動テストが無いところ\n`,
    regressionTc: "| TC | EDIT-07, FILE-11 | | | | | |\n",
    sourceBody: "// feature: EDIT-07\nit(\"sample\", () => {});\n",
  });
  assert.ok(
    Object.prototype.hasOwnProperty.call(LEFTOVER_AUTO_LIST_ID_EXCEPTIONS, "FILE-11"),
  );
  const errors = collectFeatureAnnotationErrors(root);
  assert.deepEqual(errors, []);
});

const MATCHED_LIST_ROW_MUTATION = {
  exportRel: "src-tauri/src/export_xlsx.rs",
  exportFn: "screen_gridlines_are_off",
  featureId: "EXPORT-05",
};

function writeMatchedListRowFixture(root) {
  const featureLine =
    ["//", " feature:", " ", MATCHED_LIST_ROW_MUTATION.featureId].join("");
  const exportBody = [
    featureLine,
    "#[test]",
    `fn ${MATCHED_LIST_ROW_MUTATION.exportFn}() {}`,
    "",
    featureLine,
    "#[test]",
    "fn another_export_test() {}",
    "",
  ].join("\n");
  writeMinimalFixture(root, {
    externalSpec: `### EDIT-07 例\n### ${MATCHED_LIST_ROW_MUTATION.featureId} 例\n`,
    testSpec: `## 自動テスト一覧
### Vitest
| ファイル | ケース | 機能 ID |
| --- | --- | --- |
| \`src/sample.test.ts\` | \`sample\` | EDIT-07 |
| \`${MATCHED_LIST_ROW_MUTATION.exportRel}\` | \`${MATCHED_LIST_ROW_MUTATION.exportFn}\` | ${MATCHED_LIST_ROW_MUTATION.featureId} |

## 自動テストが無いところ
`,
    sourceBody: ["//", " feature: EDIT-07"].join("") + '\nit("sample", () => {});\n',
  });
  fs.mkdirSync(path.dirname(path.join(root, MATCHED_LIST_ROW_MUTATION.exportRel)), {
    recursive: true,
  });
  fs.writeFileSync(path.join(root, MATCHED_LIST_ROW_MUTATION.exportRel), exportBody);
}

function removeFeatureAnnotationBeforeFn(root, rel, fnName) {
  const absolute = path.join(root, rel);
  const lines = fs.readFileSync(absolute, "utf8").split("\n");
  const fnLine = lines.findIndex((line) =>
    new RegExp(`^\\s*fn\\s+${fnName}\\s*\\(`).test(line),
  );
  assert.ok(fnLine >= 0, `fn ${fnName} not found in ${rel}`);
  for (let i = fnLine - 1; i >= 0; i--) {
    if (/^\s*\/\/\s*feature:/.test(lines[i])) {
      lines.splice(i, 1);
      fs.writeFileSync(absolute, `${lines.join("\n")}\n`);
      return;
    }
    if (lines[i].trim().length > 0 && !/^\s*#/.test(lines[i])) break;
  }
  assert.fail(`no // feature: above ${fnName} in ${rel}`);
}

test("checker fails when a matched list row loses its // feature: ID while the ID remains on another test", () => {
  const root = tempRoot();
  writeMatchedListRowFixture(root);
  assert.deepEqual(collectFeatureAnnotationErrors(root), []);
  removeFeatureAnnotationBeforeFn(
    root,
    MATCHED_LIST_ROW_MUTATION.exportRel,
    MATCHED_LIST_ROW_MUTATION.exportFn,
  );
  const errors = collectFeatureAnnotationErrors(root);
  assertSomeErrorMatches(errors, new RegExp(MATCHED_LIST_ROW_MUTATION.featureId));
  assertSomeErrorMatches(errors, new RegExp(MATCHED_LIST_ROW_MUTATION.exportFn));

  const repoCopy = tempRoot();
  fs.cpSync(repoRoot, repoCopy, { recursive: true });
  try {
    removeFeatureAnnotationBeforeFn(
      repoCopy,
      MATCHED_LIST_ROW_MUTATION.exportRel,
      MATCHED_LIST_ROW_MUTATION.exportFn,
    );
    assert.throws(
      () => {
        execSync("node scripts/check-feature-annotations.mjs", {
          cwd: repoCopy,
          stdio: "pipe",
        });
      },
      (err) => err.status !== 0,
    );
  } finally {
    fs.rmSync(repoCopy, { recursive: true, force: true });
  }
});
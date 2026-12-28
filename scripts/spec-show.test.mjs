import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import {
  collectFeatureAnnotations,
  collectRelatedFiles,
  collectSpecUnitsForFeatureId,
  extractFeatureSections,
  formatSpecShow,
} from "./spec-show-lib.ts";

const repoRoot = join(fileURLToPath(new URL(".", import.meta.url)), "..");
const externalSpec = readFileSync(join(repoRoot, "docs/external-spec.md"), "utf8");

function runSpecShowCli(featureId) {
  return spawnSync("npx", ["tsx", "scripts/spec-show.ts", featureId], {
    encoding: "utf8",
    cwd: repoRoot,
  });
}

test("extractFeatureSections returns the EDIT-07 section and stops before EDIT-08", () => {
  const result = extractFeatureSections(externalSpec, "EDIT-07");
  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.equal(result.sections.length, 1);
  const section = result.sections[0];
  assert.equal(section.id, "EDIT-07");
  assert.equal(section.title, "マイルストン");
  assert.match(section.body, /マイルストン追加/);
  assert.doesNotMatch(section.body, /### EDIT-08/);
  assert.doesNotMatch(section.body, /### EDIT-08 追加/);
});

test("extractFeatureSections returns both FILTER-13 headings in document order", () => {
  const result = extractFeatureSections(externalSpec, "FILTER-13");
  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.equal(result.sections.length, 2);
  assert.equal(result.sections[0].title, "マイルストン帯の印");
  assert.equal(result.sections[1].title, "追加項目");
});

test("extractFeatureSections rejects unknown id NOPE-99", () => {
  const result = extractFeatureSections(externalSpec, "NOPE-99");
  assert.equal(result.ok, false);
  if (result.ok) return;
  assert.match(result.reason, /NOPE-99/);
});

test("extractFeatureSections does not match EDIT-07 when the query is EDIT-0", () => {
  const result = extractFeatureSections(externalSpec, "EDIT-0");
  assert.equal(result.ok, false);
  if (result.ok) return;
  assert.match(result.reason, /EDIT-0/);
});

test("collectSpecUnitsForFeatureId returns EDIT-07 units with main FT from milestone catalog", () => {
  const result = collectSpecUnitsForFeatureId(repoRoot, "EDIT-07");
  assert.equal(result.catalogPresent, true);
  const ids = result.units.map((unit) => unit.id);
  assert.ok(ids.includes("EDIT-07-ADD-VALIDATE"));
  const addValidate = result.units.find((unit) => unit.id === "EDIT-07-ADD-VALIDATE");
  assert.ok(addValidate);
  const mainFtJoined = addValidate.mainFt.join(" ");
  assert.match(mainFtJoined, /rejects a blank name and an empty or impossible date/);
});

test("collectSpecUnitsForFeatureId reports no catalog for FILE-01", () => {
  const result = collectSpecUnitsForFeatureId(repoRoot, "FILE-01");
  assert.equal(result.catalogPresent, false);
  assert.equal(result.units.length, 0);
});

test("collectSpecUnitsForFeatureId does not return EDIT-07 units when the query is EDIT-0", () => {
  const result = collectSpecUnitsForFeatureId(repoRoot, "EDIT-0");
  assert.equal(result.units.length, 0);
  const ids = result.units.map((unit) => unit.id);
  assert.ok(!ids.includes("EDIT-07-ADD-VALIDATE"));
});

test("extractFeatureSections does not include the next heading line in the EDIT-07 body", () => {
  const result = extractFeatureSections(externalSpec, "EDIT-07");
  assert.equal(result.ok, true);
  if (!result.ok) return;
  const section = result.sections[0];
  const bodyLines = section.body.split("\n");
  const lastLine = bodyLines[bodyLines.length - 1];
  assert.notEqual(lastLine, "### EDIT-08 追加");
  assert.notEqual(lastLine.trim(), "### EDIT-08");
});

test("collectRelatedFiles includes milestone edit.md for EDIT-07", () => {
  const paths = collectRelatedFiles(repoRoot, "EDIT-07");
  assert.ok(paths.includes("docs/external-spec.md"));
  assert.ok(paths.includes("src/features/milestone/AGENTS.md"));
  assert.ok(paths.includes("src/features/milestone/docs/edit.md"));
  assert.ok(paths.includes("src/features/milestone/docs/spec-units.json"));
  assert.ok(paths.includes("src/features/milestone/docs/ft-map.md"));
  assert.ok(paths.includes("src/features/milestone/docs/testing.md"));
});

test("collectRelatedFiles for FILE-01 keeps external-spec and omits milestone edit.md", () => {
  const paths = collectRelatedFiles(repoRoot, "FILE-01");
  assert.ok(paths.includes("docs/external-spec.md"));
  assert.ok(!paths.includes("src/features/milestone/docs/edit.md"));
});

test("collectFeatureAnnotations finds // feature: EDIT-07 and ignores EDIT-0", () => {
  const temp = mkdtempSync(join(tmpdir(), "spec-show-feature-"));
  mkdirSync(join(temp, "src"), { recursive: true });
  writeFileSync(
    join(temp, "src", "sample.test.ts"),
    "// feature: EDIT-07\n" +
      'it("example", () => {});\n' +
      "// feature: EDIT-" + "0\n" +
      'it("other", () => {});\n',
    "utf8",
  );
  const result = collectFeatureAnnotations(temp, "EDIT-07");
  assert.equal(result.length, 1);
  assert.equal(result[0].file, "src/sample.test.ts");
  assert.equal(result[0].name, "example");
});

test("collectFeatureAnnotations matches one id inside a comma-separated // feature: line", () => {
  const temp = mkdtempSync(join(tmpdir(), "spec-show-feature-csv-"));
  mkdirSync(join(temp, "src"), { recursive: true });
  writeFileSync(
    join(temp, "src", "combo.test.ts"),
    "// feature: EDIT-07, VIEW-12\n" +
      'it("combo case", () => {});\n' +
      "// feature: VIEW-12\n" +
      'it("view only", () => {});\n',
    "utf8",
  );
  const edit07 = collectFeatureAnnotations(temp, "EDIT-07");
  assert.equal(edit07.length, 1);
  assert.equal(edit07[0].name, "combo case");
  const view12 = collectFeatureAnnotations(temp, "VIEW-12");
  assert.equal(view12.length, 2);
});

test("collectFeatureAnnotations skips // spec: and blank lines before the test", () => {
  const temp = mkdtempSync(join(tmpdir(), "spec-show-feature-skip-"));
  mkdirSync(join(temp, "src"), { recursive: true });
  writeFileSync(
    join(temp, "src", "with-spec.test.ts"),
    "// feature: EDIT-07\n" +
      "\n" +
      "// spec: EDIT-07-ADD-VALIDATE\n" +
      'it("after spec line", () => {});\n',
    "utf8",
  );
  const result = collectFeatureAnnotations(temp, "EDIT-07");
  assert.equal(result.length, 1);
  assert.equal(result[0].name, "after spec line");
});

test("collectFeatureAnnotations reads a Rust fn after #[test] and #[ignore]", () => {
  const temp = mkdtempSync(join(tmpdir(), "spec-show-feature-rust-"));
  mkdirSync(join(temp, "src-tauri", "tests"), { recursive: true });
  writeFileSync(
    join(temp, "src-tauri", "tests", "sample.rs"),
    "// feature: MCP-01\n" +
      "#[test]\n" +
      '#[ignore = "slow"]\n' +
      "fn mcp_initialize_returns_tools() {\n" +
      "}\n",
    "utf8",
  );
  const result = collectFeatureAnnotations(temp, "MCP-01");
  assert.equal(result.length, 1);
  assert.equal(result[0].file, "src-tauri/tests/sample.rs");
  assert.equal(result[0].name, "mcp_initialize_returns_tools");
});

test("collectFeatureAnnotations reads it.each as one annotated test", () => {
  const temp = mkdtempSync(join(tmpdir(), "spec-show-feature-each-"));
  mkdirSync(join(temp, "src"), { recursive: true });
  writeFileSync(
    join(temp, "src", "matrix.test.ts"),
    "// feature: EDIT-24\n" +
      "// spec: EDIT-24-RESIZE\n" +
      "it.each([[1]])(\n" +
      '  "matrix title",\n' +
      "  () => {},\n" +
      ");\n",
    "utf8",
  );
  const result = collectFeatureAnnotations(temp, "EDIT-24");
  assert.equal(result.length, 1);
  assert.equal(result[0].name, "matrix title");
});

test("collectFeatureAnnotations reads a test name from the line after it(", () => {
  const temp = mkdtempSync(join(tmpdir(), "spec-show-feature-multiline-"));
  mkdirSync(join(temp, "src"), { recursive: true });
  writeFileSync(
    join(temp, "src", "multiline.test.ts"),
    "// feature: EDIT-24\n" +
      "it(\n" +
      '  "multiline title",\n' +
      "  () => {},\n" +
      ");\n",
    "utf8",
  );
  const result = collectFeatureAnnotations(temp, "EDIT-24");
  assert.equal(result.length, 1);
  assert.equal(result[0].name, "multiline title");
});

test("collectRelatedFiles includes a file that has the matching // feature: annotation", () => {
  const temp = mkdtempSync(join(tmpdir(), "spec-show-related-annot-"));
  mkdirSync(join(temp, "src"), { recursive: true });
  mkdirSync(join(temp, "docs"), { recursive: true });
  writeFileSync(join(temp, "docs/external-spec.md"), "### EDIT-99 isolated\n", "utf8");
  writeFileSync(
    join(temp, "src", "only-annotation.test.ts"),
    "// feature: EDIT-99\n" + 'it("orphan test", () => {});\n',
    "utf8",
  );
  const paths = collectRelatedFiles(temp, "EDIT-99");
  assert.ok(paths.includes("docs/external-spec.md"));
  assert.ok(paths.includes("src/only-annotation.test.ts"));
});

test("formatSpecShow lists annotated tests for EDIT-07", () => {
  const result = formatSpecShow(repoRoot, "EDIT-07");
  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.match(result.text, /機能 ID の試験（\/\/ feature:）:/);
  const blockStart = result.text.indexOf("機能 ID の試験（// feature:）:");
  const block = result.text.slice(blockStart);
  assert.match(
    block,
    /src\/features\/milestone\/model\/milestones\.test\.ts#rejects a blank name and an empty or impossible date/,
  );
});

test("formatSpecShow prints both FILTER-13 headings in order", () => {
  const result = formatSpecShow(repoRoot, "FILTER-13");
  assert.equal(result.ok, true);
  if (!result.ok) return;
  const firstIndex = result.text.indexOf("### FILTER-13 マイルストン帯の印");
  const secondIndex = result.text.indexOf("### FILTER-13 追加項目");
  assert.ok(firstIndex >= 0);
  assert.ok(secondIndex > firstIndex);
});

test("formatSpecShow for FILE-01 says the spec-units catalog is absent", () => {
  const result = formatSpecShow(repoRoot, "FILE-01");
  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.match(result.text, /仕様単位: この機能 ID の spec-units\.json は無い/);
});

test("formatSpecShow for EDIT-07 includes EDIT-07-ADD-VALIDATE and its main FT name", () => {
  const result = formatSpecShow(repoRoot, "EDIT-07");
  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.match(result.text, /EDIT-07-ADD-VALIDATE/);
  assert.match(result.text, /rejects a blank name and an empty or impossible date/);
});

test("formatSpecShow rejects unknown id NOPE-99", () => {
  const result = formatSpecShow(repoRoot, "NOPE-99");
  assert.equal(result.ok, false);
  if (result.ok) return;
  assert.match(result.reason, /NOPE-99/);
});

test("spec-show CLI prints EDIT-07 section units and main FT", () => {
  const result = runSpecShowCli("EDIT-07");
  assert.equal(result.status, 0, result.stderr || result.stdout);
  assert.match(result.stdout, /機能 ID: EDIT-07/);
  assert.match(result.stdout, /### EDIT-07 マイルストン/);
  assert.match(result.stdout, /EDIT-07-ADD-VALIDATE/);
  assert.match(result.stdout, /rejects a blank name and an empty or impossible date/);
  assert.match(result.stdout, /src\/features\/milestone\/docs\/edit\.md/);
});

test("spec-show CLI prints both FILTER-13 headings", () => {
  const result = runSpecShowCli("FILTER-13");
  assert.equal(result.status, 0, result.stderr || result.stdout);
  const firstIndex = result.stdout.indexOf("### FILTER-13 マイルストン帯の印");
  const secondIndex = result.stdout.indexOf("### FILTER-13 追加項目");
  assert.ok(firstIndex >= 0);
  assert.ok(secondIndex > firstIndex);
});

test("spec-show CLI for FILE-01 says the spec-units catalog is absent", () => {
  const result = runSpecShowCli("FILE-01");
  assert.equal(result.status, 0, result.stderr || result.stdout);
  assert.match(result.stdout, /仕様単位: この機能 ID の spec-units\.json は無い/);
  assert.match(result.stdout, /### FILE-01 開く/);
});

test("spec-show CLI exits 1 for unknown id NOPE-99", () => {
  const result = runSpecShowCli("NOPE-99");
  assert.equal(result.status, 1);
  assert.match(result.stderr, /NOPE-99/);
});

test("spec-show CLI exits 1 for partial id EDIT-0 and does not print EDIT-07", () => {
  const result = runSpecShowCli("EDIT-0");
  assert.equal(result.status, 1);
  assert.doesNotMatch(result.stdout, /### EDIT-07/);
});

test("spec-show CLI EDIT-07 output does not contain heading EDIT-08", () => {
  const result = runSpecShowCli("EDIT-07");
  assert.equal(result.status, 0, result.stderr || result.stdout);
  assert.doesNotMatch(result.stdout, /### EDIT-08/);
});

// feature: MCP-01
test("spec-show CLI prints the whole MCP-01 section and stops before MCP-02", () => {
  const result = runSpecShowCli("MCP-01");
  assert.equal(result.status, 0, result.stderr || result.stdout);
  assert.match(result.stdout, /機能 ID: MCP-01/);
  assert.match(result.stdout, /### MCP-01 画面の状態を MCP で渡す/);
  assert.doesNotMatch(result.stdout, /### MCP-02/);
  assert.match(result.stdout, /画面の状態を渡す/);
  assert.match(result.stdout, /シェルの引用は付けない/);
});
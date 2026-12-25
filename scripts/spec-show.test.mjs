import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { collectSpecUnitsForFeatureId, extractFeatureSections } from "./spec-show-lib.ts";

const repoRoot = join(fileURLToPath(new URL(".", import.meta.url)), "..");
const externalSpec = readFileSync(join(repoRoot, "docs/external-spec.md"), "utf8");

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
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

const repo = new URL("..", import.meta.url).pathname;

test("check-spec-id-owners passes on the repository", () => {
  const result = runCheck(repo);
  assert.equal(result.status, 0, result.stderr || result.stdout);
  const out = result.stdout || "";
  assert.equal(out.includes("持ち主の無い機能 ID:"), true, out);
  const unownedSection = out.split("持ち主の無い機能 ID:")[1]?.split("持ち主の無い件数:")[0] ?? "";
  const unownedLines = unownedSection
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => /^[A-Z]+-\d+/.test(line));
  assert.equal(unownedLines.length >= 1, true, out);
  assert.equal(out.includes("FILTER-13"), true, out);
  assert.equal(out.includes("重複見出しの機能 ID:"), true, out);
  const dupSection = out.split("重複見出しの機能 ID:")[1]?.split("持ち主の無い機能 ID:")[0] ?? "";
  assert.equal(dupSection.includes("FILTER-13"), true, out);
});

test("unowned heading ids are listed when not in any spec-units featureId", () => {
  const root = mkFixtureRoot();
  try {
    writeExternalSpec(root, ["### ORPH-01  probe", "### ORPH-02  probe"]);
    const result = runCheck(root);
    assert.equal(result.status, 0, result.stderr || result.stdout);
    const out = result.stdout || "";
    assert.equal(out.includes("ORPH-01"), true, out);
    assert.equal(out.includes("ORPH-02"), true, out);
    assert.match(out, /持ち主の無い件数: 2/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("feature ids listed in spec-units featureId are not unowned", () => {
  const root = mkFixtureRoot();
  try {
    writeExternalSpec(root, ["### OWNED-01  probe"]);
    writeSpecUnits(root, "probe-feature", {
      units: [{ id: "U-1", featureId: "OWNED-01", summary: "x" }],
    });
    const result = runCheck(root);
    assert.equal(result.status, 0, result.stderr || result.stdout);
    const out = result.stdout || "";
    assert.equal(out.includes("持ち主の無い件数: 0"), true, out);
    const unownedSection = out.split("持ち主の無い機能 ID:")[1]?.split("持ち主の無い件数:")[0] ?? "";
    assert.equal(unownedSection.includes("OWNED-01"), false, out);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("duplicate heading ids are listed even when the id has an owner", () => {
  const root = mkFixtureRoot();
  try {
    writeExternalSpec(root, ["### DUP-01  first", "### DUP-01  second"]);
    writeSpecUnits(root, "probe-feature", {
      units: [{ id: "U-1", featureId: "DUP-01", summary: "x" }],
    });
    const result = runCheck(root);
    assert.equal(result.status, 0, result.stderr || result.stdout);
    const out = result.stdout || "";
    const dupSection = out.split("重複見出しの機能 ID:")[1]?.split("持ち主の無い機能 ID:")[0] ?? "";
    assert.equal(dupSection.includes("DUP-01"), true, out);
    assert.match(dupSection, /2 回/);
    assert.equal(out.includes("持ち主の無い件数: 0"), true, out);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("all headings owned and no duplicates reports zero unowned", () => {
  const root = mkFixtureRoot();
  try {
    writeExternalSpec(root, ["### ONLY-01  probe"]);
    writeSpecUnits(root, "probe-feature", {
      units: [{ id: "U-1", featureId: "ONLY-01", summary: "x" }],
    });
    const result = runCheck(root);
    assert.equal(result.status, 0, result.stderr || result.stdout);
    const out = result.stdout || "";
    assert.equal(out.includes("持ち主の無い件数: 0"), true, out);
    assert.match(out, /重複見出しの機能 ID:\n  （なし）/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("broken spec-units.json exits non-zero", () => {
  const root = mkFixtureRoot();
  try {
    writeExternalSpec(root, ["### ANY-01  probe"]);
    const specDir = join(root, "src/features/broken-feature/docs");
    mkdirSync(specDir, { recursive: true });
    writeFileSync(join(specDir, "spec-units.json"), "{ not json", "utf8");
    const result = runCheck(root);
    assert.notEqual(result.status, 0);
    const out = `${result.stderr || ""}${result.stdout || ""}`;
    assert.equal(out.includes("spec-units.json"), true, out);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

function runCheck(cwd) {
  return spawnSync("npx", ["tsx", "scripts/check-spec-id-owners.ts", cwd], {
    encoding: "utf8",
    cwd: repo,
  });
}

function mkFixtureRoot() {
  return mkdtempSync(join(tmpdir(), "spec-id-owners-"));
}

function writeExternalSpec(root, lines) {
  const dir = join(root, "docs");
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "external-spec.md"), `${lines.join("\n")}\n`, "utf8");
}

function writeSpecUnits(root, featureDir, body) {
  const specDir = join(root, "src/features", featureDir, "docs");
  mkdirSync(specDir, { recursive: true });
  writeFileSync(join(specDir, "spec-units.json"), JSON.stringify({ schemaVersion: 1, ...body }, null, 2), "utf8");
}
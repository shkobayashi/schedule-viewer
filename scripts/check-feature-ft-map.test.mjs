import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

const repo = new URL("..", import.meta.url).pathname;

test("check-feature-ft-map passes on the repository", () => {
  const result = runCheck(repo);
  assert.equal(result.status, 0, result.stderr || result.stdout);
});

test("non-speech-bubble feature with spec-units.json fails", () => {
  const root = mkdtempSync(join(tmpdir(), "feature-ft-map-"));
  try {
    const specDir = join(root, "src/features/dummy-feature/docs");
    mkdirSync(specDir, { recursive: true });
    writeFileSync(
      join(specDir, "spec-units.json"),
      JSON.stringify({ schemaVersion: 1, units: [] }, null, 2),
    );
    const result = runCheck(root);
    assert.notEqual(result.status, 0);
    const out = `${result.stderr || ""}${result.stdout || ""}`;
    assert.equal(out.includes("dummy-feature"), true, out);
    assert.equal(out.includes("未実装"), true, out);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

function runCheck(cwd) {
  return spawnSync("npx", ["tsx", "scripts/check-feature-ft-map.ts", cwd], {
    encoding: "utf8",
    cwd: repo,
  });
}
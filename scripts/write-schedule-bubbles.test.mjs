import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

const REPO_ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const VALIDATOR = path.join(
  REPO_ROOT,
  ".cursor/skills/write-schedule/scripts/validate-schedule.mjs",
);
const FIXTURE_DIR = path.join(
  REPO_ROOT,
  ".cursor/skills/write-schedule/fixtures/bubbles",
);

/**
 * @param {string} fixtureName
 */
function runValidateSchedule(fixtureName) {
  const file = path.join(FIXTURE_DIR, fixtureName);
  return spawnSync(process.execPath, [VALIDATOR, file], {
    encoding: "utf8",
    cwd: REPO_ROOT,
  });
}

// feature: FILE-01
test("write-schedule validate-schedule accepts a valid bubble fixture", () => {
  const result = runValidateSchedule("valid.schedule.json");
  assert.equal(result.status, 0, result.stderr || result.stdout);
  assert.match(result.stdout, /OK/);
});

// feature: FILE-01
test("write-schedule validate-schedule rejects dangling bubble row id", () => {
  const result = runValidateSchedule("reject-dangling-row-id.schedule.json");
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /存在しない行 ID/);
});

// feature: FILE-01
test("write-schedule validate-schedule rejects whitespace-only bubble text", () => {
  const result = runValidateSchedule("reject-whitespace-text.schedule.json");
  assert.notEqual(result.status, 0);
});

// feature: FILE-01
test("write-schedule validate-schedule rejects bubble width 71", () => {
  const result = runValidateSchedule("reject-width-71.schedule.json");
  assert.notEqual(result.status, 0);
});

// feature: FILE-01
test("write-schedule validate-schedule rejects duplicate bubble id", () => {
  const result = runValidateSchedule("reject-duplicate-id.schedule.json");
  assert.notEqual(result.status, 0);
});
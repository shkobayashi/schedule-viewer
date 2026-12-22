import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";

const repo = new URL("..", import.meta.url).pathname;
const ftMap = "src/features/speech-bubble/docs/ft-map.md";
const featureTests = "src/features/speech-bubble/feature-tests";

test("check-speech-bubble-ft-map passes on the repository", () => {
  const result = run(repo);
  assert.equal(result.status, 0, result.stderr || result.stdout);
});

test("a test name that is not in the file fails", () => {
  withCopy((root) => {
    replace(
      root,
      ftMap,
      "addSpeechBubble_sidebarRow_setsTargetAndOneUndo",
      "this_test_name_is_not_in_the_file",
    );
    assert.failWith(run(root), "this_test_name_is_not_in_the_file");
  });
});

function run(cwd) {
  return spawnSync("npx", ["tsx", "scripts/check-speech-bubble-ft-map.ts", cwd], {
    encoding: "utf8",
    cwd: repo,
  });
}

function withCopy(runCase) {
  const root = mkdtempSync(join(tmpdir(), "speech-bubble-ft-map-"));
  try {
    mkdirSync(dirname(join(root, ftMap)), { recursive: true });
    cpSync(join(repo, ftMap), join(root, ftMap));
    cpSync(join(repo, featureTests), join(root, featureTests), { recursive: true });
    runCase(root);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

function replace(root, file, from, to) {
  const path = join(root, file);
  const text = readFileSync(path, "utf8");
  assert.equal(text.includes(from), true, from);
  writeFileSync(path, text.replace(from, to));
}

assert.failWith = (result, text) => {
  assert.notEqual(result.status, 0);
  assert.equal((result.stderr || result.stdout || "").includes(text), true, result.stderr || result.stdout);
};
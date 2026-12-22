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

test("a copied tree with referenced files passes", () => {
  withCopy((root) => {
    const result = run(root);
    assert.equal(result.status, 0, result.stderr || result.stdout);
  });
});

test("a test name that is not in the file fails", () => {
  withCopy((root) => {
    replace(
      root,
      ftMap,
      "addSpeechBubble_sidebarRow_setsTargetAndOneUndo",
      "this_test_name_is_not_in_the_file",
    );
    assert.failWith(
      run(root),
      "試験名が src/features/speech-bubble/feature-tests/AddSpeechBubbleTargets.dom.test.tsx に無い: this_test_name_is_not_in_the_file",
    );
  });
});

test("an unmapped it.each title built by identifier map fails", () => {
  withCopy((root) => {
    writeFileSync(
      join(root, featureTests, "ProbeMapCases.dom.test.tsx"),
      [
        'const FIVE_PLACES = ["sidebar"];',
        "const PROBE_MAP_CASES = FIVE_PLACES.map(",
        "  (place) => [`probe_${place}_unmappedEachTitle`, place] as const,",
        ");",
        'it.each(PROBE_MAP_CASES)("%s", () => {});',
        "",
      ].join("\n"),
    );
    assert.failWith(
      run(root),
      "feature-tests の試験が対応表に無い: src/features/speech-bubble/feature-tests/ProbeMapCases.dom.test.tsx#probe_sidebar_unmappedEachTitle",
    );
  });
});

test("a mapped hostConsolidate each title missing from the map fails", () => {
  withCopy((root) => {
    removeLine(root, ftMap, "hostConsolidate_sidebar_pointerDownOnBodyDoesNotSelect");
    assert.failWith(
      run(root),
      "feature-tests の試験が対応表に無い: src/features/speech-bubble/feature-tests/SpeechBubbleHostConsolidate.dom.test.tsx#hostConsolidate_sidebar_pointerDownOnBodyDoesNotSelect",
    );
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
    copyReferencedFiles(root);
    runCase(root);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

function copyReferencedFiles(root) {
  const text = readFileSync(join(repo, ftMap), "utf8");
  const paths = new Set([...text.matchAll(/`(src\/[^`]+)`/g)].map((match) => match[1]));
  for (const rel of paths) {
    const dest = join(root, rel);
    mkdirSync(dirname(dest), { recursive: true });
    cpSync(join(repo, rel), dest);
  }
}

function replace(root, file, from, to) {
  const path = join(root, file);
  const text = readFileSync(path, "utf8");
  assert.equal(text.includes(from), true, from);
  writeFileSync(path, text.replace(from, to));
}

function removeLine(root, file, needle) {
  const path = join(root, file);
  const lines = readFileSync(path, "utf8").split("\n");
  const kept = lines.filter((line) => !line.includes(needle));
  assert.equal(kept.length, lines.length - 1, needle);
  writeFileSync(path, kept.join("\n"));
}

assert.failWith = (result, text) => {
  assert.notEqual(result.status, 0);
  assert.equal((result.stderr || result.stdout || "").includes(text), true, result.stderr || result.stdout);
};
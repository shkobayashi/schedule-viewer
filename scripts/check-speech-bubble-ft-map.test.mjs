import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";

const repo = new URL("..", import.meta.url).pathname;
const ftMap = "src/features/speech-bubble/docs/ft-map.md";
const featureTests = "src/features/speech-bubble/feature-tests";
const regressionRel = `${featureTests}/regression`;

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
    assert.failWith(run(root), "probe_sidebar_unmappedEachTitle");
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

test("an unmapped regression feature test fails with regression pin list message", () => {
  withCopy((root) => {
    const rel = `${regressionRel}/ProbeRegression.dom.test.tsx`;
    mkdirSync(join(root, regressionRel), { recursive: true });
    writeFileSync(join(root, rel), 'it("probe_regression_unmappedTitle", () => {});\n');
    assert.failWith(run(root), "regression の試験が回帰ピンの試験一覧に無い");
    assert.failWith(run(root), "probe_regression_unmappedTitle");
  });
});

test("an unmapped nested regression feature test fails", () => {
  withCopy((root) => {
    const rel = `${regressionRel}/nested/ProbeNested.dom.test.tsx`;
    mkdirSync(join(root, regressionRel, "nested"), { recursive: true });
    writeFileSync(join(root, rel), 'it("probe_nested_regression_title", () => {});\n');
    const result = run(root);
    assert.failWith(result, "regression の試験が回帰ピンの試験一覧に無い");
    assert.failWith(result, "probe_nested_regression_title");
  });
});

test("a main FT path under feature-tests/regression fails", () => {
  withCopy((root) => {
    const rel = `${regressionRel}/PinnedByMain.dom.test.tsx`;
    mkdirSync(join(root, regressionRel), { recursive: true });
    writeFileSync(join(root, rel), 'it("pinned_by_main_table", () => {});\n');
    replace(
      root,
      ftMap,
      "`src/features/speech-bubble/feature-tests/AddSpeechBubbleTargets.dom.test.tsx` の `addSpeechBubble_sidebarRow_setsTargetAndOneUndo`",
      `\`${rel}\` の \`pinned_by_main_table\``,
    );
    assert.failWith(run(root), "主 FT が feature-tests/regression を指している");
  });
});

test("an orphan list path under feature-tests/regression fails", () => {
  withCopy((root) => {
    const rel = `${regressionRel}/PinnedOrphan.dom.test.tsx`;
    mkdirSync(join(root, regressionRel), { recursive: true });
    writeFileSync(join(root, rel), 'it("pinned_orphan_list", () => {});\n');
    appendLine(
      root,
      ftMap,
      `- \`${rel}\` の \`pinned_orphan_list\``,
      "## 主表に載せていない feature-tests の試験",
    );
    assert.failWith(run(root), "未掲載一覧のパスが feature-tests/regression");
  });
});

test("a partial regression pin title in ft-map fails exact match", () => {
  withCopy((root) => {
    const rel = `${regressionRel}/PinExact.dom.test.tsx`;
    mkdirSync(join(root, regressionRel), { recursive: true });
    writeFileSync(join(root, rel), 'it("pinExactTitle", () => {});\n');
    appendLine(
      root,
      ftMap,
      `- \`${rel}\` の \`pinExact\``,
      "## 回帰ピンの試験",
    );
    assert.failWith(run(root), "回帰ピンの試験一覧の試験名が");
    assert.failWith(run(root), "pinExactTitle");
  });
});

test("an unmapped nested regression feature test fails", () => {
  withCopy((root) => {
    const nested = join(root, regressionRel, "nested");
    mkdirSync(nested, { recursive: true });
    writeFileSync(
      join(nested, "ProbeNested.dom.test.tsx"),
      'it("probe_nested_unmappedTitle", () => {});\n',
    );
    assert.failWith(run(root), "regression の試験が回帰ピンの試験一覧に無い");
    assert.failWith(run(root), "probe_nested_unmappedTitle");
  });
});

test("a subdirectory other than regression under feature-tests fails", () => {
  withCopy((root) => {
    mkdirSync(join(root, featureTests, "other"), { recursive: true });
    writeFileSync(join(root, featureTests, "other", "noop.test.ts"), 'it("noop", () => {});\n');
    assert.failWith(run(root), "feature-tests に regression 以外のサブディレクトリがある");
  });
});

test("a wrong feature-tests/regression test count in ft-map fails", () => {
  withCopy((root) => {
    replace(
      root,
      ftMap,
      "| `feature-tests/regression/` の試験本数 | 36 |",
      "| `feature-tests/regression/` の試験本数 | 99 |",
    );
    assert.failWith(run(root), "feature-tests/regression/ の試験本数が表");
  });
});

test("an unmapped regression it.each title built by identifier map fails", () => {
  withCopy((root) => {
    mkdirSync(join(root, regressionRel), { recursive: true });
    writeFileSync(
      join(root, regressionRel, "ProbeRegressionMap.dom.test.tsx"),
      [
        'const FIVE_PLACES = ["sidebar"];',
        "const PROBE_REGRESSION_MAP = FIVE_PLACES.map(",
        "  (place) => [`probe_regression_${place}_unmappedEach`, place] as const,",
        ");",
        'it.each(PROBE_REGRESSION_MAP)("%s", () => {});',
        "",
      ].join("\n"),
    );
    assert.failWith(run(root), "regression の試験が回帰ピンの試験一覧に無い");
    assert.failWith(run(root), "probe_regression_sidebar_unmappedEach");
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
    const regressionSrc = join(repo, featureTests, "regression");
    if (existsSync(regressionSrc)) {
      cpSync(regressionSrc, join(root, featureTests, "regression"), { recursive: true });
    }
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

function removeLine(root, file, needle) {
  const path = join(root, file);
  const lines = readFileSync(path, "utf8").split("\n");
  const kept = lines.filter((line) => !line.includes(needle));
  assert.equal(kept.length, lines.length - 1, needle);
  writeFileSync(path, kept.join("\n"));
}

function appendLine(root, file, line, afterHeading) {
  const path = join(root, file);
  const lines = readFileSync(path, "utf8").split("\n");
  const idx = lines.findIndex((row) => row === afterHeading);
  assert.notEqual(idx, -1, afterHeading);
  lines.splice(idx + 1, 0, line);
  writeFileSync(path, lines.join("\n"));
}

assert.failWith = (result, text) => {
  assert.notEqual(result.status, 0);
  assert.equal((result.stderr || result.stdout || "").includes(text), true, result.stderr || result.stdout);
};
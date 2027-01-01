import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";

const repo = new URL("..", import.meta.url).pathname;
const ftMap = "src/features/speech-bubble/docs/ft-map.md";
const specUnits = "src/features/speech-bubble/docs/spec-units.json";
const featureTests = "src/features/speech-bubble/feature-tests";
const regressionRel = `${featureTests}/regression`;
const externalSpec = "docs/external-spec.md";

const outsideFiles = [
  "src/features/export/model/exportHtml.test.ts",
  "src/features/export/model/exportExcel.test.ts",
  "src/features/explain/model/explainOverlayLayout.test.ts",
  "src/features/commands/model/appKeyboard.test.ts",
  "src/features/filter/hooks/useScheduleFilters.explainBubbleCollapse.test.ts",
  "src/features/speech-bubble/model/chartBubbleRetarget.test.ts",
  "src/features/speech-bubble/model/chartMilestoneBubbleLayout.test.ts",
  "src/features/speech-bubble/model/speechBubbleContextMenu.test.ts",
  "src/features/speech-bubble/model/speechBubbleVisibility.test.ts",
  "src/app/sidebarBubbleExplanationChrome.dom.test.tsx",
];

// feature: EDIT-24
test("check-speech-bubble-ft-map passes on the repository", () => {
  const result = run(repo);
  assert.equal(result.status, 0, result.stderr || result.stdout);
});

// feature: EDIT-24
test("unknown spec ID in // spec: comment fails", () => {
  withCopy((root) => {
    const probe = join(root, featureTests, "ProbeUnknownSpec.dom.test.tsx");
    writeFileSync(
      probe,
      [
        "// spec: NOT-A-REAL-UNIT-ID",
        'it("probe_unknown_spec_id", () => {});',
        "",
      ].join("\n"),
    );
    assert.failWith(run(root), "未知の仕様単位 ID");
    assert.failWith(run(root), "NOT-A-REAL-UNIT-ID");
  });
});

// feature: EDIT-24
test("missing // spec: for a covered unit fails", () => {
  withCopy((root) => {
    const rel = `${featureTests}/speechBubbleContextMenu.test.tsx`;
    const file = join(root, rel);
    const text = readFileSync(file, "utf8");
    const needle = "// spec: EDIT-24-ADD-NO-MENU-WHILE-EDIT";
    assert.equal(text.includes(needle), true);
    writeFileSync(file, text.replace(`${needle}\n`, ""));
    assert.failWith(
      run(root),
      "EDIT-24-ADD-NO-MENU-WHILE-EDIT に主 FT が無く、noMainFtReason も未設定",
    );
  });
});

// feature: EDIT-24
test("// spec: in regression file fails", () => {
  withCopy((root) => {
    const rel = `${regressionRel}/ProbeSpecInRegression.dom.test.tsx`;
    mkdirSync(join(root, regressionRel), { recursive: true });
    writeFileSync(
      join(root, rel),
      ["// spec: EDIT-24-ADD-ROW", 'it("probe_spec_in_regression", () => {});', ""].join("\n"),
    );
    assert.failWith(run(root), "feature-tests/regression に // spec: が書かれている");
  });
});

// feature: EDIT-24
test("stale ft-map.md fails freshness", () => {
  withCopy((root) => {
    appendUniqueLine(root, ftMap, "<!-- stale-probe -->");
    assert.failWith(run(root), "npm run generate:speech-bubble-ft-map");
  });
});

// feature: EDIT-24
test("unreadable it.each in feature-tests fails", () => {
  withCopy((root) => {
    writeFileSync(
      join(root, featureTests, "ProbeUnreadableEach.dom.test.tsx"),
      ['it.each("not-an-array")("%s", () => {});', ""].join("\n"),
    );
    assert.failWith(run(root), "it.each の試験名を読めない");
  });
});

// feature: EDIT-24
test("a subdirectory other than regression under feature-tests fails", () => {
  withCopy((root) => {
    mkdirSync(join(root, featureTests, "other"), { recursive: true });
    writeFileSync(join(root, featureTests, "other", "noop.test.ts"), 'it("noop", () => {});\n');
    assert.failWith(run(root), "feature-tests に regression 以外のサブディレクトリがある");
  });
});

// feature: EDIT-24
test("ftMatrixCases unwrap reads all each titles", () => {
  withCopy((root) => {
    writeFileSync(
      join(root, featureTests, "ProbeFtMatrixCases.dom.test.tsx"),
      [
        "const PROBE_CASES = [",
        '  ["probe_sidebar_ftMatrixTitle", "sidebar"],',
        '  ["probe_milestone_ftMatrixTitle", "milestone"],',
        "] as const;",
        "// spec: EDIT-24-ADD-ROW",
        'it.each(ftMatrixCases(PROBE_CASES))("%s", () => {});',
        "",
      ].join("\n"),
    );
    const gen = spawnSync("npx", ["tsx", "scripts/generate-speech-bubble-ft-map.ts", root], {
      encoding: "utf8",
      cwd: repo,
    });
    assert.equal(gen.status, 0, gen.stderr || gen.stdout);
    const mapText = readFileSync(join(root, ftMap), "utf8");
    assert.equal(mapText.includes("probe_sidebar_ftMatrixTitle"), true);
    assert.equal(mapText.includes("probe_milestone_ftMatrixTitle"), true);
    const result = run(root);
    assert.equal(result.status, 0, result.stderr || result.stdout);
  });
});

// feature: EDIT-24
test("fivePlaces representative fails", () => {
  withCopy((root) => {
    const path = join(root, specUnits);
    const catalog = JSON.parse(readFileSync(path, "utf8"));
    const unit = catalog.units.find((entry) => entry.id === "EDIT-24-ADD-ROW");
    assert.notEqual(unit, undefined);
    unit.fivePlaces = "representative";
    writeFileSync(path, `${JSON.stringify(catalog, null, 2)}\n`);
    assert.failWith(run(root), "representative");
  });
});

// feature: EDIT-24
test("probe PLACES sidebar-only loop fails five-place coverage", () => {
  withCopy((root) => {
    const unitId = "EDIT-24-STYLE-CHROME";
    stripSpecAnnotationsForUnit(root, unitId);
    writeFileSync(
      join(root, featureTests, "ProbePlacesSidebarOnlyLoop.dom.test.tsx"),
      [
        `// spec: ${unitId}`,
        'const PLACES = ["sidebar"];',
        'it("probe_places_sidebar_only_loop", () => {',
        "  for (const place of PLACES) {",
        "    void place;",
        "  }",
        "});",
        "",
      ].join("\n"),
    );
    const result = run(root);
    assert.notEqual(result.status, 0);
    const out = result.stderr || result.stdout || "";
    assert.equal(out.includes("probe_places_sidebar_only_loop"), false);
    assert.equal(out.includes(`${unitId} の fivePlaces=required だが主 FT 名に bar が無い`), true, out);
    assert.equal(out.includes(`${unitId} の fivePlaces=required だが主 FT 名に milestone が無い`), true, out);
    assert.equal(out.includes(`${unitId} の fivePlaces=required だが主 FT 名に predecessor が無い`), true, out);
    assert.equal(out.includes(`${unitId} の fivePlaces=required だが主 FT 名に connection が無い`), true, out);
  });
});

// feature: EDIT-24
test("probe five-place names only in comments fails coverage", () => {
  withCopy((root) => {
    const unitId = "EDIT-24-STYLE-CHROME";
    stripSpecAnnotationsForUnit(root, unitId);
    writeFileSync(
      join(root, featureTests, "ProbeCommentOnlyFivePlaces.dom.test.tsx"),
      [
        `// spec: ${unitId}`,
        'it("probe_comment_only_five_places", () => {',
        '  const place = "sidebar";',
        "  // sidebar bar milestone predecessor connection",
        "  void place;",
        "});",
        "",
      ].join("\n"),
    );
    const result = run(root);
    assert.notEqual(result.status, 0);
    const out = result.stderr || result.stdout || "";
    assert.equal(out.includes("probe_comment_only_five_places"), false);
    assert.equal(out.includes(`${unitId} の fivePlaces=required だが主 FT 名に bar が無い`), true, out);
    assert.equal(out.includes(`${unitId} の fivePlaces=required だが主 FT 名に milestone が無い`), true, out);
    assert.equal(out.includes(`${unitId} の fivePlaces=required だが主 FT 名に predecessor が無い`), true, out);
    assert.equal(out.includes(`${unitId} の fivePlaces=required だが主 FT 名に connection が無い`), true, out);
  });
});

// feature: EDIT-24
test("probe_sidebar_onlyAtFivePlaces fails without five-place body coverage", () => {
  withCopy((root) => {
    const unitId = "EDIT-24-STYLE-CHROME";
    stripSpecAnnotationsForUnit(root, unitId);
    writeFileSync(
      join(root, featureTests, "ProbeSidebarOnlyAtFivePlaces.dom.test.tsx"),
      [
        `// spec: ${unitId}`,
        'it("probe_sidebar_onlyAtFivePlaces", () => {',
        '  const place = "sidebar";',
        "});",
        "",
      ].join("\n"),
    );
    const result = run(root);
    assert.notEqual(result.status, 0);
    const out = result.stderr || result.stdout || "";
    assert.equal(out.includes("probe_sidebar_onlyAtFivePlaces"), false);
    assert.equal(out.includes(`${unitId} の fivePlaces=required だが主 FT 名に bar が無い`), true, out);
    assert.equal(out.includes(`${unitId} の fivePlaces=required だが主 FT 名に milestone が無い`), true, out);
    assert.equal(out.includes(`${unitId} の fivePlaces=required だが主 FT 名に predecessor が無い`), true, out);
    assert.equal(out.includes(`${unitId} の fivePlaces=required だが主 FT 名に connection が無い`), true, out);
  });
});

// feature: EDIT-24
test("required unit missing one of five places fails", () => {
  withCopy((root) => {
    const file = join(root, featureTests, "SpeechBubbleEditPress.dom.test.tsx");
    const text = readFileSync(file, "utf8");
    assert.equal(text.includes('["editPress_connection_blankTextNotSaved", "connection"],'), true);
    writeFileSync(
      file,
      text.replace('  ["editPress_connection_blankTextNotSaved", "connection"],\n', ""),
    );
    const result = run(root);
    assert.notEqual(result.status, 0);
    const out = result.stderr || result.stdout || "";
    const unitErrors = [...out.matchAll(/-\s*(EDIT-24-EDIT-EMPTY-NO-SAVE.+)$/gm)].map(
      (match) => match[1],
    );
    assert.deepEqual(unitErrors, [
      "EDIT-24-EDIT-EMPTY-NO-SAVE の fivePlaces=required だが主 FT 名に connection が無い",
    ]);
  });
});

// feature: EDIT-24
test("toolbar in test name is not counted as bar", () => {
  const script = [
    'import { placesDetectedInTestName } from "./scripts/speech-bubble-ft-map.ts";',
    'const toolbar = placesDetectedInTestName("toolbarToggle_hidesSpeechBubblesAndClearsExplanation");',
    'if (toolbar.has("bar")) { console.error("toolbar matched bar"); process.exit(2); }',
    'const named = placesDetectedInTestName("editPress_bar_blankTextNotSaved");',
    'if (!named.has("bar")) { console.error("bar case missing bar"); process.exit(3); }',
  ].join("\n");
  const result = spawnSync("npx", ["tsx", "-e", script], {
    encoding: "utf8",
    cwd: repo,
  });
  assert.equal(result.status, 0, result.stderr || result.stdout);
});

// feature: EDIT-24
test("unparseable ftMatrixCases wrapper fails", () => {
  withCopy((root) => {
    writeFileSync(
      join(root, featureTests, "ProbeUnreadableFtMatrix.dom.test.tsx"),
      ['it.each(ftMatrixCases("not-an-array"))("%s", () => {});', ""].join("\n"),
    );
    assert.failWith(run(root), "it.each の試験名を読めない");
  });
});

// feature: EDIT-24
test("it.each .map titles are still parsed with // spec:", () => {
  withCopy((root) => {
    writeFileSync(
      join(root, featureTests, "ProbeMapCases.dom.test.tsx"),
      [
        'const FIVE_PLACES = ["sidebar"];',
        "const PROBE_MAP_CASES = FIVE_PLACES.map(",
        "  (place) => [`probe_${place}_mappedEachTitle`, place] as const,",
        ");",
        "// spec: EDIT-24-ADD-ROW",
        'it.each(PROBE_MAP_CASES)("%s", () => {});',
        "",
      ].join("\n"),
    );
    const gen = spawnSync("npx", ["tsx", "scripts/generate-speech-bubble-ft-map.ts", root], {
      encoding: "utf8",
      cwd: repo,
    });
    assert.equal(gen.status, 0, gen.stderr || gen.stdout);
    const mapText = readFileSync(join(root, ftMap), "utf8");
    assert.equal(mapText.includes("probe_sidebar_mappedEachTitle"), true);
    const result = run(root);
    assert.equal(result.status, 0, result.stderr || result.stdout);
  });
});

// feature: EDIT-24
test("nested regression tests are counted in metrics", () => {
  withCopy((root) => {
    const rel = `${regressionRel}/nested/ProbeNested.dom.test.tsx`;
    mkdirSync(join(root, regressionRel, "nested"), { recursive: true });
    writeFileSync(join(root, rel), 'it("probe_nested_regression_title", () => {});\n');
    assert.failWith(run(root), "feature-tests/regression/ の試験本数が表");
  });
});

// feature: EDIT-24
test("wrong regression test count in ft-map metrics fails", () => {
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

// feature: EDIT-24
test("parseSpecIdsFromLine rejects a long hyphen run without hanging", () => {
  const probe = `// spec: A--0 A${" --0-0 A".repeat(40)}`;
  const script = [
    'import { parseSpecIdsFromLine } from "./scripts/speech-bubble-ft-map.ts";',
    "const started = Date.now();",
    `const ids = parseSpecIdsFromLine(${JSON.stringify(probe)});`,
    "if (ids !== null) {",
    '  console.error("expected null");',
    "  process.exit(2);",
    "}",
    "if (Date.now() - started > 500) {",
    '  console.error("parseSpecIdsFromLine hung");',
    "  process.exit(3);",
    "}",
  ].join("\n");
  const result = spawnSync("npx", ["tsx", "-e", script], {
    encoding: "utf8",
    cwd: repo,
  });
  assert.equal(result.status, 0, result.stderr || result.stdout);
});

// feature: EDIT-24
test("docs missing an outside main FT path fails", () => {
  withCopy((root) => {
    replace(
      root,
      "src/features/speech-bubble/docs/testing.md",
      "src/features/export/model/exportHtml.test.ts",
      "src/core/schedule/exportHtml.removed.test.ts",
    );
    assert.failWith(run(root), "src/features/speech-bubble/docs/testing.md に機能外の主 FT が無い: src/features/export/model/exportHtml.test.ts");
  });
});

// feature: EDIT-24
test("generated ft-map escapes backslash in table cells", () => {
  withCopy((root) => {
    replace(root, specUnits, '"noMainFtReason": "回帰ピンへ移した。"', '"noMainFtReason": "path\\\\file|name"');
    const generated = spawnSync("npx", ["tsx", "scripts/generate-speech-bubble-ft-map.ts", root], {
      encoding: "utf8",
      cwd: repo,
    });
    assert.equal(generated.status, 0, generated.stderr || generated.stdout);
    const markdown = readFileSync(join(root, ftMap), "utf8");
    assert.equal(markdown.includes("path\\\\file\\|name"), true, markdown);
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
    cpSync(join(repo, specUnits), join(root, specUnits));
    cpSync(join(repo, ftMap), join(root, ftMap));
    cpSync(join(repo, featureTests), join(root, featureTests), { recursive: true });
    cpSync(join(repo, externalSpec), join(root, externalSpec));
    for (const rel of [
      "src/features/speech-bubble/docs/testing.md",
      "docs/architecture-principles.md",
      "docs/development.md",
      "docs/test-spec.md",
      "docs/agents-doc-update-map.md",
    ]) {
      mkdirSync(dirname(join(root, rel)), { recursive: true });
      cpSync(join(repo, rel), join(root, rel));
    }
    for (const rel of outsideFiles) {
      const src = join(repo, rel);
      if (!existsSync(src)) continue;
      mkdirSync(dirname(join(root, rel)), { recursive: true });
      cpSync(src, join(root, rel));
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

function appendUniqueLine(root, file, line) {
  const path = join(root, file);
  writeFileSync(path, `${readFileSync(path, "utf8")}\n${line}\n`);
}

function stripSpecAnnotationsForUnit(root, unitId) {
  const specPrefix = /^\s*\/\/ spec:\s+/;
  const scanRoots = [join(root, featureTests), join(root, "src")];
  for (const scanRoot of scanRoots) {
    if (!existsSync(scanRoot)) continue;
    walkFiles(scanRoot, (absolute) => {
      if (!/\.(test|dom\.test|chrome\.test)\.(tsx?)$/.test(absolute)) return;
      const text = readFileSync(absolute, "utf8");
      const lines = text.split(/\r?\n/);
      let changed = false;
      const next = lines.map((line) => {
        if (!specPrefix.test(line)) return line;
        const rest = line.replace(specPrefix, "").trim();
        const ids = rest.split(/\s+/).filter(Boolean);
        if (!ids.includes(unitId)) return line;
        changed = true;
        const remaining = ids.filter((id) => id !== unitId);
        if (remaining.length === 0) return null;
        const indent = line.match(/^\s*/)?.[0] ?? "";
        return `${indent}// spec: ${remaining.join(" ")}`;
      });
      if (!changed) return;
      writeFileSync(absolute, next.filter((line) => line != null).join("\n"));
    });
  }
}

function walkFiles(current, onFile) {
  for (const name of readdirSync(current)) {
    const absolute = join(current, name);
    if (statSync(absolute).isDirectory()) {
      if (name === "node_modules") continue;
      walkFiles(absolute, onFile);
      continue;
    }
    onFile(absolute);
  }
}

assert.failWith = (result, text) => {
  assert.notEqual(result.status, 0);
  assert.equal((result.stderr || result.stdout || "").includes(text), true, result.stderr || result.stdout);
};
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import {
  CHART_SPACE_AGENTS_REL,
  FEATURE_FILE_INDEX_END,
  FEATURE_FILE_INDEX_START,
  checkFeatureFileIndex,
  collectChartSpaceFileIndexTargets,
  collectFeatureFileIndexTargets,
  parseFeatureFileResponsibility,
  renderFeatureFileIndexMarkdown,
  writeFeatureFileIndex,
  writeGeneratedIndexBlock,
} from "./feature-file-index.mjs";

function tempRoot() {
  return fs.mkdtempSync(path.join(os.tmpdir(), "feature-file-index-"));
}

function agentsTemplate(innerTable) {
  return `## ファイル索引

手で直さない。

${FEATURE_FILE_INDEX_START}
${innerTable}
${FEATURE_FILE_INDEX_END}

## 末尾
`;
}

function writeFeatureFixture(root, featureName, { files, agentsInner }) {
  const featureDir = path.join(root, "src/features", featureName);
  fs.mkdirSync(featureDir, { recursive: true });
  for (const [rel, content] of Object.entries(files)) {
    const abs = path.join(featureDir, rel);
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    fs.writeFileSync(abs, content, "utf8");
  }
  fs.writeFileSync(
    path.join(featureDir, "AGENTS.md"),
    agentsTemplate(agentsInner),
    "utf8",
  );
}

function writeSpeechBubbleFixture(root, options) {
  writeFeatureFixture(root, "speech-bubble", options);
}

function writeChartSpaceFixture(root, { files, agentsInner }) {
  const chartDir = path.join(root, "src/shared/chart-space");
  fs.mkdirSync(chartDir, { recursive: true });
  for (const [rel, content] of Object.entries(files)) {
    const abs = path.join(chartDir, rel);
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    fs.writeFileSync(abs, content, "utf8");
  }
  fs.writeFileSync(
    path.join(chartDir, "AGENTS.md"),
    agentsTemplate(agentsInner),
    "utf8",
  );
}

test("parseFeatureFileResponsibility reads a leading 責務 line", () => {
  const source = "\n// 責務: 吹き出しのモデルを定義する。\nexport const x = 1;\n";
  const result = parseFeatureFileResponsibility(source, "model/x.ts");
  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(result.text, "吹き出しのモデルを定義する。");
  }
});

test("parseFeatureFileResponsibility rejects a missing 責務 line", () => {
  const source = "export const x = 1;\n";
  const result = parseFeatureFileResponsibility(source, "model/x.ts");
  assert.equal(result.ok, false);
});

test("parseFeatureFileResponsibility rejects text without Japanese", () => {
  const source = "// 責務: define models.\n";
  const result = parseFeatureFileResponsibility(source, "model/x.ts");
  assert.equal(result.ok, false);
});

test("parseFeatureFileResponsibility rejects text containing |", () => {
  const source = "// 責務: 表|区切りは不可。\n";
  const result = parseFeatureFileResponsibility(source, "model/x.ts");
  assert.equal(result.ok, false);
});

test("parseFeatureFileResponsibility rejects text longer than 80 characters", () => {
  const long =
    "あ".repeat(81);
  const source = `// 責務: ${long}。\n`;
  const result = parseFeatureFileResponsibility(source, "model/x.ts");
  assert.equal(result.ok, false);
});

test("parseFeatureFileResponsibility rejects text that does not end with 。", () => {
  const source = "// 責務: 句点が無い説明\n";
  const result = parseFeatureFileResponsibility(source, "model/x.ts");
  assert.equal(result.ok, false);
});

test("collectFeatureFileIndexTargets excludes test files and docs", () => {
  const root = tempRoot();
  const featureDir = path.join(root, "src/features/speech-bubble");
  fs.mkdirSync(path.join(featureDir, "docs"), { recursive: true });
  fs.mkdirSync(path.join(featureDir, "model"), { recursive: true });
  fs.mkdirSync(path.join(featureDir, "test"), { recursive: true });
  fs.writeFileSync(
    path.join(featureDir, "model/a.ts"),
    "// 責務: 対象。\n",
  );
  fs.writeFileSync(
    path.join(featureDir, "model/a.test.ts"),
    "// 責務: 除外。\n",
  );
  fs.writeFileSync(
    path.join(featureDir, "model/a.dom.test.tsx"),
    "// 責務: 除外。\n",
  );
  fs.writeFileSync(
    path.join(featureDir, "docs/guide.md"),
    "# guide\n",
  );
  fs.writeFileSync(path.join(featureDir, "AGENTS.md"), "agents\n");
  fs.writeFileSync(
    path.join(featureDir, "test/harness.ts"),
    "// 責務: 含む。\n",
  );

  const targets = collectFeatureFileIndexTargets(root, "speech-bubble");
  assert.deepEqual(targets, ["model/a.ts", "test/harness.ts"]);
});

test("renderFeatureFileIndex is stable for the same headers", () => {
  const entries = [
    { featureRelPath: "model/b.ts", text: "後方のファイル。" },
    { featureRelPath: "model/a.ts", text: "前方のファイル。" },
  ];
  const first = renderFeatureFileIndexMarkdown(entries);
  const second = renderFeatureFileIndexMarkdown(entries);
  assert.equal(first, second);
  assert.match(first, /\[model\/a\.ts\]\(model\/a\.ts\)/);
  assert.ok(first.indexOf("model/a.ts") < first.indexOf("model/b.ts"));
});

test("checkFeatureFileIndex fails when AGENTS index is stale", () => {
  const root = tempRoot();
  const freshInner = renderFeatureFileIndexMarkdown([
    { featureRelPath: "model/a.ts", text: "新しい責務の説明。" },
  ]).trimEnd();
  const staleInner = renderFeatureFileIndexMarkdown([
    { featureRelPath: "model/a.ts", text: "古い責務の説明。" },
  ]).trimEnd();
  assert.notEqual(freshInner, staleInner);

  writeSpeechBubbleFixture(root, {
    files: {
      "model/a.ts": "// 責務: 新しい責務の説明。\nexport const a = 1;\n",
    },
    agentsInner: staleInner,
  });

  const errors = checkFeatureFileIndex(root);
  assert.ok(
    errors.some((e) => e.includes("ファイル索引が最新ではありません")),
    errors.join("; "),
  );
});

test("checkFeatureFileIndex fails when header is missing", () => {
  const root = tempRoot();
  const inner = renderFeatureFileIndexMarkdown([
    { featureRelPath: "model/a.ts", text: "一覧にある説明。" },
  ]).trimEnd();
  writeSpeechBubbleFixture(root, {
    files: {
      "model/a.ts": "export const a = 1;\n",
    },
    agentsInner: inner,
  });

  const errors = checkFeatureFileIndex(root);
  assert.ok(
    errors.some((e) => e.includes("責務") && e.includes("model/a.ts")),
    errors.join("; "),
  );
});

test("checkFeatureFileIndex indexes a second feature with markers", () => {
  const root = tempRoot();
  const speechInner = renderFeatureFileIndexMarkdown([
    { featureRelPath: "model/a.ts", text: "吹き出し側の説明。" },
  ]).trimEnd();
  writeSpeechBubbleFixture(root, {
    files: {
      "model/a.ts": "// 責務: 吹き出し側の説明。\n",
    },
    agentsInner: speechInner,
  });

  const secondInner = renderFeatureFileIndexMarkdown([
    { featureRelPath: "model/b.ts", text: "二つ目の機能の説明。" },
  ]).trimEnd();
  writeFeatureFixture(root, "second-feature", {
    files: {
      "model/b.ts": "// 責務: 二つ目の機能の説明。\n",
    },
    agentsInner: secondInner,
  });

  const errors = checkFeatureFileIndex(root);
  assert.deepEqual(errors, []);
});

test("checkFeatureFileIndex fails when second feature production file lacks 責務", () => {
  const root = tempRoot();
  const speechInner = renderFeatureFileIndexMarkdown([
    { featureRelPath: "model/a.ts", text: "吹き出し側の説明。" },
  ]).trimEnd();
  writeSpeechBubbleFixture(root, {
    files: {
      "model/a.ts": "// 責務: 吹き出し側の説明。\n",
    },
    agentsInner: speechInner,
  });

  const secondInner = renderFeatureFileIndexMarkdown([
    { featureRelPath: "model/b.ts", text: "索引に載っている説明。" },
  ]).trimEnd();
  writeFeatureFixture(root, "second-feature", {
    files: {
      "model/b.ts": "export const broken = 1;\n",
    },
    agentsInner: secondInner,
  });

  const errors = checkFeatureFileIndex(root);
  assert.ok(
    errors.some(
      (e) =>
        e.includes("second-feature") &&
        e.includes("model/b.ts") &&
        e.includes("責務"),
    ),
    errors.join("; "),
  );
});

test("checkFeatureFileIndex fails when second feature AGENTS lacks index markers", () => {
  const root = tempRoot();
  const speechInner = renderFeatureFileIndexMarkdown([
    { featureRelPath: "model/a.ts", text: "吹き出し側の説明。" },
  ]).trimEnd();
  writeSpeechBubbleFixture(root, {
    files: {
      "model/a.ts": "// 責務: 吹き出し側の説明。\n",
    },
    agentsInner: speechInner,
  });

  const secondDir = path.join(root, "src/features/second-feature");
  fs.mkdirSync(path.join(secondDir, "model"), { recursive: true });
  fs.writeFileSync(
    path.join(secondDir, "model/b.ts"),
    "// 責務: 二つ目の機能の説明。\n",
  );
  fs.writeFileSync(
    path.join(secondDir, "AGENTS.md"),
    "## ファイル索引\n\nマーカーなしの AGENTS。\n",
    "utf8",
  );

  const errors = checkFeatureFileIndex(root);
  assert.ok(
    errors.some(
      (e) =>
        e.includes("src/features/second-feature/AGENTS.md") &&
        e.includes("feature-file-index:start"),
    ),
    errors.join("; "),
  );
});

test("writeFeatureFileIndex replaces only the marker-bounded block", () => {
  const root = tempRoot();
  const before = "## 先頭\n\n保持する本文。\n\n";
  const after = "\n\n## 末尾\n\nこちらも保持。\n";
  const staleInner = renderFeatureFileIndexMarkdown([
    { featureRelPath: "model/a.ts", text: "更新前の索引。" },
  ]).trimEnd();
  const featureDir = path.join(root, "src/features/speech-bubble");
  fs.mkdirSync(path.join(featureDir, "model"), { recursive: true });
  fs.writeFileSync(
    path.join(featureDir, "model/a.ts"),
    "// 責務: 更新後の責務。\n",
  );
  fs.writeFileSync(
    path.join(featureDir, "AGENTS.md"),
    `${before}${FEATURE_FILE_INDEX_START}\n${staleInner}\n${FEATURE_FILE_INDEX_END}${after}`,
    "utf8",
  );

  const errors = writeFeatureFileIndex(root);
  assert.deepEqual(errors, []);

  const updated = fs.readFileSync(
    path.join(featureDir, "AGENTS.md"),
    "utf8",
  );
  assert.ok(updated.startsWith(before));
  assert.ok(updated.endsWith(after));
  assert.match(updated, /更新後の責務。/);
  assert.doesNotMatch(updated, /更新前の索引。/);

  const expectedInner = renderFeatureFileIndexMarkdown([
    { featureRelPath: "model/a.ts", text: "更新後の責務。" },
  ]).trimEnd();
  const manuallyPatched = writeGeneratedIndexBlock(updated, expectedInner);
  assert.equal(manuallyPatched, updated);
});

test("collectChartSpaceFileIndexTargets excludes test files", () => {
  const root = tempRoot();
  const chartDir = path.join(root, "src/shared/chart-space");
  fs.mkdirSync(path.join(chartDir, "model"), { recursive: true });
  fs.mkdirSync(path.join(chartDir, "components"), { recursive: true });
  fs.writeFileSync(
    path.join(chartDir, "model/chartDateScale.ts"),
    "// 責務: 対象。\n",
  );
  fs.writeFileSync(
    path.join(chartDir, "model/chartDateScale.test.ts"),
    "// 責務: 除外。\n",
  );
  fs.writeFileSync(
    path.join(chartDir, "components/lockKonvaDragAxis.guard.test.ts"),
    "// 責務: 除外。\n",
  );
  fs.writeFileSync(path.join(chartDir, "AGENTS.md"), "agents\n");

  const targets = collectChartSpaceFileIndexTargets(root);
  assert.deepEqual(targets, ["model/chartDateScale.ts"]);
});

test("checkFeatureFileIndex fails when chart-space AGENTS index is stale", () => {
  const root = tempRoot();
  const freshInner = renderFeatureFileIndexMarkdown([
    { featureRelPath: "model/a.ts", text: "新しい責務の説明。" },
  ]).trimEnd();
  const staleInner = renderFeatureFileIndexMarkdown([
    { featureRelPath: "model/a.ts", text: "古い責務の説明。" },
  ]).trimEnd();
  assert.notEqual(freshInner, staleInner);

  writeChartSpaceFixture(root, {
    files: {
      "model/a.ts": "// 責務: 新しい責務の説明。\nexport const a = 1;\n",
    },
    agentsInner: staleInner,
  });

  const errors = checkFeatureFileIndex(root);
  assert.ok(
    errors.some(
      (e) =>
        e.includes(CHART_SPACE_AGENTS_REL) &&
        e.includes("ファイル索引が最新ではありません"),
    ),
    errors.join("; "),
  );
});

test("writeFeatureFileIndex writes chart-space index from 責務 lines", () => {
  const root = tempRoot();
  const staleInner = renderFeatureFileIndexMarkdown([
    { featureRelPath: "components/lockKonvaDragAxis.ts", text: "更新前の索引。" },
  ]).trimEnd();

  writeChartSpaceFixture(root, {
    files: {
      "components/lockKonvaDragAxis.ts":
        "// 責務: Konva の横ドラッグで y を固定する。\n",
    },
    agentsInner: staleInner,
  });

  const errors = writeFeatureFileIndex(root);
  assert.deepEqual(errors, []);

  const updated = fs.readFileSync(
    path.join(root, CHART_SPACE_AGENTS_REL),
    "utf8",
  );
  assert.match(updated, /Konva の横ドラッグで y を固定する。/);
  assert.doesNotMatch(updated, /更新前の索引。/);
});
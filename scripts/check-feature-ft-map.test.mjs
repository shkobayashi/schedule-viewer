import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";

const repo = new URL("..", import.meta.url).pathname;

test("check-feature-ft-map passes on the repository", () => {
  const result = runCheck(repo);
  assert.equal(result.status, 0, result.stderr || result.stdout);
});

test("feature with spec-units.json but no ft-map fails", () => {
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
    assert.equal(out.includes("未実装"), false, out);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("unknown spec id belonging to no catalog fails generic check", () => {
  withSpeechBubbleCopy((root) => {
    mkdirSync(join(root, "src/core/schedule"), { recursive: true });
    const probe = join(root, "src/core/schedule/ProbeUnknownGeneric.test.ts");
    writeFileSync(
      probe,
      [
        "// spec: NOT-A-REAL-UNIT-ID-GENERIC",
        'it("probe_unknown_spec_id_generic", () => {});',
        "",
      ].join("\n"),
    );
    const result = runCheck(root);
    assert.notEqual(result.status, 0);
    const out = `${result.stderr || ""}${result.stdout || ""}`;
    assert.equal(out.includes("NOT-A-REAL-UNIT-ID-GENERIC"), true, out);
  });
});

test("other feature catalog id does not fail generic check", () => {
  withSpeechBubbleCopy((root) => {
    const otherFeatureDir = join(root, "src/features/zzz-other-probe-feature/docs");
    mkdirSync(otherFeatureDir, { recursive: true });
    writeFileSync(
      join(otherFeatureDir, "spec-units.json"),
      JSON.stringify(
        {
          schemaVersion: 1,
          units: [
            {
              id: "OTHER-99-PROBE-ONLY",
              featureId: "EDIT-24",
              summary: "probe other catalog",
              pinCandidate: false,
              pinNote: "",
              noMainFtReason: "probe only",
              unitTestNotes: "",
            },
          ],
        },
        null,
        2,
      ),
    );
    mkdirSync(join(root, "src/core/schedule"), { recursive: true });
    const outsideProbe = join(
      root,
      "src/core/schedule/ProbeOtherCatalogGeneric.test.ts",
    );
    writeFileSync(
      outsideProbe,
      [
        "// spec: OTHER-99-PROBE-ONLY",
        'it("probe_other_catalog_generic", () => {});',
        "",
      ].join("\n"),
    );
    const result = runCheck(root);
    const out = `${result.stderr || ""}${result.stdout || ""}`;
    assert.equal(out.includes("未知の仕様単位 ID"), false, out);
    assert.equal(out.includes("OTHER-99-PROBE-ONLY"), false, out);
    assert.notEqual(result.status, 0, "zzz-other-probe-feature は ft-map 未設定のため失敗する想定");
    assert.equal(out.includes("zzz-other-probe-feature"), true, out);
    assert.equal(out.includes("ft-map 設定がありません"), true, out);
  });
});

test("other feature catalog id does not fail speech-bubble check", () => {
  withSpeechBubbleCopy((root) => {
    const otherFeatureDir = join(root, "src/features/other-probe-feature/docs");
    mkdirSync(otherFeatureDir, { recursive: true });
    writeFileSync(
      join(otherFeatureDir, "spec-units.json"),
      JSON.stringify(
        {
          schemaVersion: 1,
          units: [
            {
              id: "OTHER-99-PROBE-ONLY",
              featureId: "EDIT-24",
              summary: "probe other catalog",
              pinCandidate: false,
              pinNote: "",
              noMainFtReason: "probe only",
              unitTestNotes: "",
            },
          ],
        },
        null,
        2,
      ),
    );
    mkdirSync(join(root, "src/core/schedule"), { recursive: true });
    const outsideProbe = join(
      root,
      "src/core/schedule/ProbeOtherCatalogOnly.test.ts",
    );
    writeFileSync(
      outsideProbe,
      [
        "// spec: OTHER-99-PROBE-ONLY",
        'it("probe_other_catalog_only", () => {});',
        "",
      ].join("\n"),
    );
    const result = runSpeechBubbleCheck(root);
    assert.equal(result.status, 0, result.stderr || result.stdout);
  });
});

function runCheck(cwd) {
  return spawnSync("npx", ["tsx", "scripts/check-feature-ft-map.ts", cwd], {
    encoding: "utf8",
    cwd: repo,
  });
}

function runSpeechBubbleCheck(cwd) {
  return spawnSync("npx", ["tsx", "scripts/check-speech-bubble-ft-map.ts", cwd], {
    encoding: "utf8",
    cwd: repo,
  });
}

function withSpeechBubbleCopy(runCase) {
  const root = mkdtempSync(join(tmpdir(), "feature-ft-map-copy-"));
  const ftMap = "src/features/speech-bubble/docs/ft-map.md";
  const specUnits = "src/features/speech-bubble/docs/spec-units.json";
  const featureTests = "src/features/speech-bubble/feature-tests";
  const externalSpec = "docs/external-spec.md";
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
    for (const rel of [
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
    ]) {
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
#!/usr/bin/env node
/**
 * Shared-fixture table tests only: measure branch coverage for chart-space model
 * and ChartDomOverlay, and fail unless every included file is at 100% branches.
 *
 * chartCoordinates.ts is not a target: it only declares types and has no runtime branches.
 */
import { spawnSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const reportsDir = join(root, "reports/chart-space-table-coverage");

const EXCLUDED_MODEL_BASENAMES = new Set(["chartCoordinates.ts"]);

/** @returns {string[]} repo-relative POSIX paths */
function listBranchCoverageTargets() {
  const modelDir = join(root, "src/shared/chart-space/model");
  const model = readdirSync(modelDir)
    .filter(
      (name) =>
        name.endsWith(".ts") &&
        !name.endsWith(".test.ts") &&
        !EXCLUDED_MODEL_BASENAMES.has(name),
    )
    .map((name) => `src/shared/chart-space/model/${name}`);
  model.push("src/shared/chart-space/components/ChartDomOverlay.tsx");
  return model.sort();
}

/**
 * @param {Record<string, unknown>} summary
 * @returns {Map<string, { branches: { total: number; covered: number; pct: number } }>}
 */
function indexCoverageSummary(summary) {
  /** @type {Map<string, { branches: { total: number; covered: number; pct: number } }>} */
  const byRel = new Map();
  for (const key of Object.keys(summary)) {
    if (key === "total") continue;
    const rel = relative(root, key).split("\\").join("/");
    byRel.set(rel, summary[key]);
  }
  return byRel;
}

function runTableTestsWithCoverage() {
  const args = [
    "vitest",
    "run",
    "--coverage",
    "--coverage.provider=v8",
    "--coverage.reporter=json-summary",
    "--coverage.reporter=text-summary",
    `--coverage.reportsDirectory=${reportsDir}`,
    "--coverage.thresholds.lines=0",
    "--coverage.thresholds.branches=0",
    "--coverage.thresholds.statements=0",
    "--coverage.thresholds.functions=0",
    "--coverage.thresholds.src/shared/date/**.lines=0",
    "--coverage.thresholds.src/shared/date/**.branches=0",
    "--coverage.thresholds.src/shared/date/**.functions=0",
    "--coverage.thresholds.src/shared/date/**.statements=0",
    "src/shared/chart-space/model/chartSpaceConcreteTable.test.ts",
    "src/shared/chart-space/components/ChartDomOverlay.test.tsx",
    "-t",
    "shared fixture",
  ];

  const result = spawnSync("npx", args, {
    cwd: root,
    encoding: "utf8",
    stdio: ["inherit", "pipe", "pipe"],
  });

  if (result.stdout) process.stdout.write(result.stdout);
  if (result.stderr) process.stderr.write(result.stderr);

  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
}

function assertBranchCoverageAt100() {
  const summaryPath = join(reportsDir, "coverage-summary.json");
  const summary = JSON.parse(readFileSync(summaryPath, "utf8"));
  const byRel = indexCoverageSummary(summary);
  const targets = listBranchCoverageTargets();

  /** @type {string[]} */
  const failures = [];
  let branchTotal = 0;
  let branchCovered = 0;

  for (const rel of targets) {
    const entry = byRel.get(rel);
    if (!entry?.branches) {
      failures.push(`${rel}: missing from coverage report`);
      continue;
    }
    const { total, covered, pct } = entry.branches;
    branchTotal += total;
    branchCovered += covered;
    const label =
      total === 0 ? "100% (0 branches)" : `${covered}/${total} (${pct}%)`;
    console.log(`  ${rel}: branches ${label}`);
    if (total > 0 && covered !== total) {
      failures.push(`${rel}: branches ${covered}/${total} (need 100%)`);
    }
  }

  const aggregatePct =
    branchTotal === 0 ? 100 : (branchCovered / branchTotal) * 100;
  console.log(
    `\nTable-only branch coverage (all targets): ${branchCovered}/${branchTotal} (${aggregatePct.toFixed(2)}%)`,
  );

  if (failures.length > 0) {
    console.error("\nBranch coverage below 100% for table-only tests:");
    for (const line of failures) console.error(`  ${line}`);
    process.exit(1);
  }
}

runTableTestsWithCoverage();
assertBranchCoverageAt100();
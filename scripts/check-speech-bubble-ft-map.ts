/**
 * 吹き出し仕様単位の SSOT（spec-units.json と試験内 `// spec:`）と、
 * 生成物 ft-map.md の整合を見る。
 */
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  FT_MAP_REL,
  SPEC_UNITS_REL,
  assertFeatureTestsLayout,
  assertOutsideMainFtFilesDocumented,
  collectAnnotatedSpeechBubbleTests,
  computeFtMapQuantities,
  readSpecUnitsCatalog,
  renderSpeechBubbleFtMap,
  validateCatalogUnitCoverage,
  validateRequiredFivePlacesCoverage,
  validateSpecUnitsCatalog,
} from "./speech-bubble-ft-map.ts";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const root = process.argv[2] ?? repoRoot;

const ORPHAN_SECTION_MARKER = "主表に載せていない";

const errors: string[] = [];

if (!existsSync(join(root, SPEC_UNITS_REL))) {
  errors.push(`spec-units.json が無い: ${SPEC_UNITS_REL}`);
}

let catalog;
try {
  catalog = readSpecUnitsCatalog(root).units;
} catch (error) {
  errors.push(
    `spec-units.json を読めない: ${error instanceof Error ? error.message : String(error)}`,
  );
  catalog = [];
}

errors.push(...validateSpecUnitsCatalog(root, catalog));
errors.push(...assertFeatureTestsLayout(root));
errors.push(...assertOutsideMainFtFilesDocumented(root));

const collected = collectAnnotatedSpeechBubbleTests(root);
errors.push(...collected.errors);
errors.push(...validateCatalogUnitCoverage(collected.catalog, collected.tests));

const quantities = computeFtMapQuantities(collected);

let committedFtMap = "";
if (existsSync(join(root, FT_MAP_REL))) {
  committedFtMap = readFileSync(join(root, FT_MAP_REL), "utf8");
} else {
  errors.push(`ft-map.md が無い: ${FT_MAP_REL}`);
}

if (committedFtMap.length > 25000) {
  errors.push(`ft-map.md が 25000 文字を超える (${committedFtMap.length} 文字)`);
}

if (committedFtMap.includes(ORPHAN_SECTION_MARKER)) {
  errors.push(`ft-map.md に「${ORPHAN_SECTION_MARKER}」が残っている`);
}

const tableMetrics = parseMetricsTable(committedFtMap);
if (tableMetrics == null && committedFtMap.length > 0) {
  errors.push("ft-map.md の定量表を読めない");
} else if (tableMetrics != null) {
  assertMetric("仕様単位の件数", tableMetrics.totalUnits, quantities.totalUnits);
  assertMetric("主 FT がある件数", tableMetrics.withMainFt, quantities.withMainFt);
  assertMetric("回帰ピン候補の件数", tableMetrics.pinCandidates, quantities.pinCandidates);
  assertMetric(
    "5か所要否が `required` の件数",
    tableMetrics.requiredFive,
    quantities.requiredFive,
  );
  assertMetric(
    "feature-tests/regression/ の試験本数",
    tableMetrics.regressionTestCount,
    quantities.regressionTestCount,
  );
}

if (errors.length === 0) {
  let generated = "";
  try {
    generated = renderSpeechBubbleFtMap(root);
  } catch (error) {
    errors.push(error instanceof Error ? error.message : String(error));
  }
  if (generated.length > 0 && generated !== committedFtMap) {
    errors.push(
      "ft-map.md が生成結果と一致しない。`npm run generate:speech-bubble-ft-map` を実行してください。",
    );
  }
}

errors.push(...validateRequiredFivePlacesCoverage(collected.catalog, collected.tests));

if (errors.length > 0) {
  console.error("check-speech-bubble-ft-map failed:");
  for (const error of errors) console.error(`  - ${error}`);
  process.exit(1);
}

console.log(
  `speech-bubble ft-map OK (units ${quantities.totalUnits}, main FT ${quantities.withMainFt}, pins ${quantities.pinCandidates}, required ${quantities.requiredFive}, regression tests ${quantities.regressionTestCount})`,
);

function assertMetric(label: string, tableValue: number, actual: number): void {
  if (tableValue !== actual) {
    errors.push(`${label}が表 ${tableValue} と実数 ${actual} で違う`);
  }
}

function parseMetricsTable(text: string): {
  totalUnits: number;
  withMainFt: number;
  pinCandidates: number;
  requiredFive: number;
  regressionTestCount: number;
} | null {
  const mTotal = text.match(/\| 仕様単位の件数 \| (\d+) \|/);
  const mMain = text.match(/\| 主 FT がある件数 \| (\d+) \|/);
  const mPin = text.match(/\| 回帰ピン候補の件数 \| (\d+) \|/);
  const mReq = text.match(/\| 5か所要否が `required` の件数 \| (\d+) \|/);
  const mRegression = text.match(/\| `?feature-tests\/regression\/`? の試験本数 \| (\d+) \|/);
  if (!mTotal || !mMain || !mPin || !mReq || !mRegression) return null;
  return {
    totalUnits: Number(mTotal[1]),
    withMainFt: Number(mMain[1]),
    pinCandidates: Number(mPin[1]),
    requiredFive: Number(mReq[1]),
    regressionTestCount: Number(mRegression[1]),
  };
}
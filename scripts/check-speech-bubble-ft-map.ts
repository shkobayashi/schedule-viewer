/**
 * 吹き出し仕様単位と機能試験（FT）の対応表 ft-map.md と、
 * feature-tests 配下の試験名の双方向整合を見る。
 *
 * 主表の主 FT と「主表に載せていない feature-tests の試験」に書いた
 * リポジトリ相対フルパスと試験名が、ソースの it / test / it.each の
 * 先頭列表題と一字違わず対応すること。振る舞いの正しさは保証しない。
 */
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const root = process.argv[2] ?? repoRoot;

const FT_MAP_PATH = "src/features/speech-bubble/docs/ft-map.md";
const FEATURE_TESTS_DIR = "src/features/speech-bubble/feature-tests";
const FEATURE_TEST_FILE_PATTERN = /\.(test|dom\.test|chrome\.test)\.(tsx?)$/;

const errors: string[] = [];
const fileCache = new Map<string, string>();

type FtRef = { file: string; name: string };

type JsAnalysisEntry = {
  testOccurrences: Array<{ name: string }>;
  eachTitleOccurrences: Array<{ title: string }>;
  unreadableEachCalls: string[];
};

const jsAnalysisCache = new Map<string, JsAnalysisEntry>();

const ORPHAN_MARKER = "## 主表に載せていない feature-tests の試験";
const REGRESSION_PIN_MARKER = "## 回帰ピンの試験";
const PIN_LIST_MARKER = "## 回帰ピン候補の一覧";

const ftMapText = readRepo(FT_MAP_PATH);
const ftMapBody = ftMapText.split(ORPHAN_MARKER)[0] ?? ftMapText;
const afterOrphan = ftMapText.includes(ORPHAN_MARKER)
  ? (ftMapText.split(ORPHAN_MARKER).slice(1).join(ORPHAN_MARKER) ?? "")
  : "";
const orphanSection = sliceBeforeMarker(afterOrphan, REGRESSION_PIN_MARKER);
const regressionPinSection = sliceBetweenMarkers(afterOrphan, REGRESSION_PIN_MARKER, PIN_LIST_MARKER);

const unitRows = parseUnitRows(ftMapBody);
const metrics = parseMetricsTable(ftMapBody);
const pinListIds = parsePinList(ftMapText);

assertFeatureTestsLayout();

const mainFtRefs = new Set<string>();
const allMappedFtRefs = new Set<string>();

for (const row of unitRows) {
  const refs = parseFtRefs(row.mainFt);
  if (refs.length === 0) {
    if (!row.mainFt.startsWith("なし。理由は、")) {
      errors.push(`${row.id} の主 FT が空だが「なし。理由は、」で始まっていない: ${row.mainFt.slice(0, 60)}`);
    } else if (row.mainFt.trim() === "なし" || row.mainFt.startsWith("なし。") && !row.mainFt.startsWith("なし。理由は、")) {
      errors.push(`${row.id} の主 FT が理由無しの「なし」`);
    }
  } else {
    for (const ref of refs) {
      if (ref.file.includes("/feature-tests/regression/")) {
        errors.push(`主 FT が feature-tests/regression を指している: ${ref.file}`);
        continue;
      }
      assertFtRefValid(ref, row.id);
      mainFtRefs.add(refKey(ref));
      allMappedFtRefs.add(refKey(ref));
    }
  }
}

const orphanFtRefs = new Set<string>();
for (const ref of parseFtRefs(orphanSection)) {
  if (!ref.file.startsWith(`${FEATURE_TESTS_DIR}/`)) {
    errors.push(`未掲載一覧のパスが feature-tests 外: ${ref.file}`);
    continue;
  }
  if (isRegressionFeatureTestRel(ref.file)) {
    errors.push(`未掲載一覧のパスが feature-tests/regression: ${ref.file}`);
    continue;
  }
  assertFtRefValid(ref, "未掲載一覧");
  if (mainFtRefs.has(refKey(ref))) {
    errors.push(`未掲載一覧に主表と重複: ${ref.file}#${ref.name}`);
  }
  orphanFtRefs.add(refKey(ref));
  allMappedFtRefs.add(refKey(ref));
}

const regressionPinRefs = new Set<string>();
for (const ref of parseFtRefs(regressionPinSection)) {
  if (!ref.file.startsWith(`${FEATURE_TESTS_DIR}/regression/`)) {
    errors.push(`回帰ピンの試験一覧のパスが feature-tests/regression 外: ${ref.file}`);
    continue;
  }
  assertFtRefValid(ref, "回帰ピンの試験一覧");
  const key = refKey(ref);
  if (mainFtRefs.has(key) || orphanFtRefs.has(key)) {
    errors.push(`回帰ピンの試験が主表または未掲載一覧と重複: ${ref.file}#${ref.name}`);
  }
  regressionPinRefs.add(key);
}

for (const file of listTopLevelFeatureTestFiles()) {
  const rel = `${FEATURE_TESTS_DIR}/${file}`;
  collectUnmappedTopLevelTests(rel, file);
}

let regressionTestCount = 0;
for (const file of listRegressionFeatureTestFiles()) {
  const rel = `${FEATURE_TESTS_DIR}/regression/${file}`;
  const analysis = getJsAnalysis(join(root, rel), file);
  for (const item of analysis.testOccurrences) {
    regressionTestCount += 1;
    const key = refKey({ file: rel, name: item.name });
    if (!regressionPinRefs.has(key)) {
      errors.push(`regression の試験が回帰ピンの試験一覧に無い: ${rel}#${item.name}`);
    }
    if (mainFtRefs.has(key) || orphanFtRefs.has(key)) {
      errors.push(`regression の試験が主表または未掲載一覧に載っている: ${rel}#${item.name}`);
    }
  }
  for (const item of analysis.eachTitleOccurrences) {
    regressionTestCount += 1;
    const key = refKey({ file: rel, name: item.title });
    if (!regressionPinRefs.has(key)) {
      errors.push(`regression の試験が回帰ピンの試験一覧に無い: ${rel}#${item.title}`);
    }
    if (mainFtRefs.has(key) || orphanFtRefs.has(key)) {
      errors.push(`regression の試験が主表または未掲載一覧に載っている: ${rel}#${item.title}`);
    }
  }
  for (const item of analysis.unreadableEachCalls) {
    errors.push(`feature-tests/regression の it.each の試験名を読めない: ${rel} (${item})`);
  }
}

const counted = countFromRows(unitRows);
if (metrics == null) {
  errors.push("定量表を読めない");
} else {
  if (metrics.totalUnits !== counted.totalUnits) {
    errors.push(`仕様単位の件数が表 ${metrics.totalUnits} と実数 ${counted.totalUnits} で違う`);
  }
  if (metrics.withMainFt !== counted.withMainFt) {
    errors.push(`主 FT がある件数が表 ${metrics.withMainFt} と実数 ${counted.withMainFt} で違う`);
  }
  if (metrics.pinCandidates !== counted.pinCandidates) {
    errors.push(`回帰ピン候補の件数が表 ${metrics.pinCandidates} と実数 ${counted.pinCandidates} で違う`);
  }
  if (metrics.requiredFive !== counted.requiredFive) {
    errors.push(`5か所要否 required の件数が表 ${metrics.requiredFive} と実数 ${counted.requiredFive} で違う`);
  }
  if (metrics.regressionTestCount !== regressionTestCount) {
    errors.push(
      `feature-tests/regression/ の試験本数が表 ${metrics.regressionTestCount} と実数 ${regressionTestCount} で違う`,
    );
  }
}

const pinYesIds = unitRows.filter((row) => row.pinCandidate).map((row) => row.id);
const pinYesSet = new Set(pinYesIds);
const pinListSet = new Set(pinListIds);
for (const id of pinYesIds) {
  if (!pinListSet.has(id)) errors.push(`回帰ピン候補「はい」の ${id} が一覧に無い`);
}
for (const id of pinListIds) {
  if (!pinYesSet.has(id)) errors.push(`回帰ピン候補一覧の ${id} が表の「はい」行と一致しない`);
}

if (errors.length > 0) {
  console.error("check-speech-bubble-ft-map failed:");
  for (const error of errors) console.error(`  - ${error}`);
  process.exit(1);
}

console.log(
  `speech-bubble ft-map OK (units ${counted.totalUnits}, main FT ${counted.withMainFt}, pins ${counted.pinCandidates}, required ${counted.requiredFive}, regression tests ${regressionTestCount}, mapped feature-tests ${allMappedFtRefs.size})`,
);

function readRepo(path: string): string {
  return readFileSync(join(root, path), "utf8");
}

function refKey(ref: FtRef): string {
  return `${ref.file}#${ref.name}`;
}

type UnitRow = {
  id: string;
  fivePlaces: string;
  mainFt: string;
  pinCandidate: boolean;
};

function parseUnitRows(text: string): UnitRow[] {
  const rows: UnitRow[] = [];
  for (const line of text.split("\n")) {
    if (!line.startsWith("|")) continue;
    const cells = line.split("|").slice(1, -1).map((cell) => cell.trim());
    if (cells.length < 6) continue;
    const id = cells[0];
    if (id === "単位 ID" || id.includes("---") || !/^[A-Z][A-Z0-9-]+(-[A-Z0-9]+)+$/.test(id)) continue;
    const pinCell = cells[cells.length - 1];
    rows.push({
      id,
      fivePlaces: cells[2],
      mainFt: cells[3],
      pinCandidate: pinCell.startsWith("はい"),
    });
  }
  return rows;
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

function parsePinList(text: string): string[] {
  const marker = "## 回帰ピン候補の一覧";
  const idx = text.indexOf(marker);
  if (idx < 0) return [];
  const section = text.slice(idx);
  const backtickIds = [...section.matchAll(/`([A-Z][A-Z0-9-]+(?:-[A-Z0-9]+)+)`/g)].map((m) => m[1]);
  return backtickIds;
}

function countFromRows(rows: UnitRow[]): {
  totalUnits: number;
  withMainFt: number;
  pinCandidates: number;
  requiredFive: number;
} {
  let withMainFt = 0;
  let pinCandidates = 0;
  let requiredFive = 0;
  for (const row of rows) {
    if (parseFtRefs(row.mainFt).length > 0) withMainFt += 1;
    if (row.pinCandidate) pinCandidates += 1;
    if (row.fivePlaces === "required") requiredFive += 1;
  }
  return {
    totalUnits: rows.length,
    withMainFt,
    pinCandidates,
    requiredFive,
  };
}

function parseFtRefs(text: string): FtRef[] {
  const refs: FtRef[] = [];
  for (const match of text.matchAll(/`([^`]+)` の `([^`]+)`/g)) {
    refs.push({ file: match[1].trim(), name: match[2].trim() });
  }
  return refs;
}

function assertFtRefValid(ref: FtRef, label: string): void {
  if (ref.file.includes("*") || ref.name.includes("*")) {
    errors.push(`${label} の参照にワイルドカードがある: ${ref.file}#${ref.name}`);
    return;
  }
  if (!ref.file.includes("/")) {
    errors.push(`${label} の参照がフルパスでない: ${ref.file}#${ref.name}`);
    return;
  }
  if (!ref.file.startsWith("src/")) {
    errors.push(`${label} の参照が src/ で始まらない: ${ref.file}`);
    return;
  }
  const absolute = join(root, ref.file);
  if (!existsSync(absolute)) {
    errors.push(`${label} の試験ファイルが無い: ${ref.file}`);
    return;
  }
  const content = readCached(absolute);
  if (!testRefExistsExact(content, ref.file, ref.name)) {
    const message =
      label === "回帰ピンの試験一覧"
        ? `回帰ピンの試験一覧の試験名が ${ref.file} に無い: ${ref.name}`
        : `${label} の試験名が ${ref.file} に無い: ${ref.name}`;
    errors.push(message);
  }
}

function sliceBeforeMarker(text: string, marker: string): string {
  const idx = text.indexOf(marker);
  if (idx < 0) return text;
  return text.slice(0, idx);
}

function sliceBetweenMarkers(text: string, startMarker: string, endMarker: string): string {
  const start = text.indexOf(startMarker);
  if (start < 0) return "";
  const afterStart = text.slice(start + startMarker.length);
  const end = afterStart.indexOf(endMarker);
  return end < 0 ? afterStart : afterStart.slice(0, end);
}

function isRegressionFeatureTestRel(rel: string): boolean {
  return rel.startsWith(`${FEATURE_TESTS_DIR}/regression/`);
}

function assertFeatureTestsLayout(): void {
  const dir = join(root, FEATURE_TESTS_DIR);
  if (!existsSync(dir)) return;
  for (const name of readdirSync(dir)) {
    const absolute = join(dir, name);
    if (statSync(absolute).isDirectory() && name !== "regression") {
      errors.push(`feature-tests に regression 以外のサブディレクトリがある: ${name}`);
    }
  }
}

function collectUnmappedTopLevelTests(rel: string, file: string): void {
  const analysis = getJsAnalysis(join(root, rel), file);
  for (const item of analysis.testOccurrences) {
    const key = refKey({ file: rel, name: item.name });
    if (!allMappedFtRefs.has(key)) {
      errors.push(`feature-tests の試験が対応表に無い: ${rel}#${item.name}`);
    }
  }
  for (const item of analysis.eachTitleOccurrences) {
    const key = refKey({ file: rel, name: item.title });
    if (!allMappedFtRefs.has(key)) {
      errors.push(`feature-tests の試験が対応表に無い: ${rel}#${item.title}`);
    }
  }
  for (const item of analysis.unreadableEachCalls) {
    errors.push(`feature-tests の it.each の試験名を読めない: ${rel} (${item})`);
  }
}

function listTopLevelFeatureTestFiles(): string[] {
  const dir = join(root, FEATURE_TESTS_DIR);
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((name) => /\.(test|dom\.test|chrome\.test)\.(tsx?)$/.test(name))
    .sort();
}

function listRegressionFeatureTestFiles(): string[] {
  const regressionRoot = join(root, FEATURE_TESTS_DIR, "regression");
  if (!existsSync(regressionRoot)) return [];
  const files: string[] = [];
  walkRegressionFeatureTestFiles(regressionRoot, regressionRoot, files);
  return files.sort();
}

function walkRegressionFeatureTestFiles(
  regressionRoot: string,
  currentDir: string,
  files: string[],
): void {
  for (const name of readdirSync(currentDir)) {
    const absolute = join(currentDir, name);
    if (statSync(absolute).isDirectory()) {
      walkRegressionFeatureTestFiles(regressionRoot, absolute, files);
      continue;
    }
    if (FEATURE_TEST_FILE_PATTERN.test(name)) {
      files.push(relative(regressionRoot, absolute));
    }
  }
}

function readCached(absolute: string): string {
  const cached = fileCache.get(absolute);
  if (cached != null) return cached;
  const content = readFileSync(absolute, "utf8");
  fileCache.set(absolute, content);
  return content;
}

function scriptKindForTestFile(file: string): ts.ScriptKind {
  if (file.endsWith(".tsx")) return ts.ScriptKind.TSX;
  if (file.endsWith(".jsx")) return ts.ScriptKind.JSX;
  return ts.ScriptKind.TS;
}

function vitestCallKind(expr: ts.Expression, sf: ts.SourceFile): { skipped: boolean } | null {
  if (ts.isIdentifier(expr) && (expr.text === "it" || expr.text === "test")) {
    return { skipped: false };
  }
  if (ts.isPropertyAccessExpression(expr)) {
    const base = expr.expression.getText(sf);
    if ((base === "it" || base === "test") && expr.name.text === "skip") {
      return { skipped: true };
    }
    if ((base === "it" || base === "test") && expr.name.text !== "each") {
      return { skipped: false };
    }
  }
  return null;
}

function parseEachCall(expr: ts.Expression): { skipped: boolean } | null {
  if (!ts.isPropertyAccessExpression(expr) || expr.name.text !== "each") return null;
  const inner = expr.expression;
  if (ts.isIdentifier(inner) && (inner.text === "it" || inner.text === "test")) {
    return { skipped: false };
  }
  if (
    ts.isPropertyAccessExpression(inner) &&
    inner.name.text === "skip" &&
    ts.isIdentifier(inner.expression) &&
    (inner.expression.text === "it" || inner.expression.text === "test")
  ) {
    return { skipped: true };
  }
  return null;
}

function unwrapExpression(expr: ts.Expression): ts.Expression {
  let current = expr;
  while (
    ts.isParenthesizedExpression(current) ||
    ts.isAsExpression(current) ||
    ts.isTypeAssertionExpression(current) ||
    ts.isSatisfiesExpression(current)
  ) {
    current = current.expression;
  }
  return current;
}

function initializerOf(name: string, sf: ts.SourceFile): ts.Expression | null {
  let found: ts.Expression | null = null;
  const visit = (node: ts.Node): void => {
    if (found) return;
    if (
      ts.isVariableDeclaration(node) &&
      ts.isIdentifier(node.name) &&
      node.name.text === name &&
      node.initializer != null
    ) {
      found = node.initializer;
      return;
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
  return found;
}

function arrayLiteralForEachTable(arg: ts.Expression, sf: ts.SourceFile): ts.ArrayLiteralExpression | null {
  const expr = unwrapExpression(arg);
  if (ts.isArrayLiteralExpression(expr)) return expr;
  if (!ts.isIdentifier(expr)) return null;
  const initializer = initializerOf(expr.text, sf);
  if (initializer == null) return null;
  const unwrapped = unwrapExpression(initializer);
  return ts.isArrayLiteralExpression(unwrapped) ? unwrapped : null;
}

function titlesFromEachTable(node: ts.ArrayLiteralExpression): string[] {
  const titles: string[] = [];
  for (const element of node.elements) {
    if (ts.isStringLiteralLike(element)) {
      titles.push(element.text);
      continue;
    }
    if (ts.isArrayLiteralExpression(element) && element.elements.length > 0) {
      const head = element.elements[0];
      if (head && ts.isStringLiteralLike(head)) titles.push(head.text);
      continue;
    }
    const fromObject = titleFromObjectLiteralElement(element);
    if (fromObject != null) titles.push(fromObject);
  }
  return titles;
}

function titleFromObjectLiteralElement(element: ts.Expression): string | null {
  if (!ts.isObjectLiteralExpression(element)) return null;
  for (const prop of element.properties) {
    if (
      ts.isPropertyAssignment(prop) &&
      ts.isIdentifier(prop.name) &&
      prop.name.text === "name" &&
      ts.isStringLiteralLike(prop.initializer)
    ) {
      return prop.initializer.text;
    }
  }
  return null;
}

function mapCallOf(arg: ts.Expression, sf: ts.SourceFile): ts.CallExpression | null {
  const expr = unwrapExpression(arg);
  if (ts.isIdentifier(expr)) {
    const initializer = initializerOf(expr.text, sf);
    if (initializer == null) return null;
    return mapCallOf(initializer, sf);
  }
  if (
    ts.isCallExpression(expr) &&
    ts.isPropertyAccessExpression(expr.expression) &&
    expr.expression.name.text === "map"
  ) {
    return expr;
  }
  return null;
}

function callbackReturnExpression(callback: ts.Expression): ts.Expression | null {
  const fn = unwrapExpression(callback);
  if (!ts.isArrowFunction(fn) && !ts.isFunctionExpression(fn)) return null;
  if (ts.isBlock(fn.body)) {
    for (const statement of fn.body.statements) {
      if (ts.isReturnStatement(statement) && statement.expression != null) {
        return unwrapExpression(statement.expression);
      }
    }
    return null;
  }
  return unwrapExpression(fn.body);
}

function callbackParameterName(callback: ts.Expression): string | null {
  const fn = unwrapExpression(callback);
  if (!ts.isArrowFunction(fn) && !ts.isFunctionExpression(fn)) return null;
  const first = fn.parameters[0];
  if (first == null || !ts.isIdentifier(first.name)) return null;
  return first.name.text;
}

function evaluateTitleExpression(
  expr: ts.Expression,
  paramName: string,
  sourceValue: string,
): string | null {
  const node = unwrapExpression(expr);
  if (ts.isStringLiteralLike(node)) return node.text;
  if (ts.isIdentifier(node) && node.text === paramName) return sourceValue;
  if (ts.isTemplateExpression(node)) {
    let text = node.head.text;
    for (const span of node.templateSpans) {
      const piece = evaluateTitleExpression(span.expression, paramName, sourceValue);
      if (piece == null) return null;
      text += piece + span.literal.text;
    }
    return text;
  }
  return null;
}

function titlesFromMappedCases(mapCall: ts.CallExpression, sf: ts.SourceFile): string[] | null {
  if (!ts.isPropertyAccessExpression(mapCall.expression)) return null;
  const source = arrayLiteralForEachTable(mapCall.expression.expression, sf);
  if (source == null) return null;
  const callback = mapCall.arguments[0];
  if (callback == null) return null;
  const paramName = callbackParameterName(callback);
  const returned = callbackReturnExpression(callback);
  if (paramName == null || returned == null || !ts.isArrayLiteralExpression(returned) || returned.elements.length === 0) {
    return null;
  }
  const head = returned.elements[0];
  if (head == null) return null;
  const titles: string[] = [];
  for (const element of source.elements) {
    if (!ts.isStringLiteralLike(element)) return null;
    const title = evaluateTitleExpression(head, paramName, element.text);
    if (title == null) return null;
    titles.push(title);
  }
  return titles;
}

function titlesFromEachArg(tableArg: ts.Expression, sf: ts.SourceFile): string[] {
  const mapCall = mapCallOf(tableArg, sf);
  if (mapCall != null) {
    const mapped = titlesFromMappedCases(mapCall, sf);
    if (mapped != null) return mapped;
    if (!ts.isPropertyAccessExpression(mapCall.expression)) return [];
    const source = arrayLiteralForEachTable(mapCall.expression.expression, sf);
    if (source != null) return titlesFromEachTable(source);
    return [];
  }
  const table = arrayLiteralForEachTable(tableArg, sf);
  if (table == null) return [];
  return titlesFromEachTable(table);
}

function getJsAnalysis(absolute: string, file: string): JsAnalysisEntry {
  const cached = jsAnalysisCache.get(absolute);
  if (cached != null) return cached;
  const content = readCached(absolute);
  const sf = ts.createSourceFile(file, content, ts.ScriptTarget.Latest, true, scriptKindForTestFile(file));
  const testOccurrences: JsAnalysisEntry["testOccurrences"] = [];
  const eachTitleOccurrences: JsAnalysisEntry["eachTitleOccurrences"] = [];
  const unreadableEachCalls: string[] = [];
  const visit = (node: ts.Node): void => {
    if (!ts.isCallExpression(node)) {
      ts.forEachChild(node, visit);
      return;
    }
    const each = parseEachCall(node.expression);
    if (each) {
      const tableArg = node.arguments[0];
      const titles = tableArg == null ? [] : titlesFromEachArg(tableArg, sf);
      if (titles.length === 0) {
        unreadableEachCalls.push(tableArg?.getText(sf) ?? "(引数なし)");
      } else {
        for (const title of titles) {
          eachTitleOccurrences.push({ title });
        }
      }
      ts.forEachChild(node, visit);
      return;
    }
    const kind = vitestCallKind(node.expression, sf);
    if (!kind || kind.skipped) {
      ts.forEachChild(node, visit);
      return;
    }
    const arg0 = node.arguments[0];
    if (arg0 && ts.isStringLiteralLike(arg0)) {
      testOccurrences.push({ name: arg0.text });
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
  const entry: JsAnalysisEntry = { testOccurrences, eachTitleOccurrences, unreadableEachCalls };
  jsAnalysisCache.set(absolute, entry);
  return entry;
}

function testRefExistsExact(content: string, file: string, testName: string): boolean {
  const absolute = join(root, file);
  const analysis = getJsAnalysis(absolute, file.split("/").pop() ?? file);
  if (analysis.testOccurrences.some((item) => item.name === testName)) return true;
  return analysis.eachTitleOccurrences.some((item) => item.title === testName);
}
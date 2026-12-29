/**
 * docs/test-spec.md 自動テスト一覧の照合できた行と // feature: 注釈の整合（一時検査）。
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";
import {
  parseFeatureIdsFromAutoListCell,
  collectFeatureAnnotationSites,
  readTestNameAfterFeatureAnnotation,
} from "./check-feature-annotations.mjs";

export type AutoListRow = {
  lineNumber: number;
  tableKind: "vitest" | "rust";
  fileCell: string;
  testCell: string;
  featureIds: string[];
  rustModule: string;
};

export type SkipRow = {
  file: string;
  test: string;
};

/** PR 取りこぼし表から、今回注釈を付けた 5 行を除いた行。表に無い照合不能行は検査を落とす。 */
export const AUTO_LIST_ROW_SKIPS: SkipRow[] = [
  { file: "catalogMismatch.test.ts", test: "reports status only when a task has an id missing from the catalog" },
  { file: "catalogMismatch.test.ts", test: "reports assignee only when a task has an id missing from the member catalog" },
  { file: "catalogMismatch.test.ts", test: "reports both when status and assignee are missing from their catalogs" },
  { file: "catalogMismatch.test.ts", test: "does not treat unassigned assignee as a mismatch" },
  { file: "catalogMismatch.test.ts", test: "treats any assignee id as unknown when no catalog is selected" },
  { file: "catalogMismatch.test.ts", test: "returns null when every status and assignee resolves" },
  { file: "catalogMismatch.test.ts", test: "scans the whole task list, not only tasks that would pass a filter" },
  { file: "bulkTaskEdit.test.ts", test: "rejects when end is before start for any task" },
  { file: "excelBar.test.ts", test: "changes fill with status, overdue, and color scheme" },
  { file: "statusCatalog.test.ts", test: "matches one id exactly, including ids added to the list" },
  {
    file: "fieldFilters.test.ts",
    test: "四型の一致、値が無いの残すと除く、札、件数、定義なし、記録の1件だけ型不一致、下書き行の保持",
  },
  {
    file: "scheduleFilterPersistence.test.ts",
    test: "`version` 2 の `fieldFilters`、`version` 1 は追加項目が空、ほかの条件は戻る、`fieldFilters` 全体が壊れたときは初期値",
  },
  {
    file: "taskFields.test.ts",
    test: "定義なし・五型・拒否・1キー更新・複製・`normalizeScheduleFieldsForValidation`",
  },
  { file: "fieldDefinitionEdit.test.ts", test: "キー採番・削除で値落下・候補の揃えと型変更・閉じる検証" },
  { file: "fieldExtensionMerge.test.ts", test: "合成キーと拡張同士の衝突" },
  { file: "fieldExtensionEdit.test.ts", test: "新規拡張の検証通過・プラグイン ID 拒否・項目 ID の反映" },
  { file: "scheduleSemantics.test.ts", test: "`fieldValues on outline-only tasks`" },
  { file: "taskTodos.test.ts", test: "`floors fractional progress` など" },
  {
    file: "screenContext.test.ts",
    test: "`respects lineage and still returns selected task outside filter`",
  },
  {
    file: "scripts/capture-issue-475-set-view-ui-evidence.mjs",
    test: "UI evidence PNGs under `docs/evidence/issue-475/`",
  },
  { file: "diffStripVisibility.test.ts", test: "`defers only body to body while focused`" },
  { file: "firstRunGuidance.test.ts", test: "`persists checklist items and dismisses when all complete`" },
  { file: "scheduleMigrate.test.ts", test: "`accepts assigneeId and confidence`" },
  { file: "recentFiles.test.ts", test: "`appendRecentFile`" },
  { file: "recentFilesMenu.test.ts", test: "見出し付きの二グループとコマンドパレットの接頭辞" },
  { file: "workspaceLoad.test.ts", test: "設定ファイル束縛の表示ラベル" },
  { file: "workspacePath.test.ts", test: "相対パスの受理と拒否" },
  { file: "workspaceJson.test.ts", test: "開き分けと検証、末尾区切りの拒否" },
  { file: "workspace::export_tests", test: "空でないフォルダの拒否" },
  { file: "commandPalette.test.ts", test: "`inserts recent files after open on desktop`" },
  { file: "recent_files.rs", test: "`writes_only_when_expected_matches`" },
  { file: "hierarchyLevelEdit.test.ts", test: "`rejectsReplaceWhenDepthDiffers`" },
  { file: "hierarchy.test.ts", test: "`keeps keys unchanged when saving without levels`" },
  { file: "hierarchyGuide.test.ts", test: "5段タスクの線の本数" },
  { file: "scheduleFilterPersistence.test.ts", test: "`accepts a valid file`" },
  { file: "sidebarWidth.test.ts", test: "`uses 190 when nothing is stored`" },
  { file: "chartScroll.test.ts", test: "`keeps scrollX when the task bar is already visible`" },
  { file: "chartHitTest.test.ts", test: "`extends the selected bar by the resize handle`" },
  { file: "betaRelease.test.ts", test: "`updater-X` の除外" },
  { file: "", test: "同上" },
  { file: "excel_drawing_patch", test: "`connector_anchors_use_edge_centers_same_row`" },
  { file: "", test: "`should_remove_label_after_destroy_when_another_window_remains`" },
  { file: "", test: "`dedupe_keeps_focused_path`" },
  { file: "", test: "`jsonSkills.test.ts`" },
  { file: "", test: "`screen_tool_rejects_window_on_open_windows`" },
  { file: "", test: "`screen_tool_rejects_window_on_replace_schedule`" },
];

function stripBackticks(cell: string): string {
  return cell.replace(/`/g, "").trim();
}

function parseTableCells(line: string): string[] {
  return line
    .split("|")
    .slice(1, -1)
    .map((cell) => cell.trim());
}

export function parseAutoTestListRows(testSpecText: string): AutoListRow[] {
  const start = testSpecText.indexOf("## 自動テスト一覧");
  const end = testSpecText.indexOf("## 自動テストが無いところ");
  if (start < 0 || end < 0 || end <= start) return [];
  const section = testSpecText.slice(start, end);
  const lines = section.split("\n");
  /** @type {AutoListRow[]} */
  const rows: AutoListRow[] = [];
  let tableKind: "vitest" | "rust" | null = null;
  let lastFileCell = "";
  let lastRustModule = "";

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!line.startsWith("|")) continue;
    const cells = parseTableCells(line);
    if (cells.length < 3) continue;
    if (/^---/.test(cells[0])) continue;
    if (cells[0] === "ファイル" && cells[1] === "ケース") {
      tableKind = "vitest";
      continue;
    }
    if (cells[0] === "テスト" && cells[1] === "確認すること") {
      tableKind = "rust";
      continue;
    }
    if (tableKind == null) continue;

    let fileCell = cells[0];
    let testCell = cells[1];
    const idCell = cells[cells.length - 1];
    const featureIds = parseFeatureIdsFromAutoListCell(idCell);

    if (tableKind === "vitest") {
      if (fileCell === "同上") fileCell = lastFileCell;
      else lastFileCell = fileCell;
    } else {
      if (fileCell === "同上") {
        fileCell = cells[1];
        testCell = cells.length > 3 ? cells[2] : "";
      } else {
        fileCell = cells[0];
        testCell = cells[1];
        const bare = stripBackticks(fileCell);
        if (bare.includes("::")) {
          lastRustModule = bare.split("::")[0];
        } else if (!bare.includes(" ") && !bare.includes("/")) {
          lastRustModule = bare;
        }
      }
    }

    if (featureIds.length === 0) continue;

    const lineNumber = testSpecText.slice(0, testSpecText.indexOf(line)).split("\n").length;
    rows.push({
      lineNumber,
      tableKind,
      fileCell,
      testCell,
      featureIds,
      rustModule: tableKind === "rust" ? lastRustModule : "",
    });
  }
  return rows;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** 回帰文書と同じく、(FILE-02) などの接尾辞付き名前も同一とみなす。 */
export function vitestNameMatches(want: string, actual: string): boolean {
  if (actual === want) return true;
  const wantParen = want.match(/\(([^)]+)\)\s*$/);
  const actualParen = actual.match(/\(([^)]+)\)\s*$/);
  if (wantParen && actualParen) {
    return actual === want;
  }
  if (!wantParen && actualParen) {
    return actual.startsWith(`${want} (`);
  }
  if (wantParen && !actualParen) {
    return want.startsWith(`${actual} (`);
  }
  if (actual.startsWith(`${want} (`)) return true;
  if (actual.startsWith(`${want}:`)) return true;
  if (actual.startsWith(want) && actual.length > want.length) {
    const next = actual[want.length];
    if (next === "。" || next === " " || next === "(") return true;
  }
  return false;
}

function extractFileHintFromTestCell(testCell: string): string | null {
  const match = testCell.match(/（`([^`]+)`）|（([^）]+)）/);
  if (match == null) return null;
  return (match[1] ?? match[2] ?? "").trim();
}

function extractViaTestFile(fileCell: string): { display: string; testFile: string | null } {
  const via = fileCell.match(/^`?([^`（]+)`?（`([^`]+)`\s*経由）/);
  if (via != null) {
    return { display: via[1].trim(), testFile: via[2].trim() };
  }
  return { display: stripBackticks(fileCell), testFile: null };
}

function resolveVitestFileRel(root: string, fileCell: string): string | null {
  const { display, testFile } = extractViaTestFile(fileCell);
  const base = testFile ?? display;
  if (base.endsWith(".rs")) {
    if (base.includes("/")) {
      const rel = base.replace(/\\/g, "/");
      if (existsSync(join(root, rel))) return rel;
    }
    const tauri = `src-tauri/src/${base}`;
    if (existsSync(join(root, tauri))) return tauri;
    const tauriTest = `src-tauri/tests/${base}`;
    if (existsSync(join(root, tauriTest))) return tauriTest;
  }
  if (base.includes("/")) {
    const rel = base.replace(/\\/g, "/");
    if (existsSync(join(root, rel))) return rel;
  }
  const candidates = [
    `src/${base}`,
    `scripts/${base}`,
    `src/model/${base}`,
    `src/components/${base}`,
    `src/hooks/${base}`,
    `src/features/speech-bubble/model/${base}`,
    `src/features/speech-bubble/${base}`,
    `src/features/speech-bubble/feature-tests/${base}`,
    `src/features/speech-bubble/feature-tests/regression/${base.replace(/^regression\//, "")}`,
    `src/features/milestone/${base}`,
    `src/features/milestone/feature-tests/${base}`,
    `src/features/row/model/${base}`,
    `src/features/row/${base}`,
    `src/features/bar/model/${base}`,
    `src/features/bar/${base}`,
    `src/features/sidebar/model/${base}`,
    `src/features/sidebar/${base}`,
    `e2e/browser-regression/${base}`,
  ];
  for (const rel of candidates) {
    if (existsSync(join(root, rel))) return rel;
  }
  for (const scan of ["src", "scripts"]) {
    const found = walkFindFile(root, scan, base);
    if (found != null) return found;
  }
  return null;
}

function walkFindFile(root: string, dir: string, baseName: string): string | null {
  const abs = join(root, dir);
  if (!existsSync(abs)) return null;
  for (const entry of readdirSync(abs, { withFileTypes: true })) {
    const rel = `${dir}/${entry.name}`.replace(/\\/g, "/");
    if (entry.isDirectory()) {
      if (entry.name === "node_modules" || entry.name === "target") continue;
      const nested = walkFindFile(root, rel, baseName);
      if (nested != null) return nested;
      continue;
    }
    if (entry.name === baseName) return rel;
  }
  return null;
}

function scriptKindForTestFile(file: string): ts.ScriptKind {
  if (file.endsWith(".tsx")) return ts.ScriptKind.TSX;
  if (file.endsWith(".jsx")) return ts.ScriptKind.JSX;
  if (file.endsWith(".mjs") || file.endsWith(".cjs") || file.endsWith(".js")) {
    return ts.ScriptKind.JS;
  }
  return ts.ScriptKind.TS;
}

type JsAnalysisEntry = {
  testOccurrences: Array<{ name: string }>;
  eachTitleOccurrences: Array<{ title: string }>;
  describeBlocks: Array<{ title: string; tests: string[] }>;
};

const jsAnalysisCache = new Map<string, JsAnalysisEntry>();

const LIST_SEGMENT_ALIASES: Readonly<Record<string, string>> = {
  重複拒否: "rejects duplicate ids",
  正規化: "reads legacy assigneeId string on tasks",
};

type ListNameSegment = {
  name: string;
  duplicateScope: boolean;
  nestedDescribe: string | null;
  optional: boolean;
};

const SCAN_TEST_ROOTS = ["src", "scripts", "src-tauri"];
const TEST_FILE_PATTERN = /\.(test|spec)\.(tsx?|mts|mjs|cjs|js)$/;

function bindingsFromDescribeTitleInSource(
  rel: string,
  describeTitle: string,
  source: string,
): TestBinding[] {
  const lines = source.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const header = lines[i].match(/describe\s*\(\s*["']([^"']+)["']/);
    if (header == null || !vitestNameMatches(describeTitle, header[1])) continue;
    const tests: string[] = [];
    for (let j = i + 1; j < lines.length; j++) {
      if (/^\s*describe\s*\(/.test(lines[j])) break;
      const itLine = lines[j].match(/^\s*(?:it|test)\s*\(\s*["']([^"']+)["']/);
      if (itLine != null) tests.push(itLine[1]);
    }
    return tests.map((testName) => ({ rel, testName }));
  }
  return [];
}

function supplementDescribeBlocksFromLines(
  content: string,
  describeBlocks: JsAnalysisEntry["describeBlocks"],
): void {
  const lines = content.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const header = lines[i].match(/describe\s*\(\s*["']([^"']+)["']/);
    if (header == null) continue;
    const title = header[1];
    const tests: string[] = [];
    for (let j = i + 1; j < lines.length; j++) {
      if (/^\s*describe\s*\(/.test(lines[j])) break;
      const itLine = lines[j].match(/^\s*(?:it|test)\s*\(\s*["']([^"']+)["']/);
      if (itLine != null) tests.push(itLine[1]);
    }
    if (tests.length === 0) continue;
    const existing = describeBlocks.find((block) => block.title === title);
    if (existing != null) {
      if (existing.tests.length === 0) {
        existing.tests = [...new Set(tests)];
      }
      continue;
    }
    describeBlocks.push({ title, tests: [...new Set(tests)] });
  }
}

function parseEachCall(expr: ts.Expression): boolean {
  if (!ts.isPropertyAccessExpression(expr) || expr.name.text !== "each") return false;
  const inner = expr.expression;
  return (
    (ts.isIdentifier(inner) && (inner.text === "it" || inner.text === "test")) ||
    (ts.isPropertyAccessExpression(inner) &&
      inner.name.text === "skip" &&
      ts.isIdentifier(inner.expression) &&
      (inner.expression.text === "it" || inner.expression.text === "test"))
  );
}

function vitestCallKind(expr: ts.Expression, sf: ts.SourceFile): "it" | "test" | null {
  if (ts.isIdentifier(expr) && (expr.text === "it" || expr.text === "test")) return expr.text;
  if (
    ts.isPropertyAccessExpression(expr) &&
    (expr.expression.getText(sf) === "it" || expr.expression.getText(sf) === "test") &&
    expr.name.text === "skip"
  ) {
    return expr.expression.getText(sf) as "it" | "test";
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

function peelFtMatrixCases(expr: ts.Expression): ts.Expression {
  const unwrapped = unwrapExpression(expr);
  if (
    ts.isCallExpression(unwrapped) &&
    ts.isIdentifier(unwrapped.expression) &&
    unwrapped.expression.text === "ftMatrixCases" &&
    unwrapped.arguments[0] != null
  ) {
    return peelFtMatrixCases(unwrapped.arguments[0]);
  }
  return unwrapped;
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
  const expr = peelFtMatrixCases(arg);
  if (ts.isArrayLiteralExpression(expr)) return expr;
  if (!ts.isIdentifier(expr)) return null;
  const initializer = initializerOf(expr.text, sf);
  if (initializer == null) return null;
  return arrayLiteralForEachTable(initializer, sf);
}

function mapCallOf(arg: ts.Expression, sf: ts.SourceFile): ts.CallExpression | null {
  const expr = peelFtMatrixCases(arg);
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
  if (
    paramName == null ||
    returned == null ||
    !ts.isArrayLiteralExpression(returned) ||
    returned.elements.length === 0
  ) {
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

function titlesFromEachTable(node: ts.ArrayLiteralExpression): string[] {
  const titles: string[] = [];
  for (const element of node.elements) {
    if (ts.isStringLiteralLike(element)) {
      titles.push(element.text);
      continue;
    }
    if (ts.isArrayLiteralExpression(element) && element.elements.length > 0) {
      const head = element.elements[0];
      if (head && ts.isStringLiteralLike(head)) {
        titles.push(head.text);
      }
    }
  }
  return titles;
}

function titlesFromEachArgWithLines(tableArg: ts.Expression, sf: ts.SourceFile): string[] {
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

function expandEachCaseTitles(caseLabels: string[], titleTemplate: string | null): string[] {
  if (titleTemplate == null || titleTemplate === "%s") return caseLabels;
  if (!titleTemplate.includes("%s")) return caseLabels;
  return caseLabels.map((label) => titleTemplate.replace("%s", label));
}

function pushEachTitlesFromTableArg(
  eachTitleOccurrences: JsAnalysisEntry["eachTitleOccurrences"],
  tableArg: ts.Expression | undefined,
  titleTemplate: string | null,
  sf: ts.SourceFile,
): void {
  if (tableArg == null) return;
  const caseLabels = titlesFromEachArgWithLines(tableArg, sf);
  for (const title of expandEachCaseTitles(caseLabels, titleTemplate)) {
    eachTitleOccurrences.push({ title });
  }
}

function getJsAnalysis(root: string, rel: string): JsAnalysisEntry {
  const absolute = join(root, rel);
  const cached = jsAnalysisCache.get(absolute);
  if (cached != null) return cached;
  const file = rel.split("/").pop() ?? rel;
  const content = readFileSync(absolute, "utf8");
  const sf = ts.createSourceFile(file, content, ts.ScriptTarget.Latest, true, scriptKindForTestFile(file));
  const testOccurrences: JsAnalysisEntry["testOccurrences"] = [];
  const eachTitleOccurrences: JsAnalysisEntry["eachTitleOccurrences"] = [];
  const describeBlocks: JsAnalysisEntry["describeBlocks"] = [];

  const visitDescribe = (
    node: ts.CallExpression,
    parentTests: string[],
    describeList: JsAnalysisEntry["describeBlocks"],
  ): void => {
    const cal = node.expression;
    if (ts.isIdentifier(cal) && cal.text === "describe") {
      const titleArg = node.arguments[0];
      const title =
        titleArg && ts.isStringLiteralLike(titleArg) ? titleArg.text : null;
      const cb = node.arguments[1];
      if (title != null && cb && (ts.isArrowFunction(cb) || ts.isFunctionExpression(cb))) {
        const innerTests: string[] = [];
        const innerDescribes: Array<{ title: string; tests: string[] }> = [];
        const visitInner = (inner: ts.Node): void => {
          if (ts.isCallExpression(inner)) {
            if (ts.isIdentifier(inner.expression) && inner.expression.text === "describe") {
              visitDescribe(inner, innerTests, innerDescribes);
              return;
            }
            if (
              ts.isCallExpression(inner) &&
              ts.isCallExpression(inner.expression) &&
              parseEachCall(inner.expression.expression)
            ) {
              const tableArg = inner.expression.arguments[0];
              const titleArg = inner.arguments[0];
              const titleTemplate =
                titleArg && ts.isStringLiteralLike(titleArg) ? titleArg.text : null;
              for (const t of expandEachCaseTitles(
                titlesFromEachArgWithLines(tableArg, sf),
                titleTemplate,
              )) {
                innerTests.push(t);
              }
            } else if (parseEachCall(inner.expression)) {
              const tableArg = inner.arguments[0];
              const titleArg = inner.arguments[1];
              const titleTemplate =
                titleArg && ts.isStringLiteralLike(titleArg) ? titleArg.text : null;
              for (const t of expandEachCaseTitles(
                titlesFromEachArgWithLines(tableArg, sf),
                titleTemplate,
              )) {
                innerTests.push(t);
              }
            } else if (vitestCallKind(inner.expression, sf)) {
              const arg0 = inner.arguments[0];
              if (arg0 && ts.isStringLiteralLike(arg0)) innerTests.push(arg0.text);
            }
          }
          ts.forEachChild(inner, visitInner);
        };
        ts.forEachChild(cb.body, visitInner);
        describeList.push({ title, tests: [...innerTests] });
        for (const nested of innerDescribes) describeList.push(nested);
      }
    }
  };

  const visit = (node: ts.Node): void => {
    if (!ts.isCallExpression(node)) {
      ts.forEachChild(node, visit);
      return;
    }
    if (ts.isIdentifier(node.expression) && node.expression.text === "describe") {
      visitDescribe(node, [], describeBlocks);
    }
    if (
      ts.isCallExpression(node.expression) &&
      parseEachCall(node.expression.expression)
    ) {
      const tableArg = node.expression.arguments[0];
      const titleArg = node.arguments[0];
      const titleTemplate =
        titleArg && ts.isStringLiteralLike(titleArg) ? titleArg.text : null;
      pushEachTitlesFromTableArg(eachTitleOccurrences, tableArg, titleTemplate, sf);
      ts.forEachChild(node, visit);
      return;
    }
    if (parseEachCall(node.expression)) {
      const tableArg = node.arguments[0];
      const titleArg = node.arguments[1];
      const titleTemplate =
        titleArg && ts.isStringLiteralLike(titleArg) ? titleArg.text : null;
      pushEachTitlesFromTableArg(eachTitleOccurrences, tableArg, titleTemplate, sf);
      ts.forEachChild(node, visit);
      return;
    }
    const kind = vitestCallKind(node.expression, sf);
    if (kind) {
      const arg0 = node.arguments[0];
      if (arg0 && ts.isStringLiteralLike(arg0)) {
        testOccurrences.push({ name: arg0.text });
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
  for (const match of content.matchAll(
    /^\s*(?:it|test)(?:\.skip)?\s*\(\s*(["'`])([^"'`]+)\1/gm,
  )) {
    if (!testOccurrences.some((entry) => entry.name === match[2])) {
      testOccurrences.push({ name: match[2] });
    }
  }
  supplementDescribeBlocksFromLines(content, describeBlocks);
  const entry: JsAnalysisEntry = { testOccurrences, eachTitleOccurrences, describeBlocks };
  jsAnalysisCache.set(absolute, entry);
  return entry;
}

function stripRustComments(source: string): string {
  let out = "";
  let i = 0;
  while (i < source.length) {
    const ch = source[i];
    if (ch === '"') {
      out += ch;
      i += 1;
      while (i < source.length) {
        out += source[i];
        if (source[i] === "\\") {
          i += 1;
          if (i < source.length) {
            out += source[i];
            i += 1;
          }
          continue;
        }
        if (source[i] === '"') {
          i += 1;
          break;
        }
        i += 1;
      }
      continue;
    }
    if (ch === "/" && source[i + 1] === "/") {
      while (i < source.length && source[i] !== "\n") i += 1;
      out += "\n";
      continue;
    }
    if (ch === "/" && source[i + 1] === "*") {
      i += 2;
      while (i < source.length && !(source[i] === "*" && source[i + 1] === "/")) {
        if (source[i] === "\n") out += "\n";
        i += 1;
      }
      i += 2;
      continue;
    }
    out += ch;
    i += 1;
  }
  return out;
}

const rustFilesCache = new Map<string, string[]>();

function rustSourceFiles(root: string): string[] {
  const key = root;
  const cached = rustFilesCache.get(key);
  if (cached != null) return cached;
  const files: string[] = [];
  const walk = (dir: string) => {
    const abs = join(root, dir);
    if (!existsSync(abs)) return;
    for (const entry of readdirSync(abs, { withFileTypes: true })) {
      const rel = `${dir}/${entry.name}`.replace(/\\/g, "/");
      if (entry.isDirectory()) {
        if (entry.name === "target") continue;
        walk(rel);
        continue;
      }
      if (entry.name.endsWith(".rs")) files.push(rel);
    }
  };
  walk("src-tauri/src");
  walk("src-tauri/tests");
  rustFilesCache.set(key, files);
  return files;
}

function rustFnExists(root: string, rel: string, fnName: string): boolean {
  const lines = stripRustComments(readFileSync(join(root, rel), "utf8")).split("\n");
  const fnPattern = new RegExp(`^\\s*fn\\s+${escapeRegExp(fnName)}\\s*\\(`);
  return lines.some((line) => fnPattern.test(line));
}

function rustModuleToFile(moduleCell: string): string {
  const stem = stripBackticks(moduleCell).split("::")[0].trim();
  if (stem.length === 0) return "";
  return `src-tauri/src/${stem.replace(/::/g, "/")}.rs`;
}

function normalizeListSegment(segment: string): string {
  return stripBackticks(segment).trim();
}

function listSegmentOptional(part: string): boolean {
  const trimmed = part.trim();
  if (trimmed.includes("`")) return false;
  if (/^duplicate\s+/i.test(trimmed)) return false;
  const bare = stripBackticks(trimmed);
  if (bare in LIST_SEGMENT_ALIASES) return false;
  if (/の/.test(bare) && !/[A-Za-z_/]/.test(bare)) return true;
  if (/[A-Za-z][\w$.]*(?:\s|$)/.test(bare) || bare.includes("_")) return false;
  return true;
}

function finishSegment(part: string, duplicateScope: boolean): ListNameSegment {
  const trimmed = part.trim();
  const optional = listSegmentOptional(part);
  const modSummary = optional
    ? null
    : (trimmed.match(/^`([^`]+)`\s*の\s*.+$/) ??
      trimmed.match(/^([A-Za-z_$][\w$.]*)\s*の\s*.+$/));
  let name = modSummary != null ? modSummary[1].trim() : normalizeListSegment(part);
  name = name.replace(/（[^）]*）/g, "").trim();
  name = name.replace(/\s*ブロック\s*$/, "").trim();
  return {
    name,
    duplicateScope,
    nestedDescribe: null,
    optional,
  };
}

export function parseListNameSegments(testCell: string): ListNameSegment[] {
  const hint = extractFileHintFromTestCell(testCell);
  const trimmedCell = testCell.trim();
  const summaryBeforeBacktickSplit = trimmedCell.match(/^`?([^`（]+)`?\s*（/);
  if (summaryBeforeBacktickSplit != null && !trimmedCell.includes(" / ")) {
    return [finishSegment(summaryBeforeBacktickSplit[1], false)];
  }
  if (trimmedCell.includes("、`")) {
    const inner =
      trimmedCell.startsWith("`") && trimmedCell.endsWith("`")
        ? trimmedCell.slice(1, -1)
        : trimmedCell;
    return inner
      .split("、`")
      .map((part, index, parts) =>
        finishSegment(
          index < parts.length - 1 ? `${part}\`` : part,
          /^duplicate\s+/i.test(part),
        ),
      )
      .filter((segment) => segment.name.length > 0);
  }
  const singleBacktick = trimmedCell.match(/^`([^`]+)`$/);
  if (singleBacktick != null) {
    return [finishSegment(singleBacktick[1], false)];
  }
  const blockRow = trimmedCell.match(/^`([^`]+)`\s*ブロック\s*$/);
  if (blockRow != null) {
    return [finishSegment(blockRow[1], false)];
  }
  const nestedDescribeIt = trimmedCell.match(/`([^`]+)`\s*の\s*`([^`]+)`/);
  if (nestedDescribeIt != null && !trimmedCell.includes(" / ")) {
    return [
      {
        name: stripBackticks(nestedDescribeIt[2]).trim(),
        nestedDescribe: stripBackticks(nestedDescribeIt[1]).trim(),
        duplicateScope: false,
        optional: false,
      },
    ];
  }
  const gaDescribe = trimmedCell.match(/^`([^`]+)`\s*が/);
  if (gaDescribe != null && !trimmedCell.includes(" / ")) {
    return [finishSegment(gaDescribe[1], false)];
  }
  let raw = testCell;
  const summaryHead = raw.match(/^`?([^`（]+)`?\s*（/);
  if (summaryHead != null && !raw.includes(" / ")) {
    return [finishSegment(summaryHead[1], false)];
  }
  raw = raw.replace(/（`[^`]+`）/g, "").replace(/（[^）]+）/g, "");
  raw = stripBackticks(raw);
  if (raw.includes("など")) {
    const idx = raw.indexOf("など");
    raw = raw.slice(0, idx).trim();
  }
  const wildcardParts: string[] = [];
  if (raw.includes("_*")) {
    const segments = raw.split(/\s+と\s+/);
    for (const seg of segments) {
      const s = seg.trim();
      if (s.endsWith("_*")) wildcardParts.push(s.slice(0, -1));
      else if (s.length > 0) wildcardParts.push(s);
    }
    return wildcardParts.map((name) => finishSegment(name, false));
  }
  if (raw.includes("、") && raw.includes("`") && !raw.includes("および")) {
    const backtickParts = raw
      .split(/、(?=`)/)
      .map((p) => finishSegment(p, /^duplicate\s+/i.test(p)))
      .filter((segment) => segment.name.length > 0);
    if (backtickParts.length > 1) return backtickParts;
  }
  if (raw.includes("、") && !raw.includes("および")) {
    const parts = raw.split("、").filter((p) => p.trim().length > 0 && p.trim() !== "など");
    if (parts.length > 1) {
      return parts.map((p) => finishSegment(p, /^duplicate\s+/i.test(p)));
    }
  }
  if (raw.includes(" / ")) {
    return raw
      .split(" / ")
      .map((p) => finishSegment(p, /^duplicate\s+/i.test(p)))
      .filter((segment) => segment.name.length > 0 && segment.name !== "など");
  }
  if (hint == null && raw.includes(" と ")) {
    return raw
      .split(/\s+と\s+/)
      .map((p) => finishSegment(p, false))
      .filter((segment) => segment.name.length > 0 && !segment.name.includes("受け口"));
  }
  const one = normalizeListSegment(raw);
  return one.length > 0 ? [finishSegment(raw, /^duplicate\s+/i.test(raw))] : [];
}

function parseTestNamesFromCell(testCell: string): string[] {
  return parseListNameSegments(testCell).map((segment) => segment.name);
}

function listAllTestFileRels(root: string): string[] {
  const files: string[] = [];
  const walk = (dir: string) => {
    const abs = join(root, dir);
    if (!existsSync(abs)) return;
    for (const entry of readdirSync(abs, { withFileTypes: true })) {
      const rel = `${dir}/${entry.name}`.replace(/\\/g, "/");
      if (entry.isDirectory()) {
        if (entry.name === "node_modules" || entry.name === "target") continue;
        walk(rel);
        continue;
      }
      if (TEST_FILE_PATTERN.test(entry.name)) files.push(rel);
    }
  };
  for (const scan of SCAN_TEST_ROOTS) walk(scan);
  return files;
}

const allTestFilesCache = new Map<string, string[]>();

type BindingLookupOptions = {
  duplicateScope?: boolean;
  nestedDescribe?: string | null;
};

function bindingsForNestedDescribeIt(
  root: string,
  rel: string,
  describeTitle: string,
  itName: string,
): TestBinding[] {
  const analysis = getJsAnalysis(root, rel);
  for (const block of analysis.describeBlocks) {
    if (!vitestNameMatches(describeTitle, block.title)) continue;
    for (const testName of block.tests) {
      if (vitestNameMatches(itName, testName)) {
        return [{ rel, testName }];
      }
    }
  }
  return [];
}

function bindingsForListNameInFile(
  root: string,
  rel: string,
  listName: string,
  explicitItRows: Set<string>,
  options: BindingLookupOptions = {},
): TestBinding[] {
  if (options.nestedDescribe != null && options.nestedDescribe.length > 0) {
  const nested = bindingsForNestedDescribeIt(
      root,
      rel,
      options.nestedDescribe,
      listName,
    );
    if (nested.length > 0) return nested;
  }

  const resolvedName = LIST_SEGMENT_ALIASES[listName] ?? listName;
  const analysis = getJsAnalysis(root, rel);
  const source = readFileSync(join(root, rel), "utf8");
  const disambigParen = resolvedName.match(/\(([^)]+)\)\s*$/);
  const nameForMatch =
    disambigParen != null
      ? resolvedName.slice(0, disambigParen.index).trim()
      : resolvedName;
  const bindings: TestBinding[] = [];
  let expandedFromDescribe = false;
  for (const { name } of analysis.testOccurrences) {
    if (/\([^)]+\)\s*$/.test(resolvedName) && name !== resolvedName && name !== nameForMatch) {
      continue;
    }
    if (vitestNameMatches(resolvedName, name) || vitestNameMatches(nameForMatch, name)) {
      bindings.push({ rel, testName: name });
    }
  }
  for (const { title } of analysis.eachTitleOccurrences) {
    if (
      vitestNameMatches(resolvedName, title) ||
      (title.includes("%s") && resolvedName.startsWith(title.split("%s")[0]))
    ) {
      bindings.push({ rel, testName: resolvedName });
    }
  }
  for (const block of analysis.describeBlocks) {
    if (!vitestNameMatches(resolvedName, block.title)) continue;
    const conflict = block.tests.some((t) => explicitItRows.has(`${rel}\0${t}`));
    if (conflict) continue;
    if (block.tests.length === 0) {
      const lineBindings = bindingsFromDescribeTitleInSource(rel, resolvedName, source);
      if (lineBindings.length > 0) {
        expandedFromDescribe = true;
        bindings.push(...lineBindings);
      }
      continue;
    }
    expandedFromDescribe = true;
    for (const t of block.tests) bindings.push({ rel, testName: t });
  }
  if (bindings.length === 0 && listNameMatchesDynamicItSource(resolvedName, source)) {
    bindings.push({ rel, testName: resolvedName });
  }
  if (
    bindings.length === 0 &&
    (source.includes(`name: "${resolvedName}"`) ||
      source.includes(`name: \`${resolvedName}\``))
  ) {
    bindings.push({ rel, testName: resolvedName });
  }
  if (bindings.length === 0) {
    const fromLines = bindingsFromDescribeTitleInSource(rel, resolvedName, source);
    if (fromLines.length > 0) {
      expandedFromDescribe = true;
      bindings.push(...fromLines);
    }
  }
  const templateItForName = new RegExp(
    `it\\s*\\(\\s*\`${escapeRegExp(resolvedName)}[ \\$\`]`,
  ).test(source);
  if (templateItForName) {
    const exactName = bindings.filter((b) => b.testName === resolvedName);
    if (exactName.length > 0) return exactName;
    return [{ rel, testName: resolvedName }];
  }
  if (bindings.length > 1 && !expandedFromDescribe) {
    if (options.duplicateScope) {
      const duplicateBindings = bindings.filter((binding) =>
        analysis.describeBlocks.some(
          (block) =>
            block.tests.includes(binding.testName) &&
            /categoriesAfterDuplicate|outlineAfterDuplicate/i.test(block.title),
        ),
      );
      if (duplicateBindings.length === 1) return duplicateBindings;
      if (duplicateBindings.length > 1) {
        const categoryDup = duplicateBindings.filter((binding) =>
          analysis.describeBlocks.some(
            (block) =>
              block.tests.includes(binding.testName) &&
              block.title === "categoriesAfterDuplicate",
          ),
        );
        if (categoryDup.length > 0) return categoryDup;
      }
    }
    const exact = bindings.filter((b) => b.testName === resolvedName);
    if (exact.length > 0) return exact;
    const wantParen = resolvedName.match(/\(([^)]+)\)\s*$/);
    if (wantParen != null) {
      const tag = wantParen[1].toLowerCase();
      const baseName = resolvedName.slice(0, wantParen.index).trim();
      const byDescribe = bindings.filter((b) => {
        if (b.testName !== baseName) return false;
        return analysis.describeBlocks.some(
          (block) =>
            block.tests.includes(b.testName) &&
            block.title.toLowerCase().includes(tag),
        );
      });
      if (byDescribe.length > 0) return byDescribe;
    }
    const prefixFamily = bindings.filter(
      (binding) =>
        binding.testName === resolvedName ||
        binding.testName.startsWith(`${resolvedName} `),
    );
    if (prefixFamily.length > 0) return prefixFamily;
    return [];
  }
  return bindings;
}

function findBindingsForListName(
  root: string,
  listName: string,
  preferRel: string,
  explicitItRows: Set<string>,
  options: BindingLookupOptions = {},
): TestBinding[] {
  const preferJs = preferRel.endsWith(".rs") ? "" : preferRel;
  const local =
    preferJs.length > 0
      ? bindingsForListNameInFile(root, preferJs, listName, explicitItRows, options)
      : [];
  if (local.length > 0) return local;
  const allFiles = allTestFilesCache.get(root) ?? listAllTestFileRels(root);
  allTestFilesCache.set(root, allFiles);
  const global = new Map<string, TestBinding>();
  for (const rel of allFiles) {
    if (rel === preferRel) continue;
    for (const binding of bindingsForListNameInFile(
      root,
      rel,
      listName,
      explicitItRows,
      options,
    )) {
      global.set(`${binding.rel}\0${binding.testName}`, binding);
    }
  }
  if (global.size === 1) return [...global.values()];
  const globalBindings = [...global.values()];
  if (global.size > 1 && preferJs.length > 0) {
    const preferHits = globalBindings.filter((b) => b.rel === preferJs);
    if (preferHits.length > 0) return preferHits;
  }
  if (global.size > 1) {
    const rels = new Set(globalBindings.map((b) => b.rel));
    if (rels.size === 1) return globalBindings;
    return [];
  }
  return [];
}

export type TestBinding = {
  rel: string;
  testName: string;
};

function skipListFileToken(fileCell: string): string {
  const norm = stripBackticks(fileCell).split("（")[0].trim();
  if (norm === "同上" || norm.length === 0) return "";
  const base = norm.split("/").pop() ?? norm;
  return base;
}

function skipTestCellMatchesSkip(primaryCell: string, skipTest: string): boolean {
  const skipBare = stripBackticks(skipTest);
  const primaryBare = stripBackticks(primaryCell);
  if (primaryBare === skipBare) return true;
  if (skipBare === "同上" && primaryBare === "同上") return true;

  const parsedNames = parseTestNamesFromCell(primaryCell);
  if (parsedNames.length === 1 && parsedNames[0] === skipBare) return true;

  if (primaryBare.includes(" / ")) {
    const segments = primaryBare
      .replace(/（[^）]*）/g, "")
      .split(" / ")
      .map((p) => stripBackticks(p).trim());
    if (segments.some((seg) => seg === skipBare)) return true;
    if (skipBare.includes(" / ")) {
      const skipSegments = skipBare.split(" / ").map((p) => p.trim());
      if (
        skipSegments.length > 1 &&
        skipSegments.every((seg) => segments.includes(seg))
      ) {
        return true;
      }
    }
  }

  if (skipBare.length > 0 && primaryBare.includes(skipBare)) {
    const idx = primaryBare.indexOf(skipBare);
    const before = idx > 0 ? primaryBare[idx - 1] : "";
    const after =
      idx + skipBare.length < primaryBare.length
        ? primaryBare[idx + skipBare.length]
        : "";
    const boundaryBefore =
      before === "" || before === " " || before === "、" || before === "/";
    const boundaryAfter =
      after === "" ||
      after === " " ||
      after === "、" ||
      after === "/" ||
      after === "（" ||
      after === "(";
    if (boundaryBefore && boundaryAfter) return true;
  }

  return false;
}

function skipRowMatches(row: AutoListRow, skip: SkipRow): boolean {
  const skipFile = skip.file.trim();
  if (skipFile.length > 0) {
    const rowToken = skipListFileToken(row.fileCell);
    if (rowToken !== skipFile && !row.fileCell.includes(skipFile)) {
      const rustMod = row.rustModule.trim();
      if (rustMod.length === 0 || rustMod !== skipFile) {
        return false;
      }
    }
  }
  const textCells =
    row.tableKind === "rust"
      ? [row.fileCell, row.testCell]
      : [row.testCell];
  return textCells.some((cell) => skipTestCellMatchesSkip(cell, skip.test));
}

function isRowSkipped(row: AutoListRow): boolean {
  return AUTO_LIST_ROW_SKIPS.some((skip) => skipRowMatches(row, skip));
}


function annotationIdsFromTemplateItLine(
  lines: string[],
  testName: string,
): Set<string> | null {
  for (let i = 0; i < lines.length; i++) {
    if (!lineDeclaresTestTitle(lines[i], testName)) continue;
    for (let j = i - 1; j >= Math.max(0, i - 8); j--) {
      const featureMatch = lines[j].match(/^\s*\/\/\s*feature:\s*(.+?)\s*$/);
      if (featureMatch != null) {
        return new Set(
          featureMatch[1]
            .split(",")
            .map((id) => id.trim())
            .filter((id) => id.length > 0),
        );
      }
      if (/^\s*(?:it|test|fn|describe)\b/.test(lines[j]) && !/^\s*\/\//.test(lines[j])) {
        break;
      }
    }
  }
  return null;
}

function annotationIdsFromTableCaseName(
  lines: string[],
  testName: string,
): Set<string> | null {
  const hasName =
    lines.some((line) => line.includes(`name: "${testName}"`)) ||
    lines.some((line) => line.includes(`name: \`${testName}\``));
  if (!hasName) return null;
  let nameLine = -1;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line.includes(`name: "${testName}"`) || line.includes(`name: \`${testName}\``)) {
      nameLine = i;
      break;
    }
  }
  if (nameLine < 0) return null;
  const eachLineIndexes: number[] = [];
  for (let i = 0; i < lines.length; i++) {
    if (/^\s*it\.each\b/.test(lines[i]) || /\bit\.each\s*\(/.test(lines[i])) {
      eachLineIndexes.push(i);
    }
  }
  let nearestEach = -1;
  let nearestDistance = Number.POSITIVE_INFINITY;
  for (const eachIndex of eachLineIndexes) {
    const distance = eachIndex >= nameLine ? eachIndex - nameLine : nameLine - eachIndex;
    if (distance < nearestDistance) {
      nearestDistance = distance;
      nearestEach = eachIndex;
    }
  }
  if (nearestEach < 0) return null;
  for (let j = nearestEach - 1; j >= Math.max(0, nearestEach - 12); j--) {
    const featureMatch = lines[j].match(/^\s*\/\/\s*feature:\s*(.+?)\s*$/);
    if (featureMatch != null) {
      return new Set(
        featureMatch[1]
          .split(",")
          .map((id) => id.trim())
          .filter((id) => id.length > 0),
      );
    }
    if (/^\s*(?:it|test|describe)\b/.test(lines[j]) && !/^\s*\/\//.test(lines[j])) {
      break;
    }
  }
  return null;
}

function annotationIdsFromDynamicItLines(
  lines: string[],
  listName: string,
): Set<string> | null {
  for (let i = 0; i < lines.length; i++) {
    const itMatch = lines[i].match(/it\s*\(\s*`([^`]*)\$\{/);
    if (itMatch == null) continue;
    const prefix = itMatch[1];
    if (prefix.length === 0 || !listName.startsWith(prefix)) continue;
    for (let j = i - 1; j >= Math.max(0, i - 8); j--) {
      const featureMatch = lines[j].match(/^\s*\/\/\s*feature:\s*(.+?)\s*$/);
      if (featureMatch == null) continue;
      return new Set(
        featureMatch[1]
          .split(",")
          .map((id) => id.trim())
          .filter((id) => id.length > 0),
      );
    }
  }
  return null;
}

function lineDeclaresTestTitle(line: string, testName: string): boolean {
  return (
    line.includes(`it("${testName}"`) ||
    line.includes(`it(\`${testName}`) ||
    line.includes(`test("${testName}"`) ||
    line.includes(`test(\`${testName}`) ||
    (/\bfn\s+/.test(line) && line.includes(`fn ${testName}(`))
  );
}

function testHasFeatureAnnotationLine(
  root: string,
  rel: string,
  testName: string,
  annotationIndex?: Map<string, Map<string, Set<string>>>,
): boolean {
  const index = annotationIndex ?? buildAnnotationIndex(root);
  if (annotationIdsForSite(root, rel, testName, index).size > 0) return true;
  const lines = readFileSync(join(root, rel), "utf8").split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!lineDeclaresTestTitle(line, testName)) continue;
    for (let j = i - 1; j >= Math.max(0, i - 8); j--) {
      if (/^\s*\/\/\s*feature:\s*/.test(lines[j])) return true;
      if (/^\s*(?:it|test|fn|describe)\b/.test(lines[j])) break;
    }
  }
  const source = readFileSync(join(root, rel), "utf8");
  const sourceLines = source.split(/\r?\n/);
  if (annotationIdsFromTableCaseName(sourceLines, testName) != null) return true;
  if (!listNameMatchesDynamicItSource(testName, source)) return false;
  return annotationIdsFromDynamicItLines(sourceLines, testName) != null;
}

function annotationIdsForSite(
  root: string,
  rel: string,
  testName: string,
  annotationIndexByRel: Map<string, Map<string, Set<string>>>,
): Set<string> {
  const lines = readFileSync(join(root, rel), "utf8").split(/\r?\n/);
  const fromTemplateIt = annotationIdsFromTemplateItLine(lines, testName);
  if (fromTemplateIt != null && fromTemplateIt.size > 0) return fromTemplateIt;
  const perFile = annotationIndexByRel.get(rel);
  if (perFile != null) {
    const direct = perFile.get(testName);
    if (direct != null && direct.size > 0) return direct;
    for (const [key, ids] of perFile) {
      if (key.startsWith("each:")) {
        const prefix = key.slice(5);
        if (prefix.length > 0 && testName.startsWith(prefix)) return ids;
        continue;
      }
      if (key.includes("%s")) {
        const prefix = key.split("%s")[0];
        if (
          prefix.length > 0 &&
          testName.startsWith(prefix) &&
          testName.length > prefix.length
        ) {
          return ids;
        }
      }
    }
  }
  const fromDynamic = annotationIdsFromDynamicItLines(lines, testName);
  if (fromDynamic != null && fromDynamic.size > 0) return fromDynamic;
  const fromTableCase = annotationIdsFromTableCaseName(lines, testName);
  if (fromTableCase != null && fromTableCase.size > 0) return fromTableCase;
  return new Set();
}

const annotationIndexCache = new Map<string, Map<string, Set<string>>>();

function buildAnnotationIndex(
  root: string,
): Map<string, Map<string, Set<string>>> {
  const cached = annotationIndexCache.get(root);
  if (cached != null) return cached;
  const { annotationSites } = collectFeatureAnnotationSites(root);
  const index = new Map<string, Map<string, Set<string>>>();
  const jsAnalysisByRel = new Map<string, JsAnalysisEntry>();
  const getAnalysis = (rel: string) => {
    let a = jsAnalysisByRel.get(rel);
    if (a == null) {
      a = getJsAnalysis(root, rel);
      jsAnalysisByRel.set(rel, a);
    }
    return a;
  };
  for (const site of annotationSites) {
    const lines = readFileSync(join(root, site.rel), "utf8").split(/\r?\n/);
    const testName = readTestNameAfterFeatureAnnotation(lines, site.line - 1);
    if (testName == null) continue;
    if (!index.has(site.rel)) index.set(site.rel, new Map());
    const perFile = index.get(site.rel)!;
    const idSet = new Set(site.ids);
    if (testName === "(each)") {
      const analysis = getAnalysis(site.rel);
      for (const { title } of analysis.eachTitleOccurrences) {
        if (title.includes("%s")) {
          const prefix = title.split("%s")[0];
          const bucket = perFile.get(`each:${prefix}`) ?? new Set<string>();
          for (const id of idSet) bucket.add(id);
          perFile.set(`each:${prefix}`, bucket);
        } else {
          const bucket = perFile.get(title) ?? new Set<string>();
          for (const id of idSet) bucket.add(id);
          perFile.set(title, bucket);
        }
      }
      continue;
    }
    const bucket = perFile.get(testName) ?? new Set<string>();
    for (const id of idSet) bucket.add(id);
    perFile.set(testName, bucket);
  }
  annotationIndexCache.set(root, index);
  return index;
}

function findRustFnsByPrefix(root: string, rel: string, prefix: string): string[] {
  const lines = stripRustComments(readFileSync(join(root, rel), "utf8")).split("\n");
  const names: string[] = [];
  const re = new RegExp(`^\\s*fn\\s+(${escapeRegExp(prefix)}\\w*)\\s*\\(`);
  for (const line of lines) {
    const m = line.match(re);
    if (m) names.push(m[1]);
  }
  return names;
}

function listNameMatchesDynamicItSource(listName: string, source: string): boolean {
  if (source.includes(`it("${listName}"`) || source.includes(`test("${listName}"`)) {
    return true;
  }
  if (
    new RegExp(
      `it\\s*\\(\\s*\`${escapeRegExp(listName)}[ \\$\`]`,
    ).test(source)
  ) {
    return true;
  }
  const re = /it\s*\(\s*`([^`]*)\$\{/g;
  for (const match of source.matchAll(re)) {
    const prefix = match[1];
    if (prefix.length > 0 && listName.startsWith(prefix)) return true;
    if (prefix.startsWith(listName)) return true;
  }
  return false;
}

function bindingLookupName(segment: ListNameSegment): string {
  let name = segment.name;
  if (segment.duplicateScope) {
    name = name.replace(/^duplicate\s+/i, "").trim();
  }
  return LIST_SEGMENT_ALIASES[name] ?? name;
}

function bindingsAnnotatedForRowIds(
  root: string,
  bindings: TestBinding[],
  featureIds: string[],
  annotationIndex: Map<string, Map<string, Set<string>>>,
): TestBinding[] {
  return bindings.filter((binding) => {
    const ids = annotationIdsForSite(
      root,
      binding.rel,
      binding.testName,
      annotationIndex,
    );
    return featureIds.every((id) => ids.has(id));
  });
}

function matchVitestRow(
  root: string,
  row: AutoListRow,
  explicitItRows: Set<string>,
  annotationIndex: Map<string, Map<string, Set<string>>>,
): TestBinding[] | null {
  const fileRel = resolveVitestFileRel(root, row.fileCell);
  if (fileRel == null) return null;
  const segments = parseListNameSegments(row.testCell);
  if (segments.length === 0) return null;
  const bindings: TestBinding[] = [];
  let resolvedAnyRequired = false;

  for (const segment of segments) {
    if (segment.name.endsWith("_*")) continue;
    const options: BindingLookupOptions = {
      duplicateScope: segment.duplicateScope,
      nestedDescribe: segment.nestedDescribe,
    };
    const lookupName = bindingLookupName(segment);
    const found: TestBinding[] =
      fileRel.endsWith(".rs") && rustFnExists(root, fileRel, lookupName)
        ? [{ rel: fileRel, testName: lookupName }]
        : findBindingsForListName(
            root,
            lookupName,
            fileRel,
            explicitItRows,
            options,
          );
    const annotated = bindingsAnnotatedForRowIds(
      root,
      found,
      row.featureIds,
      annotationIndex,
    );
    if (found.length === 0) {
      if (segment.optional || segments.length > 1) continue;
      return null;
    }
    if (annotated.length === 0) {
      if (
        segment.optional ||
        segment.duplicateScope ||
        lookupName in LIST_SEGMENT_ALIASES
      ) {
        continue;
      }
      if (found.length === 0) {
        if (segments.length > 1) continue;
        return null;
      }
      const fromDescribeExpansion = found.every((binding) => {
        const analysis = getJsAnalysis(root, binding.rel);
        return analysis.describeBlocks.some(
          (block) =>
            vitestNameMatches(lookupName, block.title) &&
            block.tests.includes(binding.testName),
        );
      });
      const fromTemplatePrefix =
        found.length > 1 &&
        new Set(found.map((binding) => binding.rel)).size === 1 &&
        found.every((binding) => vitestNameMatches(lookupName, binding.testName));
      const relForFound = found[0]?.rel ?? "";
      const sourceForFound =
        relForFound.length > 0
          ? readFileSync(join(root, relForFound), "utf8")
          : "";
      const fromDynamicTemplate =
        found.length > 0 &&
        relForFound.length > 0 &&
        found.every(
          (binding) =>
            binding.rel === relForFound && binding.testName === lookupName,
        ) &&
        new RegExp(
          `it\\s*\\(\\s*\`${escapeRegExp(lookupName)}[ \\$\`]`,
        ).test(sourceForFound);
      if (
        segments.length === 1 ||
        fromDescribeExpansion ||
        fromTemplatePrefix ||
        fromDynamicTemplate
      ) {
        resolvedAnyRequired = true;
        bindings.push(...found);
      }
      continue;
    }
    if (!segment.optional) resolvedAnyRequired = true;
    bindings.push(...annotated);
  }

  return resolvedAnyRequired && bindings.length > 0 ? bindings : null;
}

function matchRustRow(
  root: string,
  row: AutoListRow,
  annotationIndex: Map<string, Map<string, Set<string>>>,
  moduleOverride?: string,
): TestBinding[] | null {
  const rustCell = row.fileCell;
  const fileHint = extractFileHintFromTestCell(rustCell);
  const names = parseTestNamesFromCell(rustCell);
  const bindings: TestBinding[] = [];
  let moduleRel: string | null = null;
  if (rustCell.includes("::")) {
    const fnPart = stripBackticks(rustCell).split("::").pop()!;
    const mod = stripBackticks(rustCell).split("::")[0];
    moduleRel = rustModuleToFile(mod);
    if (
      moduleRel.length > 0 &&
      existsSync(join(root, moduleRel)) &&
      rustFnExists(root, moduleRel, fnPart)
    ) {
      return [{ rel: moduleRel, testName: fnPart }];
    }
  }
  const moduleStem = moduleOverride ?? stripBackticks(rustCell);
  if (moduleRel == null && moduleOverride != null && moduleOverride.length > 0) {
    const candidate = `src-tauri/src/${moduleOverride}.rs`;
    if (existsSync(join(root, candidate))) moduleRel = candidate;
  }
  if (moduleRel == null && rustCell.includes("::")) {
    const mod = stripBackticks(rustCell).split("::")[0];
    const candidate = `src-tauri/src/${mod}.rs`;
    if (existsSync(join(root, candidate))) moduleRel = candidate;
  }
  if (
    moduleRel == null &&
    !moduleStem.includes(".") &&
    rustCell !== "同上" &&
    !moduleStem.includes(" ") &&
    !moduleStem.includes("/") &&
    names.length === 1 &&
    names[0] === moduleStem
  ) {
    const candidate = `src-tauri/src/${moduleStem}.rs`;
    if (existsSync(join(root, candidate))) moduleRel = candidate;
  }

  const rustFiles = rustSourceFiles(root);

  for (const rawName of names) {
    const wildcardFromCell =
      rustCell.includes(`${rawName}*`) || rawName === "listener_ready";
    if (wildcardFromCell || rawName.endsWith("_*")) {
      const prefix =
        rawName === "listener_ready"
          ? "listener_ready_"
          : rawName.endsWith("_*")
            ? rawName.slice(0, -1)
            : rawName;
      const hintFile =
        fileHint != null
          ? rustFiles.find((f) => f.includes(fileHint.replace(/`/g, "")))
          : moduleRel;
      if (hintFile == null) return null;
      const fns = findRustFnsByPrefix(root, hintFile, prefix.replace(/\*$/, ""));
      for (const fn of fns) bindings.push({ rel: hintFile, testName: fn });
      continue;
    }
    const fnName = stripBackticks(rawName).replace(/^`|`$/g, "");
    const candidates: string[] = [];
    if (fileHint != null) {
      const hint = fileHint.replace(/`/g, "");
      for (const rel of rustFiles) {
        if (rel.includes(hint) && rustFnExists(root, rel, fnName)) candidates.push(rel);
      }
    } else if (moduleRel != null && rustFnExists(root, moduleRel, fnName)) {
      candidates.push(moduleRel);
    } else {
      for (const rel of rustFiles) {
        if (rustFnExists(root, rel, fnName)) candidates.push(rel);
      }
    }
    if (candidates.length === 0) return null;
    let chosen = candidates[0];
    if (candidates.length > 1) {
      const filtered = candidates.filter((rel) => {
        const ids = annotationIdsForSite(root, rel, fnName, annotationIndex);
        return row.featureIds.every((id) => ids.has(id));
      });
      if (filtered.length === 1) chosen = filtered[0];
      else if (filtered.length > 1) chosen = filtered[0];
      else return null;
    }
    bindings.push({ rel: chosen, testName: fnName });
  }
  return bindings.length > 0 ? bindings : null;
}

function clearAutoListMatchCachesForRoot(root: string): void {
  const rootPrefix = `${root}/`;
  annotationIndexCache.delete(root);
  allTestFilesCache.delete(root);
  rustFilesCache.delete(root);
  for (const key of [...jsAnalysisCache.keys()]) {
    if (key.startsWith(rootPrefix)) jsAnalysisCache.delete(key);
  }
}

export function collectAutoListMatchedRowAnnotationErrors(
  root: string,
  options: { leftoverListIds?: ReadonlySet<string> } = {},
): string[] {
  clearAutoListMatchCachesForRoot(root);
  const testSpecText = readFileSync(join(root, "docs/test-spec.md"), "utf8");
  const rows = parseAutoTestListRows(testSpecText);
  const errors: string[] = [];
  const annotationIndex = buildAnnotationIndex(root);

  const explicitItRows = new Set<string>();
  for (const row of rows) {
    if (row.tableKind !== "vitest") continue;
    const segments = parseListNameSegments(row.testCell);
    if (segments.length !== 1 || segments[0]?.optional) continue;
    const fileRel = resolveVitestFileRel(root, row.fileCell);
    if (fileRel == null || fileRel.endsWith(".rs")) continue;
    const analysis = getJsAnalysis(root, fileRel);
  if (analysis.describeBlocks.some((block) => block.title === segments[0].name)) {
      continue;
    }
    explicitItRows.add(`${fileRel}\0${segments[0].name}`);
  }

  const leftoverListIds = options.leftoverListIds;
  for (const row of rows) {
    if (isRowSkipped(row)) continue;
    if (
      leftoverListIds != null &&
      row.featureIds.length > 0 &&
      row.featureIds.every((id) => leftoverListIds.has(id))
    ) {
      continue;
    }
    const bindings =
      row.tableKind === "vitest"
        ? matchVitestRow(root, row, explicitItRows, annotationIndex)
        : matchRustRow(root, row, annotationIndex, row.rustModule);
    if (bindings == null || bindings.length === 0) {
      errors.push(
        `自動テスト一覧 ${row.lineNumber} 行目が照合できず、取りこぼし例外表にも無い（${stripBackticks(row.fileCell)} / ${stripBackticks(row.testCell).slice(0, 60)}）`,
      );
      continue;
    }
    for (const binding of bindings) {
      const ids = annotationIdsForSite(
        root,
        binding.rel,
        binding.testName,
        annotationIndex,
      );
      if (!testHasFeatureAnnotationLine(root, binding.rel, binding.testName, annotationIndex)) {
        for (const req of row.featureIds) {
          errors.push(
            `自動テスト一覧で照合した ${binding.rel} の試験「${binding.testName}」に機能 ID ${req} が // feature: に無い`,
          );
        }
        continue;
      }
      for (const req of row.featureIds) {
        if (!ids.has(req)) {
          errors.push(
            `自動テスト一覧で照合した ${binding.rel} の試験「${binding.testName}」に機能 ID ${req} が // feature: に無い`,
          );
        }
      }
    }
  }

  return errors;
}


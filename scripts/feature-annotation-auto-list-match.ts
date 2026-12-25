/**
 * docs/test-spec.md 自動テスト一覧の照合できた行と // feature: 注釈の整合（一時検査）。
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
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
  { file: "taskFields.test.ts", test: "定義なし・五型・拒否・1キー更新・複製" },
  { file: "fieldDefinitionEdit.test.ts", test: "キー採番・削除で値落下・候補の揃えと型変更・閉じる検証" },
  { file: "fieldExtensionMerge.test.ts", test: "合成キーと拡張同士の衝突" },
  { file: "fieldExtensionEdit.test.ts", test: "新規拡張の検証通過・プラグイン ID 拒否・項目 ID の反映" },
  { file: "scheduleSemantics.test.ts", test: "`fieldValues on outline-only tasks`" },
  { file: "taskTodos.test.ts", test: "`floors fractional progress`" },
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
  { file: "scripts/how-to-citations.test.mjs", test: "duplicate manual headings use github-slugger -1 suffix" },
  { file: "tasks.test.ts", test: "categoriesAfterTaskEdit colorId" },
  { file: "assigneeIds.test.ts", test: "maps null, string, and array" },
  { file: "rows.test.ts", test: "taskMatchesFilter assignee" },
  { file: "taskColorId.test.ts", test: "applyTaskColorId" },
  { file: "baselineDiffsConnections.test.ts", test: "classifies screen-only removal as 画面のみ" },
  { file: "baselineDiffsBubbles.test.ts", test: "mergeBaselineBubbles の両側削除・画面のみ追加・衝突" },
  { file: "speechBubbleValidate.test.ts", test: "validateBubbles（参照切れ・重複 id・幅）" },
  { file: "bubbleScheduleDiff.test.ts", test: "appendBubbleScheduleDiff の追加・変更・削除" },
  { file: "scheduleFilterPersistence.test.ts", test: "collapsedBubbleIds persistence ブロック" },
  {
    file: "regression/AddSpeechBubbleTargetsScrolled.dom.test.tsx",
    test: "addSpeechBubble_sidebarRow_scrolledSetsLiteralAttach",
  },
  {
    file: "AddSpeechBubbleTargets.dom.test.tsx",
    test: "addSpeechBubble_sidebarRow_setsTargetAndOneUndo",
  },
  {
    file: "useMcpScreenBridge.dom.test.tsx",
    test: "listen の解決前に unmount すると",
  },
  {
    file: "explainOverlayLayout.test.ts",
    test: "buildExplanationOverlayGeometry_clipsTaskBarToDate",
  },
  {
    file: "explainOverlayPatterns.test.ts",
    test: "parseExplanationPatterns_acceptsValidPattern",
  },
  {
    file: "scheduleDiff.test.ts",
    test: "formatScheduleDiff fieldValues の shows changed field values",
  },
  { file: "screenContext.test.ts", test: "field catalog in MCP payloads" },
  { file: "screenContext.test.ts", test: "color catalog in MCP payloads" },
  {
    file: "screenContext.test.ts",
    test: "current_schedule JSON shape の has no top-level fields",
  },
  {
    file: "scheduleDiff.test.ts",
    test: "formatScheduleDiff outline storage（shows todo list changes",
  },
  {
    file: "baselineMergeReview.test.ts",
    test: "buildBaselineMergeReview outline storage（shows todo fields",
  },
  { file: "hierarchyCrud.test.ts", test: "appendLegacyHeadingFromToolbar" },
  { file: "outlineCrud.test.ts", test: "appendOutlineHeadingAtLevel three and four levels" },
  {
    file: "App.dom.test.tsx",
    test: "TC-SET-08m: hides 項目を編集 when workspace statuses are absent",
  },
  {
    file: "fileSaveFlow.dom.test.tsx",
    test: "discard on close deletes the recovery file",
  },
  { file: "scheduleWindowCloseIntent.test.ts", test: "isQuitEquivalentWindowClose" },
  {
    file: "window_session.rs",
    test: "applyOpenedFile bumps the timeline path epoch and zeros scroll",
  },
  {
    file: "autoUpdate.test.ts",
    test: "treats on as enabled、localStorage の読み書き",
  },
  {
    file: "storeDistribution.test.ts",
    test: "readStoreDistribution が Tauri で is_store_distribution を呼ぶ",
  },
  {
    file: "screenContext.test.ts",
    test: "mcpMembersForReadTools（設定ファイル読込成功",
  },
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
    `src/features/speech-bubble/${base}`,
    `src/features/speech-bubble/feature-tests/${base}`,
    `src/features/speech-bubble/feature-tests/regression/${base.replace(/^regression\//, "")}`,
    `src/features/milestone/${base}`,
    `src/features/milestone/feature-tests/${base}`,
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
    const full = join(root, rel);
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
  "uses patch colorId": "uses patch colorId and copies source when patch omits colorId",
};

const SCAN_TEST_ROOTS = ["src", "scripts", "src-tauri"];
const TEST_FILE_PATTERN = /\.(test|spec)\.(tsx?|mts|mjs|cjs|js)$/;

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
  let part = segment.trim();
  part = part.replace(/^duplicate\s+/i, "");
  return stripBackticks(part).trim();
}

function parseTestNamesFromCell(testCell: string): string[] {
  const hint = extractFileHintFromTestCell(testCell);
  const singleBacktick = testCell.trim().match(/^`([^`]+)`$/);
  if (singleBacktick != null) {
    return [normalizeListSegment(singleBacktick[1])];
  }
  let raw = testCell;
  const summaryHead = raw.match(/^`?([^`（]+)`?\s*（/);
  if (summaryHead != null && !raw.includes(" / ")) {
    return [normalizeListSegment(summaryHead[1])];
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
    return wildcardParts;
  }
  if (raw.includes("、") && !raw.includes("および")) {
    const parts = raw
      .split("、")
      .map((p) => normalizeListSegment(p))
      .filter((p) => p.length > 0 && p !== "など");
    if (parts.length > 1) return parts;
  }
  if (raw.includes(" / ")) {
    return raw
      .split(" / ")
      .map((p) => normalizeListSegment(p))
      .filter((p) => p.length > 0 && p !== "など");
  }
  if (raw.includes("、`")) {
    return raw
      .split(/、(?=`)/)
      .map((p) => stripBackticks(p).trim())
      .filter((p) => p.length > 0);
  }
  if (hint == null && raw.includes(" と ")) {
    return raw
      .split(/\s+と\s+/)
      .map((p) => stripBackticks(p).trim())
      .filter((p) => p.length > 0 && !p.includes("受け口"));
  }
  const one = normalizeListSegment(raw);
  return one.length > 0 ? [one] : [];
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

function bindingsForListNameInFile(
  root: string,
  rel: string,
  listName: string,
  explicitItRows: Set<string>,
): TestBinding[] {
  const resolvedName = LIST_SEGMENT_ALIASES[listName] ?? listName;
  const analysis = getJsAnalysis(root, rel);
  const source = readFileSync(join(root, rel), "utf8");
  const disambigParen = resolvedName.match(/\(([^)]+)\)\s*$/);
  const nameForMatch =
    disambigParen != null
      ? resolvedName.slice(0, disambigParen.index).trim()
      : resolvedName;
  const bindings: TestBinding[] = [];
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
    for (const t of block.tests) bindings.push({ rel, testName: t });
  }
  if (bindings.length === 0 && listNameMatchesDynamicItSource(resolvedName, source)) {
    bindings.push({ rel, testName: resolvedName });
  }
  if (bindings.length > 1) {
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
    return [];
  }
  return bindings;
}

function findBindingsForListName(
  root: string,
  listName: string,
  preferRel: string,
  explicitItRows: Set<string>,
): TestBinding[] {
  const preferJs = preferRel.endsWith(".rs") ? "" : preferRel;
  const local =
    preferJs.length > 0
      ? bindingsForListNameInFile(root, preferJs, listName, explicitItRows)
      : [];
  if (local.length > 0) return local;
  const allFiles = allTestFilesCache.get(root) ?? listAllTestFileRels(root);
  allTestFilesCache.set(root, allFiles);
  const global = new Map<string, TestBinding>();
  for (const rel of allFiles) {
    if (rel === preferRel) continue;
    for (const binding of bindingsForListNameInFile(root, rel, listName, explicitItRows)) {
      global.set(`${binding.rel}\0${binding.testName}`, binding);
    }
  }
  if (global.size === 1) return [...global.values()];
  if (global.size > 1 && preferJs.length > 0) {
    const preferHits = [...global.values()].filter((b) => b.rel === preferJs);
    if (preferHits.length > 0) return preferHits;
  }
  if (global.size > 1) return [];
  return [];
}

export type TestBinding = {
  rel: string;
  testName: string;
};

function skipRowMatches(row: AutoListRow, skip: SkipRow): boolean {
  const primaryCell = row.tableKind === "rust" ? row.fileCell : row.testCell;
  const fileNorm = stripBackticks(row.fileCell).split("（")[0].trim();
  const skipFile = skip.file.trim();
  if (
    skipFile.length > 0 &&
    !fileNorm.includes(skipFile) &&
    !row.fileCell.includes(skipFile) &&
    !primaryCell.includes(skipFile)
  ) {
    return false;
  }
  const names = parseTestNamesFromCell(primaryCell);
  const testJoined = primaryCell;
  if (names.some((n) => skip.test.includes(n) || n.includes(skip.test))) return true;
  if (skip.test.includes(testJoined.slice(0, 20))) return true;
  return stripBackticks(primaryCell).includes(skip.test.replace(/`/g, ""));
}

function isRowSkipped(row: AutoListRow): boolean {
  const primaryCell = row.tableKind === "rust" ? row.fileCell : row.testCell;
  if (
    primaryCell.includes("など") ||
    row.fileCell.includes("など") ||
    row.testCell.includes("など")
  ) {
    return true;
  }
  if (parseTestNamesFromCell(primaryCell).length === 0 && primaryCell.length > 40) return true;
  return AUTO_LIST_ROW_SKIPS.some((skip) => skipRowMatches(row, skip));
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
    line.includes(`it(\`${testName}\``) ||
    line.includes(`test("${testName}"`) ||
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
  if (!listNameMatchesDynamicItSource(testName, source)) return false;
  return annotationIdsFromDynamicItLines(source.split(/\r?\n/), testName) != null;
}

function annotationIdsForSite(
  root: string,
  rel: string,
  testName: string,
  annotationIndexByRel: Map<string, Map<string, Set<string>>>,
): Set<string> {
  const perFile = annotationIndexByRel.get(rel);
  if (perFile != null) {
    const direct = perFile.get(testName);
    if (direct != null && direct.size > 0) return direct;
    for (const [key, ids] of perFile) {
      if (key.startsWith("each:") && testName.startsWith(key.slice(5))) return ids;
      if (key.includes("%s")) {
        const prefix = key.split("%s")[0];
        if (testName.startsWith(prefix) && testName.length > prefix.length) return ids;
      }
    }
  }
  const lines = readFileSync(join(root, rel), "utf8").split(/\r?\n/);
  const fromDynamic = annotationIdsFromDynamicItLines(lines, testName);
  if (fromDynamic != null && fromDynamic.size > 0) return fromDynamic;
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
  const re = /it\s*\(\s*`([^`]*)\$\{/g;
  for (const match of source.matchAll(re)) {
    const prefix = match[1];
    if (prefix.length > 0 && listName.startsWith(prefix)) return true;
  }
  return false;
}

function matchVitestRow(
  root: string,
  row: AutoListRow,
  explicitItRows: Set<string>,
  annotationIndex: Map<string, Map<string, Set<string>>>,
): TestBinding[] | null {
  const fileRel = resolveVitestFileRel(root, row.fileCell);
  if (fileRel == null) return null;
  if (fileRel.endsWith(".rs")) {
    const names = parseTestNamesFromCell(row.testCell);
    const bindings: TestBinding[] = [];
    for (const fnName of names) {
      if (rustFnExists(root, fileRel, fnName)) {
        bindings.push({ rel: fileRel, testName: fnName });
        continue;
      }
      const jsBindings = findBindingsForListName(
        root,
        fnName,
        fileRel,
        explicitItRows,
      );
      if (jsBindings.length === 0) return null;
      bindings.push(...jsBindings);
    }
    return bindings.length > 0 ? bindings : null;
  }
  const names = parseTestNamesFromCell(row.testCell);
  if (names.length === 0) return null;
  const bindings: TestBinding[] = [];

  for (const listName of names) {
    if (listName.endsWith("_*")) continue;
  const found = findBindingsForListName(root, listName, fileRel, explicitItRows);
    if (found.length === 0) return null;
    bindings.push(...found);
  }
  return bindings.length > 0 ? bindings : null;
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

function siteKey(rel: string, testName: string): string {
  return `${rel}\0${testName}`;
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

export function collectAutoListMatchedRowAnnotationErrors(root: string): string[] {
  clearAutoListMatchCachesForRoot(root);
  const testSpecText = readFileSync(join(root, "docs/test-spec.md"), "utf8");
  const rows = parseAutoTestListRows(testSpecText);
  const errors: string[] = [];
  const annotationIndex = buildAnnotationIndex(root);

  const explicitItRows = new Set<string>();
  for (const row of rows) {
    if (row.tableKind !== "vitest") continue;
    const names = parseTestNamesFromCell(row.testCell);
    const fileRel = resolveVitestFileRel(root, row.fileCell);
    if (fileRel == null) continue;
    for (const n of names) explicitItRows.add(`${fileRel}\0${n}`);
  }

  for (const row of rows) {
    if (isRowSkipped(row)) continue;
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
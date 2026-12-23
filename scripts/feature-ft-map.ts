/**
 * 機能仕様単位と機能試験の `// spec:` 注釈を読み取り、ft-map.md 用の Markdown を組み立てる汎用コア。
 */
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import ts from "typescript";
import { listFeaturesWithSpecUnits } from "./feature-ft-map-lib.ts";

export const FEATURE_TEST_FILE_PATTERN = /\.(test|dom\.test|chrome\.test)\.(tsx?)$/;

export const UNIT_ID_PATTERN = /^[A-Z][A-Z0-9-]+(?:-[A-Z0-9]+)+$/;

const ALLOWED_FIVE_PLACES_VALUES = new Set(["required", "n/a"]);

const REQUIRED_FIVE_PLACE_NAMES = [
  "sidebar",
  "bar",
  "milestone",
  "predecessor",
  "connection",
] as const;

type RequiredFivePlaceName = (typeof REQUIRED_FIVE_PLACE_NAMES)[number];

const SPEC_LINE_PREFIX = /^\s*\/\/ spec:\s+/;

export type FeatureFtMapConfig = {
  featureId: string;
  specUnitsRel: string;
  ftMapRel: string;
  featureTestsDir: string;
  guardsDirRel: string;
  outsideMainFtFiles?: readonly string[];
  outsideMainFtDocChecks?: Array<{ rel: string; needles: string[] }>;
  generateNpmScript: string;
  checkNpmScript: string;
  testingMdRel: string;
  validateFivePlaces: boolean;
  successLogLabel: string;
  parseFailureLabel: string;
};

export type SpecUnit = {
  id: string;
  featureId: string;
  summary: string;
  fivePlaces?: string;
  pinCandidate: boolean;
  pinNote: string;
  noMainFtReason: string | null;
  unitTestNotes: string;
};

export type SpecUnitsCatalog = {
  units: SpecUnit[];
};

export type FtTestRef = {
  file: string;
  name: string;
  unitIds: string[];
  /** 試験本体が `for (const place of PLACES)` で5か所を回す */
  allFivePlacesFromLoop?: boolean;
};

export type CollectAnnotatedTestsResult = {
  errors: string[];
  catalog: SpecUnit[];
  tests: FtTestRef[];
  regressionByFile: Array<{ file: string; count: number }>;
  regressionTotal: number;
};

type EachCaseTitle = {
  title: string;
  elementLine: number | null;
  element: ts.Expression | null;
};

type JsAnalysisEntry = {
  testOccurrences: Array<{ name: string; startLine: number }>;
  eachTitles: EachCaseTitle[];
  unreadableEachCalls: string[];
};

const fileCache = new Map<string, string>();
const jsAnalysisCache = new Map<string, JsAnalysisEntry>();

export function readSpecUnitsCatalog(root: string, specUnitsRel: string): SpecUnitsCatalog {
  const text = readFileSync(join(root, specUnitsRel), "utf8");
  return JSON.parse(text) as SpecUnitsCatalog;
}

export function loadGlobalCatalogIdSets(root: string): {
  byFeature: Map<string, Set<string>>;
  union: Set<string>;
} {
  const byFeature = new Map<string, Set<string>>();
  const union = new Set<string>();
  for (const featureId of listFeaturesWithSpecUnits(root)) {
    const rel = `src/features/${featureId}/docs/spec-units.json`;
    try {
      const catalog = readSpecUnitsCatalog(root, rel).units;
      const ids = new Set(catalog.map((unit) => unit.id));
      byFeature.set(featureId, ids);
      for (const id of ids) union.add(id);
    } catch {
      byFeature.set(featureId, new Set());
    }
  }
  return { byFeature, union };
}

export function otherFeatureCatalogIds(
  byFeature: Map<string, Set<string>>,
  featureId: string,
): Set<string> {
  const other = new Set<string>();
  for (const [feature, ids] of byFeature) {
    if (feature === featureId) continue;
    for (const id of ids) other.add(id);
  }
  return other;
}

export function parseSpecIdsFromLine(line: string): string[] | null {
  const prefix = line.match(SPEC_LINE_PREFIX);
  if (prefix == null) return null;
  const rest = line.slice(prefix[0].length).trimEnd();
  if (rest.length === 0) return null;
  const ids = rest.split(/\s+/);
  for (const id of ids) {
    if (!UNIT_ID_PATTERN.test(id)) return null;
  }
  return ids;
}

function specIdsImmediatelyAbove(lines: string[], startLine1Based: number): string[] | null {
  if (startLine1Based <= 1) return null;
  return parseSpecIdsFromLine(lines[startLine1Based - 2] ?? "");
}

function specIdsForEachCaseElement(
  lines: string[],
  element: ts.Expression,
  sf: ts.SourceFile,
): string[] | null {
  const objectLine = line1(element, sf);
  const aboveObject = specIdsImmediatelyAbove(lines, objectLine);
  if (aboveObject != null) return aboveObject;
  if (!ts.isObjectLiteralExpression(element)) return null;
  for (const prop of element.properties) {
    if (
      ts.isPropertyAssignment(prop) &&
      ts.isIdentifier(prop.name) &&
      prop.name.text === "name"
    ) {
      const aboveName = specIdsImmediatelyAbove(lines, line1(prop, sf));
      if (aboveName != null) return aboveName;
    }
  }
  return null;
}

function line1(node: ts.Node, sf: ts.SourceFile): number {
  return sf.getLineAndCharacterOfPosition(node.getStart()).line + 1;
}

function readCached(root: string, absolute: string): string {
  const key = absolute;
  const cached = fileCache.get(key);
  if (cached != null) return cached;
  const content = readFileSync(absolute, "utf8");
  fileCache.set(key, content);
  return content;
}

function clearCaches(): void {
  fileCache.clear();
  jsAnalysisCache.clear();
}

export type CollectAnnotatedOptions = {
  otherCatalogIds: Set<string>;
  globalCatalogIds: Set<string>;
  featureSpecific: boolean;
};

export function collectAnnotatedTests(
  root: string,
  config: FeatureFtMapConfig,
  options: CollectAnnotatedOptions,
): CollectAnnotatedTestsResult {
  clearCaches();
  const errors: string[] = [];
  const catalog = readSpecUnitsCatalog(root, config.specUnitsRel).units;
  const catalogIds = new Set(catalog.map((unit) => unit.id));
  const tests: FtTestRef[] = [];

  for (const rel of listAnnotationScanFiles(root, config)) {
    collectFromTestFile(
      root,
      rel,
      catalogIds,
      options.otherCatalogIds,
      options.globalCatalogIds,
      options.featureSpecific,
      errors,
      tests,
    );
  }

  scanStraySpecComments(root, config, catalogIds, options, errors);

  const regressionByFile: Array<{ file: string; count: number }> = [];
  let regressionTotal = 0;
  for (const file of listRegressionFeatureTestFiles(root, config.featureTestsDir)) {
    const rel = `${config.featureTestsDir}/regression/${file}`;
    const analysis = getJsAnalysis(root, join(root, rel), file.split("/").pop() ?? file);
    for (const item of analysis.unreadableEachCalls) {
      errors.push(`feature-tests/regression の it.each の試験名を読めない: ${rel} (${item})`);
    }
    const count = analysis.testOccurrences.length + analysis.eachTitles.length;
    regressionTotal += count;
    regressionByFile.push({ file: rel, count });
  }
  regressionByFile.sort((a, b) => a.file.localeCompare(b.file));

  return { errors, catalog, tests, regressionByFile, regressionTotal };
}

function listAnnotationScanFiles(root: string, config: FeatureFtMapConfig): string[] {
  const files: string[] = [];
  for (const name of listTopLevelFeatureTestFiles(root, config.featureTestsDir)) {
    files.push(`${config.featureTestsDir}/${name}`);
  }
  for (const rel of config.outsideMainFtFiles ?? []) {
    if (existsSync(join(root, rel))) files.push(rel);
  }
  return files.sort();
}

function collectFromTestFile(
  root: string,
  rel: string,
  catalogIds: Set<string>,
  otherCatalogIds: Set<string>,
  globalCatalogIds: Set<string>,
  featureSpecific: boolean,
  errors: string[],
  tests: FtTestRef[],
): void {
  const absolute = join(root, rel);
  if (!existsSync(absolute)) {
    errors.push(`試験ファイルが無い: ${rel}`);
    return;
  }
  const content = readCached(root, absolute);
  const lines = content.split(/\r?\n/);
  const fileName = rel.split("/").pop() ?? rel;
  const analysis = getJsAnalysis(root, absolute, fileName);
  for (const item of analysis.unreadableEachCalls) {
    errors.push(`it.each の試験名を読めない: ${rel} (${item})`);
  }

  const sf = ts.createSourceFile(fileName, content, ts.ScriptTarget.Latest, true, scriptKindForTestFile(fileName));
  const visit = (node: ts.Node): void => {
    if (!ts.isCallExpression(node)) {
      ts.forEachChild(node, visit);
      return;
    }
    const each = parseEachCall(node.expression);
    if (each) {
      const blockLine = line1(node, sf);
      const blockIds = specIdsImmediatelyAbove(lines, blockLine);
      const tableArg = node.arguments[0];
      const titled = tableArg == null ? [] : titlesFromEachArgWithLines(tableArg, sf);
      if (titled.length === 0 && tableArg != null) {
        // unreadable handled in analysis
      } else {
        const callback = node.arguments[1];
        const allFivePlacesFromLoop =
          callback != null && testCallbackCoversFivePlaces(callback, sf, root, rel);
        let tableSpecIds: string[] | null = null;
        for (const { title, elementLine, element } of titled) {
          const caseIds =
            element != null
              ? specIdsForEachCaseElement(lines, element, sf)
              : elementLine != null
                ? specIdsImmediatelyAbove(lines, elementLine)
                : null;
          if (caseIds != null && caseIds.length > 0) {
            if (tableSpecIds == null) tableSpecIds = caseIds;
          }
          const unitIds =
            caseIds != null && caseIds.length > 0
              ? caseIds
              : tableSpecIds ?? blockIds ?? [];
          pushTestRef(
            rel,
            title,
            unitIds,
            catalogIds,
            otherCatalogIds,
            globalCatalogIds,
            featureSpecific,
            errors,
            tests,
            { allFivePlacesFromLoop },
          );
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
      const startLine = line1(node, sf);
      const unitIds = specIdsImmediatelyAbove(lines, startLine) ?? [];
      const callback = node.arguments[1];
      const allFivePlacesFromLoop =
        callback != null && testCallbackCoversFivePlaces(callback, sf, root, rel);
      pushTestRef(
        rel,
        arg0.text,
        unitIds,
        catalogIds,
        otherCatalogIds,
        globalCatalogIds,
        featureSpecific,
        errors,
        tests,
        { allFivePlacesFromLoop },
      );
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
}

function pushTestRef(
  file: string,
  name: string,
  unitIds: string[],
  catalogIds: Set<string>,
  otherCatalogIds: Set<string>,
  globalCatalogIds: Set<string>,
  featureSpecific: boolean,
  errors: string[],
  tests: FtTestRef[],
  options?: { allFivePlacesFromLoop?: boolean },
): void {
  const kept: string[] = [];
  for (const id of unitIds) {
    if (catalogIds.has(id)) {
      kept.push(id);
      continue;
    }
    if (!globalCatalogIds.has(id)) {
      errors.push(`未知の仕様単位 ID（// spec:）: ${id} (${file}#${name})`);
      continue;
    }
    if (featureSpecific && otherCatalogIds.has(id)) {
      continue;
    }
    errors.push(`未知の仕様単位 ID（// spec:）: ${id} (${file}#${name})`);
  }
  tests.push({
    file,
    name,
    unitIds: kept,
    ...(options?.allFivePlacesFromLoop ? { allFivePlacesFromLoop: true } : {}),
  });
}

function placeNameFromArrayElementText(text: string): RequiredFivePlaceName | null {
  const normalized = text === "sidebar/row" ? "sidebar" : text;
  return REQUIRED_FIVE_PLACE_NAMES.includes(normalized as RequiredFivePlaceName)
    ? (normalized as RequiredFivePlaceName)
    : null;
}

function placeNameFromBareStringToken(text: string): RequiredFivePlaceName | null {
  return placeNameFromArrayElementText(text);
}

function placeFromPlacePropertyString(text: string): RequiredFivePlaceName | null {
  if (/sidebar/i.test(text) || /\/row/i.test(text)) return "sidebar";
  if (/bar/i.test(text)) return "bar";
  if (/milestone/i.test(text)) return "milestone";
  if (/predecessor/i.test(text)) return "predecessor";
  if (/connection/i.test(text)) return "connection";
  return null;
}

function placeFromKindPropertyString(kind: string): RequiredFivePlaceName | null {
  if (kind === "row") return "sidebar";
  if (kind === "bar") return "bar";
  if (kind === "milestone") return "milestone";
  if (kind === "predecessor") return "predecessor";
  if (kind === "connection") return "connection";
  return null;
}

function arrayStringElements(arr: ts.ArrayLiteralExpression): string[] | null {
  const values: string[] = [];
  for (const element of arr.elements) {
    if (ts.isSpreadElement(element)) return null;
    const unwrapped = unwrapExpression(element);
    if (!ts.isStringLiteralLike(unwrapped)) return null;
    values.push(unwrapped.text);
  }
  return values;
}

function arrayHasAllFivePlaceElements(values: string[]): boolean {
  const found = new Set<RequiredFivePlaceName>();
  for (const value of values) {
    const place = placeNameFromArrayElementText(value);
    if (place != null) found.add(place);
  }
  return REQUIRED_FIVE_PLACE_NAMES.every((place) => found.has(place));
}

function exportedInitializerOf(name: string, sf: ts.SourceFile): ts.Expression | null {
  let found: ts.Expression | null = null;
  const visit = (node: ts.Node): void => {
    if (found) return;
    if (ts.isVariableStatement(node)) {
      const isExport = node.modifiers?.some((modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword);
      if (isExport) {
        for (const decl of node.declarationList.declarations) {
          if (
            ts.isIdentifier(decl.name) &&
            decl.name.text === name &&
            decl.initializer != null
          ) {
            found = decl.initializer;
            return;
          }
        }
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
  return found;
}

function resolveArrayLiteralForExpression(
  expression: ts.Expression,
  root: string,
  testFileRel: string,
  sf: ts.SourceFile,
): ts.ArrayLiteralExpression | null {
  const expr = unwrapExpression(expression);
  if (ts.isCallExpression(expr) && ts.isPropertyAccessExpression(expr.expression)) {
    if (expr.expression.name.text === "entries") {
      const base = resolveArrayLiteralForExpression(expr.expression.expression, root, testFileRel, sf);
      return base;
    }
    return null;
  }
  if (ts.isArrayLiteralExpression(expr)) return expr;
  if (!ts.isIdentifier(expr)) return null;
  const localInit = initializerOf(expr.text, sf);
  if (localInit != null) {
    const unwrapped = unwrapExpression(localInit);
    if (ts.isArrayLiteralExpression(unwrapped)) return unwrapped;
    return resolveArrayLiteralForExpression(unwrapped, root, testFileRel, sf);
  }
  const imported = resolveImportedBindingInitializer(expr.text, root, testFileRel, sf);
  if (imported == null) return null;
  const unwrapped = unwrapExpression(imported);
  if (ts.isArrayLiteralExpression(unwrapped)) return unwrapped;
  return resolveArrayLiteralForExpression(unwrapped, root, testFileRel, sf);
}

function resolveImportedBindingInitializer(
  name: string,
  root: string,
  testFileRel: string,
  sf: ts.SourceFile,
): ts.Expression | null {
  let modulePath: string | null = null;
  let exportName = name;
  const visitImports = (node: ts.Node): void => {
    if (modulePath != null) return;
    if (ts.isImportDeclaration(node) && ts.isStringLiteral(node.moduleSpecifier)) {
      const clause = node.importClause;
      if (clause?.namedBindings != null && ts.isNamedImports(clause.namedBindings)) {
        for (const element of clause.namedBindings.elements) {
          const local = element.name.text;
          if (local !== name) continue;
          modulePath = node.moduleSpecifier.text;
          exportName = element.propertyName?.text ?? element.name.text;
          return;
        }
      }
    }
    ts.forEachChild(node, visitImports);
  };
  visitImports(sf);
  if (modulePath == null || !modulePath.startsWith(".")) return null;
  const absoluteModule = join(dirname(join(root, testFileRel)), modulePath);
  const candidates = [`${absoluteModule}.ts`, `${absoluteModule}.tsx`];
  let moduleAbsolute: string | null = null;
  for (const candidate of candidates) {
    if (existsSync(candidate)) {
      moduleAbsolute = candidate;
      break;
    }
  }
  if (moduleAbsolute == null) return null;
  const moduleRel = relative(root, moduleAbsolute);
  const fileName = moduleRel.split("/").pop() ?? moduleRel;
  const content = readCached(root, moduleAbsolute);
  const moduleSf = ts.createSourceFile(
    fileName,
    content,
    ts.ScriptTarget.Latest,
    true,
    scriptKindForTestFile(fileName),
  );
  return exportedInitializerOf(exportName, moduleSf);
}

function forOfPlaceBindingName(statement: ts.ForOfStatement): string | null {
  const initializer = statement.initializer;
  if (ts.isVariableDeclarationList(initializer)) {
    const decl = initializer.declarations[0];
    if (decl == null) return null;
    if (ts.isIdentifier(decl.name)) return decl.name.text;
    if (ts.isArrayBindingPattern(decl.name)) {
      const elements = decl.name.elements;
      if (elements.length >= 2) {
        const last = elements[elements.length - 1];
        if (last != null && !ts.isOmittedExpression(last) && ts.isBindingElement(last)) {
          if (ts.isIdentifier(last.name)) return last.name.text;
        }
      }
    }
  }
  return null;
}

function bodyReferencesBinding(body: ts.Node, bindingName: string): boolean {
  let found = false;
  const visit = (node: ts.Node): void => {
    if (found) return;
    if (ts.isIdentifier(node) && node.text === bindingName) {
      found = true;
      return;
    }
    ts.forEachChild(node, visit);
  };
  visit(body);
  return found;
}

function forOfQualifiesAsFivePlaceLoop(
  statement: ts.ForOfStatement,
  root: string,
  testFileRel: string,
  sf: ts.SourceFile,
): boolean {
  const arrayLiteral = resolveArrayLiteralForExpression(statement.expression, root, testFileRel, sf);
  if (arrayLiteral == null) return false;
  const elements = arrayStringElements(arrayLiteral);
  if (elements == null || !arrayHasAllFivePlaceElements(elements)) return false;
  const bindingName = forOfPlaceBindingName(statement);
  if (bindingName == null) return false;
  return bodyReferencesBinding(statement.statement, bindingName);
}

function callbackBodyHasFivePlaceForOf(
  callback: ts.Expression,
  root: string,
  testFileRel: string,
  sf: ts.SourceFile,
): boolean {
  const fn = unwrapExpression(callback);
  if (!ts.isArrowFunction(fn) && !ts.isFunctionExpression(fn)) return false;
  let found = false;
  const visit = (node: ts.Node): void => {
    if (found) return;
    if (ts.isForOfStatement(node) && forOfQualifiesAsFivePlaceLoop(node, root, testFileRel, sf)) {
      found = true;
      return;
    }
    ts.forEachChild(node, visit);
  };
  if (ts.isBlock(fn.body)) {
    for (const statement of fn.body.statements) visit(statement);
  } else {
    visit(fn.body);
  }
  return found;
}

function functionLikeNamed(name: string, sf: ts.SourceFile): ts.FunctionLikeDeclaration | null {
  let found: ts.FunctionLikeDeclaration | null = null;
  const visit = (node: ts.Node): void => {
    if (found) return;
    if (
      (ts.isFunctionDeclaration(node) || ts.isFunctionExpression(node)) &&
      node.name != null &&
      ts.isIdentifier(node.name) &&
      node.name.text === name
    ) {
      found = node;
      return;
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
  return found;
}

function collectLocalCalleeNames(callback: ts.Expression): Set<string> {
  const names = new Set<string>();
  const fn = unwrapExpression(callback);
  if (!ts.isArrowFunction(fn) && !ts.isFunctionExpression(fn)) return names;
  const visit = (node: ts.Node): void => {
    if (ts.isCallExpression(node) && ts.isIdentifier(node.expression)) {
      names.add(node.expression.text);
    }
    ts.forEachChild(node, visit);
  };
  if (ts.isBlock(fn.body)) {
    for (const statement of fn.body.statements) visit(statement);
  } else {
    visit(fn.body);
  }
  return names;
}

function collectFivePlaceTokensFromNode(
  node: ts.Node,
  found: Set<RequiredFivePlaceName>,
): void {
  const visit = (current: ts.Node): void => {
    if (ts.isStringLiteralLike(current)) {
      const place = placeNameFromBareStringToken(current.text);
      if (place != null) found.add(place);
    } else if (ts.isIdentifier(current)) {
      const place = placeNameFromBareStringToken(current.text);
      if (place != null) found.add(place);
    } else if (ts.isPropertyAssignment(current) && ts.isIdentifier(current.name)) {
      const initializer = unwrapExpression(current.initializer);
      if (ts.isStringLiteralLike(initializer)) {
        if (current.name.text === "kind") {
          const place = placeFromKindPropertyString(initializer.text);
          if (place != null) found.add(place);
        } else if (current.name.text === "place") {
          const place = placeFromPlacePropertyString(initializer.text);
          if (place != null) found.add(place);
        }
      }
    }
    ts.forEachChild(current, visit);
  };
  visit(node);
}

export function placesDetectedInFivePlaceSource(source: string): Set<RequiredFivePlaceName> {
  const found = placesDetectedInTestName(source);
  if (/kind:\s*["']row["']/.test(source)) {
    found.add("sidebar");
  }
  if (/kind:\s*["']bar["']/.test(source)) {
    found.add("bar");
  }
  if (/kind:\s*["']milestone["']/.test(source)) {
    found.add("milestone");
  }
  if (/kind:\s*["']predecessor["']/.test(source)) {
    found.add("predecessor");
  }
  if (/kind:\s*["']connection["']/.test(source)) {
    found.add("connection");
  }
  if (/place:\s*["'][^"']*sidebar/i.test(source) || /place:\s*["'][^"']*\/row/i.test(source)) {
    found.add("sidebar");
  }
  if (/place:\s*["'][^"']*bar/i.test(source)) {
    found.add("bar");
  }
  if (/place:\s*["']milestone/i.test(source)) {
    found.add("milestone");
  }
  if (/place:\s*["']predecessor/i.test(source)) {
    found.add("predecessor");
  }
  if (/place:\s*["']connection/i.test(source)) {
    found.add("connection");
  }
  return found;
}

function allFivePlacesPresentInAstNodes(nodes: ts.Node[]): boolean {
  const found = new Set<RequiredFivePlaceName>();
  for (const node of nodes) {
    collectFivePlaceTokensFromNode(node, found);
  }
  return REQUIRED_FIVE_PLACE_NAMES.every((place) => found.has(place));
}

function testCallbackCoversFivePlaces(
  callback: ts.Expression,
  sf: ts.SourceFile,
  root: string,
  testFileRel: string,
): boolean {
  if (callbackBodyHasFivePlaceForOf(callback, root, testFileRel, sf)) return true;
  const nodes: ts.Node[] = [];
  const fn = unwrapExpression(callback);
  if (ts.isArrowFunction(fn) || ts.isFunctionExpression(fn)) {
    nodes.push(fn.body);
  }
  for (const name of collectLocalCalleeNames(callback)) {
    const fnLike = functionLikeNamed(name, sf);
    if (fnLike?.body != null) {
      nodes.push(fnLike.body);
      continue;
    }
    const initializer = initializerOf(name, sf);
    if (initializer != null) nodes.push(initializer);
  }
  return allFivePlacesPresentInAstNodes(nodes);
}

function classifyStraySpecLine(
  ids: string[],
  catalogIds: Set<string>,
  options: CollectAnnotatedOptions,
): "ignore" | "own-outside-scan" | "unknown" {
  const hasOwn = ids.some((id) => catalogIds.has(id));
  if (hasOwn) return "own-outside-scan";
  const allOnlyOther =
    options.featureSpecific &&
    ids.length > 0 &&
    ids.every((id) => options.otherCatalogIds.has(id));
  if (allOnlyOther) return "ignore";
  const anyUnknown = ids.some((id) => !options.globalCatalogIds.has(id));
  if (anyUnknown) return "unknown";
  if (options.featureSpecific) {
    return ids.every((id) => options.otherCatalogIds.has(id)) ? "ignore" : "own-outside-scan";
  }
  return "unknown";
}

function scanStraySpecComments(
  root: string,
  config: FeatureFtMapConfig,
  catalogIds: Set<string>,
  options: CollectAnnotatedOptions,
  errors: string[],
): void {
  const annotationScanFiles = new Set(listAnnotationScanFiles(root, config));
  const guardsPrefix = `${config.guardsDirRel}/`;
  const regressionInfix = `${config.featureTestsDir}/regression/`;
  const srcRoot = join(root, "src");
  if (!existsSync(srcRoot)) return;
  walkTestFiles(srcRoot, srcRoot, (relFromSrc) => {
    const rel = `src/${relFromSrc}`;
    if (!/\.test\.(tsx?)$/.test(rel)) return;
    const absolute = join(root, rel);
    const content = readFileSync(absolute, "utf8");
    const lines = content.split(/\r?\n/);
    for (let index = 0; index < lines.length; index += 1) {
      const ids = parseSpecIdsFromLine(lines[index] ?? "");
      if (ids == null) continue;
      if (rel.includes(regressionInfix)) {
        errors.push(`feature-tests/regression に // spec: が書かれている: ${rel}:${index + 1}`);
        continue;
      }
      if (rel.includes(guardsPrefix)) {
        errors.push(`guards に // spec: が書かれている: ${rel}:${index + 1}`);
        continue;
      }
      if (!annotationScanFiles.has(rel)) {
        const kind = classifyStraySpecLine(ids, catalogIds, options);
        if (kind === "ignore") continue;
        if (kind === "unknown") {
          const unknownId = ids.find((id) => !options.globalCatalogIds.has(id)) ?? ids[0];
          errors.push(
            `未知の仕様単位 ID（// spec:）: ${unknownId} (${rel}:${index + 1})`,
          );
          continue;
        }
        errors.push(
          `// spec: が注釈走査対象外の試験ファイルにある: ${rel}:${index + 1}`,
        );
      }
    }
  });
}

function walkTestFiles(current: string, srcRoot: string, onFile: (relFromSrc: string) => void): void {
  for (const name of readdirSync(current)) {
    const absolute = join(current, name);
    if (statSync(absolute).isDirectory()) {
      walkTestFiles(absolute, srcRoot, onFile);
      continue;
    }
    if (/\.test\.(tsx?)$/.test(name)) {
      onFile(relative(srcRoot, absolute));
    }
  }
}

export function compactTestFilePath(relRepoPath: string, config: FeatureFtMapConfig): string {
  const prefix = `${config.featureTestsDir}/`;
  if (relRepoPath.startsWith(prefix) && !relRepoPath.includes("/regression/")) {
    return relRepoPath.slice(prefix.length);
  }
  const featureModel = `src/features/${config.featureId}/model/`;
  if (relRepoPath.startsWith(featureModel)) {
    return relRepoPath.slice(featureModel.length);
  }
  if (relRepoPath.startsWith("src/model/")) {
    return relRepoPath.slice("src/".length);
  }
  if (relRepoPath.startsWith("src/hooks/")) {
    return relRepoPath.slice("src/".length);
  }
  return relRepoPath;
}

function shortenTestFileSuffix(path: string): string {
  if (path.endsWith(".dom.test.tsx")) return `${path.slice(0, -".dom.test.tsx".length)}.dom`;
  if (path.endsWith(".chrome.test.tsx")) return `${path.slice(0, -".chrome.test.tsx".length)}.chrome`;
  if (path.endsWith(".test.tsx")) return path.slice(0, -1);
  return path;
}

export function formatFtRef(file: string, name: string, config: FeatureFtMapConfig): string {
  return `\`${shortenTestFileSuffix(compactTestFilePath(file, config))}#${name}\``;
}

export function renderFtMap(
  root: string,
  config: FeatureFtMapConfig,
  options: CollectAnnotatedOptions,
): string {
  const result = collectAnnotatedTests(root, config, options);
  if (result.errors.length > 0) {
    const message = result.errors.map((error) => `  - ${error}`).join("\n");
    throw new Error(`${config.parseFailureLabel}:\n${message}`);
  }
  return renderFtMapMarkdown(result, config);
}

type FtMapRenderMode = "withSummary" | "noSummary";

function renderFtMapMarkdown(
  result: CollectAnnotatedTestsResult,
  config: FeatureFtMapConfig,
): string {
  const modes: FtMapRenderMode[] = ["withSummary", "noSummary"];
  for (const mode of modes) {
    const text = buildFtMapBody(result, config, mode).join("\n");
    if (text.length <= 45000) return text;
  }
  const noSummary = buildFtMapBody(result, config, "noSummary").join("\n");
  throw new Error(
    `ft-map.md が 45000 文字を超える (${noSummary.length} 文字)。要約列を外しても収まらない。`,
  );
}

function buildFtMapBody(
  result: CollectAnnotatedTestsResult,
  config: FeatureFtMapConfig,
  mode: FtMapRenderMode,
): string[] {
  const includeSummary = mode === "withSummary";
  const { catalog, tests, regressionByFile, regressionTotal } = result;
  const byUnit = new Map<string, FtTestRef[]>();
  for (const unit of catalog) byUnit.set(unit.id, []);
  for (const test of tests) {
    for (const id of test.unitIds) {
      byUnit.get(id)?.push(test);
    }
  }

  let withMainFt = 0;
  let pinCandidates = 0;
  let requiredFive = 0;
  const noMainFt: Array<{ id: string; reason: string }> = [];
  for (const unit of catalog) {
    const refs = byUnit.get(unit.id) ?? [];
    if (refs.length > 0) {
      withMainFt += 1;
    } else {
      const reason =
        unit.noMainFtReason != null && unit.noMainFtReason.length > 0
          ? unit.noMainFtReason
          : "（catalog の noMainFtReason 未設定）";
      noMainFt.push({ id: unit.id, reason });
    }
    if (unit.pinCandidate) pinCandidates += 1;
    if (config.validateFivePlaces && unit.fivePlaces === "required") requiredFive += 1;
  }

  const metricsRows = [
    `| 仕様単位の件数 | ${catalog.length} |`,
    `| 主 FT がある件数 | ${withMainFt} |`,
    `| 回帰ピン候補の件数 | ${pinCandidates} |`,
    `| \`feature-tests/regression/\` の試験本数 | ${regressionTotal} |`,
  ];
  if (config.validateFivePlaces) {
    metricsRows.push(`| 5か所要否が \`required\` の件数 | ${requiredFive} |`);
  }

  const intro = [
    "# 仕様単位と機能試験（FT）の対応",
    "",
    `自動生成。手で編集しない。再生成 \`npm run ${config.generateNpmScript}\`、検査 \`npm run ${config.checkNpmScript}\`。SSOT は \`// spec:\` と [spec-units.json](spec-units.json)。外部仕様 [docs/external-spec.md](../../../../docs/external-spec.md)、手順 [${config.testingMdRel}](${config.testingMdRel})。`,
    "",
    "## 定量",
    "",
    "catalog と走査した試験から数える。",
    "",
    "| 指標 | 件数 |",
    "| --- | ---: |",
    ...metricsRows,
    "",
    "## 単位 ID と主 FT の照会",
    "",
  ];

  const parts: string[] = [
    ...intro,
    ...buildLookupTable(catalog, byUnit, config, includeSummary),
  ];

  if (noMainFt.length > 0) {
    parts.push("", "## 主 FT が無い単位", "", "| 単位 ID | 理由 |", "| --- | --- |");
    for (const row of noMainFt) {
      parts.push(`| ${row.id} | ${escapeTableCell(row.reason)} |`);
    }
    parts.push("");
  }

  parts.push(
    "## 回帰試験",
    "",
    "`feature-tests/regression/` の試験。ファイルごとに本数のみ（試験名は載せない）。",
    "",
    "| ファイル | 試験本数 |",
    "| --- | ---: |",
  );
  for (const row of regressionByFile) {
    const compact = compactTestFilePath(row.file, config);
    parts.push(`| ${compact} | ${row.count} |`);
  }
  parts.push("", `合計 ${regressionTotal} 本`, "");

  parts.push("## 回帰ピン候補", "");
  parts.push(
    "回帰ピン候補の単位 ID（件数は定量表と一致。試験本数とは別）。",
    "",
  );
  const pins = catalog.filter((unit) => unit.pinCandidate);
  for (const unit of pins) {
    const note = unit.pinNote.trim();
    if (note.length > 0) {
      parts.push(`- \`${unit.id}\` — ${note}`);
    } else {
      parts.push(`- \`${unit.id}\``);
    }
  }
  parts.push("");

  return parts;
}

function buildLookupTable(
  catalog: SpecUnit[],
  byUnit: Map<string, FtTestRef[]>,
  config: FeatureFtMapConfig,
  includeSummary: boolean,
): string[] {
  const header = includeSummary
    ? "| 単位 ID | 要約 | 主 FT |"
    : "| 単位 ID | 主 FT |";
  const divider = includeSummary ? "| --- | --- | --- |" : "| --- | --- |";
  const rows: string[] = [header, divider];
  for (const unit of catalog) {
    const refs = byUnit.get(unit.id) ?? [];
    const ftCell = formatFtCell(refs, config);
    if (includeSummary) {
      rows.push(`| ${unit.id} | ${escapeTableCell(unit.summary)} | ${escapeTableCell(ftCell)} |`);
    } else {
      rows.push(`| ${unit.id} | ${escapeTableCell(ftCell)} |`);
    }
  }
  rows.push("");
  return rows;
}

function formatFtCell(refs: FtTestRef[], config: FeatureFtMapConfig): string {
  if (refs.length === 0) return "—";
  return refs.map((ref) => formatFtRef(ref.file, ref.name, config)).join("；");
}

function escapeTableCell(text: string): string {
  return text.replace(/\\/g, "\\\\").replace(/\|/g, "\\|").replace(/\n/g, " ");
}

export function assertOutsideMainFtFilesDocumented(
  root: string,
  config: FeatureFtMapConfig,
): string[] {
  const errors: string[] = [];
  const checks = config.outsideMainFtDocChecks ?? [];
  const outsideFiles = config.outsideMainFtFiles ?? [];
  for (const doc of checks) {
    const absolute = join(root, doc.rel);
    if (!existsSync(absolute)) {
      errors.push(`機能外の主 FT を書く文書が無い: ${doc.rel}`);
      continue;
    }
    const text = readFileSync(absolute, "utf8");
    const lines = text.split(/\r?\n/);
    for (const needle of doc.needles) {
      const line = lines.find((candidate) => candidate.includes(needle));
      if (line == null) {
        errors.push(`${doc.rel} に機能外の主 FT の列挙が無い: ${needle}`);
        continue;
      }
      for (const file of outsideFiles) {
        if (!line.includes(file)) {
          errors.push(`${doc.rel} に機能外の主 FT が無い: ${file}`);
        }
      }
    }
  }
  return errors;
}

export function assertFeatureTestsLayout(root: string, featureTestsDir: string): string[] {
  const errors: string[] = [];
  const dir = join(root, featureTestsDir);
  if (!existsSync(dir)) return errors;
  for (const name of readdirSync(dir)) {
    const absolute = join(dir, name);
    if (statSync(absolute).isDirectory() && name !== "regression") {
      errors.push(`feature-tests に regression 以外のサブディレクトリがある: ${name}`);
    }
  }
  return errors;
}

export function computeFtMapQuantities(result: CollectAnnotatedTestsResult): {
  totalUnits: number;
  withMainFt: number;
  pinCandidates: number;
  requiredFive: number;
  regressionTestCount: number;
} {
  const { catalog, tests, regressionTotal } = result;
  const refsByUnit = new Map<string, number>();
  for (const unit of catalog) refsByUnit.set(unit.id, 0);
  for (const test of tests) {
    for (const id of test.unitIds) {
      refsByUnit.set(id, (refsByUnit.get(id) ?? 0) + 1);
    }
  }
  let withMainFt = 0;
  let pinCandidates = 0;
  let requiredFive = 0;
  for (const unit of catalog) {
    if ((refsByUnit.get(unit.id) ?? 0) > 0) withMainFt += 1;
    if (unit.pinCandidate) pinCandidates += 1;
    if (unit.fivePlaces === "required") requiredFive += 1;
  }
  return {
    totalUnits: catalog.length,
    withMainFt,
    pinCandidates,
    requiredFive,
    regressionTestCount: regressionTotal,
  };
}

export function validateSpecUnitsCatalog(
  root: string,
  catalog: SpecUnit[],
  config: FeatureFtMapConfig,
): string[] {
  const errors: string[] = [];
  const seen = new Set<string>();
  for (const unit of catalog) {
    if (seen.has(unit.id)) errors.push(`spec-units.json の単位 ID が重複: ${unit.id}`);
    seen.add(unit.id);
    if (!UNIT_ID_PATTERN.test(unit.id)) {
      errors.push(`spec-units.json の単位 ID の形式が不正: ${unit.id}`);
    }
  }
  const featureIds = parseExternalSpecFeatureIds(root);
  for (const unit of catalog) {
    if (!featureIds.has(unit.featureId)) {
      errors.push(
        `spec-units.json の featureId ${unit.featureId} が docs/external-spec.md に無い (${unit.id})`,
      );
    }
    if (!config.validateFivePlaces) continue;
    const fivePlaces = unit.fivePlaces ?? "";
    if (fivePlaces === "representative") {
      errors.push(
        `spec-units.json の fivePlaces に representative は許可されない (${unit.id})`,
      );
    } else if (!ALLOWED_FIVE_PLACES_VALUES.has(fivePlaces)) {
      errors.push(
        `spec-units.json の fivePlaces は required または n/a のみ (${unit.id}: ${fivePlaces})`,
      );
    }
  }
  return errors;
}

const BAR_PLACE_IN_TEST_NAME = /chartbar/i;
const BAR_WORD_TOKEN_IN_TEST_NAME = /(^|[^A-Za-z])bar([^A-Za-z]|$)/i;

export function placesDetectedInTestName(testName: string): Set<RequiredFivePlaceName> {
  const found = new Set<RequiredFivePlaceName>();
  if (/sidebar/i.test(testName)) found.add("sidebar");
  if (
    BAR_PLACE_IN_TEST_NAME.test(testName) ||
    BAR_WORD_TOKEN_IN_TEST_NAME.test(testName)
  ) {
    found.add("bar");
  }
  if (/chartmilestone/i.test(testName) || /milestone/i.test(testName)) {
    found.add("milestone");
  }
  if (/chartpredecessor/i.test(testName) || /predecessor/i.test(testName)) {
    found.add("predecessor");
  }
  if (/connection/i.test(testName)) {
    found.add("connection");
  } else if (/chartlink/i.test(testName)) {
    // chartLink のみでは connection に数えない
  }
  return found;
}

export function validateRequiredFivePlacesCoverage(
  catalog: SpecUnit[],
  tests: FtTestRef[],
  config: FeatureFtMapConfig,
): string[] {
  if (!config.validateFivePlaces) return [];
  const errors: string[] = [];
  const refsByUnit = new Map<string, FtTestRef[]>();
  for (const unit of catalog) refsByUnit.set(unit.id, []);
  for (const test of tests) {
    for (const id of test.unitIds) {
      refsByUnit.get(id)?.push(test);
    }
  }
  for (const unit of catalog) {
    if (unit.fivePlaces !== "required") continue;
    const refs = refsByUnit.get(unit.id) ?? [];
    if (refs.some((ref) => ref.allFivePlacesFromLoop === true)) {
      continue;
    }
    const union = new Set<RequiredFivePlaceName>();
    for (const ref of refs) {
      for (const place of placesDetectedInTestName(ref.name)) {
        union.add(place);
      }
    }
    for (const place of REQUIRED_FIVE_PLACE_NAMES) {
      if (!union.has(place)) {
        errors.push(
          `${unit.id} の fivePlaces=required だが主 FT 名に ${place} が無い`,
        );
      }
    }
  }
  return errors;
}

export function parseExternalSpecFeatureIds(root: string): Set<string> {
  const path = join(root, "docs/external-spec.md");
  const text = readFileSync(path, "utf8");
  const ids = new Set<string>();
  for (const match of text.matchAll(/^### ([A-Z]+-\d+)\s/gm)) {
    ids.add(match[1]);
  }
  return ids;
}

export function validateCatalogUnitCoverage(
  catalog: SpecUnit[],
  tests: FtTestRef[],
): string[] {
  const errors: string[] = [];
  const refsByUnit = new Map<string, FtTestRef[]>();
  for (const unit of catalog) refsByUnit.set(unit.id, []);
  for (const test of tests) {
    for (const id of test.unitIds) {
      refsByUnit.get(id)?.push(test);
    }
  }
  for (const unit of catalog) {
    const refs = refsByUnit.get(unit.id) ?? [];
    const reason = unit.noMainFtReason?.trim() ?? "";
    if (refs.length > 0 && reason.length > 0) {
      errors.push(
        `${unit.id} は主 FT 注釈がある一方で noMainFtReason も設定されている`,
      );
    }
    if (refs.length === 0 && reason.length === 0) {
      errors.push(`${unit.id} に主 FT が無く、noMainFtReason も未設定`);
    }
  }
  return errors;
}

function listTopLevelFeatureTestFiles(root: string, featureTestsDir: string): string[] {
  const dir = join(root, featureTestsDir);
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((name) => FEATURE_TEST_FILE_PATTERN.test(name))
    .sort();
}

function listRegressionFeatureTestFiles(root: string, featureTestsDir: string): string[] {
  const regressionRoot = join(root, featureTestsDir, "regression");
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

function peelFtMatrixCases(expr: ts.Expression): ts.Expression {
  const unwrapped = unwrapExpression(expr);
  if (
    ts.isCallExpression(unwrapped) &&
    ts.isIdentifier(unwrapped.expression) &&
    unwrapped.expression.text === "ftMatrixCases" &&
    unwrapped.arguments.length === 1 &&
    unwrapped.arguments[0] != null
  ) {
    return peelFtMatrixCases(unwrapped.arguments[0]);
  }
  return unwrapped;
}

function arrayLiteralForEachTable(arg: ts.Expression, sf: ts.SourceFile): ts.ArrayLiteralExpression | null {
  const expr = peelFtMatrixCases(arg);
  if (ts.isArrayLiteralExpression(expr)) return expr;
  if (!ts.isIdentifier(expr)) return null;
  const initializer = initializerOf(expr.text, sf);
  if (initializer == null) return null;
  return arrayLiteralForEachTable(initializer, sf);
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

function titlesFromMappedCases(
  mapCall: ts.CallExpression,
  sf: ts.SourceFile,
): EachCaseTitle[] | null {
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
  const titles: EachCaseTitle[] = [];
  for (const element of source.elements) {
    if (!ts.isStringLiteralLike(element)) return null;
    const title = evaluateTitleExpression(head, paramName, element.text);
    if (title == null) return null;
    titles.push({ title, elementLine: null, element: null });
  }
  return titles;
}

function titlesFromEachTable(node: ts.ArrayLiteralExpression, sf: ts.SourceFile): EachCaseTitle[] {
  const titles: EachCaseTitle[] = [];
  for (const element of node.elements) {
    const elementLine = line1(element, sf);
    if (ts.isStringLiteralLike(element)) {
      titles.push({ title: element.text, elementLine, element });
      continue;
    }
    if (ts.isArrayLiteralExpression(element) && element.elements.length > 0) {
      const head = element.elements[0];
      if (head && ts.isStringLiteralLike(head)) {
        titles.push({ title: head.text, elementLine, element });
      }
      continue;
    }
    const fromObject = titleFromObjectLiteralElement(element);
    if (fromObject != null) {
      titles.push({ title: fromObject, elementLine, element });
    }
  }
  return titles;
}

function titlesFromEachArgWithLines(tableArg: ts.Expression, sf: ts.SourceFile): EachCaseTitle[] {
  const mapCall = mapCallOf(tableArg, sf);
  if (mapCall != null) {
    const mapped = titlesFromMappedCases(mapCall, sf);
    if (mapped != null) return mapped;
    if (!ts.isPropertyAccessExpression(mapCall.expression)) return [];
    const source = arrayLiteralForEachTable(mapCall.expression.expression, sf);
    if (source != null) return titlesFromEachTable(source, sf);
    return [];
  }
  const table = arrayLiteralForEachTable(tableArg, sf);
  if (table == null) return [];
  return titlesFromEachTable(table, sf);
}

function getJsAnalysis(root: string, absolute: string, file: string): JsAnalysisEntry {
  const cached = jsAnalysisCache.get(absolute);
  if (cached != null) return cached;
  const content = readCached(root, absolute);
  const sf = ts.createSourceFile(file, content, ts.ScriptTarget.Latest, true, scriptKindForTestFile(file));
  const testOccurrences: JsAnalysisEntry["testOccurrences"] = [];
  const eachTitles: JsAnalysisEntry["eachTitles"] = [];
  const unreadableEachCalls: string[] = [];
  const visit = (node: ts.Node): void => {
    if (!ts.isCallExpression(node)) {
      ts.forEachChild(node, visit);
      return;
    }
    const each = parseEachCall(node.expression);
    if (each) {
      const tableArg = node.arguments[0];
      const titled = tableArg == null ? [] : titlesFromEachArgWithLines(tableArg, sf);
      if (titled.length === 0) {
        unreadableEachCalls.push(tableArg?.getText(sf) ?? "(引数なし)");
      } else {
        for (const item of titled) {
          eachTitles.push(item);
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
      testOccurrences.push({ name: arg0.text, startLine: line1(node, sf) });
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
  const entry: JsAnalysisEntry = { testOccurrences, eachTitles, unreadableEachCalls };
  jsAnalysisCache.set(absolute, entry);
  return entry;
}

export function buildCollectOptions(
  root: string,
  config: FeatureFtMapConfig,
  featureSpecific: boolean,
  catalogsByFeature?: Map<string, Set<string>>,
): CollectAnnotatedOptions {
  const byFeature = catalogsByFeature ?? loadGlobalCatalogIdSets(root).byFeature;
  const globalCatalogIds = new Set<string>();
  for (const ids of byFeature.values()) {
    for (const id of ids) globalCatalogIds.add(id);
  }
  const other = otherFeatureCatalogIds(byFeature, config.featureId);
  return {
    otherCatalogIds: other,
    globalCatalogIds,
    featureSpecific,
  };
}

const ORPHAN_SECTION_MARKER = "主表に載せていない";

export type FeatureFtMapCheckResult = {
  ok: boolean;
  errors: string[];
  successLine?: string;
};

export function runFeatureFtMapCheck(
  root: string,
  config: FeatureFtMapConfig,
  options: { featureSpecific: boolean; catalogsByFeature?: Map<string, Set<string>> },
): FeatureFtMapCheckResult {
  const errors: string[] = [];
  const collectOpts = buildCollectOptions(
    root,
    config,
    options.featureSpecific,
    options.catalogsByFeature,
  );

  if (!existsSync(join(root, config.specUnitsRel))) {
    errors.push(`spec-units.json が無い: ${config.specUnitsRel}`);
  }

  let catalog: SpecUnit[] = [];
  try {
    catalog = readSpecUnitsCatalog(root, config.specUnitsRel).units;
  } catch (error) {
    errors.push(
      `spec-units.json を読めない: ${error instanceof Error ? error.message : String(error)}`,
    );
  }

  errors.push(...validateSpecUnitsCatalog(root, catalog, config));
  errors.push(...assertFeatureTestsLayout(root, config.featureTestsDir));
  errors.push(...assertOutsideMainFtFilesDocumented(root, config));

  const collected = collectAnnotatedTests(root, config, collectOpts);
  errors.push(...collected.errors);
  errors.push(...validateCatalogUnitCoverage(collected.catalog, collected.tests));

  const quantities = computeFtMapQuantities(collected);

  let committedFtMap = "";
  if (existsSync(join(root, config.ftMapRel))) {
    committedFtMap = readFileSync(join(root, config.ftMapRel), "utf8");
  } else {
    errors.push(`ft-map.md が無い: ${config.ftMapRel}`);
  }

  if (committedFtMap.length > 45000) {
    errors.push(`ft-map.md が 45000 文字を超える (${committedFtMap.length} 文字)`);
  }

  if (committedFtMap.includes(ORPHAN_SECTION_MARKER)) {
    errors.push(`ft-map.md に「${ORPHAN_SECTION_MARKER}」が残っている`);
  }

  const tableMetrics = parseMetricsTable(committedFtMap, config.validateFivePlaces);
  if (tableMetrics == null && committedFtMap.length > 0) {
    errors.push("ft-map.md の定量表を読めない");
  } else if (tableMetrics != null) {
    pushMetricError(errors, "仕様単位の件数", tableMetrics.totalUnits, quantities.totalUnits);
    pushMetricError(errors, "主 FT がある件数", tableMetrics.withMainFt, quantities.withMainFt);
    pushMetricError(errors, "回帰ピン候補の件数", tableMetrics.pinCandidates, quantities.pinCandidates);
    if (config.validateFivePlaces) {
      pushMetricError(
        errors,
        "5か所要否が `required` の件数",
        tableMetrics.requiredFive,
        quantities.requiredFive,
      );
    }
    pushMetricError(
      errors,
      "feature-tests/regression/ の試験本数",
      tableMetrics.regressionTestCount,
      quantities.regressionTestCount,
    );
  }

  if (errors.length === 0) {
    let generated = "";
    try {
      generated = renderFtMap(root, config, collectOpts);
    } catch (error) {
      errors.push(error instanceof Error ? error.message : String(error));
    }
    if (generated.length > 0 && generated !== committedFtMap) {
      errors.push(
        `ft-map.md が生成結果と一致しない。\`npm run ${config.generateNpmScript}\` を実行してください。`,
      );
    }
  }

  errors.push(
    ...validateRequiredFivePlacesCoverage(collected.catalog, collected.tests, config),
  );

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  const metricsTail = config.validateFivePlaces
    ? `units ${quantities.totalUnits}, main FT ${quantities.withMainFt}, pins ${quantities.pinCandidates}, required ${quantities.requiredFive}, regression tests ${quantities.regressionTestCount}`
    : `units ${quantities.totalUnits}, main FT ${quantities.withMainFt}, pins ${quantities.pinCandidates}, regression tests ${quantities.regressionTestCount}`;

  return {
    ok: true,
    errors: [],
    successLine: `${config.successLogLabel} (${metricsTail})`,
  };
}

function pushMetricError(
  errors: string[],
  label: string,
  tableValue: number,
  actual: number,
): void {
  if (tableValue !== actual) {
    errors.push(`${label}が表 ${tableValue} と実数 ${actual} で違う`);
  }
}

function parseMetricsTable(
  text: string,
  validateFivePlaces: boolean,
): {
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
  if (!mTotal || !mMain || !mPin || !mRegression) return null;
  if (validateFivePlaces && !mReq) return null;
  return {
    totalUnits: Number(mTotal[1]),
    withMainFt: Number(mMain[1]),
    pinCandidates: Number(mPin[1]),
    requiredFive: validateFivePlaces && mReq ? Number(mReq[1]) : 0,
    regressionTestCount: Number(mRegression[1]),
  };
}

export function missingFeatureFtMapConfigMessage(featureId: string): string {
  return (
    `機能 «${featureId}» の ft-map 設定がありません（` +
    `src/features/${featureId}/docs/spec-units.json があります）。` +
    `scripts/feature-ft-map-configs.ts に設定を追加してください。`
  );
}
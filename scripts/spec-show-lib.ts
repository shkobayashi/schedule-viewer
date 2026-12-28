import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { getFeatureFtMapConfig } from "./feature-ft-map-configs.ts";
import {
  buildCollectOptions,
  collectAnnotatedTests,
  formatFtRef,
  readSpecUnitsCatalog,
  type FtTestRef,
  type SpecUnit,
} from "./feature-ft-map.ts";
import { listFeaturesWithSpecUnits } from "./feature-ft-map-lib.ts";

export type SpecUnitForShow = {
  id: string;
  featureId: string;
  summary: string;
  mainFt: string[];
  noMainFtReason: string | null;
  catalogFeature: string;
};

export type CollectSpecUnitsForFeatureIdResult = {
  catalogPresent: boolean;
  units: SpecUnitForShow[];
};

export type FeatureSection = {
  id: string;
  title: string;
  heading: string;
  body: string;
};

export type ExtractFeatureSectionsResult =
  | { ok: true; sections: FeatureSection[] }
  | { ok: false; reason: string };

export type FeatureAnnotation = {
  file: string;
  name: string | null;
};

export type FormatSpecShowResult =
  | { ok: true; text: string }
  | { ok: false; reason: string };

const EXTERNAL_SPEC_REL = "docs/external-spec.md";

const CATALOG_FEATURE_DOC_FILES = [
  "AGENTS.md",
  "docs/spec-units.json",
  "docs/ft-map.md",
  "docs/testing.md",
] as const;

const FEATURE_ANNOTATION_SCAN_ROOTS = ["src", "scripts", "src-tauri"] as const;

const SOURCE_FILE_PATTERN = /\.(tsx?|mts|cts|mjs|cjs|js|rs)$/;

function isFeatureHeadingLine(line: string, featureId: string): boolean {
  const prefix = "### ";
  if (!line.startsWith(prefix)) {
    return false;
  }
  const rest = line.slice(prefix.length);
  if (!rest.startsWith(featureId)) {
    return false;
  }
  const afterId = rest.slice(featureId.length);
  return afterId.length === 0 || afterId.startsWith(" ");
}

function isSectionBoundary(line: string): boolean {
  return line.startsWith("### ") || line.startsWith("## ");
}

function trimTrailingEmptyLines(text: string): string {
  const lines = text.split("\n");
  while (lines.length > 0 && lines[lines.length - 1] === "") {
    lines.pop();
  }
  return lines.join("\n");
}

function parseHeading(line: string, featureId: string): { title: string; heading: string } {
  const heading = line;
  const rest = line.slice("### ".length + featureId.length);
  const title = rest.startsWith(" ") ? rest.slice(1) : "";
  return { title, heading };
}

/**
 * external-spec.md の全文から、機能 ID に一致する `###` 節を切り出す。
 */
export function extractFeatureSections(
  markdown: string,
  featureId: string,
): ExtractFeatureSectionsResult {
  if (!featureId) {
    return { ok: false, reason: "機能 ID が空です。" };
  }

  const lines = markdown.split("\n");
  const sections: FeatureSection[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!;
    if (!isFeatureHeadingLine(line, featureId)) {
      continue;
    }

    let end = lines.length;
    for (let j = i + 1; j < lines.length; j++) {
      if (isSectionBoundary(lines[j]!)) {
        end = j;
        break;
      }
    }

    const body = trimTrailingEmptyLines(lines.slice(i, end).join("\n"));
    const { title, heading } = parseHeading(line, featureId);
    sections.push({ id: featureId, title, heading, body });
  }

  if (sections.length === 0) {
    return {
      ok: false,
      reason: `機能 ID ${featureId} に一致する ### 見出しがありません。`,
    };
  }

  return { ok: true, sections };
}

function formatMainFtRef(file: string, name: string, config: NonNullable<ReturnType<typeof getFeatureFtMapConfig>>): string {
  return formatFtRef(file, name, config).slice(1, -1);
}

function mainFtForUnit(unitId: string, refsByUnit: Map<string, FtTestRef[]>, config: NonNullable<ReturnType<typeof getFeatureFtMapConfig>>): string[] {
  const refs = refsByUnit.get(unitId) ?? [];
  return refs.map((ref) => formatMainFtRef(ref.file, ref.name, config));
}

function refsByUnitFromTests(catalog: SpecUnit[], tests: FtTestRef[]): Map<string, FtTestRef[]> {
  const byUnit = new Map<string, FtTestRef[]>();
  for (const unit of catalog) {
    byUnit.set(unit.id, []);
  }
  for (const test of tests) {
    for (const id of test.unitIds) {
      byUnit.get(id)?.push(test);
    }
  }
  return byUnit;
}

/**
 * 仕様単位カタログから機能 ID に一致する単位と主 FT を集める。
 */
export function collectSpecUnitsForFeatureId(
  root: string,
  featureId: string,
): CollectSpecUnitsForFeatureIdResult {
  const units: SpecUnitForShow[] = [];

  for (const catalogFeature of listFeaturesWithSpecUnits(root)) {
    const config = getFeatureFtMapConfig(catalogFeature);
    const catalog = readSpecUnitsCatalog(root, `src/features/${catalogFeature}/docs/spec-units.json`).units;
    const matching = catalog.filter((unit) => unit.featureId === featureId);
    if (matching.length === 0) {
      continue;
    }

    let refsByUnit = new Map<string, FtTestRef[]>();
    if (config != null) {
      const collected = collectAnnotatedTests(root, config, buildCollectOptions(root, config, false));
      refsByUnit = refsByUnitFromTests(collected.catalog, collected.tests);
    }

    for (const unit of matching) {
      const mainFt =
        config != null ? mainFtForUnit(unit.id, refsByUnit, config) : [];
      units.push({
        id: unit.id,
        featureId: unit.featureId,
        summary: unit.summary,
        mainFt,
        noMainFtReason: unit.noMainFtReason,
        catalogFeature,
      });
    }
  }

  return {
    catalogPresent: units.length > 0,
    units,
  };
}

function pushUnique(paths: string[], next: string): void {
  if (!paths.includes(next)) {
    paths.push(next);
  }
}

function featureIdWordBoundaryPattern(featureId: string): RegExp {
  const escaped = featureId.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(?<![A-Za-z0-9-])${escaped}(?![A-Za-z0-9-])`);
}

function containsFeatureIdAsWord(text: string, featureId: string): boolean {
  return featureIdWordBoundaryPattern(featureId).test(text);
}

function uniqueCatalogFeaturesForFeature(root: string, featureId: string): string[] {
  const { units } = collectSpecUnitsForFeatureId(root, featureId);
  return [...new Set(units.map((unit) => unit.catalogFeature))].sort();
}

function mainFtTestFilesForFeature(root: string, featureId: string): string[] {
  const specResult = collectSpecUnitsForFeatureId(root, featureId);
  const files: string[] = [];

  for (const catalogFeature of [...new Set(specResult.units.map((unit) => unit.catalogFeature))].sort()) {
    const config = getFeatureFtMapConfig(catalogFeature);
    if (config == null) continue;

    const unitIds = new Set(
      specResult.units.filter((unit) => unit.catalogFeature === catalogFeature).map((unit) => unit.id),
    );
    const collected = collectAnnotatedTests(root, config, buildCollectOptions(root, config, false));
    for (const test of collected.tests) {
      if (test.unitIds.some((id) => unitIds.has(id))) {
        pushUnique(files, test.file);
      }
    }
  }

  return files;
}

/**
 * 機能 ID に関連する文書・試験ファイルのリポジトリ相対パスを固定順で返す。
 */
export function collectRelatedFiles(root: string, featureId: string): string[] {
  const paths: string[] = [];
  pushUnique(paths, EXTERNAL_SPEC_REL);

  for (const catalogFeature of uniqueCatalogFeaturesForFeature(root, featureId)) {
    const featureRoot = `src/features/${catalogFeature}`;
    for (const suffix of CATALOG_FEATURE_DOC_FILES) {
      const rel = `${featureRoot}/${suffix}`;
      if (existsSync(join(root, rel))) {
        pushUnique(paths, rel);
      }
    }

    const docsDir = join(root, featureRoot, "docs");
    if (existsSync(docsDir)) {
      const mdFiles = readdirSync(docsDir)
        .filter((name) => name.endsWith(".md"))
        .sort();
      for (const name of mdFiles) {
        const rel = `${featureRoot}/docs/${name}`;
        if (paths.includes(rel)) continue;
        const text = readFileSync(join(root, rel), "utf8");
        if (containsFeatureIdAsWord(text, featureId)) {
          pushUnique(paths, rel);
        }
      }
    }
  }

  for (const rel of mainFtTestFilesForFeature(root, featureId)) {
    pushUnique(paths, rel);
  }

  const annotatedFiles = [
    ...new Set(collectFeatureAnnotations(root, featureId).map((item) => item.file)),
  ].sort();
  for (const rel of annotatedFiles) {
    pushUnique(paths, rel);
  }

  return paths;
}

function parseFeatureAnnotationIds(line: string): string[] | null {
  const match = line.match(/^\s*\/\/\s*feature:\s*(.+?)\s*$/);
  if (match == null) {
    return null;
  }
  return match[1]
    .split(",")
    .map((id) => id.trim())
    .filter((id) => id.length > 0);
}

function annotationLineMatchesFeatureId(line: string, featureId: string): boolean {
  const ids = parseFeatureAnnotationIds(line);
  if (ids == null) {
    return false;
  }
  return ids.includes(featureId);
}

function isSkippableLineAfterFeature(line: string): boolean {
  const trimmed = line.trim();
  if (trimmed === "") {
    return true;
  }
  if (/^\s*\/\/\s*spec:/.test(line)) {
    return true;
  }
  if (/^\s*#\[[^\]]*\]/.test(line)) {
    return true;
  }
  return false;
}

function firstQuotedString(line: string): string | null {
  const match = line.match(/["'`]([^"'`]+)["'`]/);
  return match?.[1] ?? null;
}

function isBareItOrTestOpen(line: string): boolean {
  return (
    /\b(?:it|test)\s*\(/.test(line) &&
    !/\b(?:it|test)\.each\b/.test(line) &&
    firstQuotedString(line) == null
  );
}

function readMultilineItTestTitle(lines: string[], openLineIndex: number): string | null {
  for (let k = openLineIndex + 1; k < lines.length; k++) {
    const nextLine = lines[k]!;
    if (isSkippableLineAfterFeature(nextLine)) {
      continue;
    }
    const title = firstQuotedString(nextLine);
    if (title != null) {
      return title;
    }
    break;
  }
  return null;
}

function eachTitleFromLine(line: string): string | null {
  const invokeMatch = line.match(/\)\s*\(\s*(["'`])([^"'`]+)\1/);
  if (invokeMatch != null) {
    const title = invokeMatch[2]!;
    return title === "%s" ? null : title;
  }
  const trimmed = line.trim();
  if (/^["'`]/.test(trimmed) && !trimmed.startsWith("[")) {
    const quoted = firstQuotedString(line);
    if (quoted != null && quoted !== "%s") {
      return quoted;
    }
  }
  return null;
}

function readEachBlockTitle(lines: string[], eachLineIndex: number): string | null {
  for (let k = eachLineIndex; k < lines.length; k++) {
    const line = lines[k]!;
    if (k > eachLineIndex && isSkippableLineAfterFeature(line)) {
      continue;
    }
    const title = eachTitleFromLine(line);
    if (title != null) {
      return title;
    }
    if (/=>/.test(line)) {
      return null;
    }
  }
  return null;
}

function testNameFromLine(line: string): string | null {
  if (/\b(?:it|test)(?:\.each)?\b/.test(line)) {
    const quoted = firstQuotedString(line);
    if (quoted != null && quoted !== "%s") {
      return quoted;
    }
    if (/\b(?:it|test)\.each\b/.test(line)) {
      return null;
    }
  }
  const fnMatch = line.match(/^\s*fn\s+(\w+)/);
  return fnMatch?.[1] ?? null;
}

function readTestNameAfterAnnotation(lines: string[], annotationIndex: number): string | null {
  for (let j = annotationIndex + 1; j < lines.length; j++) {
    const candidate = lines[j]!;
    if (isSkippableLineAfterFeature(candidate)) {
      continue;
    }

    if (/\b(?:it|test)\.each\b/.test(candidate)) {
      return readEachBlockTitle(lines, j);
    }

    if (isBareItOrTestOpen(candidate)) {
      return readMultilineItTestTitle(lines, j);
    }

    const direct = testNameFromLine(candidate);
    if (direct != null) {
      return direct;
    }

    const fnMatch = candidate.match(/^\s*fn\s+(\w+)/);
    if (fnMatch) {
      return fnMatch[1] ?? null;
    }

    break;
  }
  return null;
}

function walkSourceFiles(current: string, root: string, onFile: (rel: string) => void): void {
  if (!existsSync(current)) return;
  for (const entry of readdirSync(current, { withFileTypes: true })) {
    const absolute = join(current, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === "node_modules" || entry.name === "target") continue;
      walkSourceFiles(absolute, root, onFile);
      continue;
    }
    if (!SOURCE_FILE_PATTERN.test(entry.name)) continue;
    onFile(relative(root, absolute).split("\\").join("/"));
  }
}

/**
 * `// feature:` 注釈と直後の試験名を収集する。
 */
export function collectFeatureAnnotations(root: string, featureId: string): FeatureAnnotation[] {
  const found: FeatureAnnotation[] = [];

  for (const scanRoot of FEATURE_ANNOTATION_SCAN_ROOTS) {
    walkSourceFiles(join(root, scanRoot), root, (rel) => {
      const absolute = join(root, rel);
      const lines = readFileSync(absolute, "utf8").split(/\r?\n/);
      for (let i = 0; i < lines.length; i++) {
        if (!annotationLineMatchesFeatureId(lines[i]!, featureId)) {
          continue;
        }
        const name = readTestNameAfterAnnotation(lines, i);
        found.push({ file: rel, name });
      }
    });
  }

  return found;
}

function formatSpecUnitsBlock(specResult: CollectSpecUnitsForFeatureIdResult): string[] {
  if (!specResult.catalogPresent) {
    return ["仕様単位: この機能 ID の spec-units.json は無い"];
  }

  const lines = ["仕様単位:"];
  for (const unit of specResult.units) {
    lines.push(`${unit.id}: ${unit.summary}`);
    if (unit.mainFt.length === 0) {
      lines.push("主 FT: なし");
      if (unit.noMainFtReason) {
        lines.push(unit.noMainFtReason);
      }
    } else {
      for (const ref of unit.mainFt) {
        lines.push(`主 FT: ${ref}`);
      }
    }
  }
  return lines;
}

function formatFeatureAnnotationsBlock(annotations: FeatureAnnotation[]): string[] {
  if (annotations.length === 0) {
    return ["機能 ID の試験（// feature:）: なし"];
  }
  const lines = ["機能 ID の試験（// feature:）:"];
  for (const item of annotations) {
    if (item.name == null) {
      lines.push(`${item.file}`);
    } else {
      lines.push(`${item.file}#${item.name}`);
    }
  }
  return lines;
}

/**
 * 機能 ID 1 件分の spec:show 表示テキストを組み立てる。
 */
export function formatSpecShow(root: string, featureId: string): FormatSpecShowResult {
  const externalSpec = readFileSync(join(root, EXTERNAL_SPEC_REL), "utf8");
  const sectionsResult = extractFeatureSections(externalSpec, featureId);
  if (!sectionsResult.ok) {
    return sectionsResult;
  }

  const lines: string[] = [`機能 ID: ${featureId}`, ""];
  for (const section of sectionsResult.sections) {
    lines.push(section.body, "");
  }

  lines.push(...formatSpecUnitsBlock(collectSpecUnitsForFeatureId(root, featureId)), "");
  lines.push(...formatFeatureAnnotationsBlock(collectFeatureAnnotations(root, featureId)), "");

  const related = collectRelatedFiles(root, featureId);
  lines.push("関連:");
  for (const rel of related) {
    lines.push(rel);
  }

  return { ok: true, text: lines.join("\n") };
}
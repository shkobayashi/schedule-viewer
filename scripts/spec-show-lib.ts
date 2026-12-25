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
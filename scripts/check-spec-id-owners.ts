/**
 * external-spec の ### 機能 ID と spec-units.json の featureId 持ち主を照合し、未掲載・重複見出しを報告する。
 */
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { listFeaturesWithSpecUnits } from "./feature-ft-map-lib.ts";

const EXTERNAL_SPEC_HEADING = /^### ([A-Z]+-\d+)\s/gm;

const scriptsDir = dirname(fileURLToPath(import.meta.url));
const defaultRoot = join(scriptsDir, "..");

export type SpecIdOwnersReport = {
  headingCount: number;
  headingIdCounts: Map<string, number>;
  uniqueHeadingIds: string[];
  ownedFeatureIds: Set<string>;
  duplicateHeadingIds: string[];
  unownedFeatureIds: string[];
};

/**
 * external-spec 本文から行頭 `### ID` の出現順に ID を集める。
 */
export function collectExternalSpecHeadingIds(text: string): string[] {
  const ids: string[] = [];
  for (const match of text.matchAll(EXTERNAL_SPEC_HEADING)) {
    ids.push(match[1]);
  }
  return ids;
}

type OwnedLoadResult =
  | { ok: true; owned: Set<string> }
  | { ok: false; message: string };

/**
 * 各 spec-units.json の unit.featureId を集める。空・欠落は無視する。
 */
export function loadOwnedFeatureIdsFromSpecUnits(root: string): OwnedLoadResult {
  const owned = new Set<string>();
  for (const feature of listFeaturesWithSpecUnits(root)) {
    const specPath = join(root, "src/features", feature, "docs/spec-units.json");
    let parsed: unknown;
    try {
      parsed = JSON.parse(readFileSync(specPath, "utf8"));
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error);
      return {
        ok: false,
        message: `spec-units.json を読めない (${specPath}): ${detail}`,
      };
    }
    if (parsed == null || typeof parsed !== "object") continue;
    const units = (parsed as { units?: unknown }).units;
    if (!Array.isArray(units)) continue;
    for (const unit of units) {
      if (unit == null || typeof unit !== "object") continue;
      const featureId = (unit as { featureId?: unknown }).featureId;
      if (typeof featureId !== "string") continue;
      const trimmed = featureId.trim();
      if (trimmed.length > 0) {
        owned.add(trimmed);
      }
    }
  }
  return { ok: true, owned };
}

export function buildSpecIdOwnersReport(
  headingIds: string[],
  owned: Set<string>,
): SpecIdOwnersReport {
  const counts = new Map<string, number>();
  for (const id of headingIds) {
    counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  const uniqueHeadingIds = [...counts.keys()].sort((a, b) => a.localeCompare(b));
  const duplicateHeadingIds = uniqueHeadingIds.filter((id) => (counts.get(id) ?? 0) >= 2);
  const unownedFeatureIds = uniqueHeadingIds.filter((id) => !owned.has(id));
  return {
    headingCount: headingIds.length,
    headingIdCounts: counts,
    uniqueHeadingIds,
    ownedFeatureIds: owned,
    duplicateHeadingIds,
    unownedFeatureIds,
  };
}

export function formatSpecIdOwnersReport(report: SpecIdOwnersReport): string {
  const lines: string[] = [];
  lines.push("check-spec-id-owners");
  lines.push(`見出し数: ${report.headingCount}`);
  lines.push(`一意の機能 ID 数: ${report.uniqueHeadingIds.length}`);
  lines.push(`spec-units.json の featureId に載っている機能 ID 数: ${report.ownedFeatureIds.size}`);
  lines.push("重複見出しの機能 ID:");
  if (report.duplicateHeadingIds.length === 0) {
    lines.push("  （なし）");
  } else {
    for (const id of report.duplicateHeadingIds) {
      const count = report.headingIdCounts.get(id) ?? 0;
      lines.push(`  ${id}（${count} 回）`);
    }
  }
  lines.push("持ち主の無い機能 ID:");
  if (report.unownedFeatureIds.length === 0) {
    lines.push("  （なし）");
  } else {
    for (const id of report.unownedFeatureIds) {
      lines.push(`  ${id}`);
    }
  }
  lines.push(`持ち主の無い件数: ${report.unownedFeatureIds.length}`);
  return lines.join("\n");
}

export function runSpecIdOwnersCheck(root: string): { ok: true; text: string } | { ok: false; message: string } {
  const externalPath = join(root, "docs/external-spec.md");
  if (!existsSync(externalPath)) {
    return { ok: false, message: `docs/external-spec.md が無い: ${externalPath}` };
  }
  let externalText: string;
  try {
    externalText = readFileSync(externalPath, "utf8");
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    return { ok: false, message: `docs/external-spec.md を読めない: ${detail}` };
  }
  const ownedResult = loadOwnedFeatureIdsFromSpecUnits(root);
  if (!ownedResult.ok) {
    return { ok: false, message: ownedResult.message };
  }
  const headingIds = collectExternalSpecHeadingIds(externalText);
  const report = buildSpecIdOwnersReport(headingIds, ownedResult.owned);
  return { ok: true, text: formatSpecIdOwnersReport(report) };
}

function main(): void {
  const root = process.argv[2] ?? defaultRoot;
  const result = runSpecIdOwnersCheck(root);
  if (!result.ok) {
    console.error("check-spec-id-owners failed:");
    console.error(`  ${result.message}`);
    process.exit(1);
  }
  console.log(result.text);
  process.exit(0);
}

main();
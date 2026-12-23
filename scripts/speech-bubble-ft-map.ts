/**
 * 吹き出し機能向け ft-map API（汎用コアの束縛と再 export）。
 */
import { speechBubbleFtMapConfig } from "./feature-ft-map-configs.ts";
import {
  buildCollectOptions,
  collectAnnotatedTests,
  type CollectAnnotatedTestsResult,
  type FtTestRef,
  type SpecUnit,
  readSpecUnitsCatalog as readCatalogAtPath,
  renderFtMap,
  assertFeatureTestsLayout as assertFeatureTestsLayoutCore,
  assertOutsideMainFtFilesDocumented as assertOutsideMainFtFilesDocumentedCore,
  computeFtMapQuantities,
  parseExternalSpecFeatureIds,
  parseSpecIdsFromLine,
  placesDetectedInFivePlaceSource,
  placesDetectedInTestName,
  validateCatalogUnitCoverage,
  validateRequiredFivePlacesCoverage as validateRequiredFivePlacesCoverageCore,
  validateSpecUnitsCatalog as validateSpecUnitsCatalogCore,
} from "./feature-ft-map.ts";

export const SPEC_UNITS_REL = speechBubbleFtMapConfig.specUnitsRel;
export const FT_MAP_REL = speechBubbleFtMapConfig.ftMapRel;
export const FEATURE_TESTS_DIR = speechBubbleFtMapConfig.featureTestsDir;
export const OUTSIDE_MAIN_FT_FILES = speechBubbleFtMapConfig.outsideMainFtFiles ?? [];

export type { SpecUnit, FtTestRef, CollectAnnotatedTestsResult };
export {
  parseSpecIdsFromLine,
  placesDetectedInTestName,
  placesDetectedInFivePlaceSource,
  computeFtMapQuantities,
  validateCatalogUnitCoverage,
  parseExternalSpecFeatureIds,
};

export function readSpecUnitsCatalog(root: string) {
  return readCatalogAtPath(root, SPEC_UNITS_REL);
}

function speechCollectOptions(root: string) {
  return buildCollectOptions(root, speechBubbleFtMapConfig, true);
}

export function collectAnnotatedSpeechBubbleTests(root: string): CollectAnnotatedTestsResult {
  return collectAnnotatedTests(root, speechBubbleFtMapConfig, speechCollectOptions(root));
}

export function renderSpeechBubbleFtMap(root: string): string {
  return renderFtMap(root, speechBubbleFtMapConfig, speechCollectOptions(root));
}

export function assertOutsideMainFtFilesDocumented(root: string): string[] {
  return assertOutsideMainFtFilesDocumentedCore(root, speechBubbleFtMapConfig);
}

export function assertFeatureTestsLayout(root: string): string[] {
  return assertFeatureTestsLayoutCore(root, FEATURE_TESTS_DIR);
}

export function validateSpecUnitsCatalog(root: string, catalog: SpecUnit[]): string[] {
  return validateSpecUnitsCatalogCore(root, catalog, speechBubbleFtMapConfig);
}

export function validateRequiredFivePlacesCoverage(
  catalog: SpecUnit[],
  tests: FtTestRef[],
): string[] {
  return validateRequiredFivePlacesCoverageCore(catalog, tests, speechBubbleFtMapConfig);
}
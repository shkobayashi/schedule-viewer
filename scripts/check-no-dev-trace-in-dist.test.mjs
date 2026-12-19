import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import {
  findDevTraceMarkers,
  scanDirectoryForDevTrace,
} from "./check-no-dev-trace-in-dist.mjs";

test("dev trace markers are found and clean text is not", () => {
  assert.deepEqual(findDevTraceMarkers("ポインター操作を記録する"), [
    "ポインター操作を記録する",
  ]);
  assert.ok(
    findDevTraceMarkers("x speech-bubble-pointer-trace y").includes(
      "speech-bubble-pointer-trace",
    ),
  );
  assert.deepEqual(
    findDevTraceMarkers("drag-start selection-apply save_colors_json"),
    [],
  );
  assert.deepEqual(findDevTraceMarkers("no trace here"), []);

  const base = mkdtempSync(join(tmpdir(), "check-no-dev-trace-"));

  const dirtyDir = join(base, "dirty");
  mkdirSync(dirtyDir);
  writeFileSync(join(dirtyDir, "only.txt"), "ポインター操作を記録する", "utf8");
  const dirtyHits = scanDirectoryForDevTrace(dirtyDir);
  assert.equal(dirtyHits.length, 1);
  assert.ok(dirtyHits[0].includes("ポインター操作を記録する"));

  const plainDir = join(base, "plain");
  mkdirSync(plainDir);
  writeFileSync(join(plainDir, "only.txt"), "plain", "utf8");
  assert.deepEqual(scanDirectoryForDevTrace(plainDir), []);
});
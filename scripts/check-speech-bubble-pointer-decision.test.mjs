import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import test from "node:test";
import { findSpeechBubblePointerDecisionViolations } from "./check-speech-bubble-pointer-decision.mjs";

const repo = join(new URL("..", import.meta.url).pathname);

const speechBubbleBoxPath =
  "src/features/speech-bubble/components/SpeechBubbleBox.tsx";
const sidebarBubblesPath =
  "src/features/speech-bubble/components/SidebarBubbles.tsx";
const speechBubbleLayerPath =
  "src/features/speech-bubble/components/SpeechBubbleLayer.tsx";
const selectionGesturePath =
  "src/features/speech-bubble/hooks/useSpeechBubbleSelectionGesture.ts";

function readRepoFile(relative) {
  return readFileSync(join(repo, relative), "utf8");
}

function loadRealThreeFileTexts() {
  return {
    [speechBubbleBoxPath]: readRepoFile(speechBubbleBoxPath),
    [sidebarBubblesPath]: readRepoFile(sidebarBubblesPath),
    [speechBubbleLayerPath]: readRepoFile(speechBubbleLayerPath),
  };
}

test("check-speech-bubble-pointer-decision exits 0 on repository sources", () => {
  const result = spawnSync(
    "node",
    ["scripts/check-speech-bubble-pointer-decision.mjs"],
    {
      encoding: "utf8",
      cwd: repo,
    },
  );
  assert.equal(
    result.status,
    0,
    result.stderr || result.stdout || "check-speech-bubble-pointer-decision failed",
  );
});

test("missing speechBubbleCollapseToggleDecision in SpeechBubbleBox is a violation", () => {
  const sources = loadRealThreeFileTexts();
  sources[speechBubbleBoxPath] = sources[speechBubbleBoxPath].replaceAll(
    "speechBubbleCollapseToggleDecision(",
    "",
  );
  const violations = findSpeechBubblePointerDecisionViolations(sources);
  assert.ok(
    violations.some((v) => v.includes(speechBubbleBoxPath)),
    violations.join("; "),
  );
});

test("missing speechBubblePointerModifiers call in selection gesture is a violation", () => {
  const sources = loadRealThreeFileTexts();
  sources[selectionGesturePath] = readRepoFile(selectionGesturePath).replaceAll(
    "speechBubblePointerModifiers(",
    "",
  );
  const violations = findSpeechBubblePointerDecisionViolations(sources);
  assert.ok(
    violations.some((v) => v.includes(selectionGesturePath)),
    violations.join("; "),
  );
});

test("only one modifiers speechBubblePointerModifiers in selection gesture is a violation", () => {
  const sources = loadRealThreeFileTexts();
  sources[selectionGesturePath] = readRepoFile(selectionGesturePath).replace(
    /modifiers:\s*speechBubblePointerModifiers\([^)]+\),/,
    "",
  );
  const violations = findSpeechBubblePointerDecisionViolations(sources);
  assert.ok(
    violations.some(
      (v) =>
        v.includes(selectionGesturePath) &&
        v.includes("modifiers: speechBubblePointerModifiers("),
    ),
    violations.join("; "),
  );
});

test("missing distancePx in SpeechBubbleBox is a violation", () => {
  const sources = loadRealThreeFileTexts();
  sources[speechBubbleBoxPath] = sources[speechBubbleBoxPath].replaceAll(
    "distancePx",
    "",
  );
  const violations = findSpeechBubblePointerDecisionViolations(sources);
  assert.ok(
    violations.some((v) => v.includes(speechBubbleBoxPath)),
    violations.join("; "),
  );
});

test("speechBubblePointerModifiers(pending) in selection gesture is a violation", () => {
  const sources = loadRealThreeFileTexts();
  sources[selectionGesturePath] = readRepoFile(selectionGesturePath).replace(
    /modifiers:\s*speechBubblePointerModifiers\([^)]+\),/,
    "modifiers: speechBubblePointerModifiers(pending),",
  );
  const violations = findSpeechBubblePointerDecisionViolations(sources);
  assert.ok(
    violations.some(
      (v) =>
        v.includes(selectionGesturePath) &&
        v.includes(
          "speechBubblePointerModifiers argument must be the event modifiers, not pending",
        ),
    ),
    violations.join("; "),
  );
});

test("speechBubblePointerModifiers(pending.shiftKey) in selection gesture is a violation", () => {
  const sources = loadRealThreeFileTexts();
  sources[selectionGesturePath] = readRepoFile(selectionGesturePath).replace(
    /modifiers:\s*speechBubblePointerModifiers\([^)]+\),/,
    "modifiers: speechBubblePointerModifiers({ shiftKey: pending.shiftKey, ctrlKey: pending.ctrlKey, metaKey: pending.metaKey }),",
  );
  const violations = findSpeechBubblePointerDecisionViolations(sources);
  assert.ok(
    violations.some(
      (v) =>
        v.includes(selectionGesturePath) &&
        v.includes(
          "speechBubblePointerModifiers argument must be the event modifiers, not pending",
        ),
    ),
    violations.join("; "),
  );
});

test("stopCollapsedMarker string in scanned file is a violation", () => {
  const sources = loadRealThreeFileTexts();
  sources[sidebarBubblesPath] =
    sources[sidebarBubblesPath] + "\n// stopCollapsedMarker\n";
  const violations = findSpeechBubblePointerDecisionViolations(sources);
  assert.ok(
    violations.some(
      (v) =>
        v.includes(sidebarBubblesPath) &&
        v.includes("stopCollapsedMarker"),
    ),
    violations.join("; "),
  );
});
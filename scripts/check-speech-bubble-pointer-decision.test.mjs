import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import test from "node:test";
import { findSpeechBubblePointerDecisionViolations } from "./check-speech-bubble-pointer-decision.mjs";

const repo = join(new URL("..", import.meta.url).pathname);

const speechBubbleBoxPath = "src/components/SpeechBubbleBox.tsx";
const sidebarBubblesPath = "src/components/SidebarBubbles.tsx";
const speechBubbleLayerPath = "src/components/SpeechBubbleLayer.tsx";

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

test("missing stopCollapsedMarker={true} in SidebarBubbles is a violation", () => {
  const sources = loadRealThreeFileTexts();
  sources[sidebarBubblesPath] = sources[sidebarBubblesPath].replace(
    "stopCollapsedMarker={true}",
    "",
  );
  const violations = findSpeechBubblePointerDecisionViolations(sources);
  assert.ok(
    violations.some((v) => v.includes(sidebarBubblesPath)),
    violations.join("; "),
  );
});

test("missing stopCollapsedMarker={false} in SpeechBubbleLayer is a violation", () => {
  const sources = loadRealThreeFileTexts();
  sources[speechBubbleLayerPath] = sources[speechBubbleLayerPath].replace(
    "stopCollapsedMarker={false}",
    "",
  );
  const violations = findSpeechBubblePointerDecisionViolations(sources);
  assert.ok(
    violations.some((v) => v.includes(speechBubbleLayerPath)),
    violations.join("; "),
  );
});
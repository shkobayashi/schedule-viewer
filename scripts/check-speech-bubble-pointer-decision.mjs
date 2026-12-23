#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

const files = [
  "src/features/speech-bubble/components/SidebarBubbles.tsx",
  "src/features/speech-bubble/components/SpeechBubblePaintedBoxes.tsx",
  "src/features/speech-bubble/components/SpeechBubbleLayer.tsx",
  "src/features/speech-bubble/components/SpeechBubbleBox.tsx",
  "src/features/speech-bubble/components/ChartBarBubbles.tsx",
  "src/features/speech-bubble/components/ChartMilestoneBubbles.tsx",
  "src/features/speech-bubble/components/ChartLinkBubbles.tsx",
  "src/features/speech-bubble/components/ChartBubbleRetargetChrome.tsx",
  "src/features/speech-bubble/hooks/useSpeechBubbleSelectionGesture.ts",
  "src/features/speech-bubble/hooks/useSpeechBubbleBoxInteraction.ts",
  "src/features/speech-bubble/hooks/useSidebarBubbleRetarget.ts",
];

const patterns = [
  /\.closest\(/,
  /\.matches\(/,
  /\.classList/,
  /event\.target\s*!==\s*event\.currentTarget/,
  /event\.target\s*===\s*event\.currentTarget/,
];

const requiredSnippets = [
  {
    file: "src/features/speech-bubble/components/SpeechBubbleBox.tsx",
    snippet: "speechBubbleCollapseToggleDecision(",
  },
  {
    file: "src/features/speech-bubble/components/SpeechBubbleBox.tsx",
    snippet: "distancePx",
  },
  {
    file: "src/features/speech-bubble/hooks/useSpeechBubbleSelectionGesture.ts",
    snippet: "speechBubblePointerModifiers(",
  },
];

/**
 * @param {Record<string, string>} sources relative path -> file text
 * @returns {string[]}
 */
export function findSpeechBubblePointerDecisionViolations(sources) {
  const violations = [];

  for (const relative of files) {
    if (!Object.hasOwn(sources, relative)) {
      continue;
    }
    const source = sources[relative];
    for (const pattern of patterns) {
      if (pattern.test(source)) {
        violations.push(`${relative}: forbidden pattern ${pattern}`);
      }
    }
    if (source.includes("stopCollapsedMarker")) {
      violations.push(`${relative}: forbidden string stopCollapsedMarker`);
    }
  }

  for (const { file, snippet } of requiredSnippets) {
    if (!Object.hasOwn(sources, file)) {
      continue;
    }
    if (!sources[file].includes(snippet)) {
      violations.push(`${file}: missing required snippet ${snippet}`);
    }
  }

  const selectionGestureFile =
    "src/features/speech-bubble/hooks/useSpeechBubbleSelectionGesture.ts";
  if (Object.hasOwn(sources, selectionGestureFile)) {
    const modifierCalls = sources[selectionGestureFile].match(
      /modifiers:\s*speechBubblePointerModifiers\(/g,
    );
    const count = modifierCalls?.length ?? 0;
    if (count < 2) {
      violations.push(
        `${selectionGestureFile}: expected at least 2 modifiers: speechBubblePointerModifiers( calls, found ${count}`,
      );
    }

    const pendingViolationMessage = `${selectionGestureFile}: speechBubblePointerModifiers argument must be the event modifiers, not pending`;
    const modifierArgPattern = /speechBubblePointerModifiers\(([^)]*)\)/g;
    let argMatch;
    while ((argMatch = modifierArgPattern.exec(sources[selectionGestureFile])) !== null) {
      if (argMatch[1].includes("pending")) {
        violations.push(pendingViolationMessage);
        break;
      }
    }
  }

  return violations;
}

function main() {
  /** @type {Record<string, string>} */
  const sources = {};
  for (const relative of files) {
    sources[relative] = readFileSync(join(root, relative), "utf8");
  }

  const violations = findSpeechBubblePointerDecisionViolations(sources);
  for (const message of violations) {
    console.error(message);
  }
  process.exit(violations.length > 0 ? 1 : 0);
}

const isDirectRun =
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href;

if (isDirectRun) {
  main();
}
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const modelDir = path.dirname(fileURLToPath(import.meta.url));
const srcRoot = path.join(modelDir, "../../..");

const filesToScan = [
  path.join(modelDir, "bubbleSnapAnchor.ts"),
  path.join(modelDir, "chartBubbleRetarget.ts"),
  path.join(srcRoot, "features/speech-bubble/components/ChartBubbleRetargetChrome.tsx"),
  path.join(srcRoot, "features/speech-bubble/components/SidebarBubbles.tsx"),
  path.join(srcRoot, "features/speech-bubble/operations/speechBubbleAddMenu.ts"),
] as const;

const forbiddenTerms = ["target.kind", "candidate.kind", "linkKind"] as const;

describe("bubbleSnapGeneric guard", () => {
  it("bubbleSnapCode_doesNotBranchOnTargetKind", () => {
    for (const filePath of filesToScan) {
      const source = readFileSync(filePath, "utf8");
      const fileName = path.basename(filePath);
      for (const term of forbiddenTerms) {
        if (source.includes(term)) {
          expect.fail(`${fileName}: ${term}`);
        }
      }
    }
  });
});
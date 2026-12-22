import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("speechBubbleFill guard", () => {
  it("speechBubbleFill_guardRejectsFillOnBody", () => {
    const boxSrc = readFileSync("src/features/speech-bubble/components/SpeechBubbleBox.tsx", "utf8");
    const speechBubbleTextStart = boxSrc.indexOf("export function SpeechBubbleText");
    expect(speechBubbleTextStart).toBeGreaterThanOrEqual(0);
    const fromSpeechBubbleText = boxSrc.slice(speechBubbleTextStart);
    expect(fromSpeechBubbleText.includes("backgroundColor")).toBe(false);
    expect(fromSpeechBubbleText.includes("bodyFillStyle")).toBe(false);
    expect(fromSpeechBubbleText.includes("background")).toBe(false);

    const appCss = readFileSync("src/App.css", "utf8");
    expect(appCss.includes("sidebar-bubble--custom-fill")).toBe(false);
    const bodyRuleStart = appCss.indexOf(".sidebar-bubble-body {");
    expect(bodyRuleStart).toBeGreaterThanOrEqual(0);
    const bodyRuleEnd = appCss.indexOf("}", bodyRuleStart);
    expect(bodyRuleEnd).toBeGreaterThan(bodyRuleStart);
    const bodyRule = appCss.slice(bodyRuleStart, bodyRuleEnd + 1);
    expect(bodyRule.includes("width: 100%")).toBe(true);
    expect(bodyRule.includes("background: transparent")).toBe(true);
    expect(bodyRule.includes("8px")).toBe(false);

    const sidebarBubblesSrc = readFileSync("src/features/speech-bubble/components/SidebarBubbles.tsx", "utf8");
    expect(sidebarBubblesSrc.includes("bodyFillStyle")).toBe(false);
    const layerSrc = readFileSync("src/features/speech-bubble/components/SpeechBubbleLayer.tsx", "utf8");
    expect(layerSrc.includes("bodyFillStyle")).toBe(false);
    const paintedBoxesSrc = readFileSync(
      "src/features/speech-bubble/components/SpeechBubblePaintedBoxes.tsx",
      "utf8",
    );
    expect(paintedBoxesSrc.includes("bodyFillStyle")).toBe(false);
  });
});
import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, it } from "node:test";
import { ESLint, RuleTester } from "eslint";
import tseslint from "typescript-eslint";
import noSnapKindBranch from "./eslint-rules/speech-bubble/no-snap-kind-branch.js";
import noScrollXMathOutsideHelper from "./eslint-rules/speech-bubble/no-scroll-x-math-outside-helper.js";
import noFillOnBody from "./eslint-rules/speech-bubble/no-fill-on-body.js";

const repoRootResolved = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);

const ruleTester = new RuleTester({
  languageOptions: {
    parser: tseslint.parser,
    parserOptions: {
      ecmaVersion: 2022,
      sourceType: "module",
      ecmaFeatures: { jsx: true },
    },
  },
});

const snapTargetFile =
  "src/features/speech-bubble/model/bubbleSnapAnchor.ts";

describe("speech-bubble eslint rules (RuleTester)", () => {
  ruleTester.run("no-snap-kind-branch", noSnapKindBranch, {
    valid: [
      {
        code: "const x = decision.kind;",
        filename: snapTargetFile,
      },
      {
        code: "// target.kind is not code\nconst y = 1;",
        filename: snapTargetFile,
      },
    ],
    invalid: [
      {
        code: "const x = target.kind;",
        filename: snapTargetFile,
        errors: [{ messageId: "forbidden" }],
      },
      {
        code: "const x = candidate.kind;",
        filename: snapTargetFile,
        errors: [{ messageId: "forbidden" }],
      },
      {
        code: "if (linkKind) {}",
        filename: snapTargetFile,
        errors: [{ messageId: "forbidden" }],
      },
      {
        code: "const x = bubble.target.kind;",
        filename: snapTargetFile,
        errors: [{ messageId: "forbidden" }],
      },
      {
        code: "const x = bubble.candidate.kind;",
        filename: snapTargetFile,
        errors: [{ messageId: "forbidden" }],
      },
      {
        code: "const x = target?.kind;",
        filename: snapTargetFile,
        errors: [{ messageId: "forbidden" }],
      },
    ],
  });

  const layoutFile =
    "src/features/speech-bubble/model/chartBarBubbleLayout.ts";
  const appFile = "src/app/App.tsx";

  ruleTester.run(
    "no-scroll-x-math-outside-helper (layout)",
    noScrollXMathOutsideHelper,
    {
      valid: [
        {
          code: "chartBubbleViewportX(x, scrollX, \"viewport\");",
          filename: layoutFile,
        },
        {
          code: "fn(scrollX);",
          filename: layoutFile,
        },
      ],
      invalid: [
        {
          code: "const a = x + scrollX;",
          filename: layoutFile,
          errors: [{ messageId: "layout" }],
        },
        {
          code: "const b = x - scrollX;",
          filename: layoutFile,
          errors: [{ messageId: "layout" }],
        },
        {
          code: "const c = env.scrollX + 1;",
          filename: layoutFile,
          errors: [{ messageId: "layout" }],
        },
        {
          code: "const a = x + scrollX * 2;",
          filename: layoutFile,
          errors: [{ messageId: "layout" }],
        },
        {
          code: "const a = x + -scrollX;",
          filename: layoutFile,
          errors: [{ messageId: "layout" }],
        },
        {
          code: "const a = x + +scrollX;",
          filename: layoutFile,
          errors: [{ messageId: "layout" }],
        },
        {
          code: "const a = x + (scrollX as number);",
          filename: layoutFile,
          errors: [{ messageId: "layout" }],
        },
        {
          code: "const a = x + scrollX!;",
          filename: layoutFile,
          errors: [{ messageId: "layout" }],
        },
        {
          code: "let scrollX = 0; scrollX += 1;",
          filename: layoutFile,
          errors: [{ messageId: "layout" }],
        },
        {
          code: "let scrollX = 0; scrollX -= 1;",
          filename: layoutFile,
          errors: [{ messageId: "layout" }],
        },
      ],
    },
  );

  ruleTester.run("no-scroll-x-math-outside-helper (App)", noScrollXMathOutsideHelper, {
    valid: [
      {
        code: "const px = dateToX(d);",
        filename: appFile,
      },
    ],
    invalid: [
      {
        code: "const px = dateToX(d) + scrollX;",
        filename: appFile,
        errors: [{ messageId: "app" }],
      },
      {
        code: "const px = dateToX(d) - scrollX;",
        filename: appFile,
        errors: [{ messageId: "app" }],
      },
      {
        code: "const px = dateToX(d) + scrollX * 1;",
        filename: appFile,
        errors: [{ messageId: "app" }],
      },
      {
        code: "const px = dateToX(d) + (scrollX as number);",
        filename: appFile,
        errors: [{ messageId: "app" }],
      },
    ],
  });

  const boxFile =
    "src/features/speech-bubble/components/SpeechBubbleBox.tsx";

  ruleTester.run("no-fill-on-body", noFillOnBody, {
    valid: [
      {
        code: `
function speechBubbleShellFillStyle(chromeStyle) {
  if (chromeStyle.backgroundColor != null) {
    return { backgroundColor: chromeStyle.backgroundColor };
  }
  return {};
}
export function SpeechBubbleText() {
  return <div className="sidebar-bubble-body" style={{ userSelect: "none" }} />;
}
`,
        filename: boxFile,
      },
      {
        code: `
export function SpeechBubbleText() {
  return <div className="sidebar-bubble-body" />;
}
`,
        filename: boxFile,
      },
    ],
    invalid: [
      {
        code: `
function before() {}
export function SpeechBubbleText() {
  return <div style={{ backgroundColor: "red" }} />;
}
`,
        filename: boxFile,
        errors: [{ messageId: "forbidden" }],
      },
      {
        code: `
export function SpeechBubbleText() {
  const bodyFillStyle = {};
  return <div />;
}
`,
        filename: boxFile,
        errors: [{ messageId: "forbidden" }],
      },
      {
        code: `
export function SpeechBubbleText() {
  return <div style={{ background: "red" }} />;
}
`,
        filename: boxFile,
        errors: [{ messageId: "forbidden" }],
      },
      {
        code: `
export function SpeechBubbleText() {
  return <div style={{ backgroundImage: "url(x)" }} />;
}
`,
        filename: boxFile,
        errors: [{ messageId: "forbidden" }],
      },
      {
        code: `
export function SpeechBubbleText() {
  return <div style={{ ['background']: 'red' }} />;
}
`,
        filename: boxFile,
        errors: [{ messageId: "forbidden" }],
      },
      {
        code: `
export function SpeechBubbleText() {
  return <div style={{ ['backgroundImage']: 'url(x)' }} />;
}
`,
        filename: boxFile,
        errors: [{ messageId: "forbidden" }],
      },
    ],
  });
});

describe("speech-bubble eslint rules (eslint.config.js file globs)", () => {
  const eslint = new ESLint({ cwd: repoRootResolved });

  /**
   * @param {Awaited<ReturnType<ESLint["lintText"]>>} results
   * @param {string} ruleId
   */
  function ruleErrors(results, ruleId) {
    return results.flatMap((r) =>
      r.messages.filter((m) => m.ruleId === ruleId),
    );
  }

  const snapConfiguredFiles = [
    "src/features/speech-bubble/model/bubbleSnapAnchor.ts",
    "src/features/speech-bubble/model/chartBubbleRetarget.ts",
    "src/features/speech-bubble/components/ChartBubbleRetargetChrome.tsx",
    "src/features/speech-bubble/components/SidebarBubbles.tsx",
    "src/features/speech-bubble/operations/speechBubbleAddMenu.ts",
  ];

  for (const rel of snapConfiguredFiles) {
    // feature: EDIT-24
    it(`runs snap rule on ${rel}`, async () => {
      const results = await eslint.lintText("const x = target.kind;", {
        filePath: path.join(repoRootResolved, rel),
      });
      assert.ok(
        ruleErrors(results, "speech-bubble/no-snap-kind-branch").length >= 1,
      );
    });
  }

  // feature: EDIT-24
  it("does not run snap rule outside configured files", async () => {
    const offTarget =
      "src/features/speech-bubble/model/chartBarBubbleLayout.ts";
    const results = await eslint.lintText("const x = target.kind;", {
      filePath: path.join(repoRootResolved, offTarget),
    });
    assert.equal(
      ruleErrors(results, "speech-bubble/no-snap-kind-branch").length,
      0,
    );
  });

  const scrollLayoutOffTargetFiles = [
    "src/features/speech-bubble/model/chartLinkBubbleLayout.ts",
    "src/features/speech-bubble/model/chartMilestoneBubbleLayout.ts",
    "src/features/speech-bubble/model/chartBarBubbleLayout.ts",
    "src/features/speech-bubble/model/chartBubbleRetarget.ts",
    "src/features/speech-bubble/components/ChartMilestoneBubbles.tsx",
    "src/features/speech-bubble/components/ChartBarBubbles.tsx",
    "src/features/speech-bubble/components/ChartLinkBubbles.tsx",
  ];

  for (const rel of scrollLayoutOffTargetFiles) {
    // feature: EDIT-24
    it(`does not run speech-bubble scroll layout rule on ${rel}`, async () => {
      const results = await eslint.lintText("const a = x + scrollX;", {
        filePath: path.join(repoRootResolved, rel),
      });
      assert.equal(
        ruleErrors(results, "speech-bubble/no-scroll-x-math-outside-helper")
          .length,
        0,
      );
    });
  }

  // feature: EDIT-24
  it("runs scroll layout rule on src/app/App.tsx", async () => {
    const appPath = path.join(repoRootResolved, "src/app/App.tsx");
    const results = await eslint.lintText("const px = dateToX(d) + scrollX;", {
      filePath: appPath,
    });
    assert.ok(
      ruleErrors(results, "speech-bubble/no-scroll-x-math-outside-helper")
        .length >= 1,
    );
  });

  // feature: EDIT-24
  it("does not run speech-bubble scroll layout rule on chartBubbleViewport.ts", async () => {
    const viewportPath = path.join(
      repoRootResolved,
      "src/features/speech-bubble/model/chartBubbleViewport.ts",
    );
    const src = readFileSync(viewportPath, "utf8");
    const results = await eslint.lintText(src, { filePath: viewportPath });
    assert.equal(
      ruleErrors(results, "speech-bubble/no-scroll-x-math-outside-helper")
        .length,
      0,
    );
  });

  // feature: EDIT-24
  it("does not run scroll layout rule on layout test files", async () => {
    const testPath = path.join(
      repoRootResolved,
      "src/features/speech-bubble/model/chartBarBubbleLayout.test.ts",
    );
    const results = await eslint.lintText("const a = x + scrollX;", {
      filePath: testPath,
    });
    assert.equal(
      ruleErrors(results, "speech-bubble/no-scroll-x-math-outside-helper")
        .length,
      0,
    );
  });

  // feature: EDIT-24
  it("does not run scroll layout rule outside App.tsx for dateToX scrollX math", async () => {
    const hookPath = path.join(repoRootResolved, "src/app/layout/useTimelineView.ts");
    const neutral = await eslint.lintText("const a = x + scrollX;", {
      filePath: hookPath,
    });
    assert.equal(
      ruleErrors(neutral, "speech-bubble/no-scroll-x-math-outside-helper")
        .length,
      0,
    );
  });

  const fillConfiguredFiles = [
    {
      rel: "src/features/speech-bubble/components/SpeechBubbleBox.tsx",
      snippet: `
export function SpeechBubbleText() {
  return <div style={{ backgroundColor: "red" }} />;
}
`,
    },
    {
      rel: "src/features/speech-bubble/components/SidebarBubbles.tsx",
      snippet: `
export function SidebarBubbles() {
  const bodyFillStyle = {};
  return null;
}
`,
    },
    {
      rel: "src/features/speech-bubble/components/SpeechBubbleLayer.tsx",
      snippet: `
export function SpeechBubbleLayer() {
  const bodyFillStyle = {};
  return null;
}
`,
    },
    {
      rel: "src/features/speech-bubble/components/SpeechBubblePaintedBoxes.tsx",
      snippet: `
export function SpeechBubblePaintedBoxes() {
  const bodyFillStyle = {};
  return null;
}
`,
    },
  ];

  for (const { rel, snippet } of fillConfiguredFiles) {
    // feature: EDIT-24
    it(`runs fill rule on ${rel}`, async () => {
      const results = await eslint.lintText(snippet, {
        filePath: path.join(repoRootResolved, rel),
      });
      assert.ok(ruleErrors(results, "speech-bubble/no-fill-on-body").length >= 1);
    });
  }

  const fillTargetPathsNoDecisionKindFalsePositive = [
    "src/features/speech-bubble/components/SidebarBubbles.tsx",
    "src/features/speech-bubble/components/SpeechBubbleLayer.tsx",
    "src/features/speech-bubble/components/SpeechBubblePaintedBoxes.tsx",
  ];

  for (const rel of fillTargetPathsNoDecisionKindFalsePositive) {
    // feature: EDIT-24
    it(`does not run fill rule for decision.kind only in ${path.basename(rel)}`, async () => {
      const filePath = path.join(repoRootResolved, rel);
      const results = await eslint.lintText("const x = decision.kind;", {
        filePath,
      });
      assert.equal(ruleErrors(results, "speech-bubble/no-fill-on-body").length, 0);
    });
  }

  // feature: EDIT-24
  it("does not run fill rule on ChartBarBubbles", async () => {
    const offPath = path.join(
      repoRootResolved,
      "src/features/speech-bubble/components/ChartBarBubbles.tsx",
    );
    const off = await eslint.lintText(
      `
export function ChartBarBubbles() {
  const bodyFillStyle = {};
  return null;
}
`,
      { filePath: offPath },
    );
    assert.equal(ruleErrors(off, "speech-bubble/no-fill-on-body").length, 0);
  });

  const configuredTargetFiles = [
    "src/features/speech-bubble/model/bubbleSnapAnchor.ts",
    "src/features/speech-bubble/model/chartBubbleRetarget.ts",
    "src/features/speech-bubble/components/ChartBubbleRetargetChrome.tsx",
    "src/features/speech-bubble/components/SidebarBubbles.tsx",
    "src/features/speech-bubble/operations/speechBubbleAddMenu.ts",
    "src/features/speech-bubble/components/SpeechBubbleBox.tsx",
    "src/features/speech-bubble/components/SpeechBubbleLayer.tsx",
    "src/features/speech-bubble/components/SpeechBubblePaintedBoxes.tsx",
    "src/app/App.tsx",
  ];

  // feature: EDIT-24
  it("current repository targets have zero speech-bubble rule errors", async () => {
    for (const rel of configuredTargetFiles) {
      const abs = path.join(repoRootResolved, rel);
      const source = readFileSync(abs, "utf8");
      const results = await eslint.lintText(source, { filePath: abs });
      const bubbleErrors = results.flatMap((r) =>
        r.messages.filter((m) => m.ruleId?.startsWith("speech-bubble/")),
      );
      assert.equal(
        bubbleErrors.length,
        0,
        `${rel}: ${bubbleErrors.map((e) => e.message).join("; ")}`,
      );
    }
  });
});
import js from "@eslint/js";
import globals from "globals";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";
import tseslint from "typescript-eslint";

/** 機能外から import してよい speech-bubble モジュール（拡張子なし・パスは features/speech-bubble/ 以降） */
const speechBubblePublicImportPath =
  "(?:model/bubbles|model/bubbleLayout|model/bubbleLinkTarget|model/bubbleSnapAnchor|model/bubbleScheduleDiff|model/baselineDiffsBubbles|model/chartBarBubbleLayout|model/chartMilestoneBubbleLayout|model/chartLinkBubbleLayout|model/chartBubbleRetarget|model/exportSpeechBubble|model/speechBubbleSelection|model/speechBubbleVisibility|components/SidebarBubbles|components/ChartBarBubbles|components/ChartMilestoneBubbles|components/ChartLinkBubbles|components/SidebarChartBarRetargetOverlay|components/SpeechBubblePointerTraceSettings|hooks/useSpeechBubblePointerTrace|hooks/useSpeechBubbleDragInteractionLock|operations/speechBubbleAddMenu|test/expectExpandedBubbleBorderWidths)";

const speechBubbleExternalImportPattern = {
  regex: `features/speech-bubble/(?!(?:${speechBubblePublicImportPath})(?:\\.tsx?)?$).+`,
  message:
    "features/speech-bubble の公開モジュール以外は機能外から import しない（一覧の正は eslint.config.js）",
};

export default tseslint.config(
  { ignores: ["dist", "src-tauri", "mockup", ".cursor"] },
  {
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    files: ["**/*.{ts,tsx}"],
    languageOptions: {
      ecmaVersion: 2022,
      globals: globals.browser,
    },
    plugins: {
      "react-hooks": reactHooks,
      "react-refresh": reactRefresh,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      "react-hooks/set-state-in-effect": "off",
      "react-hooks/refs": "off",
      "react-hooks/immutability": "off",
      "react-refresh/only-export-components": [
        "warn",
        { allowConstantExport: true },
      ],
    },
  },
  {
    files: ["src/model/**/*.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: [
                "../hooks",
                "../hooks/**",
                "../components",
                "../components/**",
                "../operations",
                "../operations/**",
                "../../hooks",
                "../../hooks/**",
                "../../components",
                "../../components/**",
                "../../operations",
                "../../operations/**",
                "../features/speech-bubble/hooks",
                "../features/speech-bubble/hooks/**",
                "../features/speech-bubble/components",
                "../features/speech-bubble/components/**",
                "../features/speech-bubble/operations",
                "../features/speech-bubble/operations/**",
                "../../features/speech-bubble/hooks",
                "../../features/speech-bubble/hooks/**",
                "../../features/speech-bubble/components",
                "../../features/speech-bubble/components/**",
                "../../features/speech-bubble/operations",
                "../../features/speech-bubble/operations/**",
                "../../../features/speech-bubble/hooks",
                "../../../features/speech-bubble/hooks/**",
                "../../../features/speech-bubble/components",
                "../../../features/speech-bubble/components/**",
                "../../../features/speech-bubble/operations",
                "../../../features/speech-bubble/operations/**",
              ],
              message:
                "model は hooks / components / operations を import しない（internal-spec「段 8 の自動検査」）",
            },
            speechBubbleExternalImportPattern,
          ],
        },
      ],
    },
  },
  {
    files: ["src/hooks/**/*.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: [
                "../components",
                "../components/**",
                "../../components",
                "../../components/**",
                "../../../components",
                "../../../components/**",
                "../features/speech-bubble/components",
                "../features/speech-bubble/components/**",
                "../../features/speech-bubble/components",
                "../../features/speech-bubble/components/**",
                "../../../features/speech-bubble/components",
                "../../../features/speech-bubble/components/**",
              ],
              message:
                "hooks は components を import しない（internal-spec「段 8 の自動検査」）",
            },
            speechBubbleExternalImportPattern,
          ],
        },
      ],
    },
  },
  {
    files: ["src/operations/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: [
                "../hooks",
                "../hooks/**",
                "../components",
                "../components/**",
                "../../hooks",
                "../../hooks/**",
                "../../components",
                "../../components/**",
                "../features/speech-bubble/hooks",
                "../features/speech-bubble/hooks/**",
                "../features/speech-bubble/components",
                "../features/speech-bubble/components/**",
                "../../features/speech-bubble/hooks",
                "../../features/speech-bubble/hooks/**",
                "../../features/speech-bubble/components",
                "../../features/speech-bubble/components/**",
              ],
              message:
                "operations は hooks / components を import しない（internal-spec「コードの境界」）",
            },
            speechBubbleExternalImportPattern,
          ],
        },
      ],
    },
  },
  {
    files: [
      "src/components/**/*.{ts,tsx}",
      "src/*.{ts,tsx}",
      "src/test/**/*.{ts,tsx}",
      "src/hooks/**/*.tsx",
      "e2e/**/*.{ts,tsx}",
    ],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [speechBubbleExternalImportPattern],
        },
      ],
    },
  },
  {
    files: ["src/features/speech-bubble/model/**/*.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: [
                "../hooks",
                "../hooks/**",
                "../components",
                "../components/**",
                "../operations",
                "../operations/**",
                "../../hooks",
                "../../hooks/**",
                "../../components",
                "../../components/**",
                "../../operations",
                "../../operations/**",
                "../../../hooks",
                "../../../hooks/**",
                "../../../components",
                "../../../components/**",
                "../../../operations",
                "../../../operations/**",
              ],
              message:
                "機能 model は hooks / components / operations（機能・共有）を import しない（internal-spec「段 8 の自動検査」）",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["src/features/speech-bubble/hooks/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: [
                "../components",
                "../components/**",
                "../../components",
                "../../components/**",
                "../../../components",
                "../../../components/**",
              ],
              message:
                "機能 hooks は components を import しない（internal-spec「段 8 の自動検査」）",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["src/features/speech-bubble/operations/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: [
                "../hooks",
                "../hooks/**",
                "../components",
                "../components/**",
                "../../hooks",
                "../../hooks/**",
                "../../components",
                "../../components/**",
                "../../../hooks",
                "../../../hooks/**",
                "../../../components",
                "../../../components/**",
              ],
              message:
                "機能 operations は hooks / components（機能・共有）を import しない（internal-spec「コードの境界」）",
            },
          ],
        },
      ],
    },
  },
);

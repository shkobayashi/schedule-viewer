import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  test: {
    coverage: {
      provider: "v8",
      reporter: ["text-summary"],
      // 実測より約 1 ポイント下の整数。上げ下げは docs/development.md。
      thresholds: {
        lines: 68,
        functions: 67,
        branches: 58,
        statements: 64,
        "src/model/**": {
          lines: 80,
          functions: 85,
          branches: 65,
          statements: 72,
        },
        "src/core/catalog/**": {
          lines: 80,
          functions: 85,
          branches: 65,
          statements: 72,
        },
        "src/core/schedule/**": {
          lines: 80,
          functions: 85,
          branches: 65,
          statements: 72,
        },
        "src/shared/design/**": {
          lines: 80,
          functions: 85,
          branches: 65,
          statements: 72,
        },
        "src/shared/date/**": {
          lines: 80,
          functions: 85,
          branches: 65,
          statements: 72,
        },
        "src/shared/ui/textSelectionLock.ts": {
          lines: 80,
          functions: 85,
          branches: 65,
          statements: 72,
        },
        "src/features/speech-bubble/model/**": {
          lines: 80,
          functions: 85,
          branches: 65,
          statements: 72,
        },
        "src/features/milestone/model/**": {
          lines: 80,
          functions: 85,
          branches: 65,
          statements: 72,
        },
        "src/features/row/model/**": {
          lines: 80,
          functions: 85,
          branches: 65,
          statements: 72,
        },
        "src/features/bar/model/**": {
          lines: 80,
          functions: 85,
          branches: 65,
          statements: 72,
        },
        "src/features/sidebar/model/**": {
          lines: 80,
          functions: 85,
          branches: 65,
          statements: 72,
        },
        "src/features/summary-bar/model/**": {
          lines: 80,
          functions: 85,
          branches: 65,
          statements: 72,
        },
        "src/features/lightning-line/model/**": {
          lines: 80,
          functions: 85,
          branches: 65,
          statements: 72,
        },
        "src/features/dependency-line/model/**": {
          lines: 80,
          functions: 85,
          branches: 65,
          statements: 72,
        },
        "src/features/filter/model/**": {
          lines: 80,
          functions: 85,
          branches: 65,
          statements: 72,
        },
        "src/features/diff/model/**": {
          lines: 80,
          functions: 85,
          branches: 65,
          statements: 72,
        },
        "src/features/export/model/**": {
          lines: 80,
          functions: 85,
          branches: 65,
          statements: 72,
        },
        "src/features/explain/model/**": {
          lines: 80,
          functions: 85,
          branches: 65,
          statements: 72,
        },
        "src/features/mcp/model/**": {
          lines: 80,
          functions: 85,
          branches: 65,
          statements: 72,
        },
        "src/features/task-edit/model/**": {
          lines: 80,
          functions: 85,
          branches: 65,
          statements: 72,
        },
        "src/features/hierarchy-edit/model/**": {
          lines: 80,
          functions: 85,
          branches: 65,
          statements: 72,
        },
        "src/features/catalogs/model/**": {
          lines: 80,
          functions: 85,
          branches: 65,
          statements: 72,
        },
        "src/features/settings/model/**": {
          lines: 80,
          functions: 85,
          branches: 65,
          statements: 72,
        },
        "src/features/onboarding/model/**": {
          lines: 80,
          functions: 85,
          branches: 65,
          statements: 72,
        },
        "src/features/schedule-file/model/**": {
          lines: 80,
          functions: 85,
          branches: 65,
          statements: 72,
        },
        "src/features/window/model/**": {
          lines: 80,
          functions: 85,
          branches: 65,
          statements: 72,
        },
        "src/features/workspace/model/**": {
          lines: 80,
          functions: 85,
          branches: 65,
          statements: 72,
        },
        "src/features/app-update/model/**": {
          lines: 80,
          functions: 85,
          branches: 65,
          statements: 72,
        },
        "src/features/document/model/**": {
          lines: 80,
          functions: 85,
          branches: 65,
          statements: 72,
        },
        "src/features/commands/model/**": {
          lines: 90,
          functions: 95,
          branches: 88,
          statements: 87,
        },
      },
    },
    projects: [
      {
        extends: true,
        test: {
          name: "node",
          include: ["src/**/*.test.ts"],
          exclude: [
            "src/hooks/mcpActionExecutor.file.test.ts",
            "src/features/mcp/hooks/useMcpActionExecutor.setView.test.ts",
          ],
          environment: "node",
        },
      },
      {
        extends: true,
        test: {
          name: "dom",
          include: [
            "src/**/*.test.tsx",
            "src/hooks/mcpActionExecutor.file.test.ts",
            "src/features/mcp/hooks/useMcpActionExecutor.setView.test.ts",
          ],
          environment: "jsdom",
          setupFiles: ["src/test-support/setupDomTests.ts"],
        },
      },
    ],
  },
});

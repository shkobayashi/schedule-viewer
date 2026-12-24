import { defineConfig } from "vitest/config";

/** Stryker（chart-space）向け: 対象の単体試験だけを node で実行する。 */
export default defineConfig({
  test: {
    name: "chart-space-mutation",
    include: [
      "src/shared/chart-space/model/**/*.test.ts",
      "src/shared/date/utcDays.test.ts",
    ],
    environment: "node",
  },
});
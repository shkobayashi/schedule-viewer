/** @type {import('@stryker-mutator/api/core').PartialStrykerOptions} */
export default {
  $schema: "./node_modules/@stryker-mutator/core/schema/stryker-schema.json",
  testRunner: "vitest",
  coverageAnalysis: "perTest",
  mutate: [
    "src/shared/chart-space/model/**/*.ts",
    "!src/shared/chart-space/model/**/*.test.ts",
    "src/shared/date/utcDays.ts",
  ],
  vitest: {
    configFile: "./vitest.mutation.chart-space.config.ts",
    related: false,
  },
  reporters: ["clear-text", "progress", "json"],
  jsonReporter: {
    fileName: "reports/mutation-chart-space.json",
  },
  thresholds: {
    high: 80,
    low: 60,
    break: 100,
  },
  tempDirName: ".stryker-tmp",
  disableBail: true,
};
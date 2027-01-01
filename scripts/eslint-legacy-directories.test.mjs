import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, it } from "node:test";
import { RuleTester } from "eslint";
import tseslint from "typescript-eslint";
import noLegacyDirectoryImport from "./eslint-rules/legacy-directories/no-legacy-directory-import.js";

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

describe("legacy-directories eslint rules (RuleTester)", () => {
  const originalCwd = process.cwd();

  it("sets cwd to repository root for path resolution", () => {
    process.chdir(repoRootResolved);
    try {
      ruleTester.run("no-legacy-directory-import", noLegacyDirectoryImport, {
        valid: [
          {
            code: 'import { x } from "../model/foo";',
            filename: path.join(
              repoRootResolved,
              "src/features/bar/hooks/useBar.ts",
            ),
          },
          {
            code: 'import { y } from "src/features/bar/model/foo";',
            filename: path.join(repoRootResolved, "src/app/App.tsx"),
          },
          {
            code: 'import { z } from "../../../shared/design/palette";',
            filename: path.join(
              repoRootResolved,
              "src/features/settings/model/x.ts",
            ),
          },
          {
            code: 'import { w } from "lodash";',
            filename: path.join(repoRootResolved, "src/app/App.tsx"),
          },
        ],
        invalid: [
          {
            code: 'import { a } from "src/model/foo";',
            filename: path.join(repoRootResolved, "src/app/App.tsx"),
            errors: [{ messageId: "forbidden" }],
          },
          {
            code: 'import { b } from "../model/foo";',
            filename: path.join(repoRootResolved, "src/app/useSchedule.ts"),
            errors: [{ messageId: "forbidden" }],
          },
          {
            code: 'export { c } from "../../../hooks/x";',
            filename: path.join(
              repoRootResolved,
              "src/features/document/model/y.ts",
            ),
            errors: [{ messageId: "forbidden" }],
          },
        ],
      });
    } finally {
      process.chdir(originalCwd);
    }
  });
});
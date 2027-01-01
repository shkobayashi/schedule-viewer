import noLegacyDirectoryImport from "./no-legacy-directory-import.js";

/** @type {import('eslint').ESLint.Plugin} */
const legacyDirectoriesPlugin = {
  meta: {
    name: "eslint-plugin-legacy-directories",
    version: "1.0.0",
  },
  rules: {
    "no-legacy-directory-import": noLegacyDirectoryImport,
  },
};

export default legacyDirectoriesPlugin;
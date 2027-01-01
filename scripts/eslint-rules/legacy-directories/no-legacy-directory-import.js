import path from "node:path";

/** @typedef {import('eslint').Rule.RuleModule} RuleModule */

/** 削除済みの `src/` 直下ディレクトリ（`src/test-support` は対象外） */
const LEGACY_TOP_LEVEL = new Set([
  "model",
  "hooks",
  "components",
  "test",
  "operations",
  "design",
]);

const MESSAGE =
  "削除済みの旧ディレクトリ（src/model・src/hooks・src/components・src/test・src/operations・src/design）へは import しない";

/**
 * @param {string} filename
 * @returns {string}
 */
function normalizeFilename(filename) {
  return filename.replace(/\\/g, "/");
}

/**
 * @param {string} repoRoot
 * @param {string} filename
 * @param {string} importSource
 * @returns {boolean}
 */
function resolvesToLegacyDirectory(repoRoot, filename, importSource) {
  if (!importSource || importSource.startsWith("node:")) {
    return false;
  }
  if (!importSource.startsWith(".") && !importSource.startsWith("src/")) {
    return false;
  }

  const fileDir = path.dirname(filename);
  const resolved =
    importSource.startsWith("src/")
      ? path.join(repoRoot, importSource)
      : path.resolve(fileDir, importSource);

  const rel = path.relative(repoRoot, resolved).replace(/\\/g, "/");
  if (rel.startsWith("..") || path.isAbsolute(rel)) {
    return false;
  }

  const segments = rel.split("/");
  if (segments[0] !== "src" || segments.length < 2) {
    return false;
  }
  return LEGACY_TOP_LEVEL.has(segments[1]);
}

/** @type {RuleModule} */
const rule = {
  meta: {
    type: "problem",
    docs: {
      description:
        "Disallow imports that resolve to removed legacy src/ top-level directories",
    },
    schema: [],
    messages: {
      forbidden: MESSAGE,
    },
  },
  create(context) {
    const repoRoot = process.cwd();
    const filename = normalizeFilename(context.filename);

    /**
     * @param {import('estree').Literal | import('estree').TemplateLiteral} sourceNode
     * @param {string | null} value
     */
    function checkSource(sourceNode, value) {
      if (value == null) return;
      if (!resolvesToLegacyDirectory(repoRoot, filename, value)) return;
      context.report({ node: sourceNode, messageId: "forbidden" });
    }

    /**
     * @param {import('estree').Node} node
     */
    function checkImportSource(node) {
      if (node.type !== "ImportDeclaration" && node.type !== "ExportNamedDeclaration") {
        return;
      }
      if (!("source" in node) || !node.source) return;
      const source = node.source;
      if (source.type !== "Literal" || typeof source.value !== "string") return;
      checkSource(source, source.value);
    }

    return {
      ImportDeclaration: checkImportSource,
      ExportNamedDeclaration: checkImportSource,
      ExportAllDeclaration(node) {
        if (!node.source || node.source.type !== "Literal") return;
        if (typeof node.source.value !== "string") return;
        checkSource(node.source, node.source.value);
      },
    };
  },
};

export default rule;
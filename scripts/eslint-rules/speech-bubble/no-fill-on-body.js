/** @type {import('eslint').Rule.RuleModule} */
const BOX_FORBIDDEN = new Set(["backgroundColor", "bodyFillStyle", "background"]);
const OTHER_FORBIDDEN = new Set(["bodyFillStyle"]);

const rule = {
  meta: {
    type: "problem",
    docs: {
      description: "Disallow fill styles on speech bubble body and edit area",
    },
    schema: [],
    messages: {
      forbidden: "本文と編集欄には地の色を塗らない",
      missingExport:
        "SpeechBubbleBox.tsx に export function SpeechBubbleText が見つからない",
    },
  },
  create(context) {
    const normalized = context.filename.replace(/\\/g, "/");
    const isBox = normalized.endsWith(
      "src/features/speech-bubble/components/SpeechBubbleBox.tsx",
    );
    const forbidden = isBox ? BOX_FORBIDDEN : OTHER_FORBIDDEN;

    /** @type {number | null} */
    let speechBubbleTextStartLine = null;
    let reportedMissingExport = false;

    /**
     * @param {import('estree').Node} node
     */
    function lineOf(node) {
      return node.loc?.start.line ?? 0;
    }

    /**
     * @param {import('estree').Node} node
     */
    function shouldForbidAt(node) {
      if (!isBox) return true;
      if (speechBubbleTextStartLine == null) return false;
      return lineOf(node) >= speechBubbleTextStartLine;
    }

    /**
     * @param {string} name
     * @param {import('estree').Node} node
     */
    function checkName(name, node) {
      if (!forbidden.has(name)) return;
      if (!shouldForbidAt(node)) return;
      context.report({ node, messageId: "forbidden" });
    }

    return {
      Program(node) {
        if (!isBox) return;
        for (const stmt of node.body) {
          if (
            stmt.type === "ExportNamedDeclaration" &&
            stmt.declaration != null &&
            stmt.declaration.type === "FunctionDeclaration" &&
            stmt.declaration.id != null &&
            stmt.declaration.id.name === "SpeechBubbleText"
          ) {
            speechBubbleTextStartLine = lineOf(stmt);
            return;
          }
        }
        if (!reportedMissingExport) {
          reportedMissingExport = true;
          context.report({ node, messageId: "missingExport" });
        }
      },
      Identifier(node) {
        if (node.parent.type === "MemberExpression" && node.parent.property === node) {
          return;
        }
        if (
          node.parent.type === "Property" &&
          node.parent.key === node &&
          !node.parent.computed
        ) {
          return;
        }
        if (node.parent.type === "JSXAttribute" && node.parent.name === node) {
          return;
        }
        checkName(node.name, node);
      },
      Property(node) {
        if (node.computed) return;
        if (node.key.type === "Identifier") {
          checkName(node.key.name, node.key);
        }
      },
      JSXAttribute(node) {
        if (node.name.type === "JSXIdentifier") {
          checkName(node.name.name, node.name);
        }
      },
      MemberExpression(node) {
        if (node.computed) return;
        if (node.property.type === "Identifier") {
          checkName(node.property.name, node.property);
        }
      },
      OptionalMemberExpression(node) {
        if (node.computed) return;
        if (node.property.type === "Identifier") {
          checkName(node.property.name, node.property);
        }
      },
    };
  },
};

export default rule;
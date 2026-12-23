/** @type {import('eslint').Rule.RuleModule} */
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
    const forbiddenOther = OTHER_FORBIDDEN;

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
     * @returns {boolean}
     */
    function isForbiddenName(name) {
      if (isBox) {
        return name === "bodyFillStyle" || name.startsWith("background");
      }
      return forbiddenOther.has(name);
    }

    /**
     * @param {import('estree').Expression} node
     * @returns {string | null}
     */
    function stringLiteralKeyName(node) {
      if (node.type === "Literal" && typeof node.value === "string") {
        return node.value;
      }
      if (
        node.type === "TemplateLiteral" &&
        node.expressions.length === 0 &&
        node.quasis.length === 1
      ) {
        const cooked = node.quasis[0].value.cooked;
        return cooked ?? node.quasis[0].value.raw;
      }
      return null;
    }

    /**
     * @param {string} name
     * @param {import('estree').Node} node
     */
    function checkName(name, node) {
      if (!isForbiddenName(name)) return;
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
        if (node.computed) {
          const name = stringLiteralKeyName(node.key);
          if (name != null) checkName(name, node.key);
          return;
        }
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
        if (node.computed) {
          const name = stringLiteralKeyName(node.property);
          if (name != null) checkName(name, node.property);
          return;
        }
        if (node.property.type === "Identifier") {
          checkName(node.property.name, node.property);
        }
      },
      OptionalMemberExpression(node) {
        if (node.computed) {
          const name = stringLiteralKeyName(node.property);
          if (name != null) checkName(name, node.property);
          return;
        }
        if (node.property.type === "Identifier") {
          checkName(node.property.name, node.property);
        }
      },
    };
  },
};

export default rule;
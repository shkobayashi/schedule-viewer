import {
  normalizeFilename,
  shouldApplyChartSpaceGuards,
} from "./guard-context.js";

const FORBIDDEN_NAME = "getBoundingClientRect";

/** @type {import('eslint').Rule.RuleModule} */
const rule = {
  meta: {
    type: "problem",
    docs: {
      description:
        "Disallow the name getBoundingClientRect in chart-space (except milestone field list)",
    },
    schema: [],
    messages: {
      forbidden:
        "getBoundingClientRect という名前をチャート座標用コードに書かず chart-space の変換を使う",
    },
  },
  create(context) {
    if (!shouldApplyChartSpaceGuards(context)) return {};
    const norm = normalizeFilename(context.filename);
    if (norm.endsWith("src/features/milestone/components/MilestoneField.tsx")) {
      return {};
    }

    return {
      Identifier(node) {
        if (node.name !== FORBIDDEN_NAME) return;
        if (
          node.parent?.type === "MemberExpression" &&
          node.parent.property === node
        ) {
          return;
        }
        context.report({ node, messageId: "forbidden" });
      },
      MemberExpression(node) {
        if (
          !node.computed &&
          node.property.type === "Identifier" &&
          node.property.name === FORBIDDEN_NAME
        ) {
          context.report({ node: node.property, messageId: "forbidden" });
          return;
        }
        if (node.computed && literalOrTemplateMatchesForbidden(node.property)) {
          context.report({ node: node.property, messageId: "forbidden" });
        }
      },
      /**
       * @param {import('estree').Literal} node
       */
      Literal(node) {
        if (isComputedMemberExpressionProperty(node)) return;
        if (typeof node.value === "string" && node.value === FORBIDDEN_NAME) {
          context.report({ node, messageId: "forbidden" });
        }
      },
      /**
       * @param {import('estree').TemplateLiteral} node
       */
      TemplateLiteral(node) {
        if (isComputedMemberExpressionProperty(node)) return;
        if (templateLiteralMatchesForbidden(node)) {
          context.report({ node, messageId: "forbidden" });
        }
      },
    };
  },
};

/**
 * @param {import('estree').Node} node
 */
function isComputedMemberExpressionProperty(node) {
  const parent = node.parent;
  return (
    parent?.type === "MemberExpression" &&
    parent.computed &&
    parent.property === node
  );
}

/**
 * @param {import('estree').Expression | import('estree').PrivateIdentifier} node
 */
function literalOrTemplateMatchesForbidden(node) {
  if (node.type === "Literal" && node.value === FORBIDDEN_NAME) {
    return true;
  }
  if (node.type === "TemplateLiteral") {
    return templateLiteralMatchesForbidden(node);
  }
  return false;
}

/**
 * @param {import('estree').TemplateLiteral} node
 */
function templateLiteralMatchesForbidden(node) {
  if (
    node.expressions.length === 0 &&
    node.quasis.length === 1 &&
    node.quasis[0].value.cooked === FORBIDDEN_NAME
  ) {
    return true;
  }
  return node.quasis.some(
    (q) =>
      q.value.cooked?.includes(FORBIDDEN_NAME) ||
      q.value.raw.includes(FORBIDDEN_NAME),
  );
}

export default rule;
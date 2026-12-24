import {
  collectConstantIdentifierAliases,
  expressionUsesAliases,
  normalizeFilename,
  shouldApplyChartSpaceGuards,
} from "./guard-context.js";

const FORBIDDEN_CONSTANTS = ["LAYOUT_HEADER_HEIGHT", "CHART_HEADER_HEIGHT"];

/** @type {import('eslint').Rule.RuleModule} */
const rule = {
  meta: {
    type: "problem",
    docs: {
      description:
        "Disallow LAYOUT_HEADER_HEIGHT / CHART_HEADER_HEIGHT in milestone coordinates",
    },
    schema: [],
    messages: {
      forbidden:
        "マイルストン帯の座標に LAYOUT_HEADER_HEIGHT / CHART_HEADER_HEIGHT を使わず chart-space を使う",
    },
  },
  create(context) {
    const norm = normalizeFilename(context.filename);
    if (!norm.includes("src/features/milestone/")) return {};
    if (!shouldApplyChartSpaceGuards(context)) return {};

    const forbidden = new Set(FORBIDDEN_CONSTANTS);
    const constantAliases = collectConstantIdentifierAliases(
      context.sourceCode.ast,
      FORBIDDEN_CONSTANTS,
    );
    const derivedConstantAliases = new Set(
      [...constantAliases].filter((name) => !forbidden.has(name)),
    );

    return {
      Identifier(node) {
        if (!forbidden.has(node.name)) return;
        context.report({ node, messageId: "forbidden" });
      },
      /**
       * @param {import('estree').BinaryExpression} node
       */
      BinaryExpression(node) {
        if (node.operator !== "+" && node.operator !== "-") return;
        const usesConstantAlias =
          expressionUsesAliases(node.left, derivedConstantAliases) ||
          expressionUsesAliases(node.right, derivedConstantAliases);
        if (!usesConstantAlias) return;
        const counterpart = expressionUsesAliases(node.left, derivedConstantAliases)
          ? node.right
          : node.left;
        if (isBandCoordCounterpart(counterpart)) {
          context.report({ node, messageId: "forbidden" });
        }
      },
    };
  },
};

/**
 * @param {import('estree').Expression | import('estree').PrivateIdentifier | import('estree').Super | null | undefined} node
 */
function isBandCoordCounterpart(node) {
  if (node?.type === "Identifier" && /^(bandY|y|top|stageY)/i.test(node.name)) {
    return true;
  }
  return false;
}

export default rule;
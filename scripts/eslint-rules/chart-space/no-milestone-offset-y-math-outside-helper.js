import {
  OFFSET_Y_SEED_NAMES,
  collectIdentifierAliases,
  expressionInvolvesSeedOrAlias,
  normalizeFilename,
  shouldApplyChartSpaceGuards,
} from "./guard-context.js";

/** @param {import('eslint').Rule.RuleContext} context */
function isMilestoneBandLayoutFile(context) {
  const norm = normalizeFilename(context.filename);
  return norm.endsWith("src/features/milestone/model/milestoneBandLayout.ts");
}

/** @type {import('eslint').Rule.RuleModule} */
const rule = {
  meta: {
    type: "problem",
    docs: {
      description:
        "Disallow offsetY/blockOffsetY +/- outside milestoneBandY in guarded folders",
    },
    schema: [],
    messages: {
      forbidden:
        "offsetY の足し算または引き算は milestoneBandY の変換だけが行う",
    },
  },
  create(context) {
    if (!shouldApplyChartSpaceGuards(context)) return {};

    const aliases = collectIdentifierAliases(
      context.sourceCode.ast,
      OFFSET_Y_SEED_NAMES,
    );

    return {
      /**
       * @param {import('estree').BinaryExpression} node
       */
      BinaryExpression(node) {
        if (node.operator !== "+" && node.operator !== "-") return;
        if (
          expressionInvolvesSeedOrAlias(node.left, OFFSET_Y_SEED_NAMES, aliases) ||
          expressionInvolvesSeedOrAlias(node.right, OFFSET_Y_SEED_NAMES, aliases)
        ) {
          context.report({ node, messageId: "forbidden" });
        }
      },
      /**
       * @param {import('estree').AssignmentExpression} node
       */
      AssignmentExpression(node) {
        if (node.operator !== "+=" && node.operator !== "-=") return;
        if (!expressionInvolvesSeedOrAlias(node.left, OFFSET_Y_SEED_NAMES, aliases)) {
          return;
        }
        if (isMilestoneBandLayoutFile(context) && node.operator === "+=") {
          return;
        }
        context.report({ node, messageId: "forbidden" });
      },
    };
  },
};

export default rule;
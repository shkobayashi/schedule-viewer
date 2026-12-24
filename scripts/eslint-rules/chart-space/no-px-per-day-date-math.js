import {
  PX_PER_DAY_SEED_NAMES,
  collectIdentifierAliases,
  expressionInvolvesSeedOrAlias,
  expressionPropagatesPxPerDayAlias,
  shouldApplyChartSpaceGuards,
} from "./guard-context.js";

/** @type {import('eslint').Rule.RuleModule} */
const rule = {
  meta: {
    type: "problem",
    docs: {
      description:
        "Disallow self-made date x math with pxPerDay outside chart-space transforms",
    },
    schema: [],
    messages: {
      multiply:
        "日付と横 x は day * pxPerDay ではなく chart-space の dateToContentX へ",
      divide:
        "日付と横 x は deltaPx / pxPerDay ではなく chart-space の変換へ",
    },
  },
  create(context) {
    if (!shouldApplyChartSpaceGuards(context)) return {};

    const aliases = collectIdentifierAliases(
      context.sourceCode.ast,
      PX_PER_DAY_SEED_NAMES,
      expressionPropagatesPxPerDayAlias,
    );

    return {
      /**
       * @param {import('estree').BinaryExpression} node
       */
      BinaryExpression(node) {
        if (node.operator === "*") {
          if (
            expressionInvolvesSeedOrAlias(node.left, PX_PER_DAY_SEED_NAMES, aliases) ||
            expressionInvolvesSeedOrAlias(node.right, PX_PER_DAY_SEED_NAMES, aliases)
          ) {
            context.report({ node, messageId: "multiply" });
          }
          return;
        }
        if (node.operator === "/") {
          if (
            expressionInvolvesSeedOrAlias(
              node.left,
              PX_PER_DAY_SEED_NAMES,
              aliases,
            ) ||
            expressionInvolvesSeedOrAlias(
              node.right,
              PX_PER_DAY_SEED_NAMES,
              aliases,
            )
          ) {
            context.report({ node, messageId: "divide" });
          }
        }
      },
    };
  },
};

export default rule;
import {
  SCROLL_Y_SEED_NAMES,
  collectIdentifierAliases,
  expressionInvolvesSeedOrAlias,
  shouldApplyChartSpaceGuards,
} from "./guard-context.js";

/** @type {import('eslint').Rule.RuleModule} */
const rule = {
  meta: {
    type: "problem",
    docs: {
      description:
        "Disallow scrollY +/- outside chart-space vertical map helpers in guarded folders",
    },
    schema: [],
    messages: {
      forbidden: "scrollY の足し算または引き算は chart-space の変換だけが行う",
    },
  },
  create(context) {
    if (!shouldApplyChartSpaceGuards(context)) return {};

    const aliases = collectIdentifierAliases(
      context.sourceCode.ast,
      SCROLL_Y_SEED_NAMES,
    );

    return {
      /**
       * @param {import('estree').BinaryExpression} node
       */
      BinaryExpression(node) {
        if (node.operator !== "+" && node.operator !== "-") return;
        if (
          expressionInvolvesSeedOrAlias(node.left, SCROLL_Y_SEED_NAMES, aliases) ||
          expressionInvolvesSeedOrAlias(node.right, SCROLL_Y_SEED_NAMES, aliases)
        ) {
          context.report({ node, messageId: "forbidden" });
        }
      },
      /**
       * @param {import('estree').AssignmentExpression} node
       */
      AssignmentExpression(node) {
        if (node.operator !== "+=" && node.operator !== "-=") return;
        if (expressionInvolvesSeedOrAlias(node.left, SCROLL_Y_SEED_NAMES, aliases)) {
          context.report({ node, messageId: "forbidden" });
        }
      },
    };
  },
};

export default rule;
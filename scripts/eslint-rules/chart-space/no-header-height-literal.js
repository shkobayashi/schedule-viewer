import { shouldApplyChartSpaceGuards } from "./guard-context.js";

/** @type {import('eslint').Rule.RuleModule} */
const rule = {
  meta: {
    type: "problem",
    docs: {
      description:
        "Disallow numeric literals 40 and 48 as chart header height in production chart-space scope",
    },
    schema: [],
    messages: {
      forbidden:
        "ヘッダー高さの 40 / 48 の直書きは chart-space の CHART_HEADER_HEIGHT と createChartSpace から得る",
    },
  },
  create(context) {
    if (!shouldApplyChartSpaceGuards(context)) return {};

    return {
      /**
       * @param {import('estree').Literal} node
       */
      Literal(node) {
        if (node.value !== 40 && node.value !== 48) return;
        context.report({ node, messageId: "forbidden" });
      },
    };
  },
};

export default rule;
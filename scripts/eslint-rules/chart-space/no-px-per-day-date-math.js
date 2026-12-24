import { involvesIdentifier, shouldApplyChartSpaceGuards } from "./guard-context.js";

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

    /**
     * @param {import('estree').BinaryExpression} node
     */
    function checkBinary(node) {
      if (node.operator === "*") {
        if (
          involvesIdentifier(node.left, "pxPerDay") ||
          involvesIdentifier(node.right, "pxPerDay")
        ) {
          context.report({ node, messageId: "multiply" });
        }
        return;
      }
      if (node.operator === "/") {
        if (involvesIdentifier(node.right, "pxPerDay")) {
          context.report({ node, messageId: "divide" });
        }
      }
    }

    return {
      BinaryExpression: checkBinary,
    };
  },
};

export default rule;
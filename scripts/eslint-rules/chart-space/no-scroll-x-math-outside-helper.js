import { involvesIdentifier, shouldApplyChartSpaceGuards } from "./guard-context.js";

/** @type {import('eslint').Rule.RuleModule} */
const rule = {
  meta: {
    type: "problem",
    docs: {
      description:
        "Disallow scrollX +/- outside chart-space scroll map helpers in guarded folders",
    },
    schema: [],
    messages: {
      forbidden: "scrollX の足し算または引き算は chart-space の変換だけが行う",
    },
  },
  create(context) {
    if (!shouldApplyChartSpaceGuards(context)) return {};

    /**
     * @param {import('estree').BinaryExpression} node
     */
    function checkBinary(node) {
      if (node.operator !== "+" && node.operator !== "-") return;
      if (
        involvesIdentifier(node.left, "scrollX") ||
        involvesIdentifier(node.right, "scrollX")
      ) {
        context.report({ node, messageId: "forbidden" });
      }
    }

    /**
     * @param {import('estree').AssignmentExpression} node
     */
    function checkAssignment(node) {
      if (node.operator !== "+=" && node.operator !== "-=") return;
      if (involvesIdentifier(node.left, "scrollX")) {
        context.report({ node, messageId: "forbidden" });
      }
    }

    return {
      BinaryExpression: checkBinary,
      AssignmentExpression: checkAssignment,
    };
  },
};

export default rule;
import { shouldApplyChartSpaceGuards } from "./guard-context.js";

/** @type {import('eslint').Rule.RuleModule} */
const rule = {
  meta: {
    type: "problem",
    docs: {
      description:
        "Disallow Konva getAbsolutePosition outside lockKonvaDragAxis",
    },
    schema: [],
    messages: {
      forbidden:
        "Konva の getAbsolutePosition は lockKonvaDragAxis 以外で使わない",
    },
  },
  create(context) {
    if (!shouldApplyChartSpaceGuards(context)) return {};

    return {
      CallExpression(node) {
        if (
          node.callee.type === "MemberExpression" &&
          !node.callee.computed &&
          node.callee.property.type === "Identifier" &&
          node.callee.property.name === "getAbsolutePosition"
        ) {
          context.report({ node, messageId: "forbidden" });
        }
      },
      MemberExpression(node) {
        if (
          !node.computed &&
          node.property.type === "Identifier" &&
          node.property.name === "getAbsolutePosition"
        ) {
          context.report({ node: node.property, messageId: "forbidden" });
        }
      },
    };
  },
};

export default rule;
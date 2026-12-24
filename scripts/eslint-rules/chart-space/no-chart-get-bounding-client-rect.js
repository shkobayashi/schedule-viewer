import {
  normalizeFilename,
  shouldApplyChartSpaceGuards,
} from "./guard-context.js";

/** @type {import('eslint').Rule.RuleModule} */
const rule = {
  meta: {
    type: "problem",
    docs: {
      description:
        "Disallow getBoundingClientRect for chart coordinates (except milestone field list)",
    },
    schema: [],
    messages: {
      forbidden:
        "チャート座標のために getBoundingClientRect を使わず chart-space の変換を使う",
    },
  },
  create(context) {
    if (!shouldApplyChartSpaceGuards(context)) return {};
    const norm = normalizeFilename(context.filename);
    if (norm.endsWith("/src/features/milestone/components/MilestoneField.tsx")) {
      return {};
    }

    return {
      CallExpression(node) {
        if (
          node.callee.type === "MemberExpression" &&
          !node.callee.computed &&
          node.callee.property.type === "Identifier" &&
          node.callee.property.name === "getBoundingClientRect"
        ) {
          context.report({ node, messageId: "forbidden" });
        }
      },
    };
  },
};

export default rule;
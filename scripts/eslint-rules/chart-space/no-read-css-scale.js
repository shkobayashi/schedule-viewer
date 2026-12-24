import { shouldApplyChartSpaceGuards } from "./guard-context.js";

/** @type {import('eslint').Rule.RuleModule} */
const rule = {
  meta: {
    type: "problem",
    docs: {
      description: "Disallow reading the --s CSS variable in guarded production code",
    },
    schema: [],
    messages: {
      forbidden: "CSS 変数 --s は読まず chart-space の uiScale / 変換を使う",
    },
  },
  create(context) {
    if (!shouldApplyChartSpaceGuards(context)) return {};

    /**
     * @param {import('estree').Node} node
     */
    function reportCssScale(node) {
      context.report({ node, messageId: "forbidden" });
    }

    return {
      Literal(node) {
        if (node.value !== "--s") return;
        reportCssScale(node);
      },
      TemplateElement(node) {
        if (!node.value.raw.includes("--s")) return;
        reportCssScale(node);
      },
    };
  },
};

export default rule;
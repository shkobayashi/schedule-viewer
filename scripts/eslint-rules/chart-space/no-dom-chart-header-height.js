import { shouldApplyChartSpaceGuards } from "./guard-context.js";

const CHART_HEADER_VAR = "--chart-header-height";

/** @type {import('eslint').Rule.RuleModule} */
const rule = {
  meta: {
    type: "problem",
    docs: {
      description:
        "Disallow reading header height from window or --chart-header-height CSS var",
    },
    schema: [],
    messages: {
      forbidden:
        "ヘッダー高さは window や CSS 変数 --chart-header-height から読まず chart-space を使う",
    },
  },
  create(context) {
    if (!shouldApplyChartSpaceGuards(context)) return {};

    /**
     * @param {import('estree').Node} node
     */
    function report(node) {
      context.report({ node, messageId: "forbidden" });
    }

    return {
      Literal(node) {
        if (node.value === CHART_HEADER_VAR) {
          report(node);
        }
      },
      TemplateElement(node) {
        if (node.value.raw.includes(CHART_HEADER_VAR)) {
          report(node);
        }
      },
      MemberExpression(node) {
        if (
          !node.computed &&
          node.object.type === "Identifier" &&
          node.object.name === "window" &&
          node.property.type === "Identifier" &&
          /header/i.test(node.property.name)
        ) {
          report(node);
        }
      },
    };
  },
};

export default rule;
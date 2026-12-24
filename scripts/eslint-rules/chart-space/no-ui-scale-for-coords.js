import { shouldApplyChartSpaceGuards } from "./guard-context.js";

/** @type {import('eslint').Rule.RuleModule} */
const rule = {
  meta: {
    type: "problem",
    docs: {
      description:
        "Disallow uiScale identifier in chart-space / milestone production code outside transform modules",
    },
    schema: [],
    messages: {
      forbidden:
        "uiScale は座標や重ね位置の計算に使わず chart-space の変換へ寄せる",
    },
  },
  create(context) {
    if (!shouldApplyChartSpaceGuards(context)) return {};

    return {
      Identifier(node) {
        if (node.name !== "uiScale") return;
        if (node.parent?.type === "MemberExpression" && node.parent.property === node) {
          return;
        }
        context.report({ node, messageId: "forbidden" });
      },
      MemberExpression(node) {
        if (
          !node.computed &&
          node.property.type === "Identifier" &&
          node.property.name === "uiScale"
        ) {
          context.report({ node: node.property, messageId: "forbidden" });
          return;
        }
        if (
          node.computed &&
          ((node.property.type === "Literal" && node.property.value === "uiScale") ||
            (node.property.type === "TemplateLiteral" &&
              node.property.expressions.length === 0 &&
              node.property.quasis.length === 1 &&
              node.property.quasis[0].value.cooked === "uiScale"))
        ) {
          context.report({ node: node.property, messageId: "forbidden" });
        }
      },
    };
  },
};

export default rule;
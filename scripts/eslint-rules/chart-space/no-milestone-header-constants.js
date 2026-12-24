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
        "Disallow LAYOUT_HEADER_HEIGHT / CHART_HEADER_HEIGHT in milestone coordinates",
    },
    schema: [],
    messages: {
      forbidden:
        "マイルストン帯の座標に LAYOUT_HEADER_HEIGHT / CHART_HEADER_HEIGHT を使わず chart-space を使う",
    },
  },
  create(context) {
    const norm = normalizeFilename(context.filename);
    if (!norm.includes("/src/features/milestone/")) return {};
    if (!shouldApplyChartSpaceGuards(context)) return {};

    const forbidden = new Set([
      "LAYOUT_HEADER_HEIGHT",
      "CHART_HEADER_HEIGHT",
    ]);

    return {
      Identifier(node) {
        if (!forbidden.has(node.name)) return;
        context.report({ node, messageId: "forbidden" });
      },
    };
  },
};

export default rule;
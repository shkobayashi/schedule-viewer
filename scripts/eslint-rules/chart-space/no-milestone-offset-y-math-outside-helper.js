import {
  involvesIdentifier,
  normalizeFilename,
  shouldApplyChartSpaceGuards,
} from "./guard-context.js";

const OFFSET_NAMES = ["offsetY", "blockOffsetY"];

/** @param {import('estree').Expression | import('estree').PrivateIdentifier | import('estree').Super | null | undefined} node */
function involvesOffsetY(node) {
  return OFFSET_NAMES.some((name) => involvesIdentifier(node, name));
}

/** @param {import('eslint').Rule.RuleContext} context */
function isMilestoneBandLayoutFile(context) {
  const norm = normalizeFilename(context.filename);
  return norm.endsWith("src/features/milestone/model/milestoneBandLayout.ts");
}

/** @type {import('eslint').Rule.RuleModule} */
const rule = {
  meta: {
    type: "problem",
    docs: {
      description:
        "Disallow offsetY/blockOffsetY +/- outside milestoneBandY in guarded folders",
    },
    schema: [],
    messages: {
      forbidden:
        "offsetY の足し算または引き算は milestoneBandY の変換だけが行う",
    },
  },
  create(context) {
    if (!shouldApplyChartSpaceGuards(context)) return {};

    /**
     * @param {import('estree').BinaryExpression} node
     */
    function checkBinary(node) {
      if (node.operator !== "+" && node.operator !== "-") return;
      if (involvesOffsetY(node.left) || involvesOffsetY(node.right)) {
        context.report({ node, messageId: "forbidden" });
      }
    }

    /**
     * @param {import('estree').AssignmentExpression} node
     */
    function checkAssignment(node) {
      if (node.operator !== "+=" && node.operator !== "-=") return;
      if (!involvesOffsetY(node.left)) return;
      if (isMilestoneBandLayoutFile(context) && node.operator === "+=") {
        return;
      }
      context.report({ node, messageId: "forbidden" });
    }

    return {
      BinaryExpression: checkBinary,
      AssignmentExpression: checkAssignment,
    };
  },
};

export default rule;
import {
  collectHeaderHeightLiteralAliases,
  expressionUsesAliases,
  shouldApplyChartSpaceGuards,
} from "./guard-context.js";

/** @type {import('eslint').Rule.RuleModule} */
const rule = {
  meta: {
    type: "problem",
    docs: {
      description:
        "Disallow 40/48 literals as chart header height in coordinate calculations",
    },
    schema: [],
    messages: {
      forbidden:
        "ヘッダー高さの 40 / 48 の直書きは chart-space のトークンと変換を使う",
    },
  },
  create(context) {
    if (!shouldApplyChartSpaceGuards(context)) return {};

    const headerLiteralAliases = collectHeaderHeightLiteralAliases(
      context.sourceCode.ast,
    );

    return {
      /**
       * @param {import('estree').Literal} node
       */
      Literal(node) {
        if (node.value !== 40 && node.value !== 48) return;
        if (isAllowedHeaderLiteralUse(node)) return;
        if (isHeaderHeightLiteralUse(node, headerLiteralAliases)) {
          context.report({ node, messageId: "forbidden" });
        }
      },
      /**
       * @param {import('estree').BinaryExpression} node
       */
      BinaryExpression(node) {
        if (node.operator !== "+" && node.operator !== "-") return;
        const other =
          expressionUsesAliases(node.left, headerLiteralAliases) ? node.left :
          expressionUsesAliases(node.right, headerLiteralAliases) ? node.right :
          null;
        if (!other) return;
        const counterpart = node.left === other ? node.right : node.left;
        if (isHeaderHeightCoordCounterpart(counterpart)) {
          context.report({ node, messageId: "forbidden" });
        }
      },
    };
  },
};

/**
 * @param {import('estree').Expression | import('estree').PrivateIdentifier | import('estree').Super | null | undefined} node
 */
function isHeaderHeightCoordCounterpart(node) {
  if (node?.type === "Identifier" && /^(y|top|bandY|labelTop|anchorY|stageY)/i.test(node.name)) {
    return true;
  }
  if (
    node?.type === "MemberExpression" &&
    !node.computed &&
    node.property.type === "Identifier" &&
    /^(y|top|labelTopY|bandY)$/i.test(node.property.name)
  ) {
    return true;
  }
  if (node?.type === "Identifier" && /header/i.test(node.name)) {
    return true;
  }
  return false;
}

/**
 * @param {import('estree').Literal} node
 */
function isAllowedHeaderLiteralUse(node) {
  const parent = node.parent;
  if (parent?.type === "BinaryExpression" && parent.operator === "+") {
    const other = parent.left === node ? parent.right : parent.left;
    if (other?.type === "Identifier" && other.name === "width") {
      return true;
    }
  }
  if (parent?.type === "Property" && !parent.computed) {
    const keyName =
      parent.key.type === "Identifier"
        ? parent.key.name
        : parent.key.type === "Literal" && typeof parent.key.value === "string"
          ? parent.key.value
          : "";
    if (
      keyName === "pxPerDay" ||
      keyName === "width" ||
      keyName === "height" ||
      keyName === "progress" ||
      keyName === "strokeWidth" ||
      keyName === "sides"
    ) {
      return true;
    }
  }
  return false;
}

/**
 * @param {import('estree').Literal} node
 * @param {Set<string>} headerLiteralAliases
 */
function isHeaderHeightLiteralUse(node, headerLiteralAliases) {
  const parent = node.parent;
  if (parent?.type === "VariableDeclarator") {
    const id = parent.id;
    if (id.type === "Identifier" && /header/i.test(id.name)) return true;
  }
  if (parent?.type === "Property" && !parent.computed) {
    const keyName =
      parent.key.type === "Identifier"
        ? parent.key.name
        : parent.key.type === "Literal" && typeof parent.key.value === "string"
          ? parent.key.value
          : "";
    if (/header/i.test(keyName)) return true;
  }
  if (parent?.type === "AssignmentExpression") {
    if (
      parent.left.type === "Identifier" &&
      /header/i.test(parent.left.name)
    ) {
      return true;
    }
  }
  if (parent?.type === "BinaryExpression" && (parent.operator === "+" || parent.operator === "-")) {
    const other = parent.left === node ? parent.right : parent.left;
    if (isHeaderHeightCoordCounterpart(other)) {
      return true;
    }
  }
  if (parent?.type === "UnaryExpression" && parent.operator === "+") {
    return isHeaderHeightLiteralUse(parent, headerLiteralAliases);
  }
  return false;
}

export default rule;
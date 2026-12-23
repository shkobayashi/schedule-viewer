/** @type {import('eslint').Rule.RuleModule} */
const rule = {
  meta: {
    type: "problem",
    docs: {
      description:
        "Disallow scrollX +/- outside chartBubbleViewportX (layout) or dateToX(d) +/- scrollX in App",
    },
    schema: [],
    messages: {
      layout:
        "scrollX の足し算または引き算は chartBubbleViewportX だけが行う",
      app: "App.tsx は dateToX(d) に scrollX を足したり引いたりしない",
    },
  },
  create(context) {
    const normalized = context.filename.replace(/\\/g, "/");
    const isApp = normalized.endsWith("src/App.tsx");

    /**
     * @param {import('estree').Expression | import('estree').PrivateIdentifier | null | undefined} node
     */
    function involvesScrollX(node) {
      if (node == null || node.type === "PrivateIdentifier") return false;
      if (node.type === "Identifier" && node.name === "scrollX") return true;
      if (
        node.type === "MemberExpression" ||
        node.type === "OptionalMemberExpression"
      ) {
        if (node.computed) return false;
        if (
          node.property.type === "Identifier" &&
          node.property.name === "scrollX"
        ) {
          return true;
        }
      }
      return false;
    }

    /**
     * @param {import('estree').CallExpression} node
     */
    function isDateToXOnD(node) {
      if (node.type !== "CallExpression") return false;
      if (node.callee.type !== "Identifier" || node.callee.name !== "dateToX") {
        return false;
      }
      const first = node.arguments[0];
      return first != null && first.type === "Identifier" && first.name === "d";
    }

  /**
   * @param {import('estree').BinaryExpression} node
   */
    function checkLayoutBinary(node) {
      if (node.operator !== "+" && node.operator !== "-") return;
      if (involvesScrollX(node.left) || involvesScrollX(node.right)) {
        context.report({ node, messageId: "layout" });
      }
    }

    /**
     * @param {import('estree').BinaryExpression} node
     */
    function checkAppBinary(node) {
      if (node.operator !== "+" && node.operator !== "-") return;
      if (
        isDateToXOnD(node.left) &&
        node.right.type === "Identifier" &&
        node.right.name === "scrollX"
      ) {
        context.report({ node, messageId: "app" });
        return;
      }
      if (
        isDateToXOnD(node.right) &&
        node.left.type === "Identifier" &&
        node.left.name === "scrollX"
      ) {
        context.report({ node, messageId: "app" });
      }
    }

    return {
      BinaryExpression(node) {
        if (isApp) {
          checkAppBinary(node);
        } else {
          checkLayoutBinary(node);
        }
      },
    };
  },
};

export default rule;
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
    const isApp = normalized.endsWith("src/app/App.tsx");

    /**
     * @param {import('estree').Expression | import('estree').PrivateIdentifier | import('estree').Super | null | undefined} node
     * @returns {import('estree').Expression | import('estree').Super | null | undefined}
     */
    function unwrapForDateToX(node) {
      /** @type {typeof node} */
      let current = node;
      while (current != null && current.type !== "PrivateIdentifier") {
        if (
          current.type === "UnaryExpression" &&
          (current.operator === "+" || current.operator === "-")
        ) {
          current = current.argument;
          continue;
        }
        if (
          current.type === "TSAsExpression" ||
          current.type === "TSNonNullExpression" ||
          current.type === "TSTypeAssertion" ||
          current.type === "TSSatisfiesExpression"
        ) {
          current = current.expression;
          continue;
        }
        break;
      }
      return current;
    }

    /**
     * @param {import('estree').Expression | import('estree').PrivateIdentifier | import('estree').Super | null | undefined} node
     */
    function involvesScrollX(node) {
      if (node == null || node.type === "PrivateIdentifier" || node.type === "Super") {
        return false;
      }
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
        return false;
      }
      if (node.type === "UnaryExpression") {
        return involvesScrollX(node.argument);
      }
      if (
        node.type === "TSAsExpression" ||
        node.type === "TSNonNullExpression" ||
        node.type === "TSTypeAssertion" ||
        node.type === "TSSatisfiesExpression"
      ) {
        return involvesScrollX(node.expression);
      }
      if (node.type === "BinaryExpression") {
        return involvesScrollX(node.left) || involvesScrollX(node.right);
      }
      return false;
    }

    /**
     * @param {import('estree').Expression | import('estree').PrivateIdentifier | import('estree').Super | null | undefined} node
     */
    function isDateToXOnD(node) {
      const unwrapped = unwrapForDateToX(node);
      if (unwrapped == null || unwrapped.type === "Super") return false;
      if (unwrapped.type !== "CallExpression") return false;
      if (
        unwrapped.callee.type !== "Identifier" ||
        unwrapped.callee.name !== "dateToX"
      ) {
        return false;
      }
      const first = unwrapped.arguments[0];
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
     * @param {import('estree').AssignmentExpression} node
     */
    function checkLayoutAssignment(node) {
      if (node.operator !== "+=" && node.operator !== "-=") return;
      if (involvesScrollX(node.left)) {
        context.report({ node, messageId: "layout" });
      }
    }

    /**
     * @param {import('estree').BinaryExpression} node
     */
    function checkAppBinary(node) {
      if (node.operator !== "+" && node.operator !== "-") return;
      if (isDateToXOnD(node.left) && involvesScrollX(node.right)) {
        context.report({ node, messageId: "app" });
        return;
      }
      if (isDateToXOnD(node.right) && involvesScrollX(node.left)) {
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
      ...(isApp
        ? {}
        : {
            AssignmentExpression(node) {
              checkLayoutAssignment(node);
            },
          }),
    };
  },
};

export default rule;
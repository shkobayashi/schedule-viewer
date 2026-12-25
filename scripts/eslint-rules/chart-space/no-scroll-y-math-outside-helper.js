import { shouldApplyChartSpaceGuards } from "./guard-context.js";

const SCROLL_Y = "scrollY";

/** @type {ReadonlySet<string>} */
const BIND_CALL_APPLY = new Set(["bind", "call", "apply"]);

const PARENT_SKIP_KEYS = new Set([
  "parent",
  "leadingComments",
  "trailingComments",
  "range",
  "loc",
]);

/**
 * @param {import('estree').Node} node
 * @param {import('estree').Node | null} parent
 * @param {Map<import('estree').Node, import('estree').Node>} parentMap
 */
function indexParents(node, parent, parentMap) {
  if (parent) parentMap.set(node, parent);
  for (const key of Object.keys(node)) {
    if (PARENT_SKIP_KEYS.has(key)) continue;
    const value = node[key];
    if (Array.isArray(value)) {
      for (const item of value) {
        if (item && typeof item.type === "string") {
          indexParents(item, node, parentMap);
        }
      }
    } else if (value && typeof value.type === "string") {
      indexParents(value, node, parentMap);
    }
  }
}

/**
 * @param {import('estree').Node} node
 * @param {Map<import('estree').Node, import('estree').Node>} parentMap
 * @returns {import('estree').Node[]}
 */
function ancestorsOf(node, parentMap) {
  const chain = [];
  let current = parentMap.get(node);
  while (current) {
    chain.push(current);
    current = parentMap.get(current);
  }
  chain.reverse();
  return chain;
}

/**
 * @param {import('estree').Node | null | undefined} node
 * @returns {import('estree').Node | null | undefined}
 */
function skipParens(node) {
  let current = node;
  while (current?.type === "ParenthesizedExpression") {
    current = current.expression;
  }
  return current;
}

/**
 * @param {import('estree').Node | null | undefined} root
 * @param {import('estree').Node} target
 */
function treeContains(root, target) {
  if (root == null || typeof root !== "object" || typeof root.type !== "string") {
    return false;
  }
  if (root === target) return true;
  for (const key of Object.keys(root)) {
    if (key === "parent" || key === "range" || key === "loc") continue;
    const value = root[key];
    if (Array.isArray(value)) {
      for (const item of value) {
        if (item && typeof item.type === "string" && treeContains(item, target)) {
          return true;
        }
      }
    } else if (value && typeof value.type === "string" && treeContains(value, target)) {
      return true;
    }
  }
  return false;
}

/**
 * @param {import('estree').Expression | import('estree').Super | import('estree').PrivateIdentifier | null | undefined} node
 */
function isNumericLiteral(node) {
  if (node == null || node.type === "Super" || node.type === "PrivateIdentifier") {
    return false;
  }
  if (node.type === "Literal" && typeof node.value === "number") return true;
  if (node.type === "UnaryExpression" && node.operator === "-") {
    return isNumericLiteral(node.argument);
  }
  return false;
}

/**
 * @param {import('estree').Node} node
 */
function isScrollYIdentifier(node) {
  return node.type === "Identifier" && node.name === SCROLL_Y;
}

/**
 * @param {import('estree').Node} node
 */
function isScrollYMemberRead(node) {
  if (node.type !== "MemberExpression" && node.type !== "OptionalMemberExpression") {
    return false;
  }
  if (!node.computed && node.property.type === "Identifier") {
    return node.property.name === SCROLL_Y;
  }
  if (
    node.computed &&
    node.property.type === "Literal" &&
    node.property.value === SCROLL_Y
  ) {
    return true;
  }
  return false;
}

/**
 * @param {import('estree').Expression} node
 */
function isExactScrollYReferenceExpression(node) {
  const bare = skipParens(node);
  return isScrollYIdentifier(bare) || isScrollYMemberRead(bare);
}

/**
 * @param {import('estree').LogicalExpression} node
 */
function isScrollYNumericNullishCoalesce(node) {
  if (node.operator !== "??") return false;
  if (!isExactScrollYReferenceExpression(node.left)) return false;
  return isNumericLiteral(node.right);
}

/**
 * @param {import('estree').Node[]} ancestors
 * @param {number} offsetFromEnd
 */
function ancestorFromEnd(ancestors, offsetFromEnd) {
  const index = ancestors.length - offsetFromEnd;
  return index >= 0 ? ancestors[index] : undefined;
}

/**
 * @param {import('estree').Node} refNode
 * @param {import('estree').Node[]} ancestors
 */
function enclosingNullishDefault(refNode, ancestors) {
  for (const ancestor of ancestors) {
    if (
      ancestor.type === "LogicalExpression" &&
      ancestor.operator === "??" &&
      isScrollYNumericNullishCoalesce(ancestor) &&
      treeContains(ancestor.left, refNode)
    ) {
      return ancestor;
    }
  }
  return null;
}

/**
 * @param {import('estree').Node} refNode
 * @param {import('estree').Node[]} ancestors
 */
function unwrapForContext(refNode, ancestors) {
  let expr = refNode;
  let parent = ancestorFromEnd(ancestors, 1);
  let effectiveAncestors = ancestors;

  while (parent?.type === "ParenthesizedExpression") {
    expr = parent;
    effectiveAncestors = effectiveAncestors.slice(0, -1);
    parent = ancestorFromEnd(effectiveAncestors, 1);
  }

  const nullish = enclosingNullishDefault(refNode, ancestors);
  if (nullish) {
    expr = nullish;
    const nullishIdx = ancestors.indexOf(nullish);
    if (nullishIdx !== -1) {
      effectiveAncestors = ancestors.slice(0, nullishIdx);
      parent = ancestorFromEnd(effectiveAncestors, 1);
    }
  }

  return { expr, parent, effectiveAncestors };
}

/**
 * @param {import('estree').Node} refNode
 * @param {import('estree').Node[]} ancestors
 */
function isRenamedDestructuringKey(refNode, ancestors) {
  const parent = ancestorFromEnd(ancestors, 1);
  const grandparent = ancestorFromEnd(ancestors, 2);
  if (parent?.type !== "Property" || grandparent?.type !== "ObjectPattern") {
    return false;
  }
  if (!isScrollYIdentifier(refNode) || parent.key !== refNode) return false;
  if (parent.shorthand) return false;
  return parent.value.type === "Identifier" && parent.value.name !== SCROLL_Y;
}

/**
 * @param {import('estree').Node} refNode
 * @param {import('estree').Node[]} ancestors
 */
function isDeclarationPosition(refNode, ancestors) {
  if (isRenamedDestructuringKey(refNode, ancestors)) {
    return false;
  }

  const parent = ancestorFromEnd(ancestors, 1);
  const grandparent = ancestorFromEnd(ancestors, 2);

  if (parent?.type === "TSPropertySignature") {
    const key = parent.key;
    if (key === refNode || (key.type === "Identifier" && key.name === SCROLL_Y)) {
      return true;
    }
  }

  if (
    parent?.type === "Property" &&
    grandparent?.type === "ObjectPattern" &&
    parent.shorthand &&
    isScrollYIdentifier(refNode) &&
    (parent.key === refNode || parent.value === refNode)
  ) {
    return true;
  }

  if (
    parent?.type === "Property" &&
    grandparent?.type !== "ObjectPattern" &&
    parent.key === refNode &&
    isScrollYIdentifier(refNode)
  ) {
    return true;
  }

  if (isScrollYIdentifier(refNode)) {
    if (parent?.type === "AssignmentPattern" && parent.left === refNode) {
      return true;
    }
    for (const ancestor of ancestors) {
      if (
        ancestor.type !== "FunctionDeclaration" &&
        ancestor.type !== "FunctionExpression" &&
        ancestor.type !== "ArrowFunctionExpression"
      ) {
        continue;
      }
      for (const param of ancestor.params) {
        if (param === refNode) return true;
        if (param.type === "ObjectPattern") {
          for (const prop of param.properties) {
            if (prop.type !== "Property") continue;
            if (
              prop.shorthand &&
              isScrollYIdentifier(refNode) &&
              (prop.key === refNode || prop.value === refNode)
            ) {
              return true;
            }
          }
        }
      }
    }
  }

  return false;
}

/**
 * @param {import('estree').CallExpression} callNode
 */
function isBindCallApplyCall(callNode) {
  const callee = callNode.callee;
  if (callee.type !== "MemberExpression" && callee.type !== "OptionalMemberExpression") {
    return false;
  }
  if (callee.computed) return false;
  if (callee.property.type !== "Identifier") return false;
  return BIND_CALL_APPLY.has(callee.property.name);
}

/**
 * Pass-through `scrollY` as a call argument only for plain calls, not for
 * `.bind`/`.call`/`.apply`, and not when the callee is itself a call (e.g.
 * `((a,b)=>a-b).bind(null)(y, scrollY)`).
 *
 * @param {import('estree').Expression | import('estree').Super} callee
 */
function isPassThroughCallCalleeAllowed(callee) {
  if (callee.type === "CallExpression" || callee.type === "OptionalCallExpression") {
    return false;
  }
  if (callee.type === "Identifier") return true;
  if (
    (callee.type === "MemberExpression" ||
      callee.type === "OptionalMemberExpression") &&
    !callee.computed &&
    callee.property.type === "Identifier"
  ) {
    return !BIND_CALL_APPLY.has(callee.property.name);
  }
  return false;
}

/**
 * @param {import('estree').Expression} expr
 * @param {import('estree').Node | null | undefined} parent
 * @param {import('estree').Node | null | undefined} grandparent
 */
function isPassThroughAtParent(expr, parent, grandparent) {
  if (parent == null) return false;
  const bare = skipParens(expr);

  const isPassthroughValue =
    isExactScrollYReferenceExpression(bare) ||
    (bare.type === "LogicalExpression" && isScrollYNumericNullishCoalesce(bare));

  if (!isPassthroughValue) return false;

  if (
    parent.type === "Property" &&
    grandparent?.type !== "ObjectPattern" &&
    skipParens(parent.value) === bare
  ) {
    return true;
  }

  if (parent.type === "JSXExpressionContainer" && skipParens(parent.expression) === bare) {
    return true;
  }

  if (
    (parent.type === "CallExpression" || parent.type === "OptionalCallExpression") &&
    isPassThroughCallCalleeAllowed(parent.callee) &&
    parent.arguments.some((arg) => skipParens(arg) === bare)
  ) {
    return true;
  }

  return false;
}

/**
 * @param {import('estree').Expression} expr
 * @param {import('estree').Node | null | undefined} parent
 * @param {import('estree').Node[]} ancestors
 */
function isUseHookDependency(expr, parent, ancestors) {
  const bare = skipParens(expr);
  if (!isExactScrollYReferenceExpression(bare)) return false;
  if (parent?.type !== "ArrayExpression") return false;
  if (!parent.elements.some((el) => el != null && skipParens(el) === bare)) {
    return false;
  }
  for (const ancestor of ancestors) {
    if (ancestor.type !== "CallExpression") continue;
    if (ancestor.arguments[1] !== parent) continue;
    const callee = ancestor.callee;
    if (callee.type === "Identifier" && callee.name.startsWith("use")) {
      return true;
    }
  }
  return false;
}

/**
 * @param {import('estree').Node} refNode
 * @param {import('estree').Node[]} ancestors
 */
function isAllowedScrollYUse(refNode, ancestors) {
  if (isDeclarationPosition(refNode, ancestors)) return true;

  const { expr, parent, effectiveAncestors } = unwrapForContext(refNode, ancestors);
  const grandparent = ancestorFromEnd(effectiveAncestors, 2);

  if (
    parent?.type === "CallExpression" &&
    isBindCallApplyCall(parent) &&
    parent.arguments.some((arg) => skipParens(arg) === skipParens(expr))
  ) {
    return false;
  }

  if (isPassThroughAtParent(expr, parent, grandparent)) {
    return true;
  }

  if (isUseHookDependency(expr, parent, effectiveAncestors)) {
    return true;
  }

  return false;
}

/** @type {import('eslint').Rule.RuleModule} */
const rule = {
  meta: {
    type: "problem",
    docs: {
      description:
        "Allow only non-calculation scrollY forms in speech-bubble chart-space guarded files",
    },
    schema: [],
    messages: {
      forbidden: "scrollY は許可した形以外では使えない",
    },
  },
  create(context) {
    if (!shouldApplyChartSpaceGuards(context)) return {};

    /** @type {Map<import('estree').Node, import('estree').Node>} */
    const parentMap = new Map();
    indexParents(context.sourceCode.ast, null, parentMap);

    /**
     * @param {import('estree').Node} node
     */
    function checkReference(node) {
      const ancestors = ancestorsOf(node, parentMap);
      if (isAllowedScrollYUse(node, ancestors)) return;
      context.report({ node, messageId: "forbidden" });
    }

    return {
      /** @param {import('estree').Identifier} node */
      Identifier(node) {
        if (node.name !== SCROLL_Y) return;
        const parent = ancestorsOf(node, parentMap).at(-1);
        if (
          (parent?.type === "MemberExpression" ||
            parent?.type === "OptionalMemberExpression") &&
          parent.property === node &&
          isScrollYMemberRead(parent)
        ) {
          return;
        }
        checkReference(node);
      },
      /** @param {import('estree').MemberExpression} node */
      MemberExpression(node) {
        if (!isScrollYMemberRead(node)) return;
        checkReference(node);
      },
      /** @param {import('estree').OptionalMemberExpression} node */
      OptionalMemberExpression(node) {
        if (!isScrollYMemberRead(node)) return;
        checkReference(node);
      },
    };
  },
};

export default rule;
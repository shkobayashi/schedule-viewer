/** @param {string} filename */
export function normalizeFilename(filename) {
  return filename.replace(/\\/g, "/");
}

/** @param {string} norm */
export function isTestPath(norm) {
  return (
    /\.test\.(t|j)sx?$/.test(norm) ||
    /\.dom\.test\.(t|j)sx?$/.test(norm) ||
    /\.guard\.test\.(t|j)sx?$/.test(norm) ||
    norm.includes("/feature-tests/")
  );
}

/** @type {readonly string[]} */
const SPEECH_BUBBLE_CHART_SPACE_GUARD_FILES = [
  "src/features/speech-bubble/model/bubbleLayout.ts",
  "src/features/speech-bubble/model/chartBarBubbleLayout.ts",
  "src/features/speech-bubble/model/chartLinkBubbleLayout.ts",
  "src/features/speech-bubble/model/chartMilestoneBubbleLayout.ts",
  "src/features/speech-bubble/model/chartBubbleRetarget.ts",
  "src/features/speech-bubble/components/ChartMilestoneBubbles.tsx",
  "src/features/speech-bubble/components/ChartBarBubbles.tsx",
  "src/features/speech-bubble/components/ChartLinkBubbles.tsx",
  "src/features/speech-bubble/components/ChartBubbleRetargetChrome.tsx",
  "src/features/speech-bubble/hooks/useChartBubbleRetargetDrag.ts",
  "src/features/speech-bubble/hooks/useSidebarBubbleRetarget.ts",
];

/** @param {string} norm */
export function isSpeechBubbleChartSpaceGuardFile(norm) {
  return SPEECH_BUBBLE_CHART_SPACE_GUARD_FILES.some((suffix) =>
    norm.endsWith(suffix),
  );
}

/** @param {string} norm */
export function isInGuardScope(norm) {
  return (
    norm.includes("src/shared/chart-space/") ||
    norm.includes("src/features/milestone/") ||
    norm.includes("src/features/bar/") ||
    norm.includes("src/features/summary-bar/") ||
    norm.includes("src/features/lightning-line/") ||
    norm.includes("src/features/dependency-line/") ||
    norm.includes("src/features/row/") ||
    norm.includes("src/features/sidebar/") ||
    isSpeechBubbleChartSpaceGuardFile(norm)
  );
}

/** @param {string} norm */
export function isTransformExceptionFile(norm) {
  const base = norm.split("/").pop() ?? "";
  return (
    base === "chartDateScale.ts" ||
    base === "chartScrollMap.ts" ||
    base === "chartScroll.ts" ||
    base === "chartClientMap.ts" ||
    base === "chartVerticalMap.ts" ||
    base === "chartOverlayLayout.ts" ||
    base === "chartLayoutTokens.ts" ||
    base === "lockKonvaDragAxis.ts" ||
    base === "chartSpaceFixture.ts" ||
    base === "milestoneBandY.ts" ||
    base === "chartBubbleViewport.ts"
  );
}

/** @param {import('eslint').Rule.RuleContext} context */
export function shouldApplyChartSpaceGuards(context) {
  const norm = normalizeFilename(context.filename);
  if (!isInGuardScope(norm)) return false;
  if (isTestPath(norm)) return false;
  if (isTransformExceptionFile(norm)) return false;
  return true;
}

/**
 * @param {import('estree').Expression | import('estree').PrivateIdentifier | import('estree').Super | null | undefined} node
 */
export function involvesIdentifier(node, name) {
  if (node == null || node.type === "PrivateIdentifier" || node.type === "Super") {
    return false;
  }
  if (node.type === "Identifier" && node.name === name) return true;
  if (
    node.type === "MemberExpression" ||
    node.type === "OptionalMemberExpression"
  ) {
    if (node.computed) return involvesIdentifier(node.property, name);
    if (node.property.type === "Identifier" && node.property.name === name) {
      return true;
    }
    return false;
  }
  if (node.type === "UnaryExpression") {
    return involvesIdentifier(node.argument, name);
  }
  if (
    node.type === "TSAsExpression" ||
    node.type === "TSNonNullExpression" ||
    node.type === "TSTypeAssertion" ||
    node.type === "TSSatisfiesExpression"
  ) {
    return involvesIdentifier(node.expression, name);
  }
  if (node.type === "BinaryExpression") {
    return involvesIdentifier(node.left, name) || involvesIdentifier(node.right, name);
  }
  return false;
}

/** @type {readonly string[]} */
export const PX_PER_DAY_SEED_NAMES = ["pxPerDay", "dayWidth"];

/** @type {readonly string[]} */
export const SCROLL_X_SEED_NAMES = ["scrollX"];

/** @type {readonly string[]} */
export const SCROLL_Y_SEED_NAMES = ["scrollY"];

/** @type {readonly string[]} */
export const OFFSET_Y_SEED_NAMES = ["offsetY", "blockOffsetY"];

const WALK_SKIP_KEYS = new Set([
  "parent",
  "leadingComments",
  "trailingComments",
  "range",
  "loc",
]);

/**
 * @param {import('estree').Node | null | undefined} node
 * @param {(child: import('estree').Node) => void} visit
 */
function walkNode(node, visit) {
  if (node == null || typeof node !== "object" || typeof node.type !== "string") {
    return;
  }
  visit(node);
  for (const key of Object.keys(node)) {
    if (WALK_SKIP_KEYS.has(key)) continue;
    const value = node[key];
    if (Array.isArray(value)) {
      for (const item of value) {
        if (item && typeof item.type === "string") {
          walkNode(item, visit);
        }
      }
    } else if (value && typeof value.type === "string") {
      walkNode(value, visit);
    }
  }
}

/**
 * @param {import('estree').Pattern} pattern
 * @param {Set<string>} aliases
 * @param {() => void} onAdd
 */
function addPatternBindings(pattern, aliases, onAdd) {
  if (pattern.type === "Identifier") {
    if (!aliases.has(pattern.name)) {
      aliases.add(pattern.name);
      onAdd();
    }
    return;
  }
  if (pattern.type === "ObjectPattern") {
    for (const prop of pattern.properties) {
      if (prop.type === "RestElement") {
        addPatternBindings(prop.argument, aliases, onAdd);
        continue;
      }
      if (prop.value.type === "Identifier") {
        if (!aliases.has(prop.value.name)) {
          aliases.add(prop.value.name);
          onAdd();
        }
      }
    }
  }
}

/**
 * RHS が seed / 別名の値そのものを指すときだけ、左辺を別名にする。
 *
 * @param {import('estree').Expression | null | undefined} node
 * @param {readonly string[]} seedNames
 * @param {Set<string>} aliases
 */
/**
 * @param {import('estree').Expression | import('estree').PrivateIdentifier | import('estree').Super | null | undefined} node
 */
function isNumericLiteralExpression(node) {
  if (node == null || node.type === "PrivateIdentifier" || node.type === "Super") {
    return false;
  }
  if (node.type === "Literal" && typeof node.value === "number") return true;
  if (node.type === "UnaryExpression" && node.operator === "-") {
    return isNumericLiteralExpression(node.argument);
  }
  return false;
}

/**
 * @param {import('estree').Expression | null | undefined} node
 * @param {readonly string[]} seedNames
 * @param {Set<string>} aliases
 */
function involvesPxPerDayForAliasPropagation(node, seedNames, aliases) {
  if (
    node?.type === "CallExpression" &&
    node.callee.type === "Identifier" &&
    node.callee.name === "chartPxToDays"
  ) {
    return false;
  }
  return expressionInvolvesSeedOrAlias(node, seedNames, aliases);
}

/**
 * 一日幅の別名追跡用。chartPxToDays の戻りは日数なので別名に含めない。
 *
 * @param {import('estree').Expression | null | undefined} node
 * @param {readonly string[]} seedNames
 * @param {Set<string>} aliases
 */
export function expressionPropagatesPxPerDayAlias(node, seedNames, aliases) {
  if (node == null) return false;
  if (
    node.type === "CallExpression" &&
    node.callee.type === "Identifier" &&
    node.callee.name === "chartPxToDays"
  ) {
    return false;
  }
  if (expressionPropagatesToAlias(node, seedNames, aliases)) {
    return true;
  }
  if (
    node.type === "BinaryExpression" &&
    (node.operator === "+" ||
      node.operator === "-" ||
      node.operator === "*" ||
      node.operator === "/")
  ) {
    const leftFromSeed = involvesPxPerDayForAliasPropagation(
      node.left,
      seedNames,
      aliases,
    );
    const rightFromSeed = involvesPxPerDayForAliasPropagation(
      node.right,
      seedNames,
      aliases,
    );
    if (leftFromSeed && isNumericLiteralExpression(node.right) && !rightFromSeed) {
      return true;
    }
    if (rightFromSeed && isNumericLiteralExpression(node.left) && !leftFromSeed) {
      return true;
    }
  }
  return false;
}

export function expressionPropagatesToAlias(node, seedNames, aliases) {
  if (node == null) return false;
  if (node.type === "Identifier") {
    return aliases.has(node.name);
  }
  if (
    node.type === "MemberExpression" ||
    node.type === "OptionalMemberExpression"
  ) {
    if (!node.computed && node.property.type === "Identifier") {
      if (
        aliases.has(node.property.name) ||
        seedNames.includes(node.property.name)
      ) {
        return true;
      }
    }
    if (
      node.computed &&
      node.property.type === "Literal" &&
      typeof node.property.value === "string" &&
      seedNames.includes(node.property.value)
    ) {
      return true;
    }
    return false;
  }
  if (node.type === "CallExpression") {
    const callee = node.callee;
    const isMathMinMax =
      (callee.type === "MemberExpression" &&
        callee.object.type === "Identifier" &&
        callee.object.name === "Math" &&
        callee.property.type === "Identifier" &&
        (callee.property.name === "max" || callee.property.name === "min")) ||
      (callee.type === "Identifier" &&
        (callee.name === "Math.max" || callee.name === "Math.min"));
    if (isMathMinMax) {
      return node.arguments.some((arg) =>
        expressionInvolvesSeedOrAlias(arg, seedNames, aliases),
      );
    }
  }
  return false;
}

/**
 * @param {import('estree').Expression | null | undefined} node
 * @param {readonly string[]} seedNames
 * @param {Set<string>} aliases
 */
export function expressionInvolvesSeedOrAlias(node, seedNames, aliases) {
  if (node == null) return false;
  if (seedNames.some((name) => involvesIdentifier(node, name))) return true;
  let found = false;
  walkNode(node, (child) => {
    if (found) return;
    if (child.type === "Identifier" && aliases.has(child.name)) {
      found = true;
    }
  });
  return found;
}

/**
 * @param {import('estree').Program} program
 * @param {readonly string[]} seedNames
 * @param {(
 *   node: import('estree').Expression | null | undefined,
 *   seedNames: readonly string[],
 *   aliases: Set<string>,
 * ) => boolean} [propagateRhs]
 * @returns {Set<string>}
 */
export function collectIdentifierAliases(
  program,
  seedNames,
  propagateRhs = expressionPropagatesToAlias,
) {
  const aliases = new Set(seedNames);
  /** @type {import('estree').VariableDeclarator[]} */
  const declarators = [];
  /** @type {import('estree').AssignmentExpression[]} */
  const assignments = [];

  walkNode(program, (node) => {
    if (node.type === "VariableDeclarator") {
      declarators.push(node);
    }
    if (node.type === "AssignmentExpression" && node.operator === "=") {
      assignments.push(node);
    }
  });

  let changed = true;
  while (changed) {
    changed = false;
    for (const decl of declarators) {
      if (decl.id.type === "ObjectPattern") {
        for (const prop of decl.id.properties) {
          if (prop.type !== "Property") continue;
          const fromSeed =
            prop.key.type === "Identifier" && seedNames.includes(prop.key.name);
          if (!fromSeed) continue;
          if (prop.value.type === "Identifier") {
            if (!aliases.has(prop.value.name)) {
              aliases.add(prop.value.name);
              changed = true;
            }
          }
        }
      }
      if (decl.init && propagateRhs(decl.init, seedNames, aliases)) {
        addPatternBindings(decl.id, aliases, () => {
          changed = true;
        });
      }
    }
    for (const asgn of assignments) {
      if (!propagateRhs(asgn.right, seedNames, aliases)) {
        continue;
      }
      if (asgn.left.type === "Identifier" && !aliases.has(asgn.left.name)) {
        aliases.add(asgn.left.name);
        changed = true;
      }
    }
  }
  return aliases;
}

/**
 * @param {import('estree').Program} program
 * @returns {Set<string>}
 */
export function collectHeaderHeightLiteralAliases(program) {
  const aliases = new Set();

  /**
   * @param {import('estree').Expression | null | undefined} node
   */
  function isHeaderHeightLiteral(node) {
    return (
      node?.type === "Literal" &&
      (node.value === 40 || node.value === 48)
    );
  }

  walkNode(program, (node) => {
    if (node.type === "VariableDeclarator" && node.id.type === "Identifier") {
      if (isHeaderHeightLiteral(node.init)) {
        aliases.add(node.id.name);
      }
      if (
        node.init?.type === "AssignmentExpression" &&
        node.init.operator === "=" &&
        isHeaderHeightLiteral(node.init.right)
      ) {
        aliases.add(node.id.name);
      }
    }
    if (
      node.type === "AssignmentExpression" &&
      node.operator === "=" &&
      node.left.type === "Identifier" &&
      isHeaderHeightLiteral(node.right)
    ) {
      aliases.add(node.left.name);
    }
  });

  let changed = true;
  while (changed) {
    changed = false;
    walkNode(program, (node) => {
      if (
        node.type === "VariableDeclarator" &&
        node.id.type === "Identifier" &&
        node.init?.type === "Identifier" &&
        aliases.has(node.init.name) &&
        !aliases.has(node.id.name)
      ) {
        aliases.add(node.id.name);
        changed = true;
      }
      if (
        node.type === "AssignmentExpression" &&
        node.operator === "=" &&
        node.left.type === "Identifier" &&
        node.right.type === "Identifier" &&
        aliases.has(node.right.name) &&
        !aliases.has(node.left.name)
      ) {
        aliases.add(node.left.name);
        changed = true;
      }
    });
  }

  return aliases;
}

/**
 * @param {import('estree').Program} program
 * @param {readonly string[]} constantNames
 * @returns {Set<string>}
 */
export function collectConstantIdentifierAliases(program, constantNames) {
  return collectIdentifierAliases(program, constantNames);
}

/**
 * @param {import('estree').Expression | import('estree').PrivateIdentifier | import('estree').Super | null | undefined} node
 * @param {Set<string>} aliases
 */
export function expressionUsesAliases(node, aliases) {
  if (node == null) return false;
  let found = false;
  walkNode(node, (child) => {
    if (found) return;
    if (child.type === "Identifier" && aliases.has(child.name)) {
      found = true;
    }
  });
  return found;
}
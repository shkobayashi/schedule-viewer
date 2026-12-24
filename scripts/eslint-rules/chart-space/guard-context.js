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

/** @param {string} norm */
export function isInGuardScope(norm) {
  return (
    norm.includes("src/shared/chart-space/") ||
    norm.includes("src/features/milestone/")
  );
}

/** @param {string} norm */
export function isTransformExceptionFile(norm) {
  const base = norm.split("/").pop() ?? "";
  return (
    base === "chartDateScale.ts" ||
    base === "chartScrollMap.ts" ||
    base === "chartClientMap.ts" ||
    base === "chartVerticalMap.ts" ||
    base === "chartOverlayLayout.ts" ||
    base === "chartLayoutTokens.ts" ||
    base === "lockKonvaDragAxis.ts" ||
    base === "chartSpaceFixture.ts" ||
    base === "milestoneBandY.ts"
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
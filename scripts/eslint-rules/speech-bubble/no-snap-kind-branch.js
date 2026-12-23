/** @type {import('eslint').Rule.RuleModule} */
const rule = {
  meta: {
    type: "problem",
    docs: {
      description:
        "Disallow branching on target.kind, candidate.kind, or linkKind in snap/retarget code",
    },
    schema: [],
    messages: {
      forbidden:
        "付け替えと吹き出し追加は target.kind / candidate.kind / linkKind で分岐しない",
    },
  },
  create(context) {
    /**
     * @param {import('estree').Node} obj
     */
    function isTargetOrCandidateRoot(obj) {
      if (obj.type === "Identifier") {
        return obj.name === "target" || obj.name === "candidate";
      }
      if (obj.type === "MemberExpression" || obj.type === "OptionalMemberExpression") {
        if (obj.computed) return false;
        if (obj.property.type !== "Identifier") return false;
        return (
          obj.property.name === "target" || obj.property.name === "candidate"
        );
      }
      return false;
    }

    /**
     * @param {import('estree').MemberExpression | import('estree').OptionalMemberExpression} node
     */
    function isForbiddenKindAccess(node) {
      if (node.computed) return false;
      if (node.property.type !== "Identifier" || node.property.name !== "kind") {
        return false;
      }
      return isTargetOrCandidateRoot(node.object);
    }

    return {
      MemberExpression(node) {
        if (isForbiddenKindAccess(node)) {
          context.report({ node, messageId: "forbidden" });
        }
      },
      OptionalMemberExpression(node) {
        if (isForbiddenKindAccess(node)) {
          context.report({ node, messageId: "forbidden" });
        }
      },
      Identifier(node) {
        if (node.name === "linkKind") {
          context.report({ node, messageId: "forbidden" });
        }
      },
    };
  },
};

export default rule;
import noSnapKindBranch from "./no-snap-kind-branch.js";
import noScrollXMathOutsideHelper from "./no-scroll-x-math-outside-helper.js";
import noFillOnBody from "./no-fill-on-body.js";

/** @type {import('eslint').ESLint.Plugin} */
const speechBubblePlugin = {
  meta: {
    name: "eslint-plugin-speech-bubble",
    version: "1.0.0",
  },
  rules: {
    "no-snap-kind-branch": noSnapKindBranch,
    "no-scroll-x-math-outside-helper": noScrollXMathOutsideHelper,
    "no-fill-on-body": noFillOnBody,
  },
};

export default speechBubblePlugin;
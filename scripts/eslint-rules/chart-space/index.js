import noScrollXMathOutsideHelper from "./no-scroll-x-math-outside-helper.js";
import noScrollYMathOutsideHelper from "./no-scroll-y-math-outside-helper.js";
import noUiScaleForCoords from "./no-ui-scale-for-coords.js";
import noReadCssScale from "./no-read-css-scale.js";
import noHeaderHeightLiteral from "./no-header-height-literal.js";
import noMilestoneHeaderConstants from "./no-milestone-header-constants.js";
import noPxPerDayDateMath from "./no-px-per-day-date-math.js";
import noChartGetBoundingClientRect from "./no-chart-get-bounding-client-rect.js";
import noKonvaGetAbsolutePosition from "./no-konva-get-absolute-position.js";
import noDomChartHeaderHeight from "./no-dom-chart-header-height.js";
import noMilestoneOffsetYMathOutsideHelper from "./no-milestone-offset-y-math-outside-helper.js";

/** @type {import('eslint').ESLint.Plugin} */
const chartSpacePlugin = {
  meta: {
    name: "eslint-plugin-chart-space",
    version: "1.0.0",
  },
  rules: {
    "no-scroll-x-math-outside-helper": noScrollXMathOutsideHelper,
    "no-scroll-y-math-outside-helper": noScrollYMathOutsideHelper,
    "no-ui-scale-for-coords": noUiScaleForCoords,
    "no-read-css-scale": noReadCssScale,
    "no-header-height-literal": noHeaderHeightLiteral,
    "no-milestone-header-constants": noMilestoneHeaderConstants,
    "no-px-per-day-date-math": noPxPerDayDateMath,
    "no-chart-get-bounding-client-rect": noChartGetBoundingClientRect,
    "no-konva-get-absolute-position": noKonvaGetAbsolutePosition,
    "no-dom-chart-header-height": noDomChartHeaderHeight,
    "no-milestone-offset-y-math-outside-helper":
      noMilestoneOffsetYMathOutsideHelper,
  },
};

export default chartSpacePlugin;
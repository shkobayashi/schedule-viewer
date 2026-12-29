import { describe, expect, it } from "vitest";
import {
  leftResizeMaxHandleX,
  resizeFromLeftHandle,
  resizeWidthFromRightHandle,
  rightResizeMinHandleX,
  timelineBarHandleHeight,
  timelineBarHandleY,
} from "./timelineBarResize";

describe("timelineBarResize", () => {
  // feature: EDIT-03
  it("sizes handles from bar height 16", () => {
    expect(timelineBarHandleHeight(16)).toBe(11);
    expect(timelineBarHandleY(16, 11)).toBe(2.5);
  });

  // feature: EDIT-03
  // spec: EDIT-03-RESIZE-GEOMETRY
  it("widens the bar when the right handle moves to x 36", () => {
    expect(resizeWidthFromRightHandle(36, 10)).toBe(40);
  });

  // feature: EDIT-03
  // spec: EDIT-03-RESIZE-GEOMETRY
  it("moves the left edge to -10 and width to 40 when the left handle is at x -14", () => {
    expect(resizeFromLeftHandle(0, 30, -14, 10)).toEqual({
      newLeft: -10,
      newW: 40,
    });
  });

  // feature: EDIT-03
  // spec: EDIT-03-RESIZE-GEOMETRY
  it("keeps at least one day when the right handle is dragged inward to x 2", () => {
    expect(resizeWidthFromRightHandle(2, 10)).toBe(10);
  });

  // feature: EDIT-03
  // spec: EDIT-03-RESIZE-GEOMETRY
  it("caps the left handle so the bar stays at least one day wide", () => {
    expect(leftResizeMaxHandleX(100, 30, 10)).toBe(116);
  });

  // feature: EDIT-03
  // spec: EDIT-03-RESIZE-GEOMETRY
  it("stops the right handle at one day of width", () => {
    expect(rightResizeMinHandleX(100, 10)).toBe(106);
  });
});
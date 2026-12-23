import { describe, expect, it } from "vitest";
import { milestoneMarkHit } from "../../../model/chartHitTest";
import { monthHeaderLabelWidth } from "../../../model/monthHeader";
import type { Milestone, MilestoneGroup } from "../../../model/types";
import {
  layoutMilestoneHoverLabel,
  resolveMilestoneHover,
  shouldRestoreMilestoneHoverAfterDrag,
} from "./milestoneHoverLabel";
import {
  MILESTONE_LABEL_GAP,
  type MilestoneBandLayout,
} from "./milestoneBandLayout";
import { formatMilestoneDateChip } from "./milestoneDateChip";

const MS_ID = "00000000-0000-4000-8000-0000000000a1";
const GRP_ID = "e1000001-0000-4000-8000-000000000001";

function milestone(
  overrides: Partial<Milestone> & Pick<Milestone, "id" | "name" | "date">,
): Milestone {
  return {
    confidence: "committed",
    groupId: GRP_ID,
    ...overrides,
  };
}

function bandFixture(input: {
  milestoneName: string;
  displayLabel: string;
}): MilestoneBandLayout {
  const group: MilestoneGroup = { id: GRP_ID, name: "G" };
  const item = milestone({
    id: MS_ID,
    name: input.milestoneName,
    date: "2026-05-01",
  });
  const centerY = 16;
  return {
    blocks: [
      {
        group,
        offsetY: 0,
        height: 32,
        milestones: [item],
        lanes: new Map([[MS_ID, 0]]),
        displayLabels: new Map([[MS_ID, input.displayLabel]]),
        centerYById: new Map([[MS_ID, centerY]]),
      },
    ],
    totalHeight: 32,
    centerYById: new Map([[MS_ID, centerY]]),
    displayLabels: new Map([[MS_ID, input.displayLabel]]),
  };
}

const laneHeight = 32;
const diamondSize = 12;
const fontSize = 11;
const dateToX = () => 60;

describe("layoutMilestoneHoverLabel", () => {
  // spec: VIEW-04-BAND-HOVER-FULL-NAME
  it("wraps within the chart width and shifts left when needed", () => {
    const layout = layoutMilestoneHoverLabel({
      fullName: "あいうえおかきくけこさしすせそたちつてと",
      fontSize: 11,
      anchorX: 180,
      labelTopY: 14.5,
      chartWidth: 200,
      maxHeightPx: 200,
    });
    expect(layout.leftPx).toBeLessThan(180);
    expect(layout.leftPx + layout.widthPx).toBeLessThanOrEqual(200);
    expect(layout.lines.length).toBeGreaterThan(1);
  });

  it("aligns the block top with the label top", () => {
    const layout = layoutMilestoneHoverLabel({
      fullName: "短い",
      fontSize: 11,
      anchorX: 10,
      labelTopY: 30,
      chartWidth: 200,
      maxHeightPx: 200,
    });
    expect(layout.topPx).toBe(30);
  });

  // spec: VIEW-04-BAND-HOVER-FULL-NAME
  it("truncates with an ellipsis when the text exceeds max height", () => {
    const layout = layoutMilestoneHoverLabel({
      fullName: "あ".repeat(80),
      fontSize: 11,
      anchorX: 0,
      labelTopY: 14.5,
      chartWidth: 120,
      maxHeightPx: 30,
    });
    expect(layout.lines.length).toBeGreaterThan(0);
    expect(layout.lines[layout.lines.length - 1]).toMatch(/…$/);
  });
});

describe("resolveMilestoneHover", () => {
  // spec: VIEW-04-BAND-HOVER-FULL-NAME
  it("resolves a short name that is not truncated", () => {
    const displayName = "短い名";
    const layout = bandFixture({
      milestoneName: displayName,
      displayLabel: displayName,
    });
    const resolved = resolveMilestoneHover(
      MS_ID,
      layout,
      laneHeight,
      diamondSize,
      fontSize,
      dateToX,
    );
    expect(resolved).not.toBeNull();
    const y = 16;
    const x = 60;
    const radius = diamondSize / 2;
    expect(resolved).toEqual({
      id: MS_ID,
      fullName: displayName,
      labelX: x + radius + MILESTONE_LABEL_GAP,
      labelTopY: y - fontSize / 2,
      dateIso: "2026-05-01",
      dateText: formatMilestoneDateChip("2026-05-01"),
      truncated: false,
      displayName,
      diamondX: x,
      diamondY: y,
      diamondSize,
      nameLeftPx: x + radius + MILESTONE_LABEL_GAP,
      nameWidthPx: monthHeaderLabelWidth(displayName, fontSize),
      nameTopPx: y - fontSize / 2,
      nameHeightPx: fontSize,
    });
  });

  // spec: VIEW-04-BAND-HOVER-FULL-NAME
  it("resolves an empty name", () => {
    const displayName = "";
    const layout = bandFixture({
      milestoneName: displayName,
      displayLabel: displayName,
    });
    const resolved = resolveMilestoneHover(
      MS_ID,
      layout,
      laneHeight,
      diamondSize,
      fontSize,
      dateToX,
    );
    expect(resolved).not.toBeNull();
    expect(resolved!.displayName).toBe("");
    expect(resolved!.nameWidthPx).toBe(0);
    expect(resolved!.truncated).toBe(false);
  });

  // spec: VIEW-04-BAND-HOVER-FULL-NAME
  it("marks a truncated name as truncated", () => {
    const layout = bandFixture({
      milestoneName: "とても長いマイルストン名",
      displayLabel: "とても長…",
    });
    const resolved = resolveMilestoneHover(
      MS_ID,
      layout,
      laneHeight,
      diamondSize,
      fontSize,
      dateToX,
    );
    expect(resolved).not.toBeNull();
    expect(resolved!.truncated).toBe(true);
    expect(resolved!.displayName).toBe("とても長…");
    expect(resolved!.fullName).toBe("とても長いマイルストン名");
  });

  // spec: VIEW-04-BAND-HOVER-FULL-NAME
  it("returns null when the hovered id is not on the band", () => {
    const layout = bandFixture({
      milestoneName: "MS",
      displayLabel: "MS",
    });
    const resolved = resolveMilestoneHover(
      "00000000-0000-4000-8000-000000099999",
      layout,
      laneHeight,
      diamondSize,
      fontSize,
      dateToX,
    );
    expect(resolved).toBeNull();
  });
});

describe("shouldRestoreMilestoneHoverAfterDrag", () => {
  const diamondSize = 12;
  const fontSize = 11;
  const markX = 120;
  const markY = 24;

  // spec: VIEW-04-BAND-HOVER-DATE
  it("restores hover after drag when the pointer stays on the diamond", () => {
    expect(
      shouldRestoreMilestoneHoverAfterDrag({
        linkMode: false,
        pointer: { x: markX, y: markY },
        markX,
        markY,
        diamondSize,
        fontSize,
        displayName: "承認",
      }),
    ).toBe(true);
  });

  // spec: VIEW-04-BAND-HOVER-DATE
  it("restores hover after drag when the pointer stays on the display name", () => {
    const displayName = "承認";
    const hit = milestoneMarkHit(diamondSize, fontSize, displayName);
    expect(hit.label).not.toBeNull();
    const label = hit.label!;
    const localX = label.x + label.width / 2;
    const localY = label.y + label.height / 2;
    expect(
      shouldRestoreMilestoneHoverAfterDrag({
        linkMode: false,
        pointer: { x: markX + localX, y: markY + localY },
        markX,
        markY,
        diamondSize,
        fontSize,
        displayName,
      }),
    ).toBe(true);
  });

  // spec: VIEW-04-BAND-HOVER-DATE
  it("does not restore hover after drag in link mode", () => {
    expect(
      shouldRestoreMilestoneHoverAfterDrag({
        linkMode: true,
        pointer: { x: markX, y: markY },
        markX,
        markY,
        diamondSize,
        fontSize,
        displayName: "承認",
      }),
    ).toBe(false);
  });

  // spec: VIEW-04-BAND-HOVER-DATE
  it("does not restore hover after drag when the pointer is off the mark", () => {
    expect(
      shouldRestoreMilestoneHoverAfterDrag({
        linkMode: false,
        pointer: { x: markX + 200, y: markY },
        markX,
        markY,
        diamondSize,
        fontSize,
        displayName: "承認",
      }),
    ).toBe(false);
  });

  // spec: VIEW-04-BAND-HOVER-DATE
  it("does not restore hover after drag when the pointer position is missing", () => {
    expect(
      shouldRestoreMilestoneHoverAfterDrag({
        linkMode: false,
        pointer: null,
        markX,
        markY,
        diamondSize,
        fontSize,
        displayName: "承認",
      }),
    ).toBe(false);
  });

  // spec: VIEW-04-BAND-HOVER-DATE
  it("restores hover after a date-changing drag using the committed mark x", () => {
    const originX = 100;
    const pxPerDay = 8;
    const deltaDays = 2;
    const committedMarkX = originX + deltaDays * pxPerDay;
    const displayName = "";
    expect(
      shouldRestoreMilestoneHoverAfterDrag({
        linkMode: false,
        pointer: { x: committedMarkX, y: markY },
        markX: committedMarkX,
        markY,
        diamondSize,
        fontSize,
        displayName,
      }),
    ).toBe(true);
    expect(
      shouldRestoreMilestoneHoverAfterDrag({
        linkMode: false,
        pointer: { x: committedMarkX, y: markY },
        markX: originX,
        markY,
        diamondSize,
        fontSize,
        displayName,
      }),
    ).toBe(false);
  });
});
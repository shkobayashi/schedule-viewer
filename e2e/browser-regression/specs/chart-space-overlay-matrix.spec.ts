import { expect, test, type Page } from "playwright/test";
import {
  SPEECH_BUBBLE_DEFAULT_DX,
  SPEECH_BUBBLE_DEFAULT_DY,
  SPEECH_BUBBLE_DEFAULT_WIDTH,
} from "../../../src/features/speech-bubble/model/bubbles.ts";
import {
  type ChartSpaceMatrixCell,
  type ChartSpaceMatrixTarget,
  CHART_SPACE_MATRIX_TARGETS,
  forEachChartSpaceMatrixCell,
} from "../helpers/chartSpaceMatrix.ts";
import {
  type ChartScreenRect,
  readBubbleTailAnchorClient,
  readDomScreenRect,
  readKonvaMilestoneDiamondScreenRect,
  readKonvaTaskBarAttachScreenRect,
} from "../helpers/chartScreenRect.ts";
import {
  pointerOnMilestoneDiamond,
  readBarBoxForTask,
  requireKonva,
} from "../helpers/konvaUi.ts";
import { wheelShiftHorizontalOnChart } from "../helpers/nav.ts";
import { ensureKonvaProbed } from "../helpers/probeSetup.ts";
import { setDisplayScale } from "../helpers/settings.ts";
import {
  bootNormalPage,
  dismissBlockingUi,
  fullSchedulePath,
  openScheduleFile,
  readChartScrollXProbe,
  readMovableHeaderClientX,
  waitForTitle,
} from "../helpers/session.ts";

const CHART_BAR_OVERLAY = ".chart-bar-bubbles-overlay";
const CHART_MILESTONE_OVERLAY = ".chart-milestone-bubbles-overlay";
const SCROLL_AFTER_MIN_DELTA = 48;
const DRAG_DELTA_X = 24;

type TargetBubble = {
  bubbleId: string;
  attachSide: string;
  overlaySelector: string;
};

const targetBubbles = new Map<string, TargetBubble>();

function overlayForTarget(target: ChartSpaceMatrixTarget): string {
  return target.kind === "bar" ? CHART_BAR_OVERLAY : CHART_MILESTONE_OVERLAY;
}

function bubbleDomSelector(overlaySelector: string, bubbleId: string): string {
  return `${overlaySelector} .sidebar-bubble[data-bubble-id="${bubbleId}"]`;
}

function bubbleRootSelector(overlaySelector: string): string {
  return `${overlaySelector} .sidebar-bubble[data-bubble-id]`;
}

function inferAttachSide(
  anchor: { x: number; y: number },
  target: ChartScreenRect,
): string {
  if (anchor.x === target.right) return "right";
  if (anchor.x === target.left) return "left";
  if (anchor.y === target.top) return "top";
  if (anchor.y === target.bottom) return "bottom";
  throw new Error(
    `attach side not on milestone edge: anchor ${anchor.x},${anchor.y} target ${target.left},${target.top},${target.right},${target.bottom}`,
  );
}

async function readTargetScreenRect(
  page: Page,
  target: ChartSpaceMatrixTarget,
): Promise<ChartScreenRect> {
  if (target.kind === "bar") {
    return readKonvaTaskBarAttachScreenRect(page, target.taskName);
  }
  return readKonvaMilestoneDiamondScreenRect(page, target.milestoneName);
}

function targetCenter(rect: ChartScreenRect): { x: number; y: number } {
  return {
    x: Math.round((rect.left + rect.right) / 2),
    y: Math.round((rect.top + rect.bottom) / 2),
  };
}

async function readHorizontalScrollProbe(page: Page): Promise<number | null> {
  return (await readMovableHeaderClientX(page)) ?? (await readChartScrollXProbe(page));
}

async function waitForOverlayVisible(
  page: Page,
  overlaySelector: string,
): Promise<void> {
  await expect
    .poll(async () => page.locator(overlaySelector).count(), { timeout: 15_000 })
    .toBeGreaterThan(0);
}

async function scrollChartHorizontallyAfter(
  page: Page,
  target: ChartSpaceMatrixTarget,
  bubble: TargetBubble,
): Promise<void> {
  const scrollBefore = await readHorizontalScrollProbe(page);
  for (let step = 0; step < 16; step += 1) {
    await wheelShiftHorizontalOnChart(page, 100);
    await pollTargetVisible(page, target);
    const scrollAfter = await readHorizontalScrollProbe(page);
    const overlayVisible = (await page.locator(bubble.overlaySelector).count()) > 0;
    if (
      overlayVisible &&
      scrollBefore != null &&
      scrollAfter != null &&
      Math.abs(scrollAfter - scrollBefore) >= SCROLL_AFTER_MIN_DELTA
    ) {
      return;
    }
  }
  throw new Error(`chart scroll after did not settle for ${target.id}`);
}

async function pollTargetVisible(page: Page, target: ChartSpaceMatrixTarget): Promise<void> {
  await expect
    .poll(
      async () => {
        if (target.kind === "bar") {
          try {
            const rect = await readKonvaTaskBarAttachScreenRect(page, target.taskName);
            return rect.width > 0 && rect.height > 0;
          } catch {
            return false;
          }
        }
        return (await pointerOnMilestoneDiamond(page, target.milestoneName)) != null;
      },
      { timeout: 15_000 },
    )
    .toBe(true);
}

async function addBarBubble(page: Page, taskName: string, expectedCount: number): Promise<void> {
  const bar = await readBarBoxForTask(page, taskName);
  await page.mouse.click(bar.right - 4, bar.centerY, { button: "right" });
  await page.locator(".context-menu").waitFor({ state: "visible" });
  await page
    .locator(".context-menu [role='menuitem']", { hasText: "吹き出しを追加" })
    .click();
  await expect(page.locator(bubbleRootSelector(CHART_BAR_OVERLAY))).toHaveCount(expectedCount);
  await page.keyboard.press("Escape");
}

async function addMilestoneBubble(
  page: Page,
  milestoneName: string,
  expectedCount: number,
): Promise<void> {
  await expect
    .poll(async () => pointerOnMilestoneDiamond(page, milestoneName))
    .not.toBeNull();
  const diamond = await pointerOnMilestoneDiamond(page, milestoneName);
  if (!diamond) {
    throw new Error(`milestone diamond missing: ${milestoneName}`);
  }
  await page.mouse.click(diamond.x, diamond.y, { button: "right" });
  await page.locator(".context-menu").waitFor({ state: "visible" });
  await page
    .locator(".context-menu [role='menuitem']", { hasText: "吹き出しを追加" })
    .click();
  await expect(page.locator(bubbleRootSelector(CHART_MILESTONE_OVERLAY))).toHaveCount(
    expectedCount,
  );
  await page.keyboard.press("Escape");
}

async function ensureTargetBubbles(page: Page): Promise<void> {
  targetBubbles.clear();
  const setupOrder = [
    ...CHART_SPACE_MATRIX_TARGETS.filter((entry) => entry.kind === "milestone"),
    ...CHART_SPACE_MATRIX_TARGETS.filter((entry) => entry.kind === "bar"),
  ];
  for (const target of setupOrder) {
    const overlaySelector = overlayForTarget(target);
    const beforeCount = await page.locator(bubbleRootSelector(overlaySelector)).count();
    if (target.kind === "bar") {
      await addBarBubble(page, target.taskName, beforeCount + 1);
    } else {
      await addMilestoneBubble(page, target.milestoneName, beforeCount + 1);
    }
    const bubble = page.locator(bubbleRootSelector(overlaySelector)).nth(beforeCount);
    await expect(bubble).toHaveAttribute("data-bubble-id", /.+/);
    const bubbleId = await bubble.getAttribute("data-bubble-id");
    if (bubbleId == null) {
      throw new Error(`bubble id missing for ${target.id}`);
    }
    let attachSide = await bubble.getAttribute("data-attach-side");
    if (attachSide == null && target.kind === "milestone") {
      await expect
        .poll(async () =>
          readBubbleTailAnchorClient(page, overlaySelector, bubbleId).then(() => true),
        )
        .toBe(true);
      const anchor = await readBubbleTailAnchorClient(page, overlaySelector, bubbleId);
      const diamondRect = await readKonvaMilestoneDiamondScreenRect(
        page,
        target.milestoneName,
      );
      attachSide = inferAttachSide(anchor, diamondRect);
    }
    if (attachSide == null) {
      throw new Error(`attach side missing for ${target.id}`);
    }
    targetBubbles.set(target.id, { bubbleId, attachSide, overlaySelector });
  }
}

function primaryEdgeDelta(
  attachSide: string,
  anchor: { x: number; y: number },
  target: ChartScreenRect,
): number {
  switch (attachSide) {
    case "right":
      return anchor.x - target.right;
    case "left":
      return anchor.x - target.left;
    case "top":
      return anchor.y - target.top;
    case "bottom":
      return anchor.y - target.bottom;
    default:
      throw new Error(`unknown attach side: ${attachSide}`);
  }
}

async function readMeasurement(
  page: Page,
  target: ChartSpaceMatrixTarget,
  bubble: TargetBubble,
): Promise<{ anchor: { x: number; y: number }; target: ChartScreenRect }> {
  const anchor = await readBubbleTailAnchorClient(
    page,
    bubble.overlaySelector,
    bubble.bubbleId,
  );
  const targetRect = await readTargetScreenRect(page, target);
  return { anchor, target: targetRect };
}

function assertAttachOnEdge(
  attachSide: string,
  anchor: { x: number; y: number },
  target: ChartScreenRect,
): void {
  switch (attachSide) {
    case "right":
      expect(anchor.x).toBe(target.right);
      break;
    case "left":
      expect(anchor.x).toBe(target.left);
      break;
    case "top":
      expect(anchor.y).toBe(target.top);
      break;
    case "bottom":
      expect(anchor.y).toBe(target.bottom);
      break;
    default:
      throw new Error(`unknown attach side: ${attachSide}`);
  }
}

function assertAnchorWithinBar(
  anchor: { x: number; y: number },
  bar: ChartScreenRect,
): void {
  expect(anchor.x).toBeGreaterThanOrEqual(bar.left);
  expect(anchor.x).toBeLessThanOrEqual(bar.right);
  expect(anchor.y).toBeGreaterThanOrEqual(bar.top);
  expect(anchor.y).toBeLessThanOrEqual(bar.bottom);
}

async function assertBubbleDefaultLayout(
  page: Page,
  overlaySelector: string,
  bubbleId: string,
  anchor: { x: number; y: number },
  uiScale: number,
): Promise<void> {
  const bubbleRect = await readDomScreenRect(page, bubbleDomSelector(overlaySelector, bubbleId));
  expect(bubbleRect.left).toBe(anchor.x + SPEECH_BUBBLE_DEFAULT_DX * uiScale);
  expect(bubbleRect.top).toBe(anchor.y + SPEECH_BUBBLE_DEFAULT_DY * uiScale);
  expect(bubbleRect.width).toBe(SPEECH_BUBBLE_DEFAULT_WIDTH * uiScale);
}

async function waitForDragGeometryStable(
  page: Page,
  target: ChartSpaceMatrixTarget,
  bubble: TargetBubble,
): Promise<void> {
  let lastKey = "";
  let streak = 0;
  await expect.poll(async () => {
    const sample = await readMeasurement(page, target, bubble);
    const key = [
      sample.anchor.x,
      sample.anchor.y,
      sample.target.left,
      sample.target.top,
      sample.target.right,
      sample.target.bottom,
    ].join(",");
    if (key === lastKey) {
      streak += 1;
    } else {
      lastKey = key;
      streak = 1;
    }
    return streak;
  }).toBeGreaterThanOrEqual(2);
}

async function performGesture(
  page: Page,
  cell: ChartSpaceMatrixCell,
  target: ChartSpaceMatrixTarget,
  bubble: TargetBubble,
  targetRect: ChartScreenRect,
): Promise<void> {
  const center = targetCenter(targetRect);
  if (cell.gesture === "hover") {
    await page.mouse.move(center.x, center.y);
    return;
  }
  if (target.kind === "bar") {
    const bubbleBox = await page
      .locator(bubbleDomSelector(bubble.overlaySelector, bubble.bubbleId))
      .boundingBox();
    if (!bubbleBox) {
      throw new Error(`bubble box missing for ${target.id}`);
    }
    const cx = Math.round(bubbleBox.x + bubbleBox.width / 2);
    const cy = Math.round(bubbleBox.y + bubbleBox.height / 2);
    await page.mouse.move(cx, cy);
    await page.mouse.down();
    await page.mouse.move(cx + DRAG_DELTA_X, cy, { steps: 4 });
    await waitForDragGeometryStable(page, target, bubble);
    return;
  }
  await page.mouse.move(center.x, center.y);
  await page.mouse.down();
  await page.mouse.move(center.x + DRAG_DELTA_X, center.y, { steps: 4 });
  await waitForDragGeometryStable(page, target, bubble);
}

async function releaseDragIfNeeded(page: Page, gesture: ChartSpaceMatrixCell["gesture"]): Promise<void> {
  if (gesture !== "drag") return;
  await page.keyboard.press("Escape");
  await page.mouse.up();
}

test.beforeAll(async ({ browser }) => {
  await ensureKonvaProbed(browser);
});

test.beforeEach(async ({ page }) => {
  await bootNormalPage(page, 5173, { clearLocalStorage: true });
  await openScheduleFile(page, fullSchedulePath);
  await waitForTitle(page, "回帰の詳細");
  await page.locator(".timeline-body").waitFor({ state: "visible" });
});

test("keeps chart bubble tail anchors on bar and diamond attach points across the chart-space matrix", async ({
  page,
}) => {
  test.setTimeout(300_000);
  requireKonva();

  await page.getByRole("button", { name: "今日" }).click();
  await ensureTargetBubbles(page);

  let activeScale = "1";
  let previousScroll: ChartSpaceMatrixCell["scroll"] | null = null;
  const edgeByCombo = new Map<string, { before?: number; after?: number }>();

  await forEachChartSpaceMatrixCell(async (cell) => {
    const bubble = targetBubbles.get(cell.target.id);
    if (!bubble) {
      throw new Error(`bubble missing for ${cell.target.id}`);
    }

    if (cell.scale.scale !== activeScale) {
      await page.keyboard.press("Escape");
      await page.mouse.up();
      await page.getByRole("button", { name: "今日" }).click();
      await setDisplayScale(page, cell.scale.scale);
      activeScale = cell.scale.scale;
      await dismissBlockingUi(page);
      if (cell.scale.scale === "2") {
        await page.getByRole("button", { name: "全体", exact: true }).click();
      }
      await page.getByRole("button", { name: "今日" }).click();
      await expect
        .poll(async () => page.locator(".timeline-body canvas").count(), { timeout: 15_000 })
        .toBeGreaterThan(0);
      if (cell.target.kind === "bar") {
        await page
          .locator(".sidebar-row.task", { hasText: cell.target.taskName })
          .first()
          .scrollIntoViewIfNeeded();
      }
      await pollTargetVisible(page, cell.target);
      await waitForOverlayVisible(page, bubble.overlaySelector);
    }

    if (cell.scroll === "before") {
      if (previousScroll === "after") {
        await page.getByRole("button", { name: "今日" }).click();
        await pollTargetVisible(page, cell.target);
      }
    } else {
      await scrollChartHorizontallyAfter(page, cell.target, bubble);
    }
    previousScroll = cell.scroll;

    await waitForOverlayVisible(page, bubble.overlaySelector);

    const targetRect = await readTargetScreenRect(page, cell.target);
    await performGesture(page, cell, cell.target, bubble, targetRect);

    const { anchor, target: measuredTarget } = await readMeasurement(page, cell.target, bubble);

    assertAttachOnEdge(bubble.attachSide, anchor, measuredTarget);
    if (cell.target.kind === "bar") {
      assertAnchorWithinBar(anchor, measuredTarget);
    }

    await assertBubbleDefaultLayout(
      page,
      bubble.overlaySelector,
      bubble.bubbleId,
      anchor,
      cell.scale.uiScale,
    );

    const comboKey = `${cell.target.id}|${cell.gesture}|${cell.scale.scale}`;
    const edgeDelta = primaryEdgeDelta(bubble.attachSide, anchor, measuredTarget);
    const entry = edgeByCombo.get(comboKey) ?? {};
    entry[cell.scroll] = edgeDelta;
    edgeByCombo.set(comboKey, entry);

    await releaseDragIfNeeded(page, cell.gesture);

    if (cell.scroll === "after") {
      await page.getByRole("button", { name: "今日" }).click();
      await pollTargetVisible(page, cell.target);
    }
  });

  for (const [comboKey, edges] of edgeByCombo) {
    expect(edges.before, `before scroll edge for ${comboKey}`).toBeDefined();
    expect(edges.after, `after scroll edge for ${comboKey}`).toBeDefined();
    expect(edges.before).toBe(edges.after);
  }
});
import { expect, test, type Page } from "playwright/test";
import { ensureKonvaProbed } from "../helpers/probeSetup.ts";
import {
  pointerOnMilestoneDiamond,
  pointerOnMilestoneLabel,
  requireKonva,
} from "../helpers/konvaUi.ts";
import { setDisplayScale } from "../helpers/settings.ts";
import {
  bootNormalPage,
  fullSchedulePath,
  openScheduleFile,
  waitForFitToWidthSettled,
  waitForTitle,
} from "../helpers/session.ts";

const DISPLAY_SCALES = [
  { scale: "1", headerHeight: 40 },
  { scale: "2", headerHeight: 80 },
] as const;

async function prepareFullScheduleChart(page: Page): Promise<void> {
  await openScheduleFile(page, fullSchedulePath);
  await waitForTitle(page, "回帰の詳細");
  await page.locator(".timeline-body").waitFor({ state: "visible" });
  await page.getByRole("button", { name: "全体", exact: true }).click();
  await waitForFitToWidthSettled(page);
}

async function readRoundedClientHeight(page: Page, selector: string): Promise<number> {
  return page.locator(selector).evaluate((el) => Math.round(el.getBoundingClientRect().height));
}

async function readKonvaStageHeight(page: Page, containerSelector: string): Promise<number> {
  return page.locator(containerSelector).evaluate((root) => {
    const konva = root.querySelector(".konvajs-content");
    const target = konva ?? root.querySelector("canvas");
    if (!target) {
      throw new Error("Konva stage not found");
    }
    return Math.round(target.getBoundingClientRect().height);
  });
}

async function assertMilestoneYUnchangedWhileDraggingHorizontally(
  page: Page,
  milestoneName: string,
): Promise<void> {
  const diamondPt = await pointerOnMilestoneDiamond(page, milestoneName);
  if (!diamondPt) {
    throw new Error(`milestone diamond missing: ${milestoneName}`);
  }
  const labelPt = await pointerOnMilestoneLabel(page, milestoneName);
  if (!labelPt) {
    throw new Error(`milestone label missing: ${milestoneName}`);
  }
  const diamondYBefore = Math.round(diamondPt.y);
  const labelYBefore = Math.round(labelPt.y);

  await page.mouse.move(diamondPt.x, diamondPt.y);
  await page.mouse.down();
  await page.mouse.move(diamondPt.x + 40, diamondPt.y, { steps: 6 });

  const diamondDuring = await pointerOnMilestoneDiamond(page, milestoneName);
  const labelDuring = await pointerOnMilestoneLabel(page, milestoneName);
  if (!diamondDuring || !labelDuring) {
    throw new Error(`milestone missing during drag: ${milestoneName}`);
  }
  expect(Math.round(diamondDuring.y)).toBe(diamondYBefore);
  expect(Math.round(labelDuring.y)).toBe(labelYBefore);

  await page.mouse.up();
}

test.beforeAll(async ({ browser }) => {
  await ensureKonvaProbed(browser);
});

test.beforeEach(async ({ page }) => {
  await bootNormalPage(page, 5173, { clearLocalStorage: true });
});

test("matches timeline header css height to the header stage at 100 and 200 percent", async ({
  page,
}) => {
  requireKonva();
  await prepareFullScheduleChart(page);

  for (const { scale, headerHeight } of DISPLAY_SCALES) {
    await setDisplayScale(page, scale);
    await waitForFitToWidthSettled(page);

    const timelineHeaderCss = await readRoundedClientHeight(page, ".timeline-header");
    const timelineHeaderStage = await readKonvaStageHeight(page, ".timeline-header");
    const sidebarHeaderCss = await readRoundedClientHeight(page, ".sidebar-header");

    expect(timelineHeaderCss).toBe(timelineHeaderStage);
    expect(timelineHeaderCss).toBe(headerHeight);
    expect(sidebarHeaderCss).toBe(timelineHeaderCss);
  }
});

test("matches timeline body height to the body stage at 100 and 200 percent", async ({ page }) => {
  requireKonva();
  await prepareFullScheduleChart(page);

  for (const { scale } of DISPLAY_SCALES) {
    await setDisplayScale(page, scale);
    await waitForFitToWidthSettled(page);

    const bodyCss = await readRoundedClientHeight(page, ".timeline-body");
    const bodyStage = await readKonvaStageHeight(page, ".timeline-body");

    expect(bodyCss).toBe(bodyStage);
  }
});

test("keeps first and later group milestone y while dragging horizontally at 100 and 200 percent", async ({
  page,
}) => {
  requireKonva();
  await openScheduleFile(page, fullSchedulePath);
  await waitForTitle(page, "回帰の詳細");
  await page.locator(".timeline-body").waitFor({ state: "visible" });

  for (const { scale } of DISPLAY_SCALES) {
    await setDisplayScale(page, scale);
    await page.getByRole("button", { name: "今日" }).click();
    await waitForFitToWidthSettled(page);
    await expect
      .poll(async () => pointerOnMilestoneDiamond(page, "承認"))
      .not.toBeNull();
    await expect
      .poll(async () => pointerOnMilestoneDiamond(page, "別グループの節目"))
      .not.toBeNull();

    await assertMilestoneYUnchangedWhileDraggingHorizontally(page, "承認");
    await assertMilestoneYUnchangedWhileDraggingHorizontally(page, "別グループの節目");
  }
});
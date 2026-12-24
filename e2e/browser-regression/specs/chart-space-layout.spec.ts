import { expect, test, type Page } from "playwright/test";
import { ensureKonvaProbed } from "../helpers/probeSetup.ts";
import { requireKonva } from "../helpers/konvaUi.ts";
import { clickUndoOnce, releaseTaskBarDrag } from "../helpers/drag.ts";
import { setDisplayScale, readDisplayScaleFactor } from "../helpers/settings.ts";
import {
  bootNormalPage,
  dismissBlockingUi,
  fullSchedulePath,
  openScheduleFile,
  playgroundSchedulePath,
  readChartScrollXProbe,
  readHeaderGridSpacing,
  waitForFitToWidthSettled,
  waitForTitle,
} from "../helpers/session.ts";
import { readKonvaMilestoneDiamondScreenRect } from "../helpers/chartScreenRect.ts";
import {
  forEachPlaygroundMilestoneMatrixCell,
  playgroundMilestoneLayoutCenterY,
  readDiamondBandViewportCenter,
  scrollPlaygroundMilestoneAfter,
  preparePlaygroundMilestoneCell,
  pointerOnPlaygroundMilestoneDiamondKonva,
  readPlaygroundKonvaMilestoneDiamondScreenRect,
  readPlaygroundDayViewHorizontalMetrics,
  readPlaygroundMilestoneDiamondScreenRect,
} from "../helpers/chartSpaceMilestoneMatrix.ts";

const DISPLAY_SCALES = [
  { scale: "1", headerHeight: 40 },
  { scale: "2", headerHeight: 80 },
] as const;

const SCROLL_AFTER_MIN_DELTA = 48;
const HORIZONTAL_DRAG_DELTA = 80;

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

async function readPlaygroundDiamondRect(
  page: Page,
  milestoneName: string,
  uiScale: number,
  pxPerDay: number,
): Promise<import("../helpers/chartScreenRect.ts").ChartScreenRect> {
  try {
    return await readKonvaMilestoneDiamondScreenRect(page, milestoneName);
  } catch {
    const scrollX = (await readChartScrollXProbe(page)) ?? 0;
    return readPlaygroundMilestoneDiamondScreenRect(
      page,
      milestoneName,
      pxPerDay,
      uiScale,
      scrollX,
    );
  }
}

async function readPlaygroundDiamondRectForDrag(
  page: Page,
  milestoneName: string,
  uiScale: number,
  pxPerDay: number,
): Promise<import("../helpers/chartScreenRect.ts").ChartScreenRect> {
  const rect = await readPlaygroundKonvaMilestoneDiamondScreenRect(
    page,
    milestoneName,
    pxPerDay,
    uiScale,
  );
  if (rect == null) {
    throw new Error(`konva milestone diamond missing for drag: ${milestoneName}`);
  }
  return rect;
}

async function assertMilestoneDiamondScreenRectStableWhileDragging(
  page: Page,
  milestoneName: string,
  uiScale: number,
  pxPerDay: number,
): Promise<void> {
  await expect
    .poll(
      async () => {
        const rect = await readPlaygroundKonvaMilestoneDiamondScreenRect(
          page,
          milestoneName,
          pxPerDay,
          uiScale,
        );
        return rect != null;
      },
      { timeout: 30_000 },
    )
    .toBe(true);

  const before = await readPlaygroundDiamondRectForDrag(
    page,
    milestoneName,
    uiScale,
    pxPerDay,
  );
  const scrollX = (await readChartScrollXProbe(page)) ?? 0;
  const layoutCenterY = playgroundMilestoneLayoutCenterY(milestoneName, pxPerDay, uiScale);
  const bandCenter = await readDiamondBandViewportCenter(
    page,
    milestoneName,
    pxPerDay,
    uiScale,
    scrollX,
  );
  expect(Math.round(bandCenter.y)).toBe(Math.round(layoutCenterY));

  const diamondPt = {
    x: Math.round((before.left + before.right) / 2),
    y: Math.round((before.top + before.bottom) / 2),
  };
  const bandBox = await page.locator(".milestone-band").boundingBox();
  if (bandBox == null) {
    throw new Error("milestone band missing for drag");
  }
  const bandLocalX = diamondPt.x - bandBox.x;
  const bandLocalY = diamondPt.y - bandBox.y;
  const canvas = page.locator(".milestone-band canvas").first();
  await canvas.hover({ position: { x: bandLocalX, y: bandLocalY } });
  await page.mouse.down();
  await page.mouse.move(diamondPt.x + 6, diamondPt.y, { steps: 2 });
  const dragDelta = Math.max(HORIZONTAL_DRAG_DELTA, Math.round(2 * pxPerDay));
  await page.mouse.move(diamondPt.x + dragDelta, diamondPt.y, { steps: 16 });

  let during = await readPlaygroundDiamondRectForDrag(
    page,
    milestoneName,
    uiScale,
    pxPerDay,
  );
  const leftBefore = before.left;
  await expect
    .poll(
      async () => {
        during = await readPlaygroundDiamondRectForDrag(
          page,
          milestoneName,
          uiScale,
          pxPerDay,
        );
        return during.left;
      },
      { timeout: 10_000 },
    )
    .not.toBe(leftBefore);

  expect(during.top).toBe(before.top);
  expect(during.bottom).toBe(before.bottom);
  expect(during.width).toBe(before.width);
  expect(during.height).toBe(before.height);

  await releaseTaskBarDrag(page);

  const undo = page.getByRole("button", { name: "取り消し" });
  if (await undo.isEnabled()) {
    await clickUndoOnce(page);
  }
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

// 行列対象: 事業部長承認（経営会議付議前の前提確認）、セキュリティレビュー通過（脆弱性対応完了）、要件確定（スコープ・受入条件の合意）
test("keeps playground milestone diamond vertical screen rect while dragging horizontally across the chart-space matrix", async ({
  page,
}) => {
  test.setTimeout(300_000);
  requireKonva();
  await openScheduleFile(page, playgroundSchedulePath);
  await waitForTitle(page, "AI活用PoC推進プロジェクト（playground）");
  await page.locator(".timeline-body").waitFor({ state: "visible" });
  await page
    .getByRole("group", { name: "表示の切り替え" })
    .getByRole("button", { name: "日", exact: true })
    .click();

  let activeScale = "1";

  await forEachPlaygroundMilestoneMatrixCell(async (cell) => {
    if (cell.scale.scale !== activeScale) {
      await page.keyboard.press("Escape");
      await page.mouse.up();
      await setDisplayScale(page, cell.scale.scale);
      activeScale = cell.scale.scale;
      await dismissBlockingUi(page);
      await expect
        .poll(async () => readDisplayScaleFactor(page), { timeout: 15_000 })
        .toBe(String(cell.scale.uiScale));
    }

    await preparePlaygroundMilestoneCell(page, cell.target.milestoneName);
    const pxPerDay = await readHeaderGridSpacing(page);
    if (pxPerDay == null) {
      throw new Error("pxPerDay unavailable");
    }

    if (cell.scroll === "after") {
      const beforeScroll = await readPlaygroundKonvaMilestoneDiamondScreenRect(
        page,
        cell.target.milestoneName,
        pxPerDay,
        cell.scale.uiScale,
      );
      if (beforeScroll == null) {
        throw new Error(
          `konva milestone diamond missing before horizontal scroll: ${cell.target.milestoneName}`,
        );
      }
      const metricsBefore = await readPlaygroundDayViewHorizontalMetrics(page);
      await scrollPlaygroundMilestoneAfter(page, cell.target.milestoneName);
      const metricsAfterScroll = await readPlaygroundDayViewHorizontalMetrics(page);
      expect(
        Math.abs(metricsAfterScroll.scrollX - metricsBefore.scrollX),
      ).toBeGreaterThanOrEqual(SCROLL_AFTER_MIN_DELTA);
      await preparePlaygroundMilestoneCell(page, cell.target.milestoneName, {
        preserveHorizontalScroll: true,
        skipViewReset: true,
      });
      await expect
        .poll(
          async () =>
            pointerOnPlaygroundMilestoneDiamondKonva(
              page,
              cell.target.milestoneName,
              pxPerDay,
              cell.scale.uiScale,
            ),
          { timeout: 30_000 },
        )
        .not.toBeNull();
    }
    await assertMilestoneDiamondScreenRectStableWhileDragging(
      page,
      cell.target.milestoneName,
      cell.scale.uiScale,
      pxPerDay,
    );
  });
});
import { expect, test } from "playwright/test";
import { ensureKonvaProbed } from "../helpers/probeSetup.ts";
import {
  bootNormalPage,
  openSmokeSchedule,
  waitForFitToWidthSettled,
} from "../helpers/session.ts";
import {
  dragTaskBarByDays,
  readDetailDates,
  releaseTaskBarDrag,
  selectTaskByName,
} from "../helpers/drag.ts";
import { readBarCenterForTask, requireKonva } from "../helpers/konvaUi.ts";

test.beforeAll(async ({ browser }) => {
  await ensureKonvaProbed(browser);
});

async function panBarNearChartRight(
  page: import("playwright/test").Page,
  taskName: string,
): Promise<{ clickX: number; clickY: number }> {
  const bar = await readBarCenterForTask(page, taskName);
  if (!bar) throw new Error("bar missing");
  const chart = await page.locator(".timeline-body").boundingBox();
  const barRight = bar.x + bar.width / 2;
  if (chart && barRight < chart.x + chart.width - 40) {
    const panDelta = Math.round(barRight - (chart.x + chart.width - 48));
    const midY = chart.y + chart.height / 2;
    await page.mouse.move(chart.x + chart.width * 0.5, midY);
    await page.mouse.down({ button: "middle" });
    await page.mouse.move(chart.x + chart.width * 0.5 - panDelta, midY, {
      steps: 8,
    });
    await page.mouse.up({ button: "middle" });
    await page.waitForTimeout(300);
  }
  const barAfterPan = await readBarCenterForTask(page, taskName);
  if (!barAfterPan) throw new Error("bar missing after pan");
  return {
    clickX: barAfterPan.x + barAfterPan.width / 2 - 28,
    clickY: barAfterPan.y,
  };
}

test.beforeEach(async ({ page }) => {
  await bootNormalPage(page, 5173, { clearLocalStorage: true });
  await openSmokeSchedule(page);
  await page.locator(".timeline-body").waitFor({ state: "visible" });
  await page.getByRole("button", { name: "全体", exact: true }).click();
  await waitForFitToWidthSettled(page);
});

test("keeps the task context menu beside the bar without covering the detail panel at 1280 by 800", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  requireKonva();
  await selectTaskByName(page, "設計");
  await dragTaskBarByDays(page, "設計", 2);
  await releaseTaskBarDrag(page);
  const dates = await readDetailDates(page);
  expect(dates.start).toBe("2026-04-06");
  expect(dates.end).toBe("2026-04-10");

  const { clickX, clickY } = await panBarNearChartRight(page, "設計");
  await page.mouse.click(clickX, clickY, { button: "right" });
  const menu = page.locator(".context-menu");
  await expect(menu).toBeVisible({ timeout: 15_000 });

  const menuBox = await menu.boundingBox();
  const detailBox = await page.locator(".detail-panel").boundingBox();
  const viewport = page.viewportSize();
  expect(menuBox).not.toBeNull();
  expect(detailBox).not.toBeNull();
  expect(viewport).not.toBeNull();
  if (menuBox && detailBox && viewport) {
    expect(menuBox.x).toBeGreaterThanOrEqual(0);
    expect(menuBox.y).toBeGreaterThanOrEqual(0);
    expect(menuBox.x + menuBox.width).toBeLessThanOrEqual(viewport.width + 1);
    expect(menuBox.y + menuBox.height).toBeLessThanOrEqual(viewport.height + 1);
    expect(menuBox.x + menuBox.width).toBeLessThanOrEqual(detailBox.x + 1);
    await page.screenshot({
      path: "/opt/cursor/artifacts/issue-629-after-menu-1280.png",
    });
  }
});

test("keeps the task context menu clear of the detail panel at 1024 by 768", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  requireKonva();
  await selectTaskByName(page, "設計");
  await dragTaskBarByDays(page, "設計", 2);
  await releaseTaskBarDrag(page);
  const { clickX, clickY } = await panBarNearChartRight(page, "設計");
  await page.mouse.click(clickX, clickY, { button: "right" });
  const menu = page.locator(".context-menu");
  await expect(menu).toBeVisible({ timeout: 15_000 });
  const menuBox = await menu.boundingBox();
  const detailBox = await page.locator(".detail-panel").boundingBox();
  const viewport = page.viewportSize();
  if (menuBox && detailBox && viewport) {
    expect(menuBox.x + menuBox.width).toBeLessThanOrEqual(detailBox.x + 1);
    expect(menuBox.x + menuBox.width).toBeLessThanOrEqual(viewport.width + 1);
  }
});
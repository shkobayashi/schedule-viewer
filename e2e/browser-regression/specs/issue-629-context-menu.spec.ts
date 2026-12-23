import { expect, test } from "playwright/test";
import { ensureKonvaProbed } from "../helpers/probeSetup.ts";
import {
  bootNormalPage,
  openSmokeSchedule,
  waitForFitToWidthSettled,
} from "../helpers/session.ts";
import {
  dragTaskBarByDays,
  pointerOnTaskBar,
  releaseTaskBarDrag,
  selectTaskByName,
} from "../helpers/drag.ts";
import {
  readBarCenterForTask,
  readBarCenterForTaskWithoutSelect,
  requireKonva,
} from "../helpers/konvaUi.ts";
import { readChartScrollXProbe } from "../helpers/session.ts";

test.beforeAll(async ({ browser }) => {
  await ensureKonvaProbed(browser);
});

async function assertBarLeftEdgeInChart(
  page: import("playwright/test").Page,
  taskName: string,
  minInset = 2,
): Promise<void> {
  const bar = await readBarCenterForTask(page, taskName);
  const chart = await page.locator(".timeline-body").boundingBox();
  if (!bar || !chart) throw new Error("bar or chart missing");
  const barLeft = bar.x - bar.width / 2;
  expect(barLeft).toBeGreaterThanOrEqual(chart.x + minInset);
  expect(barLeft).toBeLessThan(chart.x + chart.width - minInset);
}

async function clearSelectionOnChart(page: import("playwright/test").Page): Promise<void> {
  const body = page.locator(".timeline-body");
  const box = await body.boundingBox();
  if (!box) throw new Error("chart body missing");
  await page.mouse.click(box.x + 24, box.y + box.height - 48);
  await expect(page.getByRole("complementary", { name: "タスクの詳細" })).toHaveCount(0);
}

async function panBarNearChartRight(
  page: import("playwright/test").Page,
  taskName: string,
  readBar: typeof readBarCenterForTask = readBarCenterForTask,
): Promise<{ clickX: number; clickY: number }> {
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const bar = await readBar(page, taskName);
    if (!bar) throw new Error("bar missing");
    const chart = await page.locator(".timeline-body").boundingBox();
    if (!chart) throw new Error("chart missing");
    const barRight = bar.x + bar.width / 2;
    const targetRight = chart.x + chart.width - 12;
    if (barRight >= targetRight - 6) break;
    const panDelta = Math.round(barRight - targetRight);
    const midY = chart.y + chart.height / 2;
    await page.mouse.move(chart.x + chart.width * 0.45, midY);
    await page.mouse.down({ button: "middle" });
    await page.mouse.move(chart.x + chart.width * 0.45 - panDelta, midY, { steps: 10 });
    await page.mouse.up({ button: "middle" });
    await page.waitForTimeout(250);
  }
  const barAfterPan = await readBar(page, taskName);
  if (!barAfterPan) throw new Error("bar missing after pan");
  const chartAfter = await page.locator(".timeline-body").boundingBox();
  if (!chartAfter) throw new Error("chart missing after pan");
  const barRightAfter = barAfterPan.x + barAfterPan.width / 2;
  expect(barRightAfter).toBeGreaterThan(chartAfter.x + chartAfter.width - 40);
  return {
    clickX: barAfterPan.x + barAfterPan.width / 2 - 24,
    clickY: barAfterPan.y,
  };
}

async function prepareDesignBarAtChartRight(
  page: import("playwright/test").Page,
  options?: { panWithoutSelect?: boolean },
): Promise<{ clickX: number; clickY: number }> {
  requireKonva();
  await page.getByRole("group", { name: "表示の切り替え" }).getByRole("button", { name: "週", exact: true }).click();
  await dragTaskBarByDays(page, "設計", 4);
  await releaseTaskBarDrag(page);
  await clearSelectionOnChart(page);
  const readBar = options?.panWithoutSelect
    ? readBarCenterForTaskWithoutSelect
    : readBarCenterForTask;
  const points = await panBarNearChartRight(page, "設計", readBar);
  await clearSelectionOnChart(page);
  return points;
}

async function assertBarLeftEdgeInChartWithoutSelect(
  page: import("playwright/test").Page,
  taskName: string,
  minInset = 2,
): Promise<void> {
  const bar = await readBarCenterForTaskWithoutSelect(page, taskName);
  const chart = await page.locator(".timeline-body").boundingBox();
  if (!bar || !chart) throw new Error("bar or chart missing");
  const barLeft = bar.x - bar.width / 2;
  expect(barLeft).toBeGreaterThanOrEqual(chart.x + minInset);
  expect(barLeft).toBeLessThan(chart.x + chart.width - minInset);
}

async function nudgeChartPastWithKeyboard(
  page: import("playwright/test").Page,
  steps: number,
): Promise<void> {
  await page.locator(".timeline-slot").click();
  const mod = process.platform === "darwin" ? "Meta" : "Control";
  for (let i = 0; i < steps; i += 1) {
    await page.keyboard.press(`${mod}+ArrowLeft`);
  }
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
  await page
    .getByRole("group", { name: "表示の切り替え" })
    .getByRole("button", { name: "週", exact: true })
    .click();
  await dragTaskBarByDays(page, "設計", 2);
  await releaseTaskBarDrag(page);
  await clearSelectionOnChart(page);
  const { clickX, clickY } = await panBarNearChartRight(page, "設計");
  await page.mouse.click(clickX, clickY);
  await expect(page.getByRole("complementary", { name: "タスクの詳細" })).toBeVisible();
  const bar = await readBarCenterForTask(page, "設計");
  if (!bar) throw new Error("bar missing");
  await page.mouse.click(bar.x, bar.y, { button: "right" });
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

test("scrolls horizontally after a left click when the detail panel would hide the bar at the chart edge", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  requireKonva();
  await dragTaskBarByDays(page, "設計", 2);
  await releaseTaskBarDrag(page);
  const { clickX, clickY } = await panBarNearChartRight(page, "設計");
  await clearSelectionOnChart(page);
  await page.screenshot({
    path: "/opt/cursor/artifacts/issue-629-evidence-before-select-wide-chart.png",
  });
  await page.mouse.click(clickX, clickY);
  await expect(page.getByRole("complementary", { name: "タスクの詳細" })).toBeVisible();
  await assertBarLeftEdgeInChart(page, "設計");
  await page.screenshot({
    path: "/opt/cursor/artifacts/issue-629-evidence-after-select-bar-visible.png",
  });
});

test("keeps scrollX where the user scrolled after selecting a bar", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  const { clickX, clickY } = await prepareDesignBarAtChartRight(page);
  await page.mouse.click(clickX, clickY);
  await expect(page.getByRole("complementary", { name: "タスクの詳細" })).toBeVisible();
  await expect
    .poll(async () => (await readChartScrollXProbe(page)) != null, { timeout: 3_000 })
    .toBe(true);
  const scrollAfterSelect = await readChartScrollXProbe(page);
  expect(scrollAfterSelect).not.toBeNull();
  await nudgeChartPastWithKeyboard(page, 12);
  await expect
    .poll(
      async () => {
        const x = await readChartScrollXProbe(page);
        if (x == null || scrollAfterSelect == null) return false;
        return Math.abs(x - scrollAfterSelect) > 30;
      },
      { timeout: 8_000 },
    )
    .toBe(true);
  const scrollAfterUser = await readChartScrollXProbe(page);
  expect(scrollAfterUser).not.toBeNull();
  await page.waitForTimeout(800);
  const scrollSettled = await readChartScrollXProbe(page);
  expect(scrollSettled).toBe(scrollAfterUser);
});

test("does not snap scrollX back after zooming with the bar still selected", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  const { clickX, clickY } = await prepareDesignBarAtChartRight(page);
  await page.mouse.click(clickX, clickY);
  await expect(page.getByRole("complementary", { name: "タスクの詳細" })).toBeVisible();
  const scrollAfterSelectForZoom = await readChartScrollXProbe(page);
  await nudgeChartPastWithKeyboard(page, 12);
  await expect
    .poll(
      async () => {
        const x = await readChartScrollXProbe(page);
        if (x == null || scrollAfterSelectForZoom == null) return false;
        return Math.abs(x - scrollAfterSelectForZoom) > 30;
      },
      { timeout: 8_000 },
    )
    .toBe(true);
  const body = page.locator(".timeline-body");
  const box = await body.boundingBox();
  if (!box) throw new Error("chart body missing");
  const mod = process.platform === "darwin" ? "Meta" : "Control";
  await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.45);
  await page.keyboard.down(mod);
  await page.mouse.wheel(0, -320);
  await page.keyboard.up(mod);
  await page.waitForTimeout(500);
  const scrollAfterZoom = await readChartScrollXProbe(page);
  expect(scrollAfterZoom).not.toBeNull();
  await page.waitForTimeout(800);
  const scrollSettled = await readChartScrollXProbe(page);
  expect(scrollSettled).toBe(scrollAfterZoom);
});

test("does not change scrollX when the selected bar already fits in the chart", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  requireKonva();
  const bar = await pointerOnTaskBar(page, "設計");
  await expect
    .poll(async () => (await readChartScrollXProbe(page)) != null, { timeout: 3_000 })
    .toBe(true);
  const scrollBefore = await readChartScrollXProbe(page);
  expect(scrollBefore).not.toBeNull();
  await page.mouse.click(bar.x, bar.y);
  await expect(page.getByRole("complementary", { name: "タスクの詳細" })).toBeVisible();
  const scrollAfter = await readChartScrollXProbe(page);
  expect(scrollAfter).not.toBeNull();
  if (scrollBefore != null && scrollAfter != null) {
    expect(Math.abs(scrollAfter - scrollBefore)).toBeLessThan(2);
  }
});

test("keeps the pre-click visible span inside the chart after a right click opens the detail panel", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await prepareDesignBarAtChartRight(page, { panWithoutSelect: true });
  await expect(page.getByRole("complementary", { name: "タスクの詳細" })).toHaveCount(0);
  await expect
    .poll(async () => (await readChartScrollXProbe(page)) != null, { timeout: 3_000 })
    .toBe(true);
  const scrollBeforeRightClick = await readChartScrollXProbe(page);
  expect(scrollBeforeRightClick).not.toBeNull();
  const barBefore = await readBarCenterForTaskWithoutSelect(page, "設計");
  if (!barBefore) throw new Error("bar missing");
  const clickX = barBefore.x + barBefore.width / 2 - 24;
  const clickY = barBefore.y;
  await page.mouse.click(clickX, clickY, { button: "right" });
  await expect(page.getByRole("complementary", { name: "タスクの詳細" })).toBeVisible();
  const menu = page.locator(".context-menu");
  await expect(menu).toBeVisible({ timeout: 15_000 });
  const scrollAfterOpen = await readChartScrollXProbe(page);
  expect(scrollAfterOpen).not.toBeNull();
  if (scrollBeforeRightClick != null && scrollAfterOpen != null) {
    const scrollDelta = Math.abs(scrollAfterOpen - scrollBeforeRightClick);
    expect(
      scrollDelta,
      `scrollBefore=${scrollBeforeRightClick} scrollAfter=${scrollAfterOpen}`,
    ).toBeGreaterThan(2);
  }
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
      path: "/opt/cursor/artifacts/issue-629-right-click-panel-closed-menu.png",
    });
  }
  await assertBarLeftEdgeInChartWithoutSelect(page, "設計");
  const barAfter = await readBarCenterForTaskWithoutSelect(page, "設計");
  const chartAfter = await page.locator(".timeline-body").boundingBox();
  if (!barAfter || !chartAfter) throw new Error("bar or chart missing after open");
  const barRightAfter = barAfter.x + barAfter.width / 2;
  expect(barRightAfter).toBeGreaterThan(chartAfter.x + 2);
});

test("does not jump scrollX when the window narrows after the user panned away from a selected bar", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  requireKonva();
  await selectTaskByName(page, "設計");
  await expect(page.getByRole("complementary", { name: "タスクの詳細" })).toBeVisible();
  await expect
    .poll(async () => (await readChartScrollXProbe(page)) != null, { timeout: 3_000 })
    .toBe(true);
  await page.waitForTimeout(400);
  const scrollAfterSelect = await readChartScrollXProbe(page);
  expect(scrollAfterSelect).not.toBeNull();
  const bar = await readBarCenterForTask(page, "設計");
  if (!bar) throw new Error("bar missing");
  await page.mouse.click(bar.x, bar.y);
  await page.waitForTimeout(400);
  let scrollAfterPan = scrollAfterSelect;
  for (let step = 0; step < 8; step += 1) {
    await nudgeChartPastWithKeyboard(page, 1);
    const x = await readChartScrollXProbe(page);
    if (x == null || scrollAfterSelect == null) continue;
    scrollAfterPan = x;
    if (x - scrollAfterSelect > 30) break;
  }
  await expect
    .poll(
      async () => {
        const x = await readChartScrollXProbe(page);
        if (x == null || scrollAfterSelect == null) return false;
        return x - scrollAfterSelect > 30;
      },
      { timeout: 8_000 },
    )
    .toBe(true);
  scrollAfterPan = (await readChartScrollXProbe(page)) ?? scrollAfterPan;
  expect(scrollAfterPan).not.toBeNull();
  await page.setViewportSize({ width: 1024, height: 800 });
  await expect
    .poll(async () => (await readChartScrollXProbe(page)) != null, { timeout: 3_000 })
    .toBe(true);
  await page.waitForTimeout(500);
  const scrollAfterResize = await readChartScrollXProbe(page);
  expect(scrollAfterResize).not.toBeNull();
  if (scrollAfterPan != null && scrollAfterResize != null) {
    expect(Math.abs(scrollAfterResize - scrollAfterPan)).toBeLessThan(2);
  }
});

test("keeps the task context menu clear of the detail panel at 1024 by 768", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  requireKonva();
  await selectTaskByName(page, "設計");
  await page
    .getByRole("group", { name: "表示の切り替え" })
    .getByRole("button", { name: "週", exact: true })
    .click();
  await dragTaskBarByDays(page, "設計", 2);
  await releaseTaskBarDrag(page);
  await clearSelectionOnChart(page);
  const { clickX, clickY } = await panBarNearChartRight(page, "設計");
  await page.mouse.click(clickX, clickY);
  await expect(page.getByRole("complementary", { name: "タスクの詳細" })).toBeVisible();
  const bar = await readBarCenterForTask(page, "設計");
  if (!bar) throw new Error("bar missing");
  await page.mouse.click(bar.x, bar.y, { button: "right" });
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

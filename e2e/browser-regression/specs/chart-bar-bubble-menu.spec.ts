import { expect, test } from "playwright/test";
import { ensureKonvaProbed } from "../helpers/probeSetup.ts";
import { clickUndoOnce } from "../helpers/drag.ts";
import { readBarBoxForTask, requireKonva } from "../helpers/konvaUi.ts";
import { bootNormalPage, openSmokeSchedule } from "../helpers/session.ts";

test.beforeAll(async ({ browser }) => {
  await ensureKonvaProbed(browser);
});

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await bootNormalPage(page, 5173, { clearLocalStorage: true });
  await openSmokeSchedule(page);
  await page.locator(".timeline-body").waitFor({ state: "visible" });
});

test("adds a bar bubble from the task bar context menu at the right edge", async ({
  page,
}) => {
  requireKonva();
  await expect(page.locator(".chart-bar-bubbles-overlay .sidebar-bubble")).toHaveCount(0);
  await expect(page.locator(".sidebar-bubbles-overlay .sidebar-bubble")).toHaveCount(0);
  const bar = await readBarBoxForTask(page, "設計");
  await page.mouse.click(bar.right - 4, bar.centerY, { button: "right" });
  await page.locator(".context-menu").waitFor({ state: "visible" });
  await page.locator(".context-menu [role='menuitem']", { hasText: "吹き出しを追加" }).click();
  await expect(page.locator(".chart-bar-bubbles-overlay .sidebar-bubble")).toHaveCount(1);
  await expect(page.locator(".sidebar-bubbles-overlay .sidebar-bubble")).toHaveCount(0);
  await expect(
    page.locator(".chart-bar-bubbles-overlay .sidebar-bubble").getByText("吹き出し", { exact: true }),
  ).toHaveCount(1);
  const bubble = page.locator(".chart-bar-bubbles-overlay .sidebar-bubble");
  await expect(bubble).toHaveAttribute("data-attach-side", "right");
  await expect(bubble).toHaveAttribute("data-attach-ratio", "0.5");
  const tail = page.locator(".chart-bar-bubbles-overlay .sidebar-bubble-tail");
  await expect(tail).toHaveAttribute("x1", "150");
  await expect(tail).toHaveAttribute("y1", "112");
  await clickUndoOnce(page);
  await expect(page.locator(".chart-bar-bubbles-overlay .sidebar-bubble")).toHaveCount(0);
  await expect(
    page.locator(".chart-bar-bubbles-overlay").getByText("吹き出し", { exact: true }),
  ).toHaveCount(0);
});

test("adds a bar bubble from the task bar context menu at the left edge", async ({
  page,
}) => {
  requireKonva();
  await expect(page.locator(".chart-bar-bubbles-overlay .sidebar-bubble")).toHaveCount(0);
  await expect(page.locator(".sidebar-bubbles-overlay .sidebar-bubble")).toHaveCount(0);
  const bar = await readBarBoxForTask(page, "設計");
  await page.mouse.click(bar.left + 4, bar.centerY, { button: "right" });
  await page.locator(".context-menu").waitFor({ state: "visible" });
  await page.locator(".context-menu [role='menuitem']", { hasText: "吹き出しを追加" }).click();
  await expect(page.locator(".chart-bar-bubbles-overlay .sidebar-bubble")).toHaveCount(1);
  await expect(page.locator(".sidebar-bubbles-overlay .sidebar-bubble")).toHaveCount(0);
  await expect(
    page.locator(".chart-bar-bubbles-overlay .sidebar-bubble").getByText("吹き出し", { exact: true }),
  ).toHaveCount(1);
  const bubble = page.locator(".chart-bar-bubbles-overlay .sidebar-bubble");
  await expect(bubble).toHaveAttribute("data-attach-side", "left");
  await expect(bubble).toHaveAttribute("data-attach-ratio", "0.5");
});

test("adds a bar bubble from the task bar context menu at the top edge", async ({
  page,
}) => {
  requireKonva();
  await expect(page.locator(".chart-bar-bubbles-overlay .sidebar-bubble")).toHaveCount(0);
  await expect(page.locator(".sidebar-bubbles-overlay .sidebar-bubble")).toHaveCount(0);
  const bar = await readBarBoxForTask(page, "設計");
  await page.mouse.click(bar.centerX, bar.top + 4, { button: "right" });
  await page.locator(".context-menu").waitFor({ state: "visible" });
  await page.locator(".context-menu [role='menuitem']", { hasText: "吹き出しを追加" }).click();
  await expect(page.locator(".chart-bar-bubbles-overlay .sidebar-bubble")).toHaveCount(1);
  await expect(page.locator(".sidebar-bubbles-overlay .sidebar-bubble")).toHaveCount(0);
  await expect(
    page.locator(".chart-bar-bubbles-overlay .sidebar-bubble").getByText("吹き出し", { exact: true }),
  ).toHaveCount(1);
  const bubble = page.locator(".chart-bar-bubbles-overlay .sidebar-bubble");
  await expect(bubble).toHaveAttribute("data-attach-side", "top");
  await expect(bubble).toHaveAttribute("data-attach-ratio", "0.5");
});
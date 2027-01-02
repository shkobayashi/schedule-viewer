import fs from "node:fs";
import path from "node:path";
import { expect, test } from "playwright/test";
import { ensureKonvaProbed } from "../helpers/probeSetup.ts";
import { readBarBoxForTask, requireKonva } from "../helpers/konvaUi.ts";
import {
  bootNormalPage,
  dismissBlockingUi,
  openScheduleFile,
  repoRoot,
  waitForTitle,
} from "../helpers/session.ts";

const schedulePath = path.join(
  repoRoot,
  "e2e/browser-regression/fixtures/chart-bar-bubble-left-drag.schedule.json",
);

test.beforeAll(async ({ browser }) => {
  await ensureKonvaProbed(browser);
});

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await bootNormalPage(page, 5173, { clearLocalStorage: true });
  await openScheduleFile(page, schedulePath);
  await waitForTitle(page, "棒吹き出しの左移動");
  await dismissBlockingUi(page);
  await page.locator(".timeline-body").waitFor({ state: "visible" });
});

test("keeps a left-dragged bar bubble inside the chart after switching to month view", async ({
  page,
}) => {
  requireKonva();
  expect(fs.existsSync(schedulePath)).toBe(true);

  await page
    .getByRole("group", { name: "表示の切り替え" })
    .getByRole("button", { name: "日", exact: true })
    .click();
  await expect(
    page
      .getByRole("group", { name: "表示の切り替え" })
      .getByRole("button", { name: "日", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");

  await page.getByRole("button", { name: "今日" }).click();
  const bubble = page.locator(
    '.chart-bar-bubbles-overlay .sidebar-bubble[data-bubble-id="a1000001-0000-4000-8000-000000000001"]',
  );
  await expect(bubble).toBeVisible();

  const body = bubble.locator(".sidebar-bubble-body");
  const before = await body.boundingBox();
  if (!before) throw new Error("bubble body missing");
  const beforeBubble = await bubble.boundingBox();
  if (!beforeBubble) throw new Error("bubble missing");
  await page.mouse.move(before.x + before.width / 2, before.y + before.height / 2);
  await page.mouse.down();
  await page.mouse.move(
    before.x + before.width / 2 - 280,
    before.y + before.height / 2,
  );
  await page.mouse.up();
  const afterDrag = await bubble.boundingBox();
  if (!afterDrag) throw new Error("bubble missing after drag");
  expect(afterDrag.x).toBeLessThan(beforeBubble.x);

  await page
    .getByRole("group", { name: "表示の切り替え" })
    .getByRole("button", { name: "月", exact: true })
    .click();
  await expect(
    page
      .getByRole("group", { name: "表示の切り替え" })
      .getByRole("button", { name: "月", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");

  await page.getByRole("button", { name: "今日" }).click();
  await expect(bubble).toBeVisible();
  await readBarBoxForTask(page, "設計");

  const chart = await page.locator(".timeline-body").boundingBox();
  const box = await bubble.boundingBox();
  if (!chart || !box) throw new Error("chart or bubble box missing");
  expect(box.x).toBeGreaterThanOrEqual(chart.x);
  expect(box.x + box.width).toBeGreaterThan(chart.x);
});

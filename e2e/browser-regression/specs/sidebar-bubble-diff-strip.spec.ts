import { expect, test } from "playwright/test";
import { ensureKonvaProbed } from "../helpers/probeSetup.ts";
import { openContextMenuAt } from "../helpers/contextMenu.ts";
import { openDiffFromHandle } from "../helpers/diff.ts";
import {
  BROWSER_DIFF_REGRESSION_PORT,
  bootNormalPage,
  longSchedulePath,
  openScheduleFileManualScreenshot,
} from "../helpers/session.ts";

test.beforeAll(async ({ browser }) => {
  await ensureKonvaProbed(browser);
});

test("shows the diff strip handle after adding a bubble to a saved file", async ({
  page,
}) => {
  await bootNormalPage(page, BROWSER_DIFF_REGRESSION_PORT, { clearLocalStorage: true });
  await openScheduleFileManualScreenshot(page, longSchedulePath, "回帰の長い一覧");
  await page.locator(".timeline-body").waitFor({ state: "visible" });

  const row = page.locator(".sidebar-row.task", { hasText: "行01" }).first();
  await row.waitFor({ state: "visible" });
  const box = await row.boundingBox();
  if (!box) throw new Error("task row missing");
  await openContextMenuAt(page, box.x + box.width * 0.55, box.y + box.height / 2);
  await page
    .locator(".context-menu [role='menuitem']", {
      has: page.locator(".context-menu-label", { hasText: "吹き出しを追加" }),
    })
    .click();
  await expect(page.locator(".sidebar-bubble").first()).toBeVisible();
  await expect(page.getByRole("button", { name: /未保存/ })).toBeVisible({ timeout: 15_000 });
  await expect(page.locator(".diff-strip-handle")).toBeVisible({ timeout: 15_000 });

  await openDiffFromHandle(page);
  const diffList = page.getByRole("listbox", { name: "差分の一覧" });
  await expect(diffList).toBeVisible();
  await expect(diffList.locator(".diff-strip-badge", { hasText: "追加" }).first()).toBeVisible();
  await expect(page.getByRole("region", { name: "差分" })).toContainText("吹き出し");
});
import { expect, test, type Page } from "playwright/test";
import { ensureKonvaProbed } from "../helpers/probeSetup.ts";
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

async function addBarBubble(page: Page, text: string, edge: "left" | "right") {
  requireKonva();
  const bar = await readBarBoxForTask(page, "設計");
  const x = edge === "right" ? bar.right - 4 : bar.left + 4;
  await page.mouse.click(x, bar.centerY, { button: "right" });
  await page.locator(".context-menu").waitFor({ state: "visible" });
  await page
    .locator(".context-menu [role='menuitem']", { hasText: "吹き出しを追加" })
    .click();
  const bubble = page.locator(".chart-bar-bubbles-overlay .sidebar-bubble").last();
  await expect(bubble).toBeVisible();
  const textarea = bubble.locator(".sidebar-bubble-textarea");
  if (!(await textarea.isVisible().catch(() => false))) {
    await bubble.locator(".sidebar-bubble-body").dblclick();
  }
  await expect(textarea).toBeFocused();
  await textarea.fill(text);
  await page.keyboard.press("Enter");
  await expect(bubble.locator(".sidebar-bubble-body")).toHaveText(text);
  const bubbleId = await bubble.getAttribute("data-bubble-id");
  if (bubbleId == null) throw new Error("bubble id missing");
  return page.locator(
    `.chart-bar-bubbles-overlay .sidebar-bubble[data-bubble-id="${bubbleId}"]`,
  );
}

test("places the bottom snap circle on a two-line chart bubble box", async ({
  page,
}) => {
  const parent = await addBarBubble(page, "1行目\n2行目", "right");
  const parentId = await parent.getAttribute("data-bubble-id");
  if (parentId == null) throw new Error("parent bubble id missing");
  const child = await addBarBubble(page, "子", "left");
  await child.click();
  const handle = page.locator(
    ".chart-bar-bubbles-overlay .sidebar-bubble-retarget-handle",
  );
  await expect(handle).toBeVisible();
  const handleBox = await handle.boundingBox();
  if (!handleBox) throw new Error("retarget handle missing");
  const parentBox = await parent.boundingBox();
  if (!parentBox) throw new Error("parent bubble missing");
  const bodyHeight = await parent
    .locator(".sidebar-bubble-body")
    .evaluate((el) => el.offsetHeight);
  expect(bodyHeight).toBeGreaterThan(24);
  expect(Math.round(parentBox.height - bodyHeight)).toBe(2);
  await page.mouse.move(
    handleBox.x + handleBox.width / 2,
    handleBox.y + handleBox.height / 2,
  );
  await page.mouse.down();
  await page.mouse.move(
    parentBox.x + parentBox.width / 2,
    parentBox.y + parentBox.height / 2,
  );
  const bottom = page.locator(
    `.sidebar-bubble-retarget-candidate[data-retarget-bubble-id="${parentId}"][data-retarget-side="bottom"]`,
  );
  await expect(bottom).toBeVisible();
  const candidateBox = await bottom.boundingBox();
  if (!candidateBox) throw new Error("bottom candidate missing");
  const candidateX = candidateBox.x + candidateBox.width / 2;
  const candidateY = candidateBox.y + candidateBox.height / 2;
  expect(Math.round(candidateX)).toBe(
    Math.round(parentBox.x + parentBox.width / 2),
  );
  expect(Math.round(candidateY - parentBox.y)).toBe(bodyHeight);
  await page.mouse.move(candidateX, candidateY);
  await expect(bottom).toHaveClass(/active/);
  await page.mouse.up();
});

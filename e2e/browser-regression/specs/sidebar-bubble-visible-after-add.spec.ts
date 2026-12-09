import { expect, test } from "playwright/test";
import { ensureKonvaProbed } from "../helpers/probeSetup.ts";
import { openContextMenuAt } from "../helpers/contextMenu.ts";
import {
  bootNormalPage,
  openLongSchedule,
  smokeSchedulePath,
} from "../helpers/session.ts";

test.beforeAll(async ({ browser }) => {
  await ensureKonvaProbed(browser);
});

async function assertBubbleHitTestable(page: import("playwright/test").Page) {
  const bubble = page.locator(".sidebar-bubble").first();
  await expect(bubble).toBeVisible();
  const hit = await bubble.evaluate((el) => {
    const viewport = document.querySelector(".sidebar-viewport");
    const bubbleEl = el as HTMLElement;
    const br = bubbleEl.getBoundingClientRect();
    const vr = viewport?.getBoundingClientRect();
    if (vr == null || br.width <= 0 || br.height <= 0) {
      return { ok: false, reason: "zero-box" };
    }
    const cx = br.left + br.width / 2;
    const cy = br.top + br.height / 2;
    const inside =
      cx >= vr.left &&
      cx <= vr.right &&
      cy >= vr.top &&
      cy <= vr.bottom;
    if (!inside) return { ok: false, reason: "center-outside-viewport" };
    const top = document.elementFromPoint(cx, cy);
    const topIsBubble =
      top === bubbleEl || (top != null && bubbleEl.contains(top));
    return {
      ok: topIsBubble,
      reason: topIsBubble
        ? "hit"
        : `covered-by-${top?.className ?? top?.tagName}`,
    };
  });
  expect(hit.ok, JSON.stringify(hit)).toBe(true);
}

async function addBubbleOnTask(
  page: import("playwright/test").Page,
  taskLabel: string,
) {
  const row = page.locator(".sidebar-row.task", { hasText: taskLabel }).first();
  await row.waitFor({ state: "visible" });
  const box = await row.boundingBox();
  if (!box) throw new Error("task row missing");
  await openContextMenuAt(page, box.x + box.width * 0.55, box.y + box.height / 2);
  await page
    .locator(".context-menu [role='menuitem']", {
      has: page.locator(".context-menu-label", { hasText: "吹き出しを追加" }),
    })
    .click();
  await expect(page.locator(".sidebar-bubble")).toHaveCount(1);
}

test("long schedule bubble is visible and hit-testable after context-menu add", async ({
  page,
}) => {
  await bootNormalPage(page, 5173, { clearLocalStorage: true });
  await openLongSchedule(page);
  await page.locator(".timeline-body").waitFor({ state: "visible" });
  await addBubbleOnTask(page, "行01");
  await assertBubbleHitTestable(page);
  await expect(page.locator(".sidebar-bubble.selected")).toHaveCount(1);
});

test("smoke schedule bubble is visible and hit-testable after context-menu add", async ({
  page,
}) => {
  await bootNormalPage(page, 5173, { clearLocalStorage: true });
  await page.goto(
    `http://127.0.0.1:5173/?path=${encodeURIComponent(smokeSchedulePath)}`,
  );
  await page.locator(".timeline-body").waitFor({ state: "visible" });
  await addBubbleOnTask(page, "設計");
  await assertBubbleHitTestable(page);
  await expect(page.locator(".sidebar-bubble.selected")).toHaveCount(1);
});
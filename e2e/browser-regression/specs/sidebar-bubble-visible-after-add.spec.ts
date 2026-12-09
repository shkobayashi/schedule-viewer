import { expect, test } from "playwright/test";
import { ensureKonvaProbed } from "../helpers/probeSetup.ts";
import { openContextMenuAt } from "../helpers/contextMenu.ts";
import {
  readDisplayScaleFactor,
  setDisplayScale,
} from "../helpers/settings.ts";
import {
  bootNormalPage,
  dismissBlockingUi,
  openLongSchedule,
  openSmokeSchedule,
  smokeSchedulePath,
  waitForFitToWidthSettled,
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
    const fullyInside =
      br.left >= vr.left &&
      br.right <= vr.right &&
      br.top >= vr.top &&
      br.bottom <= vr.bottom;
    if (!fullyInside) {
      return { ok: false, reason: "box-outside-viewport" };
    }
    const cx = br.left + br.width / 2;
    const cy = br.top + br.height / 2;
    const top = document.elementFromPoint(cx, cy);
    const topIsBubble =
      top === bubbleEl || (top != null && bubbleEl.contains(top));
    if (!topIsBubble) {
      return {
        ok: false,
        reason: `center-covered-by-${top?.className ?? top?.tagName}`,
      };
    }
    const handle = bubbleEl.querySelector(".sidebar-bubble-resize-handle");
    if (!(handle instanceof HTMLElement)) {
      return { ok: false, reason: "resize-handle-missing" };
    }
    const hr = handle.getBoundingClientRect();
    const hx = hr.left + hr.width / 2;
    const hy = hr.top + hr.height / 2;
    const gripTop = document.elementFromPoint(hx, hy);
    const gripIsHandle =
      gripTop === handle || (gripTop != null && handle.contains(gripTop));
    return {
      ok: gripIsHandle,
      reason: gripIsHandle
        ? "hit"
        : `grip-covered-by-${gripTop?.className ?? gripTop?.tagName}`,
    };
  });
  expect(hit.ok, JSON.stringify(hit)).toBe(true);
}

async function addBubbleOnTask(
  page: import("playwright/test").Page,
  taskLabel: string,
) {
  const row = page.locator(".sidebar-row.task", { hasText: taskLabel }).first();
  await row.scrollIntoViewIfNeeded();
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

test("smoke schedule bubble stays hit-testable at display scale 2", async ({
  page,
}) => {
  await bootNormalPage(page, 5173, { clearLocalStorage: true });
  await openSmokeSchedule(page);
  await waitForFitToWidthSettled(page);
  await setDisplayScale(page, "2");
  await expect.poll(() => readDisplayScaleFactor(page)).toBe("2");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: "設定" })).toHaveCount(0);
  await dismissBlockingUi(page);
  await waitForFitToWidthSettled(page);
  await addBubbleOnTask(page, "設計");
  await assertBubbleHitTestable(page);
  await expect(page.locator(".sidebar-bubble.selected")).toHaveCount(1);
});
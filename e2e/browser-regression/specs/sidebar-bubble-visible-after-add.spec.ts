import { expect, test } from "playwright/test";
import { ensureKonvaProbed } from "../helpers/probeSetup.ts";
import { openContextMenuAt } from "../helpers/contextMenu.ts";
import {
  readDisplayScaleFactor,
  setDisplayScale,
} from "../helpers/settings.ts";
import {
  wheelShiftHorizontalOnChart,
} from "../helpers/nav.ts";
import {
  bootNormalPage,
  dismissBlockingUi,
  openLongSchedule,
  openSmokeSchedule,
  readChartScrollXProbe,
  readMovableHeaderClientX,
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
    const timelineBody = document.querySelector(".timeline-body");
    const sidebar = document.querySelector(".sidebar");
    const bubbleEl = el as HTMLElement;
    const br = bubbleEl.getBoundingClientRect();
    const chartLeft = timelineBody?.getBoundingClientRect().left;
    const sidebarRight = sidebar?.getBoundingClientRect().right;
    if (
      chartLeft == null ||
      sidebarRight == null ||
      br.width <= 0 ||
      br.height <= 0
    ) {
      return { ok: false, reason: "zero-box" };
    }
    if (br.left < chartLeft - 2 || br.left > chartLeft + 2) {
      return { ok: false, reason: `left-not-chart-edge-${br.left}-vs-${chartLeft}` };
    }
    if (br.left < sidebarRight - 2) {
      return { ok: false, reason: "left-of-sidebar-right" };
    }
    const cx = br.left + Math.min(16, Math.max(8, br.width * 0.12));
    const cy = br.top + br.height * 0.35;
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
    const hx = hr.left + Math.min(4, hr.width * 0.25);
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

async function assertBubbleLeftFixedWhileChartScrollsH(
  page: import("playwright/test").Page,
) {
  const bubble = page.locator(".sidebar-bubble").first();
  await expect(bubble).toBeVisible();
  const leftBefore = await bubble.evaluate((el) =>
    (el as HTMLElement).getBoundingClientRect().left,
  );
  const readScrollX = async () =>
    (await readMovableHeaderClientX(page)) ?? (await readChartScrollXProbe(page));
  const scrollBefore = await readScrollX();
  for (const delta of [500, -500, 800, -800] as const) {
    await wheelShiftHorizontalOnChart(page, delta);
    const next = await readScrollX();
    if (next != null && scrollBefore != null && next !== scrollBefore) break;
  }
  await expect
    .poll(readScrollX, { timeout: 5_000 })
    .not.toBe(scrollBefore);
  const leftAfter = await bubble.evaluate((el) =>
    (el as HTMLElement).getBoundingClientRect().left,
  );
  expect(leftAfter).toBe(leftBefore);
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
  await assertBubbleLeftFixedWhileChartScrollsH(page);
  await expect(page.locator(".sidebar-bubble.selected")).toHaveCount(1);
});

test("smoke schedule bubble stays hit-testable at display scale 2", async ({
  page,
}) => {
  await bootNormalPage(page, 5173, { clearLocalStorage: true });
  await page.setViewportSize({ width: 1680, height: 900 });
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
  await assertBubbleLeftFixedWhileChartScrollsH(page);
  await expect(page.locator(".sidebar-bubble.selected")).toHaveCount(1);
});
import path from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test, type Locator, type Page } from "playwright/test";
import { openContextMenuAt } from "../helpers/contextMenu.ts";
import {
  readDisplayScaleFactor,
  setDisplayScale,
} from "../helpers/settings.ts";
import {
  bootNormalPage,
  dismissBlockingUi,
  openScheduleFile,
  openSmokeSchedule,
  waitForFitToWidthSettled,
  waitForTitle,
} from "../helpers/session.ts";

const specDir = path.dirname(fileURLToPath(import.meta.url));
const fixturesDir = path.join(specDir, "../fixtures");

const LONG_BUBBLE_TEXT = "あいうえおかきくけこさしすせそたちつてとなにぬねの";

const chartBarClearanceSchedulePath = path.join(
  fixturesDir,
  "chart-bar-bubble-clearance.schedule.json",
);
const chartMilestoneClearanceSchedulePath = path.join(
  fixturesDir,
  "chart-milestone-bubble-clearance.schedule.json",
);
const chartPredecessorClearanceSchedulePath = path.join(
  fixturesDir,
  "chart-predecessor-bubble-clearance.schedule.json",
);
const chartConnectionClearanceSchedulePath = path.join(
  fixturesDir,
  "chart-connection-bubble-clearance.schedule.json",
);

type BoxRect = { left: number; right: number; top: number; bottom: number };

type ClearanceProbe = {
  error?: string;
  meeting: BoxRect[];
  buttonBox: BoxRect;
  contentRight: number;
  fontPx: number;
  overlapCount: number;
};

async function probeBubbleTextClearance(
  page: Page,
  bubble: Locator,
): Promise<ClearanceProbe> {
  return bubble.evaluate((bubbleEl) => {
    const text = bubbleEl.querySelector(".sidebar-bubble-text");
    const button = bubbleEl.querySelector(".sidebar-bubble-toggle");
    const body = bubbleEl.querySelector(".sidebar-bubble-body");
    if (
      !(text instanceof HTMLElement) ||
      !(button instanceof HTMLElement) ||
      !(body instanceof HTMLElement)
    ) {
      return {
        error: "missing-text-toggle-or-body",
        meeting: [],
        buttonBox: { left: 0, right: 0, top: 0, bottom: 0 },
        contentRight: 0,
        fontPx: 0,
        overlapCount: 0,
      };
    }
    const range = document.createRange();
    range.selectNodeContents(text);
    const rects: BoxRect[] = Array.from(range.getClientRects())
      .filter((rect) => rect.width > 0 && rect.height > 0)
      .map((rect) => ({
        left: rect.left,
        right: rect.right,
        top: rect.top,
        bottom: rect.bottom,
      }));
    const buttonDom = button.getBoundingClientRect();
    const buttonBox: BoxRect = {
      left: buttonDom.left,
      right: buttonDom.right,
      top: buttonDom.top,
      bottom: buttonDom.bottom,
    };
    const bodyDom = body.getBoundingClientRect();
    const padRight = Number.parseFloat(getComputedStyle(body).paddingRight);
    const fontPx = Number.parseFloat(getComputedStyle(text).fontSize);
    const contentRight = bodyDom.right - padRight;
    const meeting = rects.filter(
      (rect) => rect.top < buttonBox.bottom && rect.bottom > buttonBox.top,
    );
    const overlapCount = rects.filter(
      (rect) =>
        rect.left < buttonBox.right &&
        rect.right > buttonBox.left &&
        rect.top < buttonBox.bottom &&
        rect.bottom > buttonBox.top,
    ).length;
    return { meeting, buttonBox, contentRight, fontPx, overlapCount };
  });
}

async function assertTextDoesNotOverlapCollapseButton(
  page: Page,
  bubble: Locator,
): Promise<void> {
  await expect(bubble.locator(".sidebar-bubble-toggle")).toBeVisible();
  await expect(bubble.locator(".sidebar-bubble-text")).toBeVisible();
  const probe = await probeBubbleTextClearance(page, bubble);
  if (probe.error) {
    throw new Error(probe.error);
  }
  expect(probe.meeting.length).toBeGreaterThan(0);
  const { buttonBox, contentRight, fontPx } = probe;
  for (const rect of probe.meeting) {
    expect(rect.right).toBeLessThan(buttonBox.left);
    expect(rect.right).toBeGreaterThan(contentRight - fontPx);
  }
  expect(probe.overlapCount).toBe(0);
}

async function expectBubbleBorderBoxWidth(bubble: Locator, width: number): Promise<void> {
  const measured = await bubble.evaluate((el) => el.getBoundingClientRect().width);
  expect(measured).toBe(width);
}

async function addSidebarBubbleWithLongText(page: Page): Promise<Locator> {
  const row = page.locator(".sidebar-row.task", { hasText: "設計" }).first();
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
  const bubble = page.locator(".sidebar-bubbles-overlay .sidebar-bubble, .sidebar-bubble").first();
  await expect(bubble).toBeVisible();
  const textarea = bubble.locator(".sidebar-bubble-textarea");
  await expect(textarea).toBeFocused();
  await page.keyboard.type(LONG_BUBBLE_TEXT);
  await page.keyboard.press("Enter");
  await expect(bubble.locator(".sidebar-bubble-body")).toHaveText(LONG_BUBBLE_TEXT);
  await expect(bubble.getByRole("button", { name: "吹き出しを畳む" })).toBeVisible();
  return bubble;
}

async function setBubbleTextAlignRight(page: Page, bubble: Locator): Promise<void> {
  const box = await bubble.boundingBox();
  if (!box) throw new Error("bubble missing for context menu");
  await openContextMenuAt(page, box.x + box.width / 2, box.y + box.height / 2);
  await page
    .locator(".context-menu [role='menuitemcheckbox']", {
      has: page.locator(".context-menu-label", { hasText: "右", exact: true }),
    })
    .click();
  await expect(page.locator(".context-menu")).toHaveCount(0);
}

async function shrinkBubbleWidthToMinimum(page: Page, bubble: Locator): Promise<void> {
  await bubble.click();
  const handle = bubble.locator(".sidebar-bubble-resize-handle");
  const handleBox = await handle.boundingBox();
  if (!handleBox) throw new Error("resize handle missing");
  const resizeX = handleBox.x + handleBox.width / 2;
  const resizeY = handleBox.y + handleBox.height / 2;
  await handle.dispatchEvent("mousedown", {
    clientX: resizeX,
    clientY: resizeY,
    button: 0,
  });
  await page.evaluate(
    ({ x, y }) => {
      window.dispatchEvent(
        new MouseEvent("mousemove", {
          clientX: x,
          clientY: y,
          buttons: 1,
          bubbles: true,
        }),
      );
      window.dispatchEvent(
        new MouseEvent("mouseup", {
          clientX: x,
          clientY: y,
          button: 0,
          bubbles: true,
        }),
      );
    },
    { x: resizeX - 400, y: resizeY },
  );
}

async function showApril2026Chart(page: Page): Promise<void> {
  await page.getByRole("button", { name: "今日" }).click();
  await page.getByRole("button", { name: "全体", exact: true }).click();
  await waitForFitToWidthSettled(page);
}

async function assertChartOverlayBubbleClearance(
  page: Page,
  schedulePath: string,
  title: string,
  overlaySelector: string,
): Promise<void> {
  await bootNormalPage(page, 5173, { clearLocalStorage: true });
  await openScheduleFile(page, schedulePath);
  await waitForTitle(page, title);
  await page.locator(".timeline-body").waitFor({ state: "visible" });
  await dismissBlockingUi(page);
  await showApril2026Chart(page);
  const bubble = page.locator(`${overlaySelector} .sidebar-bubble`).first();
  await expect(bubble).toBeVisible();
  await expect(bubble.getByRole("button", { name: "吹き出しを畳む" })).toBeVisible();
  await assertTextDoesNotOverlapCollapseButton(page, bubble);
}

test("speech bubble body text does not overlap the collapse button", async ({
  page,
}) => {
  test.setTimeout(180_000);
  await page.setViewportSize({ width: 1280, height: 800 });
  await bootNormalPage(page, 5173, { clearLocalStorage: true });
  await openSmokeSchedule(page);
  await page.locator(".timeline-body").waitFor({ state: "visible" });
  await dismissBlockingUi(page);

  const sidebarBubble = await addSidebarBubbleWithLongText(page);
  await assertTextDoesNotOverlapCollapseButton(page, sidebarBubble);

  await setBubbleTextAlignRight(page, sidebarBubble);
  await assertTextDoesNotOverlapCollapseButton(page, sidebarBubble);

  await shrinkBubbleWidthToMinimum(page, sidebarBubble);
  await expectBubbleBorderBoxWidth(sidebarBubble, 72);
  await assertTextDoesNotOverlapCollapseButton(page, sidebarBubble);

  await page.setViewportSize({ width: 1680, height: 900 });
  await waitForFitToWidthSettled(page);
  await setDisplayScale(page, "2");
  await expect.poll(() => readDisplayScaleFactor(page)).toBe("2");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: "設定" })).toHaveCount(0);
  await dismissBlockingUi(page);
  await waitForFitToWidthSettled(page);
  await expectBubbleBorderBoxWidth(sidebarBubble, 144);
  await assertTextDoesNotOverlapCollapseButton(page, sidebarBubble);

  await page.setViewportSize({ width: 1280, height: 800 });
  await setDisplayScale(page, "0.5");
  await expect.poll(() => readDisplayScaleFactor(page)).toBe("0.5");
  await page.keyboard.press("Escape");
  await dismissBlockingUi(page);
  await waitForFitToWidthSettled(page);
  await expectBubbleBorderBoxWidth(sidebarBubble, 36);
  await assertTextDoesNotOverlapCollapseButton(page, sidebarBubble);

  await setDisplayScale(page, "1");
  await expect.poll(() => readDisplayScaleFactor(page)).toBe("1");
  await page.keyboard.press("Escape");
  await dismissBlockingUi(page);

  await assertChartOverlayBubbleClearance(
    page,
    chartBarClearanceSchedulePath,
    "bar-bubble-clearance",
    ".chart-bar-bubbles-overlay",
  );
  await assertChartOverlayBubbleClearance(
    page,
    chartMilestoneClearanceSchedulePath,
    "ms-bubble-clearance",
    ".chart-milestone-bubbles-overlay",
  );
  await assertChartOverlayBubbleClearance(
    page,
    chartPredecessorClearanceSchedulePath,
    "pred-bubble-clearance",
    ".chart-link-bubbles-overlay",
  );
  await assertChartOverlayBubbleClearance(
    page,
    chartConnectionClearanceSchedulePath,
    "conn-bubble-clearance",
    ".chart-link-bubbles-overlay",
  );
});
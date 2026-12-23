import { expect, test } from "playwright/test";
import { ensureKonvaProbed } from "../helpers/probeSetup.ts";
import { clickUndoOnce } from "../helpers/drag.ts";
import {
  openContextMenuAt,
  readContextMenuLabels,
} from "../helpers/contextMenu.ts";
import {
  bootNormalPage,
  openLongSchedule,
  readSidebarScrollY,
} from "../helpers/session.ts";

test.beforeAll(async ({ browser }) => {
  await ensureKonvaProbed(browser);
});

test.beforeEach(async ({ page }) => {
  await bootNormalPage(page, 5173, { clearLocalStorage: true });
  await openLongSchedule(page);
  await page.locator(".timeline-body").waitFor({ state: "visible" });
});

test("adds, edits, drags, widens, deletes, and undoes a sidebar bubble", async ({
  page,
}) => {
  const row = page.locator(".sidebar-row.task", { hasText: "行01" }).first();
  await row.waitFor({ state: "visible" });
  const box = await row.boundingBox();
  if (!box) throw new Error("task row missing");
  await openContextMenuAt(page, box.x + box.width * 0.55, box.y + box.height / 2);
  const labels = await readContextMenuLabels(page);
  expect(labels).toContain("吹き出しを追加");
  await page
    .locator(".context-menu [role='menuitem']", {
      has: page.locator(".context-menu-label", { hasText: "吹き出しを追加" }),
    })
    .click();

  const bubble = page.locator(".sidebar-bubble").first();
  await expect(bubble).toBeVisible();
  const textarea = bubble.locator(".sidebar-bubble-textarea");
  await expect(textarea).toBeFocused();
  await page.keyboard.type("1行目");
  await page.keyboard.press("Shift+Enter");
  await page.keyboard.type("2行目");
  await page.keyboard.press("Enter");
  await expect(bubble.locator(".sidebar-bubble-body")).toHaveText("1行目\n2行目");

  const beforeDrag = await bubble.boundingBox();
  if (!beforeDrag) throw new Error("bubble missing");
  await page.mouse.move(beforeDrag.x + 20, beforeDrag.y + 20);
  await page.mouse.down();
  await page.mouse.move(beforeDrag.x + 60, beforeDrag.y + 40);
  await page.mouse.up();
  const afterDrag = await bubble.boundingBox();
  if (!afterDrag) throw new Error("bubble missing after drag");
  expect(afterDrag.x).not.toBe(beforeDrag.x);

  const beforeWidth = afterDrag.width;
  const handle = bubble.locator(".sidebar-bubble-resize-handle");
  const handleBox = await handle.boundingBox();
  if (!handleBox) throw new Error("resize handle missing");
  expect(handleBox.width).toBeGreaterThan(0);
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
    { x: resizeX + 40, y: resizeY },
  );
  const afterResize = await bubble.boundingBox();
  if (!afterResize) throw new Error("bubble missing after resize");
  expect(afterResize.width).toBeGreaterThan(beforeWidth);

  await bubble.click();
  await page.keyboard.press("Delete");
  await expect(page.locator(".sidebar-bubble")).toHaveCount(0);
  await clickUndoOnce(page);
  await expect(page.locator(".sidebar-bubble")).toHaveCount(1);

  const sidebar = page.locator(".sidebar").first();
  const sidebarBox = await sidebar.boundingBox();
  if (!sidebarBox) throw new Error("sidebar missing");
  await page.mouse.move(
    sidebarBox.x + sidebarBox.width / 2,
    sidebarBox.y + sidebarBox.height / 2,
  );
  const scrollBefore = await readSidebarScrollY(page);
  for (let attempt = 0; attempt < 40; attempt += 1) {
    await page.mouse.wheel(0, 1200);
    if ((await page.locator(".sidebar-bubble").count()) === 0) break;
  }
  await expect(page.locator(".sidebar-bubble")).toHaveCount(0);

  for (let attempt = 0; attempt < 40; attempt += 1) {
    await page.mouse.wheel(0, -1200);
    if ((await page.locator(".sidebar-bubble").count()) > 0) break;
  }
  await expect
    .poll(async () => readSidebarScrollY(page), { timeout: 10_000 })
    .toBeLessThanOrEqual(scrollBefore + 4);
  await expect(row).toBeVisible();
  await expect(page.locator(".sidebar-bubble")).toHaveCount(1);
  const anchorBox = await row.boundingBox();
  const backOnRow = await bubble.boundingBox();
  if (!anchorBox || !backOnRow) throw new Error("bubble geometry missing after scroll back");
  expect(Math.abs(backOnRow.y - anchorBox.y)).toBeLessThan(120);
});

test("explain overlay bubble mark highlights bubble not task bar", async ({
  page,
}) => {
  const row = page.locator(".sidebar-row.task", { hasText: "行01" }).first();
  await row.waitFor({ state: "visible" });
  const box = await row.boundingBox();
  if (!box) throw new Error("task row missing");
  await openContextMenuAt(page, box.x + box.width / 2, box.y + box.height / 2);
  const labels = await readContextMenuLabels(page);
  const addBubbleLabel = labels.find((label) => label.includes("吹き出しを追加"));
  if (!addBubbleLabel) throw new Error("add bubble menu missing");
  await page
    .locator(".context-menu [role='menuitem']", {
      has: page.locator(".context-menu-label", { hasText: addBubbleLabel }),
    })
    .click();
  const bubble = page.locator(".sidebar-bubble").first();
  await expect(bubble).toBeVisible();
  const textarea = bubble.locator(".sidebar-bubble-textarea");
  await expect(textarea).toBeFocused();
  await page.keyboard.type("説明用");
  await page.keyboard.press("Enter");
  const bubbleId = await bubble.getAttribute("data-bubble-id");
  if (!bubbleId) throw new Error("bubble id missing");
  await page.waitForFunction(
    () => typeof window.__browserRegressionRunExplainOverlay === "function",
    null,
    { timeout: 30_000 },
  );
  const overlayResult = await page.evaluate(
    ({ id }) => {
      const run = window.__browserRegressionRunExplainOverlay;
      if (!run) throw new Error("explain overlay bridge missing");
      return run({
        translucent: true,
        marks: [{ bubbleId: id, kind: "change", label: "注" }],
      });
    },
    { id: bubbleId },
  );
  expect(overlayResult).toEqual({ ok: true, text: "半透明を重ねました。" });
  await expect(page.locator("[data-explanation-bubble-mark]")).toHaveCount(1);
  await expect(row).not.toHaveClass(/sidebar-row--explanation-mark/);
});

test("retargets a sidebar bubble by dragging the attach handle to another row", async ({
  page,
}) => {
  const firstRow = page.locator(".sidebar-row.task", { hasText: "行01" }).first();
  const secondRow = page.locator(".sidebar-row.task", { hasText: "行02" }).first();
  await firstRow.waitFor({ state: "visible" });
  await secondRow.waitFor({ state: "visible" });
  const firstBox = await firstRow.boundingBox();
  if (!firstBox) throw new Error("first row missing");
  await openContextMenuAt(
    page,
    firstBox.x + firstBox.width * 0.55,
    firstBox.y + firstBox.height / 2,
  );
  await page
    .locator(".context-menu [role='menuitem']", {
      has: page.locator(".context-menu-label", { hasText: "吹き出しを追加" }),
    })
    .click();
  const bubble = page.locator(".sidebar-bubble").first();
  await expect(bubble).toBeVisible();
  const textarea = bubble.locator(".sidebar-bubble-textarea");
  await expect(textarea).toBeFocused();
  await page.keyboard.type("付け替え");
  await page.keyboard.press("Enter");
  const beforeBox = await bubble.boundingBox();
  if (!beforeBox) throw new Error("bubble missing");
  const tailBefore = await page
    .locator(".sidebar-bubbles-tails line")
    .first()
    .evaluate((line) => Number(line.getAttribute("y1")));
  const handle = page.locator(".sidebar-bubble-retarget-handle");
  await expect(handle).toBeVisible();
  const handleBox = await handle.boundingBox();
  if (!handleBox) throw new Error("retarget handle missing");
  const secondCenter = await secondRow.boundingBox();
  if (!secondCenter) throw new Error("second row missing");
  const targetX = secondCenter.x + secondCenter.width;
  const targetY = secondCenter.y + secondCenter.height / 2;
  await page.mouse.move(
    handleBox.x + handleBox.width / 2,
    handleBox.y + handleBox.height / 2,
  );
  await page.mouse.down();
  await expect(page.locator(".sidebar-bubble-retarget-candidate").first()).toBeVisible();
  await page.mouse.move(targetX, targetY);
  await page.mouse.up();
  const afterBox = await bubble.boundingBox();
  if (!afterBox) throw new Error("bubble missing after retarget");
  expect(Math.round(afterBox.x)).toBe(Math.round(beforeBox.x));
  expect(Math.round(afterBox.y)).toBe(Math.round(beforeBox.y));
  const tailAfter = await page
    .locator(".sidebar-bubbles-tails line")
    .first()
    .evaluate((line) => Number(line.getAttribute("y1")));
  expect(tailAfter).not.toBe(tailBefore);
});

async function addBubbleOnTaskRow(
  page: import("playwright/test").Page,
  rowLabel: string,
  text: string,
) {
  const row = page.locator(".sidebar-row.task", { hasText: rowLabel }).first();
  await row.waitFor({ state: "visible" });
  const box = await row.boundingBox();
  if (!box) throw new Error(`row missing: ${rowLabel}`);
  await openContextMenuAt(
    page,
    box.x + box.width * 0.55,
    box.y + box.height / 2,
  );
  await page
    .locator(".context-menu [role='menuitem']", {
      has: page.locator(".context-menu-label", { hasText: "吹き出しを追加" }),
    })
    .click();
  const bubble = page.locator(".sidebar-bubble").last();
  await expect(bubble).toBeVisible();
  const textarea = bubble.locator(".sidebar-bubble-textarea");
  await expect(textarea).toBeFocused();
  await page.keyboard.type(text);
  await page.keyboard.press("Enter");
  await expect(bubble.locator(".sidebar-bubble-body")).toHaveText(text);
  return bubble;
}

test("retargets a sidebar bubble by dragging the attach handle to another bubble midpoint", async ({
  page,
}) => {
  const parent = await addBubbleOnTaskRow(page, "行01", "親");
  const parentId = await parent.getAttribute("data-bubble-id");
  if (parentId == null) throw new Error("parent bubble id missing");
  const child = await addBubbleOnTaskRow(page, "行02", "子");
  const beforeBox = await child.boundingBox();
  if (!beforeBox) throw new Error("child bubble missing");
  await child.click();
  const handle = page.locator(".sidebar-bubble-retarget-handle");
  await expect(handle).toBeVisible();
  const handleBox = await handle.boundingBox();
  if (!handleBox) throw new Error("retarget handle missing");
  const parentBox = await parent.boundingBox();
  if (!parentBox) throw new Error("parent bubble missing");
  await page.mouse.move(
    handleBox.x + handleBox.width / 2,
    handleBox.y + handleBox.height / 2,
  );
  await page.mouse.down();
  const targetX = parentBox.x + parentBox.width / 2;
  const targetY = parentBox.y + parentBox.height / 2;
  await page.mouse.move(targetX, targetY);
  const candidate = page
    .locator(`.sidebar-bubble-retarget-candidate[data-retarget-bubble-id="${parentId}"]`)
    .first();
  await expect(candidate).toBeVisible();
  const candidateBox = await candidate.boundingBox();
  if (!candidateBox) throw new Error("bubble retarget candidate missing");
  await page.mouse.move(
    candidateBox.x + candidateBox.width / 2,
    candidateBox.y + candidateBox.height / 2,
  );
  await page.mouse.up();
  const afterBox = await child.boundingBox();
  if (!afterBox) throw new Error("child bubble missing after retarget");
  expect(Math.round(afterBox.x)).toBe(Math.round(beforeBox.x));
  expect(Math.round(afterBox.y)).toBe(Math.round(beforeBox.y));
});

test("deleteBubble_withChildren_removesDescendantsWithoutDialog", async ({
  page,
}) => {
  const parent = await addBubbleOnTaskRow(page, "行01", "削除親");
  const parentId = await parent.getAttribute("data-bubble-id");
  if (parentId == null) throw new Error("parent bubble id missing");
  const child = await addBubbleOnTaskRow(page, "行02", "削除子");
  await child.click();
  const handle = page.locator(".sidebar-bubble-retarget-handle");
  const handleBox = await handle.boundingBox();
  const parentBox = await parent.boundingBox();
  if (!handleBox || !parentBox) throw new Error("layout missing");
  await page.mouse.move(
    handleBox.x + handleBox.width / 2,
    handleBox.y + handleBox.height / 2,
  );
  await page.mouse.down();
  await page.mouse.move(
    parentBox.x + parentBox.width / 2,
    parentBox.y + parentBox.height / 2,
  );
  const candidate = page
    .locator(`.sidebar-bubble-retarget-candidate[data-retarget-bubble-id="${parentId}"]`)
    .first();
  const candidateBox = await candidate.boundingBox();
  if (!candidateBox) throw new Error("candidate missing");
  await page.mouse.move(
    candidateBox.x + candidateBox.width / 2,
    candidateBox.y + candidateBox.height / 2,
  );
  await page.mouse.up();
  await expect(page.getByRole("button", { name: "取り消し" })).toBeEnabled();

  const parentBubble = page.locator(".sidebar-bubble", { hasText: "削除親" });
  await parentBubble.click();
  await page.keyboard.press("Delete");
  await expect(page.getByRole("dialog", { name: "吹き出しの削除" })).toHaveCount(0);
  await expect(page.locator(".sidebar-bubble")).toHaveCount(0);
});

test("deleteBubble_withChildren_undoRestoresAllInOneStep", async ({ page }) => {
  const parent = await addBubbleOnTaskRow(page, "行01", "削除親");
  const parentId = await parent.getAttribute("data-bubble-id");
  if (parentId == null) throw new Error("parent bubble id missing");
  const child = await addBubbleOnTaskRow(page, "行02", "削除子");
  await child.click();
  const handle = page.locator(".sidebar-bubble-retarget-handle");
  const handleBox = await handle.boundingBox();
  const parentBox = await parent.boundingBox();
  if (!handleBox || !parentBox) throw new Error("layout missing");
  await page.mouse.move(
    handleBox.x + handleBox.width / 2,
    handleBox.y + handleBox.height / 2,
  );
  await page.mouse.down();
  await page.mouse.move(
    parentBox.x + parentBox.width / 2,
    parentBox.y + parentBox.height / 2,
  );
  const candidate = page
    .locator(`.sidebar-bubble-retarget-candidate[data-retarget-bubble-id="${parentId}"]`)
    .first();
  const candidateBox = await candidate.boundingBox();
  if (!candidateBox) throw new Error("candidate missing");
  await page.mouse.move(
    candidateBox.x + candidateBox.width / 2,
    candidateBox.y + candidateBox.height / 2,
  );
  await page.mouse.up();

  const parentBubble = page.locator(".sidebar-bubble", { hasText: "削除親" });
  await parentBubble.click();
  await page.keyboard.press("Delete");
  await expect(page.locator(".sidebar-bubble")).toHaveCount(0);
  await clickUndoOnce(page);
  await expect(page.locator(".sidebar-bubble", { hasText: "削除親" })).toHaveCount(1);
  await expect(page.locator(".sidebar-bubble", { hasText: "削除子" })).toHaveCount(1);
});
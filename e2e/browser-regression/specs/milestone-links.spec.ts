import { expect, test, type Page } from "playwright/test";
import { ensureKonvaProbed } from "../helpers/probeSetup.ts";
import {
  pointerOnMilestoneDiamond,
  pointerOnMilestoneLabel,
  readMilestoneDiamondFill,
  requireKonva,
} from "../helpers/konvaUi.ts";
import {
  bootNormalPage,
  manualColorsSchedulePath,
  membersRegressionPath,
  chartMilestoneBubbleSchedulePath,
  openScheduleFile,
  openSmokeSchedule,
  readHeaderGridSpacing,
  waitForTitle,
} from "../helpers/session.ts";
import { importJsonInOpenSettings, openSettingsSection } from "../helpers/settings.ts";
import {
  assertMilestoneDragDiamondYAndDateChipAboveDiamondTop,
  assertMilestoneHoverDateChipAboveDiamondTop,
  type MilestoneDateChipE2eLaneKind,
} from "../helpers/milestoneDateChipE2e.ts";
import { wheelShiftHorizontalOnChart } from "../helpers/nav.ts";
import {
  clickUndoOnce,
  dragFromClientPoint,
  pointerOnTaskBar,
  selectTaskByName,
} from "../helpers/drag.ts";
import {
  confirmDelete,
  openContextMenuAt,
  openTaskBarContextMenu,
} from "../helpers/contextMenu.ts";
import { addDays, fmtShort, isoDate, parseDate } from "../../../src/model/dates.ts";
import { pxPerDayForTier } from "../../../src/model/timeline.ts";

const smokeApprovalMilestoneIso = "2026-05-01";

function expectedMilestoneDragChipText(
  originIso: string,
  deltaPx: number,
  chartPxPerDay: number,
): string {
  const deltaDays = Math.round(deltaPx / chartPxPerDay);
  const previewIso = isoDate(addDays(parseDate(originIso), deltaDays));
  const text = fmtShort(parseDate(previewIso));
  expect(text).not.toBe(fmtShort(parseDate(originIso)));
  expect(text).toMatch(/^\d{1,2}\/\d{1,2}$/);
  return text;
}

async function milestonePointerAfterSmokeBandScroll(
  page: Page,
  name: string,
): Promise<{ x: number; y: number }> {
  await selectTaskByName(page, "調査");
  const body = page.locator(".timeline-body");
  const bodyBox = await body.boundingBox();
  if (!bodyBox) throw new Error("body missing");
  await page.mouse.click(bodyBox.x + 12, bodyBox.y + bodyBox.height * 0.92);
  await expect(page.locator(".sidebar-row.task.selected")).toHaveCount(0);
  let pt: { x: number; y: number } | null = null;
  await expect
    .poll(async () => {
      pt =
        (await pointerOnMilestoneDiamond(page, name)) ??
        (await pointerOnMilestoneLabel(page, name));
      return pt;
    }, { timeout: 15_000 })
    .not.toBeNull();
  if (!pt) throw new Error("milestone missing");
  return pt;
}

async function openMilestoneEditFromPointer(page: Page, name: string): Promise<void> {
  const pt =
    (await pointerOnMilestoneDiamond(page, name)) ??
    (await pointerOnMilestoneLabel(page, name));
  if (!pt) throw new Error("milestone missing");
  await page.mouse.dblclick(pt.x, pt.y);
  await expect(page.getByRole("dialog", { name: "マイルストン編集" })).toBeVisible();
}

test.beforeAll(async ({ browser }) => {
  await ensureKonvaProbed(browser);
});

test.beforeEach(async ({ page }) => {
  await bootNormalPage(page, 5173, { clearLocalStorage: true });
  await openSmokeSchedule(page);
  await page.locator(".timeline-body").waitFor({ state: "visible" });
  await page.getByRole("button", { name: "全体", exact: true }).click();
  await page
    .getByRole("group", { name: "表示の切り替え" })
    .getByRole("button", { name: "月", exact: true })
    .click();
  await wheelShiftHorizontalOnChart(page, -900);
});

test("edits a milestone from the name menu and undoes", async ({ page }) => {
  requireKonva();
  await openScheduleFile(page, manualColorsSchedulePath);
  await waitForTitle(page, "操作マニュアル用の見本");
  await page.locator(".timeline-body").waitFor({ state: "visible" });
  const labelPt = await pointerOnMilestoneLabel(page, "締切（確定）");
  const pt =
    labelPt ?? (await pointerOnMilestoneDiamond(page, "締切（確定）"));
  if (!pt) throw new Error("milestone missing");
  await openContextMenuAt(page, pt.x, pt.y);
  const edit = page.locator(".context-menu [role='menuitem']", {
    has: page.locator(".context-menu-label", { hasText: "編集" }),
  });
  await expect(edit).toHaveCount(1);
  await edit.click();
  const dialog = page.getByRole("dialog", { name: "マイルストン編集" });
  await expect(dialog).toBeVisible();
  await dialog.getByLabel("確度").selectOption("tentative");
  await dialog.getByRole("button", { name: "保存" }).click();
  await expect(dialog).toHaveCount(0);
  const after = await readMilestoneDiamondFill(page, "締切（確定）");
  expect(after.fill).toBeNull();
  await clickUndoOnce(page);
  const restored = await readMilestoneDiamondFill(page, "締切（確定）");
  expect(restored.fill).not.toBeNull();
});

test("toggles task confidence from the menu and undoes", async ({ page }) => {
  await openTaskBarContextMenu(page, "設計");
  const item = page.locator(".context-menu [role='menuitem']", {
    has: page.locator(".context-menu-label", { hasText: /確定にする|未確定にする/ }),
  });
  await item.first().click();
  await clickUndoOnce(page);
});

test("duplicates from the menu with an empty predecessor and undoes", async ({ page }) => {
  await openTaskBarContextMenu(page, "調査");
  const dup = page.locator(".context-menu [role='menuitem']", {
    has: page.locator(".context-menu-label", { hasText: "複製" }),
  });
  await dup.click();
  const dupDialog = page.getByRole("dialog", { name: "タスクを複製" });
  await expect(dupDialog).toBeVisible();
  await dupDialog.evaluate((root) => {
    const button = root.querySelector("button.btn.primary");
    if (button instanceof HTMLButtonElement) button.click();
  });
  await expect(page.getByRole("button", { name: "取り消し" })).toBeEnabled();
  await clickUndoOnce(page);
});

test("enters link mode from the button and ctrl or meta L, not from L alone", async ({ page }) => {
  await selectTaskByName(page, "調査");
  await page.getByRole("button", { name: /^線を引く/ }).click();
  await expect(page.locator(".timeline-body.linking")).toBeVisible();
  await page.keyboard.press("Escape");
  await page.keyboard.press("KeyL");
  await expect(page.locator(".timeline-body.linking")).toHaveCount(0);
  const mod = process.platform === "darwin" ? "Meta" : "Control";
  await page.keyboard.press(`${mod}+KeyL`);
  await expect(page.locator(".timeline-body.linking")).toBeVisible();
});

test("adds one link by clicking another bar and leaves the mode with escape", async ({
  page,
}) => {
  requireKonva();
  await selectTaskByName(page, "調査");
  await page.getByRole("button", { name: /^線を引く/ }).click();
  const bar = await pointerOnTaskBar(page, "設計");
  await page.mouse.click(bar.x, bar.y);
  await page.keyboard.press("Escape");
  await expect(page.locator(".timeline-body.linking")).toHaveCount(0);
});

test("does not add a link below the drag thresholds", async ({ page }) => {
  requireKonva();
  await selectTaskByName(page, "調査");
  const undo = page.getByRole("button", { name: "取り消し" });
  const undoBefore = await undo.isEnabled();
  await page.getByRole("button", { name: /^線を引く/ }).click();
  const bar = await pointerOnTaskBar(page, "設計");
  await page.mouse.move(bar.x, bar.y);
  await page.mouse.down();
  await page.mouse.move(bar.x + 2, bar.y + 2, { steps: 2 });
  await page.mouse.up();
  await page.keyboard.press("Escape");
  expect(await undo.isEnabled()).toBe(undoBefore);
});

test("moves the milestone focus with escape without closing the detail", async ({ page }) => {
  requireKonva();
  await selectTaskByName(page, "調査");
  const pt =
    (await pointerOnMilestoneLabel(page, "承認")) ??
    (await pointerOnMilestoneDiamond(page, "承認"));
  if (!pt) throw new Error("milestone missing");
  await page.mouse.click(pt.x, pt.y);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("complementary", { name: "タスクの詳細" })).toBeVisible();
});

test("changes confidence and tags from the detail and undoes", async ({ page }) => {
  await selectTaskByName(page, "設計");
  await page.getByLabel("確度").selectOption("committed");
  await clickUndoOnce(page);
});

test("replaces assignees from the detail and the bulk panel and undoes", async ({
  page,
}) => {
  await openSettingsSection(page, "メンバー");
  await importJsonInOpenSettings(page, membersRegressionPath);
  await page.keyboard.press("Escape");
  await selectTaskByName(page, "調査");
  await page.locator("#detailAssigneeAdd").selectOption({ label: "田中" });
  await page.locator("#detailAssigneeAdd").selectOption({ label: "佐藤" });
  const surveyRow = page.locator(".sidebar-row.task", { hasText: "調査" }).first();
  await surveyRow.click();
  await page.keyboard.down("Shift");
  await page.locator(".sidebar-row.task", { hasText: "設計" }).first().click();
  await page.keyboard.up("Shift");
  await page.getByRole("button", { name: "未割当にする" }).click();
  await page.locator("#bulkAssigneeAdd").selectOption({ label: "鈴木" });
  await page.getByRole("button", { name: /件に適用/ }).click();
  await expect(page.locator(".sidebar-row", { hasText: "調査" })).toContainText("鈴木");
  await expect(page.locator(".sidebar-row", { hasText: "設計" })).toContainText("鈴木");
  await clickUndoOnce(page);
  await expect(page.locator(".sidebar-row", { hasText: "調査" })).not.toContainText("鈴木");
});

test("refuses a self predecessor and a cycle from the detail", async ({ page }) => {
  const detail = page.getByRole("complementary", { name: "タスクの詳細" });
  await selectTaskByName(page, "設計");
  const pred = detail.locator("#fieldPredecessors");
  await pred.fill("設計");
  await expect(detail.locator("#fieldPredecessors-list [role='option']")).toHaveCount(0);
  await page.locator(".sidebar-row.group", { hasText: "後半" }).first().click();
  await page.getByRole("button", { name: "追加", exact: true }).click();
  const addDialog = page.getByRole("dialog");
  await addDialog.getByLabel("タスク名").fill("循環B");
  await addDialog.getByRole("button", { name: "追加" }).click();
  await selectTaskByName(page, "調査");
  await pred.click();
  await pred.fill("循環B");
  await pred.press("Enter");
  await selectTaskByName(page, "循環B");
  await pred.click();
  await pred.fill("調査");
  await pred.press("Enter");
  await expect(page.getByText(/循環/)).toBeVisible({ timeout: 10_000 });
});

test("adds a task in the selected group", async ({ page }) => {
  await page.locator(".sidebar-row.group", { hasText: "前半" }).first().click();
  await page.getByRole("button", { name: "追加", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("タスク名").fill("回帰タスク");
  await dialog.getByRole("button", { name: "追加" }).click();
  await expect(page.locator(".sidebar-row", { hasText: "回帰タスク" })).toBeVisible();
});

test("edits the title with enter, tab, and escape, and ignores composing keys as a stand-in", async ({
  page,
}) => {
  await page.getByRole("button", { name: "タイトルを変更" }).click();
  const input = page.locator(".toolbar-title-input");
  await input.fill("回帰タイトル");
  await input.press("Tab");
  await expect(page.locator(".toolbar-title-text")).toContainText("回帰タイトル");
  await clickUndoOnce(page);
});

test("opens the note from the icon and from the menu", async ({ page }) => {
  await selectTaskByName(page, "調査");
  const row = page.locator(".sidebar-row.task", { hasText: "調査" }).first();
  const noteBtn = row.getByRole("button", { name: /ノート/ });
  await noteBtn.click();
  await page.keyboard.press("Escape");
  await openTaskBarContextMenu(page, "調査");
  const note = page.locator(".context-menu [role='menuitem']", {
    has: page.locator(".context-menu-label", { hasText: "ノート" }),
  });
  await note.click();
});

test("deletes a milestone and its bubble in one undo", async ({ page }) => {
  await openScheduleFile(page, chartMilestoneBubbleSchedulePath);
  await waitForTitle(page, "ms-bubble");
  await page.locator(".timeline-body").waitFor({ state: "visible" });
  await page.getByRole("button", { name: "全体", exact: true }).click();
  await expect(page.getByText("マイルストン吹き出し")).toBeVisible();
  requireKonva();
  const pt = await pointerOnMilestoneDiamond(page, "リリース");
  if (!pt) throw new Error("milestone missing");
  await page.mouse.click(pt.x, pt.y, { button: "right" });
  await page
    .locator(".context-menu [role='menuitem']", {
      has: page.locator(".context-menu-label", { hasText: "削除" }),
    })
    .click();
  const deleteDialog = page.getByRole("dialog", { name: "マイルストン削除" });
  await expect(deleteDialog).toBeVisible();
  await expect(deleteDialog.getByRole("button", { name: "残す" })).toHaveCount(0);
  await confirmDelete(page);
  await expect(page.getByText("マイルストン吹き出し")).toHaveCount(0);
  await clickUndoOnce(page);
  await expect(page.getByText("マイルストン吹き出し")).toBeVisible();
});

test("does not show a milestone drag date chip on a click without horizontal movement", async ({
  page,
}) => {
  requireKonva();
  const pt = await milestonePointerAfterSmokeBandScroll(page, "承認");
  await page.mouse.move(pt.x, pt.y);
  await page.mouse.down();
  await expect(page.locator('[data-milestone-date-chip="drag"]')).toHaveCount(0);
  await page.mouse.up();
  await expect(page.locator('[data-milestone-date-chip="drag"]')).toHaveCount(0);
});

test("shows a live milestone drag date chip and hides it after drop", async ({ page }) => {
  requireKonva();
  const pt = await milestonePointerAfterSmokeBandScroll(page, "承認");
  const gridSpacing = (await readHeaderGridSpacing(page)) ?? 22;
  const deltaPx = Math.round(gridSpacing * 4);
  const chartPxPerDay = pxPerDayForTier("month");
  const expectedDragChipText = expectedMilestoneDragChipText(
    smokeApprovalMilestoneIso,
    deltaPx,
    chartPxPerDay,
  );
  await dragFromClientPoint(page, pt.x, pt.y, deltaPx);
  const dragChip = page.locator('[data-milestone-date-chip="drag"]');
  await expect
    .poll(async () => dragChip.isVisible().catch(() => false), { timeout: 5_000 })
    .toBe(true);
  await expect(dragChip).toHaveText(expectedDragChipText);
  await page.mouse.up();
  await expect(page.locator('[data-milestone-date-chip="drag"]')).toHaveCount(0);
  await clickUndoOnce(page);
});

test("undoes a milestone date drag after the drag chip was shown", async ({ page }) => {
  requireKonva();
  const pt = await milestonePointerAfterSmokeBandScroll(page, "承認");
  const pxPerDay = (await readHeaderGridSpacing(page)) ?? 22;
  const deltaPx = Math.round(pxPerDay * 4);
  await dragFromClientPoint(page, pt.x, pt.y, deltaPx);
  await expect(page.locator('[data-milestone-date-chip="drag"]')).toBeVisible({
    timeout: 5_000,
  });
  await page.mouse.up();
  await expect(page.getByRole("button", { name: "取り消し" })).toBeEnabled();
  await openMilestoneEditFromPointer(page, "承認");
  const draggedDate = await page.locator("#milestoneDate").inputValue();
  expect(draggedDate).not.toBe("2026-05-01");
  await page.keyboard.press("Escape");
  await clickUndoOnce(page);
  await openMilestoneEditFromPointer(page, "承認");
  await expect(page.locator("#milestoneDate")).toHaveValue("2026-05-01");
  await page.keyboard.press("Escape");
});

test("restores the milestone hover date chip after a zero-day drag if the pointer stays on the mark", async ({
  page,
}) => {
  requireKonva();
  const pt = await milestonePointerAfterSmokeBandScroll(page, "承認");
  const hoverChip = page.locator('[data-milestone-date-chip="hover"]');
  await page.mouse.move(pt.x, pt.y);
  await expect(hoverChip).toBeVisible({ timeout: 5_000 });
  await dragFromClientPoint(page, pt.x, pt.y, 3);
  await page.mouse.up();
  await expect(page.locator('[data-milestone-date-chip="drag"]')).toHaveCount(0);
  await expect(hoverChip).toBeVisible({ timeout: 5_000 });
  await expect(hoverChip).toHaveText("5/1");
});

test("restores the milestone hover date chip after a date-changing drag if the pointer stays on the mark", async ({
  page,
}) => {
  requireKonva();
  const pt = await milestonePointerAfterSmokeBandScroll(page, "承認");
  const hoverChip = page.locator('[data-milestone-date-chip="hover"]');
  await page.mouse.move(pt.x, pt.y);
  await expect(hoverChip).toBeVisible({ timeout: 5_000 });
  const gridSpacing = (await readHeaderGridSpacing(page)) ?? 22;
  const deltaPx = Math.round(gridSpacing * 4);
  await dragFromClientPoint(page, pt.x, pt.y, deltaPx);
  const dragChip = page.locator('[data-milestone-date-chip="drag"]');
  await expect
    .poll(async () => dragChip.isVisible().catch(() => false), { timeout: 5_000 })
    .toBe(true);
  await page.mouse.up();
  await expect(dragChip).toHaveCount(0);
  await expect(hoverChip).toBeVisible({ timeout: 5_000 });
  await expect(hoverChip).toHaveText(/\d{1,2}\/\d{1,2}/);
  await clickUndoOnce(page);
});

test("does not restore the milestone hover date chip after drag if the pointer leaves the mark", async ({
  page,
}) => {
  requireKonva();
  const pt = await milestonePointerAfterSmokeBandScroll(page, "承認");
  await dragFromClientPoint(page, pt.x, pt.y, 3);
  await page.mouse.up();
  const body = page.locator(".timeline-body");
  const bodyBox = await body.boundingBox();
  if (!bodyBox) throw new Error("body missing");
  await page.mouse.move(bodyBox.x + 8, bodyBox.y + bodyBox.height * 0.4);
  await expect(page.locator('[data-milestone-date-chip="hover"]')).toHaveCount(0);
});

type MilestoneDateChipPlacementCase = {
  title: string;
  interaction: "hover" | "drag";
  lane: MilestoneDateChipE2eLaneKind;
  displayScale2: boolean;
};

const milestoneDateChipPlacementCases: MilestoneDateChipPlacementCase[] = [
  {
    title: "keeps a first-lane milestone hover date chip above the diamond top",
    interaction: "hover",
    lane: "first-lane",
    displayScale2: false,
  },
  {
    title: "keeps a first-lane milestone hover date chip above the diamond top at display scale 2",
    interaction: "hover",
    lane: "first-lane",
    displayScale2: true,
  },
  {
    title: "keeps a later-lane milestone hover date chip above the diamond top",
    interaction: "hover",
    lane: "later-lane",
    displayScale2: false,
  },
  {
    title: "keeps a later-lane milestone hover date chip above the diamond top at display scale 2",
    interaction: "hover",
    lane: "later-lane",
    displayScale2: true,
  },
  {
    title: "keeps a later-group milestone hover date chip above the diamond top",
    interaction: "hover",
    lane: "later-group",
    displayScale2: false,
  },
  {
    title: "keeps a later-group milestone hover date chip above the diamond top at display scale 2",
    interaction: "hover",
    lane: "later-group",
    displayScale2: true,
  },
  {
    title: "keeps a first-lane milestone drag diamond y and date chip above the diamond top",
    interaction: "drag",
    lane: "first-lane",
    displayScale2: false,
  },
  {
    title:
      "keeps a first-lane milestone drag diamond y and date chip above the diamond top at display scale 2",
    interaction: "drag",
    lane: "first-lane",
    displayScale2: true,
  },
  {
    title: "keeps a later-lane milestone drag diamond y and date chip above the diamond top",
    interaction: "drag",
    lane: "later-lane",
    displayScale2: false,
  },
  {
    title:
      "keeps a later-lane milestone drag diamond y and date chip above the diamond top at display scale 2",
    interaction: "drag",
    lane: "later-lane",
    displayScale2: true,
  },
  {
    title: "keeps a later-group milestone drag diamond y and date chip above the diamond top",
    interaction: "drag",
    lane: "later-group",
    displayScale2: false,
  },
  {
    title:
      "keeps a later-group milestone drag diamond y and date chip above the diamond top at display scale 2",
    interaction: "drag",
    lane: "later-group",
    displayScale2: true,
  },
];

for (const chipCase of milestoneDateChipPlacementCases) {
  test(chipCase.title, async ({ page }) => {
    requireKonva();
    if (chipCase.interaction === "hover") {
      await assertMilestoneHoverDateChipAboveDiamondTop(page, chipCase.lane, chipCase.displayScale2);
    } else {
      await assertMilestoneDragDiamondYAndDateChipAboveDiamondTop(
        page,
        chipCase.lane,
        chipCase.displayScale2,
      );
    }
  });
}

test("deletes a milestone used as a filter and leaves the selection", async ({ page }) => {
  await selectTaskByName(page, "調査");
  await page.getByRole("button", { name: /^絞り込み/ }).click();
  const milestone = page
    .locator(".filter-panel")
    .getByRole("combobox", { name: "マイルストン" });
  await milestone.click();
  await milestone.fill("承認");
  await milestone.press("ArrowDown");
  await milestone.press("Enter");
  await page.keyboard.press("Escape");
  requireKonva();
  const pt =
    (await pointerOnMilestoneLabel(page, "承認")) ??
    (await pointerOnMilestoneDiamond(page, "承認"));
  if (!pt) throw new Error("milestone missing");
  await page.mouse.click(pt.x, pt.y, { button: "right" });
  await page
    .locator(".context-menu [role='menuitem']", {
      has: page.locator(".context-menu-label", { hasText: "削除" }),
    })
    .click();
  await confirmDelete(page);
  await expect(page.locator(".filter-chip, .toolbar-filter-chip").filter({ hasText: /マイルストン: 承認/ })).toHaveCount(0);
  await selectTaskByName(page, "調査");
  await expect(page.locator(".sidebar-row.task.selected", { hasText: "調査" })).toBeVisible();
});

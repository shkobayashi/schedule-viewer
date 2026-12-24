import { expect, type Locator, type Page } from "playwright/test";
import { selectTaskByName } from "./drag.ts";
import {
  pointerOnMilestoneDiamond,
  pointerOnMilestoneLabel,
  readAllKonvaTextContents,
  readKonvaTextsInMilestoneBand,
  readMilestoneDiamondGeometry,
} from "./konvaUi.ts";
import { wheelShiftHorizontalOnChart } from "./nav.ts";
import { importJsonInOpenSettings, openSettingsSection } from "./settings.ts";
import {
  dismissBlockingUi,
  openScheduleFile,
  openSmokeSchedule,
  playgroundMembersPath,
  playgroundSchedulePath,
  playgroundStatusesPath,
  waitForTitle,
} from "./session.ts";

async function ensurePlaygroundCatalogsWhenMismatch(page: Page): Promise<void> {
  const mismatch = page.locator(".catalog-mismatch-banner");
  if (!(await mismatch.isVisible().catch(() => false))) return;
  await openSettingsSection(page, "メンバー");
  await importJsonInOpenSettings(page, playgroundMembersPath);
  await page.getByRole("radio", { name: /playground\.members/ }).click();
  await page.keyboard.press("Escape");
  await openSettingsSection(page, "ステータス");
  await importJsonInOpenSettings(page, playgroundStatusesPath);
  await page.getByRole("radio", { name: /playground\.statuses/ }).click();
  await page.keyboard.press("Escape");
}

async function wheelShiftPlaygroundChart(page: Page, deltaY: number): Promise<void> {
  const targets = [".timeline-body", ".timeline-slot", ".timeline"];
  for (const selector of targets) {
    const locator = page.locator(selector).first();
    const box = await locator.boundingBox();
    if (box && box.width > 0 && box.height > 0) {
      await page.mouse.move(box.x + box.width * 0.6, box.y + Math.min(box.height * 0.5, 120));
      await page.keyboard.down("Shift");
      await page.mouse.wheel(0, deltaY);
      await page.keyboard.up("Shift");
      return;
    }
  }
  throw new Error("chart area missing for horizontal wheel");
}

export const securityReviewMilestoneLabel = "セキュリティレビュー通過";

export async function applyDisplayScale2AndReload(page: Page): Promise<void> {
  await page.evaluate(() => localStorage.setItem("schedule-viewer/display-scale", "2"));
  await page.reload({ waitUntil: "load" });
  await dismissBlockingUi(page);
}

export async function prepareSmokeApprovalMonthView(page: Page): Promise<void> {
  await openSmokeSchedule(page);
  await page.locator(".timeline-body").waitFor({ state: "visible" });
  await page.getByRole("button", { name: "全体", exact: true }).click();
  await page
    .getByRole("group", { name: "表示の切り替え" })
    .getByRole("button", { name: "月", exact: true })
    .click();
  await wheelShiftHorizontalOnChart(page, -900);
}

export async function milestoneHoverPointerOnSmokeApproval(
  page: Page,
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
        (await pointerOnMilestoneLabel(page, "承認")) ??
        (await pointerOnMilestoneDiamond(page, "承認"));
      return pt;
    }, { timeout: 15_000 })
    .not.toBeNull();
  if (!pt) throw new Error("milestone missing");
  return pt;
}

export async function milestonePointerOnPlaygroundSecurityReview(
  page: Page,
): Promise<{ x: number; y: number }> {
  await openScheduleFile(page, playgroundSchedulePath);
  await waitForTitle(page, "AI活用PoC推進プロジェクト（playground）");
  await ensurePlaygroundCatalogsWhenMismatch(page);
  await page.getByRole("button", { name: "全体", exact: true }).click();
  await page
    .getByRole("group", { name: "表示の切り替え" })
    .getByRole("button", { name: "月", exact: true })
    .click();
  await expect
    .poll(async () => page.locator(".timeline-body canvas").count(), { timeout: 60_000 })
    .toBeGreaterThan(0);
  const scaleRaw = await page.evaluate(() =>
    localStorage.getItem("schedule-viewer/display-scale"),
  );
  const uiScale =
    scaleRaw != null && scaleRaw !== "auto" ? Number.parseFloat(scaleRaw) : 1;
  const scrollStepPx = Math.round(500 * (Number.isFinite(uiScale) ? uiScale : 1));
  const maxScrollSteps = Math.round(48 * (Number.isFinite(uiScale) ? uiScale : 1));
  let pt: { x: number; y: number } | null = null;
  for (let step = 0; step < maxScrollSteps; step += 1) {
    pt =
      (await pointerOnMilestoneLabel(page, securityReviewMilestoneLabel)) ??
      (await pointerOnMilestoneDiamond(page, securityReviewMilestoneLabel));
    if (pt) break;
    const bandTexts = await readKonvaTextsInMilestoneBand(page);
    const bodyTexts = await readAllKonvaTextContents(page);
    const texts = [...bandTexts, ...bodyTexts];
    const labelOnChart = texts.some((text) =>
      text.includes(securityReviewMilestoneLabel),
    );
    const scrollDirection = labelOnChart || step < 12 ? -scrollStepPx : scrollStepPx;
    await wheelShiftPlaygroundChart(page, scrollDirection);
  }
  if (!pt) throw new Error(`milestone missing: ${securityReviewMilestoneLabel}`);
  return pt;
}

export async function readMilestoneDiamondTopY(page: Page, milestoneName: string): Promise<number> {
  const geometry = await readMilestoneDiamondGeometry(page, milestoneName);
  if (!geometry) throw new Error(`milestone diamond geometry missing: ${milestoneName}`);
  return geometry.topY;
}

export async function expectChipBottomAboveDiamondTop(
  page: Page,
  chip: Locator,
  milestoneName: string,
  diamondTopY?: number,
): Promise<void> {
  const topY =
    diamondTopY ?? (await readMilestoneDiamondGeometry(page, milestoneName))?.topY;
  if (topY == null) {
    throw new Error(`milestone diamond geometry missing: ${milestoneName}`);
  }
  const chipBox = await chip.boundingBox();
  if (!chipBox) throw new Error("milestone date chip missing bounding box");
  expect(chipBox.width).toBeGreaterThan(0);
  expect(chipBox.height).toBeGreaterThan(0);
  const chipBottom = chipBox.y + chipBox.height;
  const diamondTop = topY;
  expect(chipBottom < diamondTop).toBe(true);
}
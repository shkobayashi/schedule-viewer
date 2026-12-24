import { expect, test } from "playwright/test";
import { ensureKonvaProbed } from "../helpers/probeSetup.ts";
import { pointerOnMilestoneDiamond, requireKonva } from "../helpers/konvaUi.ts";
import {
  readKonvaMilestoneDiamondScreenRect,
  readKonvaTaskBarScreenRect,
} from "../helpers/chartScreenRect.ts";
import {
  bootNormalPage,
  fullSchedulePath,
  openScheduleFile,
  waitForTitle,
} from "../helpers/session.ts";

const MILESTONE_NAME = "別グループの節目";
const TASK_NAME = "調査";

async function readMilestoneDiamondGeometryClientRect(
  page: import("playwright/test").Page,
  milestoneName: string,
): Promise<{
  left: number;
  top: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
}> {
  return page.evaluate(
    ({ label, collector }) => {
      const collectKonvaStagesSource = collector;
      const stages = eval(collectKonvaStagesSource) as Array<{
        container?: () => HTMLElement | null;
        find: (selector: string) => Array<{
          sides?: () => number;
          radius?: () => number;
          getAbsolutePosition?: () => { x: number; y: number };
          getAbsoluteTransform?: () => {
            point: (pt: { x: number; y: number }) => { x: number; y: number };
          };
          text?: () => string;
        }>;
      }>;
      for (const stage of stages) {
        const container = stage.container?.();
        if (!(container instanceof HTMLElement)) continue;
        if (!container.closest(".milestone-band")) continue;
        const stageRect = container.getBoundingClientRect();
        const diamonds = stage.find("RegularPolygon");
        const texts = stage.find("Text");
        const labelIndex = texts.findIndex((node) => {
          const text = node.text?.() ?? "";
          return text === label || text.includes(label);
        });
        if (labelIndex < 0) continue;
        const text = texts[labelIndex]!;
        const textPos = text.getAbsolutePosition?.() ?? { x: 0, y: 0 };
        let best: {
          dist: number;
          centerX: number;
          centerY: number;
          radius: number;
        } | null = null;
        for (const diamond of diamonds) {
          if ((diamond.sides?.() ?? 0) !== 4) continue;
          const pos = diamond.getAbsolutePosition?.() ?? { x: 0, y: 0 };
          const dist = Math.hypot(pos.x - textPos.x, pos.y - textPos.y);
          const radius = diamond.radius?.() ?? 0;
          const candidate = {
            dist,
            centerX: stageRect.left + pos.x,
            centerY: stageRect.top + pos.y,
            radius,
          };
          if (!best || candidate.dist < best.dist) best = candidate;
        }
        if (!best) continue;
        const left = Math.round(best.centerX - best.radius);
        const right = Math.round(best.centerX + best.radius);
        const top = Math.round(best.centerY - best.radius);
        const bottom = Math.round(best.centerY + best.radius);
        return {
          left,
          top,
          right,
          bottom,
          width: right - left,
          height: bottom - top,
        };
      }
      throw new Error(`Konva milestone diamond not found for ${label}`);
    },
    {
      label: milestoneName,
      collector: `(() => {
  const globalKonva = window.Konva;
  if (globalKonva && globalKonva.stages && globalKonva.stages.length) {
    return globalKonva.stages;
  }
  const stages = [];
  for (const canvas of document.querySelectorAll("canvas")) {
    if (canvas.konvaStage) stages.push(canvas.konvaStage);
    const internal = canvas._canvas;
    const fromInternal = internal && (internal.getStage ? internal.getStage() : internal.stage);
    if (fromInternal) stages.push(fromInternal);
  }
  return stages;
})()`,
    },
  );
}

async function readTaskBarTopLeftOriginClientRect(
  page: import("playwright/test").Page,
  taskName: string,
): Promise<{
  left: number;
  top: number;
  right: number;
  bottom: number;
}> {
  return page.evaluate(
    ({ name, collector, layoutBarHeight }) => {
      const uiScaleRaw = getComputedStyle(document.documentElement)
        .getPropertyValue("--s")
        .trim();
      const uiScale = Number(uiScaleRaw) || 1;
      const expectedBarHeight = Math.round(layoutBarHeight * uiScale);
      const taskRows = [...document.querySelectorAll(".sidebar-row.task")];
      const rowIndex = taskRows.findIndex((el) => el.textContent?.includes(name));
      if (rowIndex < 0) throw new Error(`task row not found: ${name}`);
      const rowEl = taskRows[rowIndex]!;
      const rowRect = rowEl.getBoundingClientRect();
      const targetY = rowRect.top + rowRect.height / 2;
      const stages = eval(collector) as Array<{
        container?: () => HTMLElement | null;
        find: (selector: string) => Array<{
          width?: () => number;
          height?: () => number;
          getAbsoluteTransform?: () => {
            point: (pt: { x: number; y: number }) => { x: number; y: number };
          };
        }>;
      }>;
      const minBarWidth = 12;
      const rectScreenBox = (
        stageRect: DOMRect,
        rect: {
          width?: () => number;
          height?: () => number;
          getAbsoluteTransform?: () => {
            point: (pt: { x: number; y: number }) => { x: number; y: number };
          };
        },
      ) => {
        const w = rect.width?.() ?? 0;
        const h = rect.height?.() ?? 0;
        const transform = rect.getAbsoluteTransform?.();
        const topLeft = transform?.point({ x: 0, y: 0 }) ?? { x: 0, y: 0 };
        const bottomRight = transform?.point({ x: w, y: h }) ?? { x: w, y: h };
        return {
          w,
          h,
          left: stageRect.left + Math.min(topLeft.x, bottomRight.x),
          top: stageRect.top + Math.min(topLeft.y, bottomRight.y),
          right: stageRect.left + Math.max(topLeft.x, bottomRight.x),
          bottom: stageRect.top + Math.max(topLeft.y, bottomRight.y),
        };
      };
      for (const stage of stages) {
        const container = stage.container?.();
        if (!(container instanceof HTMLElement)) continue;
        if (!container.closest(".timeline-body")) continue;
        const stageRect = container.getBoundingClientRect();
        const taskBars = stage.find(".task-bar") as Array<{
          find: (selector: string) => Array<{
            width?: () => number;
            height?: () => number;
            getAbsoluteTransform?: () => {
              point: (pt: { x: number; y: number }) => { x: number; y: number };
            };
          }>;
        }>;
        let bestBody: ReturnType<typeof rectScreenBox> | null = null;
        for (const group of taskBars) {
          for (const rect of group.find("Rect")) {
            const box = rectScreenBox(stageRect, rect);
            if (box.w < minBarWidth || box.h !== expectedBarHeight) continue;
            const centerY = (box.top + box.bottom) / 2;
            if (Math.abs(centerY - targetY) > 14) continue;
            if (!bestBody || box.w > bestBody.w) bestBody = box;
          }
        }
        if (bestBody != null) {
          return {
            left: Math.round(bestBody.left),
            top: Math.round(bestBody.top),
            right: Math.round(bestBody.right),
            bottom: Math.round(bestBody.bottom),
          };
        }
      }
      throw new Error(`Konva bar not found for ${name}`);
    },
    {
      name: taskName,
      collector: `(() => {
  const globalKonva = window.Konva;
  if (globalKonva && globalKonva.stages && globalKonva.stages.length) {
    return globalKonva.stages;
  }
  const stages = [];
  for (const canvas of document.querySelectorAll("canvas")) {
    if (canvas.konvaStage) stages.push(canvas.konvaStage);
    const internal = canvas._canvas;
    const fromInternal = internal && (internal.getStage ? internal.getStage() : internal.stage);
    if (fromInternal) stages.push(fromInternal);
  }
  return stages;
})()`,
      layoutBarHeight: 20,
    },
  );
}

async function ensureDayViewToday(page: import("playwright/test").Page): Promise<void> {
  await page
    .getByRole("group", { name: "表示の切り替え" })
    .getByRole("button", { name: "日", exact: true })
    .click();
  await page.getByRole("button", { name: "今日" }).click();
}

test.beforeAll(async ({ browser }) => {
  await ensureKonvaProbed(browser);
});

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await bootNormalPage(page, 5173, { clearLocalStorage: true });
  await openScheduleFile(page, fullSchedulePath);
  await waitForTitle(page, "回帰の詳細");
  await page.locator(".timeline-body").waitFor({ state: "visible" });
  await ensureDayViewToday(page);
});

test("matches milestone diamond screen rect to the diamond center and radius in integer pixels", async ({
  page,
}) => {
  requireKonva();

  await expect
    .poll(async () => pointerOnMilestoneDiamond(page, MILESTONE_NAME))
    .not.toBeNull();

  const helperRect = await readKonvaMilestoneDiamondScreenRect(page, MILESTONE_NAME);
  const geometryRect = await readMilestoneDiamondGeometryClientRect(page, MILESTONE_NAME);
  const pointer = await pointerOnMilestoneDiamond(page, MILESTONE_NAME);
  if (!pointer) {
    throw new Error(`milestone diamond missing: ${MILESTONE_NAME}`);
  }

  expect(helperRect.left).toBe(geometryRect.left);
  expect(helperRect.top).toBe(geometryRect.top);
  expect(helperRect.right).toBe(geometryRect.right);
  expect(helperRect.bottom).toBe(geometryRect.bottom);
  expect(helperRect.width).toBe(geometryRect.width);
  expect(helperRect.height).toBe(geometryRect.height);

  const bboxCenter = await page.evaluate(
    ({ label, collector }) => {
      const stages = eval(collector) as Array<{
        container?: () => HTMLElement | null;
        find: (selector: string) => Array<{
          sides?: () => number;
          getAbsolutePosition?: () => { x: number; y: number };
          getClientRect?: (config?: {
            skipStroke?: boolean;
            skipShadow?: boolean;
          }) => { x: number; y: number; width: number; height: number };
          text?: () => string;
        }>;
      }>;
      for (const stage of stages) {
        const container = stage.container?.();
        if (!(container instanceof HTMLElement)) continue;
        if (!container.closest(".milestone-band")) continue;
        const stageRect = container.getBoundingClientRect();
        const diamonds = stage.find("RegularPolygon");
        const texts = stage.find("Text");
        const labelIndex = texts.findIndex((node) => {
          const text = node.text?.() ?? "";
          return text === label || text.includes(label);
        });
        if (labelIndex < 0) continue;
        const text = texts[labelIndex]!;
        const textPos = text.getAbsolutePosition?.() ?? { x: 0, y: 0 };
        let best: { dist: number; x: number; y: number } | null = null;
        for (const diamond of diamonds) {
          if ((diamond.sides?.() ?? 0) !== 4) continue;
          const pos = diamond.getAbsolutePosition?.() ?? { x: 0, y: 0 };
          const dist = Math.hypot(pos.x - textPos.x, pos.y - textPos.y);
          const clientRect = diamond.getClientRect?.({
            skipStroke: true,
            skipShadow: true,
          }) ?? { x: pos.x, y: pos.y, width: 0, height: 0 };
          const candidate = {
            dist,
            x: Math.round(stageRect.left + clientRect.x + clientRect.width / 2),
            y: Math.round(stageRect.top + clientRect.y + clientRect.height / 2),
          };
          if (!best || candidate.dist < best.dist) best = candidate;
        }
        if (best) return { x: best.x, y: best.y };
      }
      throw new Error(`Konva milestone diamond not found for ${label}`);
    },
    {
      label: MILESTONE_NAME,
      collector: `(() => {
  const globalKonva = window.Konva;
  if (globalKonva && globalKonva.stages && globalKonva.stages.length) {
    return globalKonva.stages;
  }
  const stages = [];
  for (const canvas of document.querySelectorAll("canvas")) {
    if (canvas.konvaStage) stages.push(canvas.konvaStage);
    const internal = canvas._canvas;
    const fromInternal = internal && (internal.getStage ? internal.getStage() : internal.stage);
    if (fromInternal) stages.push(fromInternal);
  }
  return stages;
})()`,
    },
  );
  expect(bboxCenter.x).toBe(Math.round(pointer.x));
  expect(bboxCenter.y).toBe(Math.round(pointer.y));
});

test("matches task bar screen rect to the bar body in integer pixels", async ({ page }) => {
  requireKonva();

  await page
    .locator(".sidebar-row.task", { hasText: TASK_NAME })
    .first()
    .scrollIntoViewIfNeeded();

  await expect
    .poll(async () => {
      try {
        const rect = await readKonvaTaskBarScreenRect(page, TASK_NAME);
        return rect.width > 0 && rect.height > 0;
      } catch {
        return false;
      }
    })
    .toBe(true);

  const helperRect = await readKonvaTaskBarScreenRect(page, TASK_NAME);
  const bodyRect = await readTaskBarTopLeftOriginClientRect(page, TASK_NAME);

  expect(helperRect.left).toBe(bodyRect.left);
  expect(helperRect.top).toBe(bodyRect.top);
  expect(helperRect.right).toBe(bodyRect.right);
  expect(helperRect.bottom).toBe(bodyRect.bottom);
});
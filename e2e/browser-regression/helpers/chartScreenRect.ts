import type { Page } from "playwright/test";

const collectKonvaStagesSource = `(() => {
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
})()`;

export type ChartScreenRect = {
  left: number;
  top: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
};

function toChartScreenRect(box: {
  left: number;
  top: number;
  right: number;
  bottom: number;
}): ChartScreenRect {
  const left = Math.round(box.left);
  const top = Math.round(box.top);
  const right = Math.round(box.right);
  const bottom = Math.round(box.bottom);
  return {
    left,
    top,
    right,
    bottom,
    width: right - left,
    height: bottom - top,
  };
}

export async function readDomScreenRect(page: Page, selector: string): Promise<ChartScreenRect> {
  const box = await page.evaluate((sel) => {
    const el = document.querySelector(sel);
    if (!(el instanceof HTMLElement)) {
      throw new Error(`DOM element not found: ${sel}`);
    }
    const rect = el.getBoundingClientRect();
    return {
      left: rect.left,
      top: rect.top,
      right: rect.right,
      bottom: rect.bottom,
    };
  }, selector);
  return toChartScreenRect(box);
}

type TaskBarScreenRectPick = {
  left: number;
  top: number;
  right: number;
  bottom: number;
};

const LAYOUT_BAR_HEIGHT = 20;

async function readKonvaTaskBarBodyScreenRectPick(
  page: Page,
  taskName: string,
): Promise<TaskBarScreenRectPick> {
  const box = await page.evaluate(
    ({ name, collector, layoutBarHeight }) => {
      const uiScaleRaw = getComputedStyle(document.documentElement)
        .getPropertyValue("--s")
        .trim();
      const uiScale = Number(uiScaleRaw) || 1;
      const expectedBarHeight = Math.round(layoutBarHeight * uiScale);
      const taskRows = [...document.querySelectorAll(".sidebar-row.task")];
      const rowIndex = taskRows.findIndex((el) => el.textContent?.includes(name));
      if (rowIndex < 0) return null;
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
      const widestBodyRect = (
        stageRect: DOMRect,
        group: {
          find: (selector: string) => Array<{
            width?: () => number;
            height?: () => number;
            getAbsoluteTransform?: () => {
              point: (pt: { x: number; y: number }) => { x: number; y: number };
            };
          }>;
        },
      ) => {
        let best: { width: number; left: number; top: number; right: number; bottom: number } | null =
          null;
        for (const rect of group.find("Rect")) {
          const box = rectScreenBox(stageRect, rect);
          if (box.w < minBarWidth || box.h !== expectedBarHeight) continue;
          if (!best || box.w > best.width) {
            best = {
              width: box.w,
              left: box.left,
              top: box.top,
              right: box.right,
              bottom: box.bottom,
            };
          }
        }
        return best;
      };
      const groupCenterY = (
        stageRect: DOMRect,
        group: {
          find: (selector: string) => Array<{
            width?: () => number;
            height?: () => number;
            getAbsoluteTransform?: () => {
              point: (pt: { x: number; y: number }) => { x: number; y: number };
            };
          }>;
        },
      ) => {
        const body = widestBodyRect(stageRect, group);
        return body == null ? null : (body.top + body.bottom) / 2;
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
        const rankedGroups = taskBars
          .map((group) => ({
            group,
            centerY: groupCenterY(stageRect, group),
          }))
          .filter((entry): entry is { group: (typeof taskBars)[number]; centerY: number } =>
            entry.centerY != null,
          )
          .sort((a, b) => a.centerY - b.centerY);
        if (rankedGroups.length === 0) continue;
        const pick =
          rowIndex >= 0 && rowIndex < rankedGroups.length
            ? rankedGroups[rowIndex]!
            : rankedGroups.reduce((best, entry) =>
                Math.abs(entry.centerY - targetY) < Math.abs(best.centerY - targetY)
                  ? entry
                  : best,
              rankedGroups[0]!);
        const body = widestBodyRect(stageRect, pick.group);
        if (body != null) {
          return {
            left: body.left,
            top: body.top,
            right: body.right,
            bottom: body.bottom,
          };
        }
      }
      return null;
    },
    { name: taskName, collector: collectKonvaStagesSource, layoutBarHeight: LAYOUT_BAR_HEIGHT },
  );
  if (box == null) {
    throw new Error(`Konva bar not found for ${taskName}`);
  }
  return box;
}

export async function readKonvaTaskBarScreenRect(
  page: Page,
  taskName: string,
): Promise<ChartScreenRect> {
  const box = await readKonvaTaskBarBodyScreenRectPick(page, taskName);
  return toChartScreenRect(box);
}

export async function readKonvaTaskBarAttachScreenRect(
  page: Page,
  taskName: string,
): Promise<ChartScreenRect> {
  return readKonvaTaskBarScreenRect(page, taskName);
}

export async function readKonvaMilestoneDiamondScreenRect(
  page: Page,
  milestoneName: string,
): Promise<ChartScreenRect> {
  const box = await page.evaluate(
    ({ label, collector }) => {
      const stages = eval(collector) as Array<{
        container?: () => HTMLElement | null;
        find: (selector: string) => Array<{
          sides?: () => number;
          radius?: () => number;
          width?: () => number;
          height?: () => number;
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
          left: number;
          top: number;
          right: number;
          bottom: number;
        } | null = null;
        for (const diamond of diamonds) {
          if ((diamond.sides?.() ?? 0) !== 4) continue;
          const pos = diamond.getAbsolutePosition?.() ?? { x: 0, y: 0 };
          const dist = Math.hypot(pos.x - textPos.x, pos.y - textPos.y);
          const radius = diamond.radius?.() ?? 0;
          const w = diamond.width?.() ?? radius * 2;
          const h = diamond.height?.() ?? radius * 2;
          const transform = diamond.getAbsoluteTransform?.();
          const topLeft = transform?.point({ x: 0, y: 0 }) ?? { x: pos.x - w / 2, y: pos.y - h / 2 };
          const bottomRight = transform?.point({ x: w, y: h }) ?? { x: pos.x + w / 2, y: pos.y + h / 2 };
          const left = stageRect.left + Math.min(topLeft.x, bottomRight.x);
          const right = stageRect.left + Math.max(topLeft.x, bottomRight.x);
          const top = stageRect.top + Math.min(topLeft.y, bottomRight.y);
          const bottom = stageRect.top + Math.max(topLeft.y, bottomRight.y);
          const candidate = { dist, left, top, right, bottom };
          if (!best || candidate.dist < best.dist) best = candidate;
        }
        if (best) {
          return {
            left: best.left,
            top: best.top,
            right: best.right,
            bottom: best.bottom,
          };
        }
      }
      throw new Error(`Konva milestone diamond not found for ${label}`);
    },
    { label: milestoneName, collector: collectKonvaStagesSource },
  );
  return toChartScreenRect(box);
}

export async function readBubbleTailAnchorClient(
  page: Page,
  overlaySelector: string,
  bubbleId?: string,
): Promise<{ x: number; y: number }> {
  return page.evaluate(({ overlaySel, bubbleId: id }) => {
    const overlay = document.querySelector(overlaySel);
    if (!(overlay instanceof HTMLElement)) {
      throw new Error(`overlay not found: ${overlaySel}`);
    }
    let tail: Element | null = null;
    if (id) {
      tail =
        overlay.querySelector(
          `.sidebar-bubble-tail-hit[data-bubble-id="${id}"]`,
        ) ??
        overlay.querySelector(`.sidebar-bubble-tail[data-bubble-id="${id}"]`);
      if (tail == null) {
        const bubbleRoots = [
          ...overlay.querySelectorAll(".sidebar-bubble[data-bubble-id]"),
        ];
        const bubbleIndex = bubbleRoots.findIndex(
          (node) => node.getAttribute("data-bubble-id") === id,
        );
        const tails = [...overlay.querySelectorAll(".sidebar-bubble-tail")];
        tail = bubbleIndex >= 0 ? (tails[bubbleIndex] ?? null) : null;
      }
    } else {
      tail = overlay.querySelector(".sidebar-bubble-tail");
    }
    if (!(tail instanceof SVGLineElement)) {
      throw new Error(`bubble tail line missing under ${overlaySel}`);
    }
    const x1Attr = tail.getAttribute("x1");
    const y1Attr = tail.getAttribute("y1");
    if (x1Attr == null || y1Attr == null) {
      throw new Error(`bubble tail x1/y1 missing under ${overlaySel}`);
    }
    const overlayRect = overlay.getBoundingClientRect();
    return {
      x: Math.round(overlayRect.left + Number(x1Attr)),
      y: Math.round(overlayRect.top + Number(y1Attr)),
    };
  }, { overlaySel: overlaySelector, bubbleId });
}
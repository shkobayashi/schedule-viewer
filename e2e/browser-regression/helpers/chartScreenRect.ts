import type { Page } from "playwright/test";
import { readBarBoxForTask } from "./konvaUi.ts";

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

export async function readKonvaTaskBarScreenRect(
  page: Page,
  taskName: string,
): Promise<ChartScreenRect> {
  const box = await readBarBoxForTask(page, taskName);
  return toChartScreenRect({
    left: box.left,
    top: box.top,
    right: box.right,
    bottom: box.bottom,
  });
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
): Promise<{ x: number; y: number }> {
  return page.evaluate(({ overlaySel }) => {
    const overlay = document.querySelector(overlaySel);
    if (!(overlay instanceof HTMLElement)) {
      throw new Error(`overlay not found: ${overlaySel}`);
    }
    const tail = overlay.querySelector(".sidebar-bubble-tail");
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
  }, { overlaySel: overlaySelector });
}
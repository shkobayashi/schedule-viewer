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

async function readKonvaTaskBarScreenRectPick(
  page: Page,
  taskName: string,
  pick: "widest" | "narrowest",
): Promise<TaskBarScreenRectPick> {
  const box = await page.evaluate(
    ({ name, collector, pick: mode }) => {
      const rowEl = [...document.querySelectorAll(".sidebar-row.task")].find((el) =>
        el.textContent?.includes(name),
      );
      if (!rowEl) return null;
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
      const preferWide = mode === "widest";
      for (const stage of stages) {
        const container = stage.container?.();
        if (!(container instanceof HTMLElement)) continue;
        if (!container.closest(".timeline-body")) continue;
        const stageRect = container.getBoundingClientRect();
        let best: {
          dist: number;
          width: number;
          left: number;
          top: number;
          right: number;
          bottom: number;
        } | null = null;
        for (const rect of stage.find("Rect")) {
          const w = rect.width?.() ?? 0;
          const h = rect.height?.() ?? 0;
          if (w < 12 || h < 4 || h > 28) continue;
          const transform = rect.getAbsoluteTransform?.();
          const mid = transform?.point({ x: w / 2, y: h / 2 }) ?? {
            x: w / 2,
            y: h / 2,
          };
          const clientY = stageRect.top + mid.y;
          const dist = Math.abs(clientY - targetY);
          if (dist > 14) continue;
          const topLeft = transform?.point({ x: 0, y: 0 }) ?? { x: 0, y: 0 };
          const bottomRight = transform?.point({ x: w, y: h }) ?? { x: w, y: h };
          const left = stageRect.left + Math.min(topLeft.x, bottomRight.x);
          const right = stageRect.left + Math.max(topLeft.x, bottomRight.x);
          const top = stageRect.top + Math.min(topLeft.y, bottomRight.y);
          const bottom = stageRect.top + Math.max(topLeft.y, bottomRight.y);
          const candidate = { dist, width: w, left, top, right, bottom };
          const widthBetter = preferWide
            ? candidate.width > (best?.width ?? -1)
            : candidate.width < (best?.width ?? Number.MAX_SAFE_INTEGER);
          if (
            !best ||
            widthBetter ||
            (candidate.width === best.width && candidate.dist < best.dist)
          ) {
            best = candidate;
          }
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
      return null;
    },
    { name: taskName, collector: collectKonvaStagesSource, pick },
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
  const box = await readKonvaTaskBarScreenRectPick(page, taskName, "widest");
  return toChartScreenRect(box);
}

export async function readKonvaTaskBarAttachScreenRect(
  page: Page,
  taskName: string,
): Promise<ChartScreenRect> {
  const box = await readKonvaTaskBarScreenRectPick(page, taskName, "narrowest");
  return toChartScreenRect(box);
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
      const bubbleRoots = [
        ...overlay.querySelectorAll(".sidebar-bubble[data-bubble-id]"),
      ];
      const bubbleIndex = bubbleRoots.findIndex(
        (node) => node.getAttribute("data-bubble-id") === id,
      );
      const tails = [...overlay.querySelectorAll(".sidebar-bubble-tail")];
      tail = bubbleIndex >= 0 ? (tails[bubbleIndex] ?? null) : null;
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
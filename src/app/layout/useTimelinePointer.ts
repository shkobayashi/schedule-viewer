import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type MutableRefObject,
  type RefObject,
} from "react";
import {
  clientOffsetInRect,
  clientPointInRect,
  clientToStage,
} from "../../shared/chart-space/model/chartClientMap";
import type { ChartStageRects } from "../../shared/chart-space/model/chartDateScale";
import {
  chartHoverEquals,
  hitMilestoneDiamond,
  previewEndEquals,
  resolveChartHover,
  type ChartHover,
  type ChartPointer,
  type ChartTaskAnchor,
} from "../../features/bar/model/chartHitTest";
import type { LinkPolyline } from "../../features/dependency-line/model/dependencyLineGeometry";
import type { ScheduleId } from "../../core/schedule/types";

const EMPTY_HOVER: ChartHover = {
  overTask: false,
  overMilestone: false,
  link: null,
  hoverTaskId: null,
};

type UseTimelinePointerOptions = {
  linkMode: boolean;
  milestones: readonly { id: ScheduleId; date: string; name: string }[];
  milestoneCenterYById: ReadonlyMap<ScheduleId, number>;
  milestoneDisplayLabels: ReadonlyMap<ScheduleId, string>;
  dateToViewportX: (date: Date) => number;
  chartStageRectsRef?: MutableRefObject<ChartStageRects>;
  milestoneDiamondSize: number;
  milestoneFontSize: number;
  liveAnchors: ReadonlyMap<ScheduleId, ChartTaskAnchor>;
  linkPolylines: readonly LinkPolyline[];
  barHeight: number;
  selectedTaskId: ScheduleId | null;
  clipTop: number;
  onChartPointer: (pointer: ChartPointer) => void;
  /** チャートのパン中は、本体の外でも追随線の終点用にクライアント座標を追う。 */
  panTrackActive?: boolean;
};

export function useTimelinePointer({
  linkMode,
  milestones,
  milestoneCenterYById,
  milestoneDisplayLabels,
  dateToViewportX,
  chartStageRectsRef,
  milestoneDiamondSize,
  milestoneFontSize,
  liveAnchors,
  linkPolylines,
  barHeight,
  selectedTaskId,
  clipTop,
  onChartPointer,
  panTrackActive = false,
}: UseTimelinePointerOptions): {
  bodyRef: RefObject<HTMLDivElement | null>;
  bandRef: RefObject<HTMLDivElement | null>;
  hover: ChartHover;
  previewEnd: { x: number; y: number } | null;
} {
  const bodyRef = useRef<HTMLDivElement>(null);
  const bandRef = useRef<HTMLDivElement>(null);
  const pointerRef = useRef<{
    x: number;
    y: number;
    sidebar: boolean;
  } | null>(null);
  const [hover, setHover] = useState<ChartHover>(EMPTY_HOVER);
  const [previewEnd, setPreviewEnd] = useState<{ x: number; y: number } | null>(
    null,
  );

  const syncChartStageRects = () => {
    if (!chartStageRectsRef) return;
    const bandEl = bandRef.current;
    if (bandEl) {
      const bandRect = bandEl.getBoundingClientRect();
      chartStageRectsRef.current.band = {
        left: bandRect.left,
        top: bandRect.top,
      };
    }
    const bodyEl = bodyRef.current;
    if (bodyEl) {
      const bodyRect = bodyEl.getBoundingClientRect();
      chartStageRectsRef.current.body = {
        left: bodyRect.left,
        top: bodyRect.top,
      };
    }
  };

  useLayoutEffect(() => {
    syncChartStageRects();
  });

  const evaluatePointerRef = useRef(() => {});
  evaluatePointerRef.current = () => {
    syncChartStageRects();
    const clientPointer = pointerRef.current;
    if (clientPointer == null) {
      setHover((prev) =>
        prev.overTask || prev.overMilestone || prev.link || prev.hoverTaskId
          ? EMPTY_HOVER
          : prev,
      );
      setPreviewEnd((prev) => (prev == null ? prev : null));
      return;
    }

    let overMilestone = false;
    const band = bandRef.current?.getBoundingClientRect();
    if (
      band &&
      clientPointInRect(clientPointer.x, clientPointer.y, band)
    ) {
      const bandLocal = clientToStage(
        clientPointer.x,
        clientPointer.y,
        band,
      );
      overMilestone = hitMilestoneDiamond(
        bandLocal,
        milestones,
        milestoneCenterYById,
        milestoneDisplayLabels,
        dateToViewportX,
        milestoneDiamondSize,
        milestoneFontSize,
      );
    }

    const body = bodyRef.current?.getBoundingClientRect();
    const local = body
      ? clientOffsetInRect(clientPointer.x, clientPointer.y, body)
      : null;
    const insideBody =
      body != null &&
      local != null &&
      clientPointInRect(clientPointer.x, clientPointer.y, body);
    const resolved = resolveChartHover({
      insideBody,
      local,
      overMilestone,
      anchors: liveAnchors,
      linkPolylines,
      barHeight,
      linkMode,
      selectedTaskId,
      sidebar: clientPointer.sidebar,
      clipTop,
    });
    setHover((prev) => (chartHoverEquals(prev, resolved.hover) ? prev : resolved.hover));
    setPreviewEnd((prev) =>
      previewEndEquals(prev, resolved.previewEnd) ? prev : resolved.previewEnd,
    );
  };

  useEffect(() => {
    let frame: number | null = null;
    const schedule = () => {
      if (frame != null) return;
      frame = window.requestAnimationFrame(() => {
        frame = null;
        evaluatePointerRef.current();
      });
    };
    const onMove = (event: Event) => {
      if (!(event instanceof globalThis.MouseEvent)) return;
      const sidebar =
        event.currentTarget instanceof Element &&
        event.currentTarget.closest(".sidebar") != null;
      pointerRef.current = { x: event.clientX, y: event.clientY, sidebar };
      schedule();
    };
    const onLeave = (event: Event) => {
      if (!(event instanceof globalThis.MouseEvent)) return;
      if (panTrackActive) return;
      const next = event.relatedTarget;
      const band = bandRef.current;
      const body = bodyRef.current;
      const sidebar = document.querySelector(".sidebar");
      if (
        next instanceof Node &&
        (band?.contains(next) ||
          body?.contains(next) ||
          (linkMode && sidebar?.contains(next)))
      ) {
        return;
      }
      pointerRef.current = null;
      schedule();
    };
    const targets: EventTarget[] = [];
    const add = (node: EventTarget | null) => {
      if (!node) return;
      node.addEventListener("mousemove", onMove);
      node.addEventListener("mouseleave", onLeave);
      targets.push(node);
    };
    add(bandRef.current);
    add(bodyRef.current);
    if (linkMode) add(document.querySelector(".sidebar"));
    if (panTrackActive) {
      window.addEventListener("mousemove", onMove);
    }
    return () => {
      for (const node of targets) {
        node.removeEventListener("mousemove", onMove);
        node.removeEventListener("mouseleave", onLeave);
      }
      if (panTrackActive) {
        window.removeEventListener("mousemove", onMove);
      }
      if (frame != null) window.cancelAnimationFrame(frame);
    };
  }, [linkMode, panTrackActive]);

  const onChartPointerRef = useRef(onChartPointer);
  onChartPointerRef.current = onChartPointer;
  useEffect(() => {
    onChartPointerRef.current({
      overTask: hover.overTask,
      overMilestone: hover.overMilestone,
      link: hover.link,
      hoverTaskId: hover.hoverTaskId,
    });
    const body = bodyRef.current;
    if (body) {
      if (hover.link) {
        body.setAttribute(
          "data-hover-link",
          `${hover.link.fromId}:${hover.link.toId}:${hover.link.kind}`,
        );
      } else {
        body.removeAttribute("data-hover-link");
      }
    }
  }, [hover.hoverTaskId, hover.link, hover.overMilestone, hover.overTask]);

  return { bodyRef, bandRef, hover, previewEnd };
}

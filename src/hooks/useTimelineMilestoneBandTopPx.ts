import {
  useLayoutEffect,
  useRef,
  useState,
  type RefObject,
} from "react";

/** `.timeline` 内でマイルストン帯の band-local Y=0 に相当する、上端までの距離（px）。 */
export function measureTimelineMilestoneBandTopPx(
  timeline: HTMLElement,
  layoutFallbackPx: number,
): number {
  const host = timeline.querySelector(".timeline-milestone-band-host");
  if (host instanceof HTMLElement) {
    return host.offsetTop;
  }
  const header = timeline.querySelector(".timeline-header");
  if (header instanceof HTMLElement) {
    return header.offsetHeight;
  }
  return layoutFallbackPx;
}

export function useTimelineMilestoneBandTopPx(
  milestoneBandHeight: number,
  layoutFallbackPx: number,
): {
  timelineRef: RefObject<HTMLDivElement | null>;
  milestoneBandTopPx: number;
} {
  const timelineRef = useRef<HTMLDivElement>(null);
  const [milestoneBandTopPx, setMilestoneBandTopPx] =
    useState(layoutFallbackPx);

  useLayoutEffect(() => {
    const timeline = timelineRef.current;
    if (!timeline) return;

    const measure = () => {
      setMilestoneBandTopPx(
        measureTimelineMilestoneBandTopPx(timeline, layoutFallbackPx),
      );
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(timeline);
    const header = timeline.querySelector(".timeline-header");
    if (header instanceof HTMLElement) observer.observe(header);
    const host = timeline.querySelector(".timeline-milestone-band-host");
    if (host instanceof HTMLElement) observer.observe(host);

    return () => observer.disconnect();
  }, [layoutFallbackPx, milestoneBandHeight]);

  return { timelineRef, milestoneBandTopPx };
}
// 責務: チャート座標とレイヤーと寄せ方を受け、計算した位置へ DOM を重ねる。

import type { ReactNode } from "react";
import {
  layoutChartDomOverlay,
  type LayoutChartDomOverlayInput,
} from "../model/chartOverlayLayout";
import { useChartSpace } from "./ChartSpaceProvider";

export type ChartDomOverlayProps = Omit<LayoutChartDomOverlayInput, "space"> & {
  children: ReactNode;
  className?: string;
};

export function ChartDomOverlay({
  children,
  className,
  ...layoutInput
}: ChartDomOverlayProps) {
  const space = useChartSpace();
  const layout = layoutChartDomOverlay({ ...layoutInput, space });

  return (
    <div
      className={className}
      style={{
        position: "absolute",
        left: `${layout.left}px`,
        top: `${layout.top}px`,
        width: `${layout.width}px`,
        height: `${layout.height}px`,
        zIndex: layout.zIndex,
      }}
    >
      {children}
    </div>
  );
}
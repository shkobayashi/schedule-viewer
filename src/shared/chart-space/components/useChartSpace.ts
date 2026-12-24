// 責務: ChartSpaceProvider 配下で、いまのチャート空間を読む。

import { createContext, useContext } from "react";
import type { ChartSpace } from "../model/chartDateScale";

export const ChartSpaceContext = createContext<ChartSpace | null>(null);

export function useChartSpace(): ChartSpace {
  const space = useContext(ChartSpaceContext);
  if (space === null) {
    throw new Error("useChartSpace must be used within ChartSpaceProvider");
  }
  return space;
}
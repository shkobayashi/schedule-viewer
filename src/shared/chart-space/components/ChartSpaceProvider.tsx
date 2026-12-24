// 責務: 重ね部品へ、いまのチャート空間を渡す。

import { createContext, useContext, type ReactNode } from "react";
import type { ChartSpace } from "../model/chartDateScale";

const ChartSpaceContext = createContext<ChartSpace | null>(null);

export function ChartSpaceProvider(props: {
  value: ChartSpace;
  children: ReactNode;
}) {
  return (
    <ChartSpaceContext.Provider value={props.value}>
      {props.children}
    </ChartSpaceContext.Provider>
  );
}

export function useChartSpace(): ChartSpace {
  const space = useContext(ChartSpaceContext);
  if (space === null) {
    throw new Error("useChartSpace must be used within ChartSpaceProvider");
  }
  return space;
}
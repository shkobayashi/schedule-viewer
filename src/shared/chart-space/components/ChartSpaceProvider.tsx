// 責務: 重ね部品へ、いまのチャート空間を渡す。

import type { ReactNode } from "react";
import type { ChartSpace } from "../model/chartDateScale";
import { ChartSpaceContext } from "./useChartSpace";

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
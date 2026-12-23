// 責務: マイルストン日付ドラッグ中のプレビュー日付チップを帯の上に重ねる。

import {
  formatMilestoneDateChip,
  layoutMilestoneDragDateChip,
  milestoneDragPreviewIsoDate,
} from "../model/milestoneDateChip";
import type { ChartPalette } from "../../../model/palette";
import type { ScheduleId } from "../../../model/types";
import { MilestoneDateChip } from "./MilestoneDateChip";

export type MilestoneDragDatePreview = {
  id: ScheduleId;
  originIsoDate: string;
  originX: number;
  currentX: number;
  diamondY: number;
  diamondSize: number;
};

type MilestoneDragDateOverlayProps = {
  preview: MilestoneDragDatePreview | null;
  bandTopPx: number;
  chartWidth: number;
  pxPerDay: number;
  dateFontSize: number;
  datePadX: number;
  datePadY: number;
  dateGap: number;
  chart: ChartPalette;
};

export function MilestoneDragDateOverlay({
  preview,
  bandTopPx,
  chartWidth,
  pxPerDay,
  dateFontSize,
  datePadX,
  datePadY,
  dateGap,
  chart,
}: MilestoneDragDateOverlayProps) {
  if (preview == null) return null;

  const previewIso = milestoneDragPreviewIsoDate(
    preview.originIsoDate,
    preview.originX,
    preview.currentX,
    pxPerDay,
  );
  const dateText = formatMilestoneDateChip(previewIso);
  const chipLayout = layoutMilestoneDragDateChip({
    dateText,
    fontSize: dateFontSize,
    padX: datePadX,
    padY: datePadY,
    gap: dateGap,
    chartWidth,
    diamondX: preview.currentX,
    diamondY: preview.diamondY,
    diamondSize: preview.diamondSize,
  });

  return (
    <MilestoneDateChip
      leftPx={chipLayout.leftPx}
      topPx={chipLayout.topPx}
      widthPx={chipLayout.widthPx}
      heightPx={chipLayout.heightPx}
      text={chipLayout.text}
      fontSize={dateFontSize}
      bandTopPx={bandTopPx}
      chart={chart}
      variant="drag"
    />
  );
}
import { addDays, fmtShort, isoDate, parseDate } from "./dates";

export type MilestoneDragDatePreview = {
  dateIso: string;
  dateLabel: string;
};

/** マイルストン帯ドラッグ中の日付（ピクセル差分を暦日へ丸める）。 */
export function previewMilestoneDateForDrag(input: {
  originDateIso: string;
  originX: number;
  currentX: number;
  pxPerDay: number;
}): MilestoneDragDatePreview {
  const deltaDays = Math.round(
    (input.currentX - input.originX) / input.pxPerDay,
  );
  const date = addDays(parseDate(input.originDateIso), deltaDays);
  const dateIso = isoDate(date);
  return { dateIso, dateLabel: fmtShort(date) };
}
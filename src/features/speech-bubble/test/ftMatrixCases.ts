// 責務: 主 FT の it.each 表を、既定では sidebar と bar だけに絞り、FULL_FT_MATRIX=1 で全5か所に戻す。

export const SPEECH_BUBBLE_PLACES = [
  "sidebar",
  "bar",
  "milestone",
  "predecessor",
  "connection",
] as const;

export type SpeechBubblePlace = (typeof SPEECH_BUBBLE_PLACES)[number];

const PLACE_SET = new Set<string>(SPEECH_BUBBLE_PLACES);

function detectPlace(row: unknown): SpeechBubblePlace | undefined {
  if (Array.isArray(row)) {
    const at1 = row[1];
    if (typeof at1 === "string" && PLACE_SET.has(at1)) {
      return at1 as SpeechBubblePlace;
    }
    return undefined;
  }
  if (row !== null && typeof row === "object" && "place" in row) {
    const place = (row as { place: unknown }).place;
    if (typeof place === "string" && PLACE_SET.has(place)) {
      return place as SpeechBubblePlace;
    }
  }
  return undefined;
}

export function ftMatrixCases<T>(cases: readonly T[]): T[] {
  if (process.env.FULL_FT_MATRIX === "1") {
    return [...cases];
  }

  let anyDetectable = false;
  for (const row of cases) {
    if (detectPlace(row) !== undefined) {
      anyDetectable = true;
      break;
    }
  }

  if (!anyDetectable) {
    return [...cases];
  }

  return cases.filter((row) => {
    const place = detectPlace(row);
    if (place === undefined) {
      return true;
    }
    return place === "sidebar" || place === "bar";
  });
}
import type { ResolvedColorScheme } from "../../shared/design/palette";

export const COLORS_SCHEMA_VERSION = 1;

export type RowColor = { bg: string };

export type ColorItem = {
  id: string;
  name: string;
  color: { light: RowColor; dark: RowColor };
  /** この id を選ぶ状態だけ。LLM が id を選ぶ手がかり。 */
  description: string;
};

export type ColorsDocument = {
  schemaVersion: typeof COLORS_SCHEMA_VERSION;
  colors: ColorItem[];
};

export type ColorCatalogInfo = { id: string; label: string };

/** 「新しい一覧」の最初の1件の地色。 */
export const DEFAULT_NEW_COLOR_LIGHT_BG = "#E2E6ED";
export const DEFAULT_NEW_COLOR_DARK_BG = "#454b5c";

export function starterColorCatalogDocument(): ColorsDocument {
  return {
    schemaVersion: COLORS_SCHEMA_VERSION,
    colors: [
      {
        id: "color-1",
        name: "新しい色",
        description: "この色にする",
        color: {
          light: { bg: DEFAULT_NEW_COLOR_LIGHT_BG },
          dark: { bg: DEFAULT_NEW_COLOR_DARK_BG },
        },
      },
    ],
  };
}

export function findColorItem(
  items: readonly ColorItem[],
  id: string,
): ColorItem | undefined {
  return items.find((item) => item.id === id);
}

export function rowFillForColorId(
  items: readonly ColorItem[] | null,
  colorId: string | undefined,
  scheme: ResolvedColorScheme,
): string | null {
  if (items == null || colorId == null || colorId === "") return null;
  const item = findColorItem(items, colorId);
  if (item == null) return null;
  return scheme === "dark" ? item.color.dark.bg : item.color.light.bg;
}

/** Excel のタスク行の地。白いシートに合わせ、常にライトの地色を使う。 */
export function excelRowFillForColorId(
  items: readonly ColorItem[] | null,
  colorId: string | undefined,
): string | null {
  if (items == null || colorId == null || colorId === "") return null;
  const item = findColorItem(items, colorId);
  if (item == null) return null;
  return item.color.light.bg;
}

export function colorCatalogMap(
  items: readonly ColorItem[],
): Map<string, ColorItem> {
  return new Map(items.map((item) => [item.id, item]));
}

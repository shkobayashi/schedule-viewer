/** ライブラリから消された「使用中」一覧向けの状態バー文言（Issue #634 まとめ）。 */

export function catalogSelectionClearedMessage(
  kind: "members" | "statuses" | "colors" | "fieldExtensions",
): string {
  switch (kind) {
    case "members":
      return "使用中のメンバー一覧は外されました。";
    case "statuses":
      return "使用中のステータス一覧は外されました。";
    case "colors":
      return "使用中の色の一覧は外されました。";
    case "fieldExtensions":
      return "使用中の拡張項目は外されました。";
  }
}

export function wasCatalogSelectionCleared(
  previousId: string | null,
  nextId: string | null,
  catalogIds: readonly string[],
): boolean {
  return (
    previousId != null &&
    nextId == null &&
    !catalogIds.includes(previousId)
  );
}

export function wereFieldExtensionSelectionsCleared(
  previousIds: readonly string[],
  nextIds: readonly string[],
  catalogIds: readonly string[],
): boolean {
  if (previousIds.length === 0) return false;
  const removed = previousIds.filter((id) => !nextIds.includes(id));
  return removed.some((id) => !catalogIds.includes(id));
}
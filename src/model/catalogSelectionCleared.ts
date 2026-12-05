/** ライブラリから消された「使用中」一覧向けの状態バー文言（Issue #634 まとめ）。 */

/** メンバー JSON の読み込み失敗時の状態バー（押下ラベル。詳細は title） */
export const MEMBER_CATALOG_LOAD_FAILURE_STATUS_LABEL = "メンバー設定エラー";

export function isMembersCatalogSelectionClearedNotice(message: string): boolean {
  return message === catalogSelectionClearedMessage("members");
}

export function catalogSelectionClearedMessage(
  kind: "members" | "statuses" | "colors" | "fieldExtensions",
): string {
  switch (kind) {
    case "members":
      return "使っていたメンバー一覧が削除されたため、選択を外しました。";
    case "statuses":
      return "使っていたステータス一覧が削除されたため、標準のステータスに戻しました。";
    case "colors":
      return "使っていた色の一覧が削除されたため、選択を外しました。";
    case "fieldExtensions":
      return "使っていた拡張項目が削除されたため、選択を外しました。";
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
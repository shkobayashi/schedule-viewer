// 責務: 操作の正式名と、ツールバー略称と、系統・吹き出しの切り替えラベルを持つ。

/** 操作の正式名（☰・macOS・パレット・右クリック・案内・スキル説明）。 */
export const OPERATION_FORMAL = {
  open: "開く",
  openNewWindow: "新しいウィンドウで開く",
  save: "保存",
  saveAs: "別名保存",
  saveWorkspace: "設定ファイルを保存",
  export: "書き出し",
  exportWorkspace: "設定ファイルを新しいフォルダへ書き出す",
  showJson: "JSON を表示",
  showDiff: "差分を表示",
  copyDiff: "差分をコピー",
  guide: "操作の案内",
  shortcuts: "ショートカット一覧",
  checkForUpdates: "更新を確認",
  settings: "設定",
  clearRecentHistory: "履歴を消す",
  recentFiles: "最近開いたファイル",
  searchFocus: "検索",
  filterPanel: "絞り込み",
  goToday: "今日",
  tierDay: "日表示",
  tierWeek: "週表示",
  tierMonth: "月表示",
  fit: "全体",
  displayScaleIn: "表示サイズを拡大",
  displayScaleOut: "表示サイズを縮小",
  undo: "取り消し",
  redo: "やり直し",
  addTask: "タスクを追加",
  addMilestone: "マイルストンを追加",
  editTask: "編集",
  deleteTask: "削除",
  duplicateTask: "複製",
  link: "線を引く",
  addConnection: "繋がり",
  note: "ノート",
  lineageShow: "系統を表示",
  lineageClear: "系統を解除",
  editTitle: "タイトルを変更",
  hierarchyEdit: "階層編集",
  lineageFollowConnections: "繋がりも辿る",
  addSpeechBubble: "吹き出しを追加",
  editSpeechBubble: "吹き出しを編集",
  deleteSpeechBubbleCommand: "吹き出しを削除",
  toggleSpeechBubbleBold: "太字の切り替え",
  setSpeechBubbleFontSizeSm: "文字を小に",
  setSpeechBubbleFontSizeMd: "文字を中に",
  setSpeechBubbleFontSizeLg: "文字を大に",
  selectPreviousSpeechBubble: "前の吹き出し",
  selectNextSpeechBubble: "次の吹き出し",
  showSpeechBubbles: "吹き出しを表示",
  hideSpeechBubbles: "吹き出しを隠す",
} as const;

export function toggleBubblesHiddenPaletteLabel(bubblesHidden: boolean): string {
  return bubblesHidden
    ? OPERATION_FORMAL.showSpeechBubbles
    : OPERATION_FORMAL.hideSpeechBubbles;
}

/** ツールバーだけで使う略称（#473 案 C）。 */
export const TOOLBAR_SHORT = {
  guide: "案内",
  tierDay: "日",
  tierWeek: "週",
  tierMonth: "月",
  addTask: "追加",
  speechBubbles: "吹き出し",
} as const;

export function lineagePaletteLabel(active: boolean): string {
  return active ? OPERATION_FORMAL.lineageClear : OPERATION_FORMAL.lineageShow;
}

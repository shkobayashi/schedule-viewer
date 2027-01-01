# マイルストンの編集（EDIT-07）

追加・編集・削除・日付の横ドラッグ・確度・グループ選択などの意味は [external-spec.md](../../../../docs/external-spec.md) の **EDIT-07 マイルストン** を正とします。

## UI

- 追加 — `components/MilestoneAddDialog.tsx`
- 編集 — `components/MilestoneEditDialog.tsx`
- 削除確認 — `components/DeleteMilestoneDialog.tsx`

ツールバーや右クリックメニューからこれらを開く配線は `App.tsx` やタイムライン・サイドバーなどのホストにあります。

## model の入口

文書への反映は `model/milestones.ts` にまとめています。編集対象の保持と開閉は `hooks/useMilestoneEditDialogs.ts`、追加・編集・削除・日付移動・確度の確定は `hooks/useMilestoneMutations.ts` です。帯上の単クリックで点線の集合を更新するのは `model/milestoneBandLayout.ts` の `toggleMilestoneGuideLinesForGroup` です。代表的な CRUD 関数は次のとおりです。

- `validateNewMilestone` — 追加前の入力検証
- `applyMilestoneEdit` — 名前・日付・確度・グループなどの更新
- `removeMilestone` — 削除

帯上の単クリック（点線の切り替え）や日付の横ドラッグは VIEW-04 / EDIT-07 の境界上の操作です。意味の分岐は model に置き、ホストはポインタイベントを渡して結果を実行します。

横ドラッグのあいだ、ひし形と名前の縦位置は変わらない。Konva の `dragBoundFunc` は Stage の絶対 y を返す。

横ドラッグの日数は `milestoneDragDeltaDays` が、開始と終了の表示 x を `viewportXToDate` に通して求めます。

横に動き始めたあいだ、確定予定日の月/日チップは `model/milestoneDateChip.ts` の `resolveMilestoneDateChipDrag` で決め、`MilestoneDateChipOverlay` が VIEW-04 と同じ置き方で載せます。離すとチップは消え、ホバーは自動では戻りません。0 日のクリックとダブルクリックではチップは出しません。
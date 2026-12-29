# 説明半透明（explain overlay）

説明半透明の吹き出し、試しの計画、パターン適用、MCP 読み取りとの整合を変えるときに読む。機能フォルダ移行の Step 5 で、この文書を `src/features/<feature>/docs/` へ `git mv` できる。

## レイアウト計算

タスク棒、日付列、マイルストン菱形の抜きと、TaskBar・期間ハンドル・リンク用アンカーは、描画側が呼ぶ `src/features/bar/model/taskBarLayout.ts`（棒矩形）と共有 `src/model/taskBarLayout.ts`（日付列・菱形）と `explainOverlayLayout.ts` の関数の戻り値だけを使い、同じ式を説明用に別途書かない。戻り値の一致は既存の単体テストがガードする。ここでは運用上の注意だけを書く。

吹き出し配置とスクロールは `explainOverlayLayout.ts` で決める。マイルストン帯の絞り込みは `explainView.ts` の `resolveExplanationMilestoneBand` で決め、`useSchedule` の `visibleMilestoneGroupIds` と `milestonesForBandLayout` に載せる。星の印と帯の行の印の穴は `milestoneDiamondRectInBand` と `milestoneBandBlockRectInBand` の戻り値だけを使う。

試しの計画の棒と印の穴も同じ戻り値だけを使い、状態は `explainOverlayPatterns.ts` で文書の外に置く。試しの計画の星の日付変更は `buildExplanationTrialMilestoneLayouts` とマイルストン帯の試し Layer で描き、`patterns` の `milestoneChanges` を `applyExplanationPatternToDocument` で `applyMilestoneEdit` と同じ更新に含める。マイルストン帯の試し Layer は半透明ベールのうしろ（上）に載せ、ひし形の `RegularPolygon` は `MilestoneMark` と同じ向きにする。星と帯の行の吹き出しはマイルストン帯の DOM ホストに出す。日付ヘッダーの吹き出しは日付ヘッダーの矩形の外へ出さない。

## 読み取り文言の照合（旧 画面 52）

読み取りの印と `milestoneChanges` の文を変えるときは、`MCP_VIEW_IN_READ_TOOLS`、`read-screen/SKILL.md`、`mcp_stdio.rs` の照合句を同じ連続した文字列で揃える。

## パターン適用の手順（旧 画面 53）

選んだパターンを計画へ入れるのは `apply_explanation_pattern` で、`applyExplanationPatternToDocument` が `afterTaskId` の直後へ試しタスクを挿し、`changes` を適用する。成功は `replaceScheduleDocument` 経由で未保存・取り消し1段・説明の消去になる。`consultation-flow.md` では、入れる手順を先に消す順に書かない。試しの計画が画面に残っているあいだに `apply_explanation_pattern` を呼ぶ。先に消すと拒否される。MCP と read-screen には判断の例を写さない。

## 試し行と画面行・PNG・座標（旧 画面 54）

試しの新しいタスクは `buildDisplayVisibleRowsWithExplanationTrials` で文書の `visibleRows` にだけ画面用の行を挿し、保存・差分・並べ替えの挿入位置・範囲選択の id 列・書き出しは文書行のままにする。画面用の行を渡すのは、左の一覧の描画、チャート、最大スクロール、固定見出し、印、吹き出し、依存の線、MCP 読み取りの `view.visible.rows`、タスクを画面へ寄せるスクロールである。左一覧の並べ替えは `reorderBaseRows`（文書）のまま比べ、ポインタの Y だけ `reorderPointerContentYForDocumentRows` で試し行分を引く。チャートと左一覧と MCP 読み取りの `view.visible.rows` は挿入後の行を使い、PNG 取得の直前だけ文書行に戻してから撮り、直後に画面行へ戻す（`prepare` から `finalize` まで同じ `try` / `finally`）。試しの左行は操作不可とし、重ねラベルは使わない。試しの計画の日付変更棒、新しい試しタスクの棒と印の穴では、`taskBarRectInBody` と `taskBarAnchorInBody` に本物の `liveAnchors` を渡さない。PNG 用 Konva では試しの棒 Layer も隠す。読み取りの `view.visible.rows` では試し行だけ `trial: true` を載せる。

印の任意 `color` は `explanationMarkColor.ts` で検証と正規化し、前後の空白は trim せず拒否する。色付き印の穴矩形は、描画が `taskBarRectInBody` 等へ渡すのと同じ引数で戻り値と一致することをテストする。穴の位置は変えず Konva と DOM の枠の色と下敷きだけを変える。色付きの未割当行は、左の未割当線と下敷きの `box-shadow` を両方残す。左の一覧の示す行は DOM の枠線と `z-index` のみで y を計算しない。

`useTimelineView` の `dateToX` は内容の x から `scrollX` を引いたチャート表示座標である。スクロール量を求めるときは日付や棒の左端を内容座標に直してから `scrollX` を計算する。印の棒位置と MCP の `visible` は `Timeline` が持つ `liveAnchors`（ドラッグ中のプレビューを含む）を ref で `App` と MCP 読み取りへ渡す。計画が表示文言を解析しないと書いたときは、札と名前と場所をブロックのフィールドにし、コピー用の全文は今の文字列のままにする。

schedule-talk の reference（`consultation-flow.md` など）を足すときは、`docs/development.md` の MSIX 必須一覧と `packaging/msix/build-msix.ps1` の `$requiredSkillFiles` を同じ変更で揃える。
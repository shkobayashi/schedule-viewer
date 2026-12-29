# 仕様単位と機能試験（FT）の対応

自動生成。手で編集しない。再生成 `npm run generate:feature-ft-map`、検査 `npm run check:feature-ft-map`。SSOT は `// spec:` と [spec-units.json](spec-units.json)。外部仕様 [docs/external-spec.md](../../../../docs/external-spec.md)、手順 [testing.md](testing.md)。

## 定量

catalog と走査した試験から数える。

| 指標 | 件数 |
| --- | ---: |
| 仕様単位の件数 | 11 |
| 主 FT がある件数 | 10 |
| 回帰ピン候補の件数 | 0 |
| `feature-tests/regression/` の試験本数 | 0 |

## 単位 ID と主 FT の照会

| 単位 ID | 要約 | 主 FT |
| --- | --- | --- |
| VIEW-02-BAR-X | 開始 2026-04-02 の未選択棒のグループ x は 10 である。 | `src/features/bar/components/TimelineTaskBar.dom#places the unselected bar group at x 10 for a task starting 2026-04-02` |
| VIEW-02-BAR-WIDTH | 開始 2026-04-02、終了 2026-04-04 の本体幅は 30 である。 | `src/features/bar/components/TimelineTaskBar.dom#sets the body rect width to 30 for 2026-04-02 through 2026-04-04` |
| VIEW-02-PROGRESS-WIDTH | 進捗 40 のとき、幅 30 の棒の進捗塗り幅は 12 である。 | `src/features/bar/components/TimelineTaskBar.dom#fills progress 40 as width 12 on a 30px bar` |
| VIEW-02-LABEL-SHORT | 日表示の棒は、Text を 1 つ、x 34 に出す。 | `src/features/bar/components/TimelineTaskBar.dom#draws one outside label Text at x 34 when the day-tier bar is 30px wide` |
| VIEW-02-LABEL-LONG | dragWidth 80 のとき、Text を 2 つ出し、1 つ目は x 6、2 つ目は x 84 である。 | `src/features/bar/components/TimelineTaskBar.dom#draws an inside label Text at x 6 and an outside assignee Text at x 84 when dragWidth is 80` |
| VIEW-02-OVERLAY-RECT | 取っ手が 2 つある選択オーバーレイは、開始 2026-04-02 でグループ x 10、最初の Rect の幅 30 である。 | `src/features/bar/components/TimelineResizeHandles.dom#places the overlay group at x 10 and the hidden background at width 30 after two handles are present` |
| VIEW-02-CLIP-TO-DATE | 幅 15 の棒を 2026-04-02 で切ると x 10・幅 5、幅 25 の棒を 2026-04-03 で切ると x 20・幅 5 になり、y と高さは残る。 | `taskBarLayout.test.ts#clips a 15px bar to the remainder of 2026-04-02 starting at x 10`；`taskBarLayout.test.ts#clips a 25px bar to the remainder of 2026-04-03 starting at x 20` |
| VIEW-08-PREVIEW-TOUCHED | 先行 a を start 2026-09-06 / end 2026-09-10 にすると false、start 2026-09-07 / end 2026-09-11 にすると true。触っていない c のプレビューでは、元が broken true の線は true のまま。元が broken false の線でプレビューが null なら false。 | `dragDates.test.ts#recolors only the link touched by the dragged task` |
| VIEW-08-PREVIEW-SUCCESSOR | 後続 b を start 2026-09-05 / end 2026-09-07 にすると false、start 2026-09-04 / end 2026-09-06 にすると true。 | `dragDates.test.ts#uses the successor start when that task is dragged` |
| VIEW-08-PREVIEW-OVERRIDE | 上書き地図に a と b が入っているとき、元が broken false の線を true と判定する。 | `dragDates.test.ts#recolors when either endpoint is in the override map` |
| VIEW-02-STATUS-COLORS | 行「進行中（青）」の棒は進行中の地色と進捗塗りがあり、進捗塗りは進行中の塗り色である。行「完了（緑）」の地色は完了の地色、行「未着手（灰）」の地色は未着手の地色である。 | — |


## 主 FT が無い単位

| 単位 ID | 理由 |
| --- | --- |
| VIEW-02-STATUS-COLORS | 主 FT なし。e2e/browser-regression/specs/view-appearance.spec.ts#fills in-progress bars with a darker progress segment, done in green, and not-started in gray が、行「進行中（青）」の地色と進捗塗りの有無と進捗塗りの色、行「完了（緑）」の地色、行「未着手（灰）」の地色を見る。棒の DOM 試験は地色を見ていない。 |

## 回帰試験

`feature-tests/regression/` の試験。ファイルごとに本数のみ（試験名は載せない）。

| ファイル | 試験本数 |
| --- | ---: |

合計 0 本

## 回帰ピン候補

回帰ピン候補の単位 ID（件数は定量表と一致。試験本数とは別）。


# 仕様単位と機能試験（FT）の対応

自動生成。手で編集しない。再生成 `npm run generate:feature-ft-map`、検査 `npm run check:feature-ft-map`。SSOT は `// spec:` と [spec-units.json](spec-units.json)。外部仕様 [docs/external-spec.md](../../../../docs/external-spec.md)、手順 [testing.md](testing.md)。

## 定量

catalog と走査した試験から数える。

| 指標 | 件数 |
| --- | ---: |
| 仕様単位の件数 | 15 |
| 主 FT がある件数 | 15 |
| 回帰ピン候補の件数 | 0 |
| `feature-tests/regression/` の試験本数 | 0 |

## 単位 ID と主 FT の照会

| 単位 ID | 要約 | 主 FT |
| --- | --- | --- |
| VIEW-03-EMPTY-SPANS-NULL | 子の期間が0件のとき、`summarizeSpans` は null を返す。 | `summary.test.ts#returns null when there are no child spans` |
| VIEW-03-MERGE-NEXT-DAY | 前の終了日の翌日に始まる期間は、開始 2026-01-01、終了 2026-01-02、covered 1件にまとめる。 | `summary.test.ts#merges spans that start the day after the previous end` |
| VIEW-03-SINGLE-DAY-SPAN | 開始も終了も 2026-01-01 の1日は、covered 1件のまま残す。 | `summary.test.ts#keeps a single day as one span` |
| VIEW-03-MERGE-OVERLAP | 2026-01-01〜2026-01-05 と 2026-01-03〜2026-01-04 が重なるとき、covered は 2026-01-01〜2026-01-05 の1件である。 | `summary.test.ts#merges overlapping spans` |
| VIEW-03-ONE-DAY-GAP | 2026-01-01 の1日と 2026-01-03 の1日のあいだに1日空くとき、covered は2件のままである。 | `summary.test.ts#leaves a one-day gap between spans` |
| VIEW-03-SINGLE-DAY-WIDTH | 開始も終了も 2026-01-01、1日 10px のとき、`summaryBarWidthPx` は x 0、幅 10 を返す。 | `summary.test.ts#draws a single-day summary through the exclusive end` |
| VIEW-03-COVERED-WIDTH | 1日 10px のとき、`coveredSpanWidthPx` は 2026-01-01 の1日で 10、2026-01-03〜2026-01-04 の2日で 20 を返す。 | `summary.test.ts#returns 10 for a single covered day`；`summary.test.ts#returns 20 for two covered days` |
| VIEW-03-HEIGHT-AND-CAP | 棒の高さ 16 のとき親バーの高さは 6、棒の高さ 4 のとき親バーの高さは 3、高さ 6 の角は 5 である。 | `summary.test.ts#keeps a minimum height and scales with bar height` |
| VIEW-03-SPLIT-LAYOUT | 開始 2026-01-01、終了 2026-01-04、covered が 2026-01-01 と 2026-01-03〜2026-01-04、y 10、行高 32、棒の高さ 16、1日 10px のとき、配置は x 0、幅 40、高さ 6、barY 23、角 5、塗りは x 0 幅 10 と x 20 幅 20、すき間は x 0 幅 20 が1件である。 | `summary.test.ts#places covered rects and one gap for a split summary span` |
| VIEW-03-CONTINUOUS-LAYOUT | 開始 2026-01-01、終了 2026-01-02、covered がつながった1件、同じ y・行高・棒の高さ・1日幅のとき、配置は x 0、幅 20、高さ 6、barY 23、角 5、塗りは x 0 幅 20 が1件、すき間は0件である。 | `summary.test.ts#leaves no gap when covered spans are continuous` |
| VIEW-03-HTML-SPLIT-SVG | 同じ分割期間の HTML / SVG は、塗り Rect が x 0 幅 10 と x 20 幅 20、点線が x1 0 x2 20 の dash 4 3、角が左 0,29 5,34 0,34 と右 40,29 35,34 40,34 である。 | `htmlSummaryBar.test.ts#draws covered rects one gap line and both caps` |
| EXPORT-05-SUMMARY-SPLIT | Excel の分割親バーは図形 2、高さ `EXCEL_SUMMARY_BAR_HEIGHT_PX`、点線幅 192 と 240、角 2、右の角の xOffsetPx 43、sizePx 5 である。 | `excelSummaryBar.test.ts#splits covered spans and adds gap lines between them` |
| EXPORT-05-SUMMARY-LIGHT-COLORS | Excel の親バーは塗り `8A94A6`、点線 `D5DBE3` である。 | `excelSummaryBar.test.ts#uses light summary colors` |
| VIEW-03-DRAW-SPLIT | 分割した親バーはグループ x 0、塗り Rect が2つで幅 10 と 20、Line が3つ、そのうち dash `[4, 3]` が1つ、グループ自身とその中はドラッグできない。 | `src/features/summary-bar/components/TimelineSummaryBar.dom#draws two covered rects one dashed gap and two caps for a split summary` |
| VIEW-03-DRAW-CONTINUOUS | つながった親バーはグループ x 0、塗り Rect が1つで幅 20、Line が2つ、dash は無い。 | `src/features/summary-bar/components/TimelineSummaryBar.dom#draws one covered rect and two caps without a dashed gap when spans are continuous` |

## 回帰試験

`feature-tests/regression/` の試験。ファイルごとに本数のみ（試験名は載せない）。

| ファイル | 試験本数 |
| --- | ---: |

合計 0 本

## 回帰ピン候補

回帰ピン候補の単位 ID（件数は定量表と一致。試験本数とは別）。


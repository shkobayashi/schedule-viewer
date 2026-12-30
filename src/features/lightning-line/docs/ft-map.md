# 仕様単位と機能試験（FT）の対応

自動生成。手で編集しない。再生成 `npm run generate:feature-ft-map`、検査 `npm run check:feature-ft-map`。SSOT は `// spec:` と [spec-units.json](spec-units.json)。外部仕様 [docs/external-spec.md](../../../../docs/external-spec.md)、手順 [testing.md](testing.md)。

## 定量

catalog と走査した試験から数える。

| 指標 | 件数 |
| --- | ---: |
| 仕様単位の件数 | 22 |
| 主 FT がある件数 | 22 |
| 回帰ピン候補の件数 | 0 |
| `feature-tests/regression/` の試験本数 | 0 |

## 単位 ID と主 FT の照会

| 単位 ID | 要約 | 主 FT |
| --- | --- | --- |
| VIEW-07-FOLD-ROLE-PERIOD | 扱いと三つの期間（開始前・期間中・終了後）で、イナズマ線の折れ位置が仕様表どおりである。 | `lightningDate.test.ts#folds by role and period` |
| VIEW-07-UNKNOWN-TODAY | 状態一覧に無い id のタスクは、どの期間でも今日に折れる。 | `lightningDate.test.ts#keeps unknown ids at today in every period` |
| VIEW-07-IGNORE-PROGRESS | 進捗率は折れ位置に影響しない。 | `lightningDate.test.ts#ignores progress` |
| VIEW-07-FUTURE-START | 着手済みで開始日が未来のタスクは、開始日に折れる。 | `lightningDate.test.ts#folds started tasks with a future start to the start date` |
| VIEW-07-END-TODAY | 終了日が今日のとき、折れ位置が終了日を超えない。 | `lightningDate.test.ts#does not place lightning past end when end is today` |
| VIEW-07-POLY-START-END | 座標列は今日の x で先頭が本体上端、末尾が本体下端である。 | `lightningPolyline.test.ts#starts and ends on today x at top and body bottom` |
| VIEW-07-VIEWPORT-Y | scrollY 8・行の content y 20・rowHeight 24 のとき、折れ点の画面 y は 24 である。 | `lightningPolyline.test.ts#keeps viewport y equal to content y minus scroll plus half row height` |
| VIEW-07-POLY-NOT-STARTED-X | 期間中の未着手行は開始日の x へ折れ、座標列は `[10, 0, 0, 32, 10, 200]` である。 | `lightningPolyline.test.ts#folds not-started in-period row to start date x` |
| VIEW-07-POLY-GROUP-TODAY | 見出し（グループ）行の折れは今日の x のままである。 | `lightningPolyline.test.ts#keeps group row on today x` |
| VIEW-07-POLY-SKIP-TRIAL | 画面の座標列は説明用試し行を飛ばす。 | `lightningPolyline.test.ts#skips explanation trial rows on screen` |
| VIEW-07-HTML-EMPTY | contentHeight が正でないとき HTML は空文字である。 | `htmlLightning.test.ts#returns empty when content height is not positive` |
| VIEW-07-HTML-Y | bodyTop 40・行 y 20・rowHeight 24 のとき、折れ点の y は 72 である。 | `htmlLightning.test.ts#places row fold at bodyTop plus row y plus half row height` |
| VIEW-07-HTML-TRIAL | HTML の座標列は説明用試し行を含む。 | `htmlLightning.test.ts#includes explanation trial rows` |
| VIEW-07-HTML-NOT-STARTED-X | 期間中の未着手行の HTML 折れは開始日の x を使う。 | `htmlLightning.test.ts#uses start date x for html fold of not-started in-period row` |
| VIEW-07-HTML-STROKE | HTML polyline の stroke は `#E07B20`、太さ 1.5、不透明度 0.55 である。 | `htmlLightning.test.ts#draws html polyline with lightning stroke width and opacity` |
| EXPORT-05-LIGHTNING-OFF | イナズマ線がオフのとき Excel の今日線は null である。 | `excelLightning.test.ts#returns null when the lightning line is off` |
| EXPORT-05-LIGHTNING-OUTSIDE | 今日がタイムライン外のとき Excel の今日線は null である。 | `excelLightning.test.ts#returns null when today is outside the timeline` |
| EXPORT-05-LIGHTNING-NO-ROWS | 本体行が無いとき Excel の今日線は null である。 | `excelLightning.test.ts#returns null when there are no body rows` |
| EXPORT-05-LIGHTNING-TODAY-COL | 今日の列にイナズマ色（strokeRgb `E07B20`）の縦線を置く。 | `excelLightning.test.ts#places today line on the today column with lightning color` |
| EXPORT-05-LIGHTNING-HEIGHT | 縦線の高さは本体行数と行高だけで決まる。 | `excelLightning.test.ts#scales height with body row count and row height only` |
| VIEW-07-DRAW-LINE | Konva の Line に橙色・太さ 1.5・不透明度 0.55・座標列が載る。 | `src/features/lightning-line/components/TimelineLightningLine.dom#draws lightning line with stroke width opacity and points` |
| VIEW-07-HIDE-LINE | 同じ座標列で一度表示したあと非表示にすると Line が無くなる。 | `src/features/lightning-line/components/TimelineLightningLine.dom#hides lightning line after showing it with the same points` |

## 回帰試験

`feature-tests/regression/` の試験。ファイルごとに本数のみ（試験名は載せない）。

| ファイル | 試験本数 |
| --- | ---: |

合計 0 本

## 回帰ピン候補

回帰ピン候補の単位 ID（件数は定量表と一致。試験本数とは別）。


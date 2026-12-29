# 仕様単位と機能試験（FT）の対応

自動生成。手で編集しない。再生成 `npm run generate:feature-ft-map`、検査 `npm run check:feature-ft-map`。SSOT は `// spec:` と [spec-units.json](spec-units.json)。外部仕様 [docs/external-spec.md](../../../../docs/external-spec.md)、手順 [testing.md](testing.md)。

## 定量

catalog と走査した試験から数える。

| 指標 | 件数 |
| --- | ---: |
| 仕様単位の件数 | 3 |
| 主 FT がある件数 | 3 |
| 回帰ピン候補の件数 | 0 |
| `feature-tests/regression/` の試験本数 | 0 |

## 単位 ID と主 FT の照会

| 単位 ID | 要約 | 主 FT |
| --- | --- | --- |
| NAV-05-TRUNCATED-TITLE | タスク「調査」の名前で、clientWidth 40・scrollWidth 20 のとき title は無く、clientWidth 40・scrollWidth 80 のとき title は「調査」である。 | `src/features/sidebar/components/Sidebar.chrome.dom#sets truncated name title only when the label overflows` |
| VIEW-01-SIDEBAR-GUIDE-DRAW | カテゴリ「設計」の縦線は `--guide-step` 5 と stem の guideIndex 0 である。グループ「上流」は full の guideIndex 0、stem の guideIndex 1、elbow がある。最後のタスク「実装」は half の guideIndex 0 と 1、elbow がある。 | `src/features/sidebar/components/Sidebar.dom#draws hierarchy guide lines for category group and last task` |
| SET-01-SIDEBAR-EXTRA-COLUMNS | 追加列オフでは `.sidebar-col.start` が無く、全部オンのあとタスク「調査」は開始 `04/02`、終了 `04/04`、日数 `3日`、進捗 `25%`、ステータス `進行中` である。タスク「実装」の進捗は `70%` である。 | `src/features/sidebar/components/Sidebar.dom#shows extra columns as 04/02, 04/04, 3日, 25%` |

## 回帰試験

`feature-tests/regression/` の試験。ファイルごとに本数のみ（試験名は載せない）。

| ファイル | 試験本数 |
| --- | ---: |

合計 0 本

## 回帰ピン候補

回帰ピン候補の単位 ID（件数は定量表と一致。試験本数とは別）。


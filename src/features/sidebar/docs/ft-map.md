# 仕様単位と機能試験（FT）の対応

自動生成。手で編集しない。再生成 `npm run generate:feature-ft-map`、検査 `npm run check:feature-ft-map`。SSOT は `// spec:` と [spec-units.json](spec-units.json)。外部仕様 [docs/external-spec.md](../../../../docs/external-spec.md)、手順 [testing.md](testing.md)。

## 定量

catalog と走査した試験から数える。

| 指標 | 件数 |
| --- | ---: |
| 仕様単位の件数 | 13 |
| 主 FT がある件数 | 13 |
| 回帰ピン候補の件数 | 0 |
| `feature-tests/regression/` の試験本数 | 0 |

## 単位 ID と主 FT の照会

| 単位 ID | 要約 | 主 FT |
| --- | --- | --- |
| NAV-05-TRUNCATED-TITLE | タスク「調査」の名前で、clientWidth 40・scrollWidth 20 のとき title は無く、clientWidth 40・scrollWidth 80 のとき title は「調査」である。 | `src/features/sidebar/components/Sidebar.chrome.dom#sets truncated name title only when the label overflows` |
| VIEW-01-SIDEBAR-GUIDE-DRAW | カテゴリ「設計」の縦線は `--guide-step` 5 と stem の guideIndex 0 である。グループ「上流」は full の guideIndex 0、stem の guideIndex 1、elbow がある。最後のタスク「実装」は half の guideIndex 0 と 1、elbow がある。 | `src/features/sidebar/components/Sidebar.dom#draws hierarchy guide lines for category group and last task` |
| SET-01-SIDEBAR-EXTRA-COLUMNS | 追加列オフでは `.sidebar-col.start` が無く、全部オンのあとタスク「調査」は開始 `04/02`、終了 `04/04`、日数 `3日`、進捗 `25%`、ステータス `進行中` である。タスク「実装」の進捗は `70%` である。 | `src/features/sidebar/components/Sidebar.dom#shows extra columns as 04/02, 04/04, 3日, 25%` |
| VIEW-03-SIDEBAR-ROLLUP-DRAW | カテゴリ「設計」の進捗は `60%`、グループ「上流」は `40%`、見出し「見出し」は `15%` である。カテゴリの進捗を null にしたときは、同じ準備で先に `60%` が出ていることを見てから消え、グループの `40%` は残る。 | `src/features/sidebar/components/Sidebar.dom#shows category grip collapse triangle name and rollup 60%`；`src/features/sidebar/components/Sidebar.dom#shows group grip collapse triangle name and rollup 40%`；`src/features/sidebar/components/Sidebar.dom#shows outline heading grip collapse triangle name and rollup 15%`；`src/features/sidebar/components/Sidebar.dom#hides rollup percent when rollupPercent is null` |
| VIEW-05-SIDEBAR-OVERDUE-DRAW | 今日が `2026-04-05` のとき、終了 `2026-04-04` のタスク「調査」の名前には `overdue` が付き、終了 `2026-04-05` のタスク「実装」には付かない。 | `src/features/sidebar/components/Sidebar.dom#marks overdue task name and leaves a task ending today unmarked` |
| VIEW-06-SIDEBAR-OVERRUN-DRAW | マイルストン日付 `2026-04-03` のとき、終了 `2026-04-04` のタスク「調査」には「超過」があり、終了 `2026-04-03` では無い。 | `src/features/sidebar/components/Sidebar.dom#shows milestone exceed mark only when task end is after the milestone` |
| VIEW-10-SIDEBAR-ASSIGNEE-DRAW | 担当の無いタスク「調査」には「未割当」が出る。担当列の文字数は、見出しと未割当と「佐藤花子」の混在で 4、未割当だけなら 3、不明担当を足すと 8 である。 | `src/features/sidebar/components/Sidebar.dom#shows unassigned badge on a task with no assignee`；`columnChars.test.ts#counts assignee chars from mixed task labels and ignores heading rows`；`columnChars.test.ts#caps assignee chars when a mixed list includes a long unknown label` |
| VIEW-11-SIDEBAR-NOTE-BUTTON | ノートが無いタスク「調査」のボタンは「ノートを追加」で class `empty` である。ノート「メモ」があるときは「ノートを表示・編集」で class `has-note` である。そのボタンを押すと `onOpenTaskNote` が 1 回呼ばれ、引数は調査の id である。 | `src/features/sidebar/components/Sidebar.dom#shows empty and filled note buttons` |
| VIEW-13-SIDEBAR-STATUS-DRAW | ステータス列だけオンのとき、タスク「調査」に「進行中」が出る。status を `legacy` にすると札は `legacy`、aria-label は「一覧に無いステータス、legacy」である。ステータス列の文字数は、見出しと「進行中」と「レビュー中」の混在で 5、不明 id を足すと 8 である。 | `src/features/sidebar/components/Sidebar.dom#shows known status label and unknown status id badge`；`columnChars.test.ts#counts status chars from mixed known labels and ignores heading rows`；`columnChars.test.ts#caps status chars when a mixed list includes a long unknown id` |
| VIEW-16-SIDEBAR-EXPLAIN-MARK | 説明の印をタスク「調査」に付けると、その行に `sidebar-row--explanation-mark` と `sidebar-row--explanation-mark-change` が付き、タスク「実装」には付かない。 | `src/features/sidebar/components/Sidebar.dom#shows explanation mark class on the marked task row` |
| EDIT-22-SIDEBAR-TODO-COUNT | タスク「実装」に TODO が 2 件（完了 1）あるとき件数は `1/2` で、タスク「調査」には件数が出ない。 | `src/features/sidebar/components/Sidebar.dom#shows todo count 1/2 on a task with todos and hides it on 調査` |
| NAV-04-SIDEBAR-TRIANGLE-DRAW | カテゴリ「設計」の展開時はボタン「設計 を折りたたむ」の三角が `▼`、折りたたみではボタン「設計 を展開」の三角が `▶` である。グループ「上流」は「上流 を折りたたむ」の `▼`、見出し「見出し」は「見出し を折りたたむ」の `▼` である。 | `src/features/sidebar/components/Sidebar.dom#shows category grip collapse triangle name and rollup 60%`；`src/features/sidebar/components/Sidebar.dom#shows group grip collapse triangle name and rollup 40%`；`src/features/sidebar/components/Sidebar.dom#shows outline heading grip collapse triangle name and rollup 15%`；`src/features/sidebar/components/Sidebar.dom#shows collapsed category triangle and expand label` |
| NAV-01-SIDEBAR-VIRTUAL-DRAW | 行高 40、ビューポート高 80、`scrollY` 0 のとき、タスク A・B・C・D は出て E は出ず、行レイヤは `translateY(0px)` と高さ `200px` である。`scrollY` 120 のあと A は消え B は残り、行レイヤは `translateY(-120px)` である。`scrollY` 84 のときは `translateY(-84px)` である。見える行の切り出しは、行の y が 12 から 228、行高 36、`scrollY` 96、ビューポート高 72、隠す番号 4 のとき残る番号が 1・2・3・5、内容の高さが 264 である。別のケースでは、行の y が 16・40・64・88・112・136、行高 24、`scrollY` 72、ビューポート高 80、隠す番号 3 のとき残る番号が 1・2・4・5 である。 | `src/features/sidebar/components/Sidebar.chrome.dom#keeps rows inside the virtualization window`；`src/features/sidebar/components/Sidebar.chrome.dom#drops the first row after scrolling past the margin`；`src/features/sidebar/components/Sidebar.chrome.dom#translates the rows layer by scrollY in chart space`；`visibleRows.test.ts#keeps mixed rows inside the virtualization window and skips a hidden index`；`visibleRows.test.ts#returns content height from the last mixed row`；`visibleRows.test.ts#keeps evenly spaced rows in the window and skips hidden index 3` |

## 回帰試験

`feature-tests/regression/` の試験。ファイルごとに本数のみ（試験名は載せない）。

| ファイル | 試験本数 |
| --- | ---: |

合計 0 本

## 回帰ピン候補

回帰ピン候補の単位 ID（件数は定量表と一致。試験本数とは別）。


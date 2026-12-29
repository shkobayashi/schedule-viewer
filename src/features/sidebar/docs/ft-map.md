# 仕様単位と機能試験（FT）の対応

自動生成。手で編集しない。再生成 `npm run generate:feature-ft-map`、検査 `npm run check:feature-ft-map`。SSOT は `// spec:` と [spec-units.json](spec-units.json)。外部仕様 [docs/external-spec.md](../../../../docs/external-spec.md)、手順 [testing.md](testing.md)。

## 定量

catalog と走査した試験から数える。

| 指標 | 件数 |
| --- | ---: |
| 仕様単位の件数 | 18 |
| 主 FT がある件数 | 18 |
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
| NAV-06-SIDEBAR-WIDTH | 希望幅 260 の境界は `aria-valuenow` が `260` である。ArrowRight で `onSidebarWidthNudge` が `8` を受け取り、Ctrl 付きではもう一度は呼ばれず、ダブルクリックで `onSidebarWidthReset` が 1 回呼ばれる。`uiScale` 2・幅 260 で `clientX` 100 から 120 へ動かすと `onSidebarWidthChange` が 270 を受け取り、離すと `onSidebarWidthCommit` が 1 回呼ばれる。2px では change も commit も呼ばれない。hook では開始幅 248・`uiScale` 1.5 のとき `clientX` 140 から 164 へ動かすと `onChange` が 264 を受け取り、離すと `onCommit` が 1 回呼ばれる。ArrowLeft で `onNudge` が `-8` を受け取ったあと、meta 付きではもう一度は呼ばれない。button 0 で `dragging` が true、button 2 では false で `onChange` は呼ばれない。`uiScale` 0・開始幅 232 のとき `clientX` 90 から 114 へ動かすと `onChange` が 256 を受け取る。移動のあるドラッグのあと、pointer up と pointer cancel のどちらでも `onCommit` が一度呼ばれる。 | `src/features/sidebar/components/Sidebar.chrome.dom#nudges width by 8 on arrow keys and ignores ctrl+arrow`；`src/features/sidebar/components/Sidebar.chrome.dom#reports unscaled width after a drag longer than 2px`；`src/features/sidebar/hooks/useSidebarWidthResize.dom#applies uiScale when dragging the width handle`；`src/features/sidebar/hooks/useSidebarWidthResize.dom#nudges width on ArrowLeft but not with meta`；`src/features/sidebar/hooks/useSidebarWidthResize.dom#ignores non-primary button on pointer down`；`src/features/sidebar/hooks/useSidebarWidthResize.dom#treats uiScale 0 as scale 1 for drag delta`；`src/features/sidebar/hooks/useSidebarWidthResize.dom#commits on pointer up and on pointer cancel after a moved drag` |
| NAV-01-SIDEBAR-WHEEL | 一覧の内側 `(120, 180)` で `deltaY` 48 のホイールが `onWheelRows` を 1 回呼び、その呼び出しの `deltaY` は 48 である。外側 `clientX` 12 では再度呼ばれない。hook では一覧の内側 `(140, 176)` で `deltaY` 36 のホイールが `onWheelRows` を 1 回呼び、その呼び出しの `deltaY` は 36 である。そのあとヘッダ付近 `clientY` 60・下端 312・右端 268 では呼ばれない。左端 52 では呼ぶ。アンマウント後、同じ内側のホイールでは再度呼ばれない。 | `src/features/sidebar/components/Sidebar.chrome.dom#calls onWheelRows for a wheel inside the list and ignores a wheel outside`；`src/features/sidebar/hooks/useSidebarWheel.dom#calls onWheelRows for a wheel inside the list viewport`；`src/features/sidebar/hooks/useSidebarWheel.dom#ignores wheel in the header, on the bottom edge, and on the right edge`；`src/features/sidebar/hooks/useSidebarWheel.dom#calls onWheelRows for a wheel on the left edge of the sidebar`；`src/features/sidebar/hooks/useSidebarWheel.dom#does not call onWheelRows after unmount` |
| EDIT-15-SIDEBAR-GHOST-DRAW | 行高 40・`scrollY` 48 で、握りを動かす前はゴーストが無い。握りを 4px 動かすと `.sidebar-drag-ghost` の `top` は `84px`、高さは `40px`、文言に「調査」を含む。離すとゴーストは消える。 | `src/features/sidebar/components/Sidebar.chrome.dom#shows a task drag ghost after moving more than 3px` |
| EDIT-01-SIDEBAR-ROW-SELECT | タスク「実装」をクリックすると `onSelectTask` が 1 回呼ばれ、引数は実装の id と `shiftKey`・`metaKey`・`ctrlKey` が false である。同じ行の握りをクリックしても呼ばれない。 | `src/features/sidebar/components/Sidebar.dom#selects 実装 on row click and ignores the same row grip` |
| EDIT-13-SIDEBAR-HIERARCHY-DBLCLICK | カテゴリ「設計」をダブルクリックすると `onHierarchyDoubleClick` が 1 回呼ばれ、引数は `category` と設計の id である。タスク「実装」をダブルクリックしても呼ばれない。 | `src/features/sidebar/components/Sidebar.dom#opens rename on 設計 double click and ignores 実装 double click` |

## 回帰試験

`feature-tests/regression/` の試験。ファイルごとに本数のみ（試験名は載せない）。

| ファイル | 試験本数 |
| --- | ---: |

合計 0 本

## 回帰ピン候補

回帰ピン候補の単位 ID（件数は定量表と一致。試験本数とは別）。


# 仕様単位と機能試験（FT）の対応

自動生成。手で編集しない。再生成 `npm run generate:feature-ft-map`、検査 `npm run check:feature-ft-map`。SSOT は `// spec:` と [spec-units.json](spec-units.json)。外部仕様 [docs/external-spec.md](../../../../docs/external-spec.md)、手順 [testing.md](testing.md)。

## 定量

catalog と走査した試験から数える。

| 指標 | 件数 |
| --- | ---: |
| 仕様単位の件数 | 16 |
| 主 FT がある件数 | 14 |
| 回帰ピン候補の件数 | 0 |
| `feature-tests/regression/` の試験本数 | 0 |

## 単位 ID と主 FT の照会

| 単位 ID | 要約 | 主 FT |
| --- | --- | --- |
| VIEW-01-EMPTY-HIERARCHY | 絞り込みも系統も無いとき、タスク0件のグループと、配下のタスクがすべて0件のカテゴリも行に出す。 | `rows.test.ts#shows empty groups and categories when filters and lineage are clear` |
| VIEW-01-ROW-HEIGHT-DEFAULT | `computeVisibleRows` の既定行高は `LAYOUT_ROW_HEIGHT` で、行の y はその刻みになる。 | `rows.test.ts#uses LAYOUT_ROW_HEIGHT when rowHeight is omitted` |
| VIEW-03-ROLLUP-HIDDEN-TASKS | 検索で同じグループのタスクが隠れたとき、カテゴリとグループの進捗は隠れたタスクも含めて平均する。カテゴリを折りたたんだとき、カテゴリの進捗は配下タスクを含めて平均する。系統でタスクが隠れたとき、カテゴリの進捗は隠れたタスクも含めて平均する。 | `rows.test.ts#includes filtered-out tasks in category and group rollup`；`rows.test.ts#includes collapsed tasks in rollup`；`rows.test.ts#includes lineage-hidden tasks in rollup` |
| VIEW-03-PARENT-SUMMARY-VISIBLE | 検索で子の一部だけが見えているとき、カテゴリ行の親バー期間の終了日は、見えている子の終了日であり、隠れた子の終了日ではない。 | `rows.test.ts#keeps parent bar summary on visible tasks only` |
| VIEW-03-EMPTY-ROLLUP-NULL | タスクが無いカテゴリ行とグループ行には進捗を出さない。 | `rows.test.ts#sets rollupPercent null on empty hierarchy rows` |
| FILTER-09-HIDE-EMPTY | 検索で残ったタスクが無いグループとカテゴリは行から省く。系統で残ったタスクが無いグループとカテゴリも行から省く。 | `rows.test.ts#hides empty groups when a filter is set`；`rows.test.ts#hides empty groups when lineage is set` |
| NAV-04-HIDE-DESCENDANTS | カテゴリまたはグループの三角で折りたたむと、配下のタスク行を隠す。 | `RowCollapse.dom#hides descendant tasks when collapsing 計画 and shows 調査 again after expand`；`RowCollapse.dom#hides descendant tasks when collapsing 前半` |
| NAV-04-TRIANGLE-TOGGLE | カテゴリの三角を一度押すと配下のタスク行が隠れ、もう一度押すと戻る。 | `RowCollapse.dom#hides descendant tasks when collapsing 計画 and shows 調査 again after expand` |
| NAV-01-STICKY-CATEGORY-GROUP | 短い縦スクロールのあと、展開しているカテゴリ行とその最初のグループ行が固定段に残る。 | `src/features/row/hooks/useStickyRowLayout.test.ts#returns concrete sticky draws after a short scroll`；`stickyRows.test.ts#sticks the open category and its first group after a short scroll` |
| NAV-01-STICKY-SKIP-COLLAPSED | 折りたたんだカテゴリ、グループ、見出しは残さない。 | `stickyRows.test.ts#skips a collapsed group`；`stickyRows.test.ts#skips a collapsed category`；`stickyRows.test.ts#skips a collapsed hierarchy header` |
| NAV-01-STICKY-NONE-WHEN-FITS | 一覧より画面が高いときは残さない。 | `stickyRows.test.ts#sticks nothing when the viewport is taller than the content` |
| NAV-01-STICKY-OUTLINE-ANCESTORS | 深い階層のタスクまでスクロールしたとき、見ている枝の祖先見出しが固定段に残る。 | `stickyRows.test.ts#sticks all ancestor headers when scrolled into a deep task` |
| NAV-01-REVEAL-UNDER-STICKY | 階層の見本では、タスクを寄せる縦位置は、タスクの y から引いた値が固定段の clipTop と一致する。 | `stickyRows.test.ts#places a task just below the full sticky band` |
| NAV-01-SELECT-REVEAL | 選択では、見えている行は縦位置を変えず、下にはみ出した行は入るところまで動かす。 | `stickyRows.test.ts#keeps scroll when the task row is already visible`；`stickyRows.test.ts#scrolls down only until the row bottom fits` |
| VIEW-01-GUIDE-LINES | 5段ではタスクの深さに応じた祖先の縦線を出し、見出しを折りたたむと配下の行が消え、残った見出しの下へ続く stem は出ない。 | — |
| NAV-01-STICKY-HOST-CLIP | 前後の線、イナズマ線、残していない行のバーは固定段の下で切れ、固定段の上には描かない。固定中の行の握りからも並べ替えを始められる。 | — |


## 主 FT が無い単位

| 単位 ID | 理由 |
| --- | --- |
| VIEW-01-GUIDE-LINES | 既存: `src/model/hierarchyGuide.test.ts#gives a five-level task depth 4 ancestor lines` が5段の最後のタスクの深さと祖先線を見る。`src/model/hierarchyGuide.test.ts#drops stem when a header is collapsed` が見出しを折りたたんだあと残り1行で stem が出ないことを見る。ブラウザ回帰 `e2e/browser-regression/specs/hierarchy-guides.spec.ts#drops the stem under a collapsed five-level heading and rejoins it when expanded` が折りたたんだ見出しの stem が親行より下へ伸びないことを見る。手動 TC-HIER-04。`src/model/hierarchyGuide.test.ts#keeps parent guides when one task remains after filter` は、残ったタスクの深さとグループ行・カテゴリ行が残ることだけを見る。絞り込みで消えた枝の線と、系統で消えた枝の線は、自動試験では見ていない。 |
| NAV-01-STICKY-HOST-CLIP | Konva とホストの描画。既存: `src/features/row/model/stickyRows.test.ts#sticks the open category and its first group after a short scroll` が固定段の clipTop を見る。`src/model/chartHitTest.test.ts#misses tasks and links in the sticky band` が固定段より上の当たりを見ないことを見る。前後の線・イナズマ線・残していない行のバーが固定段の上に描かれないことと、固定中の行の握りから並べ替えを始めることは、自動試験では見ていない。 |

## 回帰試験

`feature-tests/regression/` の試験。ファイルごとに本数のみ（試験名は載せない）。

| ファイル | 試験本数 |
| --- | ---: |

合計 0 本

## 回帰ピン候補

回帰ピン候補の単位 ID（件数は定量表と一致。試験本数とは別）。


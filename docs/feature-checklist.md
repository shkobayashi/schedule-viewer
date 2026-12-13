# 機能チェックリスト

仕様を足すときに、今ある機能のどこへ影響するかを見る一覧である。挙動の条件は [外部仕様](external-spec.md) に書く。ここには、触れるかどうかを判断する行だけを置く。

## 使い方

仕様を書き始める前に、この一覧を上から見る。各行に、触れるか、触れないかだけを付ける。機能の行のあと、画面の外へ渡す範囲と、機能 ID が付いていないものも見る。

付けた印は、このファイルには書かない。計画には、触れる行の名前を残す。

触れる行は、右の機能 ID を外部仕様で開く。そこで、新しい仕様を書く。触れない行の条件は繰り返さない。

触れる行が複数あるときは、そのうち一つだけを変えたときに、ほかの行が今までどおり動くかを書く。迷った行は、触れる側にする。「表示モードとの交点」で触れた行については、計画がその行が関わる列との交差マスをすべて埋める（意図した「対象外」「未記載」以外を空にしない）。

機能 ID を増やすとき、行の境を変えるとき、利用者の操作の入口を増やすとき、画面の外へ渡す範囲を変えるときは、この一覧を同じ変更で直す。外部仕様の文面だけを直すときは、直さない。

今ある機能 ID は、それぞれ下の一覧の一行だけに入る。

## 一覧

各行の機能 ID は、[外部仕様の機能](external-spec.md#機能) の見出しである。まとまりごとに、触れるかを見る。

### ファイルとウィンドウ

スケジュールのファイルを開き、保存し、別のウィンドウと分け合う。

| 見るところ | 触れるときに見ること | 機能 ID |
| --- | --- | --- |
| 開く経路 | メニューから開く、ドロップ、最近使ったファイル、アイコンやショートカット、前回のファイルのどれが、新しい状態を残し、どれが捨てるか | `FILE-01`、`FILE-08`、`FILE-09`、`WIN-04`、`SYNC-03` |
| 設定ファイル | 設定ファイルを開いているウィンドウと、アプリの設定で、メンバー、ステータス、カレンダー、色の一覧、拡張項目のどれを読むか。新しいフォルダへ書き出すときに、どれを含めるか。いまのウィンドウの組み合わせを設定ファイルとして保存するときに、どれをコピーし、どれを相対パスで指すか | `FILE-10`、`FILE-11`、`FILE-12` |
| 保存と未保存 | 文書が変わるなら、未保存の印、保存、別名保存、閉じるときの確認、JSON の表示、差分の表示のどれに乗るか | `FILE-02`、`FILE-03`、`FILE-04`、`FILE-05`、`FILE-06`、`FILE-07` |
| 外からの書き換え | 編集の途中やダイアログを開いているあいだ、ディスク側の更新を止めるか、知らせるか。保存の直前にディスクが変わっていたときを含む | `SYNC-01`、`SYNC-02` |
| 別ウィンドウ | 同じスケジュール、メンバー、カレンダー、表示の設定を、もう一つのウィンドウが持つか。持っているなら、変更を知らせるか | `WIN-01`、`WIN-02` |

### チャートに出るもの

左の一覧と、右の時間軸に描くもの。

| 見るところ | 触れるときに見ること | 機能 ID |
| --- | --- | --- |
| 階層とバー | カテゴリ、グループ、タスクの行と、親バーと、タスクバーの期間や見た目が変わるか | `VIEW-01`、`VIEW-02`、`VIEW-03` |
| マイルストン | 帯の行、ひし形、対応マイルストン、超過、帯から下への線、追加と編集と削除が変わるか | `VIEW-04`、`VIEW-06`、`EDIT-07` |
| 期限、今日、確度、非稼働日 | 終了日、今日、確度が変わると、期限超過、イナズマ線、未確定の斜線と中空、非稼働日の塗りが動くか | `VIEW-05`、`VIEW-07`、`VIEW-09`、`VIEW-12` |
| タスク同士の線 | 前後の線と、前後ではない繋がりの円弧を、足す、外す、描く、辿るのうちどれが変わるか。前後と系統の絞り込みは、絞り込みの行で見る | `VIEW-08`、`VIEW-15`、`EDIT-05`、`EDIT-12`、`EDIT-23` |
| 左一覧の吹き出し | 行メニューから足す、編集、吹き出し右クリックで地・文字色、ドラッグ、幅、削除、元に戻す。スクロールで隠れた行では見えない。`speechBubbleContextMenu.test.tsx#speechBubbleMenu_offersFillAndTextColorInputs`（`src/components/`） | `EDIT-24` |
| 行に出る文字と地 | 担当の表示、ノートの印、一覧に無いステータスと担当と色と追加項目、色の一覧による行の地が変わるか。タスクバーとマイルストンの色は、ステータスのままか | `VIEW-10`、`VIEW-11`、`VIEW-13`、`VIEW-14` |

### 画面の移動と入口

見えている範囲を動かす操作と、操作を始める場所。

| 見るところ | 触れるときに見ること | 機能 ID |
| --- | --- | --- |
| スクロール、ズーム、全体表示 | 日付の範囲や行の高さが変わると、スクロールの収まり、日・週・月、全体表示が変わるか | `NAV-01`、`NAV-02`、`NAV-03` |
| 折りたたみと左の一覧 | 行を増やす、列を足す、名前のうしろへ表示を足すとき、折りたたみ、切れた名前、一覧の幅が変わるか。折りたたみを外へ渡すかは、画面の外へ渡す範囲を見る | `NAV-04`、`NAV-05`、`NAV-06` |
| 操作の入口 | 新しい操作を、ツールバー、右クリック、コマンドパレット、ショートカット、macOS のメニュー、操作の案内のどこから始めるか。始めない入口も書く。入口ごとの表示名は [操作の入口一覧](operation-entries.md) を見る。入口を増やす・変えるときは、同じ変更で `docs/operation-entries.md` も直す。UI と MCP・CLI の対称は [operation-entries.md](operation-entries.md) 冒頭のとおり | `NAV-07`、`NAV-08`、`EDIT-11` |

### 絞り込み

条件に合う行だけを残す。

| 見るところ | 触れるときに見ること | 機能 ID |
| --- | --- | --- |
| 絞り込みの条件 | 名前、ノート、担当、ステータス、期限、前後、マイルストン、帯の線、確度、タグ、追加項目のうち、新しい項目が条件になるか。今ある条件で、新しい行や線が隠れるか | `FILTER-01`、`FILTER-02`、`FILTER-03`、`FILTER-04`、`FILTER-05`、`FILTER-06`、`FILTER-07`、`FILTER-10`、`FILTER-11`、`FILTER-12`、`FILTER-13` |
| 系統と空のまとまり | 選んだタスクから辿る範囲に、新しい関係を含めるか。条件を重ねたとき、空のグループを省略する規則は今までどおりか | `FILTER-08`、`FILTER-09` |

### 編集

左の一覧とチャートの上で、スケジュールの中身を変える。

| 見るところ | 触れるときに見ること | 機能 ID |
| --- | --- | --- |
| 選択 | 1件と複数件で扱いが変わるか。選択が外れる条件は何か。詳細を開く当たりと、ドラッグだけの当たりを分けるか | `EDIT-01` |
| バーの移動と期間 | チャート上のドラッグで日付を変える。移動と期間変更のどちらが変わるか | `EDIT-02`、`EDIT-03` |
| 詳細パネル | フォームで直す項目が増えるか。開いたまま外から文書が変わったとき、入力中の内容を捨てるか。進捗が項目の件数と連動するなら、手で直す進捗と分けるか | `EDIT-04`、`EDIT-22` |
| 名前、ノート、階層の定義 | タスクのノート、カテゴリとグループの名前、スケジュールのタイトル、段の名前と意味と指示のどれを直すか | `EDIT-06`、`EDIT-13`、`EDIT-20`、`EDIT-21` |
| 追加、複製、削除 | タスク、カテゴリ、グループを足す、複製する、消すときに、前後、繋がり、対応マイルストンを外すか残すか。マイルストン自体はマイルストンの行で見る | `EDIT-08`、`EDIT-09`、`EDIT-14`、`EDIT-18`、`EDIT-19` |
| 並べ替え | タスク、グループ、カテゴリの順を変えるか。別の親へ移すか。絞り込み中の見た目と、保存する順は同じか | `EDIT-15`、`EDIT-16`、`EDIT-17` |
| 取り消しとやり直し | 文書の変更として履歴の1段に乗るか。折りたたみ、選択、絞り込み、スクロールのように、画面だけのものか | `EDIT-10` |

### 書き出し、設定、外への引き渡し

ファイルの外へ出すものと、アプリが覚えておく一覧。

| 見るところ | 触れるときに見ること | 機能 ID |
| --- | --- | --- |
| 書き出し | 見えている行と期間を、HTML、SVG、Excel のどれに含めるか。画面に足した線や列を、書き出しにも出すか | `EXPORT-01`、`EXPORT-02`、`EXPORT-03`、`EXPORT-04`、`EXPORT-05` |
| 設定の一覧 | 表示サイズ、配色、メンバー、稼働日、ステータス、色の一覧、拡張項目のどれに置くか。スケジュールのファイルに残すものと、アプリの設定に残すものを分けるか | `SET-01`、`SET-02`、`SET-03`、`SET-04`、`SET-08`、`SET-09`、`SET-10` |
| 版と、JSON を作るスキル | 自動更新、今の版の表示、JSON を作るスキルを置く場所が変わるか。画面の状態を渡す方法は次の行で見る | `SET-05`、`SET-06`、`SET-07` |
| 画面の状態を外へ渡す | 新しい状態を、MCP と read-screen が返すか。返さないままにするなら、その旨を仕様に書く。範囲は直下の表。置き換えを拒む条件を足すか | `MCP-01`、`MCP-02` |

### 画面の外へ渡す範囲

MCP と read-screen は、同じものを渡す。機能 ID は、上の表の「画面の状態を外へ渡す」にある。新しい状態は、この表の行に入るか、どの行にも入らないかを見る。入らないときは、渡すか渡さないかを仕様で決める。

| 見るところ | 今 | 触れるときに見ること |
| --- | --- | --- |
| 開いているウィンドウ | 渡す | `open_windows` が、内部ラベル、ファイル名、親フォルダ名、前面かどうかを返す。絶対パスは返さない |
| 文書の差分 | 渡す | `schedule_diff` が画面とファイルの差、`baseline_diffs` が起点・画面・ファイルの分類を返す。吹き出しの追加・変更・削除行には `id:` を載せる。吹き出しの `fill` と `textColor` が変わったときは `変更 吹き出し` に載せる。`bubbleScheduleDiff.test.ts#bubbleScheduleDiff_listsFillWhenChanged`。`bold` と `fontSize` が変わったときも同様。`bubbleScheduleDiff.test.ts#bubbleScheduleDiff_listsBoldAndFontSizeWhenChanged`。絞り込み、折りたたみ、ズーム、スクロール、系統、選択は差分に入らない |
| 選択したタスク | 渡す | `selected_task` は選択が1件のときだけ返す。`selected_tasks` は件数を問わない。マイルストンは含めない。絞り込みの外でも、選択が残っていれば含める |
| 選択した吹き出し | 渡す | `selected_bubbles` は左一覧で選ばれている吹き出しだけを返す。0件または1件。各要素に `collapsed`（畳み）を載せる。`fill`、`textColor`、`bold`、`fontSize` は文書にあるときだけ載せる。`screenContext.test.ts#selectedBubbles_includesFillWhenSet`、`screenContext.test.ts#selectedBubbles_includesBoldAndFontSizeWhenSet`。説明モードの半透明の印は含めない。行が見えなくても選択は返す。吹き出し全体を隠しているときは選択を外すので空の配列。`useScheduleFilters.bubblesHidden.test.ts#hideSpeechBubbles_selectedBubblesReadIsEmpty` |
| 吹き出しの全体非表示 | 渡す | 読み取り 3 つの `view.bubblesHidden` に常に真偽を載せる。`screenContext.test.ts#view_reportsBubblesHidden`。`current_schedule` には載らない。`screenContext.test.ts#current_schedule_rootOmitsBubblesHidden`。コマンドパレットと ☰ と macOS 表示メニュー、および `set_view` の `bubblesHidden` で切り替える |
| 絞り込みと系統で残るタスク | 渡す | `filtered_tasks` が、オンの条件と残るタスクを返す。系統はタスクを減らす。折りたたみではタスクを減らさない。帯の線のオフは条件に書くが、タスクは減らさない。系統で「繋がりも辿る」がオンのときだけ、条件に `includesConnections: true` を載せる |
| スケジュール全体 | 渡す | `current_schedule` が、保存する形の JSON を返す。ルートの `bubbles` 各要素に任意の `fill`、`textColor`、`bold`、`fontSize` を含められる。ディスクは読まない。繋がりはこの応答にあり、選択と絞り込みの応答には載せない |
| 読み取りに添える一覧 | 渡す | 選択と絞り込みの応答の先頭に、階層の名前と意味、ステータス（バーの色を含む）、色、メンバー、追加項目の定義を一度だけ載せる。続けて `view` に見方を載せる。スケジュール全体には定義と `view` を足さない |
| 折りたたみ | 渡す | 読み取り 3 つの `view.collapsed` に、畳んでいる行（kind、id、name）を載せる。折りたたみではタスクを減らさない |
| 見方の設定 | 渡す | 読み取り 3 つの `view` に、表示サイズ、行の密度、イナズマ線、左一覧の追加列、配色、稼働日カレンダーを載せる |
| 見えている位置と見た目 | 渡す | 読み取り 3 つの `view.visible` に、チャートに掛っている日付（`start`/`end`）と縦に見えている行（`kind`/`id`/`name`）を載せる。各タスクの `visibility` で、見えている・畳んで隠している・スクロールの外を分ける。同じ応答に `.main` の PNG を載せる。1 日の幅、ズーム、スクロール量、左一覧の幅は渡さない |
| マイルストンごとの点線 | 渡す | 読み取り 3 つの `view.milestoneGuideLines` に、縦の点線がオンのマイルストンだけを載せる。配列が空なら全部オフ。スケジュール JSON には保存しない。帯のグループの線のオフは、絞り込みの条件として返す |
| 確定前の入力と取り消しの履歴 | 渡さない | ダイアログや詳細パネルで確定する前の入力は返さない。取り消しの履歴の中身も返さない |
| 前面の文書の置き換え | 置き換える | `replace_schedule` は前面ウィンドウの文書だけを置き、ファイルには書かない。絞り込み、折りたたみ、吹き出しの畳み、ズーム、スクロール、系統は残す。選択は、新しい文書に同じタスクの id があれば残す。操作の途中と、衝突以外のダイアログが開いているあいだは拒む。衝突の確認だけが開いているときは置き換えられる。成功してタスクが2件以上変わったとき、LLM は `schedule-talk` の手順に従い `explain_view` と `explain_overlay` の両方で示し、チャットでも説明する |
| 吹き出しの畳み | 渡す | 読み取り 3 つの `view.collapsedBubbles` に、畳んでいる保存吹き出し（id と text）を載せる。行の `view.collapsed` とは別。`set_view` の `collapsedBubbleIds` で丸ごと置き換える。畳みは `current_schedule` に載らない |
| 見方の変更 | 操作する | `set_view` は前面の見方だけを変え、文書は未保存にしない。`lineage`、絞り込み、折りたたみ、`collapsedBubbleIds`、`bubblesHidden` に触れるときは説明（VIEW-16）を先に消す。`hiddenMilestoneIds` だけのときは説明を消さない。`useMcpActionExecutor.setView.test.ts#applySetView bubblesHidden clears explanation then sets flag` |
| 説明のための見え方 | 操作する | `explain_view` は前面に説明用のタスク id、マイルストン帯の行 id、星 id、行の折りたたみ、任意の `collapsedBubbleIds`（吹き出しの一時畳み）を掛け、`explain_overlay` は半透明と印（タスク、日付、星、帯の行、保存した吹き出しの `bubbleId`）と試しの計画（タスク変更と `milestoneChanges`）を重ねる。`apply_explanation_pattern` は選んだパターンを未保存の計画へ一度に入れ、内容が変わった成功では説明と試しの計画を消す。次回起動には残さない。読み取りでは `view.explanation` と `explanationOverlay` を見る |
| 計画の部分更新 | 操作する | `edit_plan` は前面の文書を未保存のまま変え、日付、担当、先行、並べ替え、タスク・グループ・カテゴリ・見出しの追加・削除、吹き出し（addBubble、updateBubble、deleteBubble。`fill`、`textColor`、`bold`、`fontSize` を含む）を受け付ける。成功時は差分テキストを返す。`mcpEditPlan.test.ts#updateBubble_fillNormalizesToLowercaseRrggbb`、`mcpEditPlan.test.ts#updateBubble_acceptsBoldAndFontSize`。成功してタスクが2件以上変わったとき、LLM は `schedule-talk` の手順に従い `explain_view` と `explain_overlay` の両方で示し、チャットでも説明する |
| ファイルと設定の書き込み | 操作する | `file_action`、`catalog_action`、`set_preferences` は結果の JSON だけでダイアログを開かない |
| 取り消し | 操作する | `history` は前面で 1 段だけ戻すか進める。見方と選択は戻らない |
| ウィンドウ | 操作する | `focus_window`、`open_new_window`、`close_window`、`minimize_window`。読み取りは前面を変えない |
| 操作の途中 | 拒否する | 新しい操作ツールは、衝突確認以外のダイアログも含め拒む。`discardInProgress: true` のときだけ途中を捨てて進む |

## 表示モードとの交点

EDIT-24 の保存した吹き出し、VIEW-16 の説明の印・半透明・試し、FILTER の絞り込み、NAV-04 の折りたたみ、EXPORT-01 の書き出しが、互いとどう交わるかの観点表である。列は「その見方・操作が掛かっている／人が変えた」ときに、行の対象がどうなるかを書く。マスは外部仕様の節を正とする。

| 行 \\ 列 | 説明モード（VIEW-16） | 絞り込み（FILTER） | 折りたたみ（NAV-04） | 吹き出し畳み | 吹き出しの全体非表示 | 書き出し（EXPORT-01） | ズーム2（表示サイズ・SET-01） | 読み取り PNG（MCP-01） | 取り消し（EDIT-10） | 別ウィンドウ（WIN-01） |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 取付点 | 取っ手と候補点は説明の印ではなく、ドラッグの前後も半径外の離しでは説明帯を消さず、半径内への付け替え確定だけが説明を消す（VIEW-16）。`Sidebar.bubbles.dom.test.tsx#retargetBubble_keepsExplanationBandDuringDrag`、`Sidebar.bubbles.dom.test.tsx#retargetBubble_dropOutsideRadiusKeepsExplanationBand`、`Sidebar.bubbles.dom.test.tsx#retargetBubble_clearsExplanationWhenCommitSucceeds`。透明当たり24×24（倍率2で48×48）・線当たり `stroke-width` 12（倍率2で24）。`SidebarBubbles.chrome.test.tsx#speechBubbleChrome_retargetHitIs24AtScale1And48AtScale2` | 絞り込みで `visibleRows` に無い行には東辺中央の候補を出さない。見える行の候補は東辺中央（EDIT-24）。`SidebarBubbles.chrome.test.tsx#speechBubbleChrome_retargetDrag_omitsCandidateForFilteredRow`、`SidebarBubbles.chrome.test.tsx#speechBubbleChrome_retargetDrag_placesCandidateAtEastEdgeMidpoint` | 行の折りたたみで `visibleRows` に無い行には候補を出さない。見える行の候補は東辺中央（EDIT-24）。`SidebarBubbles.chrome.test.tsx#speechBubbleChrome_retargetDrag_omitsCandidateForCollapsedRow`、`SidebarBubbles.chrome.test.tsx#speechBubbleChrome_retargetDrag_placesCandidateAtEastEdgeMidpoint` | 畳んだ「+」の取付点に取っ手を出し、引出し線の当たりは出さず透明の円当たりだけを出す。畳んだ「+」の取付点に取っ手を出し、座標は取付点に一致する。本文編集中と線を引くモードでは取っ手を出さない。`SidebarBubbles.chrome.test.tsx#speechBubbleChrome_showsRetargetHandleOnCollapsedMarker`、`SidebarBubbles.chrome.test.tsx#speechBubbleChrome_collapsedRetargetHandleAlignsWithAttachPoint`、`SidebarBubbles.chrome.test.tsx#speechBubbleChrome_hidesRetargetHandleWhileEditingText`、`SidebarBubbles.chrome.test.tsx#speechBubbleChrome_hidesRetargetHandleInLinkMode` | 非表示のとき取っ手も候補点も出さない。`SidebarBubbles.chrome.test.tsx#speechBubbleChrome_hidesHandleWhenBubblesHidden` | 引出し線の起点は `attach.side` と `attach.ratio` で決め、横はチャート左端（一覧列の右端）を原点とする（EXPORT-01）。取っ手と候補点は書き出さない。`exportHtml.test.ts#buildScheduleHtml_bubbleLeaderStartsAtAttachRatio`。取っ手と候補点の非出力は未記載 | 取っ手と候補の大きさ・吸着半径が `--s` に比例（SET-01）。`SidebarBubbles.chrome.test.tsx#speechBubbleChrome_retargetScalesHandleCandidateAndSnapRadiusAtUiScale2` | ドラッグ中の取っ手と候補点は読み取り PNG から除外（MCP-01）。ドラッグ中のプレビュー線も除外。`SidebarBubbles.chrome.test.tsx#speechBubbleChrome_retargetCandidatesOmittedFromMcpPngDuringDrag`、`ChartLinkBubbles.chrome.test.tsx#chartConnectionChrome_retargetPreview_omittedFromMcpPng` | 行への付け替えは 1 段（EDIT-10）。`retargetBubble_isOneUndoStep` | 未記載 |
| 吹き出し同士 | 親が隠れているとき子の `bubbleId` 印は出さない（VIEW-16）。`explainOverlayLayout.test.ts#buildExplanationOverlayGeometry_omitsChildMarkWhenParentCollapsed`。親の画面上の畳みに子が従うは未記載 | 親の行が `visibleRows` に無ければ子の DOM も描かない。`SidebarBubbles.chrome.test.tsx#speechBubbleChrome_childHiddenWhenParentRowFilteredOut` | 親の行が折りたたみで `visibleRows` に無ければ子の DOM も描かない。`SidebarBubbles.chrome.test.tsx#speechBubbleChrome_childHiddenWhenParentRowCollapsed` | 親を畳むと子の DOM を描かない。`current_schedule` の `bubbles` は 2 件のまま。`SidebarBubbles.chrome.test.tsx#speechBubbleChrome_childHiddenWhenParentCollapsed`、`Sidebar.bubbles.dom.test.tsx#bubbleOnBubble_collapseParent_hidesChildDom_keepsTwoBubblesInDocument`。親の本文は「親吹き出し」、子は dx 0・dy -12・本文「子吹き出し」。「吹き出しを畳む」のあと `.sidebar-bubble` は 1 件、「吹き出しを展開」で 2 件に戻り、子の style left 92・top 60 と dx 0・dy -12 が畳む前と同じ（`Sidebar.bubbles.dom.test.tsx#bubbleOnBubble_expandRestoresChildOffset`）。子「子吹き出し」を +40px・+30px ドラッグしたあと畳み→展開でも `.sidebar-bubble` は 2 件、子の style left 132・top 90 と dx 40・dy 18 がドラッグ直後と同じ（`Sidebar.bubbles.dom.test.tsx#bubbleOnBubble_expandKeepsDraggedChildOffset`） | 全体非表示のとき子の DOM も描かない。`SidebarBubbles.chrome.test.tsx#speechBubbleChrome_childHiddenWhenBubblesHidden` | 画面に出ていない子は HTML・SVG・Excel に含めない。見えている子の本文は含める。`exportHtml.test.ts#buildScheduleHtml_omitsChildBubbleWhenParentCollapsed`、`exportHtml.test.ts#buildScheduleHtml_bubbleOnBubbleChildVisibleInExport`、`exportExcel.test.ts#buildExcelExportPayload_omitsChildBubbleWhenParentCollapsed`、`exportExcel.test.ts#buildExcelExportPayload_bubbleOnBubbleChildVisibleInExport` | UI スケール 2 で描いた子吹き出し DOM 箱の `left` と `top` が、`layoutVisibleSidebarBubblePaints` の箱と小数 1 桁の `toBeCloseTo` で一致する（SET-01）。`SidebarBubbles.chrome.test.tsx#speechBubbleChrome_childBoxMatchesLayoutAtUiScale2`。取付点からのリテラルな画素での確認は未記載 | 出ている子の箱と引出し線が写る（MCP-01）。`SidebarBubbles.chrome.test.tsx#speechBubbleChrome_childBubbleBodyIncludedForMcpPng`。edit_plan の deleteBubble を解析して適用したとき、親・子・孫が消え、戻りの文書に bubbles が無い。`mcpEditPlan.test.ts#deleteBubble_withChildren_deletesWithoutAttached`、`mcpEditPlan.test.ts#deleteBubble_deleteRemovesDescendants`。attached が keep のとき解析が失敗し文書は変わらない。`mcpEditPlan.test.ts#deleteBubble_rejectsAttachedKeep` | 子がある吹き出しの削除は確認なしで子孫もまとめて消し、取り消し 1 段で戻る（EDIT-10）。`Sidebar.bubbles.dom.test.tsx#deleteBubble_withChildren_removesDescendantsWithoutDialog`、`Sidebar.bubbles.dom.test.tsx#deleteBubble_withChildren_undoRestoresAllInOneStep`。吹き出し四辺中点への確定は `onCommitBubbleRetarget` の引数で `ratio: 0.5`（EDIT-24）。`SidebarBubbles.chrome.test.tsx#speechBubbleChrome_bubbleMidpointCandidatesAtEdgeCenters`、`SidebarBubbles.chrome.test.tsx#speechBubbleChrome_retargetDropOnBubbleMidpointCommitsRatioHalf`。付け替え（中点への確定）が取り消し 1 段であることは未記載 | 未記載 |
| タスクバー | 棒吹き出しマウントで付け替えドラッグ中、プレビュー `x1` `y1` が client 4,4 で 4・4。本文「バー吹き出し」・`bubbles` 1件・取り消し無効・箱 `left` 364・`top` 50（`ChartBarBubbles.chrome.test.tsx#chartBarChrome_retargetPreview_followsPointerAtClient4`） | 絞り込み前は左一覧にタスク「設計」が見え、絞り込み後は見えなくなり `[data-chart-bar-bubble]` は0件で、画面の `current_schedule` の `bubbles` は1件のまま文言は「バー吹き出し」である（`ChartBarBubbles.chrome.test.tsx#chartBarChrome_hiddenWhenTaskFilteredOut`） | 折りたたみ前は左一覧にタスク「B」が見え、カテゴリ折りたたみ後は見えなくなり `[data-chart-bar-bubble]` は0件で、`current_schedule` の `bubbles` は1件のまま文言は「畳み行」である（`ChartBarBubbles.chrome.test.tsx#chartBarChrome_hiddenWhenTaskRowCollapsed`） | 畳み前は `[data-chart-bar-bubble]` が2件で画面本文に「子チャート」がある。畳み後は1件で本文に「子チャート」が無く残った要素の表示文字は「+」だけ、`current_schedule` の `bubbles` は2件のまま文言は「バー吹き出し」と「子チャート」である（`ChartBarBubbles.chrome.test.tsx#chartBarChrome_childHiddenWhenParentCollapsed`）。子は dx 4・dy -10・本文「子チャート」。Ctrl+Alt+←で親を畳み「吹き出しを展開」で2件に戻り、子の style left 438・top 40 と dx 4・dy -10 が畳む前と同じ（`ChartBarBubbles.chrome.test.tsx#chartBarChrome_childExpandRestoresOffset`）。子「子チャート」を +40px・+30px ドラッグしたあと Ctrl+Alt+← で畳み→「吹き出しを展開」でも `[data-chart-bar-bubble]` は 2 件、子の style left 478・top 70 と dx 44・dy 20 がドラッグ直後と同じ（`ChartBarBubbles.chrome.test.tsx#chartBarChrome_childExpandKeepsDraggedOffset`） | 吹き出し全体を隠すと棒吹き出し DOM は0件だが、`current_schedule` の `bubbles` は1件のまま文言は「バー吹き出し」である（`ChartBarBubbles.chrome.test.tsx#chartBarChrome_hiddenWhenBubblesHidden`） | 見えている子の文言が HTML と SVG にある（`exportHtml.test.ts#buildScheduleHtml_chartBarIncludesVisibleChild`）。親を畳んだとき HTML に隠れる棒の子の文言が無く取っ手 class も無い（`exportHtml.test.ts#buildScheduleHtml_chartBarOmitsHiddenChildAndHandle`）。親を畳んだとき Excel の図形文言が `["+"]` で隠れる棒 Excel 子の文言が無い（`exportExcel.test.ts#buildExcelExportPayload_chartBarOmitsHiddenChild`） | `ChartBarBubbles.chrome.test.tsx#chartBarChrome_boxAtLiteralPixelsWhenUiScale2` | 棒吹き出し本体（`.sidebar-bubble-body`）が MCP PNG に写る対象で、取っ手要素があり `shouldCaptureNodeForMcp` が取っ手に対して false を返す（`ChartBarBubbles.chrome.test.tsx#chartBarChrome_pngIncludesBoxExcludesHandle`） | 対象タスクのタスク削除で吹き出し0件、取り消し1回で文言「バー吹き出し」が1件戻る（`ChartBarBubbles.chrome.test.tsx#chartBarChrome_deleteTaskRemovesBubbleUndoRestores`）。選択前取っ手0件・選択後1件・幅10・高さ10は `ChartBarBubbles.chrome.test.tsx#chartBarChrome_showsRetargetHandleWhenSelected` | 未記載 |
| 前後の線吹き出し | 未記載 | 絞り込み前は `[data-chart-link-bubble]` が1件で、絞り込み後は0件で、`current_schedule` の `bubbles` は1件のまま文言は「前後線吹き出し」である（`ChartLinkBubbles.chrome.test.tsx#chartPredecessorChrome_hiddenWhenEndpointFilteredOut`） | 折りたたみ前は `[data-chart-link-bubble]` が1件で、カテゴリ折りたたみ後は0件で、`current_schedule` の `bubbles` は1件のまま文言は「畳み端点」である（`ChartLinkBubbles.chrome.test.tsx#chartPredecessorChrome_hiddenWhenEndpointRowCollapsed`） | 畳み前は `[data-chart-link-bubble]` が2件で画面本文に「子前後線」がある。畳み後は1件で本文に「子前後線」が無く残った要素の表示文字は「+」だけ、`current_schedule` の `bubbles` は2件のまま文言は「前後線吹き出し」と「子前後線」である（`ChartLinkBubbles.chrome.test.tsx#chartPredecessorChrome_childHiddenWhenParentCollapsed`） | 隠す前は `[data-chart-link-bubble]` が1件で、吹き出し全体を隠すと0件だが、`current_schedule` の `bubbles` に「前後線吹き出し」が残る（`ChartLinkBubbles.chrome.test.tsx#chartPredecessorChrome_hiddenWhenBubblesHidden`） | 見えている子の文言が HTML と SVG にある（`exportHtml.test.ts#buildScheduleHtml_chartPredecessorIncludesVisibleChild`）。親を畳んだとき HTML に隠れる子の文言が無く取っ手 class も無い（`exportHtml.test.ts#buildScheduleHtml_chartPredecessorOmitsHiddenChildAndHandle`）。親を畳んだとき Excel の図形文言が `["+"]` で隠れる子の文言が無い（`exportExcel.test.ts#buildExcelExportPayload_chartPredecessorOmitsHiddenChild`） | `ChartLinkBubbles.chrome.test.tsx#chartPredecessorChrome_boxAtLiteralPixelsWhenUiScale2` | 前後線吹き出し本体（`.sidebar-bubble-body`）が MCP PNG に写る対象で、取っ手要素があり `shouldCaptureNodeForMcp` が取っ手に対して false を返す（`ChartLinkBubbles.chrome.test.tsx#chartPredecessorChrome_pngIncludesBoxExcludesHandle`） | MCP の `edit_plan` で後続の `setPredecessors` を空にしたあと吹き出し0件・タスク「設計」「実装」は残り、`current_schedule` に「前後線吹き出し」は無く、取り消し1回で文言と吹き出し1件が戻る（`ChartLinkBubbles.chrome.test.tsx#chartPredecessorChrome_editPlanClearPredecessorsRemovesBubbleUndoRestores`）。選択前取っ手0件・選択後1件・幅10・高さ10は `ChartLinkBubbles.chrome.test.tsx#chartPredecessorChrome_showsRetargetHandleWhenSelected` | 未記載 |
| 繋がり吹き出し | 付け替えプレビューが client 4,4 で `x1` `y1` 4・4、193,101 で 187・101。箱 `left` 199・`top` 71。半径外離しで説明帯が残る（`ChartLinkBubbles.chrome.test.tsx#chartConnectionChrome_retargetPreview_followsPointerAndSnapsToCandidateCenter`、`ChartLinkBubbles.chrome.test.tsx#chartConnectionChrome_retargetPreview_dropOutsideKeepsExplanation`） | 隠す前に吹き出し1件・取っ手1件。検索「ZYX_NO_TASK_MATCHES」のあと吹き出し0件・取っ手0件・候補0件。`current_schedule` の `bubbles` は1件のまま文言「繋がり吹き出し」（`ChartLinkBubbles.chrome.test.tsx#chartConnectionChrome_hiddenWhenEndpointFilteredOut`） | 畳む前に吹き出し1件・取っ手1件。カテゴリを畳んだあと吹き出し0件・取っ手0件。文言「畳み繋がり」が1件残る（`ChartLinkBubbles.chrome.test.tsx#chartConnectionChrome_hiddenWhenEndpointRowCollapsed`） | 畳む前に吹き出し2件と本文「子繋がり」。畳んだあと1件で本文から「子繋がり」が消え、残った表示文字は「+」、取っ手1件（`ChartLinkBubbles.chrome.test.tsx#chartConnectionChrome_childHiddenWhenParentCollapsed`） | 隠す前に取っ手1件。隠したあと吹き出し0件・取っ手0件。文言「繋がり吹き出し」が残る（`ChartLinkBubbles.chrome.test.tsx#chartConnectionChrome_hiddenWhenBubblesHidden`） | 見えている子の文言が HTML と SVG にある（`exportHtml.test.ts#buildScheduleHtml_chartConnectionIncludesVisibleChild`）。親を畳んだとき HTML に隠れる子の文言が無く取っ手 class も無い（`exportHtml.test.ts#buildScheduleHtml_chartConnectionOmitsHiddenChildAndHandle`）。親を畳んだとき Excel の図形文言が `["+"]` で隠れる子の文言が無い（`exportExcel.test.ts#buildExcelExportPayload_chartConnectionOmitsHiddenChild`） | 倍率2で箱 `left` 154・`top` 48（`ChartLinkBubbles.chrome.test.tsx#chartConnectionChrome_boxAtLiteralPixelsWhenUiScale2`）。倍率2で箱 `left` 211・`top` 143、取っ手 `left` 177・`top` 193・幅20・高さ20（`ChartLinkBubbles.chrome.test.tsx#chartConnectionChrome_retargetScalesHandleAtUiScale2`） | 取っ手が1件あり、`shouldCaptureNodeForMcp` が取っ手に対して false を返す（`ChartLinkBubbles.chrome.test.tsx#chartConnectionChrome_pngIncludesBoxExcludesHandle`）。ドラッグ中の候補22件の MCP PNG 除外は未記載 | 端点「検証」削除前に吹き出し1件・文言「繋がり吹き出し」・箱 `left` 199・`top` 71。ダイアログ「タスク削除」に「残す」は無く、確定後0件、取り消し1回で同文言と199・71（`ChartLinkBubbles.chrome.test.tsx#chartConnectionChrome_deleteEndpointRemovesBubbleOneUndo`） | 未記載 |
| マイルストン吹き出し | 未記載 | 表示前に `[data-chart-milestone-bubble]` が1件以上ある。`hiddenMilestoneIds` 適用後は `[data-chart-milestone-bubble]` が0件で、`current_schedule` の `bubbles` は1件のまま文言は「マイルストン吹き出し」である（`ChartMilestoneBubbles.chrome.test.tsx#chartMilestoneChrome_hiddenWhenMilestoneDisplayOff`） | 折りたたみ前は左一覧にタスク「設計」が見え、カテゴリ折りたたみ後は見えなくなるが `[data-chart-milestone-bubble]` は1件のまま、`current_schedule` の `bubbles` は1件のまま文言は「マイルストン吹き出し」である（`ChartMilestoneBubbles.chrome.test.tsx#chartMilestoneChrome_staysWhenTaskRowCollapsed`） | 畳み前は `[data-chart-milestone-bubble]` が2件で画面本文に「子マイルストン」がある。畳み後は1件で本文に「子マイルストン」が無く残った要素の表示文字は「+」だけ、`current_schedule` の `bubbles` は2件のまま文言は「マイルストン吹き出し」と「子マイルストン」である（`ChartMilestoneBubbles.chrome.test.tsx#chartMilestoneChrome_childHiddenWhenParentCollapsed`） | 吹き出し全体を隠すと菱形吹き出し DOM は0件だが、`current_schedule` の `bubbles` は1件のまま文言は「マイルストン吹き出し」である（`ChartMilestoneBubbles.chrome.test.tsx#chartMilestoneChrome_hiddenWhenBubblesHidden`） | 見えている子の文言が HTML と SVG にある（`exportHtml.test.ts#buildScheduleHtml_chartMilestoneIncludesVisibleChild`）。親を畳んだとき HTML に隠れる菱形の子の文言が無く取っ手 class も無い（`exportHtml.test.ts#buildScheduleHtml_chartMilestoneOmitsHiddenChildAndHandle`）。親を畳んだとき Excel の図形文言が `["+"]` で隠れる菱形 Excel 子の文言が無い（`exportExcel.test.ts#buildExcelExportPayload_chartMilestoneOmitsHiddenChild`） | `ChartMilestoneBubbles.chrome.test.tsx#chartMilestoneChrome_boxAtLiteralPixelsWhenUiScale2` | 菱形吹き出し本体（`.sidebar-bubble-body`）が MCP PNG に写る対象で、取っ手要素があり `shouldCaptureNodeForMcp` が取っ手に対して false を返す（`ChartMilestoneBubbles.chrome.test.tsx#chartMilestoneChrome_pngIncludesBoxExcludesHandle`） | 削除前に文言「マイルストン吹き出し」が見える。菱形「リリース」を右クリックして「削除」を選ぶとダイアログ「マイルストン削除」が見え、その中の「残す」ボタンは0件。確定後「マイルストン吹き出し」は0件、取り消し1回で再び見える（`e2e/browser-regression/specs/milestone-links.spec.ts#deletes a milestone and its bubble in one undo`）。選択後の取っ手1件・幅10・高さ10（`ChartMilestoneBubbles.chrome.test.tsx#chartMilestoneChrome_showsRetargetHandleWhenSelected`） | 未記載 |
| 保存した吹き出し（EDIT-24） | 説明中は `explain_view` の `collapsedBubbleIds` で画面上の畳みだけを一時置き換え（人の `set_view` の畳みは `view.explanation.baseCollapsedBubbles`）。人が「−」「+」や ⌘⌥← / Ctrl+Alt+← で畳みを変える、または `set_view` で `collapsedBubbleIds` を渡すと、絞り込みや行の折りたたみを変えたときと同様に説明を先に消し、人の `collapsedBubbleIds` だけを変える（VIEW-16）。`useScheduleFilters.explainBubbleCollapse.test.ts#duringExplanation_whenOverrideShowsCollapsed_toggleClearsExplanationAndExpandsPersonSet`、`useScheduleFilters.explainBubbleCollapse.test.ts#duringExplanation_whenOverrideShowsExpanded_toggleClearsExplanationAndCollapsesPersonSet`、`useScheduleFilters.explainBubbleCollapse.test.ts#keyboardShortcutDuringExplanation_whenOnScreenExpanded_toggleClearsExplanationAndCollapsesPersonSet`、`useMcpActionExecutor.setView.test.ts#applySetView collapsedBubbleIds clears explanation then replaces person set`。保存した吹き出しの地・文字色・太字・サイズは説明中も描画に残り、説明枠の色は印のまま。`SidebarBubbles.chrome.test.tsx#speechBubbleChrome_appliesFillAndTextColor`、`SidebarBubbles.chrome.test.tsx#speechBubbleChrome_appliesBoldAndFontSizeDuringExplanation` | 対象行が `visibleRows` に無ければ描かない（ファイルは残る）（EDIT-24）。`layoutSidebarBubblePaint_returnsNullWhenTargetRowAbsentFromVisibleRows` | 畳んで `visibleRows` に無い行へは描かない（ファイルは残る）（EDIT-24）。`layoutSidebarBubblePaint_returnsNullWhenTargetRowAbsentFromVisibleRows` | 説明中に `toggleSpeechBubbleCollapsed` へ至る操作は、説明を消す前の画面上の畳み（一時畳みを含む）を見て、説明を消したあと人の `collapsedBubbleIds` を画面上と逆に足すか外す（押した見え方と一致）（VIEW-16）。畳んだ「+」は地と文字色だけを反映し、太字とサイズは効かない。`useScheduleFilters.explainBubbleCollapse.test.ts#duringExplanation_whenOverrideShowsCollapsed_toggleClearsExplanationAndExpandsPersonSet`、`useScheduleFilters.explainBubbleCollapse.test.ts#duringExplanation_whenOverrideShowsExpanded_toggleClearsExplanationAndCollapsesPersonSet`、`useScheduleFilters.explainBubbleCollapse.test.ts#keyboardShortcutDuringExplanation_whenOnScreenExpanded_toggleClearsExplanationAndCollapsesPersonSet`、`SidebarBubbles.chrome.test.tsx#speechBubbleChrome_collapsedMarkerUsesFillAndTextColor`、`SidebarBubbles.chrome.test.tsx#speechBubbleChrome_collapsedMarkerIgnoresBoldAndSize` | 非表示のとき本文も「+」も引出し線も出さない。`collapsedBubbleIds` は残し、再表示で畳みに従う。隠すとき選択を外す。足したあと表示に戻す。`useScheduleFilters.bubblesHidden.test.ts#hideSpeechBubbles_keepsCollapsedIds`、`useScheduleFilters.bubblesHidden.test.ts#hideSpeechBubbles_clearsSelection`、`Sidebar.bubbles.dom.test.tsx#shows the new bubble when addBubble arrives while bubbles are hidden`、`SidebarBubbles.chrome.test.tsx#speechBubbleChrome_drawsNothingWhenBubblesHidden`、`SidebarBubbles.chrome.test.tsx#speechBubbleChrome_showsSavedCollapseAfterBubblesShownAgain`。☰ の「吹き出しを表示」で `.sidebar-bubble` が 1 から 0、「説明を表示しています」が消え、取り消しが無効のまま。`Sidebar.bubbles.dom.test.tsx#hamburgerMenu_hidesSpeechBubblesAndClearsExplanation` | 見えている行に限り HTML・SVG・Excel で保存吹き出しを描く。`bubblesHidden` なら描かない。人の畳みだけを反映し、畳みは 18px の「+」と地・文字色のみ（引出し線なし）。説明の一時畳み・半透明・選択枠・幅グリップは使わない。本文サイズは表示サイズに追従しない。`exportHtml.test.ts#buildScheduleHtml_drawsBubbleTextFillAndLeader`、`exportHtml.test.ts#buildScheduleSvg_drawsTheSameBubble`、`exportHtml.test.ts#buildScheduleHtml_omitsBubbleWhenRowIsNotVisible`、`exportHtml.test.ts#buildScheduleHtml_omitsSpeechBubblesWhenHidden`、`exportHtml.test.ts#buildScheduleSvg_omitsSpeechBubblesWhenHidden`、`exportExcel.test.ts#buildExcelExportPayload_omitsSpeechBubblesWhenHidden`、`exportHtml.test.ts#buildScheduleHtml_collapsedBubbleIsPlusWithoutLeader`、`exportHtml.test.ts#buildScheduleHtml_bubbleFontIgnoresLabelScale`、`exportExcel.test.ts#buildExcelExportPayload_bubbleIsRoundedRectAtSavedOffset`、`exportHtml.test.ts#buildScheduleHtml_bubbleLeaderStartsAtAttachRatio` | 表示サイズ（`--s`）に合わせて本文の px サイズを描く（SET-01）。`SidebarBubbles.chrome.test.tsx#speechBubbleChrome_scalesFontSizeWithUiScale` | 説明用 DOM 以外は MCP PNG の filter で除外しない（MCP-01）。`captureMainForMcp.test.ts#shouldCaptureNodeForMcp_keepsNonExplanationNodesForPng`。非表示中は吹き出し DOM が無いので絵に写らない。`SidebarBubbles.chrome.test.tsx#speechBubbleChrome_drawsNothingWhenBubblesHidden` | 色・太字・サイズの変更は 1 段戻る（EDIT-10）。`speechBubbleStyle.test.ts#speechBubbleStyle_undoRestoresOmittedFill`、`src/components/speechBubbleContextMenu.test.tsx#speechBubbleMenu_undoRestoresPreviousFillAfterColorChange`、`src/components/speechBubbleContextMenu.test.tsx#speechBubbleMenu_undoRestoresBoldAndSizeAfterMenuChange`。全体非表示は履歴に載らない。`fileSaveFlow.bubblesHidden.dom.test.tsx#hideAndShowSpeechBubbles_leaveDocumentAndUndoUnchanged` | 未記載（固定するテストが無い） |
| 説明の印（VIEW-16 の `marks`） | `explain_view` が on、または半透明 `explain_overlay` が on のときだけ説明セッションが active（VIEW-16）。`explanationSessionActive_isTrueForExplainViewOrOverlay` | 未記載 | 未記載 | `bubbleId` 印は畳んだ吹き出しでは「+」の 18×18（× `--s`）正方形に付き、左端が行の東辺（基準点）に揃う（VIEW-16）。`explainOverlayLayout.test.ts#buildExplanationOverlayGeometry_bubbleMarkUsesCollapsedMarkerBox` | 非表示中は `bubbleId` 印の枠を描かない。切り替えは説明を先に消す。`explain_view` は `bubblesHidden` を変えない。`explainOverlayLayout.test.ts#buildExplanationOverlayGeometry_omitsBubbleMarkWhenBubblesHidden`、`useMcpActionExecutor.setView.test.ts#applySetView bubblesHidden clears explanation then sets flag`、`useMcpActionExecutor.bubblesHidden.explainView.test.ts#applyExplainView_leavesBubblesHiddenUnchangedAfterSetView` | 対象外（試し・説明・半透明は書き出さない） | `bubbleId` の枠は保存吹き出しの描画矩形と `--s` に合わせる（VIEW-16）。`buildExplanationOverlayGeometry_bubbleMarkMatchesLayoutSidebarBubblePaint_atScale2` | 説明用 DOM は MCP PNG から外す（MCP-01）。`captureMainForMcp.test.ts#omitExplanationOverlayFromCapture skips overlay nodes` | 対象外（説明は履歴に載らない） | 未記載（固定するテストが無い） |
| 絞り込み（FILTER） | 未記載 | 未記載 | 系統・絞り込みと独立。折りたたみはタスク件数を減らさない（NAV-04）。`screenContext.test.ts#lists collapsed category id and name while filtered_tasks keeps its tasks` | 対象外（吹き出しの畳みは絞り込み条件や `activeConditions` に入らない） | 対象外（絞り込み条件も `bubblesHidden` も変えない） | 対象外（絞り込み条件は差分に載らず、見えている行だけ書き出す） | 表示サイズを変えても `activeConditions` は変わらない（SET-01）。`screenContext.test.ts#activeConditions_unchangedWhenEffectiveUiScaleDiffers` | `activeConditions` は JSON に載る（MCP-01）。`screenContext.test.ts#includes hidden milestone marks in activeConditions` | 対象外（絞り込みは履歴に載らない） | 未記載（固定するテストが無い） |
| 折りたたみ（NAV-04） | `view.explanation.baseCollapsed` と人の `view.collapsed` を分けて読み取る（VIEW-16）。`screenContext.test.ts#includes view.explanation when explanation view is active` | 折りたたみはタスク件数を減らさない（読み取り）。`screenContext.test.ts#lists collapsed category id and name while filtered_tasks keeps its tasks` | `view.collapsed` に畳んだ行を載せ、タスク件数は減らさない（NAV-04）。`screenContext.test.ts#lists collapsed category id and name while filtered_tasks keeps its tasks` | 対象外（行の折りたたみは `view.collapsed`。吹き出しの畳みは `view.collapsedBubbles` で別） | 対象外（行の折りたたみは `bubblesHidden` を変えない） | 対象外（折りたたみ状態は差分に載らず、見えている行だけ書き出す） | 対象外（ズームは折りたたみ状態を変えない） | 対象外（PNG は見えている行だけ。隠れた行は `view.visible` の `collapsed` で分ける） | 対象外（折りたたみは履歴に載らない） | 未記載（固定するテストが無い） |
| 書き出し（EXPORT-01） | 対象外（説明は書き出さない） | 未記載 | 未記載 | 人の `collapsedBubbleIds` だけを反映し、畳みは 18px の「+」のみ（引出し線なし）。`exportHtml.test.ts#buildScheduleHtml_collapsedBubbleIsPlusWithoutLeader` | 非表示のとき吹き出しを書き出さない。`exportHtml.test.ts#buildScheduleHtml_omitsSpeechBubblesWhenHidden` | 未記載（固定するテストが無い） | `labelScale` を変えると HTML の組み立てが変わる（SET-01）。`exportHtml.test.ts#buildScheduleHtml_reflectsLabelScale`。吹き出し本文の px サイズは `labelScale` に追従しない。`exportHtml.test.ts#buildScheduleHtml_bubbleFontIgnoresLabelScale` | 対象外（PNG とは別経路） | 対象外（書き出し操作は undo 対象外。文書の変更は EDIT-10 で別） | 未記載（固定するテストが無い） |

## 機能 ID が付いていないもの

機能 ID は付いていない。該当したら、示した節を開く。

| 見るところ | 触れるときに見ること |
| --- | --- |
| アプリが持たないもの | 稼働日を踏まえた期間の計算、前後関係に合わせた日付の自動変更、アプリから LLM への接続を、新しい仕様がアプリ側に持たせていないか。[スコープ](external-spec.md#スコープ) を見る |
| ダイアログ | 新しいダイアログは、Escape で閉じ、フォーカスを中に留め、背面を操作できないようにするか。開いているあいだ、外のファイルをすぐ反映するか。出る条件が変わるダイアログは、[ダイアログ](external-spec.md#ダイアログ) の表に行があるか |
| 上限 | 件数、バイト数、取り消しの段数、候補の件数、書き出しの大きさが、[上限値](external-spec.md#上限値) の内側か。外側なら、その節へ足す |
| JSON の形 | フィールドや schemaVersion を変えるなら、スケジュール、メンバー、カレンダー、色の一覧、拡張項目、設定ファイルのどれか。[データ仕様](data-format.md) を開く |
| ブラウザ版とデスクトップ版 | 開く、保存、監視、控え、別ウィンドウ、自動更新の差が増えるか。[動作環境](external-spec.md#動作環境) の表に、その行があるか |
| 空と不明 | 0件、未選択、割り当てなし、一覧に無い id、開くファイルが無いとき、何も変えないのか、知らせるのか |

# 仕様単位と機能試験（FT）の対応

EDIT-24（左一覧の吹き出し）および吹き出し表示・保存・書き出しに関わる周辺仕様（VIEW-02 / VIEW-04 / VIEW-08 / VIEW-15、VIEW-16、SET-01、EXPORT-01）を、利用者が区別できる単位に分解し、いま存在するマウント試験への対応を記す。操作の送り方と試験名の書き方は [testing.md](testing.md) に従う。外部仕様の全文は [docs/external-spec.md](../../../../docs/external-spec.md) を正とする。

## この文書の役割

吹き出し機能の変更や回帰整理のとき、どの仕様文をどの試験で証明するかを一覧する地図である。単体試験（`model/*.test.ts` など）の網羅は載せないが、画面仕様の内部条件だけを単体で見る場合は「単体試験へ任せる内部条件」に短く書く。主 FT は `feature-tests/` 直下のマウント試験（部品マウントの `*.chrome.test.tsx` を含む）を指し、回帰ピン用の試験は `feature-tests/regression/` に置き、[回帰ピンの試験](#回帰ピンの試験) に列挙する。書き出しだけは EXPORT-01 の組み立て試験を主 FT に載せる。

## 5か所の意味（sidebar / bar / milestone / predecessor / connection）

| 呼び方 | 意味 |
| --- | --- |
| sidebar | 左一覧の行（`target.kind` が `row`）に付く吹き出し。横スクロールでは動かず、行の折りたたみ・絞り込み・縦スクロールに追従する。 |
| bar | チャートのタスク棒（`target.kind` が `bar`）に付く吹き出し。棒の `attach` に追従し、横スクロールでは棒と一緒に動く。 |
| milestone | マイルストン帯の菱形（`target.kind` が `milestone`）。帯の折りたたみ・タスク絞り込みでは帯に残り、マイルストン表示オフでは描かない。 |
| predecessor | 前後関係の折れ線（`target.kind` が `predecessor`）。端の行が見えなくなると描かない。破綻した赤線でも同じ付け方である。 |
| connection | 前後ではない繋がりの円弧（`target.kind` が `connection`）。`attach.ratio` だけが経路上の位置を決める。 |

仕様が「左一覧とチャートの棒、菱形、前後、繋がりで同じ」と書く操作・挙動は、5か所すべてで同じ意味を保つ。**5か所要否** の `required` は、その種類の試験を5か所分そろえることを指す。`representative` は代表1か所の主 FT で足りる。`n/a` は5か所の区別が仕様の主題ではない。

## 定量の数え方

次の数は、この文書の表の行（単位 ID 列）を数えて揃える。

| 指標 | 件数 |
| --- | ---: |
| 仕様単位の件数 | 68 |
| 主 FT がある件数 | 64 |
| 回帰ピン候補の件数 | 11 |
| `feature-tests/regression/` の試験本数 | 36 |
| 5か所要否が `required` の件数 | 14 |

---

## EDIT-24 — 吹き出しを追加する

| 単位 ID | 仕様の要約（画面で何が起きるか） | 5か所要否 | 主 FT | 単体試験へ任せる内部条件 | 回帰ピン候補 |
| --- | --- | --- | --- | --- | --- |
| EDIT-24-ADD-ROW | 左一覧の行を右クリックし「吹き出しを追加」で、その行の東辺中点に付く吹き出しが1件足る。 | n/a | `src/features/speech-bubble/feature-tests/AddSpeechBubbleTargets.dom.test.tsx` の `addSpeechBubble_sidebarRow_setsTargetAndOneUndo` | — | いいえ |
| EDIT-24-ADD-BAR | タスク棒を右クリックして追加すると、`target.kind` が `bar` の吹き出しが、クリック位置に最も近い棒の辺中点へ付く。 | n/a | `src/features/speech-bubble/feature-tests/AddSpeechBubbleTargets.dom.test.tsx` の `addSpeechBubble_chartBar_setsTargetAndOneUndo` | 辺の `side` 選択は `chartBarBubbleLayout` の offer 計算 | いいえ |
| EDIT-24-ADD-MILESTONE | 菱形を右クリックして追加すると、最も近い辺中点（比率 0.5）へ付く。 | n/a | `src/features/speech-bubble/feature-tests/AddSpeechBubbleTargets.dom.test.tsx` の `addSpeechBubble_milestone_setsTargetAndOneUndo` | — | いいえ |
| EDIT-24-ADD-PREDECESSOR | 前後の線を右クリックして追加すると、線上の比率 0 / 0.25 / 0.5 / 0.75 / 1 のいずれかへ付く。 | n/a | `src/features/speech-bubble/feature-tests/AddSpeechBubbleTargets.dom.test.tsx` の `addSpeechBubble_predecessor_setsTargetAndOneUndo` | 比率候補の選び方は `linkSpeechBubbleAddOffer` | いいえ |
| EDIT-24-ADD-PREDECESSOR-BROKEN | 破綻して赤い前後線でも、同じ5比率から最も近い点へ付く。 | n/a | `src/features/speech-bubble/feature-tests/AddSpeechBubbleTargets.dom.test.tsx` の `addSpeechBubble_brokenPredecessor_setsTargetAndOneUndo` | — | はい（破綻線と通常線の見た目差） |
| EDIT-24-ADD-CONNECTION | 繋がりの円弧を右クリックして追加すると、線上の5比率のいずれかへ付く。 | n/a | `src/features/speech-bubble/feature-tests/AddSpeechBubbleTargets.dom.test.tsx` の `addSpeechBubble_connection_setsTargetAndOneUndo` | 端の id 順は辞書順で固定 | いいえ |
| EDIT-24-ADD-BUBBLE-EXPANDED | 展開中の別吹き出しを右クリックして追加すると、その箱の辺中点（比率 0.5）に子吹き出しが付く。 | n/a | `src/features/speech-bubble/feature-tests/AddSpeechBubbleTargets.dom.test.tsx` の `addSpeechBubble_expandedBubble_setsTargetAndOneUndo` | — | いいえ |
| EDIT-24-ADD-BUBBLE-COLLAPSED | 畳んだ「+」を右クリックして追加すると、`side: right`・比率 0.5 で子が付く。 | n/a | `src/features/speech-bubble/feature-tests/AddSpeechBubbleTargets.dom.test.tsx` の `addSpeechBubble_collapsedBubble_setsTargetAndOneUndo` | — | いいえ |
| EDIT-24-ADD-DEFAULTS | 追加直後は dx 12・dy −40・幅 160・文「吹き出し」となり、取り消しは1段である。 | representative | `src/features/speech-bubble/feature-tests/AddSpeechBubbleTargets.dom.test.tsx` の `addSpeechBubble_sidebarRow_setsTargetAndOneUndo`；`src/features/speech-bubble/feature-tests/AddSpeechBubbleTargets.dom.test.tsx` の `addSpeechBubble_chartBar_setsTargetAndOneUndo`；`src/features/speech-bubble/feature-tests/AddSpeechBubbleTargets.dom.test.tsx` の `addSpeechBubble_milestone_setsTargetAndOneUndo`；`src/features/speech-bubble/feature-tests/AddSpeechBubbleTargets.dom.test.tsx` の `addSpeechBubble_predecessor_setsTargetAndOneUndo`；`src/features/speech-bubble/feature-tests/AddSpeechBubbleTargets.dom.test.tsx` の `addSpeechBubble_brokenPredecessor_setsTargetAndOneUndo`；`src/features/speech-bubble/feature-tests/AddSpeechBubbleTargets.dom.test.tsx` の `addSpeechBubble_connection_setsTargetAndOneUndo`；`src/features/speech-bubble/feature-tests/AddSpeechBubbleTargets.dom.test.tsx` の `addSpeechBubble_expandedBubble_setsTargetAndOneUndo`；`src/features/speech-bubble/feature-tests/AddSpeechBubbleTargets.dom.test.tsx` の `addSpeechBubble_collapsedBubble_setsTargetAndOneUndo` | 数値の正規化は `src/features/speech-bubble/model/bubbles.ts` | いいえ |
| EDIT-24-ADD-NO-MENU-WHILE-EDIT | 本文編集中の文字メニューには「吹き出しを追加」が出ない。 | representative | `src/features/speech-bubble/feature-tests/speechBubbleContextMenu.test.tsx` の `speechBubbleMenu_hidesAddItemWhileTextEditing` | `speechBubbleContextMenuDecision` | いいえ |

## EDIT-24 — 全体の表示と非表示

| 単位 ID | 仕様の要約 | 5か所要否 | 主 FT | 単体試験へ任せる内部条件 | 回帰ピン候補 |
| --- | --- | --- | --- | --- | --- |
| EDIT-24-VIS-HIDE-ALL | ツールバー「吹き出し」やコマンドパレットで、左一覧とチャートの吹き出しを一緒に隠す／戻す。隠すと選択は外れ、畳み id は残る。 | n/a | `src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` の `toolbarToggle_hidesSpeechBubblesAndClearsExplanation` | `speechBubbleVisibility` | いいえ |
| EDIT-24-VIS-HIDDEN-NO-DRAW | `bubblesHidden` のとき、5か所とも吹き出し本文・「+」・引出し線を描かない。 | representative | `src/features/speech-bubble/feature-tests/SidebarBubbles.chrome.test.tsx` の `speechBubbleChrome_drawsNothingWhenBubblesHidden`；`src/features/speech-bubble/feature-tests/ChartBarBubbles.chrome.test.tsx` の `chartBarChrome_hiddenWhenBubblesHidden` | — | いいえ |
| EDIT-24-VIS-SHOW-RESTORES-COLLAPSE | 非表示のあと再表示すると、保存されていた畳み状態のまま「+」または展開が戻る。 | n/a | `src/features/speech-bubble/feature-tests/SidebarBubbles.chrome.test.tsx` の `speechBubbleChrome_showsSavedCollapseAfterBubblesShownAgain` | — | いいえ |

## EDIT-24 — 選択（3px・外側・複数）

| 単位 ID | 仕様の要約 | 5か所要否 | 主 FT | 単体試験へ任せる内部条件 | 回帰ピン候補 |
| --- | --- | --- | --- | --- | --- |
| EDIT-24-SEL-3PX-THRESHOLD | 未選択の吹き出しは、縁・中身・文字・棒を押しただけでは選ばれず、3px 未満で離すと選ばれ、3px 以上動いた時点で選ばれてから移動または付け替えに入る。 | required | `src/features/speech-bubble/feature-tests/ChartBarBubbles.chrome.test.tsx` の `chartBarBubble_pointerDownOnBodyDoesNotSelect`；`src/features/speech-bubble/feature-tests/ChartBarBubbles.chrome.test.tsx` の `chartBarBubble_dragAt3pxSelectsOnMove`；`src/features/speech-bubble/feature-tests/ChartBarBubbles.chrome.test.tsx` の `chartBarBubble_releaseOnBodySelectsUnselected`；`src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_sidebar_clickSelects`；`src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_bar_clickSelects`；`src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_milestone_clickSelects`；`src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_predecessor_clickSelects`；`src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_connection_clickSelects` | `selectsUnselectedBubble`、`normalizePointer` | いいえ |
| EDIT-24-SEL-KEEP-ON-INNER-UP | すでに選ばれている吹き出しを修飾なしで 3px 未満のまま離しても選択は残る。縁・中身・文字・棒の上で押して外で離しても、その押下では選択は外れない。 | required | `src/features/speech-bubble/feature-tests/SpeechBubbleMultiSelect.dom.test.tsx` の `multiSelect_clickAfterUpDoesNotChangeSelection` | `clearsSpeechBubbleSelectionOnOutsidePointerDown` | いいえ |
| EDIT-24-SEL-OUTSIDE-CLEAR | 外で押して外で離したときだけ、吹き出しの選択が外れる。 | required | `src/features/speech-bubble/feature-tests/SpeechBubbleMultiSelect.dom.test.tsx` の `multiSelect_outsideUpClearsAllBubbles` | `clearsSpeechBubbleSelectionOnOutsidePointerDown` | いいえ |
| EDIT-24-SEL-MULTI-MODIFIER | Shift や Ctrl（Mac では Meta）で複数吹き出しを足したり外したりする。2件以上選んでいるあいだは移動・幅変更・付け替えは始まらない。 | representative | `src/features/speech-bubble/feature-tests/SpeechBubbleMultiSelect.dom.test.tsx` の `multiSelect_shiftAddsThenRemoves`；`src/features/speech-bubble/feature-tests/SpeechBubbleMultiSelect.dom.test.tsx` の `multiSelect_blocksMoveResizeRetarget` | `speechBubbleSelectionAction` | いいえ |
| EDIT-24-SEL-NON-LEFT-NO-DRAG | 主ボタン以外では選択もドラッグも始まらない。 | required | `src/features/speech-bubble/feature-tests/ChartBarBubbles.chrome.test.tsx` の `chartBarBubble_nonLeftPointerDoesNotSelect`；`src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_sidebar_pointerDownMove`；`src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_bar_pointerDownMove`；`src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_milestone_pointerDownMove`；`src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_predecessor_pointerDownMove`；`src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_connection_pointerDownMove` | — | いいえ |

## EDIT-24 — 畳む・展開する

| 単位 ID | 仕様の要約 | 5か所要否 | 主 FT | 単体試験へ任せる内部条件 | 回帰ピン候補 |
| --- | --- | --- | --- | --- | --- |
| EDIT-24-COL-TOGGLE-UI | 展開中の「−」と畳んだ「+」、⌘⌥← / Ctrl+Alt+←、右クリックの「畳む」「広げる」で畳みが切り替わる。 | required | `src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_sidebar_toggleClickCollapses`；`src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_bar_toggleClickCollapses`；`src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_milestone_toggleClickCollapses`；`src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_predecessor_toggleClickCollapses`；`src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_connection_toggleClickCollapses`；`src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `sidebarBubbleMenu_collapseItemCollapses`；`src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `sidebarBubbleMenu_expandItemExpands`；`src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `chartBarBubbleMenu_collapseItemCollapses` | `speechBubbleCollapseToggleDecision` | いいえ |
| EDIT-24-COL-MARKER-ALIGN | 畳んだ「+」は行の東辺を正方形の左端に置き、チャート側に全体が見える。左一覧とチャートの印は同じである。 | required | `src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_sidebar_collapsedMarkerMatchesSidebar`；`src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_bar_collapsedMarkerMatchesSidebar`；`src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_milestone_collapsedMarkerMatchesSidebar`；`src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_predecessor_collapsedMarkerMatchesSidebar`；`src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_connection_collapsedMarkerMatchesSidebar` | — | いいえ |
| EDIT-24-COL-TOGGLE-NO-DRAG | 「−」「+」を 3px 以上ドラッグしても吹き出しは動かず、畳む／展開だけが起きる。 | required | `src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_sidebar_toggleDragDoesNotToggle`；`src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_bar_toggleDragDoesNotToggle`；`src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_milestone_toggleDragDoesNotToggle`；`src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_predecessor_toggleDragDoesNotToggle`；`src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_connection_toggleDragDoesNotToggle` | — | いいえ |
| EDIT-24-COL-EXPLAIN-SYNC | 説明のための見え方（VIEW-16）が掛かっているときに畳みを変えると、説明を先に消し、画面上の畳みに合わせて人の `collapsedBubbleIds` を切り替える。 | representative | `src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `sidebarBubbleMenu_collapseItemClearsExplanation` | `useScheduleFilters.explainBubbleCollapse` | はい（説明と人の畳みの同期） |
| EDIT-24-COL-COLLAPSED-NO-TAIL | 畳んだあとは引出し線を描かず、18px の「+」だけを地と文字色付きで出す。 | representative | `src/features/speech-bubble/feature-tests/ChartBarBubbles.chrome.test.tsx` の `chartBarCollapsedPlus_keepsSelectionAndShowsNoTail`；`src/features/speech-bubble/feature-tests/ChartLinkBubbles.chrome.test.tsx` の `chartLinkCollapsedPlus_keepsSelectionAndShowsNoTail` | — | いいえ |
| EDIT-24-COL-ENTER-F2 | 畳んだあとは Enter または F2 で展開するだけで、もう一度で本文編集に入る。 | n/a | `src/hooks/appKeyboard.test.ts` の `expandSpeechBubble_onF2WhenCollapsed`；`src/hooks/appKeyboard.test.ts` の `expandSpeechBubble_onEnterWhenCollapsed` | `speechBubbleScreen` の順序 | いいえ |

## EDIT-24 — 本文の編集

| 単位 ID | 仕様の要約 | 5か所要否 | 主 FT | 単体試験へ任せる内部条件 | 回帰ピン候補 |
| --- | --- | --- | --- | --- | --- |
| EDIT-24-EDIT-START-DBLCLICK | 展開中の中身の空きと文字をダブルクリックすると編集に入る（5か所同じ）。「−」のダブルクリックでは入らない。 | required | `src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_sidebar_dblclickStartsEdit`；`src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_bar_dblclickStartsEdit`；`src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_milestone_dblclickStartsEdit`；`src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_predecessor_dblclickStartsEdit`；`src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_connection_dblclickStartsEdit`；`src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_sidebar_edgeDblclickSelectsOnly`；`src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_bar_edgeDblclickSelectsOnly`；`src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_milestone_edgeDblclickSelectsOnly`；`src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_predecessor_edgeDblclickSelectsOnly`；`src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_connection_edgeDblclickSelectsOnly` | `speechBubbleClickDecision` | いいえ |
| EDIT-24-EDIT-PRESS-OUTSIDE | 編集中に縁・棒・別吹き出し・行・空きを押すと確定し、編集していた吹き出しは選択済みのまま。メニューは出ず、移動・幅変更・付け替えは始まらない。 | required | `src/features/speech-bubble/feature-tests/SpeechBubbleEditPress.dom.test.tsx` の `editPress_sidebar_edgePressCommitsAndKeepsSelection`；`src/features/speech-bubble/feature-tests/SpeechBubbleEditPress.dom.test.tsx` の `editPress_bar_edgePressCommitsAndKeepsSelection`；`src/features/speech-bubble/feature-tests/SpeechBubbleEditPress.dom.test.tsx` の `editPress_milestone_edgePressCommitsAndKeepsSelection`；`src/features/speech-bubble/feature-tests/SpeechBubbleEditPress.dom.test.tsx` の `editPress_predecessor_edgePressCommitsAndKeepsSelection`；`src/features/speech-bubble/feature-tests/SpeechBubbleEditPress.dom.test.tsx` の `editPress_connection_edgePressCommitsAndKeepsSelection`；`src/features/speech-bubble/feature-tests/SpeechBubbleEditPress.dom.test.tsx` の `editPress_sidebar_tailPressCommitsAndKeepsSelection`；`src/features/speech-bubble/feature-tests/SpeechBubbleEditPress.dom.test.tsx` の `editPress_bar_tailPressCommitsAndKeepsSelection`；`src/features/speech-bubble/feature-tests/SpeechBubbleEditPress.dom.test.tsx` の `editPress_milestone_tailPressCommitsAndKeepsSelection`；`src/features/speech-bubble/feature-tests/SpeechBubbleEditPress.dom.test.tsx` の `editPress_predecessor_tailPressCommitsAndKeepsSelection`；`src/features/speech-bubble/feature-tests/SpeechBubbleEditPress.dom.test.tsx` の `editPress_connection_tailPressCommitsAndKeepsSelection`；`src/features/speech-bubble/feature-tests/SpeechBubbleEditPress.dom.test.tsx` の `editPress_sidebar_otherBubblePressCommitsAndKeepsSelection`；`src/features/speech-bubble/feature-tests/SpeechBubbleEditPress.dom.test.tsx` の `editPress_bar_otherBubblePressCommitsAndKeepsSelection`；`src/features/speech-bubble/feature-tests/SpeechBubbleEditPress.dom.test.tsx` の `editPress_milestone_otherBubblePressCommitsAndKeepsSelection`；`src/features/speech-bubble/feature-tests/SpeechBubbleEditPress.dom.test.tsx` の `editPress_predecessor_otherBubblePressCommitsAndKeepsSelection`；`src/features/speech-bubble/feature-tests/SpeechBubbleEditPress.dom.test.tsx` の `editPress_connection_otherBubblePressCommitsAndKeepsSelection`；`src/features/speech-bubble/feature-tests/SpeechBubbleEditPress.dom.test.tsx` の `editPress_sidebar_otherRowPressCommitsAndKeepsSelection`；`src/features/speech-bubble/feature-tests/SpeechBubbleEditPress.dom.test.tsx` の `editPress_bar_otherRowPressCommitsAndKeepsSelection`；`src/features/speech-bubble/feature-tests/SpeechBubbleEditPress.dom.test.tsx` の `editPress_milestone_otherRowPressCommitsAndKeepsSelection`；`src/features/speech-bubble/feature-tests/SpeechBubbleEditPress.dom.test.tsx` の `editPress_predecessor_otherRowPressCommitsAndKeepsSelection`；`src/features/speech-bubble/feature-tests/SpeechBubbleEditPress.dom.test.tsx` の `editPress_connection_otherRowPressCommitsAndKeepsSelection`；`src/features/speech-bubble/feature-tests/SpeechBubbleEditPress.dom.test.tsx` の `editPress_sidebar_emptyPressCommitsAndKeepsSelection`；`src/features/speech-bubble/feature-tests/SpeechBubbleEditPress.dom.test.tsx` の `editPress_bar_emptyPressCommitsAndKeepsSelection`；`src/features/speech-bubble/feature-tests/SpeechBubbleEditPress.dom.test.tsx` の `editPress_milestone_emptyPressCommitsAndKeepsSelection`；`src/features/speech-bubble/feature-tests/SpeechBubbleEditPress.dom.test.tsx` の `editPress_predecessor_emptyPressCommitsAndKeepsSelection`；`src/features/speech-bubble/feature-tests/SpeechBubbleEditPress.dom.test.tsx` の `editPress_connection_emptyPressCommitsAndKeepsSelection` | `speechBubbleEditPressDecision` | いいえ |
| EDIT-24-EDIT-HIDE-HANDLE | 編集中は取っ手と候補を出さず、棒の当たり線は残る。 | representative | `src/features/speech-bubble/feature-tests/SidebarBubbles.chrome.test.tsx` の `speechBubbleChrome_hidesRetargetHandleWhileEditingText`；`src/features/speech-bubble/feature-tests/ChartBarBubbles.chrome.test.tsx` の `chartBarBubble_editHidesHandleAndDoesNotMoveFocus` | — | いいえ |
| EDIT-24-EDIT-EMPTY-NO-SAVE | 空白だけまたは空の確定は保存せず、編集前の文のまま閉じ、履歴に積まない。 | n/a | `src/features/speech-bubble/feature-tests/SpeechBubbleEditPress.dom.test.tsx` の `editPress_sidebar_blankTextNotSaved` | `speechBubbleValidate`、編集 hook | いいえ |

## EDIT-24 — 移動・幅変更

| 単位 ID | 仕様の要約 | 5か所要否 | 主 FT | 単体試験へ任せる内部条件 | 回帰ピン候補 |
| --- | --- | --- | --- | --- | --- |
| EDIT-24-MOVE-BODY-3PX | 菱形・前後・繋がり・棒付き吹き出しで、中身の空きと文字を主ボタンで 3px 以上ドラッグすると dx・dy が変わり箱が動く。箱自身の縁（子ではない `.sidebar-bubble`）では動かない。 | required | `src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_sidebar_pointerDownMove`；`src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_bar_pointerDownMove`；`src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_milestone_pointerDownMove`；`src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_predecessor_pointerDownMove`；`src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_connection_pointerDownMove`；`src/features/speech-bubble/feature-tests/ChartBarBubbles.chrome.test.tsx` の `chartBarAndSidebar_movePast3pxUnchanged` | `speechBubblePointerDownDecision` | いいえ |
| EDIT-24-RESIZE-WIDTH-EDGE | 選択済みの左辺・右辺・四隅で幅を変え、左辺は右端を固定し、下限は 72。上辺・下辺は幅を変えず移動と同じ。 | required | `src/features/speech-bubble/feature-tests/ChartBarBubbles.chrome.test.tsx` の `chartBarBubble_selectedRightEdgeDragWidensWidth`；`src/features/speech-bubble/feature-tests/ChartBarBubbles.chrome.test.tsx` の `chartBarBubble_selectedLeftEdgeDragKeepsRightEdge`；`src/features/speech-bubble/feature-tests/ChartBarBubbles.chrome.test.tsx` の `chartBarBubble_selectedLeftEdgeDragStopsAtWidth72`；`src/features/speech-bubble/feature-tests/ChartBarBubbles.chrome.test.tsx` の `chartBarBubble_selectedTopRightCornerIgnoresVertical`；`src/features/speech-bubble/feature-tests/ChartBarBubbles.chrome.test.tsx` の `chartBarBubble_selectedBottomRightCornerIgnoresVertical`；`src/features/speech-bubble/feature-tests/ChartBarBubbles.chrome.test.tsx` の `chartBarBubble_selectedTopLeftCornerIgnoresVertical`；`src/features/speech-bubble/feature-tests/ChartBarBubbles.chrome.test.tsx` の `chartBarBubble_selectedBottomLeftCornerIgnoresVertical`；`src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_sidebar_pointerDownResize`；`src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_bar_pointerDownResize`；`src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_milestone_pointerDownResize`；`src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_predecessor_pointerDownResize`；`src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_connection_pointerDownResize` | `resizeBubbleWidth` | いいえ |
| EDIT-24-MOVE-UNDO-EXPLAIN | 離して dx または dy が変わったときは取り消し1段になり、説明があれば消える。3px 未満では文書も説明も変えない。 | representative | `src/features/speech-bubble/feature-tests/ChartBarBubbles.chrome.test.tsx` の `chartBarBubble_selectedRightEdgeCommitClearsExplanationAndUndoRestoresWidth` | — | いいえ |
| EDIT-24-DRAG-ESC-REVERT | ドラッグ中の Esc で、押下時点の位置・付け先・幅・選択へ戻し、履歴には積まない。 | representative | `src/features/speech-bubble/feature-tests/ChartBarBubbles.chrome.test.tsx` の `chartBarBubble_escapeDuringMoveRestoresDxDyAndSelection`；`src/features/speech-bubble/feature-tests/ChartBarBubbles.chrome.test.tsx` の `chartBarBubble_escapeDuringRetargetRestoresTarget`；`src/features/speech-bubble/feature-tests/ChartBarBubbles.chrome.test.tsx` の `chartBarBubble_escapeDuringWidthResizeRestoresWidth` | — | いいえ |
| EDIT-24-DRAG-BLOCK-OTHERS | ドラッグ中はほかの吹き出しやほかの場所はホバーにも押下にも反応しない（付け替えの候補だけ反応）。 | representative | `src/features/speech-bubble/feature-tests/ChartBarBubbles.chrome.test.tsx` の `chartBarBubble_dragBlocksOtherBubbleHoverAndPress` | `speechBubbleDragIsActive` | いいえ |

## EDIT-24 — 付け替え（リターゲット）

| 単位 ID | 仕様の要約 | 5か所要否 | 主 FT | 単体試験へ任せる内部条件 | 回帰ピン候補 |
| --- | --- | --- | --- | --- | --- |
| EDIT-24-RET-HANDLE-PREVIEW | 1件選び、編集・線引きモードでないとき、取っ手・引出し線・透明当たりをドラッグすると端が追従し、吸着半径内で候補中心に吸着する。 | representative | `src/features/speech-bubble/feature-tests/ChartBarBubbles.chrome.test.tsx` の `chartBarChrome_retargetPreview_followsPointerAtClient4` | `chartBubbleRetarget` | いいえ |
| EDIT-24-RET-ROW-EAST | 左一覧の行側取っ手から、見えている別行の東辺中央へ離すと `attach` が `side: right`・比率 0.5 の行付けに変わる。 | n/a | `src/features/speech-bubble/feature-tests/SidebarBubbles.chrome.test.tsx` の `speechBubbleChrome_retargetDrag_placesCandidateAtEastEdgeMidpoint` | — | いいえ |
| EDIT-24-RET-BUBBLE-TARGET | 展開中の別吹き出しの四辺中点へ離すと `target.kind` が `bubble` に変わり、箱の画面上位置は保つ。 | representative | `src/features/speech-bubble/feature-tests/SidebarBubbles.chrome.test.tsx` の `speechBubbleChrome_retargetDropOnBubbleMidpointCommitsRatioHalf` | `chartRetargetCommit` | いいえ |
| EDIT-24-RET-CHART-TARGETS | 棒・菱形・前後・繋がりに付いた吹き出しから、行東辺・棒／菱形中点・線上5比率へ付け替えできる。 | representative | `src/features/speech-bubble/feature-tests/ChartBarBubbles.chrome.test.tsx` の `chartBarRetarget_dropOnRowEastMidpointCommitsRow`；`src/features/speech-bubble/feature-tests/ChartBarBubbles.chrome.test.tsx` の `chartBarChrome_childRetargetDrag_showsFourBarCandidates`；`src/features/speech-bubble/feature-tests/ChartLinkBubbles.chrome.test.tsx` の `chartPredecessorRetarget_dropOnRowEastMidpointCommitsRow`；`src/features/speech-bubble/feature-tests/ChartLinkBubbles.chrome.test.tsx` の `chartConnectionRetarget_dropOnRowEastMidpointCommitsRow`；`src/features/speech-bubble/feature-tests/ChartMilestoneBubbles.chrome.test.tsx` の `chartMilestoneRetarget_rowCandidateAddsBodyOffset` | 距離同点時の優先順（吹き出し＞行＞棒・線）は `chartRetargetHighlight` | はい（候補数・優先順） |
| EDIT-24-RET-MISS | 半径外で離したときは文書を変えない。自分自身または循環になる吹き出しへは確定しない。 | representative | `src/features/speech-bubble/feature-tests/ChartBarBubbles.chrome.test.tsx` の `chartBarRetarget_showsRowCandidateAndMissKeepsExplanation`；`src/features/speech-bubble/model/chartBubbleRetarget.test.ts` の `chartRetargetCommit_sidebarRowGone_returnsNull` | `isBubbleSnapAnchorUncommittable` | いいえ |
| EDIT-24-RET-HIDDEN-ROW | 絞り込み・折りたたみ・行頭固定で見えない行には候補を出さない。 | n/a | なし。理由は、回帰ピンへ移した。 | — | はい（固定行・絞り込みと候補） |
| EDIT-24-RET-BROKEN-PRED | 破綻した前後線でも付け替え候補は同じ5比率である。「前後: 破綻のみ」の赤線でも候補が出る。 | n/a | なし。理由は、回帰ピンへ移した。 | `predecessorSnapAnchors_includesBrokenLine` | はい（破綻のみフィルタと赤線） |
| EDIT-24-RET-PNG-OMIT | 取っ手・候補・付け替え中プレビューは読み取り PNG と書き出しに載せない。 | representative | `src/features/speech-bubble/feature-tests/SidebarBubbles.chrome.test.tsx` の `speechBubbleChrome_retargetChromeOmittedFromMcpPng`；`src/features/speech-bubble/feature-tests/SidebarBubbles.chrome.test.tsx` の `speechBubbleChrome_retargetCandidatesOmittedFromMcpPngDuringDrag`；`src/features/speech-bubble/feature-tests/ChartBarBubbles.chrome.test.tsx` の `chartBarChrome_pngIncludesBoxExcludesHandle` | — | いいえ |

## EDIT-24 — 右クリックメニュー・見た目・削除

| 単位 ID | 仕様の要約 | 5か所要否 | 主 FT | 単体試験へ任せる内部条件 | 回帰ピン候補 |
| --- | --- | --- | --- | --- | --- |
| EDIT-24-MENU-STYLE | 右クリックで地・文字色、太字、文字サイズ、寄せ、削除などが出る。編集中は色・太字・サイズ・畳むは出ず削除だけ。 | representative | `src/features/speech-bubble/feature-tests/speechBubbleContextMenu.test.tsx` の `speechBubbleMenu_offersFillAndTextColorInputs`；`src/features/speech-bubble/feature-tests/speechBubbleContextMenu.test.tsx` の `speechBubbleMenu_hidesBoldAndSizeWhileTextEditing` | `speechBubbleContextMenuDecision` | いいえ |
| EDIT-24-MENU-TOGGLE-NO-SELECT | 「−」「+」の右クリックはメニューを出すが選択は変えない。 | required | `src/features/speech-bubble/feature-tests/SidebarBubbles.chrome.test.tsx` の `speechBubbleChrome_collapsedMarkerContextMenuOpensMenuWithoutSelecting`；`src/features/speech-bubble/model/speechBubbleContextMenu.test.ts` の `speechBubbleContextMenuDecision_collapseToggleDoesNotSelect` | `src/features/speech-bubble/model/speechBubbleContextMenu.test.ts` の `speechBubbleContextMenuDecision_collapseToggleDoesNotSelect` | いいえ |
| EDIT-24-MENU-LINK-MODE | 線を引くモードでは吹き出しの右クリックメニューは開かない。 | representative | `src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_sidebar_linkModeClickDoesNothing`；`src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_bar_linkModeClickDoesNothing`；`src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_milestone_linkModeClickDoesNothing`；`src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_predecessor_linkModeClickDoesNothing`；`src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_connection_linkModeClickDoesNothing` | — | いいえ |
| EDIT-24-STYLE-CHROME | 任意の地・文字色・太字・サイズが展開箱と編集欄に効き、畳んだ「+」には太字・サイズ・寄せは効かない。 | representative | `src/features/speech-bubble/feature-tests/SidebarBubbles.chrome.test.tsx` の `speechBubbleChrome_appliesFillAndTextColor`；`src/features/speech-bubble/feature-tests/SidebarBubbles.chrome.test.tsx` の `speechBubbleChrome_collapsedMarkerIgnoresBoldAndSize` | `speechBubbleAppearance` | いいえ |
| EDIT-24-DEL-WITH-DESCENDANTS | 吹き出しを削除するとき、子孫がいれば確認なしでまとめて消え、取り消し1段で戻る。 | n/a | `src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` の `deleteBubble_withChildren_removesDescendantsWithoutDialog`；`src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` の `deleteBubble_withChildren_undoRestoresAllInOneStep` | `speechBubbleRemoval` | いいえ |

## EDIT-24 — 親子・重なり・引出し線

| 単位 ID | 仕様の要約 | 5か所要否 | 主 FT | 単体試験へ任せる内部条件 | 回帰ピン候補 |
| --- | --- | --- | --- | --- | --- |
| EDIT-24-CHILD-HIDE-WITH-PARENT | 親の行が見えない、親が畳まれる、全体非表示のとき、子吹き出しは描かない（ファイルには残す）。 | representative | `src/features/speech-bubble/feature-tests/SidebarBubbles.chrome.test.tsx` の `speechBubbleChrome_childHiddenWhenParentRowFilteredOut`；`src/features/speech-bubble/feature-tests/SidebarBubbles.chrome.test.tsx` の `speechBubbleChrome_childHiddenWhenParentCollapsed`；`src/features/speech-bubble/feature-tests/SidebarBubbles.chrome.test.tsx` の `speechBubbleChrome_childHiddenWhenBubblesHidden` | `speechBubblesForExport` | いいえ |
| EDIT-24-CHILD-FOLLOW-LIVE | ドラッグ中、親に付いた子は親のライブ位置に追従し、子を押しても selected は付かない。 | representative | `src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` の `sidebarBubble_dragBlocksOtherBubbleHoverAndPress`；`src/features/speech-bubble/feature-tests/ChartBarBubbles.chrome.test.tsx` の `chartBarBubble_dragBlocksOtherBubbleHoverAndPress` | `bubbleGraph` | はい（親子連鎖と追従） |
| EDIT-24-LEADER-LINE | 行の基準点から箱へ約 1.5px の引出し線を引き、未選択の引出し線当たりは同幅の細い線で、PNG・書き出しには当たりを載せない。 | representative | `src/features/speech-bubble/feature-tests/ChartBarBubbles.chrome.test.tsx` の `chartBarBubble_unselectedTailHitStrokeIsDrawnWidth`；`src/features/speech-bubble/feature-tests/ChartBarBubbles.chrome.test.tsx` の `chartBarBubble_unselectedTailReleaseSelects` | `speechBubbleBorderWidth`（1.5px 標準） | いいえ |
| EDIT-24-Z-ORDER | 触った吹き出しは配列末尾へ移り、重なり順が変わる。保存吹き出しは説明のベールより手前に描く。 | n/a | なし。理由は、重なり順と VIEW-16 との前後を画面で固定する試験が feature-tests に無い。 | `src/features/speech-bubble/model/bubbles.test.ts` の `moveSpeechBubbleToEnd_keepsParentBeforeChild` | いいえ |

---

## VIEW-02 / VIEW-04 / VIEW-08 / VIEW-15 — チャート上の吹き出し表示

| 単位 ID | 仕様の要約 | 5か所要否 | 主 FT | 単体試験へ任せる内部条件 | 回帰ピン候補 |
| --- | --- | --- | --- | --- | --- |
| VIEW-02-BAR-BUBBLE-FOLLOW | 棒付き吹き出しは棒の `attach` に付き、縦スクロールと行の折りたたみ・絞り込みに追従し、横スクロールでは棒と一緒に動く。畳み・地・文字色・引出し線は EDIT-24 と同じ部品である。 | representative | `src/features/speech-bubble/feature-tests/ChartBarBubbles.chrome.test.tsx` の `chartBarChrome_scrollXShiftsBoxLeftWithBar`；`src/features/speech-bubble/feature-tests/ChartBarBubbles.chrome.test.tsx` の `chartBarChrome_hiddenWhenTaskRowCollapsed` | `layoutChartBarBubblePaint` | いいえ |
| VIEW-04-MS-BUBBLE-FOLLOW | 菱形付き吹き出しは菱形に付き、マイルストン表示を切ると描かない。横スクロールでは菱形と一緒に動く。 | n/a | `src/features/speech-bubble/feature-tests/ChartMilestoneBubbles.chrome.test.tsx` の `chartMilestoneChrome_scrollXShiftsBoxLeftWithDiamond`；`src/features/speech-bubble/model/chartMilestoneBubbleLayout.test.ts` の `layoutChartMilestoneBubblePaint_returnsNullWhenMilestoneNotInBand` | — | いいえ |
| VIEW-08-PRED-BUBBLE-FOLLOW | 前後線付き吹き出しは見える折れ線に付き、端のタスクが隠れると描かない。横スクロールで線と一緒に動く。 | n/a | `src/features/speech-bubble/feature-tests/ChartLinkBubbles.chrome.test.tsx` の `chartPredecessorChrome_scrollXShiftsBoxLeftWithLink`；`src/features/speech-bubble/feature-tests/ChartLinkBubbles.chrome.test.tsx` の `chartPredecessorChrome_hiddenWhenEndpointRowCollapsed` | — | いいえ |
| VIEW-15-CONN-BUBBLE-FOLLOW | 繋がり付き吹き出しは円弧の `attach.ratio` 点に付き、端タスクが隠れると描かない。横スクロールで円弧と一緒に動く。 | n/a | `src/features/speech-bubble/feature-tests/ChartLinkBubbles.chrome.test.tsx` の `chartConnectionChrome_scrollXShiftsBoxLeftWithArc`；`src/features/speech-bubble/feature-tests/ChartLinkBubbles.chrome.test.tsx` の `chartConnectionChrome_hiddenWhenEndpointRowCollapsed` | `layoutChartLinkBubblePaint` | いいえ |
| VIEW-02-BAR-RETARGET-SPEC | 棒・菱形・前後・繋がりの取っ手付け替えは EDIT-24 と同じ候補規則である（VIEW-02 本文の参照）。 | representative | `src/features/speech-bubble/feature-tests/ChartBarBubbles.chrome.test.tsx` の `chartBarRetarget_dropOnRowEastMidpointCommitsRow`；`src/features/speech-bubble/feature-tests/ChartBarBubbles.chrome.test.tsx` の `chartBarChrome_childRetargetDrag_showsFourBarCandidates`；`src/features/speech-bubble/feature-tests/ChartLinkBubbles.chrome.test.tsx` の `chartPredecessorRetarget_dropOnRowEastMidpointCommitsRow`；`src/features/speech-bubble/feature-tests/ChartLinkBubbles.chrome.test.tsx` の `chartConnectionRetarget_dropOnRowEastMidpointCommitsRow`；`src/features/speech-bubble/feature-tests/ChartMilestoneBubbles.chrome.test.tsx` の `chartMilestoneRetarget_rowCandidateAddsBodyOffset` | — | いいえ |

---

## VIEW-16 — 説明のための見え方と保存吹き出し

| 単位 ID | 仕様の要約 | 5か所要否 | 主 FT | 単体試験へ任せる内部条件 | 回帰ピン候補 |
| --- | --- | --- | --- | --- | --- |
| VIEW-16-COLLAPSE-OVERRIDE | 説明の `collapsedBubbleIds` で画面上の畳みだけを一時置換し、人が畳みを変えると説明を消してから人の集合を画面上の実効に合わせる。 | representative | `src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `sidebarBubbleMenu_collapseItemClearsExplanation`；`src/hooks/schedule/useScheduleFilters.explainBubbleCollapse.test.ts` の `duringExplanation_whenOverrideShowsCollapsed_toggleClearsExplanationAndExpandsPersonSet`；`src/hooks/schedule/useScheduleFilters.explainBubbleCollapse.test.ts` の `duringExplanation_whenOverrideShowsExpanded_toggleClearsExplanationAndCollapsesPersonSet`；`src/hooks/schedule/useScheduleFilters.explainBubbleCollapse.test.ts` の `keyboardShortcutDuringExplanation_whenOnScreenExpanded_toggleClearsExplanationAndCollapsesPersonSet`；`src/hooks/schedule/useScheduleFilters.explainBubbleCollapse.test.ts` の `withoutExplanation_togglePersonCollapsedSetOnly` | `src/test/headlessScheduleSession.explain.regression.test.ts` の `explain_view_collapsedBubbleIds_clearRemovesOverride`；`src/test/headlessScheduleSession.explain.regression.test.ts` の `explain_view_rejectsUnknownCollapsedBubbleId_withoutChangingState`；`src/test/headlessScheduleSession.explain.regression.test.ts` の `explain_view apply and clear` | はい（一時畳みと人の畳み） |
| VIEW-16-OVERLAY-BUBBLE-MARK | `explain_overlay` の `marks` に `bubbleId` を渡すと、保存吹き出しの周りに説明枠と短い吹き出しを付ける（棒の抜きや左行枠にはしない）。 | n/a | `src/features/speech-bubble/feature-tests/SidebarBubbles.chrome.test.tsx` の `speechBubbleChrome_appliesFillAndTextColor` | `src/model/explainOverlayLayout.test.ts` の `buildExplanationOverlayGeometry_bubbleMarkUsesDomFrameNotBodyHole`；`src/model/explainOverlayLayout.test.ts` の `buildExplanationOverlayGeometry_bubbleMarkMatchesLayoutSidebarBubblePaint_atScale2`；`src/model/explainOverlayLayout.test.ts` の `buildExplanationOverlayGeometry_bubbleMarkUsesCollapsedMarkerBox` | はい（説明印と保存吹き出し） |
| VIEW-16-STYLE-DURING-EXPLAIN | 説明表示中も太字・サイズなど吹き出しの地色は通常どおり効く（説明の短い文吹き出しとは別）。 | representative | `src/features/speech-bubble/feature-tests/SidebarBubbles.chrome.test.tsx` の `speechBubbleChrome_appliesBoldAndFontSizeDuringExplanation` | — | いいえ |

---

## SET-01 — 吹き出し枠線の太さ

| 単位 ID | 仕様の要約 | 5か所要否 | 主 FT | 単体試験へ任せる内部条件 | 回帰ピン候補 |
| --- | --- | --- | --- | --- | --- |
| SET-01-BORDER-BOX-LEADER | 設定の「細い」「標準」「太い」は展開箱と引出し線の枠太さだけに効く。標準は箱 1px・線 1.5px（`--s` を掛けない）。細い／太いは `--s` 比例。 | required | `src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` の `TC-SET-11b: sidebar bubble thick border matches the tail and the default stays 1px and 1.5`；`src/features/speech-bubble/feature-tests/ChartBarBubbles.chrome.test.tsx` の `TC-SET-11c: bar bubble thick border matches the tail and the default stays 1px and 1.5`；`src/features/speech-bubble/feature-tests/ChartMilestoneBubbles.chrome.test.tsx` の `TC-SET-11d: milestone bubble thick border matches the tail and the default stays 1px and 1.5`；`src/features/speech-bubble/feature-tests/ChartLinkBubbles.chrome.test.tsx` の `TC-SET-11e: connection bubble thick border matches the tail and the default stays 1px and 1.5`；`src/features/speech-bubble/feature-tests/ChartLinkBubbles.chrome.test.tsx` の `TC-SET-11f: predecessor bubble thick border matches the tail and the default stays 1px and 1.5` | `src/features/speech-bubble/model/speechBubbleBorderWidth.test.ts` | いいえ |
| SET-01-BORDER-NO-EXTRA | 畳んだ「+」、付け替え候補、透明当たり、選択枠、説明印には枠太さ設定は効かない。 | n/a | なし。理由は、回帰ピンへ移した。 | — | はい（太い設定と候補点） |
| SET-01-BORDER-CONTRAST | 吹き出し専用線色はダークでも `#8a94a6` などコントラストを満たす（テーマ境界色と切り離す）。 | required | `src/features/speech-bubble/feature-tests/SpeechBubbleBorderContrast.dom.test.tsx` の `speechBubbleBorderContrast_darkBorderAndTailMeetContrastAtFivePlaces`；`src/features/speech-bubble/feature-tests/SpeechBubbleBorderContrast.dom.test.tsx` の `speechBubbleBorderContrast_darkCollapsedSelectedEditingAndFillKeepStrokeAtFivePlaces`；`src/features/speech-bubble/feature-tests/SpeechBubbleBorderContrast.dom.test.tsx` の `speechBubbleBorderContrast_lightBorderAndTailUnchangedAtFivePlaces` | `src/model/contrast.test.ts` | いいえ |

---

## EXPORT-01 — 保存吹き出しの書き出し

| 単位 ID | 仕様の要約 | 5か所要否 | 主 FT | 単体試験へ任せる内部条件 | 回帰ピン候補 |
| --- | --- | --- | --- | --- | --- |
| EXPORT-01-DRAW-VISIBLE | 文書の保存吹き出しは、見えている行に限り HTML・SVG・Excel に描く。展開時は保存 dx・dy・width と本文サイズを `labelScale` 独立の画素で置き、引出し線を引く。 | representative | `src/model/exportHtml.test.ts` の `buildScheduleHtml_drawsBubbleTextFillAndLeader`；`src/model/exportHtml.test.ts` の `buildScheduleSvg_drawsTheSameBubble`；`src/model/exportExcel.test.ts` の `buildExcelExportPayload_exportsSpeechBubblesFromAllFivePlaces` | `collectExportSpeechBubbleLayouts` | いいえ |
| EXPORT-01-HIDDEN-OMIT | `bubblesHidden` が true のとき HTML・SVG・Excel いずれも吹き出しを描かない。 | n/a | `src/model/exportHtml.test.ts` の `buildScheduleHtml_omitsSpeechBubblesWhenHidden`；`src/model/exportHtml.test.ts` の `buildScheduleSvg_omitsSpeechBubblesWhenHidden`；`src/model/exportExcel.test.ts` の `buildExcelExportPayload_omitsSpeechBubblesWhenHidden`；`src/features/speech-bubble/model/speechBubbleVisibility.test.ts` の `speechBubblesForExport_returnsEmptyWhenHidden` | — | いいえ |
| EXPORT-01-COLLAPSED-PLUS | 畳みは人の `collapsedBubbleIds` だけを反映し、18px の「+」だけを地と文字色付きで描き、引出し線は付けない。 | representative | `src/model/exportHtml.test.ts` の `buildScheduleHtml_collapsedBubbleIsPlusWithoutLeader` | — | いいえ |
| EXPORT-01-NO-CHROME | 選択枠と幅グリップ、取っ手・候補は書き出さない。 | representative | `src/model/exportHtml.test.ts` の `buildScheduleHtml_chartBarOmitsHiddenChildAndHandle`；`src/model/exportHtml.test.ts` の `buildScheduleHtml_chartMilestoneOmitsHiddenChildAndHandle`；`src/model/exportHtml.test.ts` の `buildScheduleHtml_chartPredecessorOmitsHiddenChildAndHandle`；`src/model/exportHtml.test.ts` の `buildScheduleHtml_chartConnectionOmitsHiddenChildAndHandle` | — | いいえ |
| EXPORT-01-EXCEL-DARK-BORDER | Excel の枠・引出し線色は画面がダークでもライトの `speechBubbleBorder` を使う。 | n/a | `src/model/exportExcel.test.ts` の `buildExcelExportPayload_darkSchemeStillUsesLightBubbleBorder` | — | はい（ダーク UI と Excel 色） |
| EXPORT-01-EXCEL-CLIP | 日付列の左より左にはみ出した横位置は左辺に収め、極端な dy でも書き出しは成功する。 | n/a | `src/model/exportExcel.test.ts` の `buildExcelExportPayload_leftClippedBubblesKeepNegativeXAtFivePlaces`；`src/model/exportExcel.test.ts` の `buildExcelExportPayload_exportsBubbleWithNegativeDy` | `src/features/speech-bubble/model/exportSpeechBubble.test.ts` の `finiteExcelPx_nonFiniteBecomesZero` | はい（5か所・負オフセット） |
| EXPORT-01-TEXT-ALIGN-OMIT | HTML・SVG・Excel の書き出しは `textAlign` を反映しない（省略時と同じ見た目）。 | n/a | `src/model/exportHtml.test.ts` の `exportSpeechBubble_textAlignLeavesHtmlSvgAndExcelUnchanged` | — | いいえ |

---

---

## 主表に載せていない feature-tests の試験

主表の主 FT 列に載せていない、`feature-tests/` 直下の試験である（`feature-tests/regression/` は含めない）。パスと試験名はソースの `it` / `test` / `it.each` 先頭列と一字違わず対応する。

### src/features/speech-bubble/feature-tests/AddSpeechBubbleTargets.dom.test.tsx


### src/features/speech-bubble/feature-tests/ChartBarBubbles.chrome.test.tsx

- `src/features/speech-bubble/feature-tests/ChartBarBubbles.chrome.test.tsx` の `chartBarBubbleEdge_absentWhenBubblesHidden`
- `src/features/speech-bubble/feature-tests/ChartBarBubbles.chrome.test.tsx` の `chartBarBubbleEdge_absentWhenTaskFiltered`
- `src/features/speech-bubble/feature-tests/ChartBarBubbles.chrome.test.tsx` の `chartBarBubbleEdge_absentWhenTaskRowCollapsed`
- `src/features/speech-bubble/feature-tests/ChartBarBubbles.chrome.test.tsx` の `chartBarBubbleEdge_absentWhileCollapsed`
- `src/features/speech-bubble/feature-tests/ChartBarBubbles.chrome.test.tsx` の `chartBarBubbleEdge_excludedFromMcpPng`
- `src/features/speech-bubble/feature-tests/ChartBarBubbles.chrome.test.tsx` の `chartBarBubbleTextAlign_menuSetsCenterAndRightOnBodyAndInput`
- `src/features/speech-bubble/feature-tests/ChartBarBubbles.chrome.test.tsx` の `chartBarBubble_edgeAndCornerHitsAtScale1`
- `src/features/speech-bubble/feature-tests/ChartBarBubbles.chrome.test.tsx` の `chartBarBubble_edgeHitIs12pxAtScale2`
- `src/features/speech-bubble/feature-tests/ChartBarBubbles.chrome.test.tsx` の `chartBarBubble_edgePointerDoesNotSelect`
- `src/features/speech-bubble/feature-tests/ChartBarBubbles.chrome.test.tsx` の `chartBarBubble_editBottomEdgePressCommitsAndKeepsSelection`
- `src/features/speech-bubble/feature-tests/ChartBarBubbles.chrome.test.tsx` の `chartBarBubble_editCornerPressCommitsAndKeepsSelection`
- `src/features/speech-bubble/feature-tests/ChartBarBubbles.chrome.test.tsx` の `chartBarBubble_editEdgeContextMenuDoesNotOpen`
- `src/features/speech-bubble/feature-tests/ChartBarBubbles.chrome.test.tsx` の `chartBarBubble_editEdgeDragDoesNotMove`
- `src/features/speech-bubble/feature-tests/ChartBarBubbles.chrome.test.tsx` の `chartBarBubble_editOtherBubbleTextPressCommitsAndKeepsSelection`
- `src/features/speech-bubble/feature-tests/ChartBarBubbles.chrome.test.tsx` の `chartBarBubble_editOutsidePressCommitsAndKeepsSelection`
- `src/features/speech-bubble/feature-tests/ChartBarBubbles.chrome.test.tsx` の `chartBarBubble_editShellPressCommitsAndKeepsSelection`
- `src/features/speech-bubble/feature-tests/ChartBarBubbles.chrome.test.tsx` の `chartBarBubble_editTopEdgePressCommitsAndKeepsSelection`
- `src/features/speech-bubble/feature-tests/ChartBarBubbles.chrome.test.tsx` の `chartBarBubble_linkModePointerUpDoesNotSelect`
- `src/features/speech-bubble/feature-tests/ChartBarBubbles.chrome.test.tsx` の `chartBarBubble_nonLeftEdgeDragDoesNotResize`
- `src/features/speech-bubble/feature-tests/ChartBarBubbles.chrome.test.tsx` の `chartBarBubble_selectedBottomEdgeDragMovesLikeBody`
- `src/features/speech-bubble/feature-tests/ChartBarBubbles.chrome.test.tsx` の `chartBarBubble_selectedTopEdgeDragMovesLikeBody`
- `src/features/speech-bubble/feature-tests/ChartBarBubbles.chrome.test.tsx` の `chartBarBubble_tailPointerDoesNotSelect`
- `src/features/speech-bubble/feature-tests/ChartBarBubbles.chrome.test.tsx` の `chartBarBubble_textPointerDoesNotSelect`
- `src/features/speech-bubble/feature-tests/ChartBarBubbles.chrome.test.tsx` の `chartBarBubble_unselectedRightEdgeDragAt3pxMovesNotWidth`
- `src/features/speech-bubble/feature-tests/ChartBarBubbles.chrome.test.tsx` の `chartBarChrome_boxAtLiteralPixelsWhenUiScale2`
- `src/features/speech-bubble/feature-tests/ChartBarBubbles.chrome.test.tsx` の `chartBarChrome_childExpandKeepsDraggedOffset`
- `src/features/speech-bubble/feature-tests/ChartBarBubbles.chrome.test.tsx` の `chartBarChrome_childExpandRestoresOffset`
- `src/features/speech-bubble/feature-tests/ChartBarBubbles.chrome.test.tsx` の `chartBarChrome_childHiddenWhenParentCollapsed`
- `src/features/speech-bubble/feature-tests/ChartBarBubbles.chrome.test.tsx` の `chartBarChrome_deleteTaskRemovesBubbleUndoRestores`
- `src/features/speech-bubble/feature-tests/ChartBarBubbles.chrome.test.tsx` の `chartBarChrome_hiddenWhenTaskFilteredOut`
- `src/features/speech-bubble/feature-tests/ChartBarBubbles.chrome.test.tsx` の `chartBarChrome_pointerDownDoesNotSelectInLinkMode`
- `src/features/speech-bubble/feature-tests/ChartBarBubbles.chrome.test.tsx` の `chartBarChrome_retargetDragClearsWindowSelection`
- `src/features/speech-bubble/feature-tests/ChartBarBubbles.chrome.test.tsx` の `chartBarChrome_showsRetargetHandleWhenSelected`
- `src/features/speech-bubble/feature-tests/ChartBarBubbles.chrome.test.tsx` の `interaction_bar_editOtherCollapseToggleContextMenuCommitsNoMenu`

### src/features/speech-bubble/feature-tests/ChartLinkBubbles.chrome.test.tsx

- `src/features/speech-bubble/feature-tests/ChartLinkBubbles.chrome.test.tsx` の `chartConnectionBubbleEdge_absentWhenEndpointFiltered`
- `src/features/speech-bubble/feature-tests/ChartLinkBubbles.chrome.test.tsx` の `chartConnectionBubbleEdge_absentWhileCollapsed`
- `src/features/speech-bubble/feature-tests/ChartLinkBubbles.chrome.test.tsx` の `chartConnectionBubbleEdge_excludedFromMcpPng`
- `src/features/speech-bubble/feature-tests/ChartLinkBubbles.chrome.test.tsx` の `chartConnectionBubbleTextAlign_menuSetsCenterAndRightOnBodyAndInput`
- `src/features/speech-bubble/feature-tests/ChartLinkBubbles.chrome.test.tsx` の `chartConnectionBubble_bodyDragAt2pxDoesNotMove`
- `src/features/speech-bubble/feature-tests/ChartLinkBubbles.chrome.test.tsx` の `chartConnectionBubble_bodyDragAt3pxMovesBox`
- `src/features/speech-bubble/feature-tests/ChartLinkBubbles.chrome.test.tsx` の `chartConnectionBubble_bodyDragCommitClearsExplanationAndUndoRestores`
- `src/features/speech-bubble/feature-tests/ChartLinkBubbles.chrome.test.tsx` の `chartConnectionBubble_dragAt3pxSelectsOnMove`
- `src/features/speech-bubble/feature-tests/ChartLinkBubbles.chrome.test.tsx` の `chartConnectionBubble_edgeAndCornerHitsAtScale1`
- `src/features/speech-bubble/feature-tests/ChartLinkBubbles.chrome.test.tsx` の `chartConnectionBubble_edgeHitIs12pxAtScale2`
- `src/features/speech-bubble/feature-tests/ChartLinkBubbles.chrome.test.tsx` の `chartConnectionBubble_edgePointerDoesNotSelect`
- `src/features/speech-bubble/feature-tests/ChartLinkBubbles.chrome.test.tsx` の `chartConnectionBubble_editBottomEdgePressCommitsAndKeepsSelection`
- `src/features/speech-bubble/feature-tests/ChartLinkBubbles.chrome.test.tsx` の `chartConnectionBubble_editCornerPressCommitsAndKeepsSelection`
- `src/features/speech-bubble/feature-tests/ChartLinkBubbles.chrome.test.tsx` の `chartConnectionBubble_editEdgeContextMenuDoesNotOpen`
- `src/features/speech-bubble/feature-tests/ChartLinkBubbles.chrome.test.tsx` の `chartConnectionBubble_editEdgeDragDoesNotMove`
- `src/features/speech-bubble/feature-tests/ChartLinkBubbles.chrome.test.tsx` の `chartConnectionBubble_editOtherBubbleTextPressCommitsAndKeepsSelection`
- `src/features/speech-bubble/feature-tests/ChartLinkBubbles.chrome.test.tsx` の `chartConnectionBubble_editOutsidePressCommitsAndKeepsSelection`
- `src/features/speech-bubble/feature-tests/ChartLinkBubbles.chrome.test.tsx` の `chartConnectionBubble_editShellPressCommitsAndKeepsSelection`
- `src/features/speech-bubble/feature-tests/ChartLinkBubbles.chrome.test.tsx` の `chartConnectionBubble_editTopEdgePressCommitsAndKeepsSelection`
- `src/features/speech-bubble/feature-tests/ChartLinkBubbles.chrome.test.tsx` の `chartConnectionBubble_escapeDuringMoveRestoresDxDyAndSelection`
- `src/features/speech-bubble/feature-tests/ChartLinkBubbles.chrome.test.tsx` の `chartConnectionBubble_nonLeftDragDoesNotMove`
- `src/features/speech-bubble/feature-tests/ChartLinkBubbles.chrome.test.tsx` の `chartConnectionBubble_nonLeftEdgeDragDoesNotResize`
- `src/features/speech-bubble/feature-tests/ChartLinkBubbles.chrome.test.tsx` の `chartConnectionBubble_nonLeftPointerDoesNotSelect`
- `src/features/speech-bubble/feature-tests/ChartLinkBubbles.chrome.test.tsx` の `chartConnectionBubble_pointerDownOnBodyDoesNotSelect`
- `src/features/speech-bubble/feature-tests/ChartLinkBubbles.chrome.test.tsx` の `chartConnectionBubble_releaseOnBodySelectsUnselected`
- `src/features/speech-bubble/feature-tests/ChartLinkBubbles.chrome.test.tsx` の `chartConnectionBubble_selectedBottomEdgeDragMovesLikeBody`
- `src/features/speech-bubble/feature-tests/ChartLinkBubbles.chrome.test.tsx` の `chartConnectionBubble_selectedBottomLeftCornerIgnoresVertical`
- `src/features/speech-bubble/feature-tests/ChartLinkBubbles.chrome.test.tsx` の `chartConnectionBubble_selectedBottomRightCornerIgnoresVertical`
- `src/features/speech-bubble/feature-tests/ChartLinkBubbles.chrome.test.tsx` の `chartConnectionBubble_selectedLeftEdgeDragKeepsRightEdge`
- `src/features/speech-bubble/feature-tests/ChartLinkBubbles.chrome.test.tsx` の `chartConnectionBubble_selectedLeftEdgeDragStopsAtWidth72`
- `src/features/speech-bubble/feature-tests/ChartLinkBubbles.chrome.test.tsx` の `chartConnectionBubble_selectedRightEdgeCommitClearsExplanationAndUndoRestoresWidth`
- `src/features/speech-bubble/feature-tests/ChartLinkBubbles.chrome.test.tsx` の `chartConnectionBubble_selectedRightEdgeDragWidensWidth`
- `src/features/speech-bubble/feature-tests/ChartLinkBubbles.chrome.test.tsx` の `chartConnectionBubble_selectedTopEdgeDragMovesLikeBody`
- `src/features/speech-bubble/feature-tests/ChartLinkBubbles.chrome.test.tsx` の `chartConnectionBubble_selectedTopLeftCornerIgnoresVertical`
- `src/features/speech-bubble/feature-tests/ChartLinkBubbles.chrome.test.tsx` の `chartConnectionBubble_selectedTopRightCornerIgnoresVertical`
- `src/features/speech-bubble/feature-tests/ChartLinkBubbles.chrome.test.tsx` の `chartConnectionBubble_shellDragPast3pxDoesNotMoveBox`
- `src/features/speech-bubble/feature-tests/ChartLinkBubbles.chrome.test.tsx` の `chartConnectionBubble_tailPointerDoesNotSelect`
- `src/features/speech-bubble/feature-tests/ChartLinkBubbles.chrome.test.tsx` の `chartConnectionBubble_textDragPast3pxMovesBox`
- `src/features/speech-bubble/feature-tests/ChartLinkBubbles.chrome.test.tsx` の `chartConnectionBubble_textPointerDoesNotSelect`
- `src/features/speech-bubble/feature-tests/ChartLinkBubbles.chrome.test.tsx` の `chartConnectionBubble_unselectedRightEdgeDragAt3pxMovesNotWidth`
- `src/features/speech-bubble/feature-tests/ChartLinkBubbles.chrome.test.tsx` の `chartConnectionBubble_unselectedTailHitStrokeIsDrawnWidth`
- `src/features/speech-bubble/feature-tests/ChartLinkBubbles.chrome.test.tsx` の `chartConnectionBubble_unselectedTailReleaseSelects`
- `src/features/speech-bubble/feature-tests/ChartLinkBubbles.chrome.test.tsx` の `chartConnectionChrome_boxAtLiteralPixelsWhenUiScale2`
- `src/features/speech-bubble/feature-tests/ChartLinkBubbles.chrome.test.tsx` の `chartConnectionChrome_childHiddenWhenParentCollapsed`
- `src/features/speech-bubble/feature-tests/ChartLinkBubbles.chrome.test.tsx` の `chartConnectionChrome_deleteEndpointRemovesBubbleOneUndo`
- `src/features/speech-bubble/feature-tests/ChartLinkBubbles.chrome.test.tsx` の `chartConnectionChrome_hiddenWhenBubblesHidden`
- `src/features/speech-bubble/feature-tests/ChartLinkBubbles.chrome.test.tsx` の `chartConnectionChrome_hiddenWhenEndpointFilteredOut`
- `src/features/speech-bubble/feature-tests/ChartLinkBubbles.chrome.test.tsx` の `chartConnectionChrome_pngIncludesBoxExcludesHandle`
- `src/features/speech-bubble/feature-tests/ChartLinkBubbles.chrome.test.tsx` の `chartConnectionChrome_retargetPreview_dropOutsideKeepsExplanation`
- `src/features/speech-bubble/feature-tests/ChartLinkBubbles.chrome.test.tsx` の `chartConnectionChrome_retargetPreview_followsPointerAndSnapsToCandidateCenter`
- `src/features/speech-bubble/feature-tests/ChartLinkBubbles.chrome.test.tsx` の `chartConnectionChrome_retargetPreview_omittedFromMcpPng`
- `src/features/speech-bubble/feature-tests/ChartLinkBubbles.chrome.test.tsx` の `chartConnectionChrome_retargetScalesHandleAtUiScale2`
- `src/features/speech-bubble/feature-tests/ChartLinkBubbles.chrome.test.tsx` の `chartConnectionChrome_showsRetargetHandleAtLiteralPixels`
- `src/features/speech-bubble/feature-tests/ChartLinkBubbles.chrome.test.tsx` の `chartPredecessorBubbleEdge_absentWhenEndpointFiltered`
- `src/features/speech-bubble/feature-tests/ChartLinkBubbles.chrome.test.tsx` の `chartPredecessorBubbleEdge_absentWhileCollapsed`
- `src/features/speech-bubble/feature-tests/ChartLinkBubbles.chrome.test.tsx` の `chartPredecessorBubbleEdge_excludedFromMcpPng`
- `src/features/speech-bubble/feature-tests/ChartLinkBubbles.chrome.test.tsx` の `chartPredecessorBubble_bodyDragAt2pxDoesNotMove`
- `src/features/speech-bubble/feature-tests/ChartLinkBubbles.chrome.test.tsx` の `chartPredecessorBubble_bodyDragAt3pxMovesBox`
- `src/features/speech-bubble/feature-tests/ChartLinkBubbles.chrome.test.tsx` の `chartPredecessorBubble_bodyDragCommitClearsExplanationAndUndoRestores`
- `src/features/speech-bubble/feature-tests/ChartLinkBubbles.chrome.test.tsx` の `chartPredecessorBubble_dragAt3pxSelectsOnMove`
- `src/features/speech-bubble/feature-tests/ChartLinkBubbles.chrome.test.tsx` の `chartPredecessorBubble_dragBlocksRowHoverAndPress`
- `src/features/speech-bubble/feature-tests/ChartLinkBubbles.chrome.test.tsx` の `chartPredecessorBubble_edgeAndCornerHitsAtScale1`
- `src/features/speech-bubble/feature-tests/ChartLinkBubbles.chrome.test.tsx` の `chartPredecessorBubble_edgeHitIs12pxAtScale2`
- `src/features/speech-bubble/feature-tests/ChartLinkBubbles.chrome.test.tsx` の `chartPredecessorBubble_edgePointerDoesNotSelect`
- `src/features/speech-bubble/feature-tests/ChartLinkBubbles.chrome.test.tsx` の `chartPredecessorBubble_editBottomEdgePressCommitsAndKeepsSelection`
- `src/features/speech-bubble/feature-tests/ChartLinkBubbles.chrome.test.tsx` の `chartPredecessorBubble_editCornerPressCommitsAndKeepsSelection`
- `src/features/speech-bubble/feature-tests/ChartLinkBubbles.chrome.test.tsx` の `chartPredecessorBubble_editEdgeContextMenuDoesNotOpen`
- `src/features/speech-bubble/feature-tests/ChartLinkBubbles.chrome.test.tsx` の `chartPredecessorBubble_editEdgeDragDoesNotMove`
- `src/features/speech-bubble/feature-tests/ChartLinkBubbles.chrome.test.tsx` の `chartPredecessorBubble_editOtherBubbleTextPressCommitsAndKeepsSelection`
- `src/features/speech-bubble/feature-tests/ChartLinkBubbles.chrome.test.tsx` の `chartPredecessorBubble_editOutsidePressCommitsAndKeepsSelection`
- `src/features/speech-bubble/feature-tests/ChartLinkBubbles.chrome.test.tsx` の `chartPredecessorBubble_editShellPressCommitsAndKeepsSelection`
- `src/features/speech-bubble/feature-tests/ChartLinkBubbles.chrome.test.tsx` の `chartPredecessorBubble_editTopEdgePressCommitsAndKeepsSelection`
- `src/features/speech-bubble/feature-tests/ChartLinkBubbles.chrome.test.tsx` の `chartPredecessorBubble_escapeDuringMoveRestoresDxDyAndSelection`
- `src/features/speech-bubble/feature-tests/ChartLinkBubbles.chrome.test.tsx` の `chartPredecessorBubble_escapeDuringRetargetRestoresTarget`
- `src/features/speech-bubble/feature-tests/ChartLinkBubbles.chrome.test.tsx` の `chartPredecessorBubble_escapeDuringWidthResizeRestoresWidth`
- `src/features/speech-bubble/feature-tests/ChartLinkBubbles.chrome.test.tsx` の `chartPredecessorBubble_nonLeftDragDoesNotMove`
- `src/features/speech-bubble/feature-tests/ChartLinkBubbles.chrome.test.tsx` の `chartPredecessorBubble_nonLeftEdgeDragDoesNotResize`
- `src/features/speech-bubble/feature-tests/ChartLinkBubbles.chrome.test.tsx` の `chartPredecessorBubble_nonLeftPointerDoesNotSelect`
- `src/features/speech-bubble/feature-tests/ChartLinkBubbles.chrome.test.tsx` の `chartPredecessorBubble_pointerDownOnBodyDoesNotSelect`
- `src/features/speech-bubble/feature-tests/ChartLinkBubbles.chrome.test.tsx` の `chartPredecessorBubble_releaseOnBodySelectsUnselected`
- `src/features/speech-bubble/feature-tests/ChartLinkBubbles.chrome.test.tsx` の `chartPredecessorBubble_selectedBottomEdgeDragMovesLikeBody`
- `src/features/speech-bubble/feature-tests/ChartLinkBubbles.chrome.test.tsx` の `chartPredecessorBubble_selectedBottomLeftCornerIgnoresVertical`
- `src/features/speech-bubble/feature-tests/ChartLinkBubbles.chrome.test.tsx` の `chartPredecessorBubble_selectedBottomRightCornerIgnoresVertical`
- `src/features/speech-bubble/feature-tests/ChartLinkBubbles.chrome.test.tsx` の `chartPredecessorBubble_selectedLeftEdgeDragKeepsRightEdge`
- `src/features/speech-bubble/feature-tests/ChartLinkBubbles.chrome.test.tsx` の `chartPredecessorBubble_selectedLeftEdgeDragStopsAtWidth72`
- `src/features/speech-bubble/feature-tests/ChartLinkBubbles.chrome.test.tsx` の `chartPredecessorBubble_selectedRightEdgeCommitClearsExplanationAndUndoRestoresWidth`
- `src/features/speech-bubble/feature-tests/ChartLinkBubbles.chrome.test.tsx` の `chartPredecessorBubble_selectedRightEdgeDragWidensWidth`
- `src/features/speech-bubble/feature-tests/ChartLinkBubbles.chrome.test.tsx` の `chartPredecessorBubble_selectedTopEdgeDragMovesLikeBody`
- `src/features/speech-bubble/feature-tests/ChartLinkBubbles.chrome.test.tsx` の `chartPredecessorBubble_selectedTopLeftCornerIgnoresVertical`
- `src/features/speech-bubble/feature-tests/ChartLinkBubbles.chrome.test.tsx` の `chartPredecessorBubble_selectedTopRightCornerIgnoresVertical`
- `src/features/speech-bubble/feature-tests/ChartLinkBubbles.chrome.test.tsx` の `chartPredecessorBubble_shellDragPast3pxDoesNotMoveBox`
- `src/features/speech-bubble/feature-tests/ChartLinkBubbles.chrome.test.tsx` の `chartPredecessorBubble_tailPointerDoesNotSelect`
- `src/features/speech-bubble/feature-tests/ChartLinkBubbles.chrome.test.tsx` の `chartPredecessorBubble_textDragPast3pxMovesBox`
- `src/features/speech-bubble/feature-tests/ChartLinkBubbles.chrome.test.tsx` の `chartPredecessorBubble_textPointerDoesNotSelect`
- `src/features/speech-bubble/feature-tests/ChartLinkBubbles.chrome.test.tsx` の `chartPredecessorBubble_unselectedRightEdgeDragAt3pxMovesNotWidth`
- `src/features/speech-bubble/feature-tests/ChartLinkBubbles.chrome.test.tsx` の `chartPredecessorBubble_unselectedTailHitStrokeIsDrawnWidth`
- `src/features/speech-bubble/feature-tests/ChartLinkBubbles.chrome.test.tsx` の `chartPredecessorBubble_unselectedTailReleaseSelects`
- `src/features/speech-bubble/feature-tests/ChartLinkBubbles.chrome.test.tsx` の `chartPredecessorChrome_boxAtLiteralPixelsWhenUiScale2`
- `src/features/speech-bubble/feature-tests/ChartLinkBubbles.chrome.test.tsx` の `chartPredecessorChrome_childHiddenWhenParentCollapsed`
- `src/features/speech-bubble/feature-tests/ChartLinkBubbles.chrome.test.tsx` の `chartPredecessorChrome_editPlanClearPredecessorsRemovesBubbleUndoRestores`
- `src/features/speech-bubble/feature-tests/ChartLinkBubbles.chrome.test.tsx` の `chartPredecessorChrome_hiddenWhenBubblesHidden`
- `src/features/speech-bubble/feature-tests/ChartLinkBubbles.chrome.test.tsx` の `chartPredecessorChrome_hiddenWhenEndpointFilteredOut`
- `src/features/speech-bubble/feature-tests/ChartLinkBubbles.chrome.test.tsx` の `chartPredecessorChrome_pngIncludesBoxExcludesHandle`
- `src/features/speech-bubble/feature-tests/ChartLinkBubbles.chrome.test.tsx` の `chartPredecessorChrome_showsRetargetHandleWhenSelected`

### src/features/speech-bubble/feature-tests/ChartMilestoneBubbles.chrome.test.tsx

- `src/features/speech-bubble/feature-tests/ChartMilestoneBubbles.chrome.test.tsx` の `chartMilestoneBubbleEdge_absentWhenBubblesHidden`
- `src/features/speech-bubble/feature-tests/ChartMilestoneBubbles.chrome.test.tsx` の `chartMilestoneBubbleEdge_absentWhileCollapsed`
- `src/features/speech-bubble/feature-tests/ChartMilestoneBubbles.chrome.test.tsx` の `chartMilestoneBubbleEdge_excludedFromMcpPng`
- `src/features/speech-bubble/feature-tests/ChartMilestoneBubbles.chrome.test.tsx` の `chartMilestoneBubbleEdge_staysWhenTaskRowCollapsed`
- `src/features/speech-bubble/feature-tests/ChartMilestoneBubbles.chrome.test.tsx` の `chartMilestoneBubbleTextAlign_menuSetsCenterAndRightOnBodyAndInput`
- `src/features/speech-bubble/feature-tests/ChartMilestoneBubbles.chrome.test.tsx` の `chartMilestoneBubble_bodyDragAt2pxDoesNotMove`
- `src/features/speech-bubble/feature-tests/ChartMilestoneBubbles.chrome.test.tsx` の `chartMilestoneBubble_bodyDragAt3pxMovesBox`
- `src/features/speech-bubble/feature-tests/ChartMilestoneBubbles.chrome.test.tsx` の `chartMilestoneBubble_bodyDragCommitClearsExplanationAndUndoRestores`
- `src/features/speech-bubble/feature-tests/ChartMilestoneBubbles.chrome.test.tsx` の `chartMilestoneBubble_dragAt3pxSelectsOnMove`
- `src/features/speech-bubble/feature-tests/ChartMilestoneBubbles.chrome.test.tsx` の `chartMilestoneBubble_dragBlocksRowHoverAndPress`
- `src/features/speech-bubble/feature-tests/ChartMilestoneBubbles.chrome.test.tsx` の `chartMilestoneBubble_edgeAndCornerHitsAtScale1`
- `src/features/speech-bubble/feature-tests/ChartMilestoneBubbles.chrome.test.tsx` の `chartMilestoneBubble_edgeHitIs12pxAtScale2`
- `src/features/speech-bubble/feature-tests/ChartMilestoneBubbles.chrome.test.tsx` の `chartMilestoneBubble_edgePointerDoesNotSelect`
- `src/features/speech-bubble/feature-tests/ChartMilestoneBubbles.chrome.test.tsx` の `chartMilestoneBubble_editBottomEdgePressCommitsAndKeepsSelection`
- `src/features/speech-bubble/feature-tests/ChartMilestoneBubbles.chrome.test.tsx` の `chartMilestoneBubble_editCornerPressCommitsAndKeepsSelection`
- `src/features/speech-bubble/feature-tests/ChartMilestoneBubbles.chrome.test.tsx` の `chartMilestoneBubble_editEdgeContextMenuDoesNotOpen`
- `src/features/speech-bubble/feature-tests/ChartMilestoneBubbles.chrome.test.tsx` の `chartMilestoneBubble_editEdgeDragDoesNotMove`
- `src/features/speech-bubble/feature-tests/ChartMilestoneBubbles.chrome.test.tsx` の `chartMilestoneBubble_editOtherBubbleTextPressCommitsAndKeepsSelection`
- `src/features/speech-bubble/feature-tests/ChartMilestoneBubbles.chrome.test.tsx` の `chartMilestoneBubble_editOutsidePressCommitsAndKeepsSelection`
- `src/features/speech-bubble/feature-tests/ChartMilestoneBubbles.chrome.test.tsx` の `chartMilestoneBubble_editShellPressCommitsAndKeepsSelection`
- `src/features/speech-bubble/feature-tests/ChartMilestoneBubbles.chrome.test.tsx` の `chartMilestoneBubble_editTopEdgePressCommitsAndKeepsSelection`
- `src/features/speech-bubble/feature-tests/ChartMilestoneBubbles.chrome.test.tsx` の `chartMilestoneBubble_escapeDuringMoveRestoresDxDyAndSelection`
- `src/features/speech-bubble/feature-tests/ChartMilestoneBubbles.chrome.test.tsx` の `chartMilestoneBubble_escapeDuringRetargetRestoresTarget`
- `src/features/speech-bubble/feature-tests/ChartMilestoneBubbles.chrome.test.tsx` の `chartMilestoneBubble_escapeDuringWidthResizeRestoresWidth`
- `src/features/speech-bubble/feature-tests/ChartMilestoneBubbles.chrome.test.tsx` の `chartMilestoneBubble_nonLeftDragDoesNotMove`
- `src/features/speech-bubble/feature-tests/ChartMilestoneBubbles.chrome.test.tsx` の `chartMilestoneBubble_nonLeftEdgeDragDoesNotResize`
- `src/features/speech-bubble/feature-tests/ChartMilestoneBubbles.chrome.test.tsx` の `chartMilestoneBubble_nonLeftPointerDoesNotSelect`
- `src/features/speech-bubble/feature-tests/ChartMilestoneBubbles.chrome.test.tsx` の `chartMilestoneBubble_pointerDownOnBodyDoesNotSelect`
- `src/features/speech-bubble/feature-tests/ChartMilestoneBubbles.chrome.test.tsx` の `chartMilestoneBubble_releaseOnBodySelectsUnselected`
- `src/features/speech-bubble/feature-tests/ChartMilestoneBubbles.chrome.test.tsx` の `chartMilestoneBubble_selectedBottomEdgeDragMovesLikeBody`
- `src/features/speech-bubble/feature-tests/ChartMilestoneBubbles.chrome.test.tsx` の `chartMilestoneBubble_selectedBottomLeftCornerIgnoresVertical`
- `src/features/speech-bubble/feature-tests/ChartMilestoneBubbles.chrome.test.tsx` の `chartMilestoneBubble_selectedBottomRightCornerIgnoresVertical`
- `src/features/speech-bubble/feature-tests/ChartMilestoneBubbles.chrome.test.tsx` の `chartMilestoneBubble_selectedLeftEdgeDragKeepsRightEdge`
- `src/features/speech-bubble/feature-tests/ChartMilestoneBubbles.chrome.test.tsx` の `chartMilestoneBubble_selectedLeftEdgeDragStopsAtWidth72`
- `src/features/speech-bubble/feature-tests/ChartMilestoneBubbles.chrome.test.tsx` の `chartMilestoneBubble_selectedRightEdgeCommitClearsExplanationAndUndoRestoresWidth`
- `src/features/speech-bubble/feature-tests/ChartMilestoneBubbles.chrome.test.tsx` の `chartMilestoneBubble_selectedRightEdgeDragWidensWidth`
- `src/features/speech-bubble/feature-tests/ChartMilestoneBubbles.chrome.test.tsx` の `chartMilestoneBubble_selectedTopEdgeDragMovesLikeBody`
- `src/features/speech-bubble/feature-tests/ChartMilestoneBubbles.chrome.test.tsx` の `chartMilestoneBubble_selectedTopLeftCornerIgnoresVertical`
- `src/features/speech-bubble/feature-tests/ChartMilestoneBubbles.chrome.test.tsx` の `chartMilestoneBubble_selectedTopRightCornerIgnoresVertical`
- `src/features/speech-bubble/feature-tests/ChartMilestoneBubbles.chrome.test.tsx` の `chartMilestoneBubble_shellDragPast3pxDoesNotMoveBox`
- `src/features/speech-bubble/feature-tests/ChartMilestoneBubbles.chrome.test.tsx` の `chartMilestoneBubble_tailPointerDoesNotSelect`
- `src/features/speech-bubble/feature-tests/ChartMilestoneBubbles.chrome.test.tsx` の `chartMilestoneBubble_textDragPast3pxMovesBox`
- `src/features/speech-bubble/feature-tests/ChartMilestoneBubbles.chrome.test.tsx` の `chartMilestoneBubble_textPointerDoesNotSelect`
- `src/features/speech-bubble/feature-tests/ChartMilestoneBubbles.chrome.test.tsx` の `chartMilestoneBubble_unselectedRightEdgeDragAt3pxMovesNotWidth`
- `src/features/speech-bubble/feature-tests/ChartMilestoneBubbles.chrome.test.tsx` の `chartMilestoneBubble_unselectedTailHitStrokeIsDrawnWidth`
- `src/features/speech-bubble/feature-tests/ChartMilestoneBubbles.chrome.test.tsx` の `chartMilestoneBubble_unselectedTailReleaseSelects`
- `src/features/speech-bubble/feature-tests/ChartMilestoneBubbles.chrome.test.tsx` の `chartMilestoneChrome_boxAtLiteralPixelsWhenUiScale2`
- `src/features/speech-bubble/feature-tests/ChartMilestoneBubbles.chrome.test.tsx` の `chartMilestoneChrome_childHiddenWhenParentCollapsed`
- `src/features/speech-bubble/feature-tests/ChartMilestoneBubbles.chrome.test.tsx` の `chartMilestoneChrome_hiddenWhenBubblesHidden`
- `src/features/speech-bubble/feature-tests/ChartMilestoneBubbles.chrome.test.tsx` の `chartMilestoneChrome_hiddenWhenMilestoneDisplayOff`
- `src/features/speech-bubble/feature-tests/ChartMilestoneBubbles.chrome.test.tsx` の `chartMilestoneChrome_pngIncludesBoxExcludesHandle`
- `src/features/speech-bubble/feature-tests/ChartMilestoneBubbles.chrome.test.tsx` の `chartMilestoneChrome_showsRetargetHandleWhenSelected`
- `src/features/speech-bubble/feature-tests/ChartMilestoneBubbles.chrome.test.tsx` の `chartMilestoneChrome_staysWhenTaskRowCollapsed`
- `src/features/speech-bubble/feature-tests/ChartMilestoneBubbles.chrome.test.tsx` の `chartMilestoneCollapsedPlus_keepsSelectionAndShowsNoTail`
- `src/features/speech-bubble/feature-tests/ChartMilestoneBubbles.chrome.test.tsx` の `chartMilestoneUnselectedTail_staysWhenTaskRowCollapsed`

### src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx

- `src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` の `Escape restores edit text; composing Enter does not commit`
- `src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` の `add then Enter commits; Shift+Enter keeps edit mode open`
- `src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` の `bubbleOnBubble_collapseParent_hidesChildDom_keepsTwoBubblesInDocument`
- `src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` の `bubbleOnBubble_dropOnSelfReverts`
- `src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` の `bubbleOnBubble_expandKeepsDraggedChildOffset`
- `src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` の `bubbleOnBubble_expandRestoresChildOffset`
- `src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` の `clears bubble selection when clicking a row outside the bubble`
- `src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` の `collapseMarker_replacesBubbleBodyUntilKeyboardExpands`
- `src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` の `collapseToggleButton_collapsesThenPlusExpands`
- `src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` の `creates, edits, drags, undoes, deletes, and hides culled bubbles`
- `src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` の `deletes only the selected bubble with Delete and restores task delete after deselect`
- `src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` の `does not auto-select bubbles on load and Delete removes nothing`
- `src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` の `does not auto-select or open text editor after MCP addBubble`
- `src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` の `explanationBanner_pointerDoesNotSelectText`
- `src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` の `hover alone does not edit; Delete while editing does not delete bubble`
- `src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` の `interaction_sidebar_editOtherCollapseToggleButton0StillToggles`
- `src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` の `interaction_sidebar_editOtherCollapseToggleContextMenuCommitsNoMenu`
- `src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` の `reselects restored middle bubble after undo so Delete removes it only`
- `src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` の `retargetBubble_clearsExplanationWhenCommitSucceeds`
- `src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` の `retargetBubble_dropElsewhereLeavesDocumentUnchanged`
- `src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` の `retargetBubble_dropOnRowKeepsScreenPosition`
- `src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` の `retargetBubble_dropOutsideRadiusKeepsExplanationBand`
- `src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` の `retargetBubble_isOneUndoStep`
- `src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` の `retargetBubble_keepsExplanationBandDuringDrag`
- `src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` の `rowNameDialog_keepsNameSelection`
- `src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` の `searchInput_copyAndPasteKeepSelection`
- `src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` の `searchInput_keepsTextSelection`
- `src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` の `shows the new bubble when addBubble arrives while bubbles are hidden`
- `src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` の `sidebarBubbleEdge_absentWhenBubblesHidden`
- `src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` の `sidebarBubbleEdge_absentWhileCollapsed`
- `src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` の `sidebarBubbleEdge_excludedFromMcpPng`
- `src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` の `sidebarBubbleEdge_hiddenWhenRowCollapsed`
- `src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` の `sidebarBubbleEdge_hiddenWhenRowFiltered`
- `src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` の `sidebarBubbleEdge_hitIs12pxAndCorner20pxAtScale2`
- `src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` の `sidebarBubbleEdge_omittedFromExportHtml`
- `src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` の `sidebarBubbleTextAlign_centerBodyAlignUnchangedAtDisplayScale2`
- `src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` の `sidebarBubbleTextAlign_centerStaysDuringExplanation`
- `src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` の `sidebarBubbleTextAlign_collapsedPlusUnchanged`
- `src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` の `sidebarBubbleTextAlign_defaultOmitsFileKeyAndKeepsStart`
- `src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` の `sidebarBubbleTextAlign_editPlanSetsCenterOnBody`
- `src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` の `sidebarBubbleTextAlign_menuSetsCenterAndRightOnBodyAndInput`
- `src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` の `sidebarBubbleTextAlign_saveAndReopenKeepsCenter`
- `src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` の `sidebarBubbleTextAlign_undoRedoAndUnsavedMark`
- `src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` の `sidebarBubble_dragAt2pxStaysUnselectedUntilUp`
- `src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` の `sidebarBubble_dragAt3pxSelectsOnMove`
- `src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` の `sidebarBubble_dragReleaseOutsideKeepsSelection`
- `src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` の `sidebarBubble_edgeAndCornerHitsAtScale1`
- `src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` の `sidebarBubble_edgePointerDoesNotSelect`
- `src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` の `sidebarBubble_editBottomEdgePressCommitsAndKeepsSelection`
- `src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` の `sidebarBubble_editCornerPressCommitsAndKeepsSelection`
- `src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` の `sidebarBubble_editCtrlEdgePressCommitsSingleSelection`
- `src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` の `sidebarBubble_editCtrlEnterCommitsChangedText`
- `src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` の `sidebarBubble_editEdgeContextMenuDoesNotOpen`
- `src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` の `sidebarBubble_editEdgeDragDoesNotMove`
- `src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` の `sidebarBubble_editEnterCommitsChangedText`
- `src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` の `sidebarBubble_editEscapeRestoresOriginalText`
- `src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` の `sidebarBubble_editHidesHandleAndDoesNotMoveFocus`
- `src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` の `sidebarBubble_editImeEnterKeepsEditing`
- `src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` の `sidebarBubble_editMetaEdgePressCommitsSingleSelection`
- `src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` の `sidebarBubble_editMetaEnterCommitsChangedText`
- `src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` の `sidebarBubble_editOtherBubbleTextPressCommitsAndKeepsSelection`
- `src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` の `sidebarBubble_editOtherToggleKeepsEditingAndCollapses`
- `src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` の `sidebarBubble_editOutsidePressCommitsAndKeepsSelection`
- `src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` の `sidebarBubble_editReeditTextareaContextMenuNotPrevented`
- `src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` の `sidebarBubble_editShellPressCommitsAndKeepsSelection`
- `src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` の `sidebarBubble_editShiftEdgePressCommitsSingleSelection`
- `src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` の `sidebarBubble_editTopEdgePressCommitsAndKeepsSelection`
- `src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` の `sidebarBubble_editorKeepsTextSelection`
- `src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` の `sidebarBubble_escapeBefore3pxOnBodyStillSelects`
- `src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` の `sidebarBubble_escapeDuringMoveRestoresDxDyAndSelection`
- `src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` の `sidebarBubble_escapeDuringMoveWithFirstRunCardRestoresDxDy`
- `src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` の `sidebarBubble_escapeDuringRetargetRestoresTargetAndSelection`
- `src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` の `sidebarBubble_escapeDuringWidthResizeBefore3pxRestoresWidth`
- `src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` の `sidebarBubble_escapeDuringWidthResizeRestoresWidth`
- `src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` の `sidebarBubble_escapeOnSelectedTailAtZeroPxRestoresTarget`
- `src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` の `sidebarBubble_nonLeftEdgeDragDoesNotResize`
- `src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` の `sidebarBubble_nonLeftPointerDoesNotSelect`
- `src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` の `sidebarBubble_outsidePointerUpClearsOnRelease`
- `src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` の `sidebarBubble_outsidePointerUpOnTailClassKeepsSelection`
- `src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` の `sidebarBubble_pointerDownOnBodyDoesNotSelect`
- `src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` の `sidebarBubble_releaseOnBodySelectsUnselected`
- `src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` の `sidebarBubble_resizeHandleReleaseSelectsWithoutWidthCommit`
- `src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` の `sidebarBubble_resizeHandleReturnUnder3pxDoesNotCommitWidth`
- `src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` の `sidebarBubble_retargetCandidateActivatesWhileOtherBubbleDoesNot`
- `src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` の `sidebarBubble_selectedBottomEdgeDragMovesLikeBody`
- `src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` の `sidebarBubble_selectedBottomLeftCornerIgnoresVertical`
- `src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` の `sidebarBubble_selectedBottomRightCornerIgnoresVertical`
- `src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` の `sidebarBubble_selectedLeftEdgeDragKeepsRightEdge`
- `src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` の `sidebarBubble_selectedLeftEdgeDragStopsAtWidth72`
- `src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` の `sidebarBubble_selectedRightEdgeCommitClearsExplanationAndUndoRestoresWidth`
- `src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` の `sidebarBubble_selectedRightEdgeDragWidensWidth`
- `src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` の `sidebarBubble_selectedTopEdgeDragMovesLikeBody`
- `src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` の `sidebarBubble_selectedTopLeftCornerIgnoresVertical`
- `src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` の `sidebarBubble_selectedTopRightCornerIgnoresVertical`
- `src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` の `sidebarBubble_shellReleaseSelectsUnselected`
- `src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` の `sidebarBubble_tailPointerDoesNotSelect`
- `src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` の `sidebarBubble_textDragStartDoesNotOpenDropError`
- `src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` の `sidebarBubble_textPointerDoesNotSelect`
- `src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` の `sidebarBubble_textReleaseSelectsUnselected`
- `src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` の `sidebarBubble_unselectedRightEdgeDragAt3pxMovesNotWidth`
- `src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` の `sidebarBubble_unselectedTailDragAt3pxSelectsAndStays`
- `src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` の `sidebarBubble_unselectedTailHitMatchesDrawnLine`
- `src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` の `sidebarBubble_unselectedTailReleaseClearsPendingRetarget`
- `src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` の `sidebarBubble_unselectedTailReleaseSelects`
- `src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` の `sidebarBubble_widthFloorKeepsFullText`
- `src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` の `sidebarChildRetarget_dropOnRightMidpointCommitsBar`
- `src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` の `sidebarChildRetarget_showsFourBarCandidates`
- `src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` の `sidebarCollapsedPlus_keepsSelectionAndShowsNoTail`
- `src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` の `sidebarRowRetarget_showsFourBarCandidates`
- `src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` の `sidebarUnselectedTail_absentWhenBubblesHidden`
- `src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` の `sidebarUnselectedTail_absentWhileCollapsed`
- `src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` の `sidebarUnselectedTail_excludedFromMcpPng`
- `src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` の `sidebarUnselectedTail_hiddenWhenRowCollapsed`
- `src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` の `sidebarUnselectedTail_hiddenWhenRowFiltered`
- `src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` の `sidebarUnselectedTail_omittedFromExportHtml`
- `src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` の `sidebarUnselectedTail_staysDuringExplanationAndSelectDoesNotClearBand`
- `src/features/speech-bubble/feature-tests/Sidebar.bubbles.dom.test.tsx` の `sidebarUnselectedTail_strokeStays1_5AtScale2`

### src/features/speech-bubble/feature-tests/SidebarBubbles.chrome.test.tsx

- `src/features/speech-bubble/feature-tests/SidebarBubbles.chrome.test.tsx` の `speechBubbleChrome_editTextareaKeepsFillAndTextColor`
- `src/features/speech-bubble/feature-tests/SidebarBubbles.chrome.test.tsx` の `speechBubbleChrome_collapsedMarkerUsesFillAndTextColor`
- `src/features/speech-bubble/feature-tests/SidebarBubbles.chrome.test.tsx` の `speechBubbleChrome_appliesBoldAndFontSize`
- `src/features/speech-bubble/feature-tests/SidebarBubbles.chrome.test.tsx` の `speechBubbleChrome_scalesFontSizeWithUiScale`
- `src/features/speech-bubble/feature-tests/SidebarBubbles.chrome.test.tsx` の `speechBubbleChrome_editTextareaKeepsBoldAndFontSize`
- `src/features/speech-bubble/feature-tests/SidebarBubbles.chrome.test.tsx` の `speechBubbleChrome_showsRetargetHandleWhenSelected`
- `src/features/speech-bubble/feature-tests/SidebarBubbles.chrome.test.tsx` の `speechBubbleChrome_hidesHandleWhenBubblesHidden`
- `src/features/speech-bubble/feature-tests/SidebarBubbles.chrome.test.tsx` の `speechBubbleChrome_handleScalesWithUiScale`
- `src/features/speech-bubble/feature-tests/SidebarBubbles.chrome.test.tsx` の `speechBubbleChrome_showsRetargetHandleOnCollapsedMarker`
- `src/features/speech-bubble/feature-tests/SidebarBubbles.chrome.test.tsx` の `speechBubbleChrome_retargetScalesHandleCandidateAndSnapRadiusAtUiScale2`
- `src/features/speech-bubble/feature-tests/SidebarBubbles.chrome.test.tsx` の `speechBubbleChrome_retargetHitIs24AtScale1And48AtScale2`
- `src/features/speech-bubble/feature-tests/SidebarBubbles.chrome.test.tsx` の `speechBubbleChrome_collapsedRetargetHandleAlignsWithAttachPoint`
- `src/features/speech-bubble/feature-tests/SidebarBubbles.chrome.test.tsx` の `speechBubbleChrome_hidesRetargetHandleInLinkMode`
- `src/features/speech-bubble/feature-tests/SidebarBubbles.chrome.test.tsx` の `speechBubbleChrome_childHiddenWhenParentRowCollapsed`
- `src/features/speech-bubble/feature-tests/SidebarBubbles.chrome.test.tsx` の `speechBubbleChrome_childBoxMatchesLayoutAtUiScale2`
- `src/features/speech-bubble/feature-tests/SidebarBubbles.chrome.test.tsx` の `speechBubbleChrome_childBubbleBodyIncludedForMcpPng`
- `src/features/speech-bubble/feature-tests/SidebarBubbles.chrome.test.tsx` の `speechBubbleChrome_bubbleMidpointCandidatesAtEdgeCenters`
- `src/features/speech-bubble/feature-tests/SidebarBubbles.chrome.test.tsx` の `speechBubbleChrome_showsFourMidpointsWhileNearBubble`
- `src/features/speech-bubble/feature-tests/SidebarBubbles.chrome.test.tsx` の `speechBubbleChrome_retargetDragClearsWindowSelection`
- `src/features/speech-bubble/feature-tests/SidebarBubbles.chrome.test.tsx` の `speechBubbleChrome_editorKeepsTextSelection`

### src/features/speech-bubble/feature-tests/SpeechBubbleBorderContrast.dom.test.tsx

- `src/features/speech-bubble/feature-tests/SpeechBubbleBorderContrast.dom.test.tsx` の `speechBubbleBorderContrast_oldDarkBorderWouldFailContrast`

### src/features/speech-bubble/feature-tests/SpeechBubbleCollapseClearance.dom.test.tsx

- `src/features/speech-bubble/feature-tests/SpeechBubbleCollapseClearance.dom.test.tsx` の `speechBubbleCollapseClearance_bodyAndTextareaReserveToggleAtFivePlaces`
- `src/features/speech-bubble/feature-tests/SpeechBubbleCollapseClearance.dom.test.tsx` の `speechBubbleCollapseClearance_paddingScalesAtUiScale2`

### src/features/speech-bubble/feature-tests/SpeechBubbleEditChartHit.dom.test.tsx

- `src/features/speech-bubble/feature-tests/SpeechBubbleEditChartHit.dom.test.tsx` の `chartConnectionBubble_editArcPressCommitsAndKeepsSelection`
- `src/features/speech-bubble/feature-tests/SpeechBubbleEditChartHit.dom.test.tsx` の `chartMilestoneBubble_editDiamondPressCommitsAndKeepsSelection`
- `src/features/speech-bubble/feature-tests/SpeechBubbleEditChartHit.dom.test.tsx` の `chartPredecessorBubble_editLinePressCommitsAndKeepsSelection`

### src/features/speech-bubble/feature-tests/SpeechBubbleEditPress.dom.test.tsx

- `src/features/speech-bubble/feature-tests/SpeechBubbleEditPress.dom.test.tsx` の `editPress_bar_blankTextNotSaved`
- `src/features/speech-bubble/feature-tests/SpeechBubbleEditPress.dom.test.tsx` の `editPress_bar_diffStripHandleClickRuns`
- `src/features/speech-bubble/feature-tests/SpeechBubbleEditPress.dom.test.tsx` の `editPress_bar_otherBarPressCommitsAndKeepsSelection`
- `src/features/speech-bubble/feature-tests/SpeechBubbleEditPress.dom.test.tsx` の `editPress_bar_secondRowClickSelectsRow`
- `src/features/speech-bubble/feature-tests/SpeechBubbleEditPress.dom.test.tsx` の `editPress_bar_textareaContextMenuKeepsEditing`
- `src/features/speech-bubble/feature-tests/SpeechBubbleEditPress.dom.test.tsx` の `editPress_bar_textareaPointerDownKeepsEditing`
- `src/features/speech-bubble/feature-tests/SpeechBubbleEditPress.dom.test.tsx` の `editPress_bar_todayClickRuns`
- `src/features/speech-bubble/feature-tests/SpeechBubbleEditPress.dom.test.tsx` の `editPress_bar_unchangedTextLeavesUndoDisabled`
- `src/features/speech-bubble/feature-tests/SpeechBubbleEditPress.dom.test.tsx` の `editPress_bar_undoClickRuns`
- `src/features/speech-bubble/feature-tests/SpeechBubbleEditPress.dom.test.tsx` の `editPress_connection_blankTextNotSaved`
- `src/features/speech-bubble/feature-tests/SpeechBubbleEditPress.dom.test.tsx` の `editPress_connection_diffStripHandleClickRuns`
- `src/features/speech-bubble/feature-tests/SpeechBubbleEditPress.dom.test.tsx` の `editPress_connection_otherBarPressCommitsAndKeepsSelection`
- `src/features/speech-bubble/feature-tests/SpeechBubbleEditPress.dom.test.tsx` の `editPress_connection_secondRowClickSelectsRow`
- `src/features/speech-bubble/feature-tests/SpeechBubbleEditPress.dom.test.tsx` の `editPress_connection_textareaContextMenuKeepsEditing`
- `src/features/speech-bubble/feature-tests/SpeechBubbleEditPress.dom.test.tsx` の `editPress_connection_textareaPointerDownKeepsEditing`
- `src/features/speech-bubble/feature-tests/SpeechBubbleEditPress.dom.test.tsx` の `editPress_connection_todayClickRuns`
- `src/features/speech-bubble/feature-tests/SpeechBubbleEditPress.dom.test.tsx` の `editPress_connection_unchangedTextLeavesUndoDisabled`
- `src/features/speech-bubble/feature-tests/SpeechBubbleEditPress.dom.test.tsx` の `editPress_connection_undoClickRuns`
- `src/features/speech-bubble/feature-tests/SpeechBubbleEditPress.dom.test.tsx` の `editPress_milestone_blankTextNotSaved`
- `src/features/speech-bubble/feature-tests/SpeechBubbleEditPress.dom.test.tsx` の `editPress_milestone_diffStripHandleClickRuns`
- `src/features/speech-bubble/feature-tests/SpeechBubbleEditPress.dom.test.tsx` の `editPress_milestone_otherBarPressCommitsAndKeepsSelection`
- `src/features/speech-bubble/feature-tests/SpeechBubbleEditPress.dom.test.tsx` の `editPress_milestone_secondRowClickSelectsRow`
- `src/features/speech-bubble/feature-tests/SpeechBubbleEditPress.dom.test.tsx` の `editPress_milestone_textareaContextMenuKeepsEditing`
- `src/features/speech-bubble/feature-tests/SpeechBubbleEditPress.dom.test.tsx` の `editPress_milestone_textareaPointerDownKeepsEditing`
- `src/features/speech-bubble/feature-tests/SpeechBubbleEditPress.dom.test.tsx` の `editPress_milestone_todayClickRuns`
- `src/features/speech-bubble/feature-tests/SpeechBubbleEditPress.dom.test.tsx` の `editPress_milestone_unchangedTextLeavesUndoDisabled`
- `src/features/speech-bubble/feature-tests/SpeechBubbleEditPress.dom.test.tsx` の `editPress_milestone_undoClickRuns`
- `src/features/speech-bubble/feature-tests/SpeechBubbleEditPress.dom.test.tsx` の `editPress_predecessor_blankTextNotSaved`
- `src/features/speech-bubble/feature-tests/SpeechBubbleEditPress.dom.test.tsx` の `editPress_predecessor_diffStripHandleClickRuns`
- `src/features/speech-bubble/feature-tests/SpeechBubbleEditPress.dom.test.tsx` の `editPress_predecessor_otherBarPressCommitsAndKeepsSelection`
- `src/features/speech-bubble/feature-tests/SpeechBubbleEditPress.dom.test.tsx` の `editPress_predecessor_secondRowClickSelectsRow`
- `src/features/speech-bubble/feature-tests/SpeechBubbleEditPress.dom.test.tsx` の `editPress_predecessor_textareaContextMenuKeepsEditing`
- `src/features/speech-bubble/feature-tests/SpeechBubbleEditPress.dom.test.tsx` の `editPress_predecessor_textareaPointerDownKeepsEditing`
- `src/features/speech-bubble/feature-tests/SpeechBubbleEditPress.dom.test.tsx` の `editPress_predecessor_todayClickRuns`
- `src/features/speech-bubble/feature-tests/SpeechBubbleEditPress.dom.test.tsx` の `editPress_predecessor_unchangedTextLeavesUndoDisabled`
- `src/features/speech-bubble/feature-tests/SpeechBubbleEditPress.dom.test.tsx` の `editPress_predecessor_undoClickRuns`
- `src/features/speech-bubble/feature-tests/SpeechBubbleEditPress.dom.test.tsx` の `editPress_sidebar_diffStripHandleClickRuns`
- `src/features/speech-bubble/feature-tests/SpeechBubbleEditPress.dom.test.tsx` の `editPress_sidebar_otherBarPressCommitsAndKeepsSelection`
- `src/features/speech-bubble/feature-tests/SpeechBubbleEditPress.dom.test.tsx` の `editPress_sidebar_secondRowClickSelectsRow`
- `src/features/speech-bubble/feature-tests/SpeechBubbleEditPress.dom.test.tsx` の `editPress_sidebar_textareaContextMenuKeepsEditing`
- `src/features/speech-bubble/feature-tests/SpeechBubbleEditPress.dom.test.tsx` の `editPress_sidebar_textareaPointerDownKeepsEditing`
- `src/features/speech-bubble/feature-tests/SpeechBubbleEditPress.dom.test.tsx` の `editPress_sidebar_todayClickRuns`
- `src/features/speech-bubble/feature-tests/SpeechBubbleEditPress.dom.test.tsx` の `editPress_sidebar_unchangedTextLeavesUndoDisabled`
- `src/features/speech-bubble/feature-tests/SpeechBubbleEditPress.dom.test.tsx` の `editPress_sidebar_undoClickRuns`

### src/features/speech-bubble/feature-tests/SpeechBubbleFill.dom.test.tsx

- `src/features/speech-bubble/feature-tests/SpeechBubbleFill.dom.test.tsx` の `speechBubbleFill_shellHasFillAndBodyIsClearAtFivePlaces`

### src/features/speech-bubble/feature-tests/SpeechBubbleHostConsolidate.dom.test.tsx

- `src/features/speech-bubble/feature-tests/SpeechBubbleHostConsolidate.dom.test.tsx` の `hostConsolidate_bar_bodyDoubleClickStartsEdit`
- `src/features/speech-bubble/feature-tests/SpeechBubbleHostConsolidate.dom.test.tsx` の `hostConsolidate_bar_collapseToggleContextMenuKeepsSelection`
- `src/features/speech-bubble/feature-tests/SpeechBubbleHostConsolidate.dom.test.tsx` の `hostConsolidate_bar_pointerDownOnBodyDoesNotSelect`
- `src/features/speech-bubble/feature-tests/SpeechBubbleHostConsolidate.dom.test.tsx` の `hostConsolidate_bar_selectedBodyDragAt3pxMoves`
- `src/features/speech-bubble/feature-tests/SpeechBubbleHostConsolidate.dom.test.tsx` の `hostConsolidate_connection_bodyDoubleClickStartsEdit`
- `src/features/speech-bubble/feature-tests/SpeechBubbleHostConsolidate.dom.test.tsx` の `hostConsolidate_connection_collapseToggleContextMenuKeepsSelection`
- `src/features/speech-bubble/feature-tests/SpeechBubbleHostConsolidate.dom.test.tsx` の `hostConsolidate_connection_pointerDownOnBodyDoesNotSelect`
- `src/features/speech-bubble/feature-tests/SpeechBubbleHostConsolidate.dom.test.tsx` の `hostConsolidate_connection_selectedBodyDragAt3pxMoves`
- `src/features/speech-bubble/feature-tests/SpeechBubbleHostConsolidate.dom.test.tsx` の `hostConsolidate_linkModeChartOverlaysAriaHidden`
- `src/features/speech-bubble/feature-tests/SpeechBubbleHostConsolidate.dom.test.tsx` の `hostConsolidate_milestone_bodyDoubleClickStartsEdit`
- `src/features/speech-bubble/feature-tests/SpeechBubbleHostConsolidate.dom.test.tsx` の `hostConsolidate_milestone_collapseToggleContextMenuKeepsSelection`
- `src/features/speech-bubble/feature-tests/SpeechBubbleHostConsolidate.dom.test.tsx` の `hostConsolidate_milestone_pointerDownOnBodyDoesNotSelect`
- `src/features/speech-bubble/feature-tests/SpeechBubbleHostConsolidate.dom.test.tsx` の `hostConsolidate_milestone_selectedBodyDragAt3pxMoves`
- `src/features/speech-bubble/feature-tests/SpeechBubbleHostConsolidate.dom.test.tsx` の `hostConsolidate_predecessor_bodyDoubleClickStartsEdit`
- `src/features/speech-bubble/feature-tests/SpeechBubbleHostConsolidate.dom.test.tsx` の `hostConsolidate_predecessor_collapseToggleContextMenuKeepsSelection`
- `src/features/speech-bubble/feature-tests/SpeechBubbleHostConsolidate.dom.test.tsx` の `hostConsolidate_predecessor_pointerDownOnBodyDoesNotSelect`
- `src/features/speech-bubble/feature-tests/SpeechBubbleHostConsolidate.dom.test.tsx` の `hostConsolidate_predecessor_selectedBodyDragAt3pxMoves`
- `src/features/speech-bubble/feature-tests/SpeechBubbleHostConsolidate.dom.test.tsx` の `hostConsolidate_sidebar_bodyDoubleClickStartsEdit`
- `src/features/speech-bubble/feature-tests/SpeechBubbleHostConsolidate.dom.test.tsx` の `hostConsolidate_sidebar_collapseToggleContextMenuKeepsSelection`
- `src/features/speech-bubble/feature-tests/SpeechBubbleHostConsolidate.dom.test.tsx` の `hostConsolidate_sidebar_pointerDownOnBodyDoesNotSelect`
- `src/features/speech-bubble/feature-tests/SpeechBubbleHostConsolidate.dom.test.tsx` の `hostConsolidate_sidebar_selectedBodyDragAt3pxMoves`

### src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx

- `src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_bar_collapsedMarkerDblclickDoesNothing`
- `src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_bar_collapsed_selected_linkMode_collapseToggleContextMenu`
- `src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_bar_collapsed_selected_collapseToggleContextMenu`
- `src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_bar_collapsed_unselected_linkMode_collapseToggleContextMenu`
- `src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_bar_collapsed_unselected_collapseToggleContextMenu`
- `src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_bar_contextMenuOpensBubbleMenu`
- `src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_bar_editDoubleClickKeepsNative`
- `src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_bar_expanded_selected_linkMode_collapseToggleContextMenu`
- `src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_bar_expanded_selected_collapseToggleContextMenu`
- `src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_bar_expanded_unselected_linkMode_collapseToggleContextMenu`
- `src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_bar_expanded_unselected_collapseToggleContextMenu`
- `src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_bar_outsideDblclickDoesNotStartEdit`
- `src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_bar_pointerDownCapture`
- `src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_bar_tailDblclickSelectsOnly`
- `src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_bar_toggleDblclickDoesNothing`
- `src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_bar_tripleClickSelectsAll`
- `src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_connection_collapsedMarkerDblclickDoesNothing`
- `src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_connection_collapsed_selected_linkMode_collapseToggleContextMenu`
- `src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_connection_collapsed_selected_collapseToggleContextMenu`
- `src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_connection_collapsed_unselected_linkMode_collapseToggleContextMenu`
- `src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_connection_collapsed_unselected_collapseToggleContextMenu`
- `src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_connection_contextMenuOpensBubbleMenu`
- `src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_connection_editDoubleClickKeepsNative`
- `src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_connection_expanded_selected_linkMode_collapseToggleContextMenu`
- `src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_connection_expanded_selected_collapseToggleContextMenu`
- `src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_connection_expanded_unselected_linkMode_collapseToggleContextMenu`
- `src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_connection_expanded_unselected_collapseToggleContextMenu`
- `src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_connection_pointerDownCapture`
- `src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_connection_tailDblclickSelectsOnly`
- `src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_connection_toggleDblclickDoesNothing`
- `src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_connection_tripleClickSelectsAll`
- `src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_milestone_collapsedMarkerDblclickDoesNothing`
- `src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_milestone_collapsed_selected_linkMode_collapseToggleContextMenu`
- `src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_milestone_collapsed_selected_collapseToggleContextMenu`
- `src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_milestone_collapsed_unselected_linkMode_collapseToggleContextMenu`
- `src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_milestone_collapsed_unselected_collapseToggleContextMenu`
- `src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_milestone_contextMenuOpensBubbleMenu`
- `src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_milestone_editDoubleClickKeepsNative`
- `src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_milestone_expanded_selected_linkMode_collapseToggleContextMenu`
- `src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_milestone_expanded_selected_collapseToggleContextMenu`
- `src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_milestone_expanded_unselected_linkMode_collapseToggleContextMenu`
- `src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_milestone_expanded_unselected_collapseToggleContextMenu`
- `src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_milestone_pointerDownCapture`
- `src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_milestone_tailDblclickSelectsOnly`
- `src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_milestone_toggleDblclickDoesNothing`
- `src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_milestone_tripleClickSelectsAll`
- `src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_predecessor_collapsedMarkerDblclickDoesNothing`
- `src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_predecessor_collapsed_selected_linkMode_collapseToggleContextMenu`
- `src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_predecessor_collapsed_selected_collapseToggleContextMenu`
- `src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_predecessor_collapsed_unselected_linkMode_collapseToggleContextMenu`
- `src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_predecessor_collapsed_unselected_collapseToggleContextMenu`
- `src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_predecessor_contextMenuOpensBubbleMenu`
- `src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_predecessor_editDoubleClickKeepsNative`
- `src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_predecessor_expanded_selected_linkMode_collapseToggleContextMenu`
- `src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_predecessor_expanded_selected_collapseToggleContextMenu`
- `src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_predecessor_expanded_unselected_linkMode_collapseToggleContextMenu`
- `src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_predecessor_expanded_unselected_collapseToggleContextMenu`
- `src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_predecessor_pointerDownCapture`
- `src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_predecessor_tailDblclickSelectsOnly`
- `src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_predecessor_toggleDblclickDoesNothing`
- `src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_predecessor_tripleClickSelectsAll`
- `src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_sidebar_collapsedMarkerDblclickDoesNothing`
- `src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_sidebar_collapsed_selected_linkMode_collapseToggleContextMenu`
- `src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_sidebar_collapsed_selected_collapseToggleContextMenu`
- `src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_sidebar_collapsed_unselected_linkMode_collapseToggleContextMenu`
- `src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_sidebar_collapsed_unselected_collapseToggleContextMenu`
- `src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_sidebar_contextMenuOpensBubbleMenu`
- `src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_sidebar_editDoubleClickKeepsNative`
- `src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_sidebar_expanded_selected_linkMode_collapseToggleContextMenu`
- `src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_sidebar_expanded_selected_collapseToggleContextMenu`
- `src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_sidebar_expanded_unselected_linkMode_collapseToggleContextMenu`
- `src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_sidebar_expanded_unselected_collapseToggleContextMenu`
- `src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_sidebar_outsideDblclickDoesNotStartEdit`
- `src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_sidebar_pointerDownCapture`
- `src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_sidebar_tailDblclickSelectsOnly`
- `src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_sidebar_toggleDblclickDoesNothing`
- `src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `interaction_sidebar_tripleClickSelectsAll`
- `src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `speechBubble_pressDragReleaseCommitsOneUndo`
- `src/features/speech-bubble/feature-tests/SpeechBubbleInteraction.dom.test.tsx` の `speechBubble_pressDragReleaseStillMoves`

### src/features/speech-bubble/feature-tests/SpeechBubbleMultiSelect.dom.test.tsx

- `src/features/speech-bubble/feature-tests/SpeechBubbleMultiSelect.dom.test.tsx` の `editCommit_chartBarEditClearsTaskSoDragAndRetargetStart`
- `src/features/speech-bubble/feature-tests/SpeechBubbleMultiSelect.dom.test.tsx` の `editCommit_sidebarAddClearsTaskSoDragAndRetargetStart`
- `src/features/speech-bubble/feature-tests/SpeechBubbleMultiSelect.dom.test.tsx` の `multiSelect_blocksEnterF2AndKeyCollapse`
- `src/features/speech-bubble/feature-tests/SpeechBubbleMultiSelect.dom.test.tsx` の `multiSelect_bubbleAndTaskStayTogether`
- `src/features/speech-bubble/feature-tests/SpeechBubbleMultiSelect.dom.test.tsx` の `multiSelect_collapsedLinkModeAndEditingDoNotAdd`
- `src/features/speech-bubble/feature-tests/SpeechBubbleMultiSelect.dom.test.tsx` の `multiSelect_enterUsesSharedHoverBeforeSelection`
- `src/features/speech-bubble/feature-tests/SpeechBubbleMultiSelect.dom.test.tsx` の `multiSelect_escRestoresPressSelection`
- `src/features/speech-bubble/feature-tests/SpeechBubbleMultiSelect.dom.test.tsx` の `multiSelect_f2UsesSoleSelectionNotHover`
- `src/features/speech-bubble/feature-tests/SpeechBubbleMultiSelect.dom.test.tsx` の `multiSelect_hoverEnterAndKeyCollapseWhenNothingSelected`
- `src/features/speech-bubble/feature-tests/SpeechBubbleMultiSelect.dom.test.tsx` の `multiSelect_macCtrlDoesNotToggle`
- `src/features/speech-bubble/feature-tests/SpeechBubbleMultiSelect.dom.test.tsx` の `multiSelect_plainClickClearsTheOtherKind`
- `src/features/speech-bubble/feature-tests/SpeechBubbleMultiSelect.dom.test.tsx` の `multiSelect_shiftClickEndsDoesNotSelectMiddle`
- `src/features/speech-bubble/feature-tests/SpeechBubbleMultiSelect.dom.test.tsx` の `multiSelect_taskOnlyMultiSelectStillMoves`
- `src/features/speech-bubble/feature-tests/SpeechBubbleMultiSelect.dom.test.tsx` の `multiSelect_unselectedBubbleDragStartsWhileTaskSelected`
- `src/features/speech-bubble/feature-tests/SpeechBubbleMultiSelect.dom.test.tsx` の `multiSelect_unselectedTaskBarDragAfterBubbleSelected`

### src/features/speech-bubble/feature-tests/SpeechBubblePointerTracePlaces.dom.test.tsx

- `src/features/speech-bubble/feature-tests/SpeechBubblePointerTracePlaces.dom.test.tsx` の `pointer trace records press then drag-start for every bubble place`
- `src/features/speech-bubble/feature-tests/SpeechBubblePointerTracePlaces.dom.test.tsx` の `pointer trace records press then drag-start once from the retarget handle at every bubble place`
- `src/features/speech-bubble/feature-tests/SpeechBubblePointerTracePlaces.dom.test.tsx` の `pointer trace records press then drag-start once from the retarget hit at every bubble place`

### src/features/speech-bubble/feature-tests/speechBubbleContextMenu.test.tsx

- `src/features/speech-bubble/feature-tests/speechBubbleContextMenu.test.tsx` の `speechBubbleMenu_colorInputFiresChangeInDom`
- `src/features/speech-bubble/feature-tests/speechBubbleContextMenu.test.tsx` の `speechBubbleMenu_commitsFillOnBubble`
- `src/features/speech-bubble/feature-tests/speechBubbleContextMenu.test.tsx` の `speechBubbleMenu_commitsTextColorOnBubble`
- `src/features/speech-bubble/feature-tests/speechBubbleContextMenu.test.tsx` の `speechBubbleMenu_hidesCollapseItemWhileTextEditing`
- `src/features/speech-bubble/feature-tests/speechBubbleContextMenu.test.tsx` の `speechBubbleMenu_hidesFillResetWhenFillUnset`
- `src/features/speech-bubble/feature-tests/speechBubbleContextMenu.test.tsx` の `speechBubbleMenu_hidesTextColorResetWhenTextColorUnset`
- `src/features/speech-bubble/feature-tests/speechBubbleContextMenu.test.tsx` の `speechBubbleMenu_offersAddWhenNotEditing`
- `src/features/speech-bubble/feature-tests/speechBubbleContextMenu.test.tsx` の `speechBubbleMenu_resetToDefaultRemovesFillKey`
- `src/features/speech-bubble/feature-tests/speechBubbleContextMenu.test.tsx` の `speechBubbleMenu_resetToDefaultRemovesTextColorKey`
- `src/features/speech-bubble/feature-tests/speechBubbleContextMenu.test.tsx` の `speechBubbleMenu_setsFontSizeMdViaMenu`
- `src/features/speech-bubble/feature-tests/speechBubbleContextMenu.test.tsx` の `speechBubbleMenu_setsFontSizeSmViaMenu`
- `src/features/speech-bubble/feature-tests/speechBubbleContextMenu.test.tsx` の `speechBubbleMenu_setsFontSizeViaMenu`
- `src/features/speech-bubble/feature-tests/speechBubbleContextMenu.test.tsx` の `speechBubbleMenu_showsCollapseLabelWhenExpanded`
- `src/features/speech-bubble/feature-tests/speechBubbleContextMenu.test.tsx` の `speechBubbleMenu_showsExpandLabelWhenCollapsed`
- `src/features/speech-bubble/feature-tests/speechBubbleContextMenu.test.tsx` の `speechBubbleMenu_togglesBoldViaMenu`
- `src/features/speech-bubble/feature-tests/speechBubbleContextMenu.test.tsx` の `speechBubbleMenu_undoRestoresBoldAndSizeAfterMenuChange`
- `src/features/speech-bubble/feature-tests/speechBubbleContextMenu.test.tsx` の `speechBubbleMenu_undoRestoresPreviousFillAfterColorChange`

---

## 回帰ピンの試験

`feature-tests/regression/` に置く回帰ピン試験と、ソースの試験名（`it` / `test` / `it.each` 先頭列）の対応である。主表の主 FT 列にも「主表に載せていない feature-tests の試験」にも載せない。

- `src/features/speech-bubble/feature-tests/regression/SpeechBubbleDragGate.dom.test.tsx` の `speechBubble_webkitFlushThenButtons1MoveDoesNotDrag`
- `src/features/speech-bubble/feature-tests/regression/SpeechBubbleDragGate.dom.test.tsx` の `speechBubble_pointerCancelAfterMoveDoesNotCommit`
- `src/features/speech-bubble/feature-tests/regression/SpeechBubbleDragGate.dom.test.tsx` の `speechBubble_lostPointerCaptureAfterMoveDoesNotCommit`
- `src/features/speech-bubble/feature-tests/regression/SpeechBubbleDragGate.dom.test.tsx` の `speechBubble_buttons0MoveWithoutPointerUpDoesNotDrag`
- `src/features/speech-bubble/feature-tests/regression/AddSpeechBubbleTargetsScrolled.dom.test.tsx` の `addSpeechBubble_sidebarRow_scrolledSetsLiteralAttach`
- `src/features/speech-bubble/feature-tests/regression/AddSpeechBubbleTargetsScrolled.dom.test.tsx` の `addSpeechBubble_chartBar_scrolledSetsLiteralAttach`
- `src/features/speech-bubble/feature-tests/regression/AddSpeechBubbleTargetsScrolled.dom.test.tsx` の `addSpeechBubble_milestone_scrolledSetsLiteralAttach`
- `src/features/speech-bubble/feature-tests/regression/AddSpeechBubbleTargetsScrolled.dom.test.tsx` の `addSpeechBubble_predecessor_scrolledSetsLiteralAttach`
- `src/features/speech-bubble/feature-tests/regression/AddSpeechBubbleTargetsScrolled.dom.test.tsx` の `addSpeechBubble_brokenPredecessor_scrolledSetsLiteralAttach`
- `src/features/speech-bubble/feature-tests/regression/AddSpeechBubbleTargetsScrolled.dom.test.tsx` の `addSpeechBubble_connection_scrolledSetsLiteralAttach`
- `src/features/speech-bubble/feature-tests/regression/AddSpeechBubbleTargetsScrolled.dom.test.tsx` の `addSpeechBubble_expandedBubble_scrolledSetsLiteralAttach`
- `src/features/speech-bubble/feature-tests/regression/AddSpeechBubbleTargetsScrolled.dom.test.tsx` の `addSpeechBubble_collapsedBubble_scrolledSetsLiteralAttach`
- `src/features/speech-bubble/feature-tests/regression/AddSpeechBubbleTargetsScrolled.dom.test.tsx` の `addSpeechBubble_sidebarRow_scrolledPaintsTailOnTarget`
- `src/features/speech-bubble/feature-tests/regression/AddSpeechBubbleTargetsScrolled.dom.test.tsx` の `addSpeechBubble_chartBar_scrolledPaintsTailOnTarget`
- `src/features/speech-bubble/feature-tests/regression/AddSpeechBubbleTargetsScrolled.dom.test.tsx` の `addSpeechBubble_milestone_scrolledPaintsTailOnTarget`
- `src/features/speech-bubble/feature-tests/regression/AddSpeechBubbleTargetsScrolled.dom.test.tsx` の `addSpeechBubble_predecessor_scrolledPaintsTailOnTarget`
- `src/features/speech-bubble/feature-tests/regression/AddSpeechBubbleTargetsScrolled.dom.test.tsx` の `addSpeechBubble_brokenPredecessor_scrolledPaintsTailOnTarget`
- `src/features/speech-bubble/feature-tests/regression/AddSpeechBubbleTargetsScrolled.dom.test.tsx` の `addSpeechBubble_connection_scrolledPaintsTailOnTarget`
- `src/features/speech-bubble/feature-tests/regression/AddSpeechBubbleTargetsScrolled.dom.test.tsx` の `addSpeechBubble_expandedBubble_scrolledPaintsTailOnTarget`
- `src/features/speech-bubble/feature-tests/regression/AddSpeechBubbleTargetsScrolled.dom.test.tsx` の `addSpeechBubble_collapsedBubble_scrolledPaintsTailOnTarget`
- `src/features/speech-bubble/feature-tests/regression/SidebarBubbles.chrome.test.tsx` の `speechBubbleChrome_retargetDrag_omitsCandidateForFilteredRow`
- `src/features/speech-bubble/feature-tests/regression/SidebarBubbles.chrome.test.tsx` の `speechBubbleChrome_retargetDrag_omitsCandidateForCollapsedRow`
- `src/features/speech-bubble/feature-tests/regression/SidebarBubbles.chrome.test.tsx` の `speechBubbleChrome_retargetDrag_omitsCandidateForStickyHiddenRow`
- `src/features/speech-bubble/feature-tests/regression/AddSpeechBubbleTargets.dom.test.tsx` の `brokenPredecessorRetarget_showsSnapCandidatesAtLiteralPixels`
- `src/features/speech-bubble/feature-tests/regression/Sidebar.bubbles.dom.test.tsx` の `TC-SET-11g: collapsed plus and retarget candidate dots keep 1px borders when the bubble border is thick`
- `src/features/speech-bubble/feature-tests/regression/Sidebar.bubbles.dom.test.tsx` の `reselects bubble after undo when replace_schedule added it with row order change`
- `src/features/speech-bubble/feature-tests/regression/Sidebar.bubbles.dom.test.tsx` の `reselects bubble after undo when two MCP addBubble ops ran at once`
- `src/features/speech-bubble/feature-tests/regression/Sidebar.bubbles.dom.test.tsx` の `reselects bubble after undo when MCP addBubble and deleteBubble run together`
- `src/features/speech-bubble/feature-tests/regression/Sidebar.bubbles.dom.test.tsx` の `reselects bubble after undo when replace_schedule document adds a new bubble`
- `src/features/speech-bubble/feature-tests/regression/Sidebar.bubbles.dom.test.tsx` の `does not auto-select a preloaded bubble after pending window startup when rows appear`
- `src/features/speech-bubble/feature-tests/regression/SpeechBubbleHostConsolidate.dom.test.tsx` の `hostConsolidate_sidebar_buttons0MoveCancelsRetarget`
- `src/features/speech-bubble/feature-tests/regression/SpeechBubbleInteraction.dom.test.tsx` の `interaction_sidebar_explanationToggleDblclickTogglesTwice`
- `src/features/speech-bubble/feature-tests/regression/ChartLinkBubbles.chrome.test.tsx` の `chartConnectionChrome_retargetDrag_showsTwentyTwoCandidatesAtLiteralPixels`
- `src/features/speech-bubble/feature-tests/regression/ChartLinkBubbles.chrome.test.tsx` の `chartPredecessorChrome_minusCollapsesClearsExplanation`
- `src/features/speech-bubble/feature-tests/regression/ChartBarBubbles.chrome.test.tsx` の `chartBarChrome_minusCollapsesClearsExplanation`
- `src/features/speech-bubble/feature-tests/regression/ChartMilestoneBubbles.chrome.test.tsx` の `chartMilestoneChrome_minusCollapsesClearsExplanation`

---

## 回帰ピン候補の一覧

次の単位 ID は、EDIT-24 主文の一行試験より、組み合わせや辺条件を固定しておく候補である（件数は定量表の回帰ピン候補の件数と一致する。試験本数とは別である）。

`EDIT-24-ADD-PREDECESSOR-BROKEN`、`EDIT-24-COL-EXPLAIN-SYNC`、`EDIT-24-RET-CHART-TARGETS`、`EDIT-24-RET-HIDDEN-ROW`、`EDIT-24-RET-BROKEN-PRED`、`EDIT-24-CHILD-FOLLOW-LIVE`、`VIEW-16-COLLAPSE-OVERRIDE`、`VIEW-16-OVERLAY-BUBBLE-MARK`、`SET-01-BORDER-NO-EXTRA`、`EXPORT-01-EXCEL-DARK-BORDER`、`EXPORT-01-EXCEL-CLIP`

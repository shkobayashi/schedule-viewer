# 仕様単位と機能試験（FT）の対応

EDIT-24（左一覧の吹き出し）および吹き出し表示・保存・書き出しに関わる周辺仕様（VIEW-02 / VIEW-04 / VIEW-08 / VIEW-15、VIEW-16、SET-01、EXPORT-01）を、利用者が区別できる単位に分解し、いま存在するマウント試験への対応を記す。操作の送り方と試験名の書き方は [testing.md](testing.md) に従う。外部仕様の全文は [docs/external-spec.md](../../../docs/external-spec.md) を正とする。

## この文書の役割

吹き出し機能の変更や回帰整理のとき、どの仕様文をどの試験で証明するかを一覧する地図である。単体試験（`model/*.test.ts` など）の網羅は載せないが、画面仕様の内部条件だけを単体で見る場合は「単体試験へ任せる内部条件」に短く書く。主 FT はマウントしたアプリの `feature-tests/` と `components/*.chrome.test.tsx` を優先し、書き出しだけは EXPORT-01 の組み立て試験を載せる。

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
| 仕様単位の件数 | 60 |
| 主 FT がある件数 | 53 |
| 回帰ピン候補の件数 | 11 |
| 5か所要否が `required` の件数 | 14 |

---

## EDIT-24 — 吹き出しを追加する

| 単位 ID | 仕様の要約（画面で何が起きるか） | 5か所要否 | 主 FT | 単体試験へ任せる内部条件 | 回帰ピン候補 |
| --- | --- | --- | --- | --- | --- |
| EDIT-24-ADD-ROW | 左一覧の行を右クリックし「吹き出しを追加」で、その行の東辺中点に付く吹き出しが1件足る。 | n/a | `src/features/speech-bubble/feature-tests/AddSpeechBubbleTargets.dom.test.tsx` の `it.each` — `addSpeechBubble_sidebarRow_setsTargetAndOneUndo` | — | いいえ |
| EDIT-24-ADD-BAR | タスク棒を右クリックして追加すると、`target.kind` が `bar` の吹き出しが、クリック位置に最も近い棒の辺中点へ付く。 | n/a | 同上 — `addSpeechBubble_chartBar_setsTargetAndOneUndo` | 辺の `side` 選択は `chartBarBubbleLayout` の offer 計算 | いいえ |
| EDIT-24-ADD-MILESTONE | 菱形を右クリックして追加すると、最も近い辺中点（比率 0.5）へ付く。 | n/a | 同上 — `addSpeechBubble_milestone_setsTargetAndOneUndo` | — | いいえ |
| EDIT-24-ADD-PREDECESSOR | 前後の線を右クリックして追加すると、線上の比率 0 / 0.25 / 0.5 / 0.75 / 1 のいずれかへ付く。 | n/a | 同上 — `addSpeechBubble_predecessor_setsTargetAndOneUndo` | 比率候補の選び方は `linkSpeechBubbleAddOffer` | いいえ |
| EDIT-24-ADD-PREDECESSOR-BROKEN | 破綻して赤い前後線でも、同じ5比率から最も近い点へ付く。 | n/a | 同上 — `addSpeechBubble_brokenPredecessor_setsTargetAndOneUndo` | — | はい（破綻線と通常線の見た目差） |
| EDIT-24-ADD-CONNECTION | 繋がりの円弧を右クリックして追加すると、線上の5比率のいずれかへ付く。 | n/a | 同上 — `addSpeechBubble_connection_setsTargetAndOneUndo` | 端の id 順は辞書順で固定 | いいえ |
| EDIT-24-ADD-BUBBLE-EXPANDED | 展開中の別吹き出しを右クリックして追加すると、その箱の辺中点（比率 0.5）に子吹き出しが付く。 | n/a | 同上 — `addSpeechBubble_expandedBubble_setsTargetAndOneUndo` | — | いいえ |
| EDIT-24-ADD-BUBBLE-COLLAPSED | 畳んだ「+」を右クリックして追加すると、`side: right`・比率 0.5 で子が付く。 | n/a | 同上 — `addSpeechBubble_collapsedBubble_setsTargetAndOneUndo` | — | いいえ |
| EDIT-24-ADD-DEFAULTS | 追加直後は dx 12・dy −40・幅 160・文「吹き出し」となり、取り消しは1段である。 | representative | 同上（各 `addSpeechBubble_*` が文書と `attach` を同時に見る） | 数値の正規化は `bubbles.ts` | いいえ |
| EDIT-24-ADD-NO-MENU-WHILE-EDIT | 本文編集中の文字メニューには「吹き出しを追加」が出ない。 | representative | `src/features/speech-bubble/feature-tests/speechBubbleContextMenu.test.tsx` の `speechBubbleMenu_hidesAddItemWhileTextEditing` | `speechBubbleContextMenuDecision` | いいえ |

## EDIT-24 — 全体の表示と非表示

| 単位 ID | 仕様の要約 | 5か所要否 | 主 FT | 単体試験へ任せる内部条件 | 回帰ピン候補 |
| --- | --- | --- | --- | --- | --- |
| EDIT-24-VIS-HIDE-ALL | ツールバー「吹き出し」やコマンドパレットで、左一覧とチャートの吹き出しを一緒に隠す／戻す。隠すと選択は外れ、畳み id は残る。 | n/a | なし。理由は、非表示の切り替えが `src/hooks/schedule/useScheduleFilters.bubblesHidden.test.ts` と `src/hooks/scheduleFile/fileSaveFlow.bubblesHidden.dom.test.tsx` にあり、吹き出し feature-tests には同等のマウント試験がまだ無い。 | `speechBubbleVisibility` | いいえ |
| EDIT-24-VIS-HIDDEN-NO-DRAW | `bubblesHidden` のとき、5か所とも吹き出し本文・「+」・引出し線を描かない。 | representative | `src/features/speech-bubble/components/SidebarBubbles.chrome.test.tsx` の `speechBubbleChrome_drawsNothingWhenBubblesHidden`；`src/features/speech-bubble/feature-tests/ChartBarBubbles.chrome.test.tsx` の `chartBarChrome_hiddenWhenBubblesHidden` | — | いいえ |
| EDIT-24-VIS-SHOW-RESTORES-COLLAPSE | 非表示のあと再表示すると、保存されていた畳み状態のまま「+」または展開が戻る。 | n/a | `SidebarBubbles.chrome.test.tsx` の `speechBubbleChrome_showsSavedCollapseAfterBubblesShownAgain` | — | いいえ |

## EDIT-24 — 選択（3px・外側・複数）

| 単位 ID | 仕様の要約 | 5か所要否 | 主 FT | 単体試験へ任せる内部条件 | 回帰ピン候補 |
| --- | --- | --- | --- | --- | --- |
| EDIT-24-SEL-3PX-THRESHOLD | 未選択の吹き出しは、縁・中身・文字・棒を押しただけでは選ばれず、3px 未満で離すと選ばれ、3px 以上動いた時点で選ばれてから移動または付け替えに入る。 | required | `ChartBarBubbles.chrome.test.tsx` の `chartBarBubble_pointerDownOnBodyDoesNotSelect`、`chartBarBubble_dragAt3pxSelectsOnMove`、`chartBarBubble_releaseOnBodySelectsUnselected`；`SpeechBubbleInteraction.dom.test.tsx` の `interaction_*_clickSelects`（sidebar / bar / milestone / predecessor / connection） | `selectsUnselectedBubble`、`normalizePointer` | いいえ |
| EDIT-24-SEL-KEEP-ON-INNER-UP | すでに選ばれている吹き出しを修飾なしで 3px 未満のまま離しても選択は残る。縁・中身・文字・棒の上で押して外で離しても、その押下では選択は外れない。 | required | `SpeechBubbleMultiSelect.dom.test.tsx` の `multiSelect_clickAfterUpDoesNotChangeSelection` | `clearsSpeechBubbleSelectionOnOutsidePointerDown` | いいえ |
| EDIT-24-SEL-OUTSIDE-CLEAR | 外で押して外で離したときだけ、吹き出しの選択が外れる。 | required | `SpeechBubbleMultiSelect.dom.test.tsx` の `multiSelect_outsideUpClearsAllBubbles` | 同上 | いいえ |
| EDIT-24-SEL-MULTI-MODIFIER | Shift や Ctrl（Mac では Meta）で複数吹き出しを足したり外したりする。2件以上選んでいるあいだは移動・幅変更・付け替えは始まらない。 | representative | `SpeechBubbleMultiSelect.dom.test.tsx` の `multiSelect_shiftAddsThenRemoves`、`multiSelect_blocksMoveResizeRetarget` | `speechBubbleSelectionAction` | いいえ |
| EDIT-24-SEL-NON-LEFT-NO-DRAG | 主ボタン以外では選択もドラッグも始まらない。 | required | `ChartBarBubbles.chrome.test.tsx` の `chartBarBubble_nonLeftPointerDoesNotSelect`；`SpeechBubbleInteraction.dom.test.tsx` の各 `interaction_*_pointerDownMove`（ボタン 2 で動かない） | — | いいえ |

## EDIT-24 — 畳む・展開する

| 単位 ID | 仕様の要約 | 5か所要否 | 主 FT | 単体試験へ任せる内部条件 | 回帰ピン候補 |
| --- | --- | --- | --- | --- | --- |
| EDIT-24-COL-TOGGLE-UI | 展開中の「−」と畳んだ「+」、⌘⌥← / Ctrl+Alt+←、右クリックの「畳む」「広げる」で畳みが切り替わる。 | required | `SpeechBubbleInteraction.dom.test.tsx` の `interaction_sidebar_toggleClickCollapses` ほか5か所の `interaction_*_toggleClickCollapses` | `speechBubbleCollapseToggleDecision` | いいえ |
| EDIT-24-COL-MARKER-ALIGN | 畳んだ「+」は行の東辺を正方形の左端に置き、チャート側に全体が見える。左一覧とチャートの印は同じである。 | required | `SpeechBubbleInteraction.dom.test.tsx` の `interaction_*_collapsedMarkerMatchesSidebar`（5か所） | — | いいえ |
| EDIT-24-COL-TOGGLE-NO-DRAG | 「−」「+」を 3px 以上ドラッグしても吹き出しは動かず、畳む／展開だけが起きる。 | required | `SpeechBubbleInteraction.dom.test.tsx` の `interaction_*_toggleDragDoesNotToggle`（5か所） | — | いいえ |
| EDIT-24-COL-EXPLAIN-SYNC | 説明のための見え方（VIEW-16）が掛かっているときに畳みを変えると、説明を先に消し、画面上の畳みに合わせて人の `collapsedBubbleIds` を切り替える。 | representative | `SpeechBubbleInteraction.dom.test.tsx` の `interaction_sidebar_explanationToggleDblclickTogglesTwice`；`sidebarBubbleMenu_collapseItemClearsExplanation` | `useScheduleFilters.explainBubbleCollapse` | はい（説明と人の畳みの同期） |
| EDIT-24-COL-COLLAPSED-NO-TAIL | 畳んだあとは引出し線を描かず、18px の「+」だけを地と文字色付きで出す。 | representative | `ChartBarBubbles.chrome.test.tsx` の `chartBarCollapsedPlus_keepsSelectionAndShowsNoTail`；`ChartLinkBubbles.chrome.test.tsx` の `chartLinkCollapsedPlus_keepsSelectionAndShowsNoTail` | — | いいえ |
| EDIT-24-COL-ENTER-F2 | 畳んだあとは Enter または F2 で展開するだけで、もう一度で本文編集に入る。 | n/a | なし。理由は、Enter / F2 のキー経路がアプリ全体のキーハンドラにあり、吹き出し feature-tests でキー畳みだけを切り出した試験がまだ無い。 | `speechBubbleScreen` の順序 | いいえ |

## EDIT-24 — 本文の編集

| 単位 ID | 仕様の要約 | 5か所要否 | 主 FT | 単体試験へ任せる内部条件 | 回帰ピン候補 |
| --- | --- | --- | --- | --- | --- |
| EDIT-24-EDIT-START-DBLCLICK | 展開中の中身の空きと文字をダブルクリックすると編集に入る（5か所同じ）。「−」のダブルクリックでは入らない。 | required | `SpeechBubbleInteraction.dom.test.tsx` の `interaction_*_dblclickStartsEdit`（5か所）；`interaction_*_edgeDblclickSelectsOnly`（縁は編集に入らない） | `speechBubbleClickDecision` | いいえ |
| EDIT-24-EDIT-PRESS-OUTSIDE | 編集中に縁・棒・別吹き出し・行・空きを押すと確定し、編集していた吹き出しは選択済みのまま。メニューは出ず、移動・幅変更・付け替えは始まらない。 | required | `ChartBarBubbles.chrome.test.tsx` の `chartBarBubble_editOutsidePressCommitsAndKeepsSelection`、`chartBarBubble_editEdgeDragDoesNotMove`；`SpeechBubbleInteraction.dom.test.tsx` の `interaction_sidebar_editOtherPart4ContextMenuCommitsNoMenu` ほか chart 側の編集確定系 | `speechBubbleEditPressDecision` | いいえ |
| EDIT-24-EDIT-HIDE-HANDLE | 編集中は取っ手と候補を出さず、棒の当たり線は残る。 | representative | `SidebarBubbles.chrome.test.tsx` の `speechBubbleChrome_hidesRetargetHandleWhileEditingText`；`chartBarBubble_editHidesHandleAndDoesNotMoveFocus` | — | いいえ |
| EDIT-24-EDIT-EMPTY-NO-SAVE | 空白だけまたは空の確定は保存せず、編集前の文のまま閉じ、履歴に積まない。 | n/a | なし。理由は、空文確定の DOM 試験が `SpeechBubbleEditPress.dom.test.tsx` 以外に整理されておらず、ft-map 時点の主 FT を一意に指せない。 | `speechBubbleValidate`、編集 hook | いいえ |

## EDIT-24 — 移動・幅変更

| 単位 ID | 仕様の要約 | 5か所要否 | 主 FT | 単体試験へ任せる内部条件 | 回帰ピン候補 |
| --- | --- | --- | --- | --- | --- |
| EDIT-24-MOVE-BODY-3PX | 菱形・前後・繋がり・棒付き吹き出しで、中身の空きと文字を主ボタンで 3px 以上ドラッグすると dx・dy が変わり箱が動く。箱自身の縁（子ではない `.sidebar-bubble`）では動かない。 | required | `SpeechBubbleInteraction.dom.test.tsx` の `interaction_*_pointerDownMove`（bar / milestone / predecessor / connection）；`ChartBarBubbles.chrome.test.tsx` の `chartBarAndSidebar_movePast3pxUnchanged` | `speechBubblePointerDownDecision` | いいえ |
| EDIT-24-RESIZE-WIDTH-EDGE | 選択済みの左辺・右辺・四隅で幅を変え、左辺は右端を固定し、下限は 72。上辺・下辺は幅を変えず移動と同じ。 | required | `ChartBarBubbles.chrome.test.tsx` の `chartBarBubble_selectedRightEdgeDragWidensWidth`、`chartBarBubble_selectedLeftEdgeDragKeepsRightEdge`、`chartBarBubble_selectedLeftEdgeDragStopsAtWidth72`、各コーナー試験；`SpeechBubbleInteraction.dom.test.tsx` の `interaction_sidebar_pointerDownResize` | `resizeBubbleWidth` | いいえ |
| EDIT-24-MOVE-UNDO-EXPLAIN | 離して dx または dy が変わったときは取り消し1段になり、説明があれば消える。3px 未満では文書も説明も変えない。 | representative | `chartBarBubble_selectedRightEdgeCommitClearsExplanationAndUndoRestoresWidth` | — | いいえ |
| EDIT-24-DRAG-ESC-REVERT | ドラッグ中の Esc で、押下時点の位置・付け先・幅・選択へ戻し、履歴には積まない。 | representative | `ChartBarBubbles.chrome.test.tsx` の `chartBarBubble_escapeDuringMoveRestoresDxDyAndSelection`、`chartBarBubble_escapeDuringRetargetRestoresTarget`、`chartBarBubble_escapeDuringWidthResizeRestoresWidth` | — | いいえ |
| EDIT-24-DRAG-BLOCK-OTHERS | ドラッグ中はほかの吹き出しやほかの場所はホバーにも押下にも反応しない（付け替えの候補だけ反応）。 | representative | `chartBarBubble_dragBlocksOtherBubbleHoverAndPress` | `speechBubbleDragIsActive` | いいえ |

## EDIT-24 — 付け替え（リターゲット）

| 単位 ID | 仕様の要約 | 5か所要否 | 主 FT | 単体試験へ任せる内部条件 | 回帰ピン候補 |
| --- | --- | --- | --- | --- | --- |
| EDIT-24-RET-HANDLE-PREVIEW | 1件選び、編集・線引きモードでないとき、取っ手・引出し線・透明当たりをドラッグすると端が追従し、吸着半径内で候補中心に吸着する。 | representative | `ChartBarBubbles.chrome.test.tsx` の `chartBarChrome_retargetPreview_followsPointerAtClient4` | `chartBubbleRetarget` | いいえ |
| EDIT-24-RET-ROW-EAST | 左一覧の行側取っ手から、見えている別行の東辺中央へ離すと `attach` が `side: right`・比率 0.5 の行付けに変わる。 | n/a | `SidebarBubbles.chrome.test.tsx` の `speechBubbleChrome_retargetDrag_placesCandidateAtEastEdgeMidpoint` | — | いいえ |
| EDIT-24-RET-BUBBLE-TARGET | 展開中の別吹き出しの四辺中点へ離すと `target.kind` が `bubble` に変わり、箱の画面上位置は保つ。 | representative | `SidebarBubbles.chrome.test.tsx` の `speechBubbleChrome_retargetDropOnBubbleMidpointCommitsRatioHalf` | `chartRetargetCommit` | いいえ |
| EDIT-24-RET-CHART-TARGETS | 棒・菱形・前後・繋がりに付いた吹き出しから、行東辺・棒／菱形中点・線上5比率へ付け替えできる。 | representative | `ChartBarBubbles.chrome.test.tsx` の `chartBarRetarget_dropOnRowEastMidpointCommitsRow`、`chartBarChrome_childRetargetDrag_showsFourBarCandidates`；`ChartLinkBubbles.chrome.test.tsx` の付け替え候補試験 | 距離同点時の優先順（吹き出し＞行＞棒・線）は `chartRetargetHighlight` | はい（候補数・優先順） |
| EDIT-24-RET-MISS | 半径外で離したときは文書を変えない。自分自身または循環になる吹き出しへは確定しない。 | representative | `chartBarRetarget_showsRowCandidateAndMissKeepsExplanation`；`model/chartBubbleRetarget.test.ts` の `chartRetargetCommit_sidebarRowGone_returnsNull`（単体で拒否条件） | `isBubbleSnapAnchorUncommittable` | いいえ |
| EDIT-24-RET-HIDDEN-ROW | 絞り込み・折りたたみ・行頭固定で見えない行には候補を出さない。 | n/a | `SidebarBubbles.chrome.test.tsx` の `speechBubbleChrome_retargetDrag_omitsCandidateForFilteredRow`、`…_omitsCandidateForCollapsedRow`、`…_omitsCandidateForStickyHiddenRow` | — | はい（固定行・絞り込みと候補） |
| EDIT-24-RET-BROKEN-PRED | 破綻した前後線でも付け替え候補は同じ5比率である。「前後: 破綻のみ」の赤線でも候補が出る。 | n/a | `AddSpeechBubbleTargets.dom.test.tsx` の `brokenPredecessorRetarget_showsSnapCandidatesAtLiteralPixels` | `predecessorSnapAnchors_includesBrokenLine` | はい（破綻のみフィルタと赤線） |
| EDIT-24-RET-PNG-OMIT | 取っ手・候補・付け替え中プレビューは読み取り PNG と書き出しに載せない。 | representative | `SidebarBubbles.chrome.test.tsx` の `speechBubbleChrome_retargetChromeOmittedFromMcpPng`、`speechBubbleChrome_retargetCandidatesOmittedFromMcpPngDuringDrag`；`chartBarChrome_pngIncludesBoxExcludesHandle` | — | いいえ |

## EDIT-24 — 右クリックメニュー・見た目・削除

| 単位 ID | 仕様の要約 | 5か所要否 | 主 FT | 単体試験へ任せる内部条件 | 回帰ピン候補 |
| --- | --- | --- | --- | --- | --- |
| EDIT-24-MENU-STYLE | 右クリックで地・文字色、太字、文字サイズ、寄せ、削除などが出る。編集中は色・太字・サイズ・畳むは出ず削除だけ。 | representative | `speechBubbleContextMenu.test.tsx` の `speechBubbleMenu_offersFillAndTextColorInputs`、`speechBubbleMenu_hidesBoldAndSizeWhileTextEditing` | `speechBubbleContextMenuDecision` | いいえ |
| EDIT-24-MENU-TOGGLE-NO-SELECT | 「−」「+」の右クリックはメニューを出すが選択は変えない。 | required | `SidebarBubbles.chrome.test.tsx` の `speechBubbleChrome_collapsedMarkerContextMenuOpensMenuWithoutSelecting` | `speechBubbleContextMenu.test.ts` の `speechBubbleContextMenuDecision_part4ToggleDoesNotSelect` | いいえ |
| EDIT-24-MENU-LINK-MODE | 線を引くモードでは吹き出しの右クリックメニューは開かない。 | representative | `SpeechBubbleInteraction.dom.test.tsx` の各 `interaction_*_linkModeClickDoesNothing` | — | いいえ |
| EDIT-24-STYLE-CHROME | 任意の地・文字色・太字・サイズが展開箱と編集欄に効き、畳んだ「+」には太字・サイズ・寄せは効かない。 | representative | `SidebarBubbles.chrome.test.tsx` の `speechBubbleChrome_appliesFillAndTextColor`、`speechBubbleChrome_collapsedMarkerIgnoresBoldAndSize` | `speechBubbleAppearance` | いいえ |
| EDIT-24-DEL-WITH-DESCENDANTS | 吹き出しを削除するとき、子孫がいれば確認なしでまとめて消え、取り消し1段で戻る。 | n/a | なし。理由は、削除のマウント試験がチャート棒のタスク削除連動（`chartBarChrome_deleteTaskRemovesBubbleUndoRestores`）に限られ、吹き出しメニュー削除の dedicated FT が無い。 | `speechBubbleRemoval` | いいえ |

## EDIT-24 — 親子・重なり・引出し線

| 単位 ID | 仕様の要約 | 5か所要否 | 主 FT | 単体試験へ任せる内部条件 | 回帰ピン候補 |
| --- | --- | --- | --- | --- | --- |
| EDIT-24-CHILD-HIDE-WITH-PARENT | 親の行が見えない、親が畳まれる、全体非表示のとき、子吹き出しは描かない（ファイルには残す）。 | representative | `SidebarBubbles.chrome.test.tsx` の `speechBubbleChrome_childHiddenWhenParentRowFilteredOut`、`…_childHiddenWhenParentCollapsed`、`…_childHiddenWhenBubblesHidden` | `speechBubblesForExport` | いいえ |
| EDIT-24-CHILD-FOLLOW-LIVE | ドラッグ中、親に付いた子は親のライブ位置に追従し、子を押しても selected は付かない。 | n/a | なし。理由は、子のライブ追従を5か所で示す chrome 試験が未整理である。 | `bubbleGraph` | はい（親子連鎖と追従） |
| EDIT-24-LEADER-LINE | 行の基準点から箱へ約 1.5px の引出し線を引き、未選択の引出し線当たりは同幅の細い線で、PNG・書き出しには当たりを載せない。 | representative | `chartBarBubble_unselectedTailHitStrokeIsDrawnWidth`、`chartBarBubble_unselectedTailReleaseSelects` | `speechBubbleBorderWidth`（1.5px 標準） | いいえ |
| EDIT-24-Z-ORDER | 触った吹き出しは配列末尾へ移り、重なり順が変わる。保存吹き出しは説明のベールより手前に描く。 | n/a | なし。理由は、重なり順と VIEW-16 との前後を画面で固定する試験が feature-tests に無い。 | `moveSpeechBubbleToEnd` | いいえ |

---

## VIEW-02 / VIEW-04 / VIEW-08 / VIEW-15 — チャート上の吹き出し表示

| 単位 ID | 仕様の要約 | 5か所要否 | 主 FT | 単体試験へ任せる内部条件 | 回帰ピン候補 |
| --- | --- | --- | --- | --- | --- |
| VIEW-02-BAR-BUBBLE-FOLLOW | 棒付き吹き出しは棒の `attach` に付き、縦スクロールと行の折りたたみ・絞り込みに追従し、横スクロールでは棒と一緒に動く。畳み・地・文字色・引出し線は EDIT-24 と同じ部品である。 | representative | `ChartBarBubbles.chrome.test.tsx` の `chartBarChrome_scrollXShiftsBoxLeftWithBar`、`chartBarChrome_hiddenWhenTaskRowCollapsed` | `layoutChartBarBubblePaint` | いいえ |
| VIEW-04-MS-BUBBLE-FOLLOW | 菱形付き吹き出しは菱形に付き、マイルストン表示を切ると描かない。横スクロールでは菱形と一緒に動く。 | n/a | `ChartMilestoneBubbles.chrome.test.tsx` の `chartMilestoneChrome_scrollXShiftsBoxLeftWithDiamond`、`layoutChartMilestoneBubblePaint_returnsNullWhenMilestoneNotInBand`（layout 単体） | — | いいえ |
| VIEW-08-PRED-BUBBLE-FOLLOW | 前後線付き吹き出しは見える折れ線に付き、端のタスクが隠れると描かない。横スクロールで線と一緒に動く。 | n/a | `ChartLinkBubbles.chrome.test.tsx` の `chartPredecessorChrome_scrollXShiftsBoxLeftWithLink`、`chartPredecessorChrome_hiddenWhenEndpointRowCollapsed` | — | いいえ |
| VIEW-15-CONN-BUBBLE-FOLLOW | 繋がり付き吹き出しは円弧の `attach.ratio` 点に付き、端タスクが隠れると描かない。横スクロールで円弧と一緒に動く。 | n/a | `ChartLinkBubbles.chrome.test.tsx` の `chartConnectionChrome_scrollXShiftsBoxLeftWithArc`、`chartConnectionChrome_hiddenWhenEndpointRowCollapsed` | `layoutChartLinkBubblePaint` | いいえ |
| VIEW-02-BAR-RETARGET-SPEC | 棒・菱形・前後・繋がりの取っ手付け替えは EDIT-24 と同じ候補規則である（VIEW-02 本文の参照）。 | representative | EDIT-24-RET-CHART-TARGETS の試験を代表とする | — | いいえ |

---

## VIEW-16 — 説明のための見え方と保存吹き出し

| 単位 ID | 仕様の要約 | 5か所要否 | 主 FT | 単体試験へ任せる内部条件 | 回帰ピン候補 |
| --- | --- | --- | --- | --- | --- |
| VIEW-16-COLLAPSE-OVERRIDE | 説明の `collapsedBubbleIds` で画面上の畳みだけを一時置換し、人が畳みを変えると説明を消してから人の集合を画面上の実効に合わせる。 | representative | EDIT-24-COL-EXPLAIN-SYNC の試験；`src/hooks/schedule/useScheduleFilters.explainBubbleCollapse.test.ts`（hook） | `headlessScheduleSession` の explain_view 試験 | はい（一時畳みと人の畳み） |
| VIEW-16-OVERLAY-BUBBLE-MARK | `explain_overlay` の `marks` に `bubbleId` を渡すと、保存吹き出しの周りに説明枠と短い吹き出しを付ける（棒の抜きや左行枠にはしない）。 | n/a | なし。理由は、オーバーレイ印の DOM 試験が吹き出し feature-tests に無く、E2E・MCP 回帰側に分散している。 | — | はい（説明印と保存吹き出し） |
| VIEW-16-STYLE-DURING-EXPLAIN | 説明表示中も太字・サイズなど吹き出しの地色は通常どおり効く（説明の短い文吹き出しとは別）。 | representative | `SidebarBubbles.chrome.test.tsx` の `speechBubbleChrome_appliesBoldAndFontSizeDuringExplanation` | — | いいえ |

---

## SET-01 — 吹き出し枠線の太さ

| 単位 ID | 仕様の要約 | 5か所要否 | 主 FT | 単体試験へ任せる内部条件 | 回帰ピン候補 |
| --- | --- | --- | --- | --- | --- |
| SET-01-BORDER-BOX-LEADER | 設定の「細い」「標準」「太い」は展開箱と引出し線の枠太さだけに効く。標準は箱 1px・線 1.5px（`--s` を掛けない）。細い／太いは `--s` 比例。 | required | `Sidebar.bubbles.dom.test.tsx` の `TC-SET-11b: sidebar bubble thick border matches the tail and the default stays 1px and 1.5`；`ChartBarBubbles.chrome.test.tsx` の `TC-SET-11c: bar bubble thick border…`；`ChartMilestoneBubbles.chrome.test.tsx` の `TC-SET-11d: milestone bubble thick border…`；`ChartLinkBubbles.chrome.test.tsx` の `TC-SET-11e` / `TC-SET-11f` | `speechBubbleBorderWidth.test.ts` | いいえ |
| SET-01-BORDER-NO-EXTRA | 畳んだ「+」、付け替え候補、透明当たり、選択枠、説明印には枠太さ設定は効かない。 | n/a | `Sidebar.bubbles.dom.test.tsx` の `TC-SET-11g: collapsed plus and retarget candidate dots keep 1px borders when the bubble border is thick` | — | はい（太い設定と候補点） |
| SET-01-BORDER-CONTRAST | 吹き出し専用線色はダークでも `#8a94a6` などコントラストを満たす（テーマ境界色と切り離す）。 | required | `SpeechBubbleBorderContrast.dom.test.tsx` の `speechBubbleBorderContrast_darkBorderAndTailMeetContrastAtFivePlaces` ほか `it.each` の5か所系 | `contrast.test.ts` | いいえ |

---

## EXPORT-01 — 保存吹き出しの書き出し

| 単位 ID | 仕様の要約 | 5か所要否 | 主 FT | 単体試験へ任せる内部条件 | 回帰ピン候補 |
| --- | --- | --- | --- | --- | --- |
| EXPORT-01-DRAW-VISIBLE | 文書の保存吹き出しは、見えている行に限り HTML・SVG・Excel に描く。展開時は保存 dx・dy・width と本文サイズを `labelScale` 独立の画素で置き、引出し線を引く。 | representative | `src/model/exportHtml.test.ts` の `buildScheduleHtml_drawsBubbleTextFillAndLeader`、`buildScheduleSvg_drawsTheSameBubble`；`src/model/exportExcel.test.ts` の `buildExcelExportPayload_exportsSpeechBubblesFromAllFivePlaces` | `collectExportSpeechBubbleLayouts` | いいえ |
| EXPORT-01-HIDDEN-OMIT | `bubblesHidden` が true のとき HTML・SVG・Excel いずれも吹き出しを描かない。 | n/a | `exportHtml.test.ts` の `buildScheduleHtml_omitsSpeechBubblesWhenHidden`、`buildScheduleSvg_omitsSpeechBubblesWhenHidden`；`exportExcel.test.ts` の `buildExcelExportPayload_omitsSpeechBubblesWhenHidden`；`speechBubbleVisibility.test.ts` の `speechBubblesForExport_returnsEmptyWhenHidden` | — | いいえ |
| EXPORT-01-COLLAPSED-PLUS | 畳みは人の `collapsedBubbleIds` だけを反映し、18px の「+」だけを地と文字色付きで描き、引出し線は付けない。 | representative | `exportHtml.test.ts` の `buildScheduleHtml_collapsedBubbleIsPlusWithoutLeader` | — | いいえ |
| EXPORT-01-NO-CHROME | 選択枠と幅グリップ、取っ手・候補は書き出さない。 | representative | `exportHtml.test.ts` の描画アサーション（オーバーレイに UI 用クラスが無いこと） | — | いいえ |
| EXPORT-01-EXCEL-DARK-BORDER | Excel の枠・引出し線色は画面がダークでもライトの `speechBubbleBorder` を使う。 | n/a | `exportExcel.test.ts` の `buildExcelExportPayload_darkSchemeStillUsesLightBubbleBorder` | — | はい（ダーク UI と Excel 色） |
| EXPORT-01-EXCEL-CLIP | 日付列の左より左にはみ出した横位置は左辺に収め、極端な dy でも書き出しは成功する。 | n/a | `exportExcel.test.ts` の `buildExcelExportPayload_leftClippedBubblesKeepNegativeXAtFivePlaces`、`buildExcelExportPayload_exportsBubbleWithNegativeDy` | `finiteExcelPx` | はい（5か所・負オフセット） |
| EXPORT-01-TEXT-ALIGN-OMIT | HTML・SVG・Excel の書き出しは `textAlign` を反映しない（省略時と同じ見た目）。 | n/a | `exportHtml.test.ts` の `exportSpeechBubble_textAlignLeavesHtmlSvgAndExcelUnchanged` | — | いいえ |

---

## 回帰ピン候補の一覧（このステップでは試験ファイルは移さない）

次の単位 ID は、EDIT-24 主文の一行試験より、組み合わせや辺条件を固定しておく候補である（件数は定量表と一致）。

`EDIT-24-ADD-PREDECESSOR-BROKEN`、`EDIT-24-COL-EXPLAIN-SYNC`、`EDIT-24-RET-CHART-TARGETS`、`EDIT-24-RET-HIDDEN-ROW`、`EDIT-24-RET-BROKEN-PRED`、`EDIT-24-CHILD-FOLLOW-LIVE`、`VIEW-16-COLLAPSE-OVERRIDE`、`VIEW-16-OVERLAY-BUBBLE-MARK`、`SET-01-BORDER-NO-EXTRA`、`EXPORT-01-EXCEL-DARK-BORDER`、`EXPORT-01-EXCEL-CLIP`
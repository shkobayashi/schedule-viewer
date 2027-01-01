# 吹き出しの選択

pointer の離しと修飾キーで吹き出し id がどう変わるか、タスク選択との関係、単一 id 用 API と複数選択時に動かせる操作を読む文書である。

## 選択

選択は離したときに付きます。押しただけでは選びません。見るボタンは 0 だけです。0 以外の `pointerdown`、`pointermove`、`pointerup` では選びません。右クリックのメニューは、別の `contextmenu` です。未選択の縁、中身の空き、文字、棒でボタン 0 を押し、移動量が 3px 未満で離すと、その `pointerup` で選びます。押したまま動かすのも、3px 未満ならクリックです。未選択のまま 3px 以上動いた `pointermove` の時点で選び、そのあと移動または付け替えを続けます。3px ちょうどで選び、2px ではまだ選びません。しきい値は `BUBBLE_MOVE_THRESHOLD_PX` の 3 で、タスクバーの 8px には揃えません。付け替えを離したあとも、その吹き出しの id は選ばれたままです。すでに選ばれている吹き出しを、修飾キーなしで押して離しても、選択は残ります。修飾キーなしで別の吹き出しを選ぶと、選ばれている id はその1件になります。Shift とトグルで足すか外すかは「複数選択」です。判断に使う吹き出しと部位は、押したときの target で覚え、離したときの target では取り直しません。

外を離すと、その吹き出しは未選択になります。外しは `pointerup` で、`clearsSpeechBubbleSelectionOnOutsidePointerDown` が外だと言ったときだけです。この判断はボタンを見ません。`pointerdown` では外しません。`pointerdown` の対象も `pointerup` の対象も外のときだけ外します。縁、中身の空き、文字、棒で始まった操作は、離した位置が外でも外しません。別の吹き出しに当たったときは、当たった吹き出しの部位として扱います。

## 複数選択

吹き出しを押したときの選択は、`src/features/speech-bubble/model/speechBubbleSelection.ts` の `speechBubbleSelectionAction` だけが決めます。Shift、Ctrl、⌘ は `speechBubblePointerModifiers` が `shift`、`ctrl`、`meta` にし、左一覧とチャートは離したときと動かしたときとクリックに、その戻りを渡します。タスクを押したときの選択は、`src/features/task-edit/model/taskSelection.ts` の `selectTaskClick` だけが決めます。左一覧の行とチャートの棒は、同じ `selectTaskClick` に同じ修飾キーを渡します。行用と棒用で選択を分けません。

ボタン 0 のまま 3px 未満で離した `up` だけが、吹き出しの選択に足すか、1件を外します。
吹き出しは範囲では選びません。
すでに選ばれている吹き出しをこの `up` で離したとき、Shift、または `isSelectionToggleModifier` が真の修飾なら、その吹き出しだけを外します。
未選択の吹き出しを同じ `up` で離すと、その id を `selectedBubbleIds` の末尾に足し、タスクの選択は残します。
Mac の `isSelectionToggleModifier` は ⌘ だけが真です。
Mac の Ctrl はトグルにせず、その `up` は `select-single` で、`clearOther` は偽です。
Shift は Mac でも、選ばれていれば外し、選ばれていなければ足します。
タスクの Shift は `selectTaskClick` の範囲のままです。
修飾キーのないクリックは、吹き出しなら `selectedBubbleIds` をその1件にしてタスクの選択を空にし、タスクなら `selectTaskClick` の単一選択にして吹き出しの選択を空にします。
同じ押しのあとに来る `click` は選択を変えません。

id を1件だけ見る呼び出し（`selectedBubbleId` と、`onSelectedBubbleIdChange` が渡している値）は、`soleSelectedBubbleId` だけが `selectedBubbleIds` から取ります。配列がちょうど1件のときだけその id で、0件と2件以上は null です。`selectedBubbleIds[0]` では取りません。`onSelectedBubbleIdChange` に id を渡すと、`setSelectedBubbleId` が配列をその1件か空に置き換えます。
2件以上を書くのは `onSelectedBubbleIdChange` ではなく、同じ `selectedBubbleIds` を配列ごと置き換える側です。
別の選択配列は新設しません。

吹き出しが1件以上選ばれているとき、外の `pointerup` は `selectedBubbleIds` を空にします。タスクの選択は変えません。0件のときは何もしません。この判断は `soleSelectedBubbleId` が null かどうかではしません。

移動、拡大縮小、付け替え、Enter、F2、キーでの畳む／展開を許すかを `singleBubbleActionAllowed` だけが決めます。ただし、`selectedBubbleIds` と `selectedTaskIds` が両方空のときのホバーは、Enter とキーの畳みだけはこの関数が偽でも始めます。F2 はこの例外に入れません。
同じ関数に `selectedTaskIds` を足し、タスクが1件でも選ばれていれば偽にします。
タスクだけの複数選択をまとめて動かす処理は、この関数を呼びません。
新しい関数は足しません。
選択が 2 件以上で、その中に吹き出しが 1 件でもあるときは、移動、拡大縮小、付け替え、Enter と F2 の編集、キーでの畳む／展開をしません。
混ざったタスクも動かしません。
3px 以上の `move` は、修飾キーがあっても、未選択なら吹き出しの選択をその1件に置き換えてから移動し、足すことも外すこともしない。タスクを空にするかは、修飾キーのない 3px 未満の `up` と同じで、Shift も Ctrl も ⌘ も無いときだけ空にします。
`selectedBubbleIds` と `selectedTaskIds` が両方空のときは、ホバーした id で Enter の編集とキーの畳みを始めます。F2 は、吹き出しが1件選ばれていて `singleBubbleActionAllowed` が真のときだけ行い、id は `soleSelectedBubbleId` です。吹き出しが2件以上であるか、タスクが1件でも選ばれているために関数が偽のときは、ホバーだけでは編集もキーの畳みも始めません。関数が真のときの Enter は、ホバーした id を先に使い、無ければ `soleSelectedBubbleId` を使います。Enter のホバーは、左一覧とチャートが同じ `hoveredBubbleIdRef` に書いた id です。左一覧の Enter が、その id を自分の吹き出しとして編集できないときは、`preventDefault` も伝播停止もせずに戻ります。キーの畳みは、関数が真のとき id を `soleSelectedBubbleId` にし、選択が空のときだけホバーした id にします。パレットの削除、太字、文字サイズもこの関数を呼びます。

移動は、押した吹き出しがすでに選ばれていて `singleBubbleActionAllowed` が偽のときだけ、始めません。未選択の吹き出しは、タスクが1件でも選ばれていても、ボタン 0 で 3px 以上なら始めて、その1件に置き換えてから続けます。拡大縮小は、`singleBubbleActionAllowed` が真のときだけ始めます。未選択の棒の付け替えは、3px でその1件を選んだあと、関数が真のときだけ始めます。選択中の棒は、関数が真のときだけ、押した時点で付け替えに入ります。

タスクの Ctrl または ⌘ は、`isSelectionToggleModifier` が真のときだけ、入っていれば外し、入っていなければ足します。Shift、Ctrl、⌘ を押してタスクを押したときは、吹き出しの選択を残します。

タスクだけの複数選択は、まとめて移動でき、拡大縮小はしません。

選択は、AI に渡す画面情報へ出します。`buildSelectedBubblesPayload` は `selectedBubbleIds` を先頭から順に返します。件数の上限はここにありません。外部仕様の `selected_bubbles` は、配列に入っている件数を返します。保管は `selectedBubbleIds` です。
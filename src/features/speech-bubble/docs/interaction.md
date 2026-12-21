# 吹き出しの操作

置き場所は [docs/architecture.md](architecture.md) に従います。このファイルは、押したときに何が起きるかを決めます。棒、菱形、繋がり線、左一覧で、別の操作を書きません。

## 領域

押す場所は 5 つです。①縁、②中身の文字がない部分、③文字がある部分、④畳む／展開（−／＋）、⑤吹き出し棒です。付いている先（行、バー、菱形、線、別の吹き出し）で結果を変えません。違うのは、付け替えの候補だけです。

重なったときは ④、⑤、①の辺と角、③、② の順です。当たらなければ外です。辺は枠線を中心に内外あわせて 6px、角は 10px 四方で、どちらも表示倍率に比例します。この幅の要素は、展開中で、線を引くモードでなく、文書を編集できるときに出します。畳んだ吹き出しには出しません。未選択の⑤の当たりは、描いた線と同じ両端を持つ別の線で、太さは描いた線の `stroke-width` と同じです。標準は表示倍率が 2 でも `1.5` です。選択中の⑤は、今の見えない帯で、太さは表示倍率 1 で 12、表示倍率 2 で 24 です。選択が付いても、押しているあいだは当たりの線を消して別の要素に付け替えません。

①の辺と角の当たりは `SpeechBubbleBox` が描きます。クラスは `.sidebar-bubble-edge-hit` と `.sidebar-bubble-corner-hit` です。辺は `data-bubble-edge` が `left` `right` `top` `bottom` のどれかです。角は `data-bubble-corner` が `top-left` `top-right` `bottom-left` `bottom-right` のどれかです。要素自身に `data-bubble-id` があります。右辺には `.sidebar-bubble-resize-handle` も付きます。標準の枠線は 1px です。当たりの中心は枠線の中心です。表示倍率 1 では辺の厚さが `6px`、枠の外へのずらしが `3.5px`、角が一辺 `10px` で外へのずらしが `5.5px` です。表示倍率 2 では辺の厚さが `12px`、外へのずらしが `6.5px`、角が一辺 `20px` で外へのずらしが `10.5px` です。左辺と右辺と四つの角のカーソルは `ew-resize` です。上辺と下辺のカーソルは `grab` で、`ns-resize` にはしません。未選択の⑤の当たり線は、選択を離したときと 3px で付けるこの PR で出します。描いた線は `pointer-events: none` のままです。

吹き出しと部位は、イベントの target から決めます。target が文字ノードなら親要素から見ます。見た要素自身か、祖先のうち `data-bubble-id` を持つ最も近い要素を、その吹き出しにします。`data-bubble-id` が要素自身にあれば、祖先は要りません。`.sidebar-bubble-text` は文字、`.sidebar-bubble-body` は中身の空き、`.sidebar-bubble-resize-handle` は縁です。`.sidebar-bubble-corner-hit` は縁です。`data-bubble-corner` が `top-left` または `bottom-left` のときは左辺と同じ幅の変更、`top-right` または `bottom-right` のときは右辺と同じ幅の変更です。縦の移動量は無視します。`.sidebar-bubble-edge-hit` の `left` と `right` も縁です。`top` と `bottom` は中身の空きと同じです。target が `.sidebar-bubble` そのもので、子でないときも縁です。`.sidebar-bubble-tail-hit` は棒です。この線は箱の外にあり、要素自身の `data-bubble-id` で吹き出しを決めます。`.sidebar-bubble-retarget-hit` と `.sidebar-bubble-retarget-handle` も、`data-bubble-id` の祖先が無くても、そのクラスだけで棒の側の当たりとし、押しても外にしません。`.sidebar-bubble-tail` と、`pointer-events` が `none` の描いた線は、target がそれ自身でも部位にしません。

## 状態

状態は、畳まれているか、選択済みか、本文を編集中か、です。ドラッグ中は、本体の移動、棒の付け替え、枠の拡大縮小のどれか一つです。

一つの操作の結果は一つです。確定と、別のものの選択を、同じ操作で同時に行いません。

## 選択

選択は離したときに付きます。押しただけでは選びません。見るボタンは 0 だけです。0 以外の `pointerdown`、`pointermove`、`pointerup` では選びません。右クリックのメニューは、別の `contextmenu` です。未選択の縁、中身の空き、文字、棒でボタン 0 を押し、移動量が 3px 未満で離すと、その `pointerup` で選びます。押したまま動かすのも、3px 未満ならクリックです。未選択のまま 3px 以上動いた `pointermove` の時点で選び、そのあと移動または付け替えを続けます。3px ちょうどで選び、2px ではまだ選びません。しきい値は `BUBBLE_MOVE_THRESHOLD_PX` の 3 で、タスクバーの 8px には揃えません。付け替えを離したあとも、その吹き出しの id は選ばれたままです。すでに選ばれている吹き出しを、修飾キーなしで押して離しても、選択は残ります。修飾キーなしで別の吹き出しを選ぶと、選ばれている id はその1件になります。Shift とトグルで足すか外すかは「複数選択」です。判断に使う吹き出しと部位は、押したときの target で覚え、離したときの target では取り直しません。

外を離すと、その吹き出しは未選択になります。外しは `pointerup` で、`clearsSpeechBubbleSelectionOnOutsidePointerDown` が外だと言ったときだけです。この判断はボタンを見ません。`pointerdown` では外しません。`pointerdown` の対象も `pointerup` の対象も外のときだけ外します。縁、中身の空き、文字、棒で始まった操作は、離した位置が外でも外しません。別の吹き出しに当たったときは、当たった吹き出しの部位として扱います。

## 複数選択

吹き出しを押したときの選択は、`src/features/speech-bubble/model/speechBubbleSelection.ts` の `speechBubbleSelectionAction` だけが決めます。Shift、Ctrl、⌘ は `speechBubblePointerModifiers` が `shift`、`ctrl`、`meta` にし、左一覧とチャートは離したときと動かしたときとクリックに、その戻りを渡します。タスクを押したときの選択は、`src/model/taskSelection.ts` の `selectTaskClick` だけが決めます。左一覧の行とチャートの棒は、同じ `selectTaskClick` に同じ修飾キーを渡します。行用と棒用で選択を分けません。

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

## キー

編集中の Enter は確定して選択済みに戻します。本文の編集を始めるときは、その吹き出しを `selectedBubbleIds` の1件にし、タスクの選択を空にします。Enter、Ctrl+Enter、⌘Enter で確定したあとも、その1件のままで、タスクは空のままです。Shift+Enter は改行で、編集中のままです。Esc は編集開始時の文に戻し、選択済みにします。履歴には積みません。Ctrl+Enter と ⌘Enter の確定は、今のマニュアルどおり残します。変換中の Enter は、変換の確定だけです。

ドラッグ中の Esc は、本体の移動、棒の付け替え、辺と角の幅の変更のどれでも、押したときの dx、dy、付け先、幅、選択へ戻します。押したときの選択は、押した時点の `selectedBubbleIds` と `selectedTaskIds` です。Esc はこの二つの配列を、そのときの並びのまま戻します。3px の move が吹き出しを1件に置き換え、タスクを空にしていても、同じです。履歴には積みません。戻したあとの pointerup は、移動も付け替えも幅も確定しません。この Esc は、ドラッグしている要素を target にした keydown を window のキャプチャで受け、preventDefault と stopImmediatePropagation をします。編集中の Esc、ダイアログの Esc、メニューの Esc、線を引くモードの Esc は、このとき動きません。3px 以上動いて本体移動に入ったあとの Esc は、上のとおり戻します。未選択だった吹き出しは、3px で一度選ばれても、Esc のあと未選択に戻ります。選択済みだった吹き出しは、選ばれたままです。3px 未満で、選択中の棒の付け替えにも、選択済みの辺と角の幅変更にも入っていないときは、押しているだけでドラッグ中ではありません。この Esc は吹き出しの位置も付け先も幅も選択も変えず、イベントを消費しません。離したときの選択は、今のクリックのままです。選択中の棒は、押した時点で付け替えのドラッグです。移動量が 0 でも Esc は元の付け先と選択へ戻し、離しても確定しません。未選択の棒は、3px 未満では付け替えに入らないので、その Esc は消費しません。3px 以上で付け替えに入ったあとの Esc は戻します。選択済みの左辺、右辺、四つの角は、画面上の横移動の絶対値が 1 以上で `drag.moved` が真になったあとの Esc も戻します。割った値の比較は `1 / 表示倍率` です。この開始は 3px を待ちません。プレビューが先に出ていても、フラグが立つ前の Esc は消費しません。未選択の左辺、右辺、角は幅を変えず本体移動なので、3px 未満の Esc は消費しません。

## 畳みと棒

畳んだ吹き出しに出るのは ④の＋だけです。縁、中身、文字、棒は出さず、当たりも出しません。④の `click` は、1回ごとに畳むか展開し、選択は持ち越します。ダブルクリックに含まれる2回の `click` も、それぞれその `click` として畳むか展開します。`dblclick` は編集を始めず、その2回の `click` がした畳みと展開に加えて、畳むことも展開することもしません。④を押してから `BUBBLE_MOVE_THRESHOLD_PX` の 3px 以上動かすと、吹き出しは動かず、その押しのあとに来る `click` は畳むことも展開することもしません。2px では畳むか展開し、3px ではしません。編集中は④を出しません。1回目の click の座標から `BUBBLE_MOVE_THRESHOLD_PX` の 3px 未満の pointerdown では、2回目の click を待つ window のリスナーを外しません。3px 以上離れた pointerdown と、次の click と、500ms と、アンマウントでは外します。比較は `distancePx >= BUBBLE_MOVE_THRESHOLD_PX` です。

## ドラッグ

未選択の②中身の空き（`.sidebar-bubble-body`）と③文字（`.sidebar-bubble-text`）のドラッグは本体の移動です。未選択の①縁で target が `.sidebar-bubble` 自身のときは、ボタン 0 でも移動を始めず、選択の記録だけをします。未選択の左辺、右辺、四つの角、および右辺の幅ハンドルは、ボタン 0 で 3px 以上動いた `pointermove` から本体移動です。幅は確定しません。3px 未満で離したときは選び、幅も dx も dy も確定しません。選択済みの左辺と右辺は、その向きに幅を変えます。反対側の辺は固定です。右辺は dx を変えません。左辺は右辺が動かないように dx と幅を一緒に変えます。幅は 72 未満にしません。選択済みの角は横の移動量だけを隣の左辺または右辺と同じ式で幅にします。縦の移動量は無視します。dy は変わりません。上辺と下辺は拡大縮小の握りではありません。選択済みでも未選択でも、②中身の空きと同じ本体移動です。幅は変わりません。ボタン 2 では、辺も角も、選択の配列も幅も dx も dy も変わりません。未選択の棒は、3px 未満では付け替えの候補を出さず、3px に達して選んだあとで付け替えに入ります。選択中の棒は、今どおり押した時点で付け替えに入ります。選択済みの②③は本体の移動です。⑤のドラッグは付け替えです。

ドラッグは、主ボタンを押しているあいだだけ始まり、押しているあいだだけ続きます。待ちのドラッグは、pointerup と pointercancel と lostpointercapture で消します。pointermove で (buttons & 1) が 0 のときは、ドラッグを始めず、すでに待ちなら位置も幅も付け先も確定せずに取り消します。
pointercancel と lostpointercapture は、位置も幅も付け先も取り消し履歴も書きません。window に付けたドラッグの pointermove、pointerup、pointercancel、lostpointercapture は、描き直しで外しません。

編集中のドラッグは、押した瞬間に確定して選択済みに戻すだけで、拡大縮小も付け替えも本体の移動も始めません。対象は、編集している吹き出しの①（左辺、右辺、四つの角、幅の握り、子ではない箱）、その上辺と下辺の当たり、⑤、別の吹き出しの①②③⑤と上辺と下辺、行、棒、ひし形、線、何もない場所です。ボタンは見ません。Shift、Ctrl、⌘ が付いていても同じ確定で、複数選択は始めません。編集している吹き出しの `.sidebar-bubble-textarea` の中のドラッグだけが、文字の範囲選択です。

拡大縮小は、文字が全部見える大きさより小さくしません。幅を縮めると折り返して高さが増えます。高さは文字の量と幅から決まり、JSON には書きません。高さは文字の高さより縮みません。文字より高い空の余白は残しません。幅は 72 未満にしません。72 より大きい別の下限や、はみ出しを…で省くことはしません。

ドラッグ中（Esc が戻すのと同じ間）、ほかの吹き出しはホバーにも押下にも反応しません。ポインタが入っても編集のホバーにはせず、ボタン 0 の押下でも selected を付けず、その吹き出しの left と top は変わりません。行などほかの場所も、ホバーの hovered と押下の selected を付けません。付け替えのドラッグのときだけ、候補（.sidebar-bubble-retarget-candidate）が反応し、吸着中の候補は class に active が付きます。ファイル以外のドロップは無視します。

ドラッグしている吹き出しに付いた子は、親のライブの位置に追従する。追従はホバーでも押下でもない。子を押しても selected は付かず、追従した位置からさらに動かない。子でない吹き出しは、left と top も変わらない。

## 編集

②③のダブルクリックで編集に入ります。③はクリックした位置にカーソルを置き、全文は選びません。②は末尾に置きます。clickCount が 2 のとき、左辺、右辺、四つの角、右辺の幅ハンドル、子ではない箱のダブルクリックは、クリックと同じで、編集に入りません。上辺と下辺のダブルクリックは、中身の空きと同じで、編集に入ります。⑤と外のダブルクリックも、クリックと同じで、編集に入りません。

編集中の②③は編集を続けます。②のクリックは、一番近い行の末尾へカーソルを置きます。テキストエリアのダブルクリックは編集を続けたままブラウザが単語を選び、トリプルクリックは全文を選ぶ。②のダブルクリックをクリックと同じにする文は、編集中のテキストエリアには当てはめない。

編集中に、編集している吹き出しの `.sidebar-bubble-textarea` 以外を押すと、クリックでもドラッグでも右クリックでも、どのボタンでも、pointerdown の時点で確定して元の吹き出しを選択済みにします。メニューは出さず、押した先は選びません。移動も幅の変更も付け替えも始めません。同じポインタの pointermove と pointerup と contextmenu でも、それらを始めません。確定した pointerdown に続く click と contextmenu は、押した先が吹き出し、チャートの当たり、行、それらのメニューのときだけ、選択とメニューを変えない。この4種のときだけ、その pointerdown で `preventDefault` を呼び、続く click と contextmenu を止める。チャートの当たりは `.konvajs-content` の中と `canvas` と `[data-konva-hit]`、行は `.sidebar-row`、メニューは `role` が `menu` または `menuitem`、吹き出しは `.sidebar-bubble` である。これら以外（取り消し、やり直し、今日、差分帯の取っ手 `.diff-strip-handle`、そのほかのツールバーのボタン）を押したときも編集は確定し、元の吹き出しは選択済みのままです。この pointerdown では `preventDefault` を呼ばず、続く click も止めません。差分帯の取っ手の click は差分の領域（role が region、名前が「差分」）を開きます。取り消しの click は履歴を1段戻します。今日の click は今日の位置へスクロールします。編集を続けるのは、その textarea の中だけです。

編集中の pointerdown、click、contextmenu が、編集を続けるか、確定して止めるか、確定して通すかは、`src/features/speech-bubble/model/speechBubbleEditPress.ts` の `speechBubbleEditPressDecision` だけが決める。左一覧の箱、チャートの吹き出し層、`useSpeechBubbleTextEdit` の document リスナーは、この関数の戻り値だけに従い、target が入力欄か縁か行か canvas かを自分では分類しない。

`speechBubbleEditPressDecision` の戻り値は `keep`、`commit-and-prevent`、`commit-and-pass`、`ignore` のどれか一つである。`keep` は何もせず、`preventDefault` も呼ばない。`commit-and-prevent` は pointerdown で確定し、`preventDefault` を呼び、続く click と contextmenu を1回だけ止める。`commit-and-pass` は pointerdown で確定し、`preventDefault` を呼ばず、続く click も止めない。`ignore` は確定も `preventDefault` もしない。編集中でないときの④（`.sidebar-bubble-toggle` と `.sidebar-bubble-collapsed-marker`）は `ignore` である。編集中の④は、ボタン 0 の `pointerdown` と `click` だけ `ignore` である。ボタン 2 の `pointerdown` と `contextmenu` は `commit-and-prevent` である。`commit-and-prevent` は上のとおりの確定と、続く `contextmenu` を1回止める処理を使う。

移動、幅の変更、箱自身の選択の記録は、`src/features/speech-bubble/model/speechBubblePointerDown.ts` の `speechBubblePointerDownDecision` だけが決める。左一覧とチャートの吹き出し層は、この戻り値を実行するだけで、`target === currentTarget` で部位を分けない。④の pointerdown、click、dblclick は、`src/features/speech-bubble/model/speechBubbleCollapseToggle.ts` の `speechBubbleCollapseToggleDecision` だけが決める。左一覧、チャートの吹き出し層、箱は、この戻り値を実行するだけで、④かどうかを自分では分けない。戻り値は `toggle`、`start-edit`、`stop`、`pass` のどれか一つである。`toggle` は伝播を止めて畳むか展開する。`start-edit` は伝播を止めて編集を始める。`stop` は伝播を止めるだけである。`pass` は伝播を止めない。`click` は、`distancePx` が 3 未満なら展開中でも畳みでも `toggle` である。`distancePx` が 3 以上の `click` は `stop` である。`pointerdown` と `dblclick` は、展開中でも畳んだ印でも、左一覧でもチャートでも `stop` である。引数 `stopCollapsedMarker` は渡さない。`start-edit` と `pass` は、この関数は返さない。呼び出し側は、返したときは今どおり実行する。⑤の付け替え開始は、今の呼び出し側に残す。辺のダブルクリックは、この関数では決めない。

線を引くモードで pointerdown を止めるのは、辺と角のハンドラ（`listener` が `edge`）から呼んだときだけである。本文の移動と、箱自身の選択の記録は、線を引くモードでも始める。

④以外のクリックとダブルクリックとトリプルクリックは、`src/features/speech-bubble/model/speechBubbleClick.ts` の `speechBubbleClickDecision` だけが決める。戻り値は `none`、`select`、`start-edit`、`keep-native`、`select-all` のどれか一つである。`linkMode` のクリックは `none` である。`clickCount` が 3 のときは、部位では分けず `select-all` である。`clickCount` が 4 以上のときは 3 にしない。編集中の `.sidebar-bubble-textarea` では、`clickCount` が 2 のときも 4 以上のときも `keep-native` であり、`start-edit` にはしない。`.sidebar-bubble-textarea` 以外で `clickCount` が 2 のとき、①の左辺、右辺、四つの角、右辺の幅ハンドル、子ではない `.sidebar-bubble` は、`clickCount` が 1 のクリックと同じであり、`linkMode` でなければ `select`、`linkMode` なら `none` で、`start-edit` にはしない。⑤と外も、`clickCount` が 1 のクリックと同じであり、`linkMode` でなければ `select`、`linkMode` なら `none` で、`start-edit` にはしない。上辺と下辺は②と同じ `start-edit` である。②と③も `start-edit` である。`clickCount` が 4 以上で `.sidebar-bubble-textarea` 以外のときは、縁でも `start-edit` である。呼び出し側は `click` の `detail` と `dblclick` の `detail` を `clickCount` に渡す。`detail` が 1 未満の `click` は 1 として渡す。`dblclick` の `detail` が 2 未満のときは 2 として渡す。`keep-native` は編集を続け、`preventDefault` を呼ばず、`selectionStart` と `selectionEnd` を変えない。単語の選択はブラウザの既定動作である。編集中の `select-all` は `selectionStart` を 0、`selectionEnd` を文の長さにし、編集を続ける。編集中でない `select-all` は編集を始める。`normalizePointer` は画面から呼ばない。65行の、`clickCount` が 2 のとき左辺、右辺、四つの角、右辺の幅ハンドル、子ではない箱のダブルクリックをクリックと同じにする挙動と、上辺と下辺のダブルクリックを中身の空きと同じにする挙動は、この関数が満たす。⑤と外のダブルクリックをクリックと同じにする挙動も、この関数が満たす。67行の、編集中のテキストエリアのダブルクリックが単語を選ぶ望ましい挙動は、`keep-native` がブラウザの既定動作に任せたことで満たす。

右クリックで吹き出しのメニューを出すか、そのとき選択するかを、`src/features/speech-bubble/model/speechBubbleContextMenu.ts` の `speechBubbleContextMenuDecision` だけが決める。編集中は、この関数が `speechBubbleEditPressDecision` を呼ぶ。左一覧とチャートの層は、`keep`、`commit-and-prevent`、`commit-and-pass`、`ignore` を自分で分けない。この関数は `keep` を `keep-native` に、両方の commit を `suppress` に写す。編集中の④の `contextmenu` は `speechBubbleEditPressDecision` が `commit-and-prevent` を返すので `suppress` となり、メニューは出さない。`ignore` のあとと、未編集のときは、target からこの関数の中だけで部位を分ける。`.sidebar-bubble-toggle` と `.sidebar-bubble-collapsed-marker` は④で、未編集の④は今どおり戻り値は `{ kind: "bubble-menu", select: false }` である。それ以外の未編集は `{ kind: "bubble-menu", select: true }` である。呼び出し側は `select` が true のときだけ、その吹き出しを選ぶ。線を引くモードで `pass` を返すのは、畳んだ印が `guardLinkMode` のときだけである。線を引くモードでメニューを開かないのは、`openSpeechBubbleContextMenu` が `linkSourceId` のあるとき何もしないからである。④の右クリックは、線を引くモードでも、選択の配列を変えない。

編集している吹き出しの `.sidebar-bubble-textarea` を右クリックしたときは、左一覧でもチャートの棒、菱形、前後、繋がりでも、編集を続け、`preventDefault` を呼ばず、アプリのメニューは出さない。編集中でない①②③⑤の右クリックは、その吹き出しのメニューを出して選択する。④の右クリックは同じメニューを出すが、選択は変えない。

上辺と下辺の当たりは textarea の外なので確定です。別の吹き出しの②（`.sidebar-bubble-body`）と③（`.sidebar-bubble-text`）を押したときも確定し、押した吹き出しは選びません。編集中の吹き出しには④がありません。別の吹き出しの④（`.sidebar-bubble-toggle` と畳んだ印）は、ボタン 0 だけ畳む／展開のままで確定せず、ボタン 2 の `pointerdown` と `contextmenu` は確定して編集していた吹き出しを選択済みのままにし、メニューは出さない。空白だけ、または空の文で確定したときは保存しません。編集前の文のまま閉じ、履歴には積みません。空でない文は、文書の文と違えば取り消しの1段だけで、同じ操作の blur がもう一度確定を呼んでも段は増えません。違わなければ履歴に積みません。確定したあとは、フォーカスを吹き出しにも行にも検索欄にも移しません。Enter、Ctrl+Enter、⌘Enter の確定と、Esc の復元と、変換中の Enter は、キーの節のままです。

編集中も⑤の当たり線 `.sidebar-bubble-tail-hit` は出す。取っ手と候補は出さない。この線を押したときも、確定して元の吹き出しを選択済みにし、付け替えは始めない。

## 右クリック

編集していないとき（畳んだときも同じ）は、吹き出し全体のメニューを出す。項目は地の色、文字色、太字、文字の大きさ、文字の寄せ、削除に加え、「吹き出しを追加」と、展開中は「畳む」、畳んでいるときは「広げる」である。「畳む」と「広げる」は④のクリックと同じ `toggleSpeechBubbleCollapsed` を通り、説明のための見え方（VIEW-16）が掛かっているときは説明を先に消してから人の `collapsedBubbleIds` を切り替える。本文を編集中は、色・太字・サイズ・寄せと同じく「畳む」と「広げる」は出さない。「削除」は出る。①②③⑤の右クリックは、その吹き出しを選択済みにする。④（「−」と「+」）の右クリックは同じメニューを出すが、選択の配列は変えない。すでに選ばれていればその id のまま、選ばれていなければ未選択のまま、ほかに選ばれている id もそのままである。編集中の②③は、切り取り、コピー、貼り付け、すべて選択の文字用メニューを出し、編集中のままである。編集中の文字メニュー（切り取り、コピー、貼り付け、すべて選択）には「吹き出しを追加」を出さない。文字ごとの装飾は出さない。編集中の①⑤、上辺と下辺、別の吹き出しの①②③⑤、行、棒、ひし形、線、何もない場所は、どのボタンのクリックでもドラッグでも右クリックでも、確定して選択済みにするだけで、メニューは出さない。編集中に別の吹き出しの④を、ボタン 2 の pointerdown または contextmenu で右クリックしたときは、確定して編集していた吹き出しを選択済みのままにし、メニューは出さない。ボタン 0 のクリックは、今の畳むか展開のままである。外で編集中でないときは、その場所のメニューがあれば出し、吹き出しは未選択にする。

選択が付くかは、`src/features/speech-bubble/model/speechBubbleSelection.ts` の `speechBubbleSelectionAction` だけが決める。押した直後、動かしたとき、離したとき、クリックの4つは、この関数の `phase` で分ける。修飾キーは `speechBubblePointerModifiers` の戻りを渡す。戻りは `none`、`select-single`、`add`、`remove` のいずれかである。`click` は `none` である。

左一覧、チャートの吹き出し層、箱、棒、菱形、前後、繋がりのホストは、吹き出しの target を `closest`、`classList`、`matches`、`target === currentTarget` で部位に分けない。部位は `hitTest` と、`speechBubblePointerDownDecision`、`speechBubbleClickDecision`、`speechBubbleContextMenuDecision`、`speechBubbleSelectionAction` の中だけが分ける。`SidebarBubbles.tsx` の選択記録、`SpeechBubbleLayer.tsx` の選択記録、`SpeechBubbleBox.tsx` のクリックがまだ呼んでいる `hitTest` は、この整理では残す。これらの `hitTest` を判定関数のうしろへ移すのは、後の PR である。カーソルは `speechBubbleEdgeHitInlineStyle` と `speechBubbleCornerHitInlineStyle` のままである。ホバーした id をチャートへ足すのは、この整理では行わない。

## 文字の選択

カーソルで文字を反転できるのは、文字を入力する欄だけです。吹き出しの編集中の `.sidebar-bubble-textarea`、行名のダイアログの `#hierarchyName`、検索欄の `.search-input`、詳細の `#detailName`、そのほかの `textarea`、文字を入れる `input`（type が空、`text`、`search`、`url`、`tel`、`password`、`email`、`number`、`date`、`datetime-local`、`time`、`month`、`week`）、`contenteditable` が `true` または空の要素です。`button`、`checkbox`、`radio`、`range`、`color`、`file`、`submit`、`reset`、`hidden`、`image` の input は欄に数えません。編集中でない吹き出しの本文、説明の帯、版の行、行名の表示は欄ではありません。

DOM の対応は、吹き出しの部位と同じです。target が文字ノードなら親要素を見ます。`.sidebar-bubble-text` は文字、`.sidebar-bubble-body` は中身の空き、`.sidebar-bubble-edge-hit` と `.sidebar-bubble-corner-hit` と子ではない `.sidebar-bubble` は縁、`.sidebar-bubble-tail-hit` は棒です。反転を止める判定は部位の名前を取り直さず、その要素が入力欄かどうかだけを見ます。

反転を止めるかは、押したボタンを見ません。`selectstart` にボタンは使いません。`pointerdown` はボタン 0 でもボタン 2 でも、入力欄の外なら `removeAllRanges` で範囲を消します。吹き出しを選ぶ判定（ボタン 0 だけ）とは別です。入力欄の中では、どちらのボタンでも範囲を消さず、`selectstart` の既定動作も止めません。

聞き取りは `document` のキャプチャです。`pointerdown` の `stopPropagation` は、キャプチャよりあとなので、消しを避けられません。テストは、その部位の要素へ `bubbles: true` で送り、`window` や `document` だけへは送りません。`selectstart` は `cancelable: true` で同じ要素へ送ります。尾のボタン 0 は、今の付け替え開始が `removeAllRanges` を呼ぶので、範囲が空になったことだけでは新しい処理の根拠にしません。尾はボタン 2 の `pointerdown` で範囲が空になることと、`selectstart` の `defaultPrevented` が true であることを根拠にします。

`pointerdown` では `preventDefault` しません。吹き出しの移動、付け替え、幅の変更は、今の処理のままです。`dragstart` は、入力欄の外では `preventDefault` します。入力欄の中では止めません。`copy`、`cut`、`paste` は聞きません。ファイルを含まないドロップ（ドラッグした文字、リンク、要素、パスが空の Drop）は無視します。エラーの文は出さず、スケジュールも履歴も変えません。拡張子 .json のファイルがちょうど 1 件のときは、今どおり開きます。2 件以上、フォルダ、.json 以外は、今どおり開かず「スケジュールの JSON は、1つだけドロップしてください。」を 1 件出します。

マウントしたアプリの検索欄（`.search-input`）または編集中の `.sidebar-bubble-textarea` へ、`bubbles: true` かつ `cancelable: true` の `copy` と `paste` を送り、`defaultPrevented` は false、`selectionStart` と `selectionEnd` は送る前と同じ整数であることを確かめます。

説明の帯（「説明を表示しています」と summary）は、ドラッグでコピーする操作を持たない読み取り専用です。説明の中身を渡すのは MCP と差分のコピーです。帯も吹き出し本文も、説明中に反転しません。絞り込み、折りたたみ、全体非表示、書き出し、ズーム、読み取り PNG、取り消し、別ウィンドウでも、入力欄以外は反転しません。書き出した HTML には `user-select` を書きません。行の名前の表示（`.row-label`）は入力欄ではなく、もともと反転せず、今回も反転しません。設定の版の行（`.settings-app-version`）は、これまでドラッグで選べました。入力欄ではないので、今回から反転しません。コピーボタンは足しません。

文字の反転のテストで位置を書くときは、半分の px を `149.5px` の字のまま比べ、`toBeCloseTo` は使いません。

## テスト

仕様の根拠にするテストは、マウントしたアプリで、棒、菱形、繋がり線、左一覧を操作します。純粋な関数のテストだけを、チェックリストや test-spec の根拠にしません。`fireEvent.click` では、離したときの選択を証明しません。選択のテストは、部位の要素へ `pointerdown` を送り、同じ要素へ `pointermove` と `pointerup` を `bubbles: true` で送ります。`document` や `window` だけへは送りません。`contextmenu` は、ボタン 0 以外で選ばれないことを見るテストには送りません。期待値は整数の px か、半分の px なら小数リテラルで、`toBeCloseTo` は使いません。幅が奇数で位置が半分の px になるとき（例: マイルストン吹き出しの箱の left が `149.5`、標準の尾の `stroke-width` が `1.5`）は、丸めずにその字のまま書きます。文書に書くテスト名は、`it` の文字列と一字違わず同じにします。外かどうかの判定は押したボタンを見ません。テストは左ボタンと左以外のボタンの両方で、`pointerdown` の直後は選択が残り、`pointerup` で外れるか残るかを確かめます。送り先は、そのクラスだけを持つ要素を `document.body` に置いたものです。画面上の部位へ送ると、付け替えの開始が伝播を止め、外の判定を通りません。選択がボタン 0 だけに付くことは、マウントした部位へボタン 0 とボタン 2 の `pointer` だけを送って確かめます。押した後の動作はボタンで変わります。たとえば④の右クリックはメニューを出すだけで、左クリックの畳む／展開はしません。クリック、ダブルクリック、右クリックの操作テストは、`src/test/appDomMount.tsx` の `realDoubleClick` と `realContextMenu` を使い、`dblclick` や `contextmenu` だけは送らない。

移動のテストは、マウントしたアプリの部位へ、ボタンを付けた `pointerdown` と `pointermove` と `pointerup` を、その部位の要素へ `bubbles: true` で送る。`window` や `document` だけへ送って位置が変わっても、移動の根拠にしない。②は `.sidebar-bubble-body`、③は `.sidebar-bubble-text`、①の箱の縁は子ではない `.sidebar-bubble` 自身へ送る。ボタン 0 とボタン 2 の両方を書き、ボタン 2 では選択の配列が空のまま、dx と dy と left と top が変わらないことを確かめる。期待する left と top は `149.5px` や `152.5px` や `-17px` のように文字列のまま比べ、`toBeCloseTo` と四捨五入は使わない。保存した dx と dy は整数のリテラルで、動かす前と離したあとで書く。

幅を変えるテストは、マウントしたアプリの辺か角へ、ボタンを付けた `pointerdown` と `pointermove` と `pointerup` を、その要素へ `bubbles: true` で送る。`window` や `document` だけへ送らない。ボタン 0 とボタン 2 の両方を書く。期待する left は `12px` や `13px` のように文字列のまま比べ、`toBeCloseTo` と四捨五入は使わない。保存した width と dx と dy は整数のリテラルで、動かす前と離したあとで書く。

## 実装順

既存の処理がこの規則と違う箇所は、その操作を受け持つ PR が 4 箇所まとめて直します。別の修正で、箇所ごとの特例を足しません。未使用の export を残しません。
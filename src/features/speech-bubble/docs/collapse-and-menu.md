# 畳み・棒と右クリック

④の畳む／展開、`speechBubbleCollapseToggleDecision`、吹き出しコンテキストメニュー、選択と `hitTest` の所在を読む文書である。

## 畳みと棒

畳んだ吹き出しに出るのは ④の＋だけです。縁、中身、文字、棒は出さず、当たりも出しません。④の `click` は、1回ごとに畳むか展開し、選択は持ち越します。ダブルクリックに含まれる2回の `click` も、それぞれその `click` として畳むか展開します。`dblclick` は編集を始めず、その2回の `click` がした畳みと展開に加えて、畳むことも展開することもしません。④を押してから `BUBBLE_MOVE_THRESHOLD_PX` の 3px 以上動かすと、吹き出しは動かず、その押しのあとに来る `click` は畳むことも展開することもしません。2px では畳むか展開し、3px ではしません。編集中は④を出しません。1回目の click の座標から `BUBBLE_MOVE_THRESHOLD_PX` の 3px 未満の pointerdown では、2回目の click を待つ window のリスナーを外しません。3px 以上離れた pointerdown と、次の click と、500ms と、アンマウントでは外します。比較は `distancePx >= BUBBLE_MOVE_THRESHOLD_PX` です。

④の pointerdown、click、dblclick は、`src/features/speech-bubble/model/speechBubbleCollapseToggle.ts` の `speechBubbleCollapseToggleDecision` だけが決める。左一覧、チャートの吹き出し層、箱は、この戻り値を実行するだけで、④かどうかを自分では分けない。戻り値は `toggle`、`start-edit`、`stop`、`pass` のどれか一つである。`toggle` は伝播を止めて畳むか展開する。`start-edit` は伝播を止めて編集を始める。`stop` は伝播を止めるだけである。`pass` は伝播を止めない。`click` は、`distancePx` が 3 未満なら展開中でも畳みでも `toggle` である。`distancePx` が 3 以上の `click` は `stop` である。`pointerdown` と `dblclick` は、展開中でも畳んだ印でも、左一覧でもチャートでも `stop` である。引数 `stopCollapsedMarker` は渡さない。`start-edit` と `pass` は、この関数は返さない。呼び出し側は、返したときは今どおり実行する。⑤の付け替え開始は、今の呼び出し側に残す。辺のダブルクリックは、この関数では決めない。

右クリックで吹き出しのメニューを出すか、そのとき選択するかを、`src/features/speech-bubble/model/speechBubbleContextMenu.ts` の `speechBubbleContextMenuDecision` だけが決める。編集中は、この関数が `speechBubbleEditPressDecision` を呼ぶ。左一覧とチャートの層は、`keep`、`commit-and-prevent`、`commit-and-pass`、`ignore` を自分で分けない。この関数は `keep` を `keep-native` に、両方の commit を `suppress` に写す。編集中の④の `contextmenu` は `speechBubbleEditPressDecision` が `commit-and-prevent` を返すので `suppress` となり、メニューは出さない。`ignore` のあとと、未編集のときは、target からこの関数の中だけで部位を分ける。`.sidebar-bubble-toggle` と `.sidebar-bubble-collapsed-marker` は④で、未編集の④は今どおり戻り値は `{ kind: "bubble-menu", select: false }` である。それ以外の未編集は `{ kind: "bubble-menu", select: true }` である。呼び出し側は `select` が true のときだけ、その吹き出しを選ぶ。線を引くモードで `pass` を返すのは、畳んだ印が `guardLinkMode` のときだけである。線を引くモードでメニューを開かないのは、`openSpeechBubbleContextMenu` が `linkSourceId` のあるとき何もしないからである。④の右クリックは、線を引くモードでも、選択の配列を変えない。

編集している吹き出しの `.sidebar-bubble-textarea` を右クリックしたときは、左一覧でもチャートの棒、菱形、前後、繋がりでも、編集を続け、`preventDefault` を呼ばず、アプリのメニューは出さない。編集中でない①②③⑤の右クリックは、その吹き出しのメニューを出して選択する。④の右クリックは同じメニューを出すが、選択は変えない。

## 右クリック

項目の組み立ては `src/features/speech-bubble/operations/speechBubbleContextMenu.tsx` が行う。編集していないとき（畳んだときも同じ）は、吹き出し全体のメニューを出す。項目は地の色、文字色、太字、文字の大きさ、文字の寄せ、削除に加え、「吹き出しを追加」と、展開中は「畳む」、畳んでいるときは「広げる」である。「畳む」と「広げる」は④のクリックと同じ `toggleSpeechBubbleCollapsed` を通り、説明のための見え方（VIEW-16）が掛かっているときは説明を先に消してから人の `collapsedBubbleIds` を切り替える。本文を編集中は、色・太字・サイズ・寄せと同じく「畳む」と「広げる」は出さない。「削除」は出る。①②③⑤の右クリックは、その吹き出しを選択済みにする。④（「−」と「+」）の右クリックは同じメニューを出すが、選択の配列は変えない。すでに選ばれていればその id のまま、選ばれていなければ未選択のまま、ほかに選ばれている id もそのままである。編集中の②③は、切り取り、コピー、貼り付け、すべて選択の文字用メニューを出し、編集中のままである。編集中の文字メニュー（切り取り、コピー、貼り付け、すべて選択）には「吹き出しを追加」を出さない。文字ごとの装飾は出さない。編集中の①⑤、上辺と下辺、別の吹き出しの①②③⑤、行、棒、ひし形、線、何もない場所は、どのボタンのクリックでもドラッグでも右クリックでも、確定して選択済みにするだけで、メニューは出さない。編集中に別の吹き出しの④を、ボタン 2 の pointerdown または contextmenu で右クリックしたときは、確定して編集していた吹き出しを選択済みのままにし、メニューは出さない。ボタン 0 のクリックは、今の畳むか展開のままである。外で編集中でないときは、その場所のメニューがあれば出し、吹き出しは未選択にする。

選択が付くかは、`src/features/speech-bubble/model/speechBubbleSelection.ts` の `speechBubbleSelectionAction` だけが決める。押した直後、動かしたとき、離したとき、クリックの4つは、この関数の `phase` で分ける。修飾キーは `speechBubblePointerModifiers` の戻りを渡す。戻りは `none`、`select-single`、`add`、`remove` のいずれかである。`click` は `none` である。

左一覧、チャートの吹き出し層、箱、棒、菱形、前後、繋がりのホストは、吹き出しの target を `closest`、`classList`、`matches`、`target === currentTarget` で部位に分けない。部位は `hitTest` と、`speechBubblePointerDownDecision`、`speechBubbleClickDecision`、`speechBubbleContextMenuDecision`、`speechBubbleSelectionAction` の中だけが分ける。`useSpeechBubbleBoxInteraction.ts` の選択記録と、`SpeechBubbleBox.tsx` のクリックがまだ呼んでいる `hitTest` は、この整理では残す。これらの `hitTest` を判定関数のうしろへ移すのは、後の PR である。カーソルは `speechBubbleEdgeHitInlineStyle` と `speechBubbleCornerHitInlineStyle` のままである。ホバーした id をチャートへ足すのは、この整理では行わない。
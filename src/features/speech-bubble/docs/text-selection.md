# 入力欄以外での文字反転

DOM 上で文字の範囲選択を許す要素と、吹き出し未編集時などで反転を止める条件を読む文書である。判定の実装は `src/shared/ui` の `isTextEntryElement` と App のフックに置く（[architecture.md](architecture.md) の決まり 8）。

カーソルで文字を反転できるのは、文字を入力する欄だけです。吹き出しの編集中の `.sidebar-bubble-textarea`、行名のダイアログの `#hierarchyName`、検索欄の `.search-input`、詳細の `#detailName`、そのほかの `textarea`、文字を入れる `input`（type が空、`text`、`search`、`url`、`tel`、`password`、`email`、`number`、`date`、`datetime-local`、`time`、`month`、`week`）、`contenteditable` が `true` または空の要素です。`button`、`checkbox`、`radio`、`range`、`color`、`file`、`submit`、`reset`、`hidden`、`image` の input は欄に数えません。編集中でない吹き出しの本文、説明の帯、版の行、行名の表示は欄ではありません。

DOM の対応は、吹き出しの部位と同じです。target が文字ノードなら親要素を見ます。`.sidebar-bubble-text` は文字、`.sidebar-bubble-body` は中身の空き、`.sidebar-bubble-edge-hit` と `.sidebar-bubble-corner-hit` と子ではない `.sidebar-bubble` は縁、`.sidebar-bubble-tail-hit` は棒です。反転を止める判定は部位の名前を取り直さず、その要素が入力欄かどうかだけを見ます。

反転を止めるかは、押したボタンを見ません。`selectstart` にボタンは使いません。`pointerdown` はボタン 0 でもボタン 2 でも、入力欄の外なら `removeAllRanges` で範囲を消します。吹き出しを選ぶ判定（ボタン 0 だけ）とは別です。入力欄の中では、どちらのボタンでも範囲を消さず、`selectstart` の既定動作も止めません。

聞き取りは `document` のキャプチャです。`pointerdown` の `stopPropagation` は、キャプチャよりあとなので、消しを避けられません。テストは、その部位の要素へ `bubbles: true` で送り、`window` や `document` だけへは送りません。`selectstart` は `cancelable: true` で同じ要素へ送ります。尾のボタン 0 は、今の付け替え開始が `removeAllRanges` を呼ぶので、範囲が空になったことだけでは新しい処理の根拠にしません。尾はボタン 2 の `pointerdown` で範囲が空になることと、`selectstart` の `defaultPrevented` が true であることを根拠にします。

`pointerdown` では `preventDefault` しません。吹き出しの移動、付け替え、幅の変更は、今の処理のままです。`dragstart` は、入力欄の外では `preventDefault` します。入力欄の中では止めません。`copy`、`cut`、`paste` は聞きません。ファイルを含まないドロップ（ドラッグした文字、リンク、要素、パスが空の Drop）は無視します。エラーの文は出さず、スケジュールも履歴も変えません。拡張子 .json のファイルがちょうど 1 件のときは、今どおり開きます。2 件以上、フォルダ、.json 以外は、今どおり開かず「スケジュールの JSON は、1つだけドロップしてください。」を 1 件出します。

マウントしたアプリの検索欄（`.search-input`）または編集中の `.sidebar-bubble-textarea` へ、`bubbles: true` かつ `cancelable: true` の `copy` と `paste` を送り、`defaultPrevented` は false、`selectionStart` と `selectionEnd` は送る前と同じ整数であることを確かめます。

説明の帯（「説明を表示しています」と summary）は、ドラッグでコピーする操作を持たない読み取り専用です。説明の中身を渡すのは MCP と差分のコピーです。帯も吹き出し本文も、説明中に反転しません。絞り込み、折りたたみ、全体非表示、書き出し、ズーム、読み取り PNG、取り消し、別ウィンドウでも、入力欄以外は反転しません。書き出した HTML には `user-select` を書きません。行の名前の表示（`.row-label`）は入力欄ではなく、もともと反転せず、今回も反転しません。設定の版の行（`.settings-app-version`）は、これまでドラッグで選べました。入力欄ではないので、今回から反転しません。コピーボタンは足しません。

文字の反転のテストで位置を書くときは、半分の px を `149.5px` の字のまま比べ、`toBeCloseTo` は使いません。
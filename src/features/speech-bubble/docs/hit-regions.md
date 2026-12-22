# 当たり領域と操作状態

押下の target から部位（①〜⑤）を決めるときと、畳み・選択・編集・ドラッグの状態が他操作とどう干渉するかを読む文書である。置き場所の層分けは [architecture.md](architecture.md) を参照する。

## 領域

押す場所は 5 つです。①縁、②中身の文字がない部分、③文字がある部分、④畳む／展開（−／＋）、⑤吹き出し棒です。付いている先（行、バー、菱形、線、別の吹き出し）で結果を変えません。違うのは、付け替えの候補だけです。

重なったときは ④、⑤、①の辺と角、③、② の順です。当たらなければ外です。辺は枠線を中心に内外あわせて 6px、角は 10px 四方で、どちらも表示倍率に比例します。この幅の要素は、展開中で、線を引くモードでなく、文書を編集できるときに出します。畳んだ吹き出しには出しません。未選択の⑤の当たりは、描いた線と同じ両端を持つ別の線で、太さは描いた線の `stroke-width` と同じです。標準は表示倍率が 2 でも `1.5` です。選択中の⑤は、今の見えない帯で、太さは表示倍率 1 で 12、表示倍率 2 で 24 です。選択が付いても、押しているあいだは当たりの線を消して別の要素に付け替えません。

①の辺と角の当たりは `SpeechBubbleBox` が描きます。クラスは `.sidebar-bubble-edge-hit` と `.sidebar-bubble-corner-hit` です。辺は `data-bubble-edge` が `left` `right` `top` `bottom` のどれかです。角は `data-bubble-corner` が `top-left` `top-right` `bottom-left` `bottom-right` のどれかです。要素自身に `data-bubble-id` があります。右辺には `.sidebar-bubble-resize-handle` も付きます。標準の枠線は 1px です。当たりの中心は枠線の中心です。表示倍率 1 では辺の厚さが `6px`、枠の外へのずらしが `3.5px`、角が一辺 `10px` で外へのずらしが `5.5px` です。表示倍率 2 では辺の厚さが `12px`、外へのずらしが `6.5px`、角が一辺 `20px` で外へのずらしが `10.5px` です。左辺と右辺と四つの角のカーソルは `ew-resize` です。上辺と下辺のカーソルは `grab` で、`ns-resize` にはしません。未選択の⑤の当たり線は、選択を離したときと 3px で付けるこの PR で出します。描いた線は `pointer-events: none` のままです。

吹き出しと部位は、イベントの target から決めます。target が文字ノードなら親要素から見ます。見た要素自身か、祖先のうち `data-bubble-id` を持つ最も近い要素を、その吹き出しにします。`data-bubble-id` が要素自身にあれば、祖先は要りません。`.sidebar-bubble-text` は文字、`.sidebar-bubble-body` は中身の空き、`.sidebar-bubble-resize-handle` は縁です。`.sidebar-bubble-corner-hit` は縁です。`data-bubble-corner` が `top-left` または `bottom-left` のときは左辺と同じ幅の変更、`top-right` または `bottom-right` のときは右辺と同じ幅の変更です。縦の移動量は無視します。`.sidebar-bubble-edge-hit` の `left` と `right` も縁です。`top` と `bottom` は中身の空きと同じです。target が `.sidebar-bubble` そのもので、子でないときも縁です。`.sidebar-bubble-tail-hit` は棒です。この線は箱の外にあり、要素自身の `data-bubble-id` で吹き出しを決めます。`.sidebar-bubble-retarget-hit` と `.sidebar-bubble-retarget-handle` も、`data-bubble-id` の祖先が無くても、そのクラスだけで棒の側の当たりとし、押しても外にしません。`.sidebar-bubble-tail` と、`pointer-events` が `none` の描いた線は、target がそれ自身でも部位にしません。

## 状態

状態は、畳まれているか、選択済みか、本文を編集中か、です。ドラッグ中は、本体の移動、棒の付け替え、枠の拡大縮小のどれか一つです。

一つの操作の結果は一つです。確定と、別のものの選択を、同じ操作で同時に行いません。
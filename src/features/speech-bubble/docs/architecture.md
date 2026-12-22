# 吹き出しの部品の置き場所

吹き出しは次の層に分かれています。変更は、その仕事を受け持つ層に一度だけ入れます。

| 層 | ファイル | 受け持つこと |
|---|---|---|
| モデル | `src/features/speech-bubble/model/bubbles.ts` ほか `src/features/speech-bubble/model/*ubble*.ts` | フィールド、検証、保存、取り消し |
| 箱1つの描画 | `SpeechBubbleBox.tsx` | 本文、畳んだ「+」、装飾（色・太字・サイズなど）の見た目 |
| 尾 | `SpeechBubbleTails.tsx` | 尾の線 |

未選択と選択中の棒の当たり線は `ChartBubbleRetargetChrome.tsx` が1つ描き、描いた線は `SpeechBubbleTails.tsx` のままである。棒、菱形、繋がり線、左一覧は、この部品をすでに載しているホストから同じ線を使う。

| 尾の当たり（未選択の細い線・選択中の太い帯） | `ChartBubbleRetargetChrome.tsx` | 描いた線と同じ端点の `.sidebar-bubble-tail-hit`。左一覧・棒・菱形・繋がり線の各オーバーレイで共通 |
| チャートの吹き出しの層 | `SpeechBubbleLayer.tsx` | チャート上の選択・移動・編集など、3種類に共通の操作 |
| チャートの各ホスト | `ChartBarBubbles.tsx`、`ChartMilestoneBubbles.tsx`、`ChartLinkBubbles.tsx` | その種類だけの位置計算とデータの受け渡し（`SpeechBubbleKindResolver`）だけ |
| 左一覧のホスト | `SidebarBubbles.tsx` | 左一覧の並びと位置。描画は `SpeechBubbleBox` を使う |

## 決まり

1. 吹き出しごとの見た目や操作を足すときは、共通の層（`SpeechBubbleBox` か `SpeechBubbleLayer`）に入れます。棒・マイルストン・繋がり線の各ホストに同じ処理を3回書きません。
2. 左一覧とチャートの両方に効く処理は、共通の部品かフックにして両方から使います。
3. 共通の部品やフックを新しく作ったら、同じ PR で、それを使うべきホストすべてを繋ぎます。どこからも使われない export を残しません。
4. ホスト側に処理を置くのは、その種類だけの事情があるときに限ります。そのときは理由をコメントか計画に書きます。
5. 計画には、変更ごとにどの層に入るかを書き、上の決まりから外れるところは理由を書きます。レビューでは、実装が計画の層に入っているか、未使用の export が無いかを確かめます。
6. 本体の移動は `SpeechBubbleLayer` の一つだけが始め、棒・菱形・繋がり線のホストは `allowMove` を true にして `onCommitSpeechBubbleMove` を渡す。種類が milestone や predecessor や connection だからといって移動を止めない。左一覧は `SidebarBubbles` の同じしきい値の移動のまま、箱自身の縁からは移動を始めない。
7. 辺と角の当たりは `SpeechBubbleBox` が1つ描く。左一覧と、棒、菱形、繋がり線は、この箱から同じ当たりを使う。
8. 入力欄以外で文字を反転できない処理は、モデルの `isTextEntryElement` と、App が一度だけ呼ぶフックに置く。棒、菱形、繋がり線、左一覧のホストには書かない。
9. 編集中に縁、棒、別の吹き出し、外を押した確定は、モデルの `speechBubbleEditPointerAction` と、既存の `useSpeechBubbleTextEdit` の一つに置く。左一覧とチャートの層は、今どおりこのフックを使う。棒、菱形、前後、繋がりのホストと `SpeechBubbleBox` には書かない。

10. 地の色は `SpeechBubbleBox` だけが塗る。展開中は外枠 `.sidebar-bubble` の背景に塗り、枠の内側の角丸まで覆う。本文 `.sidebar-bubble-body` と編集欄 `.sidebar-bubble-textarea` には塗らない。畳んだ印は、その印自身の背景に塗る。本文の幅は外枠の内容幅と同じ（`width: 100%`）にし、幅を `8px` だけ縮めない。− のボタンは絶対配置のまま、本文の右 padding で空きを作る。左の内側の空きは `6px * var(--s)`、右は `24px * var(--s)` とし、本文が − ボタンと重ならないようにする。編集中で − ボタンを出さないときも、textarea は同じ padding のままにし、折り返しが変わらないようにする。

吹き出しの pointerdown で、移動、幅の変更、箱自身の選択の記録を決めるのは `src/features/speech-bubble/model/speechBubblePointerDown.ts` だけである。左一覧、`SpeechBubbleLayer`、`SpeechBubbleBox`、棒、菱形、前後、繋がりのホストには、この分類を書かない。

④以外のクリックとダブルクリックとトリプルクリックを決めるのは `src/features/speech-bubble/model/speechBubbleClick.ts` だけである。左一覧とチャートの層は、この戻り値を実行するだけで、部位を分けない。

④の pointerdown、click、dblclick を決めるのは `src/features/speech-bubble/model/speechBubbleCollapseToggle.ts` だけである。箱は、この戻り値を実行するだけで、部位を分けない。

操作の意味は [docs/interaction.md](interaction.md) に従い、このファイルは置き場所だけを決める。

右クリックで吹き出しのメニューを出すかを決めるのは `src/features/speech-bubble/model/speechBubbleContextMenu.ts` だけである。左一覧とチャートの層は、この戻り値を実行するだけで、部位を分けない。右クリックで選択するかどうかも、この関数の `select` が決める。④は false、①②③⑤は true である。

選択が付くかを決めるのは `src/features/speech-bubble/model/speechBubbleSelection.ts` の `speechBubbleSelectionAction` だけである。配列から id を1件だけ取り出すのは、同じファイルの `soleSelectedBubbleId` だけである。`singleBubbleActionAllowed` を呼ぶのはパレットの削除、太字、文字サイズだけである。真のときだけその id を使う。この関数は、吹き出しの配列がちょうど1件のときだけ真である。移動は、押した吹き出しが未選択でも、ボタン 0 で 3px 以上なら始める。拡大縮小は、押した吹き出しの id が渡された `selectedBubbleId` と一致するときだけ始める。未選択の棒の付け替えは、3px でその1件を選んでから始める。選択中の棒は、押した時点で付け替えに入る。Enter はホバーした id を先に使い、無ければ `selectedBubbleId` を使う。キーの畳みは、`selectedBubbleId` かホバーのどちらかがあれば行い、実行する id は `selectedBubbleId` を先に、無ければホバーを使う。F2 は `selectedBubbleId` が null でないときだけである。これらの `selectedBubbleId` は `soleSelectedBubbleId` が返した id である。修飾キーを `shift`、`ctrl`、`meta` にするのは `speechBubblePointerModifiers` だけである。左一覧とチャートの層は、これらの戻りを実行するだけで、部位を分けず、配列の先頭を単一 id にしない。

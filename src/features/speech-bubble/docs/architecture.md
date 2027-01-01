# 吹き出しの部品の置き場所

吹き出しは次の層に分かれています。変更は、その仕事を受け持つ層に一度だけ入れます。

| 層 | ファイル | 受け持つこと |
|---|---|---|
| モデル | `src/features/speech-bubble/model/bubbles.ts` ほか `src/features/speech-bubble/model/*ubble*.ts`、`speechBubbleAppearance.ts`、`speechBubbleValidate.ts`、`speechBubbleRemoval.ts`、`speechBubbleScreen.ts` | フィールド、検証、保存、取り消し。見た目の値、検証、削除時の除去、MCP と表示順はそれぞれのファイルに置く |
| 箱1つの描画 | `SpeechBubbleBox.tsx` | 本文、畳んだ「+」、装飾（色・太字・サイズなど）の見た目 |
| 尾 | `SpeechBubbleTails.tsx` | 尾の線 |
| 箱の一括描画 | `SpeechBubblePaintedBoxes.tsx` | `paintLayouts` から箱と文字を描く。layout モデルや付け替えは持たない |
| 箱まわりの操作（共有） | `hooks/useSpeechBubbleBoxInteraction.ts` | 移動・幅・押下時の選択記録・ウィンドウの pointer。`SpeechBubbleLayer` と `SidebarBubbles` が使う。hooks は components を import しない |
| 編集要求 | `hooks/useSpeechBubbleEditRequests.ts` | 自動編集、編集要求、編集中の対象の保持と開閉 |
| 文書への確定 | `hooks/useSpeechBubbleMutations.ts` | 作成、本文、移動、付け替え、幅、見た目、削除。`useSchedule.ts` が呼び、core の確定型を渡す |
| 右クリック項目 | `operations/speechBubbleAddMenu.ts`、`operations/speechBubbleContextMenu.tsx` | 「吹き出しを追加」と、吹き出し本体の右クリック項目 |

未選択と選択中の尾の当たり線は `ChartBubbleRetargetChrome.tsx` が1つ描き、描いた線は `SpeechBubbleTails.tsx` のままである。棒、菱形、繋がり線、左一覧は、この部品をすでに載しているホストから同じ線を使う。チャート上の付け替えドラッグの配線は `hooks/useChartBubbleRetargetDrag.ts` が受け持つ。ポインタのクライアント座標の換算は chart-space の `clientOffsetInRect` で、矩形はホストが渡す。

| 尾の当たり（未選択の細い線・選択中の太い帯） | `ChartBubbleRetargetChrome.tsx` | 当たりと候補の描画のみ。描いた線と同じ端点の `.sidebar-bubble-tail-hit`。左一覧・棒・菱形・繋がり線の各オーバーレイで共通 |
| チャート上の尾付け替えドラッグ | `hooks/useChartBubbleRetargetDrag.ts` | ドラッグ状態、ポインター配線、吸着、確定。換算は `clientOffsetInRect`、計測はホスト |
| チャートの吹き出しの層 | `SpeechBubbleLayer.tsx` | チャート上専用の層。チャートの付け替え chrome の配線、`linkMode` での中身 capture の省略、`aria-hidden`。共有フックと `SpeechBubblePaintedBoxes` を使う |
| チャートホストの操作 props | `chartSpeechBubbleHostProps.tsx` | 棒・菱形・繋がりの3ホストが共通で受け取る操作系 props と `SpeechBubbleLayer` への受け渡し |
| チャートの各ホスト | `ChartBarBubbles.tsx`、`ChartMilestoneBubbles.tsx`、`ChartLinkBubbles.tsx` | その種類だけの位置計算とデータの受け渡し（`SpeechBubbleKindResolver`）と、上記の共通 props |
| 左一覧のホスト | `SidebarBubbles.tsx` | 左一覧の並び・位置・削除・自動選択・破棄・ホイール・Enter。共有フックと `SpeechBubblePaintedBoxes` を使う。左一覧の移動の持ち主はここ。付け替えのドラッグ状態は `hooks/useSidebarBubbleRetarget.ts` が持つ |
| 左一覧の付け替え | `hooks/useSidebarBubbleRetarget.ts` | 左一覧の付け替えドラッグの開始、吸着、確定、取り消し。hooks は components を import しない |

## 決まり

1. 吹き出しごとの見た目や操作を足すときは、共通の部品かフック（`SpeechBubbleBox`、`SpeechBubbleLayer`、`SpeechBubblePaintedBoxes`、`useSpeechBubbleBoxInteraction` など）に入れます。棒・マイルストン・繋がり線の各ホストに同じ処理を3回書きません。
2. 左一覧とチャートの両方に効く処理は、共通の部品かフックにして両方から使います。機能の hooks は components を import しません。
3. 共通の部品やフックを新しく作ったら、同じ PR で、それを使うべきホストすべてを繋ぎます。どこからも使われない export を残しません。
4. ホスト側に処理を置くのは、その種類だけの事情があるときに限ります。そのときは理由をコメントか計画に書きます。
5. 計画には、変更ごとにどの層に入るかを書き、上の決まりから外れるところは理由を書きます。レビューでは、実装が計画の層に入っているか、未使用の export が無いかを確かめます。
6. 移動・幅・押下時の選択記録とウィンドウの pointer は `useSpeechBubbleBoxInteraction` に置き、`SpeechBubbleLayer` と `SidebarBubbles` が使います。チャートでは棒・菱形・繋がりの各ホストが `allowMove` を true にして `onCommitSpeechBubbleMove` を渡し、層がフック経由で移動を始めます。種類が milestone や predecessor や connection だからといって移動を止めません。左一覧の移動の持ち主は `SidebarBubbles` のままです。同じしきい値の移動で、箱自身の縁からは移動を始めません。
7. 辺と角の当たりは `SpeechBubbleBox` が1つ描く。左一覧と、棒、菱形、繋がり線は、この箱から同じ当たりを使う。
8. 入力欄以外で文字を反転できない処理は、`src/shared/ui` の `isTextEntryElement` と、App が一度だけ呼ぶフックに置く。棒、菱形、繋がり線、左一覧のホストには書かない。
9. 編集中に縁、棒、別の吹き出し、外を押した確定は、モデルの `speechBubbleEditPressDecision` と、既存の `useSpeechBubbleTextEdit` の一つに置く。左一覧とチャートの層は、今どおりこのフックを使う。棒、菱形、前後、繋がりのホストと `SpeechBubbleBox` には書かない。

10. 地の色は `SpeechBubbleBox` だけが塗る。展開中は外枠 `.sidebar-bubble` の背景に塗り、枠の内側の角丸まで覆う。本文 `.sidebar-bubble-body` と編集欄 `.sidebar-bubble-textarea` には塗らない。畳んだ印は、その印自身の背景に塗る。本文の幅は外枠の内容幅と同じ（`width: 100%`）にし、幅を `8px` だけ縮めない。− のボタンは絶対配置のまま、本文の右 padding で空きを作る。左の内側の空きは `6px * var(--s)`、右は `24px * var(--s)` とし、本文が − ボタンと重ならないようにする。編集中で − ボタンを出さないときも、textarea は同じ padding のままにし、折り返しが変わらないようにする。

試験の置き場は機能 [AGENTS.md](../AGENTS.md) の「試験の置き場」に従う。

## 操作の意味

このファイルは置き場所だけを決めます。当たり領域と操作状態は [hit-regions.md](hit-regions.md) を読みます。選択は [selection.md](selection.md) を読みます。クリック回数と編集開始は [click-and-edit.md](click-and-edit.md) を読みます。編集セッションの確定は [edit-session.md](edit-session.md) を読みます。キーとドラッグは [drag-and-keys.md](drag-and-keys.md) を読みます。畳みと右クリックは [collapse-and-menu.md](collapse-and-menu.md) を読みます。入力欄以外での文字反転は [text-selection.md](text-selection.md) を読みます。テストと実装順は [testing.md](testing.md) を読みます。
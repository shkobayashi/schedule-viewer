# 操作仕様のテストと実装順

吹き出し操作をマウントしたアプリでどう検証するか、および既存実装を規則に揃える PR の進め方を読む文書である。部位の定義は [hit-regions.md](hit-regions.md) を参照する。機能シナリオ試験は `src/features/speech-bubble/feature-tests/`、単体試験は本番ファイルの隣、構造ガード試験は `guards/`、試験ハーネスは `test/` に置く。単体試験ファイルは、同じ basename の本番ファイルと 1 対 1 で並べる（`foo.ts` と `foo.test.ts`）。

## テスト

仕様の根拠にするテストは、マウントしたアプリで、棒、菱形、繋がり線、左一覧を操作します。純粋な関数のテストだけを、チェックリストや test-spec の根拠にしません。`fireEvent.click` では、離したときの選択を証明しません。選択のテストは、部位の要素へ `pointerdown` を送り、同じ要素へ `pointermove` と `pointerup` を `bubbles: true` で送ります。`document` や `window` だけへは送りません。`contextmenu` は、ボタン 0 以外で選ばれないことを見るテストには送りません。期待値は整数の px か、半分の px なら小数リテラルで、`toBeCloseTo` は使いません。幅が奇数で位置が半分の px になるとき（例: マイルストン吹き出しの箱の left が `149.5`、標準の尾の `stroke-width` が `1.5`）は、丸めずにその字のまま書きます。文書に書くテスト名は、`it` の文字列と一字違わず同じにします。外かどうかの判定は押したボタンを見ません。テストは左ボタンと左以外のボタンの両方で、`pointerdown` の直後は選択が残り、`pointerup` で外れるか残るかを確かめます。送り先は、そのクラスだけを持つ要素を `document.body` に置いたものです。画面上の部位へ送ると、付け替えの開始が伝播を止め、外の判定を通りません。選択がボタン 0 だけに付くことは、マウントした部位へボタン 0 とボタン 2 の `pointer` だけを送って確かめます。押した後の動作はボタンで変わります。たとえば④の右クリックはメニューを出すだけで、左クリックの畳む／展開はしません。クリック、ダブルクリック、右クリックの操作テストは、`src/test/appDomMount.tsx` の `realDoubleClick` と `realContextMenu` を使い、`dblclick` や `contextmenu` だけは送らない。

移動のテストは、マウントしたアプリの部位へ、ボタンを付けた `pointerdown` と `pointermove` と `pointerup` を、その部位の要素へ `bubbles: true` で送る。`window` や `document` だけへ送って位置が変わっても、移動の根拠にしない。②は `.sidebar-bubble-body`、③は `.sidebar-bubble-text`、①の箱の縁は子ではない `.sidebar-bubble` 自身へ送る。ボタン 0 とボタン 2 の両方を書き、ボタン 2 では選択の配列が空のまま、dx と dy と left と top が変わらないことを確かめる。期待する left と top は `149.5px` や `152.5px` や `-17px` のように文字列のまま比べ、`toBeCloseTo` と四捨五入は使わない。保存した dx と dy は整数のリテラルで、動かす前と離したあとで書く。

幅を変えるテストは、マウントしたアプリの辺か角へ、ボタンを付けた `pointerdown` と `pointermove` と `pointerup` を、その要素へ `bubbles: true` で送る。`window` や `document` だけへ送らない。ボタン 0 とボタン 2 の両方を書く。期待する left は `12px` や `13px` のように文字列のまま比べ、`toBeCloseTo` と四捨五入は使わない。保存した width と dx と dy は整数のリテラルで、動かす前と離したあとで書く。

## 実装順

既存の処理がこの規則と違う箇所は、その操作を受け持つ PR が 4 箇所まとめて直します。別の修正で、箇所ごとの特例を足しません。未使用の export を残しません。
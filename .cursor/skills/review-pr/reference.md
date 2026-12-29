# review-pr 観点（触った領域）

計画親は、ステップの差分に対応する見出しだけ読む。PR レビューは、差分が触れた見出しをすべて読む。

## 試験を足した・直した・消した

- 計画が名指しした条件がテストに残っているか
- `docs/test-spec.md` の行を黙って差し替えていないか（自動テスト一覧の行がある領域に限る。`src/features/speech-bubble/`・`src/features/milestone/`・`src/features/row/`・`src/features/bar/`・`src/shared/chart-space/` 配下は一覧行を持たない）
- 自動テスト一覧へ試験名を書く領域では、`it` / `fn` の名前が test-spec と一致するか。上記五ディレクトリ配下では自動一覧への記載を求めず、直前の `// feature: <機能ID>` を見るか
- 足した `it` / `#[test]` の直前に `// feature: <機能ID>` があるか（複数 ID はカンマ区切り。`// spec:` とは別行。ID は [external-spec.md](../../../docs/external-spec.md) の機能 ID）
- 誤った計算でも通る入力で止まるか
- 「出ない」「消える」を見る試験は、同じ準備のまま操作の前にそれが出ていること、または対となる操作で出ることを先に確かめる
- Konva の DOM 試験は `src/test/reactKonvaDomMock.tsx` を使い、受け取ったイベント処理を省かず渡し、`listening={false}` では渡さない

## 検査・ガードを足した

- 新しいガードが、直前の不具合を再現すると失敗するか
- coverage・madge・lint 閾値を緩めていないか
- ガードの掛け先や試験名を変えたら、変更した試験が `src/features/speech-bubble/`・`src/features/milestone/`・`src/features/row/`・`src/features/bar/`・`src/shared/chart-space/` 以外なら `docs/test-spec.md` と機能 docs の該当節を同じ変更で直しているか。上記五ディレクトリ配下なら機能 docs（と必要なら `// feature:`）を同じ変更で直し、`docs/test-spec.md` の自動テスト一覧へ行を足すことは求めない

## 挙動を変えた・ファイルを移した

- 仕様・マニュアル・計画と実装が揃っているか
- 移動した文面が意図せず変わっていないか
- 同じ契約を持つ兄弟ファイル（スキーマ、操作ラベル、MCP 名など）が揃っているか
- P-AG-04: 計画に無い全文置換が入っていないか
- 計画が「表示モードとの交点」で触れた行について、意図した「対象外」「未記載」以外の空マスが残っていないか

## 複数入口の操作

- ☰・ショートカット・パレット・右クリック・MCP が同じ意味か
- `operation-entries.md` と `npm run check:operation-entries` が揃っているか

## 押してから離す・非同期

- ポインタ capture、押下時点の id・選択を握っているか
- IME 変換中の確定誤りがないか
- 非同期の世代・古い結果・起動復旧のロック
- P-AG-06: `src/model/` で import ブロックの途中に export が無いか

## chart-space の位置換算

- 画面上の位置の換算（日付↔x、スクロール、ヘッダー、倍率、Stage 位置）は chart-space の変換だけが行い、関数・`Number()`・`Math.max`・オブジェクト経由などで包んで回避していないか
- ESLint のガードは「うっかり直接書いた計算を止める」役割まで。わざと包む書き方はルール・具体値の試験で止める。本番に包んだ換算があれば指摘するが、ガードのすり抜け方を探して指摘にはしない
- 包んだ回避が頻発しているなら、値を計算できない型にする方式への切り替えを検討する
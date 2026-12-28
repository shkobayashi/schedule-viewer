## テストと確認

機能 ID がある変更は、同じ変更で試験との対応づけを更新する。手動の行は [test-spec.md](../../../../docs/test-spec.md) へ書く。`src/features/speech-bubble/`・`src/features/milestone/`・`src/shared/chart-space/` 配下の自動試験は、対応づけは直前の `// feature: <機能ID>` のみとし、自動テスト一覧へは書かない。上記以外の自動試験は、同じ文書の自動テスト一覧へ試験名を書き、直前に `// feature: <機能ID>` を置く。一覧へ書くとき試験名は `it` / Rust `fn` と同じにする。別目的の行を消さない。

自動で試験を足すとき、`src/features/speech-bubble/`・`src/features/milestone/`・`src/shared/chart-space/` 配下は [test-spec.md](../../../../docs/test-spec.md) の自動テスト一覧へ書かず直前にだけ `// feature: <機能ID>` を置く。上記以外は一覧へ試験名を書き、直前に `// feature: <機能ID>` を置く。複数 ID はカンマ区切り。Vitest は `it`/`test`/`it.each`/`test.each` の直前、Rust は `#[test]` 等属性の直前。`// spec:` とは別行。ID は [external-spec.md](../../../../docs/external-spec.md) に合わせる。

自動は `src/model/`・機能 model の純粋関数・Rust パス検査・`*.test.tsx` の DOM 特性。Konva と Tauri ダイアログは手動。jsdom に `offsetParent` / `getBoundingClientRect` は無い。表示の有無を `offsetParent` で分ける処理は、準備で null でない値を返してから断言する。Tab の循環は端から反対の端へ戻ることを見る。MCP 読み取り PNG の除外は `instanceof Element` だけに頼らない。

作業中は [when-to-run-tests.mdc](../../../../.cursor/rules/when-to-run-tests.mdc) と [development.md](../../../../docs/development.md) の場面表より多い検査を繰り返さない。`src-tauri/` 変更の途中は手元で `cargo clippy --lib -- -D warnings` と `cargo test --lib --locked` を足す。文書だけの差分は省略検査を PR に not-run と書く。

サンプルに無い境界も計画が指せば見る。

計画の出し入れと手動項目を照合する。代表1条件で終えない。失敗条件はその入力で落ちるテストを足す。誤った計算でも通る入力で済ませない。

同じファイルに `it` を複数足したら、`src/features/speech-bubble/`・`src/features/milestone/`・`src/shared/chart-space/` 以外では test-spec の表へそのファイル分を全部書く。証拠画像は同じ表示条件で比べ、報告の head SHA は読み直してから書く。同梱 JSON スキルを増減したら件数と MSIX 一覧を揃える。長い反例・撮影の細部は [docs-and-tests.md](../../../../docs/feature-notes/docs-and-tests.md)。
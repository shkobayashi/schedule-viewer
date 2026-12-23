## テストと確認

機能 ID がある変更は、自動テストか [test-spec.md](../../../../docs/test-spec.md) の手動の一方へ対応づける。test-spec は同じ変更で更新する。別目的の行を黙って消さない。試験名は `it` / Rust `fn` と同じ文字列にする。

自動は `src/model/`・機能 model の純粋関数・Rust パス検査・`*.test.tsx` の DOM 特性。Konva と Tauri ダイアログは手動。jsdom に `offsetParent` / `getBoundingClientRect` は無い。

作業中は [when-to-run-tests.mdc](../../../../.cursor/rules/when-to-run-tests.mdc) と [development.md](../../../../docs/development.md) の場面表より多い検査を繰り返さない。`src-tauri/` 変更の途中は手元で `cargo clippy --lib -- -D warnings` と `cargo test --lib --locked` を足す。文書だけの差分は省略検査を PR に not-run と書く。

サンプルに無い境界も計画が指せば見る。

計画の出し入れと手動テストの各項目を照合する。代表1条件だけ残して終えない。計画が列挙した失敗条件には、成功例だけでなくその入力で落ちるテストを足す。誤った計算でも期待が通る入力でケースを済ませない。

同じファイルに `it` を複数足したら、test-spec の表へそのファイル分を全部書く。長い反例・撮影の細部は [docs-and-tests.md](../../../../docs/feature-notes/docs-and-tests.md)。
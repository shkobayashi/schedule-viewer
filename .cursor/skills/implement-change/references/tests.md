## テストと確認

機能 ID がある変更は、自動テストか [test-spec.md](../../../../docs/test-spec.md) の手動ケースの少なくとも一方へ対応づける。テストを足す・消す・対応 ID が変わるときは test-spec を同じ変更で更新する。表の行を差し替えるとき、別目的の行を黙って消さない。表の試験名は `it` や Rust の `fn` と同じ文字列にする。

自動の主対象は共有 `src/model/`・機能 model の純粋関数・Rust のパス検査・`src/**/*.test.tsx` の DOM 特性である。Konva の描画と Tauri ダイアログは手動。jsdom は `offsetParent` と `getBoundingClientRect` を実装しない。

作業中は [.cursor/rules/when-to-run-tests.mdc](../../../../.cursor/rules/when-to-run-tests.mdc) と [development.md](../../../../docs/development.md) の場面表より多い検査を繰り返さない。`src-tauri/` を変えた途中は、手元で `cargo clippy --lib -- -D warnings` と `cargo test --lib --locked` を足す（CI との差は development.md）。文書だけの差分では、省略した必須検査を PR 本文に not-run と書く。

サンプルが含まない境界（幅・余白・切れ・列揃い）も計画が指せば見る。

計画の出し入れ・手動条件・失敗条件をすべて照合する。誤った計算でも期待が通る入力でケースを済ませない。名指しの失敗条件には、その入力で落ちるテストを足す。

長い反例や撮影手順の細部は [docs-and-tests.md](../../../../docs/feature-notes/docs-and-tests.md) に書く。
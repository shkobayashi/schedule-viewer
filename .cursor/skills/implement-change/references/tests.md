## テストと確認

機能IDがある変更は同変更で試験対応を更新する。[test-spec.md](../../../../docs/test-spec.md) へ手動を書く。`src/features/speech-bubble/`・`src/features/milestone/`・`src/features/row/`・`src/features/bar/`・`src/shared/chart-space/` の自動試験は同文書の自動一覧へ書かず直前の `// feature: <機能ID>` のみ（複数IDはカンマ）。上記以外の自動試験は一覧へ `it` / Rust `fn` と同名で書き直前に `// feature: <機能ID>` を置く。Vitest は `it`/`test`/`it.each`/`test.each`、Rust は `#[test]` 等の直前。`// spec:` とは別行。別目的の行を消さない。ID は [external-spec.md](../../../../docs/external-spec.md) に合わせる。

自動は `src/model/`・機能 model の純粋関数・Rust パス検査・`*.test.tsx` の DOM 特性。Konva・Tauri ダイアログは手動。jsdomは `offsetParent`/`getBoundingClientRect` 無し。`offsetParent` 分岐はモックで非nullを返してから断言する。Tab 循環は端から反対の端へ。MCP PNG 除外は `instanceof Element` だけに頼らない。

作業中は [when-to-run-tests.mdc](../../../../.cursor/rules/when-to-run-tests.mdc) と [development.md](../../../../docs/development.md) の場面表より多い検査を繰り返さない。`src-tauri/` 途中は手元で `cargo clippy --lib -- -D warnings` と `cargo test --lib --locked`。文書のみ差分は省略検査を PR に not-run と書く。

計画の出し入れ・手動項目・サンプルに無い境界（計画指定時）を照合する。代表1条件で終えない。失敗条件はその入力で落ちるテストを足し、誤った計算でも通る入力で済ませない。

同ファイルで `it` 複数足すとき上記5領域以外は test-spec の表へそのファイル分を全部書く。証拠画像は同条件で比べ head SHAは読み直してから書く。同梱 JSONスキル増減時は件数と MSIX一覧を揃える。反例・撮影細部は [docs-and-tests.md](../../../../docs/feature-notes/docs-and-tests.md)。
## 状態・モデル・描画・Tauri

共有の検証・行・履歴は `src/model/` の純粋関数に置く。機能 model は `src/features/<feature>/model/`。ファイル IO は Tauri に残す。

純粋関数や Rust のパス検査を変えたら、対応するテストを同じ変更で更新する。

非同期は世代番号または処理中 ref で古い結果を反映しない。最新結果を載せたあとは、同経路で保留していた古い自動結果を捨てる。早期 return でも世代を進め進行中の結果を捨てる。

ブラウザ版とデスクトップ版の両方にある入力では、空文字と欠落（null）を安易にまとめない。両方の挙動を確認する。

計画が文書の入口を一つの関数名で挙げたときは、同じフックの兄弟関数にも同じ片付けや副作用が無いか見る。

`src/model/` で再エクスポートするときは、import ブロックの途中に `export` を挟まない。import をまとめたあとに `export { … } from` を置く。

Tauri・ファイル・MCP・ウィンドウを触るときは [tauri-and-files.md](../../../../docs/feature-notes/tauri-and-files.md) と [mcp-and-skills.md](../../../../docs/feature-notes/mcp-and-skills.md) を読む。
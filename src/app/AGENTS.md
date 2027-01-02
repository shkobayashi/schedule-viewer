# 画面の組み立てと枠（`src/app/`）

仕様 ID を持たない層である。起動、画面全体の組み立て、文書・ファイル・今日・他ウィンドウの配線、`layout/` の枠、[App.css](App.css) 1 ファイルはこのディレクトリに置く。各機能の中身と単体試験は、その機能の AGENTS を正とする。

## 何をしたいときどこを見るか

起動と React のマウントは `main.tsx`、画面全体とダイアログの接続は `App.tsx` を見る。ファイルとスケジュールの配線は `useScheduleFile.ts` など、このディレクトリのフックを見る。枠だけのレイアウトは `layout/` を見る。

チャートのパン、線モード、スクロール原点は [docs/feature-notes/timeline-chart.md](../../docs/feature-notes/timeline-chart.md) を見る。メニュー位置とダイアログの焦点は [docs/feature-notes/dialogs-menus.md](../../docs/feature-notes/dialogs-menus.md) を見る。起動、ファイル、複数ウィンドウは [docs/feature-notes/tauri-and-files.md](../../docs/feature-notes/tauri-and-files.md) を見る。試験の共有道具は [src/test-support/AGENTS.md](../test-support/AGENTS.md) を見る。

機能ごとの契約と置き場は `src/features/<feature>/AGENTS.md` を見る。文書の型と検証は [src/core/AGENTS.md](../core/AGENTS.md)、横断の UI と座標は [src/shared/AGENTS.md](../shared/AGENTS.md) を見る。

## 層と依存

`src/app/` はすべての層を読んでよい。本番コードで機能の `hooks`、`components`、`io` を読んでよいのは `src/app/` だけである。機能、`src/core`、`src/shared` は `src/app` を読まない。正本は [eslint.config.js](../../eslint.config.js) と [docs/internal-spec.md](../../docs/internal-spec.md) の「コードの境界」である。

他機能からは、公開されている `model/` だけを読む。機能のフックと画面部品と入出力は、組み立てがここから呼ぶ。

## ここに置く／置かない

機能をつなぐ配線、起動順、ウィンドウ横断の状態、画面に載せる順序はここに置く。仕様 ID に紐づく計算、編集、描画の中身は機能フォルダに置く。文書の契約は `src/core/`、文書を知らない横断の仕組みは `src/shared/` に置く。バレル `index.ts` は置かない。

## 試験の置き場

画面をまたぐ混合 DOM 試験は `src/app/` に残る。機能の単体試験は各機能フォルダに置く。複数試験が使うマウント準備と補助は [src/test-support/](../test-support/AGENTS.md) に置く。`src/test-support/` は試験の都合で機能の `hooks`、`components`、`io` を読んでよい（eslint では `src/app/**` と同列に機能外 import 制限の対象）。一つの試験だけの準備は、その試験の近くに置く。
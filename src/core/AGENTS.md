# 文書の契約と純粋計算（`src/core/`）

スケジュール文書とカタログ文書の型、意味規則、直列化と取り消し履歴の型、検証とエラー文言の組み立て、スキーマ由来の検証コードはこのディレクトリに置く。画面の組み立ては [src/app/](../app/AGENTS.md) に置く。ファイルの読み書きの組み立ては `src/app/`、ファイル操作の中身は [src/features/schedule-file/](../features/schedule-file/) に置く。MCP、説明の覆い、差分表示は各機能側に置く。バレル `index.ts` は置かない。

## 何をしたいときどこを見るか

スケジュール JSON の型・階層・直列化・取り消し履歴・確定と取り消しの型・意味規則・マイグレーションを触るときは `schedule/` を見る。メンバー、カレンダー、ステータス、色、拡張項目、設定ファイルの型と検証、稼働日を触るときは `catalog/` を見る。スキーマから生成される検証コードと、検証エラーの文言組み立ては `validation/` を見る。生成コードは手で直さない。再生成は [scripts/compile-validators.mjs](../../scripts/compile-validators.mjs) である。

スケジュール JSON の読み込み前検証の呼び出しは [src/features/schedule-file/](../features/schedule-file/) が担う。カタログの読み書きと編集画面は [src/features/catalogs/](../features/catalogs/) が担う。層の要約は [docs/internal-spec.md](../../docs/internal-spec.md) の「コードの境界」を見る。

`schedule/` と `catalog/` は互いの型を読む。`catalog/` の検証は `validation/` を読む。

## 層と依存

`src/core/` の本番コードと試験コードは、`src/core/` と `src/shared/` だけを読む。機能、`src/app`、`src/test-support` は読まない。パッケージは読んでよい。正本は [eslint.config.js](../../eslint.config.js) と [docs/internal-spec.md](../../docs/internal-spec.md) の「コードの境界」である。根の原則 3 は [AGENTS.md](../../AGENTS.md) にある。

## ここに置く／置かない

仕様 ID がある振る舞いや画面に触れるものは `src/features/<feature>/` に置く。文書の型を知らない横断の計算や UI トークンは [src/shared/](../shared/AGENTS.md) に置く。複数機能が読む文書の形と、その文書に対する基本計算は `src/core/` に置く。機能をつなぐだけの配線は [src/app/](../app/AGENTS.md) に置く。

書き出し、MCP、説明の覆い、差分表示の中身は各機能側に置く。`index.ts` のようなバレルは置かない。

## 試験の置き場

単体試験は、触った本番ファイルの隣に置く。本番と同じ basename で 1 対 1（`foo.ts` と `foo.test.ts`）とする。試験も本番と同じ import 境界に従い、`src/core/` と `src/shared/` だけを読む。画面をまたぐ混合試験は `src/app/` に残る。複数試験が使う DOM やマウントの準備は [src/test-support/](../test-support/AGENTS.md) に置く。
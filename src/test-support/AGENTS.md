# 試験の共有道具（`src/test-support/`）

Vitest と jsdom 向けの共有フィクスチャと補助を置く。画面マウント、ファイル操作の流れ、ヘッドレスのセッション、Konva の DOM 差し替え、一覧や設定まわりの試験補助といったまとまりで使う。本番の計算や文書の契約は置かない。個別ファイル名の一覧表は作らない。

DOM 試験の共通準備は [setupDomTests.ts](setupDomTests.ts) である。Vitest の jsdom 側がこれを読み込む（[vitest.config.ts](../../vitest.config.ts) の setupFiles）。

## 何をしたいときどこを見るか

複数の DOM 試験で同じ準備を使うときは、このディレクトリを先に見る。画面の組み立てから試験する mixed 試験の置き場は [src/app/AGENTS.md](../app/AGENTS.md) の「試験の置き場」を見る。機能の単体試験は各機能の AGENTS を見る。

## 層と依存

本番コードは `src/test-support/` を読まない。試験の都合で、`src/app`、機能、`src/core`、`src/shared` を読んでよい。[eslint.config.js](../../eslint.config.js) では `src/app/**` と `src/test-support/**` が同じ機能外 import 制限の対象である。層の説明は [docs/internal-spec.md](../../docs/internal-spec.md) の「コードの境界」を見る。

## ここに置く／置かない

複数の試験が使う準備と補助だけを置く。一つの試験だけが使う準備は、その試験ファイルの近くに置く。本番コードに載せる計算、型、検証は置かない。

## 試験の置き場

共有の setup とフィクスチャはこのディレクトリに置く。触った補助ファイルの単体試験は、必要なら同じディレクトリに basename 対応で置いてよい。機能の本番ロジックの試験は機能フォルダ、画面横断の mixed 試験は `src/app/` に置く。
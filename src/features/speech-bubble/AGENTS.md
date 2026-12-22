# 吹き出し機能（`src/features/speech-bubble/`）

吹き出しに触れる実装と、その単体試験・詳細文書は、このディレクトリに閉じる。画面の組み立てや共有モデルとの接続は外に残るが、部品の中身はここから直す。

## 層と依存

model・hooks・components・operations・test・docs の分担と依存の向きは [docs/architecture.md](docs/architecture.md) を正とする。本機能の `model/` は `hooks/`・`components/`・`operations/` を import しない。アプリ全体の層と import の向きは根の [AGENTS.md](../../../AGENTS.md) 原則 3 と [eslint.config.js](../../../eslint.config.js) に従う。

## 不変条件

1. **判定は model の関数だけ** — 移動・クリック・編集確定・メニュー・選択など、意味の分岐は `model/` の decision 関数に一度だけ書く。層とホストは戻り値を実行するだけである。
2. **同じ操作は入口が違っても同じ意味** — 左一覧、棒・菱形・繋がりのチャート、共通層は、部位を `target` で再判定しない（5 か所で同じ操作）。
3. **診断は開発ビルドだけ** — 診断用ビルド条件と手動スクショ用 `manual-screenshot` 以外では、診断モジュールを成果物に入れない。

## 外に残る接点

次の種類の接続は機能ディレクトリの外にある。吹き出しの振る舞いを変えたら、同じ変更で接続側も読む。

- 画面へのマウントと全体ジェスチャ
- スケジュール JSON の検証（吹き出しフィールド）
- HTML・Excel 書き出し
- 差分表示
- MCP と画面情報（選択中吹き出しのペイロードなど）
- 診断の本番除外（本番ビルドと配布物から診断を外す仕組み。詳細は [docs/pointer-trace.md](docs/pointer-trace.md)）

## import 境界

外から import してよいファイルの正は [eslint.config.js](../../../eslint.config.js) の境界設定である。本 AGENTS.md に公開入口の手書き一覧は置かない。`src/features/speech-bubble/index.ts` のようなバレルも作らない。

## 詳細文書（いつ読むか）

話題ごとに `docs/` を開く。表に無い置き場所の判断が要るときだけ、あわせて [docs/architecture.md](docs/architecture.md) を読む。

| 文書 | いつ読むか |
| --- | --- |
| [docs/architecture.md](docs/architecture.md) | どの層に置くか、ホストと共通部品の分担 |
| [docs/hit-regions.md](docs/hit-regions.md) | 当たり領域と操作状態 |
| [docs/selection.md](docs/selection.md) | 選択と複数選択 |
| [docs/click-and-edit.md](docs/click-and-edit.md) | クリック、ダブルクリック、トリプルクリック、編集開始 |
| [docs/edit-session.md](docs/edit-session.md) | 編集中の確定、空文、フォーカス |
| [docs/drag-and-keys.md](docs/drag-and-keys.md) | ドラッグ、幅、キー、ドラッグ中 Esc |
| [docs/collapse-and-menu.md](docs/collapse-and-menu.md) | 畳みと右クリック |
| [docs/text-selection.md](docs/text-selection.md) | 入力欄以外の文字反転 |
| [docs/testing.md](docs/testing.md) | 操作仕様のテスト手順 |
| [docs/snap.md](docs/snap.md) | スナップ錨、付け替え、吹き出しを追加 |
| [docs/pointer-trace.md](docs/pointer-trace.md) | ポインター診断 |

## 試験の置き場

吹き出し非表示と説明・保存・MCP の試験は共有フック側に残る。機能内の DOM 試験・モデル試験は、触ったファイルの隣または `test/` ハーネスに置く。操作仕様を根拠にする試験は [docs/testing.md](docs/testing.md) に従う。

## 作業の進め方

1. 変更の種類に合わせ、上表の `docs/*.md` を必要な分だけ開く。
2. 判定を足すなら `model/` に関数を足し、各ホストへ同じ戻りの実行を配る。
3. 外の接点を変えたら、接続側を同じ変更で読み直す。
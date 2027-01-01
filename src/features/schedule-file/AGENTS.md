# スケジュールファイル機能（`src/features/schedule-file/`）

スケジュール JSON の読み込み前検証、検証エラーの日本語整形、文字列の解析、直列化はこのディレクトリに置く。ファイル名、ブラウザと Tauri の読み書きは、いまは `src/model/scheduleFile.ts` に残る。Tauri 呼び出しは段階 5 までそこに残る。画面の組み立てホストは外に残る（`App.tsx`、`useScheduleFile.ts`）。

## 層と依存

本機能の `model/` は `hooks/`・`components/`・`operations/`・`io/` を import しない。本機能の `model/` は core、shared、および他機能の公開 model を読んでよい。`hooks/`・`components/`・`io/`・`operations/` ディレクトリは置かない。アプリ全体の層と import の向きは根の [AGENTS.md](../../../AGENTS.md) 原則 3 と [eslint.config.js](../../../eslint.config.js) に従う。

## 外に残る接点

次は種類だけ列挙する。読み込み前検証、解析、直列化の振る舞いを変えたら、同じ変更で接続側も読む。仕様の意味は [docs/external-spec.md](../../../docs/external-spec.md) を正とする。

- **ファイル読み込みと保存** — `useScheduleFile.ts` と `App.tsx` が解析結果を受け取り、直列化を呼ぶ。Tauri とブラウザの読み書きは `src/model/scheduleFile.ts` に残る
- **文書確定** — `useScheduleDocumentCommit.ts` が直列化を呼ぶ
- **検証スクリプト** — `scripts/check-schedule.ts` と `scripts/validate-schedule-cli.ts` が読み込み前検証を呼ぶ
- **持ち出しスキル** — write-schedule の検証バンドルが同じ検証を含む
- **他機能** — task-edit、hierarchy-edit、dependency-line、diff が検証エラーの日本語整形を呼ぶ。diff と mcp は解析も呼ぶ。explain と mcp の試験は直列化を呼ぶ
- **残る試験** — 読み込み前検証の試験は、いまは `src/model/` と他機能の試験に残る

## import 境界

機能外から import してよいモジュールの正は [eslint.config.js](../../../eslint.config.js) の境界設定である。本 AGENTS.md に公開入口の手書き一覧は置かない。`src/features/schedule-file/index.ts` のようなバレルも作らない。他機能は本機能の `model/` だけを読む。

## 試験の置き場

単体試験は、触った本番ファイルの隣に置く。`model/validateSchedule.ts` と `model/serializeScheduleDocument.ts` は専用の単体試験を置かない。読み込み前検証の試験は、いまは `src/model/` と他機能の試験に残る。`model/playgroundParse.test.ts` は playground の解析試験で、対応する本番は `model/parseScheduleText.ts` である。

## ファイル索引

対象は、このディレクトリの本番 `.ts` / `.tsx` と `test/` の補助ファイルである。`*.test.ts`、`*.test.tsx`、`*.dom.test.tsx`、`*.chrome.test.tsx`、`*.guard.test.ts` と `docs/*.md` は含めない。各対象ファイルの先頭に `// 責務: ` で始まる日本語1文を置く。表はそこから自動生成する。手で直さない。更新は `npm run generate:feature-file-index`。検査は `npm run check:agent-docs` に含まれる。

<!-- feature-file-index:start -->
| ファイル | 責務 |
| --- | --- |
| [model/parseScheduleText.ts](model/parseScheduleText.ts) | スケジュール JSON の文字列を解析し、検証済み文書と正規化 JSON を返す。 |
| [model/serializeScheduleDocument.ts](model/serializeScheduleDocument.ts) | スケジュール文書の各部を、保存用の JSON 文字列へ直列化する。 |
| [model/validateSchedule.ts](model/validateSchedule.ts) | スケジュール JSON の読み込み前検証と、検証エラーの日本語整形を扱う。 |
<!-- feature-file-index:end -->

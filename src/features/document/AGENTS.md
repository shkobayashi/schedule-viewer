# 文書機能（`src/features/document/`）

スケジュール文書の状態、控え、確定、置き換え、取り消し、やり直し、タスク選択、吹き出し選択、スケジュール名の確定、文書差し替え時の選択と吹き出し選択の整理、文書から控えを作る処理はこのディレクトリに置く。確定と取り消しの型は `src/core/schedule/documentCommit.ts` にある。選択の純粋計算は `src/features/task-edit/model/` と `src/features/speech-bubble/model/` に残る。系統の状態と、文書差し替え時の系統の整理は `src/features/filter/` に残る。文書差し替え時の選択と系統の計算は本機能の model にある。画面の組み立ては、いまは `src/hooks/useSchedule.ts` が本機能のフックを呼ぶ。段階 6 でその組み立てを `src/app/` へ移すときも、同じ呼び方のまま持って行ける。

## 層と依存

本機能の `model/` は `hooks/`・`components/`・`operations/`・`io/` を import しない。本機能の `model/` は core、shared、および他機能の公開 model を読んでよい。`hooks/` は本機能の `model/` と、他機能の公開 model を読んでよい。`components/`・`operations/`・`io/` ディレクトリは置かない。アプリ全体の層と import の向きは根の [AGENTS.md](../../../AGENTS.md) 原則 3 と [eslint.config.js](../../../eslint.config.js) に従う。

## 外に残る接点

次は種類だけ列挙する。確定、置き換え、取り消しの振る舞いを変えたら、同じ変更で接続側も読む。仕様の意味は [docs/external-spec.md](../../../docs/external-spec.md) を正とする。

- **画面の組み立て** — `src/hooks/useSchedule.ts` が文書の状態、選択、確定、スケジュール名の確定のフックを呼び、絞り込みや系統など画面の状態の更新を渡す
- **MCP の試験** — `src/hooks/useMcpActionExecutor.bubblesHidden.explainView.test.ts` が文書から控えを作る処理を呼ぶ
- **他機能** — MCP の編集計画と置き換え、スケジュールファイルの直列化、吹き出し、依存線、絞り込み、タスク編集、説明の公開 model を本機能のフックが読む

## import 境界

機能外から import してよいモジュールの正は [eslint.config.js](../../../eslint.config.js) の境界設定である。本 AGENTS.md に公開入口の手書き一覧は置かない。`src/features/document/index.ts` のようなバレルも作らない。他機能は本機能の `model/` だけを読む。フックは画面の組み立てが読む。

## 試験の置き場

単体試験は、触った本番ファイルの隣に置く。本番と同じ basename で 1 対 1（`foo.ts` と `foo.test.ts`）。`model/documentSnapshot.ts` は専用の単体試験を置かない。確定のフックの試験は `hooks/useScheduleDocumentCommit.*.test.ts` にある。文書の状態のフックの試験は `hooks/useScheduleDocumentState.test.ts` にある。スケジュール名の確定のフックの試験は `hooks/useScheduleTitleCommit.test.ts` にある。タスク選択と吹き出し選択のフック、文書差し替え時の整理の試験も、それぞれの本番ファイルの隣にある。

## ファイル索引

対象は、このディレクトリの本番 `.ts` / `.tsx` と `test/` の補助ファイルである。`*.test.ts`、`*.test.tsx`、`*.dom.test.tsx`、`*.chrome.test.tsx`、`*.guard.test.ts` と `docs/*.md` は含めない。各対象ファイルの先頭に `// 責務: ` で始まる日本語1文を置く。表はそこから自動生成する。手で直さない。更新は `npm run generate:feature-file-index`。検査は `npm run check:agent-docs` に含まれる。

<!-- feature-file-index:start -->
| ファイル | 責務 |
| --- | --- |
| [hooks/useScheduleBubbleSelection.ts](hooks/useScheduleBubbleSelection.ts) | 吹き出し選択の状態と送り、文書差し替え時の整理、自動選択を飛ばす id の控えを保持する。 |
| [hooks/useScheduleDocumentCommit.ts](hooks/useScheduleDocumentCommit.ts) | 文書の確定、置き換え、取り消しを履歴付きで行う。 |
| [hooks/useScheduleDocumentState.ts](hooks/useScheduleDocumentState.ts) | 開いている文書の控えと、画面が読む文書の状態を保持する。 |
| [hooks/useScheduleSelection.ts](hooks/useScheduleSelection.ts) | タスク選択の状態と、クリック・矢印・右クリックでの選択操作と、文書差し替え時の整理を保持する。 |
| [hooks/useScheduleTitleCommit.ts](hooks/useScheduleTitleCommit.ts) | スケジュール名の確定を文書へ反映する。 |
| [model/documentSnapshot.ts](model/documentSnapshot.ts) | スケジュール文書から取り消し用の控えを作る。 |
| [model/scheduleViewPrune.ts](model/scheduleViewPrune.ts) | 文書差し替えのあと、残っているタスク選択、系統の起点、吹き出し選択を返す。 |
<!-- feature-file-index:end -->

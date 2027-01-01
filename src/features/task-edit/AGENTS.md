# タスク編集機能（`src/features/task-edit/`）

タスクの追加・編集・削除、一括編集、選択、スケジュール名の確定、前後関係の候補表示に触れる純粋関数、日付・内容・タグ・TODO・追加項目・確度・ノート・一括編集の確定フック、追加・複製・削除のフック、編集・複製・ノートのダイアログ開閉フック、追加・ノート・削除のダイアログ、担当と色の欄、ツールバーのスケジュール名、タスク行の右クリック項目、その単体試験（1 対 1）はこのディレクトリに置く。画面の組み立てホストは外に残る（`App.tsx`、`Toolbar.tsx`、`TaskDetailPanel.tsx`、`BulkTaskDetailPanel.tsx`、`TaskEditDialog.tsx`）。詳細パネルと編集ダイアログ、および `StatusOptions.tsx` は段階 6 まで `src/components/` に残る。

## 層と依存

本機能の `model/` は `hooks/`・`components/`・`operations/` を import しない。本機能の `model/` は core、shared、および他機能の公開 model を読んでよい。`hooks/` は本機能の `model/` と、他機能の公開 model を読んでよい。確定は `src/core/schedule/documentCommit.ts` の型で受け取り、`document` の hooks は読まない。`components/` は本機能の `model/` と core、shared、および他機能の公開 model を読んでよい。`operations/` はタスク行の右クリック項目を組み立てる。`io/` ディレクトリは置かない。アプリ全体の層と import の向きは根の [AGENTS.md](../../../AGENTS.md) 原則 3 と [eslint.config.js](../../../eslint.config.js) に従う。

## 外に残る接点

次は種類だけ列挙する。タスク編集の振る舞いを変えたら、同じ変更で接続側も読む。仕様の意味は [docs/external-spec.md](../../../docs/external-spec.md) を正とする。

- **画面マウント** — `App.tsx` が追加・ノート・削除のダイアログと、残る詳細パネル・編集ダイアログを載せる。`Toolbar.tsx` がスケジュール名を載せる
- **残る詳細と編集** — `TaskDetailPanel.tsx`、`BulkTaskDetailPanel.tsx`、`TaskEditDialog.tsx` が本機能の担当欄と色の欄を読む
- **文書確定** — `useSchedule.ts` が本機能の確定フック、追加・複製・削除のフック、ダイアログ開閉のフックを呼び、core の確定型と文書の控えを渡す。選択の状態は `src/features/document/` にある
- **他機能** — row、milestone、mcp、explain、filter、speech-bubble、dependency-line が公開 model を呼ぶ
- **ステータス候補** — `src/components/StatusOptions.tsx` は詳細パネルと絞り込みパネルが読む

## import 境界

機能外から import してよいモジュールの正は [eslint.config.js](../../../eslint.config.js) の境界設定である。本 AGENTS.md に公開入口の手書き一覧は置かない。`src/features/task-edit/index.ts` のようなバレルも作らない。他機能は本機能の `model/` だけを読む。フックは画面の組み立てが読む。画面の部品は `App.tsx` と、いま残っている組み立て側が読む。

## 試験の置き場

単体試験は、触った本番ファイルの隣に置く。本番と同じ basename で 1 対 1（`foo.ts` と `foo.test.ts`）。`taskRelationLabel.ts`、`TaskAddDialog.tsx`、`TaskNoteDialog.tsx`、`DeleteTaskDialog.tsx`、`AssigneeListField.tsx`、`ColorSelectField.tsx`、`ColorOptions.tsx` は専用の単体試験を置かない。確定フックの試験は `hooks/useTaskEditCommit.test.ts`、ダイアログ開閉の試験は `hooks/useTaskEditDialogs.test.ts`、追加・複製・削除の試験は `hooks/useTaskEditMutations.test.ts` にある。画面の混合 DOM 試験は機能外に残る。

## ファイル索引

対象は、このディレクトリの本番 `.ts` / `.tsx` と `test/` の補助ファイルである。`*.test.ts`、`*.test.tsx`、`*.dom.test.tsx`、`*.chrome.test.tsx`、`*.guard.test.ts` と `docs/*.md` は含めない。各対象ファイルの先頭に `// 責務: ` で始まる日本語1文を置く。表はそこから自動生成する。手で直さない。更新は `npm run generate:feature-file-index`。検査は `npm run check:agent-docs` に含まれる。

<!-- feature-file-index:start -->
| ファイル | 責務 |
| --- | --- |
| [components/AssigneeListField.tsx](components/AssigneeListField.tsx) | 担当者の並びを足す、動かす、外す欄を描く。 |
| [components/ColorOptions.tsx](components/ColorOptions.tsx) | 色の選択肢と詳細・一括用の候補を組み立てる。 |
| [components/ColorSelectField.tsx](components/ColorSelectField.tsx) | 色の選択欄と候補一覧を描く。 |
| [components/DeleteTaskDialog.tsx](components/DeleteTaskDialog.tsx) | タスク削除の確認ダイアログを出す。 |
| [components/ScheduleToolbarTitle.tsx](components/ScheduleToolbarTitle.tsx) | ツールバーのスケジュール名表示と編集を扱う。 |
| [components/TaskAddDialog.tsx](components/TaskAddDialog.tsx) | タスク追加ダイアログの入力と保存を扱う。 |
| [components/TaskNoteDialog.tsx](components/TaskNoteDialog.tsx) | タスクのノート編集ダイアログを描く。 |
| [hooks/useTaskEditCommit.ts](hooks/useTaskEditCommit.ts) | タスクの日付、内容、タグ、TODO、追加項目、確度、ノート、一括編集の確定を行う。 |
| [hooks/useTaskEditDialogs.ts](hooks/useTaskEditDialogs.ts) | タスクの編集、複製、ノートのダイアログ開閉と対象を保持する。 |
| [hooks/useTaskEditMutations.ts](hooks/useTaskEditMutations.ts) | タスクの追加、複製、削除を文書へ反映する。 |
| [model/bulkTaskEdit.ts](model/bulkTaskEdit.ts) | 複数タスクの一括編集を文書へ適用する。 |
| [model/scheduleTitleEdit.ts](model/scheduleTitleEdit.ts) | スケジュール名の確定時の空白と変更を分ける。 |
| [model/taskRelationLabel.ts](model/taskRelationLabel.ts) | 前後関係の候補に出すタスク名と祖先の表示を返す。 |
| [model/tasks.ts](model/tasks.ts) | タスクの追加・編集・削除と文書内の検索を扱う。 |
| [model/taskSelection.ts](model/taskSelection.ts) | タスク選択のクリック、範囲、矢印移動を決める。 |
| [operations/taskContextMenu.tsx](operations/taskContextMenu.tsx) | タスク行の右クリック項目を組み立てる。 |
<!-- feature-file-index:end -->

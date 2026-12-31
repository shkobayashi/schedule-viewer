# タスク編集機能（`src/features/task-edit/`）

タスクの追加・編集・削除、一括編集、選択、スケジュール名の確定、前後関係の候補表示に触れる純粋関数と、その単体試験（1 対 1）はこのディレクトリに置く。画面の組み立てホストは外に残る（`App.tsx`、`TaskDetailPanel.tsx`、`TaskEditDialog.tsx`）。

## 層と依存

本機能の `model/` は `hooks/`・`components/`・`operations/` を import しない。`hooks/`・`components/`・`io/`・`operations/` ディレクトリは置かない。アプリ全体の層と import の向きは根の [AGENTS.md](../../../AGENTS.md) 原則 3 と [eslint.config.js](../../../eslint.config.js) に従う。

## 外に残る接点

次は種類だけ列挙する。タスク編集の振る舞いを変えたら、同じ変更で接続側も読む。仕様の意味は [docs/external-spec.md](../../../docs/external-spec.md) を正とする。

- **画面マウント** — `App.tsx` と詳細パネル、編集ダイアログが本機能の model を呼ぶ
- **文書確定** — `useSchedule.ts` が編集・選択・一括編集を呼ぶ
- **他機能** — row、milestone、mcp、explain、filter、speech-bubble、dependency-line が公開 model を呼ぶ

## import 境界

機能外から import してよいモジュールの正は [eslint.config.js](../../../eslint.config.js) の境界設定である。本 AGENTS.md に公開入口の手書き一覧は置かない。`src/features/task-edit/index.ts` のようなバレルも作らない。

## 試験の置き場

単体試験は、触った本番ファイルの隣に置く。本番と同じ basename で 1 対 1（`foo.ts` と `foo.test.ts`）。`taskRelationLabel.ts` は専用の単体試験を置かない。画面の混合 DOM 試験は機能外に残る。

## ファイル索引

対象は、このディレクトリの本番 `.ts` / `.tsx` と `test/` の補助ファイルである。`*.test.ts`、`*.test.tsx`、`*.dom.test.tsx`、`*.chrome.test.tsx`、`*.guard.test.ts` と `docs/*.md` は含めない。各対象ファイルの先頭に `// 責務: ` で始まる日本語1文を置く。表はそこから自動生成する。手で直さない。更新は `npm run generate:feature-file-index`。検査は `npm run check:agent-docs` に含まれる。

<!-- feature-file-index:start -->
| ファイル | 責務 |
| --- | --- |
| [model/bulkTaskEdit.ts](model/bulkTaskEdit.ts) | 複数タスクの一括編集を文書へ適用する。 |
| [model/scheduleTitleEdit.ts](model/scheduleTitleEdit.ts) | スケジュール名の確定時の空白と変更を分ける。 |
| [model/taskRelationLabel.ts](model/taskRelationLabel.ts) | 前後関係の候補に出すタスク名と祖先の表示を返す。 |
| [model/tasks.ts](model/tasks.ts) | タスクの追加・編集・削除と文書内の検索を扱う。 |
| [model/taskSelection.ts](model/taskSelection.ts) | タスク選択のクリック、範囲、矢印移動を決める。 |
<!-- feature-file-index:end -->

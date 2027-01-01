# 階層編集機能（`src/features/hierarchy-edit/`）

見出しの追加・削除・改名、アウトライン上のタスク操作、段定義の編集、行の種類判定に触れる純粋関数、階層の改名・追加・削除と段定義の確定フック、階層・見出し・改名・削除のダイアログ、カテゴリ・グループ・見出し行の右クリック項目、その単体試験（1 対 1）はこのディレクトリに置く。画面の組み立てホストは外に残る（`App.tsx`）。縦線の案内は `src/features/sidebar/model/hierarchyGuide.ts` に置く。

## 層と依存

本機能の `model/` は `hooks/`・`components/`・`operations/` を import しない。本機能の `model/` は core、shared、および他機能の公開 model を読んでよい。`hooks/` は本機能の `model/` と、他機能の公開 model を読んでよい。確定は `src/core/schedule/documentCommit.ts` の型で受け取り、`document` の hooks は読まない。`components/` は本機能の `model/` と core、shared を読んでよい。`operations/` はカテゴリ、グループ、見出し行の右クリック項目を組み立てる。`io/` ディレクトリは置かない。アプリ全体の層と import の向きは根の [AGENTS.md](../../../AGENTS.md) 原則 3 と [eslint.config.js](../../../eslint.config.js) に従う。

## 外に残る接点

次は種類だけ列挙する。階層編集の振る舞いを変えたら、同じ変更で接続側も読む。仕様の意味は [docs/external-spec.md](../../../docs/external-spec.md) を正とする。

- **画面マウント** — `App.tsx` が階層・見出し追加・改名・削除のダイアログを載せる
- **文書確定** — `useSchedule.ts` が本機能の改名・追加・削除と段定義のフックを呼び、core の確定型と文書の控えを渡す。`src/features/schedule-file/hooks/useScheduleSave.ts` がアウトライン操作と保存判定を呼ぶ
- **他機能** — task-edit、row、mcp、explain、diff、speech-bubble が公開 model を呼ぶ
- **縦線の案内** — `src/features/sidebar/model/hierarchyGuide.ts` は左一覧の描画が読む

## import 境界

機能外から import してよいモジュールの正は [eslint.config.js](../../../eslint.config.js) の境界設定である。本 AGENTS.md に公開入口の手書き一覧は置かない。`src/features/hierarchy-edit/index.ts` のようなバレルも作らない。他機能は本機能の `model/` だけを読む。フックは画面の組み立てが読む。画面の部品は `App.tsx` と、いま残っている組み立て側が読む。

## 試験の置き場

単体試験は、触った本番ファイルの隣に置く。本番と同じ basename で 1 対 1（`foo.ts` と `foo.test.ts`）。`hierarchyRowKind.ts`、`HierarchyNameDialog.tsx`、`DeleteHierarchyDialog.tsx`、`OutlineHeadingAddDialog.tsx` は専用の単体試験を置かない。ダイアログ開閉の試験は `hooks/useHierarchyEditDialogs.test.ts`、改名・追加・削除と段定義の試験は `hooks/useHierarchyEditMutations.test.ts` にある。画面の混合 DOM 試験は機能外に残る。

## ファイル索引

対象は、このディレクトリの本番 `.ts` / `.tsx` と `test/` の補助ファイルである。`*.test.ts`、`*.test.tsx`、`*.dom.test.tsx`、`*.chrome.test.tsx`、`*.guard.test.ts` と `docs/*.md` は含めない。各対象ファイルの先頭に `// 責務: ` で始まる日本語1文を置く。表はそこから自動生成する。手で直さない。更新は `npm run generate:feature-file-index`。検査は `npm run check:agent-docs` に含まれる。

<!-- feature-file-index:start -->
| ファイル | 責務 |
| --- | --- |
| [components/DeleteHierarchyDialog.tsx](components/DeleteHierarchyDialog.tsx) | 見出し削除の確認ダイアログを出す。 |
| [components/HierarchyLevelsDialog.tsx](components/HierarchyLevelsDialog.tsx) | 階層の段定義を編集するダイアログを描く。 |
| [components/HierarchyNameDialog.tsx](components/HierarchyNameDialog.tsx) | 見出しの名前を変えるダイアログを描く。 |
| [components/OutlineHeadingAddDialog.tsx](components/OutlineHeadingAddDialog.tsx) | 見出し追加ダイアログの段と追加先と名前を扱う。 |
| [hooks/useHierarchyEditDialogs.ts](hooks/useHierarchyEditDialogs.ts) | 階層の改名、追加、削除のダイアログ開閉と対象を保持する。 |
| [hooks/useHierarchyEditMutations.ts](hooks/useHierarchyEditMutations.ts) | 階層の改名、追加、削除と段定義の確定を文書へ反映する。 |
| [model/hierarchyLevelEdit.ts](model/hierarchyLevelEdit.ts) | 階層の段定義の編集と保存可否を判定する。 |
| [model/hierarchyRowKind.ts](model/hierarchyRowKind.ts) | 段の位置から行の種類を返す。 |
| [model/outlineCrud.ts](model/outlineCrud.ts) | 見出しの追加・削除・改名と兄弟挿入を扱う。 |
| [model/outlineTasks.ts](model/outlineTasks.ts) | アウトライン上のタスクの検索・移動・編集を扱う。 |
| [operations/hierarchyContextMenu.tsx](operations/hierarchyContextMenu.tsx) | カテゴリ、グループ、見出し行の右クリック項目を組み立てる。 |
<!-- feature-file-index:end -->

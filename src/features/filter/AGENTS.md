# 絞り込み機能（`src/features/filter/`）

絞り込みの判定、保存形式、系統、絞り込みファイルの Tauri 呼び出しに触れる本番コードと、その単体試験（1 対 1）はこのディレクトリに置く。パネル、札、候補一覧、状態のフックは、この段階では外に残る（`FilterPanel.tsx`、`ActiveFilterBar.tsx`、`useScheduleFilters.ts`、`useScheduleFilterPersistence.ts`、`useScheduleLineage.ts`）。

## 層と依存

model・io・docs の分担と依存の向きは [docs/architecture.md](docs/architecture.md) を正とする。本機能の `model/` は `hooks/`・`components/`・`operations/` を import しない。`hooks/`・`components/`・`operations/` ディレクトリは、この段階では置かない。アプリ全体の層と import の向きは根の [AGENTS.md](../../../AGENTS.md) 原則 3 と [eslint.config.js](../../../eslint.config.js) に従う。

## 外に残る接点

次は種類だけ列挙する。絞り込みの振る舞いを変えたら、同じ変更で接続側も読む。仕様の意味は [docs/external-spec.md](../../../docs/external-spec.md) を正とする。

- **画面のパネルと札** — `FilterPanel.tsx`、`ActiveFilterBar.tsx`、候補一覧の部品
- **状態と保存のフック** — `useScheduleFilters.ts`、`useScheduleFilterPersistence.ts`、`useScheduleLineage.ts`
- **可視行** — `src/features/row/model/rows.ts` が本機能の `model/taskFilters.ts` を呼ぶ
- **文書のタスク一覧** — `listTasks` は `src/core/schedule/listTasks.ts`
- **候補一覧の操作メモ** — [docs/feature-notes/filters-candidates.md](../../../docs/feature-notes/filters-candidates.md)

## import 境界

機能外から import してよいモジュールの正は [eslint.config.js](../../../eslint.config.js) の境界設定である。本 AGENTS.md に公開入口の手書き一覧は置かない。`src/features/filter/index.ts` のようなバレルも作らない。

## 詳細文書（いつ読むか）

話題ごとに `docs/` を開く。層の置き場が曖昧なときは [docs/architecture.md](docs/architecture.md) も読む。

| 文書 | いつ読むか |
| --- | --- |
| [docs/architecture.md](docs/architecture.md) | 層の分担と、外に残すもの |
| [docs/testing.md](docs/testing.md) | UT の置き場と、機能外に残す試験 |

## 試験の置き場

単体試験は、触った本番ファイルの隣に置く。本番と同じ basename で 1 対 1（`foo.ts` と `foo.test.ts`）。`scheduleFilterWindowPersistence.test.ts` は保存形式の試験で、対応する本番は `model/scheduleFilterPersistence.ts` である。画面の DOM 試験は機能外に残る。

## ファイル索引

対象は、このディレクトリの本番 `.ts` / `.tsx` と `test/` の補助ファイルである。`*.test.ts`、`*.test.tsx`、`*.dom.test.tsx`、`*.chrome.test.tsx`、`*.guard.test.ts` と `docs/*.md` は含めない。各対象ファイルの先頭に `// 責務: ` で始まる日本語1文を置く。表はそこから自動生成する。手で直さない。更新は `npm run generate:feature-file-index`。検査は `npm run check:agent-docs` に含まれる。

<!-- feature-file-index:start -->
| ファイル | 責務 |
| --- | --- |
| [io/scheduleFilterFile.ts](io/scheduleFilterFile.ts) | 絞り込みの保存ファイルを Tauri で読み書きする。 |
| [model/dependencies.ts](model/dependencies.ts) | 系統のタスク集合を前後関係と繋がりから求める。 |
| [model/fieldFilters.ts](model/fieldFilters.ts) | 拡張項目の絞り込み条件の判定と保存形を扱う。 |
| [model/fieldFiltersTypes.ts](model/fieldFiltersTypes.ts) | 拡張項目の絞り込み条件の型を置く。 |
| [model/filterChips.ts](model/filterChips.ts) | 絞り込み条件の表示用の値と、消えたマイルストン条件の掃除を扱う。 |
| [model/scheduleFilterPersistence.ts](model/scheduleFilterPersistence.ts) | 絞り込みと表示状態の保存形式を読み書きする。 |
| [model/taskFilters.ts](model/taskFilters.ts) | タスクが絞り込み条件に合うかを判定する。 |
<!-- feature-file-index:end -->

# 絞り込み機能（`src/features/filter/`）

絞り込みの判定、保存形式、系統、パネル、札、候補一覧、状態のフック、絞り込みファイルの Tauri 呼び出しに触れる本番コードと、その単体試験（1 対 1）はこのディレクトリに置く。画面の組み立てホストは外に残る（`App.tsx`、`Toolbar.tsx`、`src/app/useSchedule.ts`、`src/app/useScheduleFile.ts`）。

## 層と依存

model・io・hooks・components・docs の分担と依存の向きは [docs/architecture.md](docs/architecture.md) を正とする。本機能の `model/` は `hooks/`・`components/`・`operations/` を import しない。本機能の `hooks/` は本機能の `model/` と、他機能の公開 model を読んでよい。`operations/` ディレクトリは置かない。アプリ全体の層と import の向きは根の [AGENTS.md](../../../AGENTS.md) 原則 3 と [eslint.config.js](../../../eslint.config.js) に従う。

## 外に残る接点

次は種類だけ列挙する。絞り込みの振る舞いを変えたら、同じ変更で接続側も読む。仕様の意味は [docs/external-spec.md](../../../docs/external-spec.md) を正とする。

- **画面マウント** — `App.tsx` が札を載せ、`Toolbar.tsx` がパネルを開く
- **状態の組み立て** — `useSchedule.ts` が絞り込みと系統のフックを呼び、`useScheduleFile.ts` が保存のフックを呼ぶ。文書差し替え時の系統の整理は系統のフックが行う
- **可視行** — `src/features/row/model/rows.ts` が本機能の `model/taskFilters.ts` を呼ぶ
- **文書のタスク一覧** — `listTasks` は `src/core/schedule/listTasks.ts`
- **ステータス候補の部品** — `src/shared/ui/StatusOptions.tsx` はパネルが読む。一覧に無い現在値の表示名はパネルが渡す
- **ブラウザ保存の橋** — `src/features/schedule-file/model/browserFileBridge.ts` と `constants.ts` は保存フックが読む

## import 境界

機能外から import してよいモジュールの正は [eslint.config.js](../../../eslint.config.js) の境界設定である。本 AGENTS.md に公開入口の手書き一覧は置かない。`src/features/filter/index.ts` のようなバレルも作らない。

## 詳細文書（いつ読むか）

話題ごとに `docs/` を開く。層の置き場が曖昧なときは [docs/architecture.md](docs/architecture.md) も読む。

| 文書 | いつ読むか |
| --- | --- |
| [docs/architecture.md](docs/architecture.md) | 層の分担と、外に残すもの |
| [docs/filters-candidates.md](docs/filters-candidates.md) | 候補一覧、強調行、空表示 |
| [docs/testing.md](docs/testing.md) | UT の置き場と、機能外に残す試験 |

## 試験の置き場

単体試験は、触った本番ファイルの隣に置く。本番と同じ basename で 1 対 1（`foo.ts` と `foo.test.ts`）。`scheduleFilterWindowPersistence.test.ts` は保存形式の試験で、対応する本番は `model/scheduleFilterPersistence.ts` である。`useScheduleFilters` の追加試験は `hooks/useScheduleFilters.bubblesHidden.test.ts` と `hooks/useScheduleFilters.explainBubbleCollapse.test.ts` である。系統のフックの試験は `hooks/useScheduleLineage.test.ts` にある。画面の混合 DOM 試験は機能外に残る。

## ファイル索引

対象は、このディレクトリの本番 `.ts` / `.tsx` と `test/` の補助ファイルである。`*.test.ts`、`*.test.tsx`、`*.dom.test.tsx`、`*.chrome.test.tsx`、`*.guard.test.ts` と `docs/*.md` は含めない。各対象ファイルの先頭に `// 責務: ` で始まる日本語1文を置く。表はそこから自動生成する。手で直さない。更新は `npm run generate:feature-file-index`。検査は `npm run check:agent-docs` に含まれる。

<!-- feature-file-index:start -->
| ファイル | 責務 |
| --- | --- |
| [components/ActiveFilterBar.tsx](components/ActiveFilterBar.tsx) | 効いている絞り込みの札と解除を描く。 |
| [components/assigneeFilterOption.ts](components/assigneeFilterOption.ts) | 絞り込みパネルの担当者候補の型を置く。 |
| [components/filterComboDropdown.tsx](components/filterComboDropdown.tsx) | 絞り込みパネルの候補一覧を重ねて出す。 |
| [components/FilterFieldFiltersSection.tsx](components/FilterFieldFiltersSection.tsx) | 追加項目の絞り込み条件行と候補を描く。 |
| [components/filterListMetrics.ts](components/filterListMetrics.ts) | 絞り込みパネル内の候補一覧の行高と最大高さを返す。 |
| [components/FilterPanel.tsx](components/FilterPanel.tsx) | 絞り込みパネルの条件欄と候補一覧を描く。 |
| [components/filterPanelLayout.ts](components/filterPanelLayout.ts) | 絞り込みパネルをビューポート内に収める高さを返す。 |
| [hooks/scheduleFilterViewApply.ts](hooks/scheduleFilterViewApply.ts) | 絞り込み表示の折りたたみ集合へ、階層の折りたたみを残して重ねる。 |
| [hooks/scheduleLineageToggle.ts](hooks/scheduleLineageToggle.ts) | 系統ボタンの次の起点と繋がり状態を返す。 |
| [hooks/useScheduleFilterPersistence.ts](hooks/useScheduleFilterPersistence.ts) | 絞り込みと表示状態をファイルへ保存し、起動時に戻す。 |
| [hooks/useScheduleFilters.ts](hooks/useScheduleFilters.ts) | 絞り込み条件と表示状態を保持し、変更を画面へ渡す。 |
| [hooks/useScheduleLineage.ts](hooks/useScheduleLineage.ts) | 系統の起点と繋がりを辿る状態と、文書差し替え時の整理を保持する。 |
| [io/scheduleFilterFile.ts](io/scheduleFilterFile.ts) | 絞り込みの保存ファイルを Tauri で読み書きする。 |
| [model/dependencies.ts](model/dependencies.ts) | 系統のタスク集合を前後関係と繋がりから求める。 |
| [model/fieldFilters.ts](model/fieldFilters.ts) | 拡張項目の絞り込み条件の判定と保存形を扱う。 |
| [model/fieldFiltersTypes.ts](model/fieldFiltersTypes.ts) | 拡張項目の絞り込み条件の型を置く。 |
| [model/filterChips.ts](model/filterChips.ts) | 絞り込み条件の表示用の値と、消えたマイルストン条件の掃除を扱う。 |
| [model/scheduleFilterPersistence.ts](model/scheduleFilterPersistence.ts) | 絞り込みと表示状態の保存形式を読み書きする。 |
| [model/scheduleFilters.ts](model/scheduleFilters.ts) | スケジュール絞り込み条件の型と定数を置く。 |
| [model/taskFilters.ts](model/taskFilters.ts) | タスクが絞り込み条件に合うかを判定する。 |
<!-- feature-file-index:end -->

# 絞り込みの置き場所

絞り込み機能は次の層に分かれます。変更は、その仕事を受け持つ層に一度だけ入れます。`hooks/`、`components/`、`operations/` ディレクトリは、この段階では使いません。

| 層 | 主な置き場 | 受け持つこと |
| --- | --- | --- |
| model | `model/taskFilters.ts`、`model/fieldFilters.ts`、`model/fieldFiltersTypes.ts`、`model/filterChips.ts`、`model/scheduleFilterPersistence.ts`、`model/dependencies.ts` | タスクと拡張項目の絞り込み判定、札の表示値、保存形式、系統 |
| io | `io/scheduleFilterFile.ts` | 絞り込みファイルの Tauri 読み書き |

## 本機能の `model/` が import しないもの

`model/` は `hooks/` と `components/` と `operations/` を import しません。React や Konva も入れません。

## 外に残すもの

次は `src/features/filter/` の外に残り、本機能の公開モジュールを呼びます。

- **パネルと札** — `src/components/FilterPanel.tsx`、`src/components/ActiveFilterBar.tsx`、候補一覧の部品
- **状態のフック** — `src/hooks/schedule/useScheduleFilters.ts`、`src/hooks/scheduleFile/useScheduleFilterPersistence.ts`、`src/hooks/schedule/useScheduleLineage.ts`
- **可視行** — `src/features/row/model/rows.ts`
- **文書のタスク一覧** — `src/core/schedule/listTasks.ts`
- **候補一覧の操作メモ** — `docs/feature-notes/filters-candidates.md`

import の向きと公開ファイルの一覧は [eslint.config.js](../../../../eslint.config.js) が正本です。機能入口は [AGENTS.md](../AGENTS.md) を読みます。

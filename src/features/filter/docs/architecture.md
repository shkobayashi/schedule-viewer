# 絞り込みの置き場所

絞り込み機能は次の層に分かれます。変更は、その仕事を受け持つ層に一度だけ入れます。`operations/` ディレクトリは使いません。

| 層 | 主な置き場 | 受け持つこと |
| --- | --- | --- |
| model | `model/taskFilters.ts`、`model/scheduleFilters.ts`、`model/fieldFilters.ts`、`model/fieldFiltersTypes.ts`、`model/filterChips.ts`、`model/scheduleFilterPersistence.ts`、`model/dependencies.ts` | 絞り込み条件の型と定数、タスクと拡張項目の絞り込み判定、札の表示値、保存形式、系統 |
| io | `io/scheduleFilterFile.ts` | 絞り込みファイルの Tauri 読み書き |
| hooks | `hooks/useScheduleFilters.ts`、`hooks/useScheduleLineage.ts`、`hooks/useScheduleFilterPersistence.ts`、`hooks/scheduleFilterViewApply.ts`、`hooks/scheduleLineageToggle.ts` | 絞り込みと系統の状態、文書差し替え時の系統の整理、保存と復元、折りたたみ集合の重ね、系統ボタンの次状態 |
| components | `components/FilterPanel.tsx`、`components/ActiveFilterBar.tsx`、`components/FilterFieldFiltersSection.tsx`、`components/filterComboDropdown.tsx`、`components/filterListMetrics.ts`、`components/filterPanelLayout.ts`、`components/assigneeFilterOption.ts` | パネル、札、追加項目の条件行、候補一覧、パネルの高さ、担当者候補の型 |

## 本機能の `model/` が import しないもの

`model/` は `hooks/` と `components/` と `operations/` を import しません。React や Konva も入れません。

## 外に残すもの

次は `src/features/filter/` の外に残り、本機能から import して使うか、外側が本機能の公開モジュールを呼びます。

- **画面マウント** — `App.tsx`、`Toolbar.tsx`
- **状態の組み立て** — `src/app/useSchedule.ts`、`src/app/useScheduleFile.ts`
- **可視行** — `src/features/row/model/rows.ts`
- **文書のタスク一覧** — `src/core/schedule/listTasks.ts`
- **ステータス候補の部品** — `src/shared/ui/StatusOptions.tsx`。一覧に無い現在値の表示名はパネルが渡す
- **ブラウザ保存の橋** — `src/features/schedule-file/model/browserFileBridge.ts`、`src/features/schedule-file/model/constants.ts`

import の向きと公開ファイルの一覧は [eslint.config.js](../../../../eslint.config.js) が正本です。機能入口は [AGENTS.md](../AGENTS.md) を読みます。

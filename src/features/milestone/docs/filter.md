# マイルストンと絞り込み

タスク一覧の絞り込み・帯の線・帯の印・詳細の「対応マイルストン」欄の仕様は [external-spec.md](../../../../docs/external-spec.md) を正とします。対応する仕様 ID は次のとおりです。

| 仕様 ID | 内容 |
| --- | --- |
| FILTER-07 | タスク一覧のマイルストン条件（日付・名前など） |
| FILTER-11 | マイルストン帯の線（グループ単位の表示） |
| FILTER-13 | マイルストン帯の印（ひし形・名前の表示） |

FILTER-07 と FILTER-11 / FILTER-13 は連動しますが、タスク行の超過や系統の扱いは仕様どおり別系統です。

## model

- **FILTER-07 まわりの表示・候補** — `model/milestoneField.ts`（対応マイルストン欄と絞り込み候補の文言・絞り込み）
- **FILTER-13 帯の印候補** — `model/milestoneField.ts`（名前・日付での候補絞り込みと表示文言）

帯レイアウト上で印が載るかどうかは、ホストが持つ表示フラグと `model/milestoneBandLayout.ts` の組み立て結果と合わせて決まります。

## UI

タスク詳細・複製ダイアログの「対応マイルストン」入力は `components/MilestoneField.tsx` です。絞り込みパネルのチップや FILTER-11 / FILTER-13 のトグルは `src/features/filter/components/FilterPanel.tsx` など機能外のホストにあり、本機能の model が文言と候補を支えます。
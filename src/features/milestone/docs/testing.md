# マイルストン機能の試験

## 単体試験（UT）

本機能の UT は、対応する本番ファイルと同じディレクトリに、同じ basename で 1 対 1 で置きます（例: `model/milestones.ts` と `model/milestones.test.ts`）。`model/` 配下にこの形の試験が並んでいます。編集対象の開閉は `hooks/useMilestoneEditDialogs.test.ts`、追加・編集・削除・日付移動は `hooks/useMilestoneMutations.test.ts` にあります。

`test/` 配下の共有ハーネスは、まだマイルストン機能にはありません。

## 機能外に残す DOM 試験

マイルストンだけを含むわけではない DOM 試験は、引き続き機能外に置きます。代表例は次のとおりです。

- `src/components/searchErrorKeys.dom.test.tsx` — キーボード・追加ダイアログ・保存 walk など（マイルストン絞り込みの本体 6 本は `feature-tests/` へ移済み）
- `src/app/App.flows.dom.test.tsx` — マイルストン追加の配線
- MCP の `hiddenMilestoneIds` 系
- 吹き出しの `ChartMilestoneBubbles`（`src/features/speech-bubble/`）

## 主 FT・spec-units・ft-map

### 主 FT

主 FT は `src/features/milestone/feature-tests/` 直下に置きます。`searchErrorKeys.dom.test.tsx` から切り出した DOM 主 FT が 6 本（`MilestoneFilter.dom.test.tsx`、`MilestoneBandFilter.dom.test.tsx`、`MilestoneDeleteKey.dom.test.tsx`）あります。仕様単位カタログの正本は [spec-units.json](spec-units.json)（`src/features/milestone/docs/spec-units.json`）です。試験コードの `// spec:` 行が、その主 FT がどの仕様単位を証明するかの正本です。対応の検査は `npm run check:feature-ft-map`（マイルストンを含む全カタログ機能）です。`ft-map.md` は `npm run generate:feature-ft-map` で生成する軽い参照表であり、手で直しません。検査前に生成物が古いときは同コマンドで再生成します。

`feature-tests/` の外でも主 FT として走査する試験は次の 6 ファイルです。`src/features/milestone/model/excelMilestone.test.ts`、`src/features/milestone/model/milestoneBandLayout.test.ts`、`src/features/milestone/model/milestoneField.test.ts`、`src/features/milestone/model/milestoneHoverLabel.test.ts`、`src/features/milestone/model/milestones.test.ts`、`src/features/milestone/model/timelineBodyGuideMilestones.test.ts`。これらの `// spec:` も対応の正本に含みます。

帯上のポインタ操作（点線の切り替えなど）は、新しい DOM 主 FT を置かず、カタログの `noMainFtReason` が既存の試験や手動確認を指します。VIEW-06 のタスク超過も DOM 主 FT は置かず、カタログの `noMainFtReason` が `src/features/export/model/exportHtml.test.ts`、ブラウザ回帰 `e2e/browser-regression/specs/view-appearance.spec.ts`、手動 TC-VIEW-06 を指します（マイルストン `model/*.test.ts` ではない）。

### 回帰ピン

`feature-tests/regression/` は空です（回帰試験 0 本で問題ありません）。回帰試験は主 FT ではありません。`// spec:` は主 FT 用であり、`feature-tests/regression/` には書きません。

試験を足すときは、製品仕様は [external-spec.md](../../../../docs/external-spec.md) の VIEW-04・EDIT-07・FILTER-07 / 11 / 13 を根拠にし、層の置き場は [architecture.md](architecture.md) に従います。[test-spec.md](../../../../docs/test-spec.md) の自動テスト一覧へは書かず、各試験の直前に `// feature: <機能ID>` を置きます（複数 ID はカンマ区切り。`// spec:` とは別行。ID は external-spec の機能 ID）。Vitest では `it` / `test` / `it.each` / `test.each` の直前、Rust では `#[test]` など属性の塊の直前です。
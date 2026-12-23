# マイルストン機能の試験

## 単体試験（UT）

本機能の UT は、対応する本番ファイルと同じディレクトリに、同じ basename で 1 対 1 で置きます（例: `model/milestones.ts` と `model/milestones.test.ts`、`model/milestoneBandLayout.ts` と `model/milestoneBandLayout.test.ts`）。いま `model/` 配下にこの形の試験が並んでいます。

`test/` 配下の共有ハーネスは、まだマイルストン機能にはありません。

## 機能外に残す DOM 試験

マイルストンだけを含むわけではないが、検索エラー表示などでマイルストン文脈を扱う DOM 試験は、引き続き機能外に置きます。代表例は `src/components/searchErrorKeys.dom.test.tsx` です。これを `src/features/milestone/` へ移す作業は、別の FT 整備 PR で行う予定であり、本 PR では移しません。

## 主 FT・spec-units・ft-map

`feature-tests/`、`docs/spec-units.json`、`docs/ft-map.md` はマイルストン機能ではまだありません。speech-bubble 機能にあるのと同型の FT マップ整備は、後続 PR の範囲です。現時点では UT のみを隣に置く方針です。

試験を足すときは、製品仕様は [external-spec.md](../../../../docs/external-spec.md) の VIEW-04・EDIT-07・FILTER-07 / 11 / 13 を根拠にし、層の置き場は [architecture.md](architecture.md) に従います。
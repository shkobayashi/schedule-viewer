# 左一覧機能（`src/features/sidebar/`）

左一覧の描画に触れる本番コードと、その単体試験（1 対 1）はこのディレクトリに置く。画面の組み立てホストは外に残る（`App.tsx`）。

## 層と依存

model・hooks・components・docs の分担と依存の向きは [docs/architecture.md](docs/architecture.md) を正とする。本機能の `model/` は `hooks/`・`components/` を import しない。`operations/` ディレクトリは置かない。アプリ全体の層と import の向きは根の [AGENTS.md](../../../AGENTS.md) 原則 3 と [eslint.config.js](../../../eslint.config.js) に従う。

## 外に残る接点

次は種類だけ列挙する。左一覧の振る舞いを変えたら、同じ変更で接続側も読む。仕様の意味は [docs/external-spec.md](../../../docs/external-spec.md) を正とする。

- **画面マウント** — `App.tsx`（`viewportRef` の所有、`useSidebarRowReorder` の呼び出し、hook の戻りを `Sidebar` へ渡す配線）
- **可視行、固定段、並べ替え位置、握りドラッグの状態機械** — `src/features/row/` の `useSidebarRowReorder`。握りドラッグの描画は `Sidebar.tsx` が、渡された props で握り・非表示行・ゴーストを描く
- **一覧の幅の計算と保存** — 計算は `src/features/settings/model/sidebarWidth.ts`。保存は `App.tsx` が `src/features/settings/io/sidebarWidth.ts` を呼ぶ。本機能は model だけを読む
- **階層の縦線の本数** — 本機能の `model/hierarchyGuide.ts`。描画は本機能の `components/HierarchyGuideRail.tsx`
- **担当とステータスの文言** — `src/features/catalogs/model/assigneeDisplay.ts` と `src/features/catalogs/model/statusDisplay.ts`
- **吹き出しの重ね** — `src/features/speech-bubble/` のまま
- **マイルストン帯の高さと超過判定** — `src/features/milestone/`
- **見た目の CSS** — `src/app/App.css` と `src/shared/design/appChrome.css`

## import 境界

機能外から import してよいモジュールの正は [eslint.config.js](../../../eslint.config.js) の境界設定である。本 AGENTS.md に公開入口の手書き一覧は置かない。`src/features/sidebar/index.ts` のようなバレルも作らない。

## 詳細文書（いつ読むか）

話題ごとに `docs/` を開く。層の置き場が曖昧なときは [docs/architecture.md](docs/architecture.md) も読む。

| 文書 | いつ読むか |
| --- | --- |
| [docs/architecture.md](docs/architecture.md) | 層の分担と、共有に残すもの |
| [docs/testing.md](docs/testing.md) | UT・主 FT・spec-units・ft-map の置き場 |
| [docs/ft-map.md](docs/ft-map.md) | 仕様単位と主 FT の対応の自動生成サマリ。カタログの正本は [docs/spec-units.json](docs/spec-units.json) |
| [docs/sidebar.md](docs/sidebar.md) | 並べ替え、札、選択、行の寄せ |

## 試験の置き場

単体試験は、触った本番ファイルの隣に置く。本番と同じ basename で 1 対 1（`foo.ts` と `foo.test.ts`、DOM は `foo.dom.test.tsx`）。いま 1 対 1 があるのは `components/Sidebar.tsx`（`components/Sidebar.dom.test.tsx` と `components/Sidebar.chrome.dom.test.tsx`）、`model/visibleRows.ts`（`model/visibleRows.test.ts`）、`model/columnChars.ts`（`model/columnChars.test.ts`）、`hooks/useSidebarWidthResize.ts`（`hooks/useSidebarWidthResize.dom.test.tsx`）、`hooks/useSidebarWheel.ts`（`hooks/useSidebarWheel.dom.test.tsx`）である。`Sidebar` の DOM 試験は `src/test-support/sidebarDomTestHelpers.tsx` 経由で `Sidebar` を描き、並べ替えは `src/test-support/sidebarRowReorderHost.tsx` が実 hook の `useSidebarRowReorder` を呼ぶ。幅 hook とホイール hook の DOM 試験は `renderHook` で hook を直接呼ぶ。本機能配下の試験は [docs/testing.md](docs/testing.md) と同様、直前の `// feature: <機能ID>` で識別し、[test-spec.md](../../../docs/test-spec.md) の自動テスト一覧へは書かない。

主 FT は `src/features/sidebar/feature-tests/` 直下には無い。仕様単位カタログの正本は [spec-units.json](docs/spec-units.json)（`src/features/sidebar/docs/spec-units.json`、18 単位）である。試験コードの `// spec:` 行が、その主 FT がどの仕様単位を証明するかの正本である。対応の検査は `npm run check:feature-ft-map` である。`ft-map.md` は上記から `npm run generate:feature-ft-map` で生成する軽い参照表であり、手で直さない。検査前に生成物が古いときは同コマンドで再生成する。

`feature-tests/` の外でも主 FT として走査する試験は次の 6 ファイルである。`src/features/sidebar/components/Sidebar.dom.test.tsx`、`src/features/sidebar/components/Sidebar.chrome.dom.test.tsx`、`src/features/sidebar/hooks/useSidebarWidthResize.dom.test.tsx`、`src/features/sidebar/hooks/useSidebarWheel.dom.test.tsx`、`src/features/sidebar/model/visibleRows.test.ts`、`src/features/sidebar/model/columnChars.test.ts`。これらの `// spec:` も対応の正本に含む。

混合の DOM 試験は機能外のままである。`feature-tests/regression/` は空でよい（回帰試験 0 本）。

## Sidebar.tsx の責務

`components/Sidebar.tsx` は、左一覧の行、階層の縦線、折りたたみ、選択、握りと並べ替えゴースト、一覧の幅変更を描く。行レイヤの縦位置は `contentYToViewportY` を使い、見える行の窓の上下は `model/visibleRows.ts` が `viewportYToContentY` で切る。一覧の上のホイール配線は `hooks/useSidebarWheel.ts` が担う。見える行の切り出し・内容の高さ・担当列とステータス列の文字数は `model/visibleRows.ts` と `model/columnChars.ts` が返す。

## ファイル索引

対象は、このディレクトリの本番 `.ts` / `.tsx` と `test/` の補助ファイルである。`*.test.ts`、`*.test.tsx`、`*.dom.test.tsx`、`*.chrome.test.tsx`、`*.guard.test.ts` と `docs/*.md` は含めない。各対象ファイルの先頭に `// 責務: ` で始まる日本語1文を置く。表はそこから自動生成する。手で直さない。更新は `npm run generate:feature-file-index`。検査は `npm run check:agent-docs` に含まれる。

<!-- feature-file-index:start -->
| ファイル | 責務 |
| --- | --- |
| [components/CollapseButton.tsx](components/CollapseButton.tsx) | 階層行の折りたたみ三角を描く。 |
| [components/HierarchyGuideRail.tsx](components/HierarchyGuideRail.tsx) | 一覧行の階層の細い縦線を描く。 |
| [components/RowGrip.tsx](components/RowGrip.tsx) | 行の左端の握りを描く。 |
| [components/Sidebar.tsx](components/Sidebar.tsx) | 左一覧の行、階層の縦線、折りたたみ、選択、握りと並べ替えゴースト、一覧の幅変更を描画する。 |
| [components/SidebarDragGhost.tsx](components/SidebarDragGhost.tsx) | 並べ替え中の半透明の行または塊を描く。 |
| [components/SidebarHeadingRow.tsx](components/SidebarHeadingRow.tsx) | カテゴリ行、グループ行、見出し行を描く。 |
| [components/SidebarName.tsx](components/SidebarName.tsx) | 行の名前、階層の進捗、タスクの TODO 件数を描く。 |
| [components/SidebarResizer.tsx](components/SidebarResizer.tsx) | 一覧幅の境界を描き、hook の操作を境界に取り付ける。 |
| [components/SidebarTaskRow.tsx](components/SidebarTaskRow.tsx) | タスク行を描く。 |
| [components/StatusSidebarCell.tsx](components/StatusSidebarCell.tsx) | ステータス列の表示名、または一覧に無い id の札を描く。 |
| [components/TaskNoteButton.tsx](components/TaskNoteButton.tsx) | タスク行のノート有無に応じたノートボタンを描く。 |
| [hooks/useSidebarWheel.ts](hooks/useSidebarWheel.ts) | 一覧の上のホイールを onWheelRows へ渡す。 |
| [hooks/useSidebarWidthResize.ts](hooks/useSidebarWidthResize.ts) | 一覧幅の境界のドラッグ、キー、ダブルクリックを扱う。 |
| [model/columnChars.ts](model/columnChars.ts) | 左一覧の担当列とステータス列の表示幅用の文字数を、行全体から数える。 |
| [model/hierarchyGuide.ts](model/hierarchyGuide.ts) | 階層行の縦線の本数と、折りたたみや絞り込みのあとの案内を返す。 |
| [model/visibleRows.ts](model/visibleRows.ts) | 左一覧で描画する見える行の切り出しと、行レイヤの内容の高さを返す。 |
<!-- feature-file-index:end -->
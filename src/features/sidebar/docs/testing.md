# 左一覧機能の試験

## 単体試験（UT）

本機能の UT は、対応する本番ファイルと同じディレクトリに、同じ basename で 1 対 1 で置きます（例: `components/Sidebar.tsx` と `components/Sidebar.dom.test.tsx`）。いま 1 対 1 があるのは `components/Sidebar.tsx`（`components/Sidebar.dom.test.tsx` と `components/Sidebar.chrome.dom.test.tsx`）、`model/visibleRows.ts`（`model/visibleRows.test.ts`）、`model/columnChars.ts`（`model/columnChars.test.ts`）、`hooks/useSidebarWidthResize.ts`（`hooks/useSidebarWidthResize.dom.test.tsx`）、`hooks/useSidebarWheel.ts`（`hooks/useSidebarWheel.dom.test.tsx`）です。

`useSidebarWidthResize.dom.test.tsx` は、`renderHook` で hook を直接呼びます。開始幅 248、`uiScale` 1.5 のとき、境界で `clientX` 140 から 164 へ動かすと `onChange` が 264 を受け取ることを見ます。`ArrowLeft` で `onNudge` が `-8` を受け取ったあと、meta 付きの `ArrowLeft` ではもう一度は呼ばれないことを見ます。主ボタン（button 0）でドラッグが始まり、button 2 では始まらないことを見ます。`uiScale` 0、開始幅 232 のとき、`clientX` 90 から 114 へ動かすと `onChange` が 256 を受け取ることを見ます。移動のあるドラッグのあと、pointer up と pointer cancel のどちらでも `onCommit` が一度呼ばれることを見ます。

`useSidebarWheel.dom.test.tsx` は、`renderHook` で hook を直接呼びます。一覧の左端 52・右端 268、ビューポート上端 88・下端 312 を前提に、一覧の内側 `(140, 176)` で `deltaY` 36 のホイールが `onWheelRows` を呼ぶことを見ます。その内側の呼び出しのあと、ヘッダ付近 `clientY` 60・下端 312・右端 268 では呼ばれないことを見ます。左端 52 では呼ぶことを見ます。アンマウント後、同じ内側のホイールでは再度呼ばれないことを見ます。

`visibleRows.test.ts` は、行の y が 12 から 228、行高 36、`scrollY` 96、隠す番号 4 のとき、残る行番号が 1・2・3・5 で、内容の高さが 264 であることを見ます。別のケースでは、行の y が 16・40・64・88・112・136、行高 24、`scrollY` 72、ビューポート高 80、隠す番号 3 のとき、残る行番号が 1・2・4・5 であることを見ます。

`columnChars.test.ts` は、担当列の文字数が 4 と 8、ステータス列が 5 と 8 であることを見ます。

`Sidebar.dom.test.tsx` は、`src/test-support/sidebarDomTestHelpers.tsx` が `src/test-support/sidebarRowReorderHost.tsx` 経由で `Sidebar` を描画し、ホストが実 hook の `useSidebarRowReorder` を呼ぶ。カテゴリ行の進捗 `60%`、グループ行の進捗 `40%`、見出し行の進捗 `15%`、タスク「調査」の追加列進捗 `25%`、未割当、期限超過、マイルストン超過、説明の印、ノートボタン、ステータス札、階層の縦線を見ます。カテゴリの進捗を null にしたときは、同じ準備で先に `60%` が出ていることを見てから消え、グループの `40%` は残ることを見ます。タスク「実装」に TODO があるときは件数 `1/2` を見、「調査」には件数が出ないことを見ます。カテゴリ「設計」は展開時に三角 `▼` を見たあと、折りたたみにすると三角 `▶` とボタンラベル `設計 を展開` を見ます。タスク「実装」をクリックすると `onSelectTask` が実装の id と修飾キー false で呼ばれ、同じ行の握りでは呼ばれないことを見ます。カテゴリ「設計」をダブルクリックすると `onHierarchyDoubleClick` が `category` と設計の id で呼ばれ、タスク「実装」のダブルクリックでは呼ばれないことを見ます。

`Sidebar.chrome.dom.test.tsx` も同じ補助とホスト経由で描画し、行高 `40` の仮想化、`scrollY` 120 のあと先頭行が消えること、切れた名前の `title`、一覧の上でのホイール（`deltaY` 48）が `onWheelRows` を呼び、一覧の外のホイールでは呼ばないこと、幅のキー操作と倍率 2 のドラッグ、握りを 4px 動かしたゴーストの `top` `84px` と高さ `40px` を見ます。`scrollY` 84 のときは行レイヤが `translateY(-84px)` になることを見ます。

## 機能外に残す試験

左一覧だけを含むわけではない試験は、引き続き機能外に置きます。代表例は次のとおりです。

- `src/components/searchErrorKeys.dom.test.tsx` — 画面操作の DOM 試験
- `src/app/App.dom.test.tsx` — アプリ横断の DOM 試験
- `src/components/settingsHierarchyDiff.dom.test.tsx` — 設定と階層の DOM 試験
- 吹き出しの feature-tests（`src/features/speech-bubble/feature-tests/`）

## 主 FT・spec-units・ft-map

### 主 FT

主 FT は `src/features/sidebar/feature-tests/` 直下にはありません。仕様単位カタログの正本は [spec-units.json](spec-units.json)（`src/features/sidebar/docs/spec-units.json`、18 単位）です。主 FT がある単位は 18 です。試験コードの `// spec:` 行が、その主 FT がどの仕様単位を証明するかの正本です。対応の検査は `npm run check:feature-ft-map`（左一覧を含む全カタログ機能）です。`ft-map.md` は `npm run generate:feature-ft-map` で生成する軽い参照表であり、手で直しません。検査前に生成物が古いときは同コマンドで再生成します。

`feature-tests/` の外でも主 FT として走査する試験は次の 6 ファイルです。`src/features/sidebar/components/Sidebar.dom.test.tsx`、`src/features/sidebar/components/Sidebar.chrome.dom.test.tsx`、`src/features/sidebar/hooks/useSidebarWidthResize.dom.test.tsx`、`src/features/sidebar/hooks/useSidebarWheel.dom.test.tsx`、`src/features/sidebar/model/visibleRows.test.ts`、`src/features/sidebar/model/columnChars.test.ts`。これらの `// spec:` も対応の正本に含みます。

### 回帰ピン

`feature-tests/regression/` は無い（回帰試験 0 本）です。回帰試験は主 FT ではありません。`// spec:` は主 FT 用であり、`feature-tests/regression/` には書きません。

試験を足すときは、層の置き場は [architecture.md](architecture.md) に従います。[test-spec.md](../../../../docs/test-spec.md) の自動テスト一覧へは書かず、各試験の直前に `// feature: <機能ID>` を置きます（複数 ID はカンマ区切り。`// spec:` とは別行。ID は [external-spec.md](../../../../docs/external-spec.md) の機能 ID）。Vitest では `it` / `test` / `it.each` / `test.each` の直前です。

`src/features/sidebar/` 配下の試験は [test-spec.md](../../../../docs/test-spec.md) の自動テスト一覧へ書かず、直前に `// feature: <機能ID>` を置きます。Node 試験（`*.test.ts`）も同じ扱いです。
# 操作仕様のテストと実装順

吹き出し操作をマウントしたアプリでどう検証するか、および既存実装を規則に揃える PR の進め方を読む文書である。部位の定義は [hit-regions.md](hit-regions.md) を参照する。主 FT・回帰ピン・ガードと、そのほかの試験の置き場は次の節に書く。単体試験ファイルは、同じ basename の本番ファイルと 1 対 1 で並べる（`foo.ts` と `foo.test.ts`）。

## 試験の置き場

### 主 FT

主 FT は `src/features/speech-bubble/feature-tests/` 直下に置く。部品マウントの `*.chrome.test.tsx` も主 FT として `feature-tests/` 直下に置く（`SidebarBubbles.chrome.test.tsx` は部品マウントのまま `feature-tests/` にある）。仕様単位カタログの正本は [spec-units.json](spec-units.json) である。試験コードの `// spec:` 行が、その主 FT がどの仕様単位を証明するかの正本である。対応の検査は `npm run check:speech-bubble-ft-map` である。`ft-map.md` は上記から `npm run generate:speech-bubble-ft-map` で生成する軽い参照表であり、手で直さない。検査前に生成物が古いときは同コマンドで再生成する。[spec-units.json](spec-units.json) の各単位の「5か所要否」（`fivePlaces`）は、`required`（5か所すべての主 FT が要る）か `n/a` のみである。生成 [ft-map.md](ft-map.md) の定量表には `5か所要否が required の件数` のみ載る（単位ごとの列は載せない）。5か所で同じ操作を証明する重複は、`SpeechBubbleInteraction.dom.test.tsx` や `SpeechBubbleHostConsolidate.dom.test.tsx` などの it.each にまとめ、[../test/ftMatrixCases.ts](../test/ftMatrixCases.ts) の `ftMatrixCases` で包む。既定の `npm test` では `sidebar` と `bar` だけ実行し、場所以外の軸はすべて実行する。5か所すべては `FULL_FT_MATRIX=1`（`npm run test:ft-full`）で実行する。静的 ft-map 検査は表全体を読む。いずれもこの節どおり `feature-tests/` 直下に置く。

機能外でも主 FT として走査する試験は次の 10 ファイルである。`src/features/export/model/exportHtml.test.ts`、`src/features/export/model/exportExcel.test.ts`、`src/features/explain/model/explainOverlayLayout.test.ts`、`src/features/commands/model/appKeyboard.test.ts`、`src/features/filter/hooks/useScheduleFilters.explainBubbleCollapse.test.ts`、`src/features/speech-bubble/model/chartBubbleRetarget.test.ts`、`src/features/speech-bubble/model/chartMilestoneBubbleLayout.test.ts`、`src/features/speech-bubble/model/speechBubbleContextMenu.test.ts`、`src/features/speech-bubble/model/speechBubbleVisibility.test.ts`、`src/app/sidebarBubbleExplanationChrome.dom.test.tsx`。これらの `// spec:` も対応の正本に含む。

### 回帰ピン

回帰ピン用の試験ファイルは `src/features/speech-bubble/feature-tests/regression/` に置く。検査は `regression/` の入れ子も走査する。回帰試験は主 FT ではない。`// spec:` は主 FT 用であり、`feature-tests/regression/` には書かない。回帰ピン候補の単位 ID は [spec-units.json](spec-units.json) の `pinCandidate` と、生成 [ft-map.md](ft-map.md) の見出し `## 回帰ピン候補` で確認できる。定量表の回帰ピン候補の件数と一致する（いま 11）。`feature-tests/regression/` のファイルごとの試験本数は生成 `ft-map.md` の見出し `## 回帰試験` にあり（試験名は載せない）。試験本数は定量表の `feature-tests/regression/` の試験本数と一致する（いま 36）。単位 ID の 11 件と試験本数は別に数える。候補は主 FT 件数に入れない。

### ガード

構造ガードのうち、TypeScript の検査は ESLint が見る。チャート吹き出しの配置本番（`bubbleLayout.ts`、`chart*BubbleLayout.ts`、`ChartBarBubbles.tsx`、`ChartLinkBubbles.tsx`、`ChartMilestoneBubbles.tsx`、`chartBubbleRetarget.ts`）には `chart-space/no-scroll-x-math-outside-helper`、`chart-space/no-scroll-y-math-outside-helper`、`chart-space/no-px-per-day-date-math` が掛かる。`chart-space/no-scroll-y-math-outside-helper` は、配置本番で `scrollY` を許可した形以外に使えない。許可するのは、縦変換（`contentYToViewportY` / `viewportYToContentY`）への直接の引数、引数・プロパティ・JSX 属性としての受け渡し、関数の引数宣言と型、React hook の依存配列、および `scrollY ??` 数値リテラルを同じ受け渡し先へ渡す形である。`speech-bubble/no-scroll-x-math-outside-helper` は `App.tsx` に残る。`speech-bubble/no-snap-kind-branch` と `speech-bubble/no-fill-on-body` も残る。chart-space の他ルールは吹き出しフォルダ全体には掛けていない。移行済みの吹き出し本番（`chartBarBubbleLayout.ts`、`ChartBubbleRetargetChrome.tsx`、`hooks/useChartBubbleRetargetDrag.ts`、`hooks/useSidebarBubbleRetarget.ts`）には `chart-space/no-chart-get-bounding-client-rect` が掛かる。`App.tsx` には掛けない。CSS の構造ガード試験は `src/features/speech-bubble/guards/` に置く。いまあるファイルは `speechBubbleFill.guard.test.ts` と `speechBubbleCollapseClearance.guard.test.ts` である。

### そのほか（移さない）

吹き出し非表示と説明・保存・MCP の試験は共有フック側に残る。単体試験は本番ファイルの隣に置く。編集要求の開閉は `hooks/useSpeechBubbleEditRequests.test.ts`、作成・本文・移動・付け替え・幅・見た目・削除は `hooks/useSpeechBubbleMutations.test.ts` にあります。試験ハーネスは `test/` に置く。診断の長い移動試験は `hooks/useSpeechBubblePointerTrace.test.tsx` に残る。`components/SidebarBubbles.discard.test.tsx` は `components/` に残る。

## テスト

仕様の根拠にするテストは、マウントしたアプリで、棒、菱形、繋がり線、左一覧を操作します。純粋な関数のテストだけを、チェックリストや test-spec の根拠にしません。`fireEvent.click` では、離したときの選択を証明しません。選択のテストは、部位の要素へ `pointerdown` を送り、同じ要素へ `pointermove` と `pointerup` を `bubbles: true` で送ります。`document` や `window` だけへは送りません。`contextmenu` は、ボタン 0 以外で選ばれないことを見るテストには送りません。期待値は整数の px か、半分の px なら小数リテラルで、`toBeCloseTo` は使いません。幅が奇数で位置が半分の px になるとき（例: マイルストン吹き出しの箱の left が `149.5`、標準の尾の `stroke-width` が `1.5`）は、丸めずにその字のまま書きます。文書に書くテスト名は、`it` の文字列と一字違わず同じにします。試験を足すときは、[test-spec.md](../../../../docs/test-spec.md) の自動テスト一覧へは書かず、`it` / `test` / `it.each` / `test.each` の直前に `// feature: <機能ID>` を置きます（複数 ID はカンマ区切り。`// spec:` とは別行。ID は [external-spec.md](../../../../docs/external-spec.md) の機能 ID）。外かどうかの判定は押したボタンを見ません。テストは左ボタンと左以外のボタンの両方で、`pointerdown` の直後は選択が残り、`pointerup` で外れるか残るかを確かめます。送り先は、そのクラスだけを持つ要素を `document.body` に置いたものです。画面上の部位へ送ると、付け替えの開始が伝播を止め、外の判定を通りません。選択がボタン 0 だけに付くことは、マウントした部位へボタン 0 とボタン 2 の `pointer` だけを送って確かめます。押した後の動作はボタンで変わります。たとえば④の右クリックはメニューを出すだけで、左クリックの畳む／展開はしません。クリック、ダブルクリック、右クリックの操作テストは、`src/test-support/appDomMount.tsx` の `realDoubleClick` と `realContextMenu` を使い、`dblclick` や `contextmenu` だけは送らない。

移動のテストは、マウントしたアプリの部位へ、ボタンを付けた `pointerdown` と `pointermove` と `pointerup` を、その部位の要素へ `bubbles: true` で送る。`window` や `document` だけへ送って位置が変わっても、移動の根拠にしない。②は `.sidebar-bubble-body`、③は `.sidebar-bubble-text`、①の箱の縁は子ではない `.sidebar-bubble` 自身へ送る。ボタン 0 とボタン 2 の両方を書き、ボタン 2 では選択の配列が空のまま、dx と dy と left と top が変わらないことを確かめる。期待する left と top は `149.5px` や `152.5px` や `-17px` のように文字列のまま比べ、`toBeCloseTo` と四捨五入は使わない。保存した dx と dy は整数のリテラルで、動かす前と離したあとで書く。

幅を変えるテストは、マウントしたアプリの辺か角へ、ボタンを付けた `pointerdown` と `pointermove` と `pointerup` を、その要素へ `bubbles: true` で送る。`window` や `document` だけへ送らない。ボタン 0 とボタン 2 の両方を書く。期待する left は `12px` や `13px` のように文字列のまま比べ、`toBeCloseTo` と四捨五入は使わない。保存した width と dx と dy は整数のリテラルで、動かす前と離したあとで書く。

部品マウントの chrome 試験で、付け替え開始時に chart-space の非ゼロ原点を具体値で見る試験は次の 4 本である。`chartMilestoneRetarget_stageRectsPresentBeforeRetargetStart`、`chartBarRetarget_stageRectsPresentBeforeRetargetStart`、`chartPredecessorRetarget_stageRectsPresentBeforeRetargetStart`、`chartConnectionRetarget_stageRectsPresentBeforeRetargetStart`。

## 実装順

既存の処理がこの規則と違う箇所は、その操作を受け持つ PR が 4 箇所まとめて直します。別の修正で、箇所ごとの特例を足しません。未使用の export を残しません。
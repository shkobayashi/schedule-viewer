# 吹き出し機能（`src/features/speech-bubble/`）

吹き出しに触れる実装と、その単体試験・詳細文書は、このディレクトリに閉じる。画面の組み立てや共有モデルとの接続は外に残るが、部品の中身はここから直す。

## 層と依存

model・hooks・components・operations・test・docs の分担と依存の向きは [docs/architecture.md](docs/architecture.md) を正とする。本機能の `model/` は `hooks/`・`components/`・`operations/` を import しない。アプリ全体の層と import の向きは根の [AGENTS.md](../../../AGENTS.md) 原則 3 と [eslint.config.js](../../../eslint.config.js) に従う。

## 不変条件

1. **判定は model の関数だけ** — 移動・クリック・編集確定・メニュー・選択など、意味の分岐は `model/` の decision 関数に一度だけ書く。層とホストは戻り値を実行するだけである。
2. **同じ操作は入口が違っても同じ意味** — 左一覧、棒・菱形・繋がりのチャート、共通層は、部位を `target` で再判定しない（5 か所で同じ操作）。
3. **診断は開発ビルドだけ** — 診断用ビルド条件と手動スクショ用 `manual-screenshot` 以外では、診断モジュールを成果物に入れない。

## 外に残る接点

次の種類の接続は機能ディレクトリの外にある。吹き出しの振る舞いを変えたら、同じ変更で接続側も読む。

- 画面へのマウントと全体ジェスチャ
- スケジュール JSON の検証（吹き出しフィールド）
- HTML・Excel 書き出し
- 差分表示
- MCP と画面情報（選択中吹き出しのペイロードなど）
- 診断の本番除外（本番ビルドと配布物から診断を外す仕組み。詳細は [docs/pointer-trace.md](docs/pointer-trace.md)）

## import 境界

外から import してよいファイルの正は [eslint.config.js](../../../eslint.config.js) の境界設定である。本 AGENTS.md に公開入口の手書き一覧は置かない。`src/features/speech-bubble/index.ts` のようなバレルも作らない。

## 詳細文書（いつ読むか）

話題ごとに `docs/` を開く。表に無い置き場所の判断が要るときだけ、あわせて [docs/architecture.md](docs/architecture.md) を読む。

| 文書 | いつ読むか |
| --- | --- |
| [docs/architecture.md](docs/architecture.md) | どの層に置くか、ホストと共通部品の分担 |
| [docs/hit-regions.md](docs/hit-regions.md) | 当たり領域と操作状態 |
| [docs/selection.md](docs/selection.md) | 選択と複数選択 |
| [docs/click-and-edit.md](docs/click-and-edit.md) | クリック、ダブルクリック、トリプルクリック、編集開始 |
| [docs/edit-session.md](docs/edit-session.md) | 編集中の確定、空文、フォーカス |
| [docs/drag-and-keys.md](docs/drag-and-keys.md) | ドラッグ、幅、キー、ドラッグ中 Esc |
| [docs/collapse-and-menu.md](docs/collapse-and-menu.md) | 畳みと右クリック |
| [docs/text-selection.md](docs/text-selection.md) | 入力欄以外の文字反転 |
| [docs/ft-map.md](docs/ft-map.md) | 仕様単位と主 FT の対応の自動生成サマリ（目次）。仕様単位カタログの正本は [docs/spec-units.json](docs/spec-units.json) |
| [docs/testing.md](docs/testing.md) | 操作仕様のテスト手順、主 FT・回帰ピン・ガードの置き場 |
| [docs/snap.md](docs/snap.md) | スナップ錨、付け替え、吹き出しを追加 |
| [docs/pointer-trace.md](docs/pointer-trace.md) | ポインター診断 |

## 試験の置き場

吹き出し非表示と説明・保存・MCP の試験は共有フック側に残る。単体試験は触った本番ファイルの隣に置く。単体試験ファイルは、同じ basename の本番ファイルと 1 対 1 で並べる（`foo.ts` と `foo.test.ts`）。試験ハーネスは `test/` に置く。診断の長い移動試験は `hooks/useSpeechBubblePointerTrace.test.tsx` に残る。`components/SidebarBubbles.discard.test.tsx` は `components/` に残る。操作仕様を根拠にする試験は [docs/testing.md](docs/testing.md) に従う。

主 FT は `src/features/speech-bubble/feature-tests/` 直下に置く。部品マウントの `*.chrome.test.tsx` も主 FT として `feature-tests/` 直下に置く（`SidebarBubbles.chrome.test.tsx` は部品マウントのまま `feature-tests/` にある）。仕様単位カタログの正本は [spec-units.json](docs/spec-units.json) である。試験コードの `// spec:` 行が、その主 FT がどの仕様単位を証明するかの正本である。対応の検査は `npm run check:speech-bubble-ft-map` である。`ft-map.md` は上記から `npm run generate:speech-bubble-ft-map` で生成する軽い参照表であり、手で直さない。検査前に生成物が古いときは同コマンドで再生成する。[spec-units.json](docs/spec-units.json) の各単位の「5か所要否」（`fivePlaces`）は、`required`（5か所すべての主 FT が要る）か `n/a` のみである。生成 [ft-map.md](docs/ft-map.md) の定量表には `5か所要否が required の件数` のみ載る（単位ごとの列は載せない）。5か所で同じ操作を証明する重複は、`SpeechBubbleInteraction.dom.test.tsx` や `SpeechBubbleHostConsolidate.dom.test.tsx` などの it.each にまとめ、[ftMatrixCases.ts](test/ftMatrixCases.ts) の `ftMatrixCases` で包む。既定の `npm test` では `sidebar` と `bar` だけ実行し、場所以外の軸はすべて実行する。5か所すべては `FULL_FT_MATRIX=1`（`npm run test:ft-full`）で実行する。静的 ft-map 検査は表全体を読む。いずれもこの節どおり `feature-tests/` 直下に置く。

機能外でも主 FT として走査する試験は次の 9 ファイルである。`src/model/exportHtml.test.ts`、`src/model/exportExcel.test.ts`、`src/model/explainOverlayLayout.test.ts`、`src/hooks/appKeyboard.test.ts`、`src/hooks/schedule/useScheduleFilters.explainBubbleCollapse.test.ts`、`src/features/speech-bubble/model/chartBubbleRetarget.test.ts`、`src/features/speech-bubble/model/chartMilestoneBubbleLayout.test.ts`、`src/features/speech-bubble/model/speechBubbleContextMenu.test.ts`、`src/features/speech-bubble/model/speechBubbleVisibility.test.ts`。これらの `// spec:` も対応の正本に含む。

回帰ピン用の試験は `src/features/speech-bubble/feature-tests/regression/` に置く。回帰試験は主 FT ではない。`// spec:` は主 FT 用であり、`feature-tests/regression/` には書かない。回帰ピン候補の単位 ID は [spec-units.json](docs/spec-units.json) の `pinCandidate` と、生成 [ft-map.md](docs/ft-map.md) の見出し `## 回帰ピン候補` で確認できる。定量表の回帰ピン候補の件数と一致する（いま 11）。`feature-tests/regression/` のファイルごとの試験本数は生成 `ft-map.md` の見出し `## 回帰試験` にあり（試験名は載せない）。試験本数は定量表の `feature-tests/regression/` の試験本数と一致する（いま 36）。単位 ID の 11 件と試験本数は別に数える。候補は主 FT 件数に入れない。

構造ガードのうち、TypeScript の検査は ESLint が見る。チャート吹き出しの配置本番（`bubbleLayout.ts`、`chart*BubbleLayout.ts`、`ChartBarBubbles.tsx`、`ChartLinkBubbles.tsx`、`ChartMilestoneBubbles.tsx`、`chartBubbleRetarget.ts`）には `chart-space/no-scroll-x-math-outside-helper`、`chart-space/no-scroll-y-math-outside-helper`、`chart-space/no-px-per-day-date-math` が掛かる。`chart-space/no-scroll-y-math-outside-helper` は、配置本番で `scrollY` を許可した形以外に使えない。許可するのは、縦変換（`contentYToViewportY` / `viewportYToContentY`）への直接の引数、引数・プロパティ・JSX 属性としての受け渡し、関数の引数宣言と型、React hook の依存配列、および `scrollY ??` 数値リテラルを同じ受け渡し先へ渡す形である。`speech-bubble/no-scroll-x-math-outside-helper` は `App.tsx` に残る。`speech-bubble/no-snap-kind-branch` と `speech-bubble/no-fill-on-body` も残る。chart-space の他ルールは吹き出しフォルダ全体には掛けていない。CSS の構造ガード試験は `src/features/speech-bubble/guards/` に置く。いまあるファイルは `speechBubbleFill.guard.test.ts` と `speechBubbleCollapseClearance.guard.test.ts` である。

## ファイル索引

対象は、このディレクトリの本番 `.ts` / `.tsx` と `test/` の補助ファイルである。`*.test.ts`、`*.test.tsx`、`*.dom.test.tsx`、`*.chrome.test.tsx`、`*.guard.test.ts` と `docs/*.md` は含めない。各対象ファイルの先頭に `// 責務: ` で始まる日本語1文を置く。表はそこから自動生成する。手で直さない。更新は `npm run generate:feature-file-index`。検査は `npm run check:agent-docs` に含まれる。

<!-- feature-file-index:start -->
| ファイル | 責務 |
| --- | --- |
| [components/ChartBarBubbles.tsx](components/ChartBarBubbles.tsx) | 棒チャート上の吹き出しについて、表示座標の錨を受け取り棒専用の位置計算とデータを共通層へ渡す。 |
| [components/ChartBubbleRetargetChrome.tsx](components/ChartBubbleRetargetChrome.tsx) | 尾の付け替え当たりと候補を描き、ドラッグして離した位置で付け替えを確定する。 |
| [components/ChartLinkBubbles.tsx](components/ChartLinkBubbles.tsx) | 前後線と繋がり線の吹き出しについて、表示座標の錨を受け取り線専用の位置計算とデータを共通層へ渡す。 |
| [components/ChartMilestoneBubbles.tsx](components/ChartMilestoneBubbles.tsx) | マイルストン菱形の吹き出しについて、横位置を ChartSpace の dateToViewportX から取り、菱形専用の位置計算とデータを共通層へ渡す。 |
| [components/chartSpeechBubbleHostProps.tsx](components/chartSpeechBubbleHostProps.tsx) | 棒・菱形・繋がりのホストが共通で使う操作 props を層へ渡す。 |
| [components/SidebarBubbles.tsx](components/SidebarBubbles.tsx) | 左一覧の吹き出しの並び、位置、削除、自動選択、破棄、ホイール、Enter を受け持つ。 |
| [components/SidebarChartBarRetargetOverlay.tsx](components/SidebarChartBarRetargetOverlay.tsx) | 左一覧から棒へ付け替えるときの候補表示を重ねる。 |
| [components/SpeechBubbleBox.tsx](components/SpeechBubbleBox.tsx) | 吹き出し1つの本文、畳み、装飾、辺と角の当たりを描く。 |
| [components/SpeechBubbleLayer.tsx](components/SpeechBubbleLayer.tsx) | チャート上の吹き出し層として、選択・移動・編集の共通操作をまとめる。 |
| [components/SpeechBubblePaintedBoxes.tsx](components/SpeechBubblePaintedBoxes.tsx) | 計算済みの配置から、箱と本文をまとめて描く。 |
| [components/SpeechBubblePointerTraceSettings.tsx](components/SpeechBubblePointerTraceSettings.tsx) | 開発用のポインター診断について、記録の切り替えと保存とコピーを出す。 |
| [components/SpeechBubbleTails.tsx](components/SpeechBubbleTails.tsx) | 吹き出しの尾の線を描く。 |
| [hooks/useSidebarBubbleRetarget.ts](hooks/useSidebarBubbleRetarget.ts) | 左一覧の付け替えドラッグの開始、吸着、確定、取り消しを扱う。 |
| [hooks/useSpeechBubbleBoxInteraction.ts](hooks/useSpeechBubbleBoxInteraction.ts) | 箱の移動、幅変更、押下時の選択記録、ウィンドウの pointer を扱う。 |
| [hooks/useSpeechBubbleDragEscape.ts](hooks/useSpeechBubbleDragEscape.ts) | ドラッグ中の Esc で、押下時点の選択へ戻す。 |
| [hooks/useSpeechBubbleDragInteractionLock.ts](hooks/useSpeechBubbleDragInteractionLock.ts) | ドラッグ中に、対象以外のポインター操作を止める。 |
| [hooks/useSpeechBubblePointer.ts](hooks/useSpeechBubblePointer.ts) | 吹き出し選択中に、外側で離したら選択を外す。 |
| [hooks/useSpeechBubblePointerTrace.ts](hooks/useSpeechBubblePointerTrace.ts) | 開発用に、吹き出し上のポインター軌跡を記録する。 |
| [hooks/useSpeechBubbleSelectionGesture.ts](hooks/useSpeechBubbleSelectionGesture.ts) | 部位へのポインター操作から、吹き出しの選択ジェスチャを決める。 |
| [hooks/useSpeechBubbleTextEdit.ts](hooks/useSpeechBubbleTextEdit.ts) | 吹き出し本文の編集開始、確定、空文、フォーカスを扱う。 |
| [model/baselineDiffsBubbles.ts](model/baselineDiffsBubbles.ts) | 基準スケジュールとの吹き出し差分を分類し、表示用にまとめる。 |
| [model/bubbleAttach.ts](model/bubbleAttach.ts) | 吹き出しの付け位置（辺と比率）を読み書きし、既定値へ揃える。 |
| [model/bubbleGraph.ts](model/bubbleGraph.ts) | 吹き出しの親子関係を辿り、付け替えや循環を判定する。 |
| [model/bubbleLayout.ts](model/bubbleLayout.ts) | 行やチャート上の吹き出し位置、当たり、スナップの共通計算をする。 |
| [model/bubbleLinkTarget.ts](model/bubbleLinkTarget.ts) | 前後関係と繋がりの線に、吹き出しを付けられるかを判定する。 |
| [model/bubbles.ts](model/bubbles.ts) | 吹き出し文書の正規化、複製、更新、既定値を扱う。 |
| [model/bubbleScheduleDiff.ts](model/bubbleScheduleDiff.ts) | 画面とファイルの吹き出し差分行を作る。 |
| [model/bubbleSnapAnchor.ts](model/bubbleSnapAnchor.ts) | 付け替え先の候補から、最も近いスナップ錨を選ぶ。 |
| [model/chartBarBubbleLayout.ts](model/chartBarBubbleLayout.ts) | 棒に付く吹き出しの配置、追加位置、スナップ候補を計算する。 |
| [model/chartBubbleRetarget.ts](model/chartBubbleRetarget.ts) | チャート上の付け替え候補と、ドラッグ中の吸着位置を決める。 |
| [model/chartBubbleViewport.ts](model/chartBubbleViewport.ts) | chart-space の横変換を呼ぶ皮。 |
| [model/chartLinkBubbleLayout.ts](model/chartLinkBubbleLayout.ts) | 前後線と繋がり線に付く吹き出しの配置とスナップ候補を計算する。 |
| [model/chartMilestoneBubbleLayout.ts](model/chartMilestoneBubbleLayout.ts) | マイルストンに付く吹き出しの配置とスナップ候補を計算する。 |
| [model/exportSpeechBubble.ts](model/exportSpeechBubble.ts) | HTML・SVG・Excel 書き出し用に、吹き出しの図形と文字を組み立てる。 |
| [model/speechBubbleAppearance.ts](model/speechBubbleAppearance.ts) | 吹き出しの文字サイズ、色、枠の見た目の値を返す。 |
| [model/speechBubbleBorderWidth.ts](model/speechBubbleBorderWidth.ts) | 吹き出し枠の太さ段階を、描画用のピクセル幅へ変換する。 |
| [model/speechBubbleClick.ts](model/speechBubbleClick.ts) | クリック回数に応じて、選択・編集開始・文字範囲のどれにするかを決める。 |
| [model/speechBubbleCollapseToggle.ts](model/speechBubbleCollapseToggle.ts) | 畳む操作と展開操作のどちらを行うかを決める。 |
| [model/speechBubbleContextMenu.ts](model/speechBubbleContextMenu.ts) | 右クリックでメニューを出すか、編集中の確定にするかを決める。 |
| [model/speechBubbleEditPress.ts](model/speechBubbleEditPress.ts) | 編集中の押下が、確定・継続・無視のどれかを決める。 |
| [model/speechBubbleGesture.ts](model/speechBubbleGesture.ts) | 当たり部位、移動開始、幅変更、ドラッグ状態など、ポインター操作の意味を決める。 |
| [model/speechBubblePointerDown.ts](model/speechBubblePointerDown.ts) | 押した瞬間に、選択・移動準備・幅変更のどれを始めるかを決める。 |
| [model/speechBubblePointerTrace.ts](model/speechBubblePointerTrace.ts) | 開発用ポインター診断の記録内容と、有効・無効の状態を持つ。 |
| [model/speechBubblePointerTraceExport.ts](model/speechBubblePointerTraceExport.ts) | 吹き出しのポインター診断を JSON として保存またはコピーする。 |
| [model/speechBubbleRemoval.ts](model/speechBubbleRemoval.ts) | 行・棒・吹き出しの削除に合わせて、対象とその子孫の吹き出しを外す。 |
| [model/speechBubbleScreen.ts](model/speechBubbleScreen.ts) | MCP の行種別と行名、パレットの追加先、画面上の表示順を返す。 |
| [model/speechBubbleSelection.ts](model/speechBubbleSelection.ts) | 修飾キーと選択状態から、単一選択・追加選択・操作可否を決める。 |
| [model/speechBubbleValidate.ts](model/speechBubbleValidate.ts) | 吹き出し文書の検証と、検証用の id、削除で消える行の id を集める。 |
| [model/speechBubbleVisibility.ts](model/speechBubbleVisibility.ts) | いま画面に出ている吹き出しと、書き出し対象の吹き出しを選ぶ。 |
| [operations/speechBubbleAddMenu.ts](operations/speechBubbleAddMenu.ts) | 右クリックメニューの「吹き出しを追加」項目を組み立てる。 |
| [test/chartBarBubblesAppHarness.ts](test/chartBarBubblesAppHarness.ts) | 棒吹き出しのアプリ試験用に、マウントと操作の補助を置く。 |
| [test/chartLinkBubblesAppHarness.ts](test/chartLinkBubblesAppHarness.ts) | 線の吹き出しのアプリ試験用に、マウントと操作の補助を置く。 |
| [test/chartMilestoneBubblesAppHarness.ts](test/chartMilestoneBubblesAppHarness.ts) | マイルストン吹き出しのアプリ試験用に、マウントと操作の補助を置く。 |
| [test/expectExpandedBubbleBorderWidths.ts](test/expectExpandedBubbleBorderWidths.ts) | 展開中の吹き出し枠の太さを、試験で同じ見方で確かめる。 |
| [test/ftMatrixCases.ts](test/ftMatrixCases.ts) | 主 FT の it.each 表を、既定では sidebar と bar だけに絞り、FULL_FT_MATRIX=1 で全5か所に戻す。 |
<!-- feature-file-index:end -->

## 作業の進め方

1. 変更の種類に合わせ、詳細文書の表の `docs/*.md` を必要な分だけ開く。
2. 判定を足すなら `model/` に関数を足し、各ホストへ同じ戻りの実行を配る。
3. 外の接点を変えたら、接続側を同じ変更で読み直す。
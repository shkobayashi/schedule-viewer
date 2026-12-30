# 機能の置き場と試験の層

## 0. 目的と読み方

本稿は、`src/features/<feature>/` へ既存機能を移すとき、または新規機能の置き場を設計するときだけ読む。**普段の不具合修正では読まない。** 触る機能に必要な節だけを開く。

層の向き、import の許可関係、共有 `src/model/` との接続の詳細は [internal-spec.md](internal-spec.md) の「コードの境界」を正とする。本稿は機能ディレクトリ内の本番・試験・文書の分担と、仕様と試験の対応の原則に絞る。

原則は可能な限り [eslint.config.js](../eslint.config.js) と `npm run` の check スクリプトで構造的に守る。人が毎回読み直すだけにしない。

## 1. 機能ごとの置き場

各機能の本番コード、単体試験（UT）、機能試験（FT）、機能向け文書は **`src/features/<feature>/` にまとめる。** 入口はそのディレクトリ直下の `AGENTS.md` であり、話題ごとの詳細は `docs/` に置く。

機能を `src/features/<feature>/` へ移すとき、次の種類は機能ディレクトリの外に置く。共有の文書型は [src/model/types.ts](../src/model/types.ts)。スケジュールの検証とマイグレーション。複数機能が使うチャート横断の幾何。エクスポートのオーケストレータ（`exportHtml.ts`、`exportExcel.ts`）。共有の操作 ID とメニュー。画面組み立てのホスト（`App.tsx`、`Timeline.tsx` など）。

共有の `src/model/` は、機能の公開 model/ モジュールを import してよい。層の正の一覧は [internal-spec.md](internal-spec.md) の「コードの境界」のとおりである。一つの機能が別機能を import するときは、相手の公開 model/ のみとする。`hooks/` や `components/` の機能をまたぐ import は禁止する。

**公開境界（外から import してよいモジュール）の正本は [eslint.config.js](../eslint.config.js) である。** 許可リストは、すでに機能外のコードが import しているモジュールから組み立て、[eslint.config.js](../eslint.config.js) に書く。手書きの export 一覧やバレル `index.ts` は置かない。機能外との接点は、機能 `AGENTS.md` に種類だけ列挙する（パスやファイル名の網羅表は本稿では書かない）。

機能を追加するとき、層 lint の glob は **`src/features/<feature>/` の `model/`・`hooks/`・`operations/`** を対象に一般化済みである（[eslint.config.js](../eslint.config.js)）。`src/features/<feature>/` へ移した機能ごとに、機能 `model/` のカバレッジ閾値は [vitest.config.ts](../vitest.config.ts) の `coverage.thresholds` に同じ規則で設定する。

`src/features/<feature>/` へ移した機能の本番コードと UT は、そのディレクトリにある。入口は各機能の `AGENTS.md` である。

[docs/feature-notes/](feature-notes/) は、まだ `src/features/<feature>/` を持たない領域のメモと、タイムラインチャートや説明オーバーレイなど横断的な話題向けに残す。

ファイル数は適度にまとめ、過度な 1 ファイル集約は避ける。複数機能へ移行が進むまでは、機能をまたぐ共有抽象は後回しにする。

参照実装は [src/features/speech-bubble/AGENTS.md](../src/features/speech-bubble/AGENTS.md) と、その `docs/` 配下の話題文書である。機能の置き場と入口の型は、その参照実装を見る。複数場所の FT の書き方は本稿 §3.2 の原則に従う。吹き出し参照実装も §3.2 に従う。仕様単位カタログの `fivePlaces` は `required` か `n/a` のみとし、`required` は注釈付き主 FT で5か所（左一覧・棒・菱形・前後線・繋がり）を証明する。実行はローカルで、既定の部分実行と環境変数 `FULL_FT_MATRIX=1` による二段階である（手元の全行列は `npm run test:ft-full`）。

## 2. 先頭の責務1文

各本番ソースの先頭に **`// 責務: …` の 1 行**を置き、ファイルの役割の正本（SSOT）とする。1 文で要約できないファイルは、分割を検討するシグナルとみなす。

PR 1 で本番ファイルを移し、先頭の `// 責務:` 1 文と索引表を生成した直後に、索引表を見比べる。(a) 責務が重なるファイルや重複ロジックを抱えるファイルは統合する。(b) 1 文に複数の責務が並ぶ肥大ファイルはほどほどに分割する。まとめすぎと細分化しすぎの両方を避ける。機械的な `git mv` だけで PR 1 を終えない。タスク棒など、後続の機能移行でも同じ索引表の見比べを PR 1 の必須手順とする。

file-index は、各 `src/features/<feature>/` ディレクトリと `src/shared/chart-space/` をすべて走査する。各機能および `src/shared/chart-space/` には `AGENTS.md` と索引マーカーが要り、`AGENTS.md` が無い、またはマーカーが無いときは検査が失敗する（機能名のハードコード一覧にしない）。

`scripts/feature-file-index.mjs` は、走査した各機能と `src/shared/chart-space/` の `AGENTS.md` へファイル一覧を書き込む。ファイル一覧の機械生成は `npm run generate:feature-file-index`、責務コメントと索引の鮮度の検査は `npm run check:agent-docs` で行う。吹き出しの参照実装は [src/features/speech-bubble/AGENTS.md](../src/features/speech-bubble/AGENTS.md) にある。

## 3. 仕様の3層と試験の置き場

| 仕様の層 | 試験への写し |
| --- | --- |
| [external-spec.md](external-spec.md)（利用者向け挙動） | FT。将来は上位 E2E も（§3.3） |
| [internal-spec.md](internal-spec.md)（内部契約・純粋関数） | UT |
| 実装の都合・アルゴリズムの細部 | 試験にピン留めしない |

### 3.1 単体試験（UT）

UT は **関数の仕様の説明書**として、純粋関数や小さな単位の契約を生きた形で残す。外部仕様の FT から届きにくい境界値や想定外入力もここで扱う。

本番ファイルと **1 対 1 で並べる**（`foo.ts` と `foo.test.ts`）。DOM やアプリ chrome のマウントはしない。試験名は関数や振る舞いに基づき、PR 番号や課題番号を主語にしない。

### 3.2 機能試験（FT）

FT は **外部仕様に対するブラックボックス試験**であり、品質の主たるハーネスである。マウントしたアプリまたはコンポーネント上で、実際のイベント列を辿る。定性的・定量的なトレーサビリティの土台とする。実行は `npm test` に収まる速度を目標とする。理論上の細かい分岐は UT に残す。

FT は **`src/features/<feature>/feature-tests/`** に置く。

DOM 試験ファイルが対象機能と他機能を **混在** させている場合、最初の構造移動だけではそのファイルを機能外に残し、import パスだけ直すことがある。`feature-tests/` へ切り出す作業は、そのあとの FT 段階の仕事であり、最初の構造移動には含めない。

**複数場所・バリエーションの原則:** [external-spec.md](external-spec.md) が、同じ挙動を複数の場所やバリエーションにまたがって定義しているときは、執筆時点から **すべての場所・バリエーションを `it.each` で列挙する。** 内部実装が共通だからといって、代表 1 件に潰して書かない。

吹き出しの現行文書（機能 `AGENTS.md`、`docs/testing.md`、[spec-units.json](../src/features/speech-bubble/docs/spec-units.json)）では、5か所要否（`fivePlaces`）は **`required` か `n/a` のみ**である。`required` の単位には、sidebar・bar・milestone・predecessor・connection をカバーする注釈付き主 FT が要る。生成 [ft-map.md](../src/features/speech-bubble/docs/ft-map.md) の定量表は `required` の件数を載せる。

実行時間の制御には **二段階の実行トグル**（環境変数 `FULL_FT_MATRIX=1`）を使う。5か所向けの既存 `it.each` 表は [ftMatrixCases.ts](../src/features/speech-bubble/test/ftMatrixCases.ts) の `ftMatrixCases` で包む。既定の `npm test` では `sidebar` と `bar` の行と、場所以外の軸をすべて回す。`FULL_FT_MATRIX=1`（手元の入口は `npm run test:ft-full`）では5か所すべてを回す。静的な ft-map 検査は常に表全体を読む。夜間とリリース前向けの `.github/workflows` への接続は、**まだしていない。将来の PR で入れる。**

### 3.3 上位 E2E

機能横断のユースケース単位の E2E は、各機能の UT・FT で重複しない範囲に絞って将来置く。タイミングは機能の `src/features/` への展開が一段落したあと、[Issue #839](https://github.com/shkobayashi/schedule-viewer/issues/839) で追う。**上位 E2E 自体は、まだ実装していない。将来の PR（#839 以降の展開）で入れる。**

### 3.4 回帰ピン、構造の守り、lint

ごく稀な UI 不具合の再発防止用試験は、主 FT の仕様対応表の外として **`feature-tests/regression/`** に置き、Issue 番号で追う。関数レベルの稀なケースは 1 対 1 の UT に置く。

構造・コードスタイルのルールは、可能なら ESLint へ移す。吹き出しでは、TypeScript の構造ガードの一部を ESLint へ移した。チャート吹き出しの配置本番（`bubbleLayout.ts`、`chart*BubbleLayout.ts`、`ChartBarBubbles.tsx`、`ChartLinkBubbles.tsx`、`ChartMilestoneBubbles.tsx`、`chartBubbleRetarget.ts`）には `chart-space/no-scroll-x-math-outside-helper`、`chart-space/no-scroll-y-math-outside-helper`、`chart-space/no-px-per-day-date-math` が掛かる。`chart-space/no-scroll-y-math-outside-helper` は、配置本番で `scrollY` を許可した形以外に使えない。許可するのは、縦変換（`contentYToViewportY` / `viewportYToContentY`）への直接の引数、引数・プロパティ・JSX 属性としての受け渡し、関数の引数宣言と型、React hook の依存配列、および `scrollY ??` 数値リテラルを同じ受け渡し先へ渡す形である。`speech-bubble/no-scroll-x-math-outside-helper` は `App.tsx` に残る。`speech-bubble/no-snap-kind-branch` と `speech-bubble/no-fill-on-body` も残る。chart-space の他ルールは吹き出しフォルダ全体には掛けていない。移行済みの吹き出し本番（`chartBarBubbleLayout.ts`、`ChartBubbleRetargetChrome.tsx`、`hooks/useChartBubbleRetargetDrag.ts`、`hooks/useSidebarBubbleRetarget.ts`）には `chart-space/no-chart-get-bounding-client-rect` が掛かる。`App.tsx` には掛けない。CSS を読む構造ガード試験は `src/features/speech-bubble/guards/` に残す。

チャート座標の ESLint ガードの対象と規則の正本は [eslint.config.js](../eslint.config.js) である。フォルダ全体の複数ルールは、`src/shared/chart-space/` と、同ファイルがフォルダ全体を対象にした `src/features/<feature>/` に掛ける。`src/features/row/` と `src/features/sidebar/` には `chart-space/no-scroll-y-math-outside-helper` だけを掛ける。試験ファイルは対象外である。フォルダ全体ガードの対象では、`getBoundingClientRect` と `getAbsolutePosition` は呼び出しの形ではなく名前そのものを禁止し、数値リテラル 40 と 48 は足し算の相手や変数名ではなく値そのものを禁止する。名前と 40 / 48 を、呼び出しの形や変数名を問わず禁じるのは、うっかり直接書いた形を取りこぼさないためである。わざと包む回避は、このルールとレビューで止める。

チャート吹き出しの配置本番（`bubbleLayout.ts`、`chart*BubbleLayout.ts`、`ChartBarBubbles.tsx`、`ChartLinkBubbles.tsx`、`ChartMilestoneBubbles.tsx`、`chartBubbleRetarget.ts`）には、上記フォルダ全体ガードのうち `chart-space/no-scroll-x-math-outside-helper`、`chart-space/no-scroll-y-math-outside-helper`、`chart-space/no-px-per-day-date-math` が掛かる。`chart-space/no-scroll-y-math-outside-helper` は、配置本番で `scrollY` を許可した形以外に使えない。許可するのは、縦変換（`contentYToViewportY` / `viewportYToContentY`）への直接の引数、引数・プロパティ・JSX 属性としての受け渡し、関数の引数宣言と型、React hook の依存配列、および `scrollY ??` 数値リテラルを同じ受け渡し先へ渡す形である。`uiScale` 禁止と数値リテラル 40・48 禁止は掛けない。移行済みの吹き出し本番（`chartBarBubbleLayout.ts`、`ChartBubbleRetargetChrome.tsx`、`hooks/useChartBubbleRetargetDrag.ts`、`hooks/useSidebarBubbleRetarget.ts`）には `chart-space/no-chart-get-bounding-client-rect` が掛かる。`App.tsx` には掛けない。

### 3.5 置き場の要約

| 種類 | 置き場 |
| --- | --- |
| UT | 本番ファイルと同じディレクトリ、`*.test.ts`（1 対 1） |
| FT（主） | `src/features/<feature>/feature-tests/` |
| 回帰ピン | `src/features/<feature>/feature-tests/regression/` |
| 構造ガード | TypeScript は ESLint（`scripts/eslint-rules/speech-bubble/`）。CSS は `src/features/<feature>/guards/` |
| 試験ハーネス | `src/features/<feature>/test/` など機能配下 |
| 機能文書 | `src/features/<feature>/docs/`、入口は `AGENTS.md` |

## 4. 試験のまとめ方

冗長で壊れやすい試験を、理由なく温存しない。削除する前に、置き換え試験が **同一の初期状態と同一の確認対象**をカバーしていることを確認する。新規・変更した試験が本当に失敗するか、一時的に本番を戻す／check を壊すなどして確認する。check や試験名が主張する内容と、実際の assertion が一致していることを見る。

「出ない」「消える」を見る試験は、同じ準備のまま操作の前にそれが出ていること、または対となる操作で出ることを先に確かめる。Konva を jsdom で扱うときは `src/test/reactKonvaDomMock.tsx` の `createReactKonvaDomMock` を使い、受け取ったイベント処理を省かず DOM へ渡し、`listening={false}` では渡さない。

仕様 ID と試験の静的トレーサビリティ検査では、`it.each` 経由の間接参照をたどれるようにし、部分文字列だけの誤一致を避ける。

### 4.1 ミューテーションテストを回すとき

対象にするのは、座標・日付・寸法などの純粋な計算である。項の抜けや符号の違いが画面のずれになるが、単体試験だけでは気づきにくいもの、および複数の機能が使う shared 層の計算を含める。対象にしないのは、画面の組み立て、画面試験で確かめる振る舞い、実行の重い処理である。

対象フォルダの一覧の正本は Stryker の設定である。いまは `stryker.chart-space.config.mjs` を正本とし、`npm run test:mutation:chart-space` で回す。

対象フォルダを触った変更は、push の前にミューテーション（`npm run test:mutation:chart-space`）と表の分岐網羅（`npm run test:chart-space-table-coverage`）の両方を回す。対象フォルダを新しく足すときも回す。

合格は、生き残った改変が 0 件であること。試験では結果が変わらない等価改変だけ、Stryker の無効化に理由を書いて除外してよい。除外が、試験で殺せる改変まで隠してはならない。

消してよいのは、ミューテーションの対象（Stryker 設定の `mutate` に入っているソース）を確かめている単体試験で、どの改変も殺していないものに限る。対象外のもの（CSS ファイル・設定値・型・名前の一覧などを見張る guard 試験など、確かめている先がミューテーション対象にない試験）は、改変を殺さなくても消さない。`// spec:` がある試験、`docs/test-spec.md` や回帰表から参照されている試験、画面試験は、この基準では消さない。

ミューテーションは式の一部を消す・入れ替える改変しか作らず、項が足される誤りは見つけられない。そのため座標の計算とそれを画面に載せる部品の試験は、計算に入る値をすべて 0 でも 1 でもない互いに異なる値にした共通の入力から、出力の全項目を具体値で見る表形式にする。新しい変換や入力を足すときは、まずその表に行と入力を足す。

表は分岐（クランプなど）を 1 行ずつ通す。値は切り捨てや丸めで混入が吸収されないものにする。

分岐を通したかは人の目ではなく、`npm run test:chart-space-table-coverage` で測る。合格は、表だけで対象の branches を 100% 網羅していることとする。対象フォルダを触る変更は、push の前にミューテーション（`npm run test:mutation:chart-space`）とこのコマンドの両方を回す。表の分岐網羅の対象一覧の正本は `scripts/check-chart-space-table-coverage.mjs` である。型だけの `src/shared/chart-space/model/chartCoordinates.ts` は実行時の分岐が無いので対象から外す。

## 5. 仕様との対応（ft-map）

§2 と同様、先頭の責務 1 文と自動索引のパターンに合わせる。**仕様 ID の正本（SSOT）は試験コード内の `describe` やコメントに直接書く。** 原則として、仕様 ID の欠落と孤児試験の両方が無いことを全件検証する汎用 check スクリプトを置く。`npm run check:feature-ft-map` は、`src/features/<feature>/docs/spec-units.json` がある機能を順に検査する。汎用検査は、すべての機能カタログに載る ID の和集合に対し、`// spec:` に他カタログに無い ID があれば失敗する。機能別の `check:speech-bubble-ft-map` は吹き出しのカタログだけを未知 ID の判定に使う。

汎用の仕様単位カタログのキーは `id`、`featureId`、`summary`、`pinCandidate`、`pinNote`、`noMainFtReason`、`unitTestNotes` とする。吹き出しの `fivePlaces` のような機能固有キーは任意とし、使わない機能へコピーしない。

ft-map の生成・検査用 npm コマンドは、汎用名 `npm run generate:feature-ft-map` と `npm run check:feature-ft-map` を置き、吹き出し向けの `generate:speech-bubble-ft-map` / `check:speech-bubble-ft-map` はエイリアスとして残す（吹き出しだけを対象とする。汎用コマンドはカタログがある機能をすべて回す）。

構造移動だけ済んで `spec-units.json` や `ft-map.md` がまだ無い機能を、すでに ft-map があるかのように書かない。

`ft-map.md` は **仕様 ID → 主 FT（`file#testName`）** の照会と定量・回帰の件数要約とし、手で網羅表や非主試験の全パス列を維持しない。回帰試験は試験名を載せずファイル単位の本数のみとする。

本番または試験ファイルのパスを変える変更では、同じ PR で [docs/regression-tc.md](regression-tc.md) と [docs/regression-matrix.md](regression-matrix.md) の試験パスを直し、`npm run check:regression-coverage` が引き続き辿れるようにする。

吹き出しでは **実装済み** である。仕様単位カタログの SSOT は [src/features/speech-bubble/docs/spec-units.json](../src/features/speech-bubble/docs/spec-units.json)、主 FT と仕様単位の対応の SSOT は `src/features/speech-bubble/feature-tests/` 直下と、機能外でも主 FT として走査する次の 9 ファイル内の `// spec:` 注釈である。`src/model/exportHtml.test.ts`、`src/model/exportExcel.test.ts`、`src/model/explainOverlayLayout.test.ts`、`src/hooks/appKeyboard.test.ts`、`src/hooks/schedule/useScheduleFilters.explainBubbleCollapse.test.ts`、`src/features/speech-bubble/model/chartBubbleRetarget.test.ts`、`src/features/speech-bubble/model/chartMilestoneBubbleLayout.test.ts`、`src/features/speech-bubble/model/speechBubbleContextMenu.test.ts`、`src/features/speech-bubble/model/speechBubbleVisibility.test.ts`。[src/features/speech-bubble/docs/ft-map.md](../src/features/speech-bubble/docs/ft-map.md) は `npm run generate:speech-bubble-ft-map` で生成し、`npm run check:speech-bubble-ft-map` で鮮度と整合を見る。詳細は [src/features/speech-bubble/AGENTS.md](../src/features/speech-bubble/AGENTS.md) と [src/features/speech-bubble/docs/testing.md](../src/features/speech-bubble/docs/testing.md) を参照する。

マイルストンでも **実装済み** である。仕様単位カタログの SSOT は [src/features/milestone/docs/spec-units.json](../src/features/milestone/docs/spec-units.json)、主 FT と仕様単位の対応の SSOT は `src/features/milestone/feature-tests/` 直下（`searchErrorKeys.dom.test.tsx` から切り出した DOM 主 FT 6 本）と、`feature-tests/` の外でも主 FT として走査する次の 6 ファイル内の `// spec:` 注釈である。`src/features/milestone/model/excelMilestone.test.ts`、`src/features/milestone/model/milestoneBandLayout.test.ts`、`src/features/milestone/model/milestoneField.test.ts`、`src/features/milestone/model/milestoneHoverLabel.test.ts`、`src/features/milestone/model/milestones.test.ts`、`src/features/milestone/model/timelineBodyGuideMilestones.test.ts`。混合 DOM（キーボード・追加・保存の walk、`App.flows.dom.test.tsx` のマイルストン追加、MCP の `hiddenMilestoneIds`、`ChartMilestoneBubbles` など）は機能外のままである。帯上のポインタ操作（点線切り替えなど）は新しい主 FT を置かず、カタログの `noMainFtReason` が既存の試験や手動確認を指す。VIEW-06 のタスク超過も DOM 主 FT は置かず、カタログの `noMainFtReason` が `src/model/exportHtml.test.ts`、ブラウザ回帰 `e2e/browser-regression/specs/view-appearance.spec.ts`、手動 TC-VIEW-06 を指す（マイルストン `model/*.test.ts` ではない）。[src/features/milestone/docs/ft-map.md](../src/features/milestone/docs/ft-map.md) は `npm run generate:feature-ft-map` で生成し、`npm run check:feature-ft-map` で鮮度と整合を見る（定量はいま 37 / 29 / 0 / 0。回帰ピン・`feature-tests/regression/` は 0 件でよい）。詳細は [src/features/milestone/AGENTS.md](../src/features/milestone/AGENTS.md) と [src/features/milestone/docs/testing.md](../src/features/milestone/docs/testing.md) を参照する。

行でも **実装済み** である。仕様単位カタログの SSOT は [src/features/row/docs/spec-units.json](../src/features/row/docs/spec-units.json)、主 FT と仕様単位の対応の SSOT は `src/features/row/feature-tests/` 直下（`RowCollapse.dom.test.tsx`）と、`feature-tests/` の外でも主 FT として走査する次の 9 ファイル内の `// spec:` 注釈である。`src/features/row/model/rows.test.ts`、`src/features/row/model/stickyRows.test.ts`、`src/features/row/model/taskOrder.test.ts`、`src/features/row/model/groupOrder.test.ts`、`src/features/row/model/categoryOrder.test.ts`、`src/features/row/model/outlineTaskOrder.test.ts`、`src/features/row/model/reorderDragBlock.test.ts`、`src/features/row/hooks/useStickyRowLayout.test.ts`、`src/features/row/hooks/useSidebarRowReorder.test.ts`。VIEW-01-GUIDE-LINES、NAV-01-STICKY-HOST-CLIP、EDIT-15-GHOST-AND-UNDO、EDIT-16-GHOST-BLOCK は DOM 主 FT を置かず、カタログの `noMainFtReason` が既存の試験や手動確認を指す。[src/features/row/docs/ft-map.md](../src/features/row/docs/ft-map.md) は `npm run generate:feature-ft-map` で生成し、`npm run check:feature-ft-map` で鮮度と整合を見る（定量はいま 25 / 21 / 0 / 0。回帰ピン・`feature-tests/regression/` は 0 件でよい）。詳細は [src/features/row/AGENTS.md](../src/features/row/AGENTS.md) と [src/features/row/docs/testing.md](../src/features/row/docs/testing.md) を参照する。

タスク棒でも **実装済み** である。仕様単位カタログの SSOT は [src/features/bar/docs/spec-units.json](../src/features/bar/docs/spec-units.json)、主 FT と仕様単位の対応の SSOT は `feature-tests/` の外でも主 FT として走査する次の 13 ファイル内の `// spec:` 注釈である。`src/features/bar/components/TimelineTaskBar.dom.test.tsx`、`src/features/bar/components/TimelineResizeHandles.dom.test.tsx`、`src/features/bar/model/taskBarLayout.test.ts`、`src/features/bar/model/dragDates.test.ts`、`src/features/bar/hooks/useTimelineTaskBarMove.test.ts`、`src/features/bar/model/timelineDragDateChipMetrics.test.ts`、`src/features/bar/components/TimelineDragDateLabels.dom.test.tsx`、`src/features/bar/hooks/useTimelineDragDates.test.ts`、`src/features/bar/components/TimelineBarResizeHandlePair.dom.test.tsx`、`src/features/bar/model/timelineBarResize.test.ts`、`src/features/bar/hooks/useTimelineBarResize.test.ts`、`src/features/bar/components/timelineBarResizeHit.test.ts`、`src/features/bar/model/timelineVisibleBarObstacles.test.ts`。`feature-tests/` 直下の主 FT は無い。VIEW-02-STATUS-COLORS と EDIT-02-UNDO は主 FT を置かず、カタログの `noMainFtReason` がそれぞれブラウザ回帰 `e2e/browser-regression/specs/view-appearance.spec.ts` と `e2e/browser-regression/specs/smoke-view-nav.spec.ts` を指す。[src/features/bar/docs/ft-map.md](../src/features/bar/docs/ft-map.md) は `npm run generate:feature-ft-map` で生成し、`npm run check:feature-ft-map` で鮮度と整合を見る（定量はいま 32 / 30 / 0 / 0。回帰ピン・`feature-tests/regression/` は 0 件でよい）。詳細は [src/features/bar/AGENTS.md](../src/features/bar/AGENTS.md) と [src/features/bar/docs/testing.md](../src/features/bar/docs/testing.md) を参照する。

左一覧でも **実装済み** である。仕様単位カタログの SSOT は [src/features/sidebar/docs/spec-units.json](../src/features/sidebar/docs/spec-units.json)、主 FT と仕様単位の対応の SSOT は `feature-tests/` の外でも主 FT として走査する次の 6 ファイル内の `// spec:` 注釈である。`src/features/sidebar/components/Sidebar.dom.test.tsx`、`src/features/sidebar/components/Sidebar.chrome.dom.test.tsx`、`src/features/sidebar/hooks/useSidebarWidthResize.dom.test.tsx`、`src/features/sidebar/hooks/useSidebarWheel.dom.test.tsx`、`src/features/sidebar/model/visibleRows.test.ts`、`src/features/sidebar/model/columnChars.test.ts`。`feature-tests/` 直下の主 FT は無い。[src/features/sidebar/docs/ft-map.md](../src/features/sidebar/docs/ft-map.md) は `npm run generate:feature-ft-map` で生成し、`npm run check:feature-ft-map` で鮮度と整合を見る（定量はいま 18 / 18 / 0 / 0。回帰ピン・`feature-tests/regression/` は 0 件でよい）。詳細は [src/features/sidebar/AGENTS.md](../src/features/sidebar/AGENTS.md) と [src/features/sidebar/docs/testing.md](../src/features/sidebar/docs/testing.md) を参照する。

親バーでも **実装済み** である。仕様単位カタログの SSOT は [src/features/summary-bar/docs/spec-units.json](../src/features/summary-bar/docs/spec-units.json)、主 FT と仕様単位の対応の SSOT は `feature-tests/` の外でも主 FT として走査する次の 4 ファイル内の `// spec:` 注釈である。`src/features/summary-bar/model/summary.test.ts`、`src/features/summary-bar/model/htmlSummaryBar.test.ts`、`src/features/summary-bar/model/excelSummaryBar.test.ts`、`src/features/summary-bar/components/TimelineSummaryBar.dom.test.tsx`。`feature-tests/` 直下の主 FT は無い。[src/features/summary-bar/docs/ft-map.md](../src/features/summary-bar/docs/ft-map.md) は `npm run generate:feature-ft-map` で生成し、`npm run check:feature-ft-map` で鮮度と整合を見る（定量はいま 15 / 15 / 0 / 0。回帰ピン・`feature-tests/regression/` は 0 件でよい）。詳細は [src/features/summary-bar/AGENTS.md](../src/features/summary-bar/AGENTS.md) と [src/features/summary-bar/docs/testing.md](../src/features/summary-bar/docs/testing.md) を参照する。

イナズマ線でも **実装済み** である。仕様単位カタログの SSOT は [src/features/lightning-line/docs/spec-units.json](../src/features/lightning-line/docs/spec-units.json)、主 FT と仕様単位の対応の SSOT は `feature-tests/` の外でも主 FT として走査する次の 5 ファイル内の `// spec:` 注釈である。`src/features/lightning-line/model/lightningDate.test.ts`、`src/features/lightning-line/model/lightningPolyline.test.ts`、`src/features/lightning-line/model/htmlLightning.test.ts`、`src/features/lightning-line/model/excelLightning.test.ts`、`src/features/lightning-line/components/TimelineLightningLine.dom.test.tsx`。`feature-tests/` 直下の主 FT は無い。[src/features/lightning-line/docs/ft-map.md](../src/features/lightning-line/docs/ft-map.md) は `npm run generate:feature-ft-map` で生成し、`npm run check:feature-ft-map` で鮮度と整合を見る（定量はいま 22 / 22 / 0 / 0。回帰ピン・`feature-tests/regression/` は 0 件でよい）。詳細は [src/features/lightning-line/AGENTS.md](../src/features/lightning-line/AGENTS.md) と [src/features/lightning-line/docs/testing.md](../src/features/lightning-line/docs/testing.md) を参照する。

前後（VIEW-08）と繋がり（VIEW-15）の依存線でも **実装済み** である。仕様単位カタログの SSOT は [src/features/dependency-line/docs/spec-units.json](../src/features/dependency-line/docs/spec-units.json)、主 FT と仕様単位の対応の SSOT は `feature-tests/` の外でも主 FT として走査する次の 16 ファイル内の `// spec:` 注釈である。`src/features/dependency-line/model/dependencyGraph.test.ts`、`src/features/dependency-line/model/dependencyLineGeometry.test.ts`、`src/features/dependency-line/model/timelineLinkPolylines.test.ts`、`src/features/dependency-line/model/timelineLinkPreviewPoints.test.ts`、`src/features/dependency-line/model/timelineLinkPointerClick.test.ts`、`src/features/dependency-line/model/htmlDependencyLine.test.ts`、`src/features/dependency-line/model/excelConnector.test.ts`、`src/features/dependency-line/components/TimelinePredecessorLinks.dom.test.tsx`、`src/features/dependency-line/model/connectionGraph.test.ts`、`src/features/dependency-line/model/connectionArcGeometry.test.ts`、`src/features/dependency-line/model/connectionArcLabelLayout.test.ts`、`src/features/dependency-line/model/timelinePreparedConnectionArcs.test.ts`、`src/features/dependency-line/model/excelConnectionCurve.test.ts`、`src/features/dependency-line/model/connectionScheduleDiff.test.ts`、`src/features/dependency-line/components/TimelineConnectionArcs.dom.test.tsx`、`src/features/dependency-line/components/AddConnectionDialog.test.tsx`。`feature-tests/` 直下の主 FT は無い。[src/features/dependency-line/docs/ft-map.md](../src/features/dependency-line/docs/ft-map.md) は `npm run generate:feature-ft-map` で生成し、`npm run check:feature-ft-map` で鮮度と整合を見る（定量はいま 84 / 84 / 0 / 0。回帰ピン・`feature-tests/regression/` は 0 件でよい）。詳細は [src/features/dependency-line/AGENTS.md](../src/features/dependency-line/AGENTS.md) と [src/features/dependency-line/docs/testing.md](../src/features/dependency-line/docs/testing.md) を参照する。

構造移動だけ済んで `spec-units.json` や `ft-map.md` がまだ無い機能は、ここで ft-map 済みと書かない。

## 6. 展開の手順（Step 5）

1. **展開対象の機能に関する検証課題（例: タスク棒なら #841）** で Before を計測する。#841 はタスク棒展開のベンチマーク用検証課題であり、機能移行そのものの Issue ではない。
2. 本稿の §1–§5 だけを手がかりに、対象機能の `src/features/<feature>/` 構成・試験・文書を揃える（本番ファイルの移動を含む）。
3. **PR 1（構造移動）の必須手順:** 本番ファイルの移動後、`npm run generate:feature-file-index` で先頭の `// 責務:` 1 文と索引表を生成し、索引表を見比べる。(a) 責務が重なるファイルや重複ロジックを抱えるファイルは統合する。(b) 1 文に複数の責務が並ぶ肥大ファイルはほどほどに分割する。まとめすぎと細分化しすぎを避ける。機械的な `git mv` だけで PR 1 を終えない。タスク棒など後続の機能移行でも同じ手順を PR 1 の必須とする。検証課題の Before/After 計測は、計画がその計測を名指ししない限り構造移動 PR の外に置き、索引表の見比べ・統合・分割はその計測とは別に PR 1 内で行う。
4. 本稿に不足があれば本稿を直し、再度揃える。
5. 収束したら同じ検証課題で After を計測する。

検証課題上の Before/After **計測**は、計画がその計測を名指ししない限り、構造移動 PR の外で行う。

## 7. 横断の共通レイヤー（chart-space）

機能を `src/features/<feature>/` へ移す切り方とは別に、チャートの座標系・レイヤー・寸法は `src/shared/chart-space/` に置く。入口は [src/shared/chart-space/AGENTS.md](../src/shared/chart-space/AGENTS.md) である。既存機能の書き換えは、各機能を features へ切り出すときに徐々に行う。ただし土台（5種類の座標の型と変換、DOM 重ね部品、画面矩形の試験道具）はこの一連でそろえ切る。未移行の機能が使う `dateToX` などは、中身が chart-space を呼ぶ薄い皮にする。ESLint ガードは移行済みのフォルダにだけ掛け、機能切り出しのたびに範囲を広げる。

対象のフォルダ全体ガードでは、矩形取得の名前とヘッダー高さの 40 / 48 は、形ではなく名前・値そのものを禁止する。

移行は4本の PR に分ける。PR 1 は骨格、寸法の一本化、ヘッダー高さ 40px（画面と書き出し）、Konva の横ドラッグ拘束とマイルストン横ドラッグの跳び修正である。PR 2 は日付と座標の変換である。PR 3 は DOM 重ね部品（`layoutChartDomOverlay`、`ChartSpaceProvider`、`ChartDomOverlay`）、クライアント・縦の変換、画面矩形の E2E ヘルパーと表駆動の overlay 行列 spec を入れた。吹き出しは `src/features/speech-bubble/` にある。`ChartSpaceProvider` は本番の `Timeline.tsx` に載っている。PR 4 はマイルストン帯の移行と ESLint ガードである。吹き出しとタスクバーは `src/features/` へ移して chart-space の変換を使う。説明モードは chart-space へ移していない。

画面上の位置の換算（日付↔x、スクロール、ヘッダー、倍率、Stage 位置）は chart-space の変換だけが行い、関数・`Number()`・`Math.max`・オブジェクト経由などで包んで回避しない。

ESLint のガードの役割は「うっかり直接書いた計算を止める」までである。わざと包む書き方はこのルールとレビュー・具体値の試験で止める。レビュアーは、本番に包んだ換算があれば指摘するが、ガードのすり抜け方を探して指摘にはしない。

包んだ回避が頻発したら、値を計算できない型にする方式へ切り替える。

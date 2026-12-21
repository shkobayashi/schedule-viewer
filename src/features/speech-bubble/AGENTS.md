# 吹き出し機能（`src/features/speech-bubble/`）

吹き出しに触れる実装と、その単体試験・詳細文書は、このディレクトリに閉じる。画面の組み立てや共有モデルとの接続は外に残るが、部品の中身はここから直す。44KB 規模の操作仕様全文は [docs/interaction.md](docs/interaction.md) ほか `docs/` に置き、本ファイルには写さない。

## 層と依存

| 層 | 置き場 | 役割 |
| --- | --- | --- |
| model | `model/` | データ形、幾何、判定関数、保存・差分・書き出しの吹き出し部分 |
| hooks | `hooks/` | ポインタ、編集、選択ジェスチャ、診断フックの実行 |
| components | `components/` | 左一覧・チャート各ホスト、箱・尾・層・オーバーレイの描画 |
| operations | `operations/` | メニュー定義（追加など） |
| test | `test/` | 複数部品を跨ぐ DOM 試験用ハーネス |
| docs | `docs/` | 操作・スナップ・診断の on-demand 詳細 |

共有の `src/model/` は、必要なら本機能の `model/` を import してよい。本機能の `model/` は `hooks/`・`components/`・`operations/` を import しない（向きは [docs/architecture.md](docs/architecture.md) と根の AGENTS.md 原則 3）。

## 外に残る接点

次は機能ディレクトリの外にある。吹き出しの振る舞いを変えたら、同じ変更で接続側も読む。

- 画面のマウントと全体ジェスチャ: `src/App.tsx`、`src/components/Timeline.tsx`
- スケジュール JSON の検証: `src/model/validateSchedule.ts`（吹き出しフィールド）
- HTML・Excel 書き出し: `src/model/exportHtml.ts`、`src/model/exportExcel.ts`（`exportSpeechBubble.ts` 経由）
- 差分表示: `src/model/scheduleDiff.ts`、`src/model/baselineDiffs.ts`（`bubbleScheduleDiff.ts`・`baselineDiffsBubbles.ts` 経由）
- MCP・画面情報: `src/model/screenContext.ts`（選択中吹き出しのペイロード）

診断の本番除外は `src/prod-stubs/`、`vite.config.ts`、`scripts/check-no-dev-trace-in-dist.mjs` が担う（[docs/pointer-trace.md](docs/pointer-trace.md)）。

## 不変条件（短く）

1. **判定は model の関数だけ** — 移動・クリック・編集確定・メニュー・選択など、意味の分岐は `speechBubblePointerDown.ts`、`speechBubbleClick.ts` ほか `model/` の decision 関数に一度だけ書く。層とホストは戻り値を実行するだけである（詳細は [docs/interaction.md](docs/interaction.md)）。
2. **同じ操作は入口が違っても同じ意味** — 左一覧、棒・菱形・繋がりのチャート、共通層は、部位を `target` で再判定しない（5 か所で同じ操作）。
3. **診断は開発ビルドだけ** — `isSpeechBubblePointerTraceDevBuild` を通ったビルドと手動スクショ用 `manual-screenshot` 以外では、診断モジュールを成果物に入れない。

## 詳細文書（作業時だけ開く）

| 文書 | いつ読むか |
| --- | --- |
| [docs/architecture.md](docs/architecture.md) | どの層に置くか、ホストと共通部品の分担 |
| [docs/interaction.md](docs/interaction.md) | 押下・選択・編集・ドラッグ・キー・右クリックの意味 |
| [docs/snap.md](docs/snap.md) | スナップ錨、付け替え、右クリック「吹き出しを追加」 |
| [docs/pointer-trace.md](docs/pointer-trace.md) | ポインター診断のビルド条件と記録 |

## 機能内だけのモジュール

次は外から import しない。公開が必要な型・計算は、下の「公開入口」に列挙したファイルへ出す。

- `model/speechBubblePointerDown.ts`（`speechBubblePointerDownDecision`）
- `model/speechBubbleClick.ts`、`speechBubbleCollapseToggle.ts`、`speechBubbleEditPress.ts`
- `model/speechBubbleContextMenu.ts`、`speechBubbleGesture.ts`
- `model/speechBubblePointerTrace.ts`、`speechBubblePointerTraceExport.ts`（診断本体）
- そのほか判定専用で、呼び出しが機能内に閉じている `model/*.ts`

## バレルは置かない

`src/features/speech-bubble/index.ts` は作らない。外からは、次に列挙したファイルパスを直接 import する。

## 公開入口（外から import してよい）

**model** — `bubbles.ts`、`bubbleLayout.ts`、`bubbleLinkTarget.ts`、`chartBarBubbleLayout.ts`、`chartMilestoneBubbleLayout.ts`、`chartLinkBubbleLayout.ts`、`speechBubbleSelection.ts`、`speechBubbleVisibility.ts`、`exportSpeechBubble.ts`、`baselineDiffsBubbles.ts`、`bubbleScheduleDiff.ts`

**components** — `SidebarBubbles.tsx`、`ChartBarBubbles.tsx`、`ChartMilestoneBubbles.tsx`、`ChartLinkBubbles.tsx`、`SpeechBubblePointerTraceSettings.tsx`、`SidebarChartBarRetargetOverlay.tsx`

**operations** — `speechBubbleAddMenu.ts`

**hooks** — `useSpeechBubblePointerTrace.ts`、`useSpeechBubbleDragInteractionLock.ts`

上記以外の `components/*` や `hooks/*`（例: `SpeechBubbleLayer.tsx`、`useSpeechBubbleTextEdit.ts`）は、機能内または上記公開部品からだけ使う。

## 共有側に残す試験（4 件）

吹き出し非表示・説明ビューと保存・MCP は、共有フックの隣に置いたまま移さない。

- `src/hooks/schedule/useScheduleFilters.bubblesHidden.test.ts`
- `src/hooks/schedule/useScheduleFilters.explainBubbleCollapse.test.ts`
- `src/hooks/scheduleFile/fileSaveFlow.bubblesHidden.dom.test.tsx`
- `src/hooks/useMcpActionExecutor.bubblesHidden.explainView.test.ts`

機能内の DOM 試験・モデル試験は、触ったファイルの隣または `test/` ハーネスに置く。操作仕様の根拠にする試験は [docs/interaction.md](docs/interaction.md) の「テスト」節に従い、マウントした部位へイベントを送る。

## 作業の進め方

1. 変更の種類に合わせ、上表の `docs/*.md` を必要な分だけ開く。
2. 判定を足すなら `model/` に関数を足し、5 か所のホストへ同じ戻りの実行を配る。
3. 公開入口を増やすときは、本 AGENTS.md の一覧と import 境界（lint）を同じ PR で揃える。
4. 外の接点（検証・書き出し・差分・MCP）を変えたら、共有 `src/model/` 側を同じ変更で直す。
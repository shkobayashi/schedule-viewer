# 説明の置き場所

説明機能は次の層に分かれます。変更は、その仕事を受け持つ層に一度だけ入れます。`hooks/`、`components/`、`operations/`、`io/` ディレクトリは使いません。

| 層 | 主な置き場 | 受け持つこと |
| --- | --- | --- |
| model | `model/explainView.ts`、`model/explainOverlay.ts`、`model/explainOverlayLayout.ts`、`model/explainOverlayPatterns.ts`、`model/explainOverlayTypes.ts`、`model/explainOverlayTrialVisible.ts`、`model/explanationMarkColor.ts`、`model/explanationKonvaCapture.ts`、`model/timelineExplainLiveAnchorsRef.ts`、`model/timelineExplanationBandProps.ts`、`model/timelineExplanationTrialIds.ts` | 説明の見え方、半透明の印、試しの計画、配置、印の色、試し行、PNG 用の隠し |

## 本機能の `model/` が import しないもの

`model/` は `hooks/` と `components/` と `operations/` を import しません。React や Konva も入れません。

## 外に残すもの

次は `src/features/explain/` の外に残り、本機能から import して使うか、外側が本機能の公開モジュールを呼びます。

- **画面マウント** — `App.tsx`、`Timeline.tsx`
- **状態** — `src/hooks/useSchedule.ts`、`src/hooks/schedule/useScheduleExplain.ts`、`src/hooks/useTimelineExplanationLayers.ts`
- **説明の部品** — `src/components/ExplanationKonvaVeil.tsx`、`src/components/ExplanationTrialBarsLayer.tsx`、`src/components/timeline/` の説明レイヤー
- **MCP** — `src/hooks/useMcpActionExecutor.ts`、`src/hooks/mcpActionExecutor.ts`、`src/model/screenContext.ts`
- **絞り込み** — `src/features/filter/hooks/useScheduleFilters.ts`
- **左一覧と試し行** — `src/features/sidebar/`、`src/features/row/`、`src/features/dependency-line/`、`src/features/lightning-line/`
- **説明の注意** — `docs/feature-notes/explain-overlay.md`

import の向きと公開ファイルの一覧は [eslint.config.js](../../../../eslint.config.js) が正本です。機能入口は [AGENTS.md](../AGENTS.md) を読みます。

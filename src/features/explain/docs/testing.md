# 説明機能の試験

## 単体試験（UT）

本機能の UT は、対応する本番ファイルと同じディレクトリに、同じ basename で 1 対 1 で置きます。いま 1 対 1 があるのは `explainOverlay`、`explainView`、`explainOverlayLayout`、`explainOverlayPatterns`、`explainOverlayTrialVisible`、`explanationMarkColor`、`explanationKonvaCapture`、`timelineExplainLiveAnchorsRef`、`timelineExplanationBandProps`、`timelineExplanationTrialIds`、`scheduleExplainSession` です。`explainOverlayTypes.ts` の専用の単体試験は置きません。`useScheduleExplain` の追加試験は `hooks/useScheduleExplain.overlayRef.test.ts`、説明レイヤーの輸出確認は `components/timelineExplanationLayers.test.ts` です。

## 機能外に残す試験

説明だけを含むわけではない試験は、引き続き機能外に置きます。代表例は次のとおりです。

- `src/features/mcp/model/mcpActionExecutor.test.ts` — MCP 操作の試験
- `src/hooks/useMcpActionExecutor.bubblesHidden.explainView.test.ts` — 説明の見え方と吹き出し非表示
- `src/features/mcp/model/screenContext.test.ts` — 読み取り組み立ての試験
- `src/features/mcp/model/captureMainForMcp.test.ts` — PNG 取得の試験
- `src/features/filter/hooks/useScheduleFilters.explainBubbleCollapse.test.ts` — 説明中の吹き出し畳み
- `src/test/sidebarBubbleExplanationChrome.dom.test.tsx` — 吹き出し画面の DOM 試験が説明の吹き出し部品を載せる
- `src/test/headlessScheduleSession.explain.regression.test.ts` — 説明の回帰試験

試験を足すときは、層の置き場は [architecture.md](architecture.md) に従います。[test-spec.md](../../../../docs/test-spec.md) の自動テスト一覧へは書かず、各試験の直前に `// feature: <機能ID>` を置きます（複数 ID はカンマ区切り。`// spec:` とは別行。ID は [external-spec.md](../../../../docs/external-spec.md) の機能 ID）。Vitest では `it` / `test` / `it.each` / `test.each` の直前です。

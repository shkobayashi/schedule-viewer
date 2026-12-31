# 説明機能（`src/features/explain/`）

説明のための見え方、半透明の印、試しの計画、印の色、試し行の判定、説明の部品と状態のフックに触れる本番コードと、その単体試験（1 対 1）はこのディレクトリに置く。画面の組み立てホストは外に残る（`App.tsx`、`Timeline.tsx`、`useSchedule.ts`）。

## 層と依存

model・hooks・components・docs の分担と依存の向きは [docs/architecture.md](docs/architecture.md) を正とする。本機能の `model/` は `hooks/`・`components/`・`operations/` を import しない。`operations/` ディレクトリは置かない。アプリ全体の層と import の向きは根の [AGENTS.md](../../../AGENTS.md) 原則 3 と [eslint.config.js](../../../eslint.config.js) に従う。

## 外に残る接点

次は種類だけ列挙する。説明の振る舞いを変えたら、同じ変更で接続側も読む。仕様の意味は [docs/external-spec.md](../../../docs/external-spec.md) を正とする。

- **画面マウント** — `App.tsx` と `Timeline.tsx` が説明の重ね合わせを載せる
- **状態の組み立て** — `useSchedule.ts` が説明のフックを呼ぶ
- **MCP** — `useMcpActionExecutor.ts`、`mcpActionExecutor.ts`、`screenContext.ts`
- **絞り込み** — `useScheduleFilters.ts` が説明の見え方を呼ぶ
- **左一覧と試し行** — sidebar、row、dependency-line、lightning-line が印と試し行を呼ぶ
- **マイルストン帯** — `MilestoneBand.tsx` が説明のベールを差し込みで受け取る

## import 境界

機能外から import してよいモジュールの正は [eslint.config.js](../../../eslint.config.js) の境界設定である。本 AGENTS.md に公開入口の手書き一覧は置かない。`src/features/explain/index.ts` のようなバレルも作らない。

## 詳細文書（いつ読むか）

話題ごとに `docs/` を開く。層の置き場が曖昧なときは [docs/architecture.md](docs/architecture.md) も読む。説明の配置と試しの計画の注意は [docs/explain-overlay.md](docs/explain-overlay.md) を読む。

| 文書 | いつ読むか |
| --- | --- |
| [docs/architecture.md](docs/architecture.md) | 層の分担と、外に残すもの |
| [docs/explain-overlay.md](docs/explain-overlay.md) | 説明の印、試しの計画、読み取り |
| [docs/testing.md](docs/testing.md) | UT の置き場と、機能外に残す試験 |

## 試験の置き場

単体試験は、触った本番ファイルの隣に置く。本番と同じ basename で 1 対 1（`foo.ts` と `foo.test.ts`）。`explainOverlayTypes.ts` は専用の単体試験を置かない。`useScheduleExplain` の追加試験は `hooks/useScheduleExplain.overlayRef.test.ts` である。画面の混合 DOM 試験は機能外に残る。

## ファイル索引

対象は、このディレクトリの本番 `.ts` / `.tsx` と `test/` の補助ファイルである。`*.test.ts`、`*.test.tsx`、`*.dom.test.tsx`、`*.chrome.test.tsx`、`*.guard.test.ts` と `docs/*.md` は含めない。各対象ファイルの先頭に `// 責務: ` で始まる日本語1文を置く。表はそこから自動生成する。手で直さない。更新は `npm run generate:feature-file-index`。検査は `npm run check:agent-docs` に含まれる。

<!-- feature-file-index:start -->
| ファイル | 責務 |
| --- | --- |
| [components/ExplanationKonvaVeil.tsx](components/ExplanationKonvaVeil.tsx) | 説明の半透明ベールと印の枠を Konva で描く。 |
| [components/ExplanationTrialBarsLayer.tsx](components/ExplanationTrialBarsLayer.tsx) | 試しの計画の棒と先行の弧を Konva で描く。 |
| [components/TimelineBodyExplanationLayers.tsx](components/TimelineBodyExplanationLayers.tsx) | チャート本体の説明ベールと試しの棒と吹き出しを載せる。 |
| [components/TimelineExplanationBalloons.tsx](components/TimelineExplanationBalloons.tsx) | 説明の吹き出しと吹き出し枠を描く。 |
| [components/TimelineMilestoneExplanationBalloons.tsx](components/TimelineMilestoneExplanationBalloons.tsx) | マイルストン帯の説明吹き出しを載せる。 |
| [hooks/scheduleExplainSession.ts](hooks/scheduleExplainSession.ts) | 人の表示変更で説明を消すかを返す。 |
| [hooks/useScheduleExplain.ts](hooks/useScheduleExplain.ts) | 説明の見え方と半透明の状態を保持し、要求を適用する。 |
| [hooks/useTimelineExplanationLayers.ts](hooks/useTimelineExplanationLayers.ts) | 説明の重ね合わせの配置と試しの棒と星を組み立てる。 |
| [model/explainOverlay.ts](model/explainOverlay.ts) | 説明の半透明と印の要求を検証し、読み取り用の重ね合わせを組み立てる。 |
| [model/explainOverlayLayout.ts](model/explainOverlayLayout.ts) | 説明の抜きと吹き出しとスクロールの位置を計算する。 |
| [model/explainOverlayPatterns.ts](model/explainOverlayPatterns.ts) | 試しの計画の検証と配置と文書への適用を扱う。 |
| [model/explainOverlayTrialVisible.ts](model/explainOverlayTrialVisible.ts) | 試しの行かどうかを判定し、並べ替えの座標を戻す。 |
| [model/explainOverlayTypes.ts](model/explainOverlayTypes.ts) | 説明の印と重ね合わせの型を置く。 |
| [model/explainView.ts](model/explainView.ts) | 説明のための見え方の要求を検証し、表示する行と帯を決める。 |
| [model/explanationKonvaCapture.ts](model/explanationKonvaCapture.ts) | PNG 取得のあいだ説明用 Konva を隠す登録を持つ。 |
| [model/explanationMarkColor.ts](model/explanationMarkColor.ts) | 説明の印の色を検証し、枠の下敷き色を返す。 |
| [model/timelineExplainLiveAnchorsRef.ts](model/timelineExplainLiveAnchorsRef.ts) | Timeline の liveAnchors を説明用の ref へ渡す。 |
| [model/timelineExplanationBandProps.ts](model/timelineExplanationBandProps.ts) | マイルストン帯へ渡す説明用の props を組み立てる。 |
| [model/timelineExplanationTrialIds.ts](model/timelineExplanationTrialIds.ts) | 試し移動で動かすマイルストン id の集合を返す。 |
<!-- feature-file-index:end -->

# 初回案内機能（`src/features/onboarding/`）

初回ガイド、操作の案内、ショートカット一覧、案内の本文、初回の LLM 手順と依頼例、モード内キーの説明に触れる純粋関数、初回ガイドのフック、画面、その単体試験（1 対 1）はこのディレクトリに置く。画面の組み立てホストは外に残る（`App.tsx`）。ショートカットの一覧本体は `src/features/commands/model/shortcuts.ts` にある。

## 層と依存

本機能の `model/` は `hooks/`・`components/`・`operations/`・`io/` を import しない。`hooks/` は本機能の `model/` を読んでよい。`components/` は本機能の `model/` と共有 UI、および `src/features/commands/model/shortcuts.ts` を読んでよい。`io/`・`operations/` ディレクトリは置かない。アプリ全体の層と import の向きは根の [AGENTS.md](../../../AGENTS.md) 原則 3 と [eslint.config.js](../../../eslint.config.js) に従う。

## 外に残る接点

次は種類だけ列挙する。初回案内の振る舞いを変えたら、同じ変更で接続側も読む。仕様の意味は [docs/external-spec.md](../../../docs/external-spec.md) を正とする。

- **画面マウント** — `App.tsx` が初回カード、案内、ショートカット一覧、初回ガイドのフックを載せる
- **設定** — `src/app/layout/SettingsDialog.tsx` と `src/app/layout/SettingsDesktopSectionButtons.tsx` がデスクトップ実行かどうかの判定を呼ぶ
- **メニュー** — commands の macOS メニューが履歴が空のときの補足文を呼ぶ
- **状態バー** — `StatusBar` の試験が保存ヒントの文言を呼ぶ

## import 境界

機能外から import してよいモジュールの正は [eslint.config.js](../../../eslint.config.js) の境界設定である。本 AGENTS.md に公開入口の手書き一覧は置かない。`src/features/onboarding/index.ts` のようなバレルも作らない。他機能は本機能の `model/` だけを読む。画面の部品とフックは `App.tsx` と、いま残っている組み立て側が読む。

## 試験の置き場

単体試験は、触った本番ファイルの隣に置く。本番と同じ basename で 1 対 1（`foo.ts` と `foo.test.ts`）。`useDesktopFirstRunSession.ts` と `ShortcutsDialog.tsx` は専用の単体試験を置かない。画面の混合 DOM 試験は機能外に残る。

## ファイル索引

対象は、このディレクトリの本番 `.ts` / `.tsx` と `test/` の補助ファイルである。`*.test.ts`、`*.test.tsx`、`*.dom.test.tsx`、`*.chrome.test.tsx`、`*.guard.test.ts` と `docs/*.md` は含めない。各対象ファイルの先頭に `// 責務: ` で始まる日本語1文を置く。表はそこから自動生成する。手で直さない。更新は `npm run generate:feature-file-index`。検査は `npm run check:agent-docs` に含まれる。

<!-- feature-file-index:start -->
| ファイル | 責務 |
| --- | --- |
| [components/FirstRunHintCard.tsx](components/FirstRunHintCard.tsx) | 初回ガイドのカードを描く。 |
| [components/GuideDialog.tsx](components/GuideDialog.tsx) | 操作の案内ダイアログを描く。 |
| [components/ShortcutsDialog.tsx](components/ShortcutsDialog.tsx) | ショートカット一覧ダイアログを描く。 |
| [hooks/useDesktopFirstRunSession.ts](hooks/useDesktopFirstRunSession.ts) | 初回ガイドの閉じる、チェック、保存ヒントの状態を保持する。 |
| [model/firstRunGuidance.ts](model/firstRunGuidance.ts) | 初回ガイドのチェック、閉じた記録、保存ヒント、表示可否を扱う。 |
| [model/firstRunLlmSteps.ts](model/firstRunLlmSteps.ts) | 初回カードの JSON 作成スキル手順の表示記録と例文を扱う。 |
| [model/guideContent.ts](model/guideContent.ts) | 操作の案内の見出しと本文を返す。 |
| [model/llmRequestExamples.ts](model/llmRequestExamples.ts) | 案内と初回カードに出す LLM 依頼の例文を返す。 |
| [model/modeKeyboardReference.ts](model/modeKeyboardReference.ts) | 編集中とモード内のキー説明の表を返す。 |
<!-- feature-file-index:end -->

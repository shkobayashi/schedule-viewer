# 吹き出しのポインター診断

この記録は、製品の機能ではなく、開発中に原因を見るためのものです。出せるのは `import.meta.env.DEV` が真の開発ビルドと、`import.meta.env.MODE` が `manual-screenshot` のときだけです。ゲートは `isSpeechBubblePointerTraceDevBuild` の一つだけです。

本番の `vite build`（`mode` が `production`）では、診断のモジュール、リスナー、設定欄、保存とコピーを成果物に入れません。実行時に隠すだけでは足りません。`vite.config.ts` が、その `mode` のときだけ、呼び出し側の import を中身が空の差し替えへ向けます。差し替えに診断の文字列もリスナーも書きません。開発ビルドと `manual-screenshot` とテストは、今の実装をそのまま読みます。新しい Tauri コマンドは足しません。開発時の保存は、今どおり `save_colors_json` です。

漏れは `scripts/check-no-dev-trace-in-dist.mjs` が止めます。`npm run build` は Vite の本番ビルドのあとでこの検査を走らせ、`dist/` に診断の印があれば終了コード 1 で失敗します。あとの開発専用の診断も、同じように本番の成果物へ入れず、同じ検査に印を足します。

開発ビルドで、利用者が設定でオンにしたときだけ残します。オフのときはリスナーを足さず、項目も増やしません。記録は読み取り専用です。スケジュールの JSON、取り消し履歴、スキーマには書きません。

付け替えの press は、共通の入口 `beginRetargetFromPointer` だけが記録します。
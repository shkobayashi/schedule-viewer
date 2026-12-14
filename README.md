# schedule-viewer

LLM が生成した WBS / ガントスケジュール（JSON）を表示・フィルタ・編集・ズームするための、クロスプラットフォーム（Mac / Windows / Ubuntu）デスクトップアプリ。

## 背景・目的

- 会議ログや課題管理表などの入力情報をもとに、Claude（会話 / スキル）がスケジュールを JSON として生成する
- 本アプリはその JSON を読み込み、WBS / ガントチャートとして**表示・フィルタリング・編集・ズームイン・アウト**する専用ツール
- スケジューリングの制約計算や前後関係の自動再計算などは持たせず、LLM / スキル側に寄せる方針（アプリ自体はビューア兼エディタに徹する）

## 主な機能

- カテゴリ、グループ、タスクの3段と、日付ヘッダー下のマイルストン帯（JSON のグループごとに行を分ける）。カテゴリとグループの名前のうしろに、配下タスクの平均進捗（整数のパーセント）を表示する
- 縦スクロールで、展開中のカテゴリとグループを上端に残す
- 担当者、ステータス、確度、期限、前後関係、マイルストン、タグ、タスク名、ノートでの絞り込み、マイルストン帯の線と帯の印の表示切替（絞り込みパネル、左のグループ行とひし形の右クリック）と、選んだタスクの系統表示
- バーの移動と期間変更（本体ドラッグ、端ドラッグ、ドラッグ中は開始日と終了日）、一覧のクリック選択と矢印キー、右の詳細パネル、カテゴリとグループの名前変更、タスクとマイルストンの追加と削除、マイルストンの編集と追加で帯のグループを選ぶ（グループが2件以上のとき）、タスクの複製、タスクの並べ替えと別グループへの移動（左の行の左端の握りをドラッグ）、グループの並べ替えと別カテゴリへの移動（左のグループ行の左端の握りをドラッグ）、カテゴリの並べ替え（左のカテゴリ行の左端の握りをドラッグ）、カテゴリとグループの右クリックからの追加と削除、取り消しとやり直し
- 保存、開く、検索、編集、削除、線を引く（⌘/Ctrl+L）、ノート（⌘/Ctrl+N）、表示サイズ（⌘/Ctrl++ と ⌘/Ctrl+-）のキーボードショートカット、⌘/Ctrl+K のコマンドパレット、⌘/Ctrl+矢印でのチャートのスクロール、タスクとマイルストンの右クリックメニュー。日付ヘッダー、マイルストン帯の空き、チャートの空きの右クリックからマイルストンを追加。ツールバーの「案内」などから、いつでも操作の案内を開ける（起動時は出さない）
- デスクトップ版では、同じスケジュールを別ウィンドウでも開ける（⌘/Ctrl+Shift+O）。メンバー、カレンダー、表示設定は開いているウィンドウで共通
- チャート上で、選んだタスクからクリックで後続の線を足し、線の上で 1 本だけ外す。前後とは別の繋がりは、棒の上端同士を円弧で見せ、詳細パネルから相手と言葉を付け外しできる
- 期限超過、マイルストン超過、前後関係の破綻、未確定の斜線（タスクバー）、未確定の中空のひし形（マイルストン）、マイルストンから下への点線、今日の進み方を示すイナズマ線、非稼働日の表示
- 色の一覧 JSON を取り込むと、タスクの `colorId` で左一覧とチャートの行の地を塗れる。タスクバーとマイルストンの色は、ステータス一覧の色のままである
- 見えている行の HTML、SVG、または Excel（デスクトップ版）への書き出し
- 画面と開いている JSON の差分を表示・コピーし、変更だけを渡せる（状態バーの未保存、⌘/Ctrl+Shift+D、コマンドパレット）
- 左のタスク一覧の幅を、チャートとの境界をドラッグして変えられる。設定で、開始・終了・日数・進捗・ステータスの列を出したり隠したりできる
- 使用中のステータス一覧やメンバー一覧に無い ID、使用中の色の一覧に無い `colorId`、追加項目の定義に無いキーがあるとき、チャート上端に短い帯を出す
- 設定画面での、メンバー一覧と稼働日カレンダーと色の一覧の取り込み、表示サイズ・吹き出しの枠線の太さと配色（ライト・ダーク）の変更、今の版の表示、デスクトップ版での同じメジャーの安定版だけを入れ直す自動更新（既定オフ）と、同梱 CHANGELOG の変更履歴の表示
- デスクトップ版で、開いているウィンドウの一覧・差分・起点との分類・選択・絞り込み・画面のスケジュール JSON 全体の読み取りと、前面の未保存の置き換え、見方（`set_view`）、説明のための見え方（`explain_view`）、説明の半透明（`explain_overlay`）、試しの計画の反映（`apply_explanation_pattern`）、計画（`edit_plan`）、ファイル（`file_action`）、一覧（`catalog_action`）、設定（`set_preferences`）、取り消し（`history`）、ウィンドウ（`focus_window`、`open_new_window`、`close_window`、`minimize_window`）を、同じバイナリの MCP 入口（`--mcp`）から行う（計 22 ツール。読み取りは引数省略時は前面。設定の「画面の状態を渡す」で mcp.json に貼る JSON をコピー）
- 開いている JSON がほかのプログラムに書き換えられたときの反映と、前回開いたファイルと未保存の編集の次回起動時の復元

操作の手順は [操作マニュアル](docs/user-manual.md)（公開版は https://shkobayashi.github.io/schedule-viewer/ ）、挙動の定義は [外部仕様](docs/external-spec.md) を参照。

## 技術スタック

- **Tauri** — デスクトップシェル（Mac / Windows / Ubuntu 対応）
- **React + react-konva** — Canvas 描画によるタイムライン表示。CSS / DOM のレイアウトに頼らないため、ズーム時のレイアウト崩れが起きない
- **Rust（Tauri 側）** — ファイル I/O やネイティブダイアログなど薄い橋渡しのみ。計算ロジックは持たない
- LLM 連携はアプリに内蔵しない（スケジュール生成は Claude 側で完結させる）

詳しい経緯・検討した代替案・ロードマップは [`docs/PLANNING.md`](docs/PLANNING.md) を参照。

## ライセンス

本リポジトリのソースは [MIT](LICENSE) である。依存ライブラリは各パッケージのライセンスに従う。

## インストール

Ubuntu の安定版は [GitHub Releases](https://github.com/shkobayashi/schedule-viewer/releases) の Latest から取得する。Windows の安定版は [Microsoft Store](https://apps.microsoft.com/detail/9PP41TRJ8ZT8) から入手する。Pre-release は実機確認用であり、自動更新では届かない。GitHub の Release には配布物の SHA-256（`SHA256SUMS`）が付く。Ubuntu でベータの deb を入れたあとに安定版へ移すときは、先にベータの deb を外す。

- **Ubuntu 22.04 以降 (amd64)**: `schedule-viewer_X.Y.Z_amd64.deb` をダウンロードし、`sudo apt install ./schedule-viewer_X.Y.Z_amd64.deb`
- **Windows (x64)**: [Microsoft Store](https://apps.microsoft.com/detail/9PP41TRJ8ZT8) から入手する。更新は Windows が行う
- **macOS (Apple Silicon)**: Latest の `schedule-viewer_X.Y.Z_aarch64.dmg` をダウンロードし、アプリケーションフォルダへ入れる。初回起動の手順は Release 本文を参照する

Intel Mac では、[開発ガイドの配布用ビルド](docs/development.md#配布用ビルド) の手順で、使う Mac の上でビルドする。

## 使い始める

起動直後は、ブラウザ版ではサンプルのスケジュールが表示される。デスクトップ版では前回の結果が決まるまで枠だけが見え、決まったあとにサンプルまたは前回の内容が一度だけ表示される。サンプルの日付は、起動した日を基準に作られる。

- [はじめに](docs/user-manual/getting-started.md) — 起動、手または LLM で一か所直して保存する
- [やりたいことから探す](docs/user-manual/find-by-intent.md) — 目的から全機能へ飛ぶ
- [チュートリアル](docs/user-manual/tutorial.md) — スキルで JSON を作り、MCP で取り込み直す
- [全機能](docs/user-manual/features.md) — 操作を網羅して調べる

文書の入口は [操作マニュアル](docs/user-manual.md) です。

## ドキュメント

リポジトリを調べるエージェントは、[AGENTS.md](AGENTS.md) の 8 原則と [docs/agents-agent-index.md](docs/agents-agent-index.md) の文書表を先に読み、変更したときは [docs/agents-doc-update-map.md](docs/agents-doc-update-map.md) に従って文書も同じ変更で更新する。

| 文書 | 内容 |
| --- | --- |
| [操作マニュアル](docs/user-manual.md) | 利用者向けの手順（[はじめに](docs/user-manual/getting-started.md)、[やりたいことから探す](docs/user-manual/find-by-intent.md)、[チュートリアル](docs/user-manual/tutorial.md)、[全機能](docs/user-manual/features.md)） |
| [外部仕様](docs/external-spec.md) | 画面と機能の挙動。機能 ID の正本 |
| [機能チェックリスト](docs/feature-checklist.md) | 仕様を足すときに、影響と抜けを見る一覧 |
| [データ仕様](docs/data-format.md) | スケジュール、メンバー、カレンダー、色の一覧の JSON とアプリデータ |
| [内部仕様](docs/internal-spec.md) | 構成、状態、Tauri コマンド、描画 |
| [テスト仕様](docs/test-spec.md) | 自動テストと手動テスト |
| [開発ガイド](docs/development.md) | 環境構築、起動、CI、リリース、配布用ビルド |
| [計画メモ](docs/PLANNING.md) | 目的、決定事項、経緯、ロードマップ |
| [変更履歴](CHANGELOG.md) | リリースごとの変更 |

JSON スキーマの正本は [`docs/schedule.schema.json`](docs/schedule.schema.json)、[`docs/members.schema.json`](docs/members.schema.json)、[`docs/calendar.schema.json`](docs/calendar.schema.json)、[`docs/colors.schema.json`](docs/colors.schema.json) である。

## 開発を始める

手順の全体は [開発ガイド](docs/development.md) にある。リポジトリ直下では次で起動できる。

```bash
npm install
npm run dev
npm run tauri dev
```

`npm run dev` は、ブラウザでフロントだけを動かすブラウザ版をポート 5173 で開く。`npm run tauri dev` はデスクトップ版のウィンドウをポート 1420 で開く。ポートが分かれているので、両方を同時に起動できる。`npm run tauri dev` は DevContainer の中ではなく、画面を表示できるホスト OS で実行する。

## リポジトリ構成

```
.
├── AGENTS.md
├── README.md
├── CHANGELOG.md
├── src/                                # React (UI) とモデル
├── src-tauri/                          # Tauri / Rust（薄い橋渡しのみ）
├── scripts/                            # 検証器の生成、スキーマ検査、バージョン同期
├── docs/                               # 仕様、計画、JSON スキーマ
├── examples/                           # 手動で開く例とカレンダー例
├── .cursor/skills/                     # LLM 用スキル（implement-change は実装、review-project は全体レビュー、review-implementation は計画を実装したあとのレビュー。write-schedule / write-members / write-calendar / write-workspace は他のリポジトリへコピーして使う）
├── .github/workflows/                  # develop 向け CI と、main および release/** 向け Release
├── .devcontainer/                      # DevContainer 定義
└── mockup/
    └── schedule-viewer-mockup.html     # Konva 単体での初期検証用。アプリ本体からは使わない
```

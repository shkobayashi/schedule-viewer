# 開発ガイド

開発者向けの手順である。画面の挙動は [外部仕様](external-spec.md) に、JSON の形は [データ仕様](data-format.md) と `docs/*.schema.json` に定める。

## 必要なバージョン

開発中の起動と配布用ビルドは、同じ Node.js と Rust を使う。

- **Node.js**: 24（`.nvmrc`。`package.json` の `engines` は `>=24 <25`）
- **Rust**: 1.98.1（`rust-toolchain.toml`）
- Tauri identifier: `io.github.shkobayashi.schedule-viewer`

`npm run dev` は Node.js だけで動く。`npm run tauri dev` と `npm run tauri build` には、Rust と、下の各 OS の追加パッケージも必要である。

Node.js はバージョンマネージャで入れる。Linux と macOS は [nvm](https://github.com/nvm-sh/nvm)（v0.40.7）を使う。Windows は別プログラムの [nvm-windows](https://github.com/coreybutler/nvm-windows) を使う。コマンド名はどちらも `nvm` である。`.nvmrc` の中身は `24` である。Linux と macOS の nvm は、リポジトリ直下の `nvm install` がこのファイルを読む。nvm-windows は `.nvmrc` を読まないので、バージョン `24` を引数で指定する。

Rust は [rustup](https://rustup.rs/) で入れる。このリポジトリに入ると `rust-toolchain.toml` の 1.98.1 がダウンロードされる。

## 開発環境

### Ubuntu

Ubuntu 22.04 以降。WSL2 の Ubuntu もこの手順で入れる。

先に Tauri がリンクするシステムパッケージを入れる。この中の `curl` は、続く nvm と rustup の取得にも使う。

```bash
sudo apt update
sudo apt install libwebkit2gtk-4.1-dev \
  build-essential \
  curl \
  wget \
  file \
  libxdo-dev \
  libssl-dev \
  libayatana-appindicator3-dev \
  librsvg2-dev \
  patchelf \
  xdg-utils
```

nvm を入れる。

```bash
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.7/install.sh | bash
```

新しいターミナルを開く。リポジトリ直下で Node.js 24 を入れ、バージョンを確認する。

```bash
cd /path/to/schedule-viewer
nvm install
node -v
```

`node -v` が `v24` で始まればよい。

rustup を入れる。選択肢が出たら `1`（default）を選ぶ。

```bash
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh
```

インストール直後の同じターミナルで続けるときは、次で cargo を PATH に載せる。新しいターミナルを開けば、rustup が追記したシェル設定で有効になる。

```bash
. "$HOME/.cargo/env"
```

リポジトリ直下で確認する。初回は 1.98.1 の取得に時間がかかる。

```bash
rustc --version
```

`rustc 1.98.1` と出ればよい。

### macOS

macOS Catalina (10.15) 以降。Command Line Tools を入れる。デスクトップアプリのビルドに Xcode 本体は不要である。

```bash
xcode-select --install
```

nvm を入れる。macOS には `curl` が入っている。

```bash
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.7/install.sh | bash
```

新しいターミナルを開く。リポジトリ直下で Node.js 24 を入れ、バージョンを確認する。

```bash
cd /path/to/schedule-viewer
nvm install
node -v
```

`node -v` が `v24` で始まればよい。

rustup を入れる。選択肢が出たら `1`（default）を選ぶ。

```bash
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh
```

インストール直後の同じターミナルで続けるときは、次で cargo を PATH に載せる。新しいターミナルを開けば、rustup が追記したシェル設定で有効になる。

```bash
. "$HOME/.cargo/env"
```

リポジトリ直下で確認する。初回は 1.98.1 の取得に時間がかかる。

```bash
rustc --version
```

`rustc 1.98.1` と出ればよい。

### Windows

Windows 10（バージョン 1803 以降）または Windows 11。

1. [Microsoft C++ Build Tools](https://visualstudio.microsoft.com/visual-cpp-build-tools/) を入れ、インストール時に「Desktop development with C++」を選ぶ。Tauri は Rust のクレートを MSVC でリンクする。
2. WebView2 は Windows 10（1803 以降）と Windows 11 に入っている。入っていない場合は Evergreen Bootstrapper を入れる。
3. 別経路で入れた Node.js がある場合は、先にアンインストールする。PATH が nvm-windows と衝突する。
4. [nvm-windows の最新リリース](https://github.com/coreybutler/nvm-windows/releases) から `nvm-setup.exe` を実行する。管理者の PowerShell を新しく開き、Node.js 24 を入れる。`node -v` が `v24` で始まればよい。

```powershell
nvm install 24
nvm use 24
node -v
```

5. [rustup](https://rustup.rs/) の `rustup-init.exe` を実行する。default host は、通常の PC では `x86_64-pc-windows-msvc`、ARM の Windows では `aarch64-pc-windows-msvc` にする。新しい PowerShell を開き、リポジトリ直下で確認する。初回は 1.98.1 の取得に時間がかかる。`rustc 1.98.1` と出ればよい。

```powershell
rustc --version
```

## リポジトリでの起動

[開発環境](#開発環境) の手順が終わってから、リポジトリ直下で依存を入れる。

```bash
npm install
```

`npm run tauri dev` で `Cannot find native binding` / `@tauri-apps/cli-darwin-arm64` と出る場合は、Linux の DevContainer など別 OS で作った `node_modules` を macOS で使っていることが多い。リポジトリ直下で `node_modules` を消してから、**macOS 上で** 入れ直す。

```bash
rm -rf node_modules
npm install
```

それでも直らないときは、次を試す。

```bash
npm install @tauri-apps/cli-darwin-arm64@2.12.4
```

（Apple Silicon 以外の Mac では `cli-darwin-x64` に読み替える。）

フロントのみ（ブラウザで Konva 確認）。ポートは 5173 である。

```bash
npm run dev
```

デスクトップアプリ（ウィンドウ起動はホスト OS 上で行う）。こちらはポート 1420 を使うので、上のブラウザ版と同時に起動できる。

```bash
npm run tauri dev
```

### 組み込みサンプルに戻す（開発・手動確認）

アプリに「サンプルへ戻る」操作は無い。別ファイルを開いたあと、次の起動から組み込みサンプルだけを出したいときは、アプリデータの `open-windows.json` と `schedule-recovery/` の両方を消すか、開発ビルドでは `npm run tauri:dev:fresh` を使う。`open-windows.json` だけ消すと、読める未保存の控えごとにウィンドウが足される。実データで行うと、開いていたウィンドウの一覧は元に戻せない。`schedule-recovery/` を消したときは、未保存の控えも戻せない。

**注意** 次の手順は、アプリデータだけを触る。プロジェクトフォルダやホームにあるスケジュール JSON 本体は削除しない。

**アプリデータの場所**（識別子は `src-tauri/tauri.conf.json` の `identifier` と同じ `io.github.shkobayashi.schedule-viewer`）

- macOS: `~/Library/Application Support/io.github.shkobayashi.schedule-viewer/`
- Windows: `%APPDATA%\io.github.shkobayashi.schedule-viewer\`
- Ubuntu ほか Linux: `~/.local/share/io.github.shkobayashi.schedule-viewer/`

**配布版・開発版で共通**

1. アプリを終了する（ウィンドウを閉じるだけでは不十分なときがある。macOS ではメニューから終了する）。
2. 上のフォルダの `open-windows.json` を削除する。サンプルだけに戻すときは、同じフォルダの `schedule-recovery/` も削除する（または開発ビルドでは手順 3 の `npm run tauri:dev:fresh` でまとめて消す）。
3. 次回起動する。

起動時に `open-windows.json` が無いと、サンプルを表示したウィンドウを 1 つ開く（`read_open_windows`）。そのあと、古い `last-schedule.json` や `schedule-recovery.json` が同じフォルダに残っていれば、一度だけ移行して `open-windows.json` を作り直す（`migrate_legacy_session`）。`schedule-recovery/` に読める控えだけが残っているときは、移行で行を足してそのウィンドウも開くので、手順 2 だけではサンプルに戻らない。サンプル起動に戻すには控えも消す。

**ほかのファイルとの関係**

| ファイル・フォルダ | `open-windows.json` だけ消したとき |
| --- | --- |
| `schedule-recovery/`（未保存控え） | `open-windows.json` だけ消したあとも残る。次回起動では読める控えごとにウィンドウを開き直す。控えごと捨てるときは `schedule-recovery/` も削除するか、`npm run tauri:dev:fresh` を使う（**消すと未保存の控えは戻せない**）。 |
| `schedule-filters/`（絞り込み・折りたたみの記録） | 残る。サンプル起動では使わない。記録どおりのパスを起動復旧か「開く」で載せたときだけ戻す。 |
| `recent-files.json`（最近開いたファイル） | 残る。☰ の履歴だけが古いまま。次回に開くウィンドウは `open-windows.json` と、読める `schedule-recovery/` の控えが足す行が決める。 |

**開発ビルドだけ** 初回起動に近い状態にまとめて戻すときは、次の「初回起動と同じ状態で Tauri を起動する」の `npm run tauri:dev:fresh` を使う。`open-windows.json` に加えて `recent-files.json`、控え、絞り込み、設定の取り込みコピーなども消える。

### 初回起動と同じ状態で Tauri を起動する（開発専用）

繰り返し「初めて起動した直後」を確かめるときは、次を使う。

```bash
npm run tauri:dev:fresh
```

中身は `SCHEDULE_VIEWER_FRESH_START=1` を付けた `npm run tauri dev` である（`scripts/tauri-dev-fresh.mjs` 経由。Windows でも同じ）。同じ効果を得るには、環境変数 `SCHEDULE_VIEWER_FRESH_START=1`（または `true`）を付けて `npm run tauri dev` してもよい。

**localStorage** は、Vite 起動時に固定される `import.meta.env` ではなく、**そのとき起動した Tauri プロセス**の環境変数を Rust の `dev_fresh_start_active` で見てから消す。以前の `npm run tauri dev` で Vite が残っていても、`tauri:dev:fresh` のたびに初回ガイド用の記録は消える。

**手順** カードが出ないときは、いったん `tauri dev` を止め（Ctrl+C）、から `npm run tauri:dev:fresh` を実行する。Vite を別ターミナルで `npm run dev` だけ動かしている場合は、1420 を使う Tauri 用の Vite と混ざらないようにする。

**いつ効くか** Rust 側は `debug_assertions` が有効な開発ビルドだけである。`tauri build` の配布用バイナリでは、環境変数を付けてもリセットは走らない。フロント側は Vite の開発モード（`tauri dev` の WebView、`npm run dev`、`dev:manual-screenshot`）だけが対象である。

**消えるもの**（アプリデータと localStorage の所有分だけ。ユーザーがホームやプロジェクトに置いたスケジュール JSON など、app data 外のファイルは触らない）

- 初回ガイド（`schedule-viewer/first-run/*`、チェックリスト 3 項目と閉じた記録）
- 最近開いたファイル（`recent-files.json`）
- ウィンドウ復元（`open-windows.json`、未保存控え `schedule-recovery/`、絞り込み `schedule-filters/`、古い `last-schedule.json` / `schedule-recovery.json`）
- 設定の選択状態（`settings.json`、取り込んだメンバー・ステータス・色・拡張項目・カレンダーのコピー）
- 表示まわりの localStorage（配色、表示サイズ、左一覧の幅、行密度、追加列、自動更新のオンオフ、Excel 列の選択など、`schedule-viewer/` 接頭辞のキーすべて）

**残るもの**

- ディスク上のスケジュール JSON、設定ファイル、メンバー JSON など（開いていたパスは忘れるが、ファイル自体は削除しない）
- `~/.cursor/skills/` などへ手で置いたスキル（アプリデータ外）

**テストと撮影** `applyFreshStartForRuntime`（Tauri では `dev_fresh_start_active`）が localStorage のリセット本体である。Vitest は `src/model/devFreshStart.test.ts`、Playwright 系は `clearScheduleViewerLocalStorageEvaluateSource` を `page.evaluate` から呼ぶ（例: `tsx scripts/capture-first-run-impl-screenshots.ts`）。

FILE-08 のブラウザ版は、`npm run dev` で開き、Finder などから JSON をウィンドウへドロップしても、ブラウザがそのファイルを開こうとしないことを見る。ウィンドウや Dock へのドロップは `npm run tauri dev` で手元の OS 上で見る。macOS と Linux の `fileAssociations` は `src-tauri/tauri.macos.conf.json` と `src-tauri/tauri.linux.conf.json` にあり、同じ OS で `npm run tauri build` すると Tauri がマージする。Windows は関連付けを登録しない。インストーラでの関連付けと、動いているあいだに OS がパスを渡さない件は、この Mac では見ない。

## DevContainer

DevContainer で開発する場合は、コンテナ内の Node.js 24 と Rust 1.98.1 を使う。VS Code / Cursor で「Reopen in Container」を選ぶ。コンテナ内でも `npm run tauri build` で Linux 向けパッケージは作れる。ウィンドウを開いての動作確認は、ディスプレイがあるホスト OS 側で行う。

## Cursor Cloud Agent

Issue #490 の Cloud Agent 運用（P-AG-03）。

- 作業は `feature-436`（または計画の統合ブランチ）から `cursor/<説明>-5fbc` のようにブランチを切る
- **マージ済み** pull request の head ブランチへ、同じ PR 用に追加 push しない。続きは新ブランチと新 PR
- `git commit --amend`、force-push、rebase で共有履歴を書き換えない
- レビュー指摘は **コミットを分けて** 直す（review-pr）

索引: [agents-agent-index.md](agents-agent-index.md)、[agents-d0-inventory.md](agents-d0-inventory.md) §3（P-AG-03）。

### beforeShellExecution（Issue #553 項目 6）

リポジトリ直下の [`.cursor/hooks.json`](../.cursor/hooks.json) が `beforeShellExecution` で [`.cursor/hooks/block-history-rewrite.mjs`](../.cursor/hooks/block-history-rewrite.mjs) を呼び出す。`failClosed: true` のため、Node が無い・フックがタイムアウト・異常終了したときもシェルは止まる。公式の入出力は [Cursor Hooks](https://cursor.com/docs/hooks) の `beforeShellExecution` を参照する。

フックは **コマンド文字列を静的解析して** `commit --amend`、force push、rebase、`pull --rebase` など履歴を書き換える git 操作だけを拒否する。サンドボックスや確認の文言では拒否を回避できない。`reset --hard`、`push --delete`、`branch -D` など、この狭い方針の外の危険操作は通す（安全と断言しない）。sudo、alias、xargs、外部スクリプトの中身までは見ない。単一引用符の中身、エスケープした `$`、コメント（`#` 以降、引用符の外で単語境界にあるとき）内の文字列はデータとして扱う。二重引用符の中の ``$()`` とバッククォートは実行される置換として、深さに上限を付けて解析する。引用符の外のバックスラッシュは次の1文字をエスケープする（`git commit \--amend` は拒否、`git\ commit` は `git` 本体ではないため通す）。`bash --rcfile … -c` や `zsh --rcs -c` のように長いシェルオプションを飛ばしたうえで `-c` / `-lc` のスクリプト文字列、`eval` の引数、`env` / `command` / `exec` の内側を同じ上限付きで追う。`env` の `VAR=value`、`-C` / `--chdir`、`--` 以降まで剥がしてから内側の `git` を見る。`exec -l` は値を消費しない。`git -c pull.rebase=merges` や `=interactive` もリベース相当とみなし、リポジトリ設定の読み取りはしない。先頭が丸括弧・波括弧・二重括弧で全体が包まれているときは内側を別コマンド文字列として同じ深さ上限で再帰する。`git` 単体や `--version` / `--help` など既知のグローバルだけで終わる行は許可する。

空の `command` は許可する。不正な JSON、配列の入力、非文字列の `command`、引用符の対応が崩れたコマンドは exit 0 で `permission: deny` を返す（この VM の単体試験のみ。IDE / Cloud Agent での実際の遮断は別途確かめる）。

Cloud Agent は書き込み可能な環境になってからプロジェクトの `hooks.json` を読み込む。読み取り専用の初期ターンではフックは動かない。

拒否時だけ、履歴書き換えフックは transcript 用の1行マーカーを出す。`agent_message` の末尾と標準エラーに同じ行を書き、書き込み可能なら `.cursor/hooks/logs/agent-obs.jsonl` に JSONL で追記する（ディレクトリは gitignore。実行時にだけできる）。許可時は何も出さない。形式の例:

`[agent-obs] hook=block-history-rewrite decision=deny rule=rewrite cmd=git commit --amend`

`rule` は分類理由（`rewrite` / `malformed` など）。`cmd` は短く要約し、トークン様の文字列は伏せる。ログへの追記に失敗しても拒否可否は変わらない。

### postToolUse / Read（Issue #553 相談本文の再読）

[`hooks.json`](../.cursor/hooks.json) の `postToolUse`（`matcher`: `Read`）が [`.cursor/hooks/log-consult-session-read.mjs`](../.cursor/hooks/log-consult-session-read.mjs) を呼ぶ。エージェントが Read で [`.cursor/skills/consult/references/session.md`](../.cursor/skills/consult/references/session.md) を読んだ直後、**ツール結果のあと**に `additional_context` として次の1行が会話へ差し込まれる（Cloud Agent の transcript でも grep できる）。Read 自体は変更しない。

`[agent-obs] hook=consult-session-read decision=log path=.cursor/skills/consult/references/session.md`

判別には `postToolUse` 入力の `tool_input.path`（無いとき `tool_input.file_path`）を、`cwd` 基準で絶対パスに直してから使う。それ以外の Read は空の出力（ノイズなし）。書き込み可能なら上記 JSONL にも同じ行を追記するが、失敗しても `additional_context` は返す。相談スタブ（[`.cursor/rules/consult.mdc`](../.cursor/rules/consult.mdc)）が毎ターンの再読を指示しているのに対し、このフックはその Read が実際に起きたことの観測用である。

## npm スクリプト

リポジトリ直下の `.npmrc` は `legacy-peer-deps=true` である。`madge` が TypeScript 6 を peer として想定していないため、`npm ci` を通すために必要である。

| スクリプト | 内容 |
| --- | --- |
| `npm run dev` | 検証器を生成してから Vite でフロントを起動する（ポート 5173）。`tauri dev` から呼ばれたときはポート 1420 |
| `npm run build` | 検証器の生成、`tsc`、Vite の本番ビルド、続けて [check-no-dev-trace-in-dist.mjs](../scripts/check-no-dev-trace-in-dist.mjs)（本番の成果物に吹き出しのポインター診断が無いこと） |
| `npm run preview` | 本番ビルドのプレビュー |
| `npm run dev:manual-screenshot` | 操作マニュアル用の画面ショット撮影向けに、Tauri をモックした Vite を起動する |
| `npm run capture:manual-screenshots` | [操作マニュアル](user-manual.md) 用の PNG を `docs/user-manual/images/` に生成する。Chrome が入っていること。色の見本は `examples/manual-colors.schedule.json`。撮る前に、その JSON の日付を撮影日（`manualScreenshotTodayIso`）基準へ平行移動する |
| `npm run build:manual-site` | [操作マニュアル](user-manual.md) だけを `site/` に静的 HTML として出力する。fragment と画像の参照を検査する。パスの無い `#見出し` は、そのリンクがあるページの見出しと照合する。全機能の HTML には h2 と h3 の見出し一覧を出す。出力は git に含めない |
| `npm run tauri` | Tauri CLI を呼ぶ。後ろに `dev` や `build` を付けて使う |
| `npm run tauri:dev:fresh` | `SCHEDULE_VIEWER_FRESH_START=1` 付きの `tauri dev`。アプリデータと localStorage を初回起動相当にしてから起動する（開発ビルドのみ） |
| `npm run typecheck` | TypeScript の型検査のみ（`tsc --noEmit`）。Vite の本番ビルドは含まない |
| `npm test` | 検証器を生成してから `node --test scripts/*.test.mjs` と Vitest を1回実行する。Vitest は `src/**/*.test.ts`（Node）と `src/**/*.test.tsx`（jsdom）の2プロジェクト |
| `npm run test:ft-full` | `FULL_FT_MATRIX=1 npm test` と同じ。吹き出し主 FT の5か所 `it.each` 行列をすべて実行する |
| `npm run test:ci` | CI の frontend と同じ。検証器の生成、`node --test scripts/*.test.mjs`、カバレッジ付き Vitest を各 1 回 |
| `npm run test:browser-regression` | Playwright でブラウザ回帰を実行する。設定は `e2e/browser-regression/playwright.config.ts`。通常はポート 5173 の `npm run dev`、手動撮影 shim 用の Konva プローブだけポート 5174 の `npm run dev:manual-screenshot` を起動する。失敗時のトレースとスクリーンショットは `test-results/` に出る。レイアウト用の基準画像は `e2e/browser-regression/baselines/` に置く。見直すときは `npx playwright test -c e2e/browser-regression/playwright.config.ts e2e/browser-regression/specs/layout-f2.spec.ts --grep compares --update-snapshots` で `layout-f2-light.png` と `layout-f2-dark.png` だけを更新する。PNG を差し替えただけでは不具合を直したことにしない |
| `npm run lint` | ESLint。警告の上限を超えると失敗する。上限は [package.json](../package.json) の `lint`（`--max-warnings`） |
| `npm run check:mcp-tool-names` | MCP ツール名が TypeScript と Rust で一致すること |
| `npm run check:operation-entries` | `docs/operation-entries.md` 主表の列意味とソースカタログの照合（P-CI-06 段階2）。操作 ID のすべてに右クリック用ラベルがあること |
| `npm run check:regression-coverage` | 全機能の見出し、操作名、MCP ツール名、既存の手動ケースが [regression-matrix.md](regression-matrix.md) と [regression-tc.md](regression-tc.md) の項目と一致すること。対応表と付録の行は `|` で閉じ、閉じたあとに引用を続けないこと。注記の一部分では通さない。自動済みのテスト名と、番号付き手順の操作と期待が実在すること。付録 ID の追加と削除は、検査スクリプトの承認済みハッシュを変える。一部自動は計算だけが既存のテストで、残りは自動化予定か手動のままである。`自動化予定:#` は #541 のみ許可する（冒頭の説明と同じ変更で更新する）。一部手動に `自動:` が無い行は失敗する。`自動:` の試験名は、参照ファイル内のその名前の試験がすべて `#[ignore]` または `test.skip` / `it.skip` / `describe.skip` 内なら失敗する。JS/TS は TypeScript の構文木で `it`/`test` の呼び出しだけを見る（コメント・文字列は除外）。Rust はコメントを除いたうえで `fn` 定義だけを見る。同名の別スイート・別ファイルでは落とさない。`手動のまま:` の理由に名前があるだけでは落とさない。`cfg_attr`・実行時 skip は見ない。構文解析が万能ではない。自動化予定と手動のままは合格にしない。振る舞いの正しさは保証しない。通し方は [regression.md](regression.md) |
| `npm run generate:feature-ft-map` | `src/features/<feature>/docs/spec-units.json` がある機能ごとに `ft-map.md` を上書き生成する。マイルストンでは `feature-tests/` 直下と `feature-tests/` 外の主 FT 6 ファイル（`src/features/milestone/model/excelMilestone.test.ts`、`src/features/milestone/model/milestoneBandLayout.test.ts`、`src/features/milestone/model/milestoneField.test.ts`、`src/features/milestone/model/milestoneHoverLabel.test.ts`、`src/features/milestone/model/milestones.test.ts`、`src/features/milestone/model/timelineBodyGuideMilestones.test.ts`）の `// spec:` から [ft-map.md](../src/features/milestone/docs/ft-map.md) も生成する。行では `feature-tests/` 直下と `feature-tests/` 外の主 FT 9 ファイル（`src/features/row/model/rows.test.ts`、`src/features/row/model/stickyRows.test.ts`、`src/features/row/model/taskOrder.test.ts`、`src/features/row/model/groupOrder.test.ts`、`src/features/row/model/categoryOrder.test.ts`、`src/features/row/model/outlineTaskOrder.test.ts`、`src/features/row/model/reorderDragBlock.test.ts`、`src/features/row/hooks/useStickyRowLayout.test.ts`、`src/features/row/hooks/useSidebarRowReorder.test.ts`）の `// spec:` から [ft-map.md](../src/features/row/docs/ft-map.md) も生成する。タスク棒では `feature-tests/` 直下は無く、`feature-tests/` 外の主 FT 13 ファイル（`src/features/bar/components/TimelineTaskBar.dom.test.tsx`、`src/features/bar/components/TimelineResizeHandles.dom.test.tsx`、`src/features/bar/model/taskBarLayout.test.ts`、`src/features/bar/model/dragDates.test.ts`、`src/features/bar/hooks/useTimelineTaskBarMove.test.ts`、`src/features/bar/model/timelineDragDateChipMetrics.test.ts`、`src/features/bar/components/TimelineDragDateLabels.dom.test.tsx`、`src/features/bar/hooks/useTimelineDragDates.test.ts`、`src/features/bar/components/TimelineBarResizeHandlePair.dom.test.tsx`、`src/features/bar/model/timelineBarResize.test.ts`、`src/features/bar/hooks/useTimelineBarResize.test.ts`、`src/features/bar/components/timelineBarResizeHit.test.ts`、`src/features/bar/model/timelineVisibleBarObstacles.test.ts`）の `// spec:` から [ft-map.md](../src/features/bar/docs/ft-map.md) も生成する。左一覧では `feature-tests/` 直下は無く、`feature-tests/` 外の主 FT 6 ファイル（`src/features/sidebar/components/Sidebar.dom.test.tsx`、`src/features/sidebar/components/Sidebar.chrome.dom.test.tsx`、`src/features/sidebar/hooks/useSidebarWidthResize.dom.test.tsx`、`src/features/sidebar/hooks/useSidebarWheel.dom.test.tsx`、`src/features/sidebar/model/visibleRows.test.ts`、`src/features/sidebar/model/columnChars.test.ts`）の `// spec:` から [ft-map.md](../src/features/sidebar/docs/ft-map.md) も生成する。親バーでは `feature-tests/` 直下は無く、`feature-tests/` 外の主 FT 4 ファイル（`src/features/summary-bar/model/summary.test.ts`、`src/features/summary-bar/model/htmlSummaryBar.test.ts`、`src/features/summary-bar/model/excelSummaryBar.test.ts`、`src/features/summary-bar/components/TimelineSummaryBar.dom.test.tsx`）の `// spec:` から [ft-map.md](../src/features/summary-bar/docs/ft-map.md) も生成する。イナズマ線では `feature-tests/` 直下は無く、`feature-tests/` 外の主 FT 5 ファイル（`src/features/lightning-line/model/lightningDate.test.ts`、`src/features/lightning-line/model/lightningPolyline.test.ts`、`src/features/lightning-line/model/htmlLightning.test.ts`、`src/features/lightning-line/model/excelLightning.test.ts`、`src/features/lightning-line/components/TimelineLightningLine.dom.test.tsx`）の `// spec:` から [ft-map.md](../src/features/lightning-line/docs/ft-map.md) も生成する。前後（VIEW-08）と繋がり（VIEW-15）の依存線では `feature-tests/` 直下は無く、`feature-tests/` 外の主 FT 16 ファイル（`src/features/dependency-line/model/dependencyGraph.test.ts`、`src/features/dependency-line/model/dependencyLineGeometry.test.ts`、`src/features/dependency-line/model/timelineLinkPolylines.test.ts`、`src/features/dependency-line/model/timelineLinkPreviewPoints.test.ts`、`src/features/dependency-line/model/timelineLinkPointerClick.test.ts`、`src/features/dependency-line/model/htmlDependencyLine.test.ts`、`src/features/dependency-line/model/excelConnector.test.ts`、`src/features/dependency-line/components/TimelinePredecessorLinks.dom.test.tsx`、`src/features/dependency-line/model/connectionGraph.test.ts`、`src/features/dependency-line/model/connectionArcGeometry.test.ts`、`src/features/dependency-line/model/connectionArcLabelLayout.test.ts`、`src/features/dependency-line/model/timelinePreparedConnectionArcs.test.ts`、`src/features/dependency-line/model/excelConnectionCurve.test.ts`、`src/features/dependency-line/model/connectionScheduleDiff.test.ts`、`src/features/dependency-line/components/TimelineConnectionArcs.dom.test.tsx`、`src/features/dependency-line/components/AddConnectionDialog.test.tsx`）の `// spec:` から [ft-map.md](../src/features/dependency-line/docs/ft-map.md) も生成する。汎用カタログキーは `id`、`featureId`、`summary`、`pinCandidate`、`pinNote`、`noMainFtReason`、`unitTestNotes`。`ft-map.md` を手で直したあとは同コマンドで差し戻す |
| `npm run check:feature-ft-map` | 上記と同じ対象の SSOT 整合を検査する。各機能のカタログ検証、`feature-tests/` 直下と機能外の主 FT（吹き出しは 9 ファイル。マイルストンは `feature-tests/` 外の主 FT 6 ファイル（`src/features/milestone/model/excelMilestone.test.ts`、`src/features/milestone/model/milestoneBandLayout.test.ts`、`src/features/milestone/model/milestoneField.test.ts`、`src/features/milestone/model/milestoneHoverLabel.test.ts`、`src/features/milestone/model/milestones.test.ts`、`src/features/milestone/model/timelineBodyGuideMilestones.test.ts`）。行は `feature-tests/` 外の主 FT 9 ファイル（`src/features/row/model/rows.test.ts`、`src/features/row/model/stickyRows.test.ts`、`src/features/row/model/taskOrder.test.ts`、`src/features/row/model/groupOrder.test.ts`、`src/features/row/model/categoryOrder.test.ts`、`src/features/row/model/outlineTaskOrder.test.ts`、`src/features/row/model/reorderDragBlock.test.ts`、`src/features/row/hooks/useStickyRowLayout.test.ts`、`src/features/row/hooks/useSidebarRowReorder.test.ts`）。タスク棒は `feature-tests/` 直下は無く、`feature-tests/` 外の主 FT 13 ファイル（`src/features/bar/components/TimelineTaskBar.dom.test.tsx`、`src/features/bar/components/TimelineResizeHandles.dom.test.tsx`、`src/features/bar/model/taskBarLayout.test.ts`、`src/features/bar/model/dragDates.test.ts`、`src/features/bar/hooks/useTimelineTaskBarMove.test.ts`、`src/features/bar/model/timelineDragDateChipMetrics.test.ts`、`src/features/bar/components/TimelineDragDateLabels.dom.test.tsx`、`src/features/bar/hooks/useTimelineDragDates.test.ts`、`src/features/bar/components/TimelineBarResizeHandlePair.dom.test.tsx`、`src/features/bar/model/timelineBarResize.test.ts`、`src/features/bar/hooks/useTimelineBarResize.test.ts`、`src/features/bar/components/timelineBarResizeHit.test.ts`、`src/features/bar/model/timelineVisibleBarObstacles.test.ts`）。左一覧は `feature-tests/` 直下は無く、`feature-tests/` 外の主 FT 6 ファイル（`src/features/sidebar/components/Sidebar.dom.test.tsx`、`src/features/sidebar/components/Sidebar.chrome.dom.test.tsx`、`src/features/sidebar/hooks/useSidebarWidthResize.dom.test.tsx`、`src/features/sidebar/hooks/useSidebarWheel.dom.test.tsx`、`src/features/sidebar/model/visibleRows.test.ts`、`src/features/sidebar/model/columnChars.test.ts`）。親バーは `feature-tests/` 直下は無く、`feature-tests/` 外の主 FT 4 ファイル（`src/features/summary-bar/model/summary.test.ts`、`src/features/summary-bar/model/htmlSummaryBar.test.ts`、`src/features/summary-bar/model/excelSummaryBar.test.ts`、`src/features/summary-bar/components/TimelineSummaryBar.dom.test.tsx`）。イナズマ線は `feature-tests/` 直下は無く、`feature-tests/` 外の主 FT 5 ファイル（`src/features/lightning-line/model/lightningDate.test.ts`、`src/features/lightning-line/model/lightningPolyline.test.ts`、`src/features/lightning-line/model/htmlLightning.test.ts`、`src/features/lightning-line/model/excelLightning.test.ts`、`src/features/lightning-line/components/TimelineLightningLine.dom.test.tsx`）。前後（VIEW-08）と繋がり（VIEW-15）の依存線は `feature-tests/` 直下は無く、`feature-tests/` 外の主 FT 16 ファイル（`src/features/dependency-line/model/dependencyGraph.test.ts`、`src/features/dependency-line/model/dependencyLineGeometry.test.ts`、`src/features/dependency-line/model/timelineLinkPolylines.test.ts`、`src/features/dependency-line/model/timelineLinkPreviewPoints.test.ts`、`src/features/dependency-line/model/timelineLinkPointerClick.test.ts`、`src/features/dependency-line/model/htmlDependencyLine.test.ts`、`src/features/dependency-line/model/excelConnector.test.ts`、`src/features/dependency-line/components/TimelinePredecessorLinks.dom.test.tsx`、`src/features/dependency-line/model/connectionGraph.test.ts`、`src/features/dependency-line/model/connectionArcGeometry.test.ts`、`src/features/dependency-line/model/connectionArcLabelLayout.test.ts`、`src/features/dependency-line/model/timelinePreparedConnectionArcs.test.ts`、`src/features/dependency-line/model/excelConnectionCurve.test.ts`、`src/features/dependency-line/model/connectionScheduleDiff.test.ts`、`src/features/dependency-line/components/TimelineConnectionArcs.dom.test.tsx`、`src/features/dependency-line/components/AddConnectionDialog.test.tsx`）））の `// spec:` とカタログの網羅、未知の仕様単位 ID（全カタログ ID の和集合）、`regression/` と `guards/` への `// spec:` 禁止、生成 `ft-map.md` との一致、定量表と実数の一致、文書への主 FT 列挙（吹き出しは機能外 9 ファイル、マイルストンは `feature-tests/` 外 6 ファイル、行は `feature-tests/` 外 9 ファイル、タスク棒は `feature-tests/` 外 13 ファイル、左一覧は `feature-tests/` 外 6 ファイル、親バーは `feature-tests/` 外 4 ファイル、イナズマ線は `feature-tests/` 外 5 ファイル、前後（VIEW-08）と繋がり（VIEW-15）の依存線は `feature-tests/` 外 16 ファイル）。吹き出しだけを見るときは `check:speech-bubble-ft-map` |
| `npm run generate:speech-bubble-ft-map` | 吹き出しの [spec-units.json](../src/features/speech-bubble/docs/spec-units.json) と、`feature-tests/` 直下および機能外の主 FT 9 ファイル（`src/model/exportHtml.test.ts`、`src/model/exportExcel.test.ts`、`src/model/explainOverlayLayout.test.ts`、`src/hooks/appKeyboard.test.ts`、`src/hooks/schedule/useScheduleFilters.explainBubbleCollapse.test.ts`、`src/features/speech-bubble/model/chartBubbleRetarget.test.ts`、`src/features/speech-bubble/model/chartMilestoneBubbleLayout.test.ts`、`src/features/speech-bubble/model/speechBubbleContextMenu.test.ts`、`src/features/speech-bubble/model/speechBubbleVisibility.test.ts`）の `// spec:` 注釈から [ft-map.md](../src/features/speech-bubble/docs/ft-map.md) を上書き生成する。手で `ft-map.md` を直したあとは再生成で差し戻す（`generate:feature-ft-map` の吹き出し向けエイリアス） |
| `npm run check:speech-bubble-ft-map` | 吹き出しの SSOT 整合。[spec-units.json](../src/features/speech-bubble/docs/spec-units.json) のカタログ検証、`feature-tests/` 直下および機能外の主 FT 9 ファイル（`src/model/exportHtml.test.ts`、`src/model/exportExcel.test.ts`、`src/model/explainOverlayLayout.test.ts`、`src/hooks/appKeyboard.test.ts`、`src/hooks/schedule/useScheduleFilters.explainBubbleCollapse.test.ts`、`src/features/speech-bubble/model/chartBubbleRetarget.test.ts`、`src/features/speech-bubble/model/chartMilestoneBubbleLayout.test.ts`、`src/features/speech-bubble/model/speechBubbleContextMenu.test.ts`、`src/features/speech-bubble/model/speechBubbleVisibility.test.ts`）の `// spec:` とカタログの網羅（`noMainFtReason` の扱い含む）、未知の仕様単位 ID、`regression/` や `guards/` への `// spec:` 禁止、`feature-tests` に `regression` 以外のサブディレクトリが無いこと、`it.each` の先頭列試験名の読取、生成 `ft-map.md` との一致（鮮度）、定量表（仕様単位・主 FT・回帰ピン候補・5か所 `required`・`feature-tests/regression/` 試験本数）と実数の一致、上記 9 ファイルが `docs/testing.md`・`docs/architecture-principles.md`・本表・`docs/test-spec.md`・`docs/agents-doc-update-map.md` に列挙されていること。回帰試験は主 FT ではない。振る舞いの正しさは保証しない（`check:feature-ft-map` の吹き出し向けエイリアス） |
| `npm run check:madge-circular-baseline` | madge 循環が [scripts/madge-circular-baseline.json](../scripts/madge-circular-baseline.json) と一致すること（`cycleCount: 0` と `cycles: []` 可）。**CI frontend で失敗扱い**（循環が 1 件でも増えたら失敗）。意図的に解消・再計測した PR では JSON を同じ変更で更新する |
| `npm run check:architecture-warn` | jscpd（重複 clone）。重複率の上限を超えても終了コードは 0 なので、CI では警告のままである（循環 import は上の `check:madge-circular-baseline`）。上限は [scripts/check-architecture-warn.mjs](../scripts/check-architecture-warn.mjs) の `--threshold` |
| `npm run test:coverage` | 上記と同じ Vitest 2プロジェクトを coverage 付きで1回実行する。閾値を下回ると失敗する。閾値は [vitest.config.ts](../vitest.config.ts) の `coverage.thresholds`。**CI frontend では `test:ci` の中で失敗扱い** |
| `npm run check:schedule` | 引数なしなら `src/sample/schedule.ts` のサンプルを検証する。JSON のパスを渡すとそのファイルを検証する。`examples/playground.schedule.json` は引数なしでは見ない |
| `npm run check:calendar` | 引数なしなら `examples/jp-2026.calendar.json` を検証する |
| `npm run check:members` | 引数なしなら `examples/playground.members.json` を検証する |
| `npm run check:spec-id-owners` | [external-spec.md](external-spec.md) の行頭 `###` 機能 ID のうち、いずれの `src/features/*/docs/spec-units.json` の `featureId` にも載っていない ID と、同じ ID の見出しが 2 回以上ある重複を標準出力へ出す。未掲載や重複があっても終了コードは 0 である。最終段階では持ち主の無い ID を 0 件にすることが目標だが、現時点では失敗条件にしない。FILTER-13 の重複見出しは一覧に出すだけで、見出し自体を直すのは段階 3 で filter を移すときである |
| `npm run spec:show -- <機能ID>` | 機能 ID を渡すと [external-spec.md](external-spec.md) の該当 `###` 節、仕様単位、主 FT、当該 ID の `// feature:` 注釈付き試験（機能 ID の試験（// feature:））、関連ファイルを標準出力へ出す。関連ファイルには、これまでの関連文書に加え、その ID の `// feature:` がある試験ファイルも含める。同じ ID の見出しが複数あるときは全部出す（FILTER-13）。MCP-01 は分割せずその節をそのまま出す。未知の ID は終了コード 1 |
| `npm run build:validate-skill` | `write-schedule`、`write-calendar`、`write-members`、`write-workspace`、`write-fields`、`write-colors` に同梱する検証スクリプトと、スキーマのコピーを作り直す |
| `npm run version:check` | バージョン番号が5ファイルで揃っていることと、`X.Y.Z`、`X.Y.Z-alpha.N`、または `X.Y.Z-beta.N` の形であることを確認する |
| `npm run version:bump` | バージョンを上げる。`major`、`minor`、`patch`、`alpha`、`beta`、`stable` を引数にする |
| `postinstall` | `@tauri-apps/cli` のその OS 向けバイナリがあることを確認する |

カバレッジの閾値は、テストを足したあとに `npm run test:coverage` で実測し、行・文・分岐・関数のそれぞれを、その実測より約 1 ポイント低い整数へ上げる。数値の正本は [vitest.config.ts](../vitest.config.ts) の `coverage.thresholds` である。上げるときは同じ変更でそこを直す。

lint の警告上限の正本は [package.json](../package.json) の `lint`（`--max-warnings`）である。jscpd の重複率の上限の正本は [scripts/check-architecture-warn.mjs](../scripts/check-architecture-warn.mjs) の `--threshold` である。カバレッジの閾値を下げるとき、警告上限を上げるとき、重複率の上限を上げるときは、理由を pull request に書く。

Rust のカバレッジ閾値は置かない。Clippy と pull request 向けの `cargo test --locked --lib --test mcp_stdio_client` は、これまでどおり失敗にする。`tests/mcp_running_app.rs` は Issue #672 により pull request の Rust CI から外し、Release 前のジョブでは通過が期待できる `cargo test --test mcp_running_app` だけを回す。`#[ignore]` 付き 8 本は夜間の Browser regression ワークフロー（`schedule` と `workflow_dispatch`）で `--ignored` を付けて回す。手元の Linux で `mcp_running_app` を回すときは `xvfb-run -a` を使う。起動中アプリの統合試験で `cfg(dev)` のとき（Linux の夜間ジョブ・手元の Linux、Windows で `--features tauri/custom-protocol` なしの手元実行）は、リポジトリ直下で `TAURI_ENV_PLATFORM` を付けた `npm run dev` がポート 1420 で応答していること、1420 が空いていることを要する。試験用の Vite は `mcp_running_app.rs` が共有で起動し、試験バイナリの終了時に子プロセスごと片付ける。Windows の Release ジョブと夜間 Browser regression の Windows セルは、先に `npm run build` し、dev プロファイルで `--features tauri/custom-protocol` 付きの `cargo test --test mcp_running_app` で埋め込み `dist/` を読む（Vite は起動しない）。Windows で Vite を使う手元実行では、起動のあいだ 1420 を LISTENING しているプロセスだけを `netstat` で拾い、`taskkill /PID … /T /F` で木ごと止める。プロセス終了時も同じ片付けを `atexit` で行う。Windows では、GUI を起動する前に `RunningHarness` が利用者向けの名前付きパイプ（`\\.\pipe\{APP_IDENTIFIER}-{SID}`）へ `CreateFileW` で接続できるかだけを見る。接続できたら `schedule_diff` などのツールは送らず、その場で失敗する。手元では schedule-viewer を閉じてから `cargo test --locked --test mcp_running_app` を回す。`mcp_running_app` の第 2 プロセス試験は、ほかに同一ユーザーの `schedule-viewer`（実行ファイル名が `schedule-viewer` または `schedule-viewer.exe`。インストール先のパスは問わない）が動いていると、シグナルやツールを送らずその場で失敗する。許可するのは試験が起動した GUI とその子孫だけ（`pgrep -P` で木ごと列挙）である。Linux は `/proc/<pid>/status` の UID で所有者を区別し、同一 UID のときだけ `/proc/<pid>/exe` を読む。macOS は `proc_pidpath` でパスの basename を見る。他ユーザーのプロセスは無視する。同一ユーザーのプロセスで exe の確認に失敗したときは「ほかにいない」と見なさない。Windows は `tasklist` でイメージ名を列挙する。列挙自体に失敗したときも同様である。他プロセス検出の単体試験は、本物の schedule-viewer ではなく `sleep`（Windows では `timeout`）を `schedule-viewer` の名前でコピーして起動する。`RunningHarness` の破棄では試験が起動した GUI だけを終了させる。`--test-threads=1` で回す。`.cursor/mcp-e2e-run.py` は `cargo test --locked --test mcp_running_app` だけを実行する。

## ブランチと CI

ブランチ運用は `develop`（開発）と `main`（リリース）の二本立てである。`feature-<Issue番号>` は `develop` から切り、`develop` へ戻す。Pre-release 用の `release/X.Y.Z` も `develop` から切る。

| トリガー | ワークフロー | 内容 |
| --- | --- | --- |
| `develop`、`main` 向けの pull request | CI（`.github/workflows/ci.yml`） | 変更パスに応じてフロント、Rust、操作マニュアルのサイトビルド、`agentdocs` を分け、集約ジョブ `ci` で結果をまとめる。Rust は `cargo test --locked --lib --test mcp_stdio_client` のみ（`mcp_running_app` は夜間・Release。Issue #672） |
| `main` への push（操作マニュアルとサイトビルドの入力） | Pages（`.github/workflows/pages.yml`） | `npm run build:manual-site` のあと GitHub Pages へ公開。URL は https://shkobayashi.github.io/schedule-viewer/ 。`workflow_dispatch` でも動く |
| `main` または `release/**` への push | Release（`.github/workflows/release.yml`） | 版とブランチを検査したあと、Ubuntu と Windows で `tests/mcp_running_app.rs` の通過が期待できる試験だけを回す（Linux は従来どおり Vite 1420。Windows は `npm run build` のあと `cargo test --test mcp_running_app --features tauri/custom-protocol`。`#[ignore]` は夜間。Issue #672）。続けて環境 `release` の承認のあと、Ubuntu (deb) を GitHub Release へ公開する。`main` の安定版では Windows が署名しない MSIX を Microsoft Store へ提出する。`release/X.Y.Z` の Pre-release では Windows (NSIS) も出す |
| `develop` 向け pull request の `opened` と `synchronize`。既定ブランチの `schedule`（`0 16 * * *`、UTC）。`workflow_dispatch` | Browser regression（`.github/workflows/browser-regression.yml`） | pull request では `npm ci`、`npx playwright install --with-deps chromium`、`npm run test:browser-regression` のみ。夜間の `schedule` では、ワークフロー定義は `develop` の最新だが checkout は調査ブランチ `diag/mcp-running-app` に固定し、Ubuntu と Windows の `mcp_running_app` ジョブ（計 2 本。Issue #672）を回す。`develop` 上のコードに対する `mcp_running_app` は、Release ワークフロー（`release.yml`、変更なし）と、必要なときだけの手動 `workflow_dispatch`（任意入力 `gui_ref`。空なら起動したブランチ）で回す。失敗したときは `test-results/` を成果物にする。`main` 向けの pull request では動かない |

`develop` への push だけでは CI は動かない。CI が動くのは `develop` と `main` 向けの pull request のときである。

`browser-regression.yml` は、`develop` への push では動かない。夜間の `schedule` は、このファイルが既定ブランチ `develop` にあるとき、そのワークフロー定義で動き、`mcp_running_app` ジョブの checkout だけ `diag/mcp-running-app` を指す。`workflow_dispatch` も、ファイルが `develop` にあるときだけ起動できる。GUI ジョブの ref は `gui_ref`（省略時は起動ブランチ）で選べる。

`browser-regression` ジョブの `timeout-minutes` は 45 である。Playwright の `globalTimeout`（20 分）は `npm run test:browser-regression` のプロセスだけを止める。

CI は変更されたパスでジョブを分ける。ビルドの入力を足したら、ここと `.github/workflows/ci.yml` の対象パスにも足す。Rust の版の正本は `rust-toolchain.toml` で、ワークフローには版番号を書かない。`dtolnay/rust-toolchain` は `toolchain` の入力が必須で、このファイルを自分では読まない。CI と Release は `channel` と `components` を読んでその入力へ渡す。読み取りステップは `shell: bash` にする。Release の Windows ランナーの既定シェルは PowerShell で、bash のまま書くと構文エラーになる。Release は配布物のビルドと公開だけで、検査は繰り返さない。`main` へ載せる前の `version:check` は手元で行う。

- `src-tauri/`、`rust-toolchain.toml`、`read-screen/*`、`.cursor/skills/schedule-talk/*` が変わると Rust ジョブ（`npm ci` のあと `version:check`、Ubuntu と Windows で Clippy と `cargo test --locked`。Ubuntu だけ `xvfb-run -a` と `cargo audit` の報告（失敗にしない））が動く
- `index.html`、`src/`、`scripts/`、スキーマ、`examples/`、パッケージ定義、フロントの設定、`.cursor/skills/write-schedule/`、`.cursor/skills/write-calendar/`、`.cursor/skills/write-members/`、`.cursor/skills/write-workspace/`、`.cursor/skills/write-fields/`、`.cursor/skills/write-colors/`、`.cursor/skills/how-to/` が変わるとフロントジョブが動く。中身は `version:check`、`build`、`lint`、`check:mcp-tool-names`、`check:operation-entries`、`check:regression-coverage`、`check:madge-circular-baseline`、`test:ci`（カバレッジの閾値を下回ると失敗）、`check:architecture-warn`（jscpd。上限を超えても警告）、`check:schedule`、`check:calendar`、`check:members`、`node --test scripts/how-to-citations.test.mjs`（生成前。`how-to/manual/` の鮮度と引用検査）、`build:validate-skill`、`git status --porcelain` で `how-to/manual/` が空であること、`npm audit --audit-level=moderate` の報告（失敗にしない）、`npm audit --audit-level=high`、スキル同梱物・`how-to` の `manual/` 6 ファイルと `src/model/generated/` の差分検査である
- ワークフロー定義が変わると、両方のジョブが動く
- `docs/user-manual/`、`docs/user-manual.md`、`scripts/build-user-manual-site.mjs`、`scripts/manual-site/`、`.github/workflows/pages.yml` が変わると `manual` ジョブ（`npm ci` のあと `build:manual-site`、`node --test scripts/how-to-citations.test.mjs`（生成前）、`build:validate-skill`、`git status --porcelain` で `how-to/manual/` が空であること、マニュアル6ファイルと `how-to/manual/` の差分検査）が動く。`package.json` と `package-lock.json` だけが変わったときはフロントジョブが動き、`manual` は動かない
- `docs/*.md` や `README.md` だけの変更（操作マニュアル以外）では、フロントと Rust と `manual` はスキップする。集約ジョブ `ci` は成功する
- `agentdocs` だけが動くのは、変更がフロント・Rust・`manual` のいずれにも当たらないときだけである（例: 根の `AGENTS.md`、`docs/agents-*`、`docs/architecture-principles.md`、`docs/feature-notes/*`、`.cursor/rules/*` のうちスキル配下を除くファイル、`consult` など write / how-to / schedule-talk と重ならない SKILL・スキル直下の `reference.md`・`references`、`scripts/check-agent-docs.*`）。`src/features/*/AGENTS.md` と `src/features/*/docs/*.md` は **frontend と agentdocs の両方**が立つ。`scripts/check-agent-docs.*` は広い `scripts/*` の frontend 枝から除外する
- `.cursor/skills/write-*` と `.cursor/skills/how-to/` の `SKILL.md` と `references/*.md` は **frontend と agentdocs の両方**が立つ
- `.cursor/skills/schedule-talk/` の `SKILL.md` と `references/*.md` は **Rust と agentdocs の両方**が立つ（`schedule-talk/*` 全体は Rust 側）
- 分類の正本は `scripts/ci-changed-path-flags.sh` で、CI の `changes` ジョブが `git diff` をこのスクリプトへ渡す。`node --test scripts/ci-changed-path-flags.test.mjs` は同じスクリプトを実行して旗を固定する

**case の先頭一致:** Bash の `case` は先に当たった枝だけを実行する。広い `scripts/*` や `schedule-talk/*` を先に書くと、狭い `scripts/check-agent-docs.*` や `references/*.md` が同じ枝に入らず `agentdocs` が立たない。`agentdocs` は changed ファイルをもう一度回して先に判定する。

ワークフロー全体の `permissions` は `contents: read` である。Release の `contents: write` は配布ジョブだけに付ける。Pages の `pages: write` と `id-token: write` は deploy ジョブだけに付ける。`actions/checkout` は `persist-credentials: false` である。

### npm / cargo の脆弱性チェック

**npm（フロントジョブ）** — `npm audit --audit-level=high` はこれまでどおり失敗の原因になる。直前の手順で `npm audit --audit-level=moderate` を流し、moderate 以上があればログとジョブ summary に出す。こちらは失敗にしない。high と critical だけがマージを止める方針である。Issue #491 の調整時点では、`npm ci` 直後の `npm audit --audit-level=moderate` は moderate 件数 0 だった。過去に eslint まわりの devDependencies で moderate が出ていたときは、メジャー上げが絡む更新は Dependabot と別 PR に分け、パッチやマイナーで直るものだけを lockfile と一緒に上げる。

**cargo audit（Rust ジョブ）** — Ubuntu ランナーだけ、Clippy とテストのあとに `cargo-audit` 0.23.0（`taiki-e/install-action`）で `cargo audit` を実行する。Windows では回さない。結果はログとジョブ summary に出し、当面は失敗にしない（Issue #490 の維持系と同様、まず可視化する）。初回は advisory DB の取得とインストールでおおよそ 1〜2 分、キャッシュが効いたあとは数十秒程度の増えとみなす。手元では `cargo install cargo-audit --locked --version 0.23.0` のあと `cd src-tauri && cargo audit` で同じ出力を確認できる。0.21 系は advisory DB の CVSS 4.0 表記で落ちるため使わない。

**cargo の現状（2026-12-03 時点）** — `cargo audit` は 5 件の vulnerability（cookie、rustls-webpki、url、webpki-root-certs、webpki-roots。いずれも推移的依存のパッチ更新候補）と、unmaintained・unsound・yanked などの warning を報告した。パッチで直せるものは Dependabot の cargo 更新を優先し、この PR では lockfile を広く書き換えない。glib 0.20 以上や chrono の代替など、メジャーや生成物に効く変更は別 Issue で扱う。

**いつ失敗にするか** — npm の moderate を CI で失敗にするかは、moderate が再発したときに semver と eslint 系の更新可否を見て決める。cargo audit は、(1) 上記 5 vulnerability がパッチ更新だけで解消し、残りが許容した warning のみになったとき、または (2) Issue #491 の follow-up で明示的に決めたとき、Ubuntu の Rust ジョブで `cargo audit` を失敗扱いに切り替える。その変更は `ci.yml` とこの節を同じ PR で直す。

### 場面ごとに回す検査

作業中は、この表の場面より多い検査を繰り返さない。秒数を書くときは、測ったコマンドだけを書き、測っていない秒数は未測定と書く。

| 場面 | 回すもの |
| --- | --- |
| 普段の開発（コミット、push） | `npm test`、`npm run lint`、`npm run typecheck`。Vitest は「触ったテスト」で絞ってよい |
| 子 Issue の PR（feature ブランチ向け） | 作業中は、触ったテストと `npm run check:regression-coverage`。PR を出す前に 1 回だけ「PR 前の一回」 |
| `e2e/browser-regression/` を触る Issue の作業中 | 触った spec だけ `npx playwright test -c e2e/browser-regression/playwright.config.ts <spec>`。全 spec を繰り返し回さない |
| develop へのマージ前 | `.github/workflows/browser-regression.yml` が、base が `develop` の pull request の `opened` と `synchronize` で `npm run test:browser-regression` を 1 回回す。手元では同じコミットで繰り返さない |
| 夜間 | 同じワークフローが、既定ブランチ `develop` の `schedule`（cron `0 16 * * *`、UTC、日本時間 1:00）で回す。`mcp_running_app` は checkout `diag/mcp-running-app` の Ubuntu と Windows で、通常のあと `--ignored` も回す。`develop` 向けの同スイートは Release と手動 `workflow_dispatch`（`gui_ref`） |
| リリース前 | 「リリース前に回す検査」の自動を全部回す。手動の回帰も行う。緊急のリリースは手動の回帰だけ飛ばしてよい |

`src-tauri/` を変えた作業の途中は、手元の OS で `cd src-tauri && cargo clippy --lib -- -D warnings && cargo test --lib --locked` を足す。pull request の CI では `cargo test --locked --lib --test mcp_stdio_client` のみ（`mcp_running_app` は含めない。Issue #672）。`tests/mcp_running_app.rs` の通過が期待できる試験は Release ワークフローとリリース前の手順で回す。続けて `--ignored` する 8 本は夜間の Browser regression ワークフローだけで回す。

差分が文書だけのときは、作業中も「PR 前の一回」も、フロントエンド向けの検査を理由なく求めない。該当する文書用の checker とリンク検査は、差分に合わせて回す。PR 本文では省略した「PR 前の一回」の項目を not-run と書く。「表示モードとの交点」を触れた pull request では、横断表: 更新した行、または対象外、も書く。

ブラウザ回帰は、子 Issue の作業中と「PR 前の一回」には含めない。`develop` 向けの pull request では、上のワークフローが回す。リリース前の自動にも含める。同じコミットでは繰り返さない。夜間は、ワークフローファイルが `develop` に入ってから動く。

**触ったテスト**

検証器を先に生成する。`npm test` は `scripts/*.test.mjs` と Vitest を全部回す。絞るときは `npm test` を使わない。

- 未コミットの変更だけ: `node scripts/compile-validators.mjs && npx vitest run --changed`
- 分岐元からの変更: `node scripts/compile-validators.mjs && npx vitest run --changed origin/feature-436`（分岐元が develop なら `origin/develop`）
- ファイルを指定: `node scripts/compile-validators.mjs && npx vitest run テストファイルのパス`
- ソースから関連テスト: `node scripts/compile-validators.mjs && npx vitest related ソースのパス`
- `scripts/*.test.mjs` を触ったとき: `node --test scripts/そのファイル.test.mjs`

`package.json`、`vitest.config.ts`、`vite.config.ts` が変わるとき、Vitest は全部回す。`src/test/setupDomTests.ts` を変えたときは、dom のテストが全部対象になる。

**PR 前の一回**

次を 1 回だけ実行する。ブラウザ回帰は含めない。差分が文書だけのときは、上の「場面ごとに回す検査」直後の文どおり、フロントエンド向けの番号は手元では必須にせず、PR 本文に not-run と書く。コード変更・CI・リリース前のゲートは変えない。

1. `npm run test:ci`
2. `npm run lint`
3. `npm run build`
4. `npm run check:mcp-tool-names`
5. `npm run check:operation-entries`
6. `npm run check:regression-coverage`
7. `npm run check:madge-circular-baseline`
8. `npm run check:architecture-warn`
9. `npm run check:schedule`
10. `npm run check:calendar`
11. `npm run check:members`
12. `node --test scripts/how-to-citations.test.mjs`
13. `npm run build:validate-skill`
14. `test -z "$(git status --porcelain .cursor/skills/how-to/manual/)"`
15. `npm run version:check`
16. `npm audit --audit-level=high`
17. `.github/workflows/ci.yml` の frontend ジョブにある `git diff --exit-code` を、同じパスで実行する（`how-to/manual/` の6ファイルを含む）

`src-tauri/` を変えたときは、手元の OS の Clippy と `cargo test --locked --lib --test mcp_stdio_client` をこの 1 回に足す（`mcp_running_app` はリリース前の 5 番目と夜間・Release に任せる）。

**リリース前に回す検査**

自動は、緊急のリリースでも飛ばさない。

1. 「PR 前の一回」
2. `npm run test:ft-full`（吹き出し主 FT の5か所行列の全実行。手元限定。夜間・Release の `.github/workflows` への接続はまだしていない）
3. `npm run test:browser-regression`
4. `docs/regression.md` の「自動を先に流す」のうち、サンプルを指定する 4 つ。無引数の `npm test` と `npm run test:coverage` は `test:ci` にまとめてあるので、ここでは繰り返さない
   - `npm run check:schedule -- examples/regression/smoke.schedule.json`
   - `npm run check:schedule -- examples/regression/long.schedule.json`
   - `npm run check:schedule -- examples/regression/full.schedule.json`
   - `npm run check:members -- examples/regression/members.json`
5. 手元の OS で `cd src-tauri && cargo clippy -- -D warnings` と `cargo test --locked --lib --test mcp_stdio_client`。`mcp_running_app` の通常試験は Release ワークフローで回る（Issue #672）。`#[ignore]` 8 本は夜間ジョブで `--ignored` として回る。手元で追試するときは `cargo test --locked --test mcp_running_app` のあと `--ignored`（Linux は `xvfb-run -a`）

手動の回帰は、緊急のリリースでは飛ばしてよい。

- `docs/regression.md` の「自動を先に流す」のあとに書いてある手作業
- `docs/test-spec.md` の「リリース前確認」

`check:statuses` と `check:colors` は、CI にも「自動を先に流す」にも無い。この一覧にも足さない。

### 1.x を出しながら次のメジャーを進める（履歴）

v2.0.0 安定版の出荷後（[PR #638](https://github.com/shkobayashi/schedule-viewer/pull/638)、`ac5a27ff`）、統合ブランチは `develop` と `main` だけである。機能ブランチは `develop` から切り、`develop` へ戻す。Pre-release 用の `release/X.Y.Z` も `develop` から切る。

2.0 を 1.x と並行して進めるときに使った `next` ブランチは廃止する。当時の手順（`next` の切り方、`develop` との取り込み、2.0 の出荷）は git 履歴と [PLANNING.md](PLANNING.md) に残る。いまは [cut-release](../.cursor/skills/cut-release/SKILL.md) の通常手順どおり、`develop` から `release/X.Y.Z` を切って Pre-release と安定版を出す。

将来、また 1.x の出荷と次メジャーの開発を分けるときは、廃止前の `development.md` と cut-release の「1.x と次のメジャー」節を履歴から参照し、統合ブランチを足して CI の対象ブランチを広げる。

#### Issue #672 向けの調査ブランチ（一時的）

`mcp_running_app` の不安定な失敗の原因調べは、製品の統合先ではなく長く使う調査用ブランチ `diag/mcp-running-app` で行う。develop の先頭から切り、診断ログや失敗時の採取はこのブランチにだけ入れる。原因がログで支持された直しだけを、いつもどおり `feature-<Issue番号>-<短い名>` から develop 向け pull request で戻す。調査ブランチを develop へマージしない。

develop が進むたび、`.github/workflows/sync-diag-mcp-running-app.yml` が `diag/mcp-running-app` へ `origin/develop` をマージコミットで取り込む（rebase も force push もしない）。すでに含んでいれば何もしない。衝突したときは push せずジョブを失敗させ、Issue #672 に衝突したパスと develop の SHA をコメントする。人がローカルで merge して直し、調査ブランチへ直接 push する。

同期の push と衝突時の Issue コメントには、リポジトリ secret `DIAG_BRANCH_TOKEN`（fine-grained PAT）を使う。権限は Contents の読み書き、Issues の読み書き、Workflows の読み書きである。develop 側のワークフロー変更をマージコミットに載せると push に Workflows 権限が要る。`GITHUB_TOKEN` は使わない（Actions 一般権限が読み取りのみのため書き込みや Issue コメントができない）。有効期間は 90 日とし、切れる前に Issue #672 に更新を書く。

夜間の Browser regression（`schedule`）では、`mcp-running-app` ジョブが checkout `diag/mcp-running-app`、OS 行列で Ubuntu と Windows の計 2 本を回す。手順の定義は develop 上のワークフローファイル（`develop` と `diag/mcp-running-app` で同一に保つ）であり、夜間に試すコードは調査ブランチである。`develop` 向けに同じ `mcp_running_app` スイートを回すのは Release 前の `release.yml` と、明示的に必要なときの手動 `workflow_dispatch`（`gui_ref` で ref を指定。空なら起動したブランチ）だけである。pull request では `mcp-running-app` は動かない。

同じワークフローに `mcp-running-app-repeat` ジョブがある。`schedule` のとき、および `workflow_dispatch` で解決した ref が `diag/mcp-running-app` のときだけ動き、checkout は常に `diag/mcp-running-app` である。Issue #672 で切り分け中の `#[ignore]` 5 本（外部カタログの再読込、プレーン両窓の app カタログ、共有パスの前面絞り込みの再起動、2 度目のプロセスによる別 JSON、外部日付の二窓）を OS ごとに最大 3 回ずつ `--exact`・`--test-threads=1` で回す。コンパイル後の壁時計 70 分、1 回あたり 6 分で打ち切る。結果 TSV と `src-tauri/target/mcp-running-app-diag/` を成果物にする。ジョブ自体は成功のままにし、通常の `mcp-running-app` ジョブの成否だけが夜間の赤になる。

`mcp-running-app` ジョブで `wait_until` が期限切れになったとき、ハーネスは GUI を止める前に `src-tauri/target/mcp-running-app-diag/<試験名>/` へ画面 PNG、プロセス一覧、アプリデータ（`open-windows.json`、カタログ、スケジュール、`schedule-filters/` の一覧など）を書く。Ubuntu では `x11-apps` と ImageMagick の `convert` を使う。失敗した行列セルではそのディレクトリを成果物に上げる（無ければ警告のみ）。Windows では失敗後に Application ログ（直近 30 分）とプロセス一覧も `_job` 配下へ足す。

#672 が終わったら、このブランチ用 ruleset、同期ワークフロー、行列の片方、`DIAG_BRANCH_TOKEN` を外してからブランチを削除する。

#### 2.0 を出したあとの 1.x

`main` が 2.x になったあとも 1.x の安定版を出すときは、そのときに Release ワークフローを広げる。安定版の push 先は今は `main` だけなので、`maint/1` を安定版の出し元に足す。ブランチ名は `release/` にしない。`release/` への push はベータの検査に掛かる。より大きいメジャーがあるときに Latest を付けない判定は、そのまま使う。2.0 より前の 1.x は、`develop` と `main` で出す。

### 操作マニュアルの GitHub Pages

リポジトリの **Settings → Pages** で、Source を GitHub Actions にする（API では `build_type=workflow`）。サイトは `main` に載った操作マニュアルだけを公開する。`develop` へのマージだけでは更新されない。全機能のページには、ビルド時に h2 と h3 への目次を出す。手元では `npm run build:manual-site` のあと、`site/` を HTTP サーバで開いて確認する。

`actions/upload-pages-artifact` は、中で呼ぶ `actions/upload-artifact` も完全なコミット SHA に固定した版を使う。v3.0.1 は `actions/upload-artifact@v4` を参照し、リポジトリの SHA 固定で build が失敗する。v4 はドットファイルを成果物に含めない。サイトの生成物は HTML、CSS、画像だけである。

## GitHub のセキュリティ設定

リポジトリを公開する前に、次をリポジトリ設定で入れる（非公開のままでも設定できる）。

| 項目 | 推奨 |
| --- | --- |
| Actions の一般権限 | Read repository contents |
| Actions による pull request の作成・承認 | オフ |
| アクションの SHA 固定 | 必須 |
| Wiki | オフ |

公開したあと、ruleset で `develop` と `main` に pull request 必須、コードオーナーのレビュー、必須ステータスチェック `ci`、force push と削除の禁止を入れる。タグ `v*` は更新と削除を禁止する。詳細はリポジトリの **Settings → Rules → Rulesets** である。非公開の Free プランでは ruleset を作れない。公開の直後に設定する。

Dependabot は [`.github/dependabot.yml`](../.github/dependabot.yml) で npm、cargo、github-actions を週次に見る。`@tauri-apps/cli` の配下のバイナリが本体と別の版になると、ビルドが読むのは本体側のままなので、`@tauri-apps/cli` と `@tauri-apps/cli-*` は一つのグループにして同じ pull request で上げる。脆弱性の報告は [SECURITY.md](../SECURITY.md) に従う。

Release ワークフローは GitHub 環境 `release` を使う。環境は **Settings → Environments → release** で作る。Required reviewers は、プランによっては非公開リポジトリでは使えない。使えないときは承認なしで Release が走る。使えるときは管理者を Required reviewers に入れ、Actions が自分で承認できない設定にする。

### コミットのメールアドレス

GitHub の **Settings → Emails** で、コミット用の noreply アドレス（`49135353+shkobayashi@users.noreply.github.com`）を有効にする。

このリポジトリだけ noreply を使う例:

```bash
git config --local user.email '49135353+shkobayashi@users.noreply.github.com'
git config --local user.name 'shkobayashi'
```

履歴に残したくないメールを直すときは、mirror のバックアップを取ったあと `git filter-repo` を使う。mailmap の形式は **正本（左）→ 履歴に残っているアドレス（右）** である。

```
shkobayashi <49135353+shkobayashi@users.noreply.github.com> shkobayashi <shkobayashi@abeam.com>
```

書き換え後は `main`、`develop`、必要なブランチとタグ `v*` を force push する。`git push --mirror` は使わない。手元のクローンは `git fetch origin --prune` のあと `git reset --hard origin/develop` などで揃える。

force push のあとも、マージ済み pull request や GitHub のキャッシュから古いコミットが辿れることがある。公開前に [Remove cached views and references to sensitive data](https://support.github.com/contact?tags=rr-remove-sensitive-data) から削除を依頼する。

### リポジトリを public にする

```bash
gh repo edit shkobayashi/schedule-viewer --visibility public
```

公開後は、Dependabot alerts、secret scanning、Code scanning（既定セットアップ）、非公開の脆弱性報告を有効にする。フォークからの pull request でワークフローを走らせるときは、初回は承認が要る設定にする。

## リリースとバージョン

### ダウンロード

Ubuntu の安定版は [GitHub Releases](https://github.com/shkobayashi/schedule-viewer/releases) の Latest から取得する。Windows の安定版は [Microsoft Store](https://apps.microsoft.com/detail/9PP41TRJ8ZT8) から入手する。Pre-release は実機確認用である。

- **Ubuntu 22.04 以降 (amd64)**: `schedule-viewer_X.Y.Z_amd64.deb` をダウンロードし、`sudo apt install ./schedule-viewer_X.Y.Z_amd64.deb`。ベータの deb を入れたあとに安定版へ移すときは、先にベータの deb を外す
- **Windows (x64)**: [Microsoft Store](https://apps.microsoft.com/detail/9PP41TRJ8ZT8) から入手する
- **macOS (Apple Silicon)**: `schedule-viewer_X.Y.Z_aarch64.dmg` をダウンロードし、アプリケーションフォルダへ入れる。初回起動の手順は Release 本文を参照する

Intel Mac では、下の「配布用ビルド」でローカルビルドする。

### Windows のコード署名（ベータの NSIS）

Pre-release の Windows インストーラ（NSIS）へ、自己署名とタイムスタンプを付ける。秘密鍵はリポジトリに置かず、GitHub の secret に置く。公開用の証明書（`.cer`）はその Pre-release に添付する。知り合いの PC で発行元を示すための手順である。有料のコード署名証明書は使わない。安定版の Windows は Microsoft Store が署名する。

初回だけ、次の手順を上から順に実行する。証明書を作るのは、使っている OS の見出しだけを選び、もう一方は飛ばす。

1. 作業用のディレクトリを、リポジトリの外に作る。`.pfx` と秘密鍵はここにだけ置く。

```bash
mkdir -p "$HOME/schedule-viewer-codesign"
cd "$HOME/schedule-viewer-codesign"
```

Windows の PowerShell では、次のようにする。

```powershell
New-Item -ItemType Directory -Force -Path "$HOME\schedule-viewer-codesign" | Out-Null
Set-Location "$HOME\schedule-viewer-codesign"
```

#### Windows で証明書を作る

管理者の PowerShell で、作業ディレクトリにいることを確認してから、次を順に実行する。

2. コード署名用の自己署名証明書を作る。表示名は `schedule-viewer`、有効期限は 5 年である。

```powershell
$cert = New-SelfSignedCertificate `
  -Subject "CN=schedule-viewer" `
  -KeyAlgorithm RSA `
  -KeyLength 3072 `
  -HashAlgorithm SHA256 `
  -NotAfter (Get-Date).AddYears(5) `
  -CertStoreLocation "Cert:\CurrentUser\My" `
  -Type CodeSigningCert
$cert.Thumbprint
```

`Thumbprint` が 40 文字の英数字で表示されれば、このステップは完了である。メモしておく（あとでストアから証明書を消すときに使う）。

3. エクスポート用のパスワードを決める。GitHub secret `WINDOWS_CERTIFICATE_PASSWORD` に入れる値である。画面には出さない。

```powershell
$exportPassword = Read-Host "Export password (for WINDOWS_CERTIFICATE_PASSWORD)" -AsSecureString
```

4. 秘密鍵付きの `.pfx` を書き出す。

```powershell
Export-PfxCertificate `
  -Cert "Cert:\CurrentUser\My\$($cert.Thumbprint)" `
  -FilePath "$HOME\schedule-viewer-codesign\schedule-viewer-codesign.pfx" `
  -Password $exportPassword
```

`schedule-viewer-codesign.pfx` ができていれば、このステップは完了である。

5. CI が復元する形式のテキストにする。

```powershell
certutil -encode "$HOME\schedule-viewer-codesign\schedule-viewer-codesign.pfx" "$HOME\schedule-viewer-codesign\schedule-viewer-codesign.pfx.txt"
```

`schedule-viewer-codesign.pfx.txt` の先頭が `-----BEGIN`、末尾が `-----END` で終わっていれば、このステップは完了である。

#### macOS で証明書を作る

ターミナルで、作業ディレクトリにいることを確認してから、次を順に実行する。

2. 秘密鍵と証明書を作る。表示名は `schedule-viewer`、有効期限は 5 年である。

```bash
openssl req -x509 -newkey rsa:3072 -sha256 -days 1825 -nodes \
  -keyout schedule-viewer-codesign.key.pem \
  -out schedule-viewer-codesign.cert.pem \
  -subj "/CN=schedule-viewer" \
  -addext "keyUsage=digitalSignature" \
  -addext "extendedKeyUsage=codeSigning"
```

`schedule-viewer-codesign.key.pem` と `schedule-viewer-codesign.cert.pem` ができていれば、このステップは完了である。

3. エクスポート用のパスワードを決める。GitHub secret `WINDOWS_CERTIFICATE_PASSWORD` に入れる値である。

4. 秘密鍵付きの `.pfx` を書き出す。パスワードの入力を求められたら、手順 3 の値を入れる。

```bash
openssl pkcs12 -export \
  -inkey schedule-viewer-codesign.key.pem \
  -in schedule-viewer-codesign.cert.pem \
  -out schedule-viewer-codesign.pfx
```

`schedule-viewer-codesign.pfx` ができていれば、このステップは完了である。

5. CI の `certutil -decode` で `.pfx` に戻せるテキストにする。`BEGIN CERTIFICATE` から `END CERTIFICATE` までを含める。

```bash
{
  echo "-----BEGIN CERTIFICATE-----"
  openssl base64 -in schedule-viewer-codesign.pfx | fold -w 64
  echo "-----END CERTIFICATE-----"
} > schedule-viewer-codesign.pfx.txt
```

`schedule-viewer-codesign.pfx.txt` の先頭が `-----BEGIN CERTIFICATE-----`、末尾が `-----END CERTIFICATE-----` であれば、このステップは完了である。

#### secret を登録する

6. リポジトリのルートで、GitHub CLI が `shkobayashi/schedule-viewer` を指していることを確認する。`schedule-viewer-codesign.pfx.txt` の**中身全体**を secret `WINDOWS_CERTIFICATE` に入れる。

```bash
cd /path/to/schedule-viewer
gh secret set WINDOWS_CERTIFICATE < "$HOME/schedule-viewer-codesign/schedule-viewer-codesign.pfx.txt"
```

7. 手順 3 で決めたパスワードを secret `WINDOWS_CERTIFICATE_PASSWORD` に入れる。引数にパスワードを書かず、プロンプトへ入力する。

```bash
gh secret set WINDOWS_CERTIFICATE_PASSWORD
```

8. 登録を確認する。値は表示されない。次の一覧に `WINDOWS_CERTIFICATE` と `WINDOWS_CERTIFICATE_PASSWORD` があれば、このステップは完了である。

```bash
gh secret list
```

Release ワークフローは、ビルド前に `.pfx` を復元し、証明書ストアへ取り込んだあと、Tauri が NSIS へ署名する。拇印は `src-tauri/tauri.conf.json` には書かず、CI だけが渡す。タイムスタンプは `http://timestamp.digicert.com`（RFC 3161）を使う。証明書の期限のあとでも、署名は有効なままである。

9. 作業ディレクトリの `.pfx`、`.pfx.txt`、秘密鍵（`.pem`）を消す。

```bash
rm -f "$HOME/schedule-viewer-codesign/"*.pfx "$HOME/schedule-viewer-codesign/"*.pfx.txt "$HOME/schedule-viewer-codesign/"*.pem
```

Windows で個人ストアへ証明書を入れた場合は、手順 2 の拇印を指定して消す。

```powershell
Remove-Item "Cert:\CurrentUser\My\<Thumbprint>"
Remove-Item -Force "$HOME\schedule-viewer-codesign\schedule-viewer-codesign.pfx", "$HOME\schedule-viewer-codesign\schedule-viewer-codesign.pfx.txt" -ErrorAction SilentlyContinue
```

次は、下の「`main` に載せる前のバージョン上げ」である。`main` へ載せる時点で secret が無いと、Windows の Release ジョブは署名に失敗する。

### 更新用の署名鍵

GitHub Release の deb と NSIS に、Tauri アップデータ用の署名を付ける。秘密鍵はリポジトリに置かず、GitHub の secret に置く。公開鍵は [src-tauri/tauri.conf.json](../src-tauri/tauri.conf.json) の `plugins.updater.pubkey` に書く。これは Windows のコード署名（`WINDOWS_CERTIFICATE`）とは別の鍵である。

初回だけ、次の手順を上から順に実行する。

1. 作業用のディレクトリを、リポジトリの外に作る。

```bash
mkdir -p "$HOME/schedule-viewer-updater"
```

2. リポジトリ直下で鍵を発行する。パスワードを聞かれたら、空のまま Enter を押す。この鍵にパスワードは付けない。

```bash
cd /path/to/schedule-viewer
npm run tauri signer generate -- -w "$HOME/schedule-viewer-updater/schedule-viewer-updater.key"
```

`schedule-viewer-updater.key` ができ、公開鍵の文字列が表示されれば、このステップは完了である。表示された公開鍵だけを `plugins.updater.pubkey` に書く。秘密鍵の中身は、設定ファイル、コミット、Issue には残さない。

3. `gh` が `shkobayashi/schedule-viewer` を指していることを確認する。秘密鍵ファイルの中身全体を secret `TAURI_SIGNING_PRIVATE_KEY` に入れる。`TAURI_SIGNING_PRIVATE_KEY_PASSWORD` は置かない。空の値を渡すと、署名の段階でパスワードが無いとして失敗する。

```bash
gh repo view --json nameWithOwner --jq .nameWithOwner
gh secret set TAURI_SIGNING_PRIVATE_KEY < "$HOME/schedule-viewer-updater/schedule-viewer-updater.key"
```

4. 登録を確認する。値は表示されない。一覧に `TAURI_SIGNING_PRIVATE_KEY` があれば、このステップは完了である。

```bash
gh secret list
```

5. 作業ディレクトリの秘密鍵を消す。

```bash
rm -f "$HOME/schedule-viewer-updater/schedule-viewer-updater.key" "$HOME/schedule-viewer-updater/schedule-viewer-updater.key.pub"
```

Release ワークフローは、ビルド前に `TAURI_SIGNING_PRIVATE_KEY` が空でないことを確認し、`src-tauri/tauri.release.json` で `createUpdaterArtifacts` を有効にする。`bundle.macOS.signingIdentity` は `-` で ad-hoc 署名のみである。パスワード用の環境変数は渡さない。安定版では、各 OS のビルドの前に `prepare-stable-github-release` が GitHub Release を作る。タグは push したコミット（`GITHUB_SHA`）を指す。より大きいメジャーの安定版が既にあるときは、ビルド前に Latest を外す。`release-deb` は `latest-linux-x86_64.json` を Release に載せる。`release-dmg` は `tauri build --bundles app,dmg` で Apple Silicon の dmg と更新用の `.app.tar.gz` を作り、`latest-darwin-aarch64.json` と `.sig` を載せる。`dmg` だけでは更新用の `.app.tar.gz` は出ない。Pre-release の `release-windows-nsis` は `latest-windows-x86_64.json` と `.cer` を載せる。Pre-release でもその版の Release に `latest.json` と `SHA256SUMS` を添付するが、GitHub の Latest は付けず、同じメジャー用 `updater-X` の `latest.json` も更新しない。安定版の `checksums` は `latest-linux-x86_64.json` と `latest-darwin-aarch64.json` を `latest.json` にまとめ、[scripts/publish-updater-channel.ts](../scripts/publish-updater-channel.ts) で `updater-X` を更新し、より大きいメジャーが無いときだけ [scripts/finalize-stable-github-release-latest.ts](../scripts/finalize-stable-github-release-latest.ts) で Latest を付ける。`checksums` は deb と dmg の成功を待ち、Store 提出の成否では止まらない。手元の `npm run tauri build` は、更新用の署名ファイルを作らない。

デスクトップ版の自動更新は、入っている版のメジャー用 `updater-X` の `latest.json` を見る。確認先の URL は `tauri.conf.json` にビルドごとに入る。この確認先を含む版を入れたあとから効く。それより前の版は `releases/latest` を見るため、次のメジャーへ自動で進み得る。次のメジャーを出す前に、今のメジャーの安定版として `updater-X` を配る。

`main` へ載せる時点でこの secret が無いと、Release ジョブは失敗する。

### `main` に載せる前のバージョン上げ

ベータの Windows NSIS を出す変更を `release/**` に載せるときは、先に「Windows のコード署名」の secret 登録が終わっていること。安定版を `main` に載せるときは、「Microsoft Store への自動提出」の secret 登録が終わっていること。自動更新を含む変更を載せるときは、「更新用の署名鍵」の secret 登録も終わっていること。

実機で Windows または Ubuntu のインストーラを見てから配りたい版は、下の「アルファリリース」または「ベータリリース」で Pre-release として出す。実機確認が要らない変更は、今までどおり `develop` から `main` へ載せる。

`develop` を `main` にマージする直前に、リポジトリ直下でバージョンを1回だけ上げる。版は `X.Y.Z` である（`-beta.N` は付けない）。

- 公開する契約を次のメジャーまで守るとき: `npm run version:bump -- major`
- 前回リリース以降に feature が入っている: `npm run version:bump -- minor`
- fix だけのとき: `npm run version:bump -- patch`

`npm run version:check` で `package.json` / `package-lock.json` / `src-tauri/tauri.conf.json` / `src-tauri/Cargo.toml` / `src-tauri/Cargo.lock` の番号が揃っていることを確認してから、そのコミットを `develop` に入れて `main` にマージする。`main` へ push されると `vX.Y.Z` タグ付きの安定版 Release が作られる。同じバージョンのタグが別のコミットを指している場合は、先にバージョンを上げてから再度マージする。タグが同じコミットを指しているときは、失敗した Release ジョブを同じタグのまま再実行できる。

変更の要約は、そのバージョン上げのコミットで [CHANGELOG.md](../CHANGELOG.md) に書く。公開する版の節へ移すときは、対応する Issue がある項目の末尾に `(#番号)` を書く。番号が複数あるときは `(#155) (#156)` のように並べる。対応する Issue が無い項目は番号を書かない。`[Unreleased]` の項目には書かなくてよい。

Release ワークフローは、安定版では各 OS のビルドが同じダウンロード手順だけを `releaseBody` に載せる。`checksums` ジョブが [scripts/build-release-notes.ts](../scripts/build-release-notes.ts) で接頭文のあとにその版の CHANGELOG 節を足し、`gh release edit` で本文を確定する。CHANGELOG にその版の節が無いときはジョブが失敗し、本文はダウンロード手順のまま残る。番号が無い項目があっても本文は作り、番号がある項目だけ GitHub のリンクにする。Pre-release では CHANGELOG を読まず、アルファは [scripts/release-body-alpha.md](../scripts/release-body-alpha.md)、ベータは [scripts/release-body-beta.md](../scripts/release-body-beta.md) の短い文だけを載せる。

### アルファリリース

機能がまだ増える段階の確認用である。同じ `release/X.Y.Z` ブランチで **アルファ → ベータ → 安定版** の順に進める。版の順序は semver 上 `alpha.N` ＜ `beta.N` ＜ 安定版である。

1. `develop` から `release/X.Y.Z` を切る
2. 今の番号が出したい安定版と同じなら `npm run version:bump -- alpha` だけで `X.Y.Z-alpha.1` にする。まだ 1.x のままなら、先に `npm run version:bump -- major`（または `minor`、`patch`）してから `alpha` を実行する
3. インストーラが要るコミットをこのブランチへ push する。検査のあと環境 `release` の承認を経て、deb、dmg、Windows NSIS が Pre-release として出る。タグは `vX.Y.Z-alpha.N` である。Microsoft Store への MSIX 提出は行わない。GitHub の Latest も付けない。利用者は Release ページからインストーラを取る。Windows と Ubuntu では、設定の「更新」から、入っている版より新しい公開 Pre-release（アルファまたはベータ）の、この OS 用インストーラを別名保存できる
4. アルファのあいだに直す不具合は `release/X.Y.Z` に入れる。直すたびに `npm run version:bump -- alpha` で `N` を増やして push する。`develop` で進めた別の機能は、そのアルファに混ぜない。同じ修正は `develop` にも入れる
5. 機能追加を一段落させたら、次のベータへ進む。`npm run version:bump -- beta` を実行する。アルファからは `X.Y.Z-beta.1` になる（`alpha.N` の続きにはしない）
6. 以降は「ベータリリース」の手順 3 から 7 まで行う。`stable` はベータからだけ実行できる

### ベータリリース

統合ブランチは `develop` と `main` である。確認用の版は、その版だけの `release/X.Y.Z` から Pre-release として出す。機能がまだ増える段階は、先に「アルファリリース」を行う。

1. `develop` から `release/X.Y.Z` を切る（アルファを省略してベータから始めてもよい）
2. 今の番号が出したい安定版と同じなら `npm run version:bump -- beta` だけで `X.Y.Z-beta.1` にする。アルファから進むときも手順 2 は同じ `beta` である。違うときは、目的の番号になるまで `npm run version:bump -- major`（または `minor`、`patch`）を実行してから `beta` を実行する
3. インストーラが要るコミットをこのブランチへ push する。検査のあと環境 `release` の承認を経て、deb、dmg、NSIS が Pre-release として出る。タグは `vX.Y.Z-beta.N` である。Pre-release を使ってよい人は、その Release のページからインストーラを取る。Windows と Ubuntu のデスクトップ版では、設定の「更新」から、入っている版より新しい公開 Pre-release の、この OS 用インストーラを別名保存できる
4. ベータのあいだに直す不具合は `release/X.Y.Z` に入れる。直すたびに `npm run version:bump -- beta` で `N` を増やして push する。`develop` で進めた別の機能は、そのベータに混ぜない
5. 確認が終わったら `npm run version:bump -- stable` で接尾辞を外し、[CHANGELOG.md](../CHANGELOG.md) の版の節を今の手順で書く。この push では Release ワークフローが失敗する（`release/X.Y.Z` に安定版の番号は載せない）
6. `release/X.Y.Z` を `main` へマージする。`main` への push が安定版になり、Latest と自動更新の対象になる
7. 1.x では、`release/X.Y.Z` に入れた修正を `develop` へ戻し、`release/X.Y.Z` ブランチを消す。次メジャーの戻し先は、出荷の手順の最後に従う

次の push は検査で失敗し、Release は作られない。

- 版番号に `-alpha.N` または `-beta.N` がある `main`
- 版番号に接尾辞が無い `release/X.Y.Z`（ベータ手順 5 の push）
- ブランチ名が `release/X.Y.Z` ではない（例: `release/1.5.0-beta.1`）
- ブランチの番号と版から接尾辞を外した番号が違う
- 同じタグが別のコミットを指している版を、もう一度新規に作ろうとしたとき

Pre-release を手で入れたあとも、同じメジャーの `updater-X` を見る。入っている版より古い安定版へは進まない。次のメジャーへは自動では進まない。次の `alpha.N` や `beta.N` は自動では入らない。Pre-release の版は `updater-X` を更新しないため、自動更新で Pre-release へ進むことはない。自動更新の版比較は semver である。接尾辞を外した安定版が出て、自動更新がオンなら、判定上は Pre-release より新しい版として入れ直しが始まる。Ubuntu では deb の入れ直しで進む。Windows の GitHub 版（入っている NSIS と Pre-release）は、安定版へは Microsoft Store から入れ直す。より大きいメジャーの安定版を出したあとに、小さいメジャーの安定版を出しても、GitHub の Latest は大きいメジャーのままである。

Ubuntu では deb の版比較は Debian の規則である。`X.Y.Z-alpha.N` と `X.Y.Z-beta.N` は同じ番号の `X.Y.Z` より新しいため、Pre-release の deb が入っている状態で安定版の deb を `apt install` すると、`dpkg` がダウングレードとして拒否する。手で安定版へ移すときは、先に Pre-release の deb を外してから安定版を入れる。

### Release 後に証明書を入れる（ベータの NSIS）

Pre-release で Windows インストーラを出したあと、知り合いの Windows PC で次を上から順に実行する。証明書を入れた PC だけで、インストーラの発行元が `schedule-viewer` と表示される。入れていない PC では、これまでどおり SmartScreen の確認が出る。安定版の Windows は Microsoft Store から入れる。

1. [GitHub Releases](https://github.com/shkobayashi/schedule-viewer/releases) から、対象の Pre-release を開き、`schedule-viewer-codesign.cer` をダウンロードする。

2. 管理者の PowerShell で、ダウンロードした `.cer` を「信頼されたルート証明機関」と「信頼された発行元」の両方へ入れる。

```powershell
$cer = "C:\path\to\schedule-viewer-codesign.cer"
Import-Certificate -FilePath $cer -CertStoreLocation Cert:\LocalMachine\Root
Import-Certificate -FilePath $cer -CertStoreLocation Cert:\LocalMachine\TrustedPublisher
```

エラーが出ず、両方のストアに `schedule-viewer` が見えれば、このステップは完了である。ルートへの取り込みが拒否されたときは、「Windows のコード署名」の証明書を作り直し、secret を差し替えてから Release を出す。

3. 同じ Release の `schedule-viewer_*_x64-setup.exe` を実行し、プロパティまたは実行時の表示で発行元が `schedule-viewer` になることを確認する。

## アプリアイコン

ランチャー用の原画は `src-tauri/icons/icon.svg`（1024px）である。Mac、Windows、Ubuntu は同じ絵を使う。地は画面のインディゴ（`#4C5FD5`）の角丸で、キャンバスの端までは塗らない。白い横棒はガントの一行、その上を横切る短いコーラル（`#E2542A`）は今日の線である。文字と目盛りは入れない。光は左上からだけにして、面に薄いハイライトを乗せる。Store 版のタスクバーで角の外を透明にするファイルは、下の「Microsoft Store 用 MSIX」でパッケージに入れる。

絵を変えたときは、リポジトリ直下で次を実行する。

```bash
npm run tauri icon src-tauri/icons/icon.svg
rm -rf src-tauri/icons/android src-tauri/icons/ios
```

このコマンドが、`src-tauri/tauri.conf.json` の `bundle.icon` にある PNG と `icon.icns`、`icon.ico`、Windows 用の Square ロゴを原画から作り直す。`android` と `ios` も同時にできる。配布はデスクトップだけなので、その二つのディレクトリは削除する。macOS 26 の Icon Composer 用レイヤーは、三つの OS でこの一枚が使えることを確認してから別に足す。

## 配布用ビルド

パッケージは、動かしたい OS の上で作る。Mac 用は Mac、Windows 用は Windows、Ubuntu 用は Ubuntu でビルドする。できたファイルの CPU は、ビルドしたマシンと同じになる。一般的な PC は x86_64、Apple Silicon の Mac は arm64 である。

[開発環境](#開発環境) で、ビルドする OS の Node.js、Rust、追加パッケージを入れてから、リポジトリ直下で次を実行する。

```bash
npm install
npm run tauri build
```

成果物は `src-tauri/target/release/bundle/` に出る。ファイル名に入るバージョンは [`npm run version:check`](#main-に載せる前のバージョン上げ) で揃えている番号である。初回は依存のコンパイルで時間がかかる。

配布パッケージには `.cursor/skills/write-schedule/`、`.cursor/skills/write-members/`、`.cursor/skills/write-calendar/`、`.cursor/skills/write-workspace/`、`.cursor/skills/write-fields/`、`.cursor/skills/write-colors/`、`.cursor/skills/schedule-talk/`、`.cursor/skills/how-to/`（`manual/` に画像を除いたマニュアル6ファイル）が `json-skills/` として同梱される。deb や NSIS などのインストーラーは、これらをホームやプロジェクトへコピーしない。利用者が置くのは、デスクトップ版の設定「JSON作成スキルを置く」からである。

### Ubuntu

Ubuntu 22.04 以降。システムパッケージは [Ubuntu の開発環境](#ubuntu) で入れてある。

`npm run tauri build` のあと、deb を入れて起動する。x86_64 の例:

```bash
sudo apt install ./src-tauri/target/release/bundle/deb/schedule-viewer_X.Y.Z_amd64.deb
schedule-viewer
```

arm64 でビルドしたときは `schedule-viewer_X.Y.Z_arm64.deb` になる。DevContainer を Apple Silicon 上の Linux で使っている場合は arm64 向けになる。配布先の Ubuntu が x86_64 なら、そのマシンでビルドする。

インストールせずに起動する AppImage もできる。x86_64 では `x86_64`、arm64 では `aarch64` がファイル名に入る。

```bash
chmod +x src-tauri/target/release/bundle/appimage/schedule-viewer_X.Y.Z_x86_64.AppImage
./src-tauri/target/release/bundle/appimage/schedule-viewer_X.Y.Z_x86_64.AppImage
```

同じビルドで RPM も `bundle/rpm/` にできる。Ubuntu では deb を使う。

### macOS

macOS Catalina (10.15) 以降。Command Line Tools、Node.js、Rust は [macOS の開発環境](#macos) で入れてある。

`npm run tauri build` のあと、ビルドした Mac で起動する:

```bash
open src-tauri/target/release/bundle/macos/schedule-viewer.app
```

ほかの Mac に渡すときは、ディスクイメージを開いて Applications に入れる。

- Apple Silicon: `src-tauri/target/release/bundle/dmg/schedule-viewer_X.Y.Z_aarch64.dmg`
- Intel: `src-tauri/target/release/bundle/dmg/schedule-viewer_X.Y.Z_x64.dmg`

GitHub Releases の dmg は Developer ID による署名と公証をしない。初回起動では Gatekeeper の警告が出ることがある。手順は [scripts/release-body-prefix.md](../scripts/release-body-prefix.md) と同じである。手元ビルドの `.app` はビルドした Mac 上ではそのまま開ける。別の Mac へ手元ビルドの dmg を渡すときも、Release 本文と同じ初回起動の手順で開く。

### Windows

Windows 10（バージョン 1803 以降）または Windows 11。C++ Build Tools、WebView2、Node.js、Rust は [Windows の開発環境](#windows) で入れてある。

`npm run tauri build` のあと、できたインストーラを実行し、スタートメニューの schedule-viewer から起動する。x86_64 の例:

- `src-tauri\target\release\bundle\nsis\schedule-viewer_X.Y.Z_x64-setup.exe`
- `src-tauri\target\release\bundle\msi\schedule-viewer_X.Y.Z_x64_en-US.msi`

ARM の Windows では `x64` の部分が `arm64` になる。インストーラを使わず、ビルドした PC でそのまま試す場合:

```powershell
.\src-tauri\target\release\schedule-viewer.exe
```

手元の `npm run tauri build` ではインストーラへ署名しない。署名するのは GitHub Release の NSIS である。公開用証明書の入れ方は、上の「Release 後に証明書を入れる」にある。

MSI の作成で `failed to run light.exe` と出たときは、Windows のオプション機能で VBSCRIPT を有効にする。

### Microsoft Store 用 MSIX

Partner Center の Product identity と同じ名前で、安定版だけ MSIX を作る。Tauri は MSIX を出さない。[packaging/msix/build-msix.ps1](../packaging/msix/build-msix.ps1) が `MakeAppx` で署名しないパッケージを作る。スクリプトは `target/release` の `json-skills/` と `read-screen/` を実行ファイルの隣へ入れる。`json-skills/write-schedule/SKILL.md`、`json-skills/write-members/SKILL.md`、`json-skills/write-calendar/SKILL.md`、`json-skills/write-workspace/SKILL.md`、`json-skills/write-fields/SKILL.md`、`json-skills/write-colors/SKILL.md`、`json-skills/schedule-talk/SKILL.md`、`json-skills/how-to/SKILL.md`、`json-skills/how-to/manual/user-manual.md`、`json-skills/how-to/manual/getting-started.md`、`json-skills/how-to/manual/find-by-intent.md`、`json-skills/how-to/manual/tutorial.md`、`json-skills/how-to/manual/features.md`、`json-skills/how-to/manual/privacy.md`、`json-skills/schedule-talk/references/point-by-appearance.md`、`json-skills/schedule-talk/references/screen-judgment.md`、`json-skills/schedule-talk/references/consultation-flow.md`、`read-screen/SKILL.md` のどれかが無いときは、MakeAppx の前に失敗し、MSIX を作らない。WebView2 は同梱しない。マニフェストの `PackageDependency` にも書かない。Windows 11 には WebView2 が入っている。Windows 10 で入っていない場合は、上の「Windows の開発環境」のとおり Evergreen Bootstrapper を入れる。

`Square44x44Logo.png` だけを置くと、Windows はタスクバーでロゴを色付きの板の上に縮小して描く。板の色は `#0078D4` で、角丸の外に出る。スクリプトは `icon.png` から、16、20、24、30、32、36、40、48、60、64、72、80、96、256 の各辺について、`Square44x44Logo.targetsize-<px>.png` と、同じ絵の `_altform-unplated`、`_altform-lightunplated` を作る。四隅は透明である。明るいテーマのタスクバーは `lightunplated`、暗いテーマは `unplated` を使う。続けて Windows SDK の `makepri.exe` で `resources.pri` を作り、これらの名前をパッケージのリソースに載せる。ファイルを置いただけではタスクバーは板のままである。`makepri.exe` が無いとき、または `resources.pri` に 24px、暗いテーマ用のプレートなし、明るいテーマ用のプレートなしのどれかが無いときは、MakeAppx の前に失敗する。`BackgroundColor` は `transparent` のままである。`makeappx.exe` と `makepri.exe` は Windows SDK の x64 から、新しいものを使う。

手元（Windows。Windows SDK に `makeappx.exe` と `makepri.exe` があること）:

```powershell
npm run tauri build -- --no-bundle --config src-tauri/tauri.release.json
pwsh ./packaging/msix/build-msix.ps1
```

成果物は `dist-msix/schedule-viewer_X.Y.Z.0_x64.msix` である。安定版の `main` への push では、Release ワークフローの `release-windows-store` が同じ手順のあと Microsoft Store Developer CLI で Store ID `9PP41TRJ8ZT8` へ提出する。プライバシーポリシーの URL は https://shkobayashi.github.io/schedule-viewer/privacy.html である。

### Microsoft Store への自動提出

Microsoft Store Developer CLI は、Partner Center で一度掲載したアプリの更新に使う。未掲載のまま `msstore publish` しても申請は始まらない。

安定版の Release で Store へ MSIX を出すときは、次の secret をリポジトリに登録する。いずれかが空のときは `release-windows-store` が失敗する。`checksums` は deb が成功したあと進む。Store 提出が失敗しても、Ubuntu の `latest.json` と `updater-X` の更新は止まらない。

| secret | 内容 |
| --- | --- |
| `MSSTORE_TENANT_ID` | Entra ID のテナント ID |
| `MSSTORE_CLIENT_ID` | Partner Center API に使うアプリのクライアント ID |
| `MSSTORE_CLIENT_SECRET` | 上記アプリのクライアントシークレット |
| `MSSTORE_SELLER_ID` | Partner Center の販売者 ID |

初回だけ、次の手順を上から順に実行する。

1. [Microsoft Entra 管理センター](https://entra.microsoft.com/) でアプリを登録し、クライアントシークレットを作る。Partner Center の「ユーザー管理」で、そのアプリに開発者ロールを付ける。
2. Partner Center の「アカウント設定」→「ユーザー管理」で、上記アプリが Store の提出 API を使えることを確認する。
3. リポジトリのルートで、GitHub CLI が `shkobayashi/schedule-viewer` を指していることを確認する。上の 4 つを `gh secret set` で登録する。

同じ版の Release ワークフローを再実行したとき、Partner Center が同じパッケージ版を拒否することがある。そのときはジョブが失敗する。Partner Center の提出状態を見てから再実行する。審査が終わるまで、Store 上の更新は始まらない。

## スキーマを変えるとき

スケジュール JSON の形を変えるときは [.cursor/skills/update-schedule-schema/SKILL.md](../.cursor/skills/update-schedule-schema/SKILL.md) に従う。スキーマの正本、型、意味規則（スキーマでは表せない検証）、サンプル、`write-schedule` スキルを同じ変更で揃える。

カレンダー JSON を変えるときも、`docs/calendar.schema.json`、アプリの検証、`.cursor/skills/write-calendar/` を揃える。メンバー JSON も同様に `docs/members.schema.json`、アプリの検証、`.cursor/skills/write-members/` を揃える。色の一覧 JSON も同様に `docs/colors.schema.json`、アプリの検証、`.cursor/skills/write-colors/` を揃える。

検証器は `scripts/compile-validators.mjs` がスキーマから `src/model/generated/` へ生成する。`npm run dev`、`npm run build`、`npm test` は先にこれを実行する。スキルに同梱する検証スクリプトは `npm run build:validate-skill` で作り直す。`src/model/` を変えて検証 CLI がそれを取り込むときも、スキーマを変えていなくても同じコマンドで bundle を作り直す。作り直したファイルをコミットしないと、CI のフロントジョブが落ちる。CI は、生成後の `src/model/generated/` とスキル同梱物がコミット済みの内容と一致することを `git diff --exit-code` で見る。

## ドキュメントの更新ルール

挙動や手順を変えたら、対応する文書を同じ変更に含める。

| 変えたもの | 直す文書 |
| --- | --- |
| 画面の操作や見た目 | [外部仕様](external-spec.md) と [操作マニュアル](user-manual.md) |
| 機能 ID の増減、または機能チェックリストの行の境 | [機能チェックリスト](feature-checklist.md) |
| スケジュール、メンバー、ステータス一覧、カレンダー、色の一覧、設定ファイルの JSON | [データ仕様](data-format.md) と、対応するスキル（`write-schedule`、`write-members`、`write-calendar`、`write-colors`、`write-workspace`） |
| Tauri コマンド、状態の持ち方、ディレクトリ構成 | [内部仕様](internal-spec.md) |
| 自動テストや手動で確かめる手順 | [テスト仕様](test-spec.md) |
| 開発環境、起動、CI、リリース | この文書 |
| リリースに載せる変更 | [CHANGELOG.md](../CHANGELOG.md) |

計画と経緯は [PLANNING.md](PLANNING.md) に残す。画面の挙動の説明は外部仕様に書き、PLANNING には繰り返さない。

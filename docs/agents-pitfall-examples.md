# エージェント向け事故例（サンプル索引）

[AGENTS.md](../AGENTS.md) の **8 原則** ごとに、過去に起きた型を **例** として束ねる。ライブな落とし穴の手順はスリム化した implement-change の [references/](../.cursor/skills/implement-change/references/)、機能 `AGENTS.md`、`docs/feature-notes/` にある。旧 51 の分割は履歴として [agents-implement-change-51-split.md](agents-implement-change-51-split.md) に残す。

落とし穴 ID とガード: [agents-d0-inventory.md](agents-d0-inventory.md) §3（Issue #490 作業記録は同ファイル §0–§8）。

## 原則 → 読む場所

| 原則 | 読む場所 |
| --- | --- |
| 1 | implement-change [docs.md](../.cursor/skills/implement-change/references/docs.md)、[docs-and-tests.md](agents-docs-and-tests.md)、[mcp-and-skills.md](../src/features/mcp/docs/mcp-and-skills.md) |
| 2 | implement-change [SKILL.md](../.cursor/skills/implement-change/SKILL.md)「着手前」、[tests.md](../.cursor/skills/implement-change/references/tests.md)、consult / write-* |
| 3 | implement-change [state.md](../.cursor/skills/implement-change/references/state.md)、[internal-spec.md](internal-spec.md)「コードの境界」 |
| 4 | implement-change [screen.md](../.cursor/skills/implement-change/references/screen.md)、[dialogs-menus.md](feature-notes/dialogs-menus.md)、[operation-entries.md](operation-entries.md) |
| 5 | [screen.md](../.cursor/skills/implement-change/references/screen.md)、[state.md](../.cursor/skills/implement-change/references/state.md)、[timeline-chart.md](feature-notes/timeline-chart.md)、[tauri-and-files.md](feature-notes/tauri-and-files.md)、[review-pr](../.cursor/skills/review-pr/reference.md) |
| 6 | [explain-overlay.md](../src/features/explain/docs/explain-overlay.md)、[timeline-chart.md](feature-notes/timeline-chart.md)、`src/features/bar/model/taskBarLayout.ts` と `src/shared/chart-space/model/taskBarLayout.ts` / `explainOverlayLayout.ts` のテスト（旧分割の履歴は [agents-implement-change-51-split.md](agents-implement-change-51-split.md)） |
| 7 | implement-change [tests.md](../.cursor/skills/implement-change/references/tests.md)、[docs-and-tests.md](agents-docs-and-tests.md)、[review-pr](../.cursor/skills/review-pr/reference.md) |
| 8 | implement-change [SKILL.md](../.cursor/skills/implement-change/SKILL.md)「完了条件」、[review-pr](../.cursor/skills/review-pr/SKILL.md)、[mcp-and-skills.md](../src/features/mcp/docs/mcp-and-skills.md) |

---

## 原則 1 — 同じ事実の写し

**サンプル:** 入口表と `operation-entries`、19 図と `capture:manual-screenshots`、`JSON_SKILL_NAMES` と MSIX 同梱、MCP ツール名と Rust、read-screen 照合句（[mcp-and-skills.md](../src/features/mcp/docs/mcp-and-skills.md)）、版番号 5 ファイル（cut-release）、MCP の接続と応答の秒数（1 つの定数で兼ねて秒数だけ変え、external-spec と internal-spec の「5 秒」が残った）、Tauri 命令と `permissions/*.toml` の `commands.allow`（許可に足さないと invoke が拒否され、黙って失敗する）。

**読む場所:** 上表の原則 1（[docs.md](../.cursor/skills/implement-change/references/docs.md)、[docs-and-tests.md](agents-docs-and-tests.md)、[mcp-and-skills.md](../src/features/mcp/docs/mcp-and-skills.md)）。implement-change「完了条件」。

---

## 原則 2 — 文書と計画の名指し

**サンプル:** 計画の手動条件を代表 1 件で済ませない、フィクスチャが誤計算でも通る、write-* で ID を推測しない。

**読む場所:** 上表の原則 2（着手前、[tests.md](../.cursor/skills/implement-change/references/tests.md)）、consult / write-* スキル。

---

## 原則 3 — 依存と循環

**サンプル:** model に UI ロジック、循環解消で葉モジュールへ型を出す（`documentSnapshot.ts` 等）、Konva Layer の増やし方（[timeline-chart.md](feature-notes/timeline-chart.md)）。

**読む場所:** 上表の原則 3（[state.md](../.cursor/skills/implement-change/references/state.md)）。**ガード:** lint、madge baseline（P-CI-03）、review-pr「挙動を変えた・ファイルを移した」（P-AG-04）。

---

## 原則 4 — 操作の入口

**サンプル:** 文末の動詞が新入口に掛かる、macOS メニューから二重ダイアログ（[dialogs-menus.md](feature-notes/dialogs-menus.md)）、全入口で入力確定（[screen.md](../.cursor/skills/implement-change/references/screen.md)）。

**読む場所:** 上表の原則 4（[screen.md](../.cursor/skills/implement-change/references/screen.md)、[dialogs-menus.md](feature-notes/dialogs-menus.md)）、[agents-doc-update-map.md](agents-doc-update-map.md) の段落の主語。**ガード:** `npm run check:operation-entries`（P-CI-06）。

---

## 原則 5 — 「今の操作」の持ち主

**サンプル:** Konva `click` と右ボタン、pointer capture、`pointerup` 確定（[timeline-chart.md](feature-notes/timeline-chart.md)）、IME（[screen.md](../.cursor/skills/implement-change/references/screen.md)）、起動復旧と `fileBusy`（[tauri-and-files.md](feature-notes/tauri-and-files.md)）、世代番号（[state.md](../.cursor/skills/implement-change/references/state.md)）、試し行と文書行（[explain-overlay.md](../src/features/explain/docs/explain-overlay.md)）、起動復旧の前面（`setup` 中の `set_focus` のあとに前面を記録しても、イベントループ開始後の OS のフォーカスで上書きされる）、起動中アプリの試験の起動待ち（前面にシードタスクが載ったことや窓が見えたことを起動復旧の終わりとみなし、`startupSettled=false` の窓へ操作を送っていた。全窓の `startupSettled=true` を待つ。#616）、吹き出しの箱操作を共有フックへ出したあと、`buttons` の主ボタンが無い `pointermove` で箱の移動と幅だけを取り消し、左一覧の付け替え待ちと進行中の付け替えを残していた（#644）。

**読む場所:** 上表の原則 5（[timeline-chart.md](feature-notes/timeline-chart.md)、[tauri-and-files.md](feature-notes/tauri-and-files.md)、[screen.md](../.cursor/skills/implement-change/references/screen.md)、[state.md](../.cursor/skills/implement-change/references/state.md)）。

---

## 原則 6 — 幾何とトークン

**サンプル:** `--s` / palette / fontStack（[screen.md](../.cursor/skills/implement-change/references/screen.md)）、`menuShiftForRect`（[dialogs-menus.md](feature-notes/dialogs-menus.md)）、layout 戻り値の二重記述禁止と `dateToX` と `scrollX`（[explain-overlay.md](../src/features/explain/docs/explain-overlay.md)）、強調行を描画前に（[filters-candidates.md](../src/features/filter/docs/filters-candidates.md)）。

**読む場所:** 上表の原則 6（[explain-overlay.md](../src/features/explain/docs/explain-overlay.md)、[timeline-chart.md](feature-notes/timeline-chart.md)）、implement-change [screen.md](../.cursor/skills/implement-change/references/screen.md) / [state.md](../.cursor/skills/implement-change/references/state.md)。

---

## 原則 7 — テストと手動

**サンプル:** jsdom の `offsetParent`、Konva/Tauri は手動、計画語とテスト名の対応表、誤計算でも通る入力の禁止（[tests.md](../.cursor/skills/implement-change/references/tests.md)、[docs-and-tests.md](agents-docs-and-tests.md)）。画面の見出しは部品の定数を期待にせず、出す文を書く。重複試験を消すときは、残す試験が同じ当たり（上辺・角・箱自身・別文字）と、同じ開始状態（選択済みの中身ドラッグ）を実際に操作しているかを本文で見る。検査が「再帰的に走査する」と書いてあるときは、入れ子の未掲載試験でも落ちることを試験する。回帰表の行へ試験名を足すときは、閉じ `|` の前の行き先セルへ入れ、閉じたあとに続けない。

**読む場所:** 上表の原則 7（[tests.md](../.cursor/skills/implement-change/references/tests.md)、[docs-and-tests.md](agents-docs-and-tests.md)）、[review-pr](../.cursor/skills/review-pr/reference.md)「試験を足した・直した・消した」。

---

## 原則 8 — スキルと再発防止

**サンプル:** レビューその場で直さず SKILL へ、write-* にアプリ手順を書かない、短縮は inventory 対応、consultation-flow の手順順と MSIX reference 同梱（[explain-overlay.md](../src/features/explain/docs/explain-overlay.md)）。

**読む場所:** 上表の原則 8（implement-change「完了条件」、[review-pr](../.cursor/skills/review-pr/SKILL.md)）。**ガード:** P-AG-01（プロセス）。

---

## 新しい例の足し方

1. 該当する原則を 1 つ選ぶ（複数にまたがる場合は上の「原則 → 読む場所」表で当たる文書を足す）。
2. 同じ失敗をテスト・lint・スキーマ検査・既存 check で止められるならその検査を先に足す。足りないときだけ、再発防止の**手順**を該当する [feature-notes/](feature-notes/)・機能 AGENTS・implement-change の [references/](../.cursor/skills/implement-change/references/) へ同じ変更で追記する。短いサンプルは本ファイルへ。
3. [agents-d0-inventory.md](agents-d0-inventory.md) の pitfall 表に ID が要るときだけ §3 へ追記。

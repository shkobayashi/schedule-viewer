---
name: write-schedule
description: >-
  Creates schedule JSON files for schedule-viewer (WBS/Gantt viewer). Writes a
  file only for a new schedule, when the desktop app is not running, or when
  the user explicitly asks to write a file. While the desktop app is running,
  do not write files to update an open schedule; use MCP replace_schedule with
  this skill's output shape instead. Use for スケジュール JSON, schedule-viewer 用
  JSON, ガント用データ, or exporting tasks/milestones into the schedule-viewer format.
---

# write-schedule（schedule-viewer 用 JSON）

別プロジェクトのタスク管理情報から、schedule-viewer が読める単一 JSON を作る。この Skill フォルダだけコピーして使える。

## 参照

- 形式の正本: [schedule.schema.json](schedule.schema.json)
- 検証: `node scripts/validate-schedule.mjs <path/to/schedule.json>`

## 入力が揃っていること

次が決まっている（または既存 JSON にある）こと。足りないときは **JSON を書かず**、不足項目をユーザーに返す。

- プロジェクト `title`
- `milestoneGroups`: 帯の行。各 `id`（UUID v4）と `name`。タスクのカテゴリ・グループとは別
- `milestones`: 各 `name`, `date`, `confidence`（日付を合意したなら `committed`、まだなら `tentative`。新規なら `id` は UUID v4）, `groupId`（`milestoneGroups` のいずれか）
- 階層と並び（並び替えフィールドはない。配列順＝画面の並び）。デスクトップ版が起動しているときは、木を直す起点に MCP の `current_schedule` を読む。段の定義だけが要るときは、読み取り（`selected_task`、`selected_tasks`、`filtered_tasks`）の応答の先頭にある `levels` も使う。各要素は `name`、`meaning`、空でないときだけ `instruction`、最後の段だけ `task: true`。アプリが止まっているときは、JSON に `levels` があればそれを読み、無ければ次の三つの構造の意味だけを使う（上のまとまり、その中のまとまり、日付を持つ一つの作業）。この三つの意味は会議の内容をどの段に置くかの基準にはしない。プロジェクトごとの意味はスキル本文に書かない。定義が無いときは `categories` → `groups` → `tasks` だけを書き、`levels` は足さない。定義があるときは、その段数の `levels` と深さの合う `outline` を書く。カテゴリとグループにも `id`（新規なら UUID v4）

- 各タスク: `name`, `start`, `end`, `assigneeId`（未割当は `null`。一人はメンバー id の文字列。二人以上は入れた順の id 配列。同じ id は1回だけ）, `status`, `progress`, `confidence`（日付を合意したなら `committed`、まだなら `tentative`）, `predecessors`, `milestoneId`（なしは `null`）。任意で `colorId`（下の色の規則）, `todos`（`text` と `done` の配列。1件以上あるときだけ書く。進捗はアプリが件数から決める）, `tags`（説明用タグの配列。ユーザーから渡されたときだけ書く）, `note`（補足説明。ユーザーから渡されたときだけ書く）
- タスクとマイルストンの `confidence` が入力から分からなければ、JSON を書かず不足として返す。未確定を既定にしない
- `status` には、ユーザーから渡された **ステータス一覧** の `id` だけを使う。一覧は次の順で探す。(1) 設定ファイルに `statuses` のパスがあるときは、その JSON を読み、各項目の `id`、`name`、`role`、`description`、任意の `instruction` を使う。`schemaVersion` が 1 のときは、アプリと同じ規則で `closed` を `role` に読み替える（`not-started`・`in-progress`・`done` の `id` は `closed` より先。それ以外は `closed` が true なら `done`、false なら `started`）。(2) 設定ファイルはあるが `statuses` が無いときは、組み込みの三件（`not-started` 未着手、`in-progress` 着手済み、`done` 完了）を使う。起動中でも MCP の一覧は使わない。(3) 設定ファイルが無いときは、起動中のデスクトップ版の MCP 読み取り（`selected_task`、`selected_tasks`、`filtered_tasks`）の応答にある `statuses`（`levels` の次）。(4) どちらも無いときだけ、同じ三件から選ぶ。選ぶ材料は `description` である。`name` は画面の名前であり、選ぶ定義にはしない。`role` はアプリの描き方である。同じ `role` の項目は複数あってよい。`role` が `done` だから完了、とは選ばない。二つの `description` が同じ依頼に合うときは `id` を選ばず尋ねる。合う項目が一覧に無いときは、`id` を作らず、JSON を書かずに不足として返す。項目の追加は、ユーザーが頼んだときだけ提案する（設定の「ステータス」で足す）。`instruction` が無い項目のために進捗や確認を足さない。`instruction` があるときは、選んだあとにそこに書いてあることだけを守る。進捗の数値が書いてあればその値にし、移す前に確認すると書いてあれば、移る前の項目と移った先の項目のどちらに書いてあっても、スケジュールを書く前に利用者へ尋ね、答えがあるまで書かない。`description` と `instruction` はタスクへコピーしない。ステータスの色はバーの見た目である。id を選ぶ材料にしない。選ぶ材料は description である。チームごとの文はステータス一覧の項目にあり、スキル本文には足さない
- `colorId` には、**色の一覧** の `id` だけを使う。一覧は次の順で探す。(1) 設定ファイルに `colors` のパスがあるときは、その JSON を読み、各項目の `id`、`name`、`description`、`color` を使う。起動中でも MCP の一覧は使わない。(2) 設定ファイルはあるが `colors` が無いときは、色の id を書かない。(3) 設定ファイルが無いときは、起動中のデスクトップ版の MCP 読み取り（`selected_task`、`selected_tasks`、`filtered_tasks`）の応答にある `colors`（`statuses` の次）。(4) それも空なら、色の id を書かない。id は作らない。選ぶ材料は `description` である。`name` と色の値は選ぶ定義にしない。色を付ける依頼では、文に合う項目が一つならその `id` をタスクへ書く。どれにも合わないタスクには `colorId` を書かず、既に付いていても外す。二つ以上に合いそうなタスクがあるときは、一つに決めず尋ね、答えがあるまでスケジュールを書かない。色の話でない更新では、今ある `colorId` を残す。足さないし、消さない。色を外すと頼まれたときだけキーを省く。一覧に無い id は、警告して塗らない。書いた id は残す。`description` はタスクへコピーしない。アプリは文を評価して塗らない
- `assigneeId` には、**メンバー一覧** の `id` だけを使う。一覧は次の順で探す。(1) 設定ファイルに `members` のパスがあるときは、その JSON を読み、各項目の `id`、`name`、空でないときだけ `description` を使う。起動中でも MCP の一覧は使わない。(2) 設定ファイルはあるが `members` が無いときは、担当を付ける依頼は JSON を書かず不足として返す。(3) 設定ファイルが無いときは、起動中のデスクトップ版の MCP 読み取り（`selected_task`、`selected_tasks`、`filtered_tasks`）の応答にある `members`（`colors` の次）。(4) それも空なら、担当を付ける依頼は不足として返す。id は作らない。仕事の内容から選ぶときは `description` だけを見る。表示名は、この選び方には使わない。一つに合う人だけを担当にする。二つ以上に合うときと、どれにも合わないときは尋ね、id は作らない。説明が無い人は、名指しされたときだけ担当に使う。名指しが `id` か表示名で一人に定まるときは、その `id` を使う。表示名が二人以上に当たるときは尋ねる。名指しされた人は、説明が別の人に合っていても付け替えない。`description` はタスクへコピーしない。担当は `assigneeId` だけである
- どの階層にも置けそうなものや、合う階層が無いものは、スケジュールを書かず、不足として返すか尋ねる。階層を新しく足すことと、意味を作り直すことは、利用者が頼んだときだけ。各階層の `meaning` に書くのは、そこに何を置くか。隣の階層にも置けそうなときだけ、分かれ目を一文足す。置いたあとの日付や進捗の扱いは書かない。`instruction` が無い段のために、日付や進捗の扱いを足さない。`instruction` があるときは、そこに置いたあとにそこに書いてあることだけを守る。`meaning` と `instruction` はタスクへコピーしない。起動中の更新で、今ある段への見出し追加（グループの追加など）は段数を変えない。`current_schedule` の木に指定の名前の見出しを1件足し、`replace_schedule` する。追加先が一つに定まらないときは置き換え前に尋ねる。利用者に階層ダイアログを開かせない。段を足すのは、利用者が段を足すと言ったときだけ。どの段にも置けない、だけでは段を足さない。段を足すときは、`levels` に名前と意味を入れ、入れ子も同じ段数に揃える。新しい段はタスクの直前に入れる。今タスクを持っている各枝の直下に、その段の名前の見出しを1つ入れ、今のタスクをその子へ移す。意味はその段に何を置くかを一文で書く。仮の一文で閉じたままにしない。揃った JSON は、画面の段数と違っても `replace_schedule` で置き換えられる。段数だけ足して入れ子が揃っていない JSON は拒否される
- 担当を付けるタスクには、ユーザーから渡された **メンバー id 一覧** に含まれる id だけを、入れた順に使う。同じ id を並びに2回書かない。割合や人ではない空の席は書かない。マイルストンには担当を付けない。一覧に無い人がいる場合は JSON を書かず、不足として返す
- **吹き出し（`bubbles`）**: ルートの `bubbles` である。吹き出しを新しく作るのは、利用者が吹き出しを頼んだときだけである。吹き出しの話でない更新では、`current_schedule` の `bubbles` をそのまま通す。足さない。消さない。書き換えない。行を消すときは、その行を `target` に持つ吹き出しも外す。残が0件ならキーを書かない。キーの位置は `connections` の直後、`categories` または `levels` の前である。1件以上あるときだけキーがある。新規の各要素はキー順 `id`、`target`、`anchor`、`dx`、`dy`、`width`、`text` で、地や文字色・太字・サイズ・寄せを書くときだけ `fill`、`textColor`、`bold`（`true` のみ）、`fontSize`（`"sm"` または `"lg"`。中は省略）、`textAlign`（`"center"` または `"right"`。左は省略）を `text` の直後に付ける（キー順は `fill`、`textColor`、`bold`、`fontSize`、`textAlign`。色は `#rgb` または `#rrggbb`。保存時は小文字の `#rrggbb`）である。`id` は新しい UUID で、吹き出し・カテゴリ・グループ・タスク・マイルストン・マイルストングループ・見出しの id と重複しない。`target` は `{ "kind": "row", "id": "<実在するタスク・カテゴリ・グループ・見出し行の id>" }` である。マイルストン帯の id は行の target にしない。幾何を省略するときの画面既定は、スケール前の px で `anchor` `"e"`、`dx` `12`、`dy` `-40`、`width` `160` である。`text` は利用者の言葉で、空白以外が1文字以上あること。改行可。各要素は `id`（UUID）、`target`、`anchor`（`n` `ne` `e` `se` `s` `sw` `w` `nw`）、有限の `dx` と `dy`、`width`（72 以上）、`text`、任意の `fill`、`textColor`、`bold`、`fontSize`、`textAlign` である。`updateBubble` では `bold` に `null` または `false`、`fontSize` に `null` または `"md"`、`textAlign` に `null` または `"left"` でキーを外す。存在しない行 id は不可。デスクトップ版が起動していて吹き出しだけを変える更新は、MCP の `edit_plan` の `addBubble`、`updateBubble`、`deleteBubble` を使う（文書全体の置き換えには `replace_schedule` は使わない）。新規ファイルを書いたあとは、このスキルフォルダで `node scripts/validate-schedule.mjs <file>` を実行する
- **繋がり（`connections`）**: 繋がりはルートの `connections` である。predecessors とは別で、日の前後は見ない。日程は動かさない。色、太さ、ふくらみは JSON に書かない。各要素は `taskIds`（実在タスクの UUID がちょうど2つ。同じ id は不可。並びは方向ではない）と `label`（前後の空白を除いて1文字以上）である。taskIds の順だけが違うときは同じ組である。同じ組は1つだけである。足すのは、その組が無いときだけである。自分自身とは組まない。相手が一つに定まらないとき、言葉が空または空白だけのときは、JSON を書かず理由を返す。言葉を変えるときは、同じ組の `label` だけを変える。組を外すときはその要素を除く。残が0件ならキーを書かない。空配列は書かない。繋がりの話でない更新では、`current_schedule` にある `connections` をそのまま残す。足さないし、消さないし、taskIds の順も変えない。タスクを消すときは、その id を含む繋がりも外す。残ったタスク同士はつなぎ直さない。キーの位置は `milestones` のあと、`categories` または `levels` の前である。読むのは `current_schedule` のルート `connections` である。1件以上あるときだけキーがある。`selected_task`、`selected_tasks`、`filtered_tasks` には載らない

日付・担当・期間を推測で埋めない。メンバー JSON ファイル自体はこの Skill では生成しない（`write-members` で作り、アプリ側で取り込む）。

## 出力形

```json
{
  "schemaVersion": 9,
  "title": "プロジェクト名",
  "milestoneGroups": [{ "id": "<uuid>", "name": "マイルストン" }],
  "milestones": [{ "id": "<uuid>", "name": "...", "date": "YYYY-MM-DD", "confidence": "committed", "groupId": "<milestone-group-uuid>" }],
  "connections": [{ "taskIds": ["<uuid-a>", "<uuid-b>"], "label": "関係の言葉" }],
  "categories": [{
    "id": "<uuid>",
    "name": "カテゴリ",
    "groups": [{
      "id": "<uuid>",
      "name": "グループ",
      "tasks": [{
        "id": "<uuid>",
        "name": "...",
        "start": "YYYY-MM-DD",
        "end": "YYYY-MM-DD",
        "assigneeId": "member-id-or-null",
        "status": "not-started",
        "progress": 0,
        "confidence": "committed",
        "predecessors": [],
        "milestoneId": null
      }]
    }]
  }]
}
```

- `status`: ステータス一覧の `id`（上の規則）。一覧が無いときは `not-started` | `in-progress` | `done`
- `colorId`: 色の一覧の `id`（上の規則）。色なしはキーを書かない
- `progress`: 0〜100 の整数。`todos` が無いタスクだけ手で置く。`todos` があるタスクではアプリが済んだ件数を全体で割った整数に置き換える。スキルが書いた `progress` では置き換えない。`todos` を消すときは `todos` キーを省き、残す進捗を `progress` に書く
- `todos`: 各要素は `text`（1文字以上、改行なし）と `done`（真偽）。読み取りツールの応答にも載る
- `confidence`: タスクとマイルストンの `tentative`（未確定）| `committed`（確定）。着手や進捗とは独立。日付を合意したかどうかが分からなければ書かない
- `predecessors`: 先行タスクの `id` の配列（後続は各タスクの `predecessors` から導かれる）
- `connections`: 任意。1件以上あるときだけ書く（上の繋がりの規則）。例は `milestones` の直後
- `bubbles`: 任意。1件以上あるときだけ書く（上の吹き出しの規則）。例は `connections` の直後
- タスク期間は **終了日を含む**（`end` は開始日以降。1 日だけなら `start` と `end` を同じ日にする）
- カテゴリ、グループ、タスク、マイルストン、マイルストングループの ID は文書内で重複しない UUID。カテゴリ名は文書内で重複しない。グループ名は同じカテゴリの中で重複しない。マイルストングループの名前は、その中で重複しない
- `assigneeId` はメンバー一覧の `id`（UUID である必要はない）。未割当は `null`。一人は id の文字列。二人以上は入れた順の id 配列。空の配列は書かない
- `tags` はユーザーから渡されたタグがあるときだけタスクに足す。各要素は1文字以上。空文字や空白だけは含めず、0件ならプロパティ自体を書かない
- `note` はユーザーから渡された補足があるときだけタスクに足す。空文字や空白だけはプロパティ自体を書かない
- 追加項目の値は、使用中の拡張の合成キー `プラグインID_項目ID` を `fieldValues` に書く。スケジュール JSON に `fields` は書かない。定義は拡張 JSON（`write-fields`）に置く。定義に無いキーは型が正しければ残る。意味、指示、必須、初期値、候補は拡張 JSON にあり、スキル本文には書かない
- 起動中の更新では、読み取りツールの応答にある `fields` が定義の正本である。`current_schedule` の各タスクの `fieldValues` と、差分テキストに出たキーだけを書き換える。新しく足す値は定義の key だけである。定義に無い key と差分に出ていない key は残す。差分に無い値は作らない
- 指示が空の項目は、タスクの値が無いときだけ埋める。既にある値は書き換えない。新規タスクの初期値だけ、定義の `default` を入れる
- 指示がある項目は、その指示のときだけ更新する
- 項目を新しく足すのは、利用者が頼んだときだけ。足すときは `write-fields` で拡張 JSON を書き、設定ファイルの `fieldExtensions` または `editableFieldExtension` に相対パスを足す

## 設定ファイル（workspace.json）があるとき

設定ファイルは `schemaVersion: 1` で、必須の `schedule` にスケジュール JSON への**相対パス**を書く。任意で `members`、`statuses`、`calendar`、`colors`、`fieldExtensions` に相対パスを書く。形の正本は次のとおり。

```json
{
  "schemaVersion": 1,
  "schedule": "plan.json",
  "members": "team.members.json",
  "statuses": "team.statuses.json",
  "calendar": "jp-2026.calendar.json"
}
```

設定ファイルのパスが渡されたときは、`schedule` の相対パスを**スケジュールの書き先**にする。`members` があるときは、そのファイルを読み、各 `id` を担当の一覧にする。`statuses` があるときは、そのファイルを読み、各項目の `id` だけをステータスに使う。選ぶ材料は JSON の `description` にあり、選んだあとの守り方は任意の `instruction` にあり、スキル本文には足さない。`statuses` が無いときは組み込みの三件を使う。`colors` があるときは、そのファイルを読み、色の id を選ぶ材料に使う。選ぶ材料は JSON の `description` にあり、スキル本文には足さない。`colors` が無いときは色の id を書かない。`fieldExtensions` があるときは、書いてある順に各拡張 JSON を読み、続けて `editableFieldExtension` があればそのファイルも読む。新規タスクや依頼で足す値は、読んだ定義の合成キーだけを `fieldValues` に書く。既存タスクの定義に無い key は残す。定義が無いときは `fieldValues` を足さない。アプリの起動も、アプリへの取り込みも要らない。`members` が無い状態で担当を付ける依頼は、JSON を書かず不足として返す。`calendar` のパスはスケジュール JSON には使わない。日付の前後はアプリが計算するため、カレンダーを読んで日付を動かさない。

## 手順

依頼を次のどれかに分ける。特別な指示が無い限り、ファイルを書くのは **新しいスケジュールファイルを作る**、**デスクトップ版が起動していない**（ブラウザ版も同じ）、**人がファイルへ書くと明示した**、または**設定ファイルが指すスケジュールを書く** のときだけである。

- **新規ファイル**: 起動中でも新しい JSON ファイルを書く。開いている画面は置き換えない
- **設定ファイル経由**: 設定ファイルの `schedule` 先を書く。検証は手順 4 と同じ
- **起動中の更新**: デスクトップ版が起動していて、開いているスケジュールを変える依頼は、このスキルではファイルを書かない。`current_schedule` を読み、出力形と入力条件に従って JSON を組み立て、MCP の `replace_schedule` へ渡す。部分更新は MCP の `edit_plan` を使う。どちらも成功したあとの説明は `schedule-talk` の「計画を変えたあとの説明」に従う。MCP を呼べないときは `read-screen` の画面連携の手順に従う。`write-schedule` のファイルを書く手順（手順 4 の検証付き書き込み）は実行しない
- **未起動・明示のファイル書き**: 上記のどちらでもないときは、JSON ファイルを書き、検証する

`baseline_diffs` で衝突と判定されたときは、その対応に従い、人の返事の前にスケジュール全体を作らない。返事のあとはファイルを書かず `replace_schedule` で前面の未保存を置き換える。衝突がある確認だけが開いているときは置き換えられる。画面が変わったときは確認が閉じ、未保存になり、約4秒「画面に反映しました。内容を確認して、問題なければ保存してください。」と出る。起点と同じ内容だけのときは「画面に反映しました。」と出る。保存形式が同じで画面が変わらなかったときは確認は閉じない。画面が変わったあとは、内容を確認して問題なければ保存するよう利用者に促す。

置き換えや `edit_plan` の成功のあと、変わったタスクが2件以上なら `schedule-talk` の「計画を変えたあとの説明」に従い、**必ず** `explain_view` で絞り込み、**続けて必ず** `explain_overlay`（`summary` と `marks` の `kind: change` など）で変えた場所を指し、チャットでも短く説明する。1件だけのときは説明するか LLM の判断。件数は返った差分または `schedule_diff` / `baseline_diffs`（FILE-07 と同じ規則）で数える。差分が「比べるファイルがありません」だけのときは、今回の更新のタスク id を数える。戻すときは「やっぱり戻して」で取り消せる旨を短く添える。

1. 入力を、渡された階層の段数どおりの木に整理する（WBS のまま写す）。定義が無いときはカテゴリ・グループ・タスクの三段
2. 新規のカテゴリ、グループ、タスク、マイルストン、マイルストングループには `crypto.randomUUID()` 相当の UUID v4 を付与する。既存 JSON を更新する場合は既存 `id` を維持する
3. `schemaVersion: 9` を付ける
4. **新規ファイル**、**未起動・明示のファイル書き** のときだけ、JSON ファイルを書き、このスキルフォルダで `node scripts/validate-schedule.mjs <file>` を実行して検証する。**起動中の更新** のときはファイルを書かず、検証用に一時ファイルを使っても、開いているファイルは上書きしない
5. エラーがあれば修正して再検証し、通ってからユーザーに渡す（起動中の更新では、検証済み JSON を `replace_schedule` に渡す）

## 画面にないものは入れない

フィルタ、折りたたみ、ズーム、系統表示など UI 状態は JSON に含めない。

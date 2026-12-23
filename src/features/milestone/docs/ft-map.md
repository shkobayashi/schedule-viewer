# 仕様単位と機能試験（FT）の対応

自動生成。手で編集しない。再生成 `npm run generate:feature-ft-map`、検査 `npm run check:feature-ft-map`。SSOT は `// spec:` と [spec-units.json](spec-units.json)。外部仕様 [docs/external-spec.md](../../../../docs/external-spec.md)、手順 [testing.md](testing.md)。

## 定量

catalog と走査した試験から数える。

| 指標 | 件数 |
| --- | ---: |
| 仕様単位の件数 | 39 |
| 主 FT がある件数 | 31 |
| 回帰ピン候補の件数 | 0 |
| `feature-tests/regression/` の試験本数 | 0 |

## 単位 ID と主 FT の照会

| 単位 ID | 要約 | 主 FT |
| --- | --- | --- |
| VIEW-04-BAND-GROUP-STACK | `milestoneGroups` の並びで帯を積み、中身の無いグループと帯の線がオフのグループは帯を出さない。 | `milestoneBandLayout.test.ts#skips empty groups and hidden groups` |
| VIEW-04-BAND-LANE-OVERLAP | 同じグループで菱形が重なるときだけ段を増やし、名前の長さだけでは段を増やさない。 | `milestoneBandLayout.test.ts#stacks diamonds on the same day and reuses a lane after they end`；`milestoneBandLayout.test.ts#keeps a long name on one lane when the diamonds do not overlap`；`milestoneBandLayout.test.ts#splits a lane when diamonds overlap` |
| VIEW-04-BAND-LABEL-TRUNCATE | 帯の名前は次のひし形の手前まで出し、全角24文字相当より狭いときは「…」にする。書き出しでは全文が次の菱形を越えるときだけ段を増やす。 | `milestoneBandLayout.test.ts#adds an export lane only when the full name runs past the next diamond`；`milestoneBandLayout.test.ts#truncates a lone screen label at the 24 full-width character cap`；`milestoneBandLayout.test.ts#cuts a screen label before the next diamond on the same lane` |
| VIEW-04-BAND-HOVER-FULL-NAME | 切り詰めた名前の位置に全文を重ね、チャート幅で折り返し、高さに収まらないときは末尾を「…」にする。 | `milestoneHoverLabel.test.ts#wraps within the chart width and shifts left when needed`；`milestoneHoverLabel.test.ts#truncates with an ellipsis when the text exceeds max height`；`milestoneHoverLabel.test.ts#resolves a short name that is not truncated`；`milestoneHoverLabel.test.ts#resolves an empty name`；`milestoneHoverLabel.test.ts#marks a truncated name as truncated`；`milestoneHoverLabel.test.ts#returns null when the hovered id is not on the band` |
| VIEW-04-BAND-HOVER-DATE | 帯に見えているマークにホバーしたあいだ、タスクバーと同じ M/D（例 4/3）の日付チップを DOM で出す。短い名前と名前なしは帯の名前を残し日付だけ足す。切り詰めた名前は全文ホバーに加え、全文ブロックと重ならない位置に日付を出す。ポインタが離れる、線を引くモード、ドラッグ開始では隠す。 | `milestoneDateChip.test.ts#formats the chip with unpadded M/D`；`milestoneDateChip.test.ts#places a short-name hover chip to the right of the name`；`milestoneDateChip.test.ts#places an empty-name hover chip to the right of the diamond`；`milestoneDateChip.test.ts#clamps a hover chip inside the chart at the right edge`；`milestoneDateChip.test.ts#keeps an empty-name hover chip off the diamond at the right edge`；`milestoneDateChip.test.ts#places a first-lane truncated-name hover chip below a full-width full-name block`；`milestoneDateChip.test.ts#keeps a truncated-name hover chip from overlapping the full-name block on the right`；`milestoneDateChip.test.ts#places a truncated-name hover chip above the full-name block when the right side does not fit`；`milestoneDateChip.test.ts#places a truncated-name hover chip to the left of the full-name block when right and above do not fit`；`milestoneHoverLabel.test.ts#restores hover after drag when the pointer stays on the diamond`；`milestoneHoverLabel.test.ts#restores hover after drag when the pointer stays on the display name`；`milestoneHoverLabel.test.ts#does not restore hover after drag in link mode`；`milestoneHoverLabel.test.ts#does not restore hover after drag when the pointer is off the mark`；`milestoneHoverLabel.test.ts#does not restore hover after drag when the pointer position is missing`；`milestoneHoverLabel.test.ts#restores hover after a date-changing drag using the committed mark x` |
| VIEW-04-GUIDE-LINE-GEOM | オンにしたマイルストンだけ、縦の点線とひし形左端から表示名右端までの下線を同じ幾何で出す。 | `milestoneBandLayout.test.ts#underlines from diamond left through label gap to visible name width`；`milestoneBandLayout.test.ts#extends band vertical line to the band bottom`；`milestoneBandLayout.test.ts#does not extend underline past truncated display name` |
| VIEW-04-GUIDE-GROUP-TOGGLE | 左のマイルストングループ名の単クリックと同じ論理で、グループ内の点線をまとめてオンオフする（全部オフならオン、一つでもオンならオフ）。 | `milestoneBandLayout.test.ts#turns on every id in the group when none are on`；`milestoneBandLayout.test.ts#turns off every id in the group when any are on`；`milestoneBandLayout.test.ts#turns off every id in the group when all are on` |
| VIEW-04-GUIDE-BODY-VERTICAL | 点線がオンのマイルストンだけ、チャート本体へ縦ガイドを描く対象に含める。 | `timelineBodyGuideMilestones.test.ts#keeps milestones with guide lines and band layout` |
| VIEW-04-BAND-RIGHT-PADDING | 帯に出している名前と右端の年月ラベルが収まるまで、期間の右を延ばす。 | — |
| VIEW-04-BAND-POINTER-GUIDE | ひし形または名前の単クリックで点線を切り替え、ドラッグ・ダブルクリック・当たり領域は仕様どおり変えない。 | — |
| VIEW-04-DIAMOND-CONFIDENCE-LOOK | 確定のひし形は塗り、未確定は中空の輪郭だけにする（帯と書き出しで同じ意味）。 | — |
| VIEW-06-TASK-OVERRUN | 対応マイルストンの日付より終了日が後のタスクだけ、バー右を赤枠で囲み行に「超過」を出す。当日終了と未設定は超過にしない。 | — |
| FILTER-07-TASK-ROW-FILTER | 「なし」は対応マイルストンが無いタスクだけを残し、特定のマイルストンはそれを指すタスクだけを残す。 | `MilestoneFilter.dom#filters by milestone and keeps selection only for the same row` |
| FILTER-07-SELECTION-CLEAR | マイルストン絞り込みの値が変わったときはタスクの選択を外し、同じ値を選び直したときは選び直さない。 | `MilestoneFilter.dom#filters by milestone and keeps selection only for the same row` |
| FILTER-07-ALL-NONE-LIST | 検索語が空のときだけ候補の先頭に「すべて」と「なし」を出し、文字があるときは出さない。 | `MilestoneFilter.dom#shows all and none only for an empty milestone query`；`milestoneField.test.ts#prepends all and none when query is empty` |
| FILTER-07-CANDIDATE-LIMIT | マイルストン候補は一度に50件まで。「さらに絞り込んでください」は一覧の外に出す。一致が無いときは文言だけで空の一覧は出さない。 | `MilestoneFilter.dom#caps milestone candidates and keeps the overflow note outside the list`；`milestoneField.test.ts#caps milestones at 50 and all or none do not count` |
| FILTER-07-ESCAPE-RETYPE | Escape で一覧を閉じたあとも、次に入れた文字は閉じた表示を置き換えて検索を始める。 | `MilestoneFilter.dom#replaces a closed milestone label when typing again` |
| FILTER-07-QUERY-MATCH | 候補は名前か日付の一部で絞り、前後の空白を除き、大文字小文字を区別する。 | `milestoneField.test.ts#matches name or date with trim, case-sensitive` |
| FILTER-07-CLOSED-LABEL | 欄を閉じたときは「すべて」「なし」、または「名前（日付）」を出す。一覧に無い ID は「すべて」に戻す表示。 | `milestoneField.test.ts#returns all, none, or milestone label` |
| FILTER-07-KEYBOARD-CHROME | 絞り込みパネル上のマイルストン欄・帯の印欄のキーボード操作とツールバー連動。 | — |
| FILTER-11-GROUP-VISIBILITY | 帯の線がオフのグループは帯と左のグループ名行から消え、書き出しの期間の端にもその日付を使わない。 | `milestoneBandLayout.test.ts#skips empty groups and hidden groups` |
| FILTER-11-UI-TOGGLE | 絞り込みパネルと左グループ名行の右クリックで帯の線を切り替え、「この行だけ表示」を出し分ける。タスクの選択は変えない。 | `MilestoneBandFilter.dom#hides milestone bands and marks from the panel and the menu` |
| FILTER-13-HIDE-MARK-BAND | 帯の印がオフのマイルストンは帯からひし形と名前を出さない。 | `milestoneBandLayout.test.ts#skips milestones hidden by FILTER-13` |
| FILTER-13-MARK-PANEL | 絞り込みの帯の印でマイルストンごとにオンオフし、帯の線がオフのグループの候補には出さない。 | `MilestoneBandFilter.dom#hides milestone bands and marks from the panel and the menu` |
| FILTER-13-MARK-FIELD-LIST | 絞り込みの「帯の印」候補は名前か日付で絞り、文書の並びのまま件数上限なく出す。一致が無いときは「該当するマイルストンはありません」。表示は「名前（日付）」である（対応マイルストン欄の50件上限・「なし」とは別規則）。 | `milestoneField.test.ts#joins name and date`；`milestoneField.test.ts#prepends none and keeps array order without date sort` |
| EDIT-07-ADD-VALIDATE | 追加時、名前が空白だけなら「名前を入力してください」、日付が空または実在しない日なら「日付を入力してください」とし足さない。 | `milestones.test.ts#rejects a blank name and an empty or impossible date` |
| EDIT-07-ADD-APPEND | 追加したマイルストンは配列の末尾に足し、日付順には並べ替えず、同じ名前と日付でも重複を拒めない。 | `milestones.test.ts#appends a milestone without sorting or rejecting duplicates` |
| EDIT-07-DELETE | 削除でマイルストンを配列から外し、その ID を指すタスクの `milestoneId` だけを外す。タスクの日付や他属性は変えない。 | `milestones.test.ts#removes the milestone and clears only matching milestoneId` |
| EDIT-07-DELETE-FILTER | 絞り込んでいたマイルストンを消したときだけ、マイルストン絞り込みを「すべて」に戻す。 | `milestones.test.ts#resets the milestone filter only when it is the deleted id` |
| EDIT-07-EDIT-APPLY | 編集で名前・日付・確度・グループを変えても `id` と配列順は保ち、空白だけの名前は元の名前を残す。 | `milestones.test.ts#updates groupId and keeps array order and id`；`milestones.test.ts#keeps the original name when the patch name is only spaces` |
| EDIT-07-GROUP-PICK | 追加時のグループは存在する preferred を使い、無ければ先頭に入れる。グループが無いときは既定名で1件作る。 | `milestones.test.ts#uses the preferred group when it exists`；`milestones.test.ts#falls back to the first group when the preferred id is missing` |
| EDIT-07-UNIQUE-ID | 新しいマイルストンの ID は、既存のカテゴリ・グループ・タスク・マイルストン・マイルストングループのいずれとも重ならない UUID である。 | `milestones.test.ts#skips ids already used by a category, group, task, or milestone` |
| EDIT-07-LINKED-TASKS | 削除確認で、タスクがマイルストンを指しているかどうかを判定する。 | `milestones.test.ts#reports whether any task points at the milestone` |
| EDIT-07-DELETE-KEY-TASK-ONLY | Delete と Backspace はタスク削除のままで、マイルストン選択中でもマイルストンは消さない。 | `MilestoneDeleteKey.dom#does not delete a milestone from the delete key` |
| EDIT-07-ADD-SHORTCUT-DIALOG | ツールバー・ショートカット・右クリック・空のチャートから、同じマイルストン追加ダイアログを開く。 | — |
| EDIT-07-SAVE-DIALOG-WALK | マイルストン追加・編集ダイアログで保存とキャンセルが仕様どおり履歴と検証に効く。 | — |
| EDIT-07-BAND-GROUP-AT-Y | 帯の縦位置から、どのマイルストングループの帯ブロックかを返す（帯の空きから追加するときの初期グループなど）。 | `milestoneBandLayout.test.ts#returns the group for a y inside a block and null outside` |
| EDIT-07-BAND-DRAG-DATE | 日付の横ドラッグで、実際に横へ動いたあとから移動するひし形の近くに M/D の日付チップを出し、離したら隠す。0日のクリックではチップを出さない。丸めは確定と同じ。 | `milestoneDateChip.test.ts#rounds the drag preview date with the same half-day rule as commit`；`milestoneDateChip.test.ts#hides the drag chip when the pointer has not moved horizontally`；`milestoneDateChip.test.ts#shows the drag chip after a nonzero horizontal move`；`milestoneDateChip.test.ts#follows the moving diamond with the drag chip` |
| EDIT-07-BAND-POINTER-EDIT | 帯上で日付の横ドラッグ、ダブルクリック編集、右クリックメニュー、当たり領域の挙動。 | — |


## 主 FT が無い単位

| 単位 ID | 理由 |
| --- | --- |
| VIEW-04-BAND-RIGHT-PADDING | 既存: `src/model/timelineRightPadding.test.ts#adds days when a visible milestone name extends past the base right edge`、ブラウザ回帰 `e2e/browser-regression/specs/view-appearance.spec.ts#scrolls milestone names to the right edge, ellipsizes past 24 characters, and shows the full name on hover`、手動 TC-VIEW-04。 |
| VIEW-04-BAND-POINTER-GUIDE | Konva 上のポインタ操作。既存: ブラウザ回帰 `e2e/browser-regression/specs/view-appearance.spec.ts`・`milestone-links.spec.ts`、手動 TC-VIEW-04 / TC-VIEW-04c / TC-EDIT-07。 |
| VIEW-04-DIAMOND-CONFIDENCE-LOOK | 既存: `src/model/exportHtml.test.ts#renders a hollow tentative milestone and a solid committed one`、ブラウザ回帰 `e2e/browser-regression/specs/links-f4.spec.ts#shows a filled approval diamond and a hollow tentative diamond`、手動 TC-VIEW-04b。 |
| VIEW-06-TASK-OVERRUN | 既存: `src/model/exportHtml.test.ts#draws the overrun frame when that milestone is left off the band`、ブラウザ回帰 `e2e/browser-regression/specs/view-appearance.spec.ts#matches overdue borders, overrun frames, and lightning folds to isOverdue and lightningDate for the page today`、手動 TC-VIEW-06。マイルストン `model/*.test.ts` に overrun の `it` は無い。 |
| FILTER-07-KEYBOARD-CHROME | 機能外の混在 DOM: `src/components/searchErrorKeys.dom.test.tsx#drives field, tag, and mark keyboards and the remaining toolbar actions`。 |
| EDIT-07-ADD-SHORTCUT-DIALOG | 機能外の混在 DOM: `src/components/searchErrorKeys.dom.test.tsx#opens add dialogs from shortcuts and skips them while typing or linking`、`src/App.flows.dom.test.tsx#adds a milestone from the split add menu`。 |
| EDIT-07-SAVE-DIALOG-WALK | 機能外の混在 DOM: `src/components/searchErrorKeys.dom.test.tsx#walks save on the edit dialogs`。 |
| EDIT-07-BAND-POINTER-EDIT | Konva 上のポインタ操作。既存: ブラウザ回帰 `e2e/browser-regression/specs/milestone-links.spec.ts`、手動 TC-VIEW-04c / TC-EDIT-07。 |

## 回帰試験

`feature-tests/regression/` の試験。ファイルごとに本数のみ（試験名は載せない）。

| ファイル | 試験本数 |
| --- | ---: |

合計 0 本

## 回帰ピン候補

回帰ピン候補の単位 ID（件数は定量表と一致。試験本数とは別）。


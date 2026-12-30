# 仕様単位と機能試験（FT）の対応

自動生成。手で編集しない。再生成 `npm run generate:feature-ft-map`、検査 `npm run check:feature-ft-map`。SSOT は `// spec:` と [spec-units.json](spec-units.json)。外部仕様 [docs/external-spec.md](../../../../docs/external-spec.md)、手順 [testing.md](testing.md)。

## 定量

catalog と走査した試験から数える。

| 指標 | 件数 |
| --- | ---: |
| 仕様単位の件数 | 87 |
| 主 FT がある件数 | 87 |
| 回帰ピン候補の件数 | 0 |
| `feature-tests/regression/` の試験本数 | 0 |

## 単位 ID と主 FT の照会

| 単位 ID | 要約 | 主 FT |
| --- | --- | --- |
| EDIT-12-ADD-PREDECESSOR | 先行 ID を追加すると、後続タスクの predecessors 一覧に 1 件だけ付く。 | `dependencyGraph.test.ts#appends the predecessor in one list` |
| EDIT-12-REJECT-DUPLICATE | 同じ先行 ID を二重に付けようとすると、繰り返し先行 ID と同じメッセージで拒否される。 | `dependencyGraph.test.ts#rejects a duplicate with the same message as a repeated predecessor id` |
| EDIT-12-REJECT-CYCLE | 循環する先行関係を足そうとすると、編集ダイアログと同じ検証メッセージで拒否される。 | `dependencyGraph.test.ts#rejects a cycle with the edit dialog message` |
| VIEW-08-BROKEN-DAY-BEFORE | 後続の開始が先行の終了の前日なら、リンクは破綻と判定される。 | `dependencyGraph.test.ts#marks a link broken when the successor starts the day before the predecessor ends` |
| VIEW-08-SAME-DAY-UNBROKEN | 後続の開始が先行の終了と同じ日なら、リンクは破綻と判定されない。 | `dependencyGraph.test.ts#does not mark a link broken when the successor starts on the predecessor end day` |
| EXPORT-02-VISIBLE-BOTH-ENDS | 両端のタスクが見えているとき、見えているリンク一覧に非破綻の 1 本が載る。 | `dependencyGraph.test.ts#links outline tasks when both ends are visible` |
| EXPORT-02-OMIT-HIDDEN | 片方のタスクが見えていないとき、見えているリンク一覧は空になる。 | `dependencyGraph.test.ts#omits links when a task is not visible` |
| VIEW-08-VISIBLE-SAME-DAY | 見えているリンク一覧で、同日開始の後続は破綻にならず、前日開始は破綻になる。 | `dependencyGraph.test.ts#keeps a same-day successor link unbroken` |
| VIEW-08-BROKEN-BOTH-ENDS | 破綻リンクの両端 id を集め、同日後続だけのときは id 集合が空になる。 | `dependencyGraph.test.ts#collects both ends of a broken link and skips a same-day successor` |
| EDIT-12-DROP-PREDECESSOR | 指定した先行 ID だけを predecessors から外し、ほかの先行は残る。 | `dependencyGraph.test.ts#removes only that predecessor id` |
| VIEW-08-LINK-RIGHT-WIDE | 棒幅が 6px より広いとき、linkRight は棒の右端と一致する。 | `dependencyLineGeometry.test.ts#keeps linkRight at the bar right when the bar is wider than six px` |
| VIEW-08-LINK-RIGHT-SHORT | 棒が 6px 未満のとき、linkRight は棒の左端から 6px 右に伸びる。 | `dependencyLineGeometry.test.ts#extends linkRight six px past the bar left when the bar is shorter` |
| VIEW-08-STROKE-WIDTHS | 通常の線幅は 1.25、破綻の線幅は 1.75 である。 | `dependencyLineGeometry.test.ts#keeps predecessor stroke widths at 1.25 and 1.75` |
| VIEW-08-ELBOW-GAP | 矢印の隙間が足りるとき、右肘付きの折れ線座標になる。 | `dependencyLineGeometry.test.ts#keeps a right elbow when the gap fits the arrow` |
| VIEW-08-APPROACH-LEFT | 隙間が矢印より狭いとき、終端は左から矢印クリアランス分手前を向いて接する。 | `dependencyLineGeometry.test.ts#approaches from the left when the gap is shorter than the arrow` |
| VIEW-08-ROUTE-AROUND | 後続棒が先行終了より前に始まるときも、終端は左から矢印クリアランスで接する。 | `dependencyLineGeometry.test.ts#routes around a bar that starts before the predecessor ends` |
| EDIT-12-HIT-SEGMENT | 折れ線の線分・肘・終点の近くで、対応するリンクの当たりが返る。 | `dependencyLineGeometry.test.ts#hits the segment, the elbow, and the endpoint` |
| EDIT-12-HIT-CLOSER | 複数本あるときは近い方を選び、しきい値外の点では当たりが null になる。 | `dependencyLineGeometry.test.ts#picks the closer line and ignores points outside the threshold` |
| EDIT-24-POLYLINE-MIDPOINT | 折れ線上の比率 0.5 は折れ角、0.75 は次の辺の中点を返す。 | `dependencyLineGeometry.test.ts#returns polyline midpoint at ratio half` |
| EDIT-03-DRAG-BROKEN | ドラッグ上書きで日付が依存を破ると、先行ポリラインが broken になる。 | `timelineLinkPolylines.test.ts#marks predecessor links broken when drag overrides break dependency dates` |
| VIEW-08-POLYLINE-ANCHOR-Y | 行ごとに異なる anchor y から、先行種別の折れ線座標が組み立てられる。 | `timelineLinkPolylines.test.ts#builds predecessor polyline points from distinct anchor y values` |
| VIEW-08-DRAG-SAME-DAY | 破綻になる上書きのあと、同日開始の上書きでは broken にならず座標は同じままである。 | `timelineLinkPolylines.test.ts#keeps a same-day drag override unbroken after a broken override` |
| EDIT-12-PREVIEW-NULL | ソース id またはプレビュー終点が無いとき、プレビュー折れ線は null になる。 | `timelineLinkPreviewPoints.test.ts#returns null without source or preview end` |
| EDIT-12-PREVIEW-POINTS | ソースと終点があるとき、linkRight を先頭にした折れ線座標が返る。 | `timelineLinkPreviewPoints.test.ts#builds polyline points from linkRight to preview` |
| EDIT-12-REJECT-DBLCLICK | ブラウザの二重クリック detail 2 ではリンク先クリックとして発火しない。 | `timelineLinkPointerClick.test.ts#rejects browser double-click detail` |
| EDIT-12-ALLOW-SINGLE | pointerup の detail 0 と単クリック detail 1 では発火する。 | `timelineLinkPointerClick.test.ts#allows pointerup detail zero and single click detail one` |
| EDIT-12-REJECT-SECOND-FIRE | 同じタスクで二重クリック抑止窓の内側の連続発火は拒否される。 | `timelineLinkPointerClick.test.ts#rejects a second fire on the same task inside the window` |
| EDIT-12-ALLOW-AFTER-WINDOW | 窓を過ぎた後、または別タスクでは再び発火する。 | `timelineLinkPointerClick.test.ts#allows fire after the window or on a different task` |
| VIEW-08-HTML-POLYLINE-Y | 行 y と bodyTop から HTML 先行 polyline の points 属性が決まる。 | `htmlDependencyLine.test.ts#places html predecessor polyline from distinct row y and bodyTop` |
| VIEW-08-HTML-BROKEN | 破綻リンクの HTML polyline は破綻色・太さ 1.75・破綻 marker を使う。 | `htmlDependencyLine.test.ts#uses broken stroke and marker on html predecessor polyline` |
| VIEW-08-HTML-SHORT-BAR | 短い棒のとき HTML 先行の右端は 6px 延長された座標になる。 | `htmlDependencyLine.test.ts#extends html predecessor right edge six px when the bar is short` |
| VIEW-08-HTML-MARKER | HTML 矢印 marker の幅は 7 で、通常と破綻の id と色が出力される。 | `htmlDependencyLine.test.ts#writes html arrow markers with pointer length 7` |
| EXPORT-05-CONNECTOR-STRAIGHT | 同じ行なら直線コネクタ、異なる行なら折れコネクタと判定される。 | `excelConnector.test.ts#uses straight connector on the same row` |
| EXPORT-05-CONNECTOR-COLOR | Excel コネクタの線色 RGB は broken フラグだけで切り替わる。 | `excelConnector.test.ts#picks stroke color from broken flag only` |
| EXPORT-05-CONNECTOR-ELBOW-12 | 隙間が十分広いとき、折れ肘の adj1 は先行側から 12px 相当になる。 | `excelConnector.test.ts#places bent elbow 12px from the predecessor when the gap is wide enough` |
| EXPORT-05-CONNECTOR-ELBOW-MID | 隙間が 12px 未満のとき、折れ肘は中点相当の adj1 になる。 | `excelConnector.test.ts#places bent elbow at the midpoint when the gap is narrower than 12px` |
| EXPORT-05-CONNECTOR-DESC-STRAIGHT | descriptor は同行・非破綻で直線 geometry と既定の adj1・色を返す。 | `excelConnector.test.ts#descriptor uses straight geometry on the same row` |
| EXPORT-05-CONNECTOR-DESC-BENT | descriptor は行をまたぐ破綻で折れ geometry と 12px 肘・破綻色を返す。 | `excelConnector.test.ts#descriptor uses bent geometry across rows` |
| VIEW-08-DRAW-OK | DOM 上の先行 Arrow は通常色・太さ 1.25・指定 points・pointer 長 7 である。 | `src/features/dependency-line/components/TimelinePredecessorLinks.dom#draws predecessor arrow with ok color width points and pointer length` |
| VIEW-08-DRAW-BROKEN | 破綻先行 Arrow は破綻色と太さ 1.75 で描かれる。 | `src/features/dependency-line/components/TimelinePredecessorLinks.dom#draws broken predecessor arrow with broken color and thicker stroke` |
| VIEW-08-HOVER-THICKEN | ホバー中の先行 Arrow の線幅は 1.5 だけ太くなる。 | `src/features/dependency-line/components/TimelinePredecessorLinks.dom#thickens hovered predecessor arrow stroke by 1.5` |
| VIEW-08-SKIP-CONNECTION | connection 種別のポリラインは Arrow を描画しない。 | `src/features/dependency-line/components/TimelinePredecessorLinks.dom#skips connection polylines after drawing a predecessor arrow` |
| EDIT-12-HIDE-PREVIEW | プレビュー points を出したあと null にすると Arrow が消える。 | `src/features/dependency-line/components/TimelinePredecessorLinks.dom#hides preview arrow after showing it with the same points` |
| VIEW-15-PAIR-KEY-ORDER | タスク ID の順を逆にしても、同じ組のキーになる。 | `connectionGraph.test.ts#treats reversed task order as the same pair` |
| VIEW-15-VALIDATE-OK | 存在する 2 タスクと言葉があれば、繋がりの検証は空になる。 | `connectionGraph.test.ts#accepts two existing tasks and a label` |
| VIEW-15-REJECT-DUPLICATE-PAIR | 順を入れ替えた同じ組は、重複として拒否される。 | `connectionGraph.test.ts#rejects duplicate pairs regardless of order` |
| VIEW-15-REJECT-MISSING-OR-EMPTY | 無いタスク ID と空の言葉は拒否される。 | `connectionGraph.test.ts#rejects missing task ids and empty label` |
| VIEW-15-DROP-DELETED-TASK | 消したタスクを含む繋がりだけが外れる。 | `connectionGraph.test.ts#drops only connections touching deleted tasks` |
| VIEW-15-VISIBLE-BOTH-ENDS | 両端が見えているときだけ、見えている繋がり一覧に載る。 | `connectionGraph.test.ts#requires both endpoints visible` |
| EDIT-23-REJECT-EMPTY-SELF-DUP | 空の言葉、自分自身、重複組は足せない。 | `connectionGraph.test.ts#rejects empty label, self, and duplicate pair` |
| EDIT-23-ADD-UPDATE-REMOVE | 1 組を足し、言葉を直し、その組だけ外せる。 | `connectionGraph.test.ts#adds, updates label, and removes one pair` |
| VIEW-15-BULGE-UP-WEEK | 円弧は上へふくらみ、ふくらみは 1 週間幅を超えない。 | `connectionArcGeometry.test.ts#bulges upward and caps bulge at one week width` |
| VIEW-15-ROUTE-OVER-OBSTACLE | 行のあいだの棒があるとき、円弧はその棒の上を通る。 | `connectionArcGeometry.test.ts#routes above an obstacle bar between rows` |
| VIEW-15-WEEK-BULGE-CHART-DAYS | 1 週間幅のふくらみ上限は chartDaysToPx(7, pxPerDay) と同じである。 | `connectionArcGeometry.test.ts#keeps one week bulge equal to chartDaysToPx` |
| VIEW-15-GEOM-DEFAULT-PIXELS | 既定の円弧の始点・中点・終点と言葉位置が具体ピクセルになる。 | `connectionArcGeometry.test.ts#pins default bulge endpoints midpoint and label to concrete pixels` |
| VIEW-15-GEOM-OBSTACLE-PIXELS | あいだの棒がある組の幾何が、障害の有無を問わず具体ピクセルになる。 | `connectionArcGeometry.test.ts#pins obstacle-row geometry to concrete pixels with and without the obstacle` |
| VIEW-15-GEOM-WEEK-PIXELS | 週スケールの幾何が具体ピクセルになる。 | `connectionArcGeometry.test.ts#pins week-scale geometry to concrete pixels without using the chartDaysToPx inputs` |
| VIEW-04-LABEL-FONT-MIN | 言葉の fontSize は棒高さに沿い、読める下限を保つ。 | `connectionArcLabelLayout.test.ts#scales with bar height and keeps a readable minimum` |
| VIEW-04-LABEL-FONT-24-16 | 棒高さ 24 では fontSize 13、16 では 10 になる。 | `connectionArcLabelLayout.test.ts#uses font size 13 at bar height 24 and 10 at bar height 16` |
| VIEW-15-LABEL-DEFAULT | 何も重ならないとき、言葉は既定位置のままである。 | `connectionArcLabelLayout.test.ts#keeps default position when nothing overlaps` |
| VIEW-15-LABEL-SHIFT-UP | 既定位置だけ重なるとき、言葉は上へずれる。 | `connectionArcLabelLayout.test.ts#shifts up when default overlaps` |
| VIEW-15-LABEL-SHIFT-LEFT | 既定と上が重なるとき、言葉は左へずれる。 | `connectionArcLabelLayout.test.ts#shifts left when default and up overlap` |
| VIEW-15-LABEL-SHIFT-RIGHT | ほかの候補が重なるとき、言葉は右へずれる。 | `connectionArcLabelLayout.test.ts#shifts right when other candidates overlap` |
| VIEW-15-LABEL-KEEP-ALL-OVERLAP | 4 か所とも重なるとき、既定位置のまま出す。 | `connectionArcLabelLayout.test.ts#keeps default when all four candidates overlap` |
| VIEW-15-LABEL-SKIP-UP-BODY-TOP | 上へずらすと本体上端より上に出る候補は使わない。 | `connectionArcLabelLayout.test.ts#skips up candidate above chart body top` |
| VIEW-15-LABEL-AVOID-EARLIER | 後の言葉は、先に置いた繋がりの言葉を避ける。 | `connectionArcLabelLayout.test.ts#later labels avoid earlier connection labels` |
| VIEW-15-LABEL-DEFAULT-OFFSET | 何も重ならないとき、位置は既定で offsetX は 13.5 である。 | `connectionArcLabelLayout.test.ts#keeps default label position and offset 13.5 when nothing overlaps` |
| VIEW-15-LABEL-UP-Y-76 | 既定だけ重なるとき、言葉は y 76 へ上がる。 | `connectionArcLabelLayout.test.ts#shifts label up to y 76 when only the default overlaps` |
| VIEW-15-LABEL-LEFT-X-116 | 既定と上が重なるとき、言葉は x 116 へ寄る。 | `connectionArcLabelLayout.test.ts#shifts label left to x 116 when default and up overlap` |
| VIEW-15-LABEL-RIGHT-X-164 | 既定・上・左が重なるとき、言葉は x 164 へ寄る。 | `connectionArcLabelLayout.test.ts#shifts label right to x 164 when default up and left overlap` |
| VIEW-15-LABEL-KEEP-WIDE-RECT | 広い矩形で 4 候補が重なるとき、既定位置のままである。 | `connectionArcLabelLayout.test.ts#keeps default label position when all four candidates overlap a wide rect` |
| VIEW-15-LABEL-SKIP-UP-TOP-40 | 本体上端 40 では上候補を飛ばし、左の x 116 へ寄る。 | `connectionArcLabelLayout.test.ts#skips the up candidate above body top 40 and shifts left to x 116` |
| VIEW-15-LABEL-LATER-X-116 | 先の短い言葉が 140 に残ったあと、後の言葉は x 116 に置く。 | `connectionArcLabelLayout.test.ts#places the later short label at x 116 after the earlier label stays at 140` |
| VIEW-15-PREPARED-EMPTY | 繋がりが無いとき、画面用円弧は空になる。 | `timelinePreparedConnectionArcs.test.ts#returns empty when there are no connections` |
| VIEW-15-PREPARED-SKIP-ANCHOR | どちらかの端のアンカーが無いとき、円弧は出ない。 | `timelinePreparedConnectionArcs.test.ts#skips arcs when either anchor is missing` |
| EXPORT-05-CONN-CURVE-VISIBLE | 見えている繋がりの曲線が Excel 用一覧に載る。 | `excelConnectionCurve.test.ts#includes a visible connection curve` |
| EXPORT-05-CONN-CURVE-HIDDEN | 片方のタスクが隠れると、その曲線は載らない。 | `excelConnectionCurve.test.ts#omits a connection when one task is hidden` |
| EXPORT-05-CONN-CURVE-LIGHT | 画面がダークでも、曲線色はライトの connectionArc である。 | `excelConnectionCurve.test.ts#uses light arc color when the app is dark` |
| EXPORT-05-CONN-CURVE-LABEL | 繋がりの言葉が曲線記述に載る。 | `excelConnectionCurve.test.ts#includes the connection label` |
| EXPORT-05-CONN-LABEL-LIGHT | 画面がダークでも、言葉の色はライトの connectionArcLabel である。 | `excelConnectionCurve.test.ts#uses light label color when the app is dark` |
| EXPORT-05-CONN-SKIP-SHAPE | 図形番号が無い端の曲線は載らない。 | `excelConnectionCurve.test.ts#skips curves when a shape index is missing` |
| VIEW-15-DIFF-ADD-LABEL | 繋がりの追加と言葉変更を差分に出し、taskIds の逆順は同じ組とみなす。 | `connectionScheduleDiff.test.ts#reports add, label change, and ignores reversed taskIds order` |
| VIEW-15-DRAW-ARC | 円弧の縁・線・言葉が繋がりの色と太さで描かれ、矢印は無い。 | `src/features/dependency-line/components/TimelineConnectionArcs.dom#draws connection arc halo stroke and label with connection colors and widths` |
| VIEW-15-HOVER-THICKEN | hover 中の円弧と縁は 1.5 太くなる。 | `src/features/dependency-line/components/TimelineConnectionArcs.dom#thickens hovered connection arc and halo strokes by 1.5` |
| VIEW-15-HIDE-AFTER-SHOW | 同じ円弧を出したあと空にすると消える。 | `src/features/dependency-line/components/TimelineConnectionArcs.dom#hides connection arcs after showing them with the same prepared arc` |
| EDIT-23-DIALOG-PREFILL | 言葉欄にフォーカスし、事前指定の相手タスクを出す。 | `src/features/dependency-line/components/AddConnectionDialog.test.ts#focuses the label field and shows the prefilled other task` |
| EDIT-23-DIALOG-NO-OTHER | initialOtherTaskId が無いとき、相手は未選択で始まる。 | `src/features/dependency-line/components/AddConnectionDialog.test.ts#starts without a selected other task when initialOtherTaskId is omitted` |

## 回帰試験

`feature-tests/regression/` の試験。ファイルごとに本数のみ（試験名は載せない）。

| ファイル | 試験本数 |
| --- | ---: |

合計 0 本

## 回帰ピン候補

回帰ピン候補の単位 ID（件数は定量表と一致。試験本数とは別）。


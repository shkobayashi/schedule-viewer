# 仕様単位と機能試験（FT）の対応

自動生成。手で編集しない。再生成 `npm run generate:feature-ft-map`、検査 `npm run check:feature-ft-map`。SSOT は `// spec:` と [spec-units.json](spec-units.json)。外部仕様 [docs/external-spec.md](../../../../docs/external-spec.md)、手順 [testing.md](testing.md)。

## 定量

catalog と走査した試験から数える。

| 指標 | 件数 |
| --- | ---: |
| 仕様単位の件数 | 43 |
| 主 FT がある件数 | 43 |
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

## 回帰試験

`feature-tests/regression/` の試験。ファイルごとに本数のみ（試験名は載せない）。

| ファイル | 試験本数 |
| --- | ---: |

合計 0 本

## 回帰ピン候補

回帰ピン候補の単位 ID（件数は定量表と一致。試験本数とは別）。


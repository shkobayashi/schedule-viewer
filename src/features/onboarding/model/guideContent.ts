// 責務: 操作の案内の見出しと本文を返す。
import { LLM_REQUEST_EXAMPLES } from "./llmRequestExamples";

export type GuideItem = {
  text: string;
  /** デスクトップ版（Tauri）だけ表示する */
  desktopOnly?: boolean;
};

export type GuideSection = {
  title: string;
  items: GuideItem[];
};

export const GUIDE_SECTION_TITLES = [
  "最初にやる 3 つ",
  "開く・保存",
  "画面の見方",
  "もう少し知りたいとき",
] as const;

export const GUIDE_SECTIONS: GuideSection[] = [
  {
    title: GUIDE_SECTION_TITLES[0],
    items: [
      {
        text:
          "まだ JSON が無いときは、設定「JSON作成スキルを置く」で write-schedule スキルを置き、Claude Code などで依頼して作る。プロジェクトで共有されている JSON があるときは、画面左上の ☰ メニューの「開く」で選ぶ",
      },
      {
        text:
          "下の「開く・保存」「画面の見方」を読む。上段の「案内」（操作の案内）からいつでも開ける",
      },
      {
        text:
          "デスクトップ版では、MCP（LLM と画面をつなぐ仕組み）用の設定を、設定の「画面の状態を渡す」から開き、LLM 側とつなぐ",
      },
    ],
  },
  {
    title: GUIDE_SECTION_TITLES[1],
    items: [
      { text: "☰ の「開く」で、別の JSON を選び直せる" },
      {
        text:
          "☰ の「保存」、または Ctrl+S（Mac では ⌘S）で保存する。保存先が決まっているときは上書きになる。サンプルやまだ保存していないときは、保存先を選ぶ",
      },
      {
        text:
          "編集したあと保存していないとき、状態バーの「未保存」と出る。押すか、☰ の「差分を表示」で、画面とファイルの違いを見られる",
      },
    ],
  },
  {
    title: GUIDE_SECTION_TITLES[2],
    items: [
      {
        text:
          "左が名前の一覧、右が日付のチャート。タスクを選ぶと、右に詳細が出る",
      },
      { text: "上の「絞り込み」で、残す行を選ぶ" },
      {
        text:
          "「今日」は T キー、設定は Ctrl+,（Mac では ⌘,）でも開ける。詳しいキーは ? と F1、または「ショートカット一覧」",
      },
    ],
  },
  {
    title: GUIDE_SECTION_TITLES[3],
    items: [
      { text: "タスクごとに、任意のタグを複数付けられる" },
      {
        text:
          "絞り込みの「タグ」では、選んだタグのどれかを付けたタスクが残る",
      },
      {
        text:
          "カテゴリやグループとは別のまとまりに使う。優先度で分けることや、見たい範囲だけを残すことにもできる",
      },
      { text: "灰色のバーは未着手、薄い青は進行中、緑は完了" },
      { text: "赤いバーは期限超過。終了日が今日のときは赤くしない" },
      { text: "斜線は日付が未確定" },
      { text: "赤い矢印は、後続が先行の終了より前に始まる" },
      { text: "オレンジの折れ線は、今日の進み方を示すイナズマ線" },
      {
        text: "薄い灰色の背景は非稼働日。カレンダーを入れるまでは土日",
      },
      {
        text: "マイルストンより右の赤い枠は、対応マイルストンの日を過ぎている",
      },
      {
        text:
          "タスクを選んで「系統」を押すと、その前後につながるタスクだけが残る。もう一度押すと戻る",
      },
      {
        text:
          "⌘ または Ctrl+K でコマンドパレットを開くと、操作を名前で探して実行できる",
      },
      {
        text:
          "絞り込みや折りたたみで残した行は、☰ の「書き出し」で HTML、SVG、または Excel（デスクトップ版）にできる",
      },
      {
        text:
          "デスクトップ版では、ほかのプログラムがファイルを書き換えると、未保存が無いときは画面へ反映し、隅に「ファイルを反映しました」と出る。未保存があるときは、状態バーの「ファイルに更新あり — 確認する」から確認を開き、読み直すか画面の編集を残すか、衝突が無ければ両方を画面へ反映するかを選ぶ",
        desktopOnly: true,
      },
      {
        text:
          "デスクトップ版の自動更新は、設定の「更新」にある。既定はオフ。オンにすると、次の起動から、同じメジャーの新しい安定版を確認し、あれば入れ直すかを聞く",
        desktopOnly: true,
      },
      {
        text:
          "担当を名前で出すときは、設定の「メンバー」でメンバー一覧を1件選ぶ。選んでいないとき、ID がある担当は「メンバー不明」になる",
      },
      {
        text:
          "作るためのスキルは、デスクトップ版の設定「JSON作成スキルを置く」から置ける。スキルが無くても、用意した JSON は開ける",
      },
      {
        text: "スケジュールの JSON は、LLM に作らせてからこのアプリで開く" },
      {
        text:
          "見出しの右の鉛筆で、スケジュールのタイトル（JSON の title）をその場で変えられる。ファイル名は変わらない",
      },
      { text: "チャートのバーを横にドラッグすると、期間が動く" },
      {
        text:
          "LLM が説明のための見え方を掛けたとき、チャート上端に「説明を表示しています」と出る。「説明を消す」で元の見え方に戻る",
        desktopOnly: true,
      },
      ...LLM_REQUEST_EXAMPLES.map((row) => ({
        text: `MCP でつながっているとき、「${row.prompt}」のように頼める。${row.hint}`,
        desktopOnly: true as const,
      })),
    ],
  },
];

export function visibleGuideItems(
  items: GuideItem[],
  showDesktopOnly: boolean,
): GuideItem[] {
  return items.filter((item) => !item.desktopOnly || showDesktopOnly);
}

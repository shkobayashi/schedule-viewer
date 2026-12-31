import { describe, expect, it } from "vitest";
import {
  buildScheduleDiffEntryDisplay,
  diffEntryBadge,
  diffEntryBody,
  diffEntryHeadline,
  diffEntryLocationSuffix,
  diffEntrySummaryName,
} from "./scheduleDiffEntry";

const TASK_UUID = "00000000-0000-4000-8000-00000000000a";

describe("scheduleDiffEntry", () => {
  // feature: FILE-07
  it.each([
    {
      name: "title with arrow",
      text: "title: 旧 → 新",
      display: { badge: "title", summaryName: "新", location: null },
      headline: "title: 旧 → 新",
      body: "",
      badge: "title",
      location: null,
      summary: "旧 → 新",
    },
    {
      name: "title without arrow",
      text: "title: 計画",
      display: { badge: "title", summaryName: "計画", location: null },
      headline: "title: 計画",
      body: "",
      badge: "title",
      location: null,
      summary: "計画",
    },
    {
      name: "order line",
      text: "並び 設計",
      display: { badge: "並び", summaryName: "設計", location: null },
      headline: "並び 設計",
      body: "",
      badge: "並び",
      location: null,
      summary: "設計",
    },
    {
      name: "changed task with place and uuid",
      text: `変更 基本設計 (${TASK_UUID})\n  場所: 設計 / 上流\n  name: 基本設計 → 基本設計rev`,
      display: {
        badge: "変更",
        summaryName: "基本設計",
        location: "設計 / 上流",
      },
      headline: `変更 基本設計 (${TASK_UUID})`,
      body: "  場所: 設計 / 上流\n  name: 基本設計 → 基本設計rev",
      badge: "変更",
      location: "設計 / 上流",
      summary: `基本設計 (${TASK_UUID})`,
    },
    {
      name: "place moved with arrow",
      text: "変更 基本設計\n  場所: 設計 / 上流 → 設計 / 下流",
      display: {
        badge: "変更",
        summaryName: "基本設計",
        location: "設計 / 下流",
      },
      headline: "変更 基本設計",
      body: "  場所: 設計 / 上流 → 設計 / 下流",
      badge: "変更",
      location: "設計 / 下流",
      summary: "基本設計",
    },
    {
      name: "category change",
      text: "変更 カテゴリ 設計",
      display: { badge: "変更", summaryName: "設計", location: null },
      headline: "変更 カテゴリ 設計",
      body: "",
      badge: "変更",
      location: null,
      summary: "設計",
    },
    {
      name: "headline without space",
      text: "階層の定義",
      display: { badge: "階層の定義", summaryName: "階層の定義", location: null },
      headline: "階層の定義",
      body: "",
      badge: "階層の定義",
      location: null,
      summary: "階層の定義",
    },
    {
      name: "body without place",
      text: "変更 基本設計\n  name: 基本設計 → 改名",
      display: { badge: "変更", summaryName: "基本設計", location: null },
      headline: "変更 基本設計",
      body: "  name: 基本設計 → 改名",
      badge: "変更",
      location: null,
      summary: "基本設計",
    },
  ])(
    "reads $name",
    ({ text, display, headline, body, badge, location, summary }) => {
      expect(buildScheduleDiffEntryDisplay(text)).toEqual(display);
      expect(diffEntryHeadline(text)).toBe(headline);
      expect(diffEntryBody(text)).toBe(body);
      expect(diffEntryBadge(text)).toBe(badge);
      expect(diffEntryLocationSuffix(text)).toBe(location);
      expect(diffEntrySummaryName(text)).toBe(summary);
    },
  );
});

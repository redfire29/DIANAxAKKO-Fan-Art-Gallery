export type Locale = "zh-TW" | "ja";
export type RouteKey = "home" | "yearly" | "404";

export const DEFAULT_LOCALE: Locale = "zh-TW";
export const PREFERRED_LOCALE_KEY = "preferred-locale";

export const translations = {
  "zh-TW": {
    htmlLang: "zh-TW",
    ogLocale: "zh_TW",
    ogAlternateLocale: "ja_JP",
    siteTitle: "DIANAxAKKO Fan Art Gallery",
    homeDescription: "DIANAxAKKO Fan Art Gallery - 收集關於 DIANA 與 AKKO 的粉絲創作。",
    yearlyTitle: "年度表 - DIANAxAKKO Fan Art Gallery",
    yearlyDescription: "依年份與月份瀏覽 DIANAxAKKO Fan Art Gallery 的粉絲創作年度回顧表。",
    nav: {
      ariaLabel: "主導覽",
      home: "首頁",
      yearly: "年度表",
      langSwitchAria: "語系切換",
    },
    homeIntro:
      "由於推特（Ｘ）的 HashTag 一直都沒修好, 導致查詢時會遺漏, 所以做了一個連結自己畫的粉絲圖的網站...",
    gallery: {
      filterYearAria: "篩選年份",
      allYears: "全部年份",
      selectTagHint: "請選擇下方標籤進行篩選",
      removeTagAria: (tag: string) => `移除標籤 ${tag}`,
      clearFilters: "清除所有篩選",
      totalCount: (total: number) => `共 ${total} 張作品`,
      filteredCount: (filtered: number, total: number) =>
        `篩選結果 ${filtered} / ${total} 張`,
      emptyState: "找不到符合目前篩選條件的作品",
      backToTop: "回到頂部",
    },
    card: {
      viewYoutubeAria: (date: string) => `前往 YouTube Shorts 觀看 ${date} 作品`,
      viewImageAria: (date: string) => `放大檢視 ${date} 作品`,
    },
    lightbox: {
      dialogAria: "作品大圖檢視",
      closeAria: "關閉檢視",
      prevAria: "上一張作品",
      nextAria: "下一張作品",
      youtubePlayAria: "前往 YouTube Shorts 觀看",
      youtubeAlt: (date: string) => `${date} YouTube Shorts 預覽`,
      imageAlt: (date: string) => `${date} 作品大圖`,
    },
    yearly: {
      heading: (year: string) => `${year} 年度表`,
      totalCount: (count: number) => `今年總計：${count} 張作品`,
      monthLabel: (month: number) => `${month} 月`,
      viewMonthAria: (year: string, month: number) => `檢視 ${year} 年 ${month} 月作品`,
      monthImageAlt: (year: string, month: number) => `${year} 年 ${month} 月作品`,
      prevMonthImageAria: (month: number) => `${month} 月上一張作品`,
      nextMonthImageAria: (month: number) => `${month} 月下一張作品`,
    },
  },
  ja: {
    htmlLang: "ja",
    ogLocale: "ja_JP",
    ogAlternateLocale: "zh_TW",
    siteTitle: "DIANAxAKKO Fan Art Gallery",
    homeDescription:
      "DIANAxAKKO Fan Art Gallery - DIANA と AKKO に関するファンアート作品をまとめたギャラリーサイトです。",
    yearlyTitle: "年間まとめ - DIANAxAKKO Fan Art Gallery",
    yearlyDescription:
      "年別・月別で DIANAxAKKO Fan Art Gallery のファンアート作品を振り返ることができます。",
    nav: {
      ariaLabel: "メインナビゲーション",
      home: "ホーム",
      yearly: "年間まとめ",
      langSwitchAria: "言語切り替え",
    },
    homeIntro:
      "Twitter（X）のハッシュタグがずっと直らなくて、検索するとどうしても抜け漏れが出ちゃうので、自分の描いたファンアートをまとめて見られるサイトを作りました……",
    gallery: {
      filterYearAria: "年で絞り込む",
      allYears: "すべての年",
      selectTagHint: "下のタグから絞り込み",
      removeTagAria: (tag: string) => `タグ ${tag} を解除`,
      clearFilters: "フィルターをクリア",
      totalCount: (total: number) => `全 ${total} 作品`,
      filteredCount: (filtered: number, total: number) =>
        `絞り込み結果 ${filtered} / ${total} 作品`,
      emptyState: "条件に一致する作品が見つかりませんでした",
      backToTop: "トップへ戻る",
    },
    card: {
      viewYoutubeAria: (date: string) => `YouTube Shorts で ${date} の作品を見る`,
      viewImageAria: (date: string) => `${date} の作品を拡大表示`,
    },
    lightbox: {
      dialogAria: "作品の拡大表示",
      closeAria: "表示を閉じる",
      prevAria: "前の作品へ",
      nextAria: "次の作品へ",
      youtubePlayAria: "YouTube Shorts で視聴する",
      youtubeAlt: (date: string) => `${date} YouTube Shorts プレビュー`,
      imageAlt: (date: string) => `${date} 作品拡大画像`,
    },
    yearly: {
      heading: (year: string) => `${year} 年間まとめ`,
      totalCount: (count: number) => `今年の合計：${count} 作品`,
      monthLabel: (month: number) => `${month}月`,
      viewMonthAria: (year: string, month: number) => `${year}年${month}月の作品を見る`,
      monthImageAlt: (year: string, month: number) => `${year}年${month}月の作品`,
      prevMonthImageAria: (month: number) => `${month}月の前の作品`,
      nextMonthImageAria: (month: number) => `${month}月の次の作品`,
    },
  },
} as const;

export function normalizeLocale(locale?: string): Locale {
  return locale === "ja" ? "ja" : DEFAULT_LOCALE;
}

export function getTranslations(locale?: string) {
  return translations[normalizeLocale(locale)];
}

export function getLocalizedRoutePaths(base: string, routeKey: RouteKey, locale?: string) {
  const normalizedBase = base === "/" ? "" : base.replace(/\/$/, "");
  const rootZh = normalizedBase ? `${normalizedBase}/` : "/";
  const rootJa = `${normalizedBase}/ja/`;
  const yearlyZh = `${normalizedBase}/yearly/`;
  const yearlyJa = `${normalizedBase}/ja/yearly/`;

  const isJa = normalizeLocale(locale) === "ja";
  const homeUrl = isJa ? rootJa : rootZh;
  const yearlyUrl = isJa ? yearlyJa : yearlyZh;

  if (routeKey === "yearly") {
    return { zhUrl: yearlyZh, jaUrl: yearlyJa, homeUrl, yearlyUrl };
  }

  return { zhUrl: rootZh, jaUrl: rootJa, homeUrl, yearlyUrl };
}

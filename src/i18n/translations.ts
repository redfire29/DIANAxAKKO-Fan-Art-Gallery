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
      tools: {
        toggleButton: "匯出／工具",
        toggleAriaExpand: "展開匯出與比對工具",
        toggleAriaCollapse: "收合匯出與比對工具",
        guide:
          "使用步驟：先用各月卡片左右箭頭挑好代表圖 → 可按「微調圖片位置」拖曳裁切 → 點「匯出年度回顧」下載 12 宮格 JPG。",
        repositionStart: "微調圖片位置",
        repositionDone: "完成微調",
        repositionBannerTitle: "微調模式已開啟",
        repositionBannerBody:
          "直接在下方各月份圖片上按住拖曳即可調整上下／左右裁切位置，畫面將即時反映並自動保存，匯出年度回顧時會套用此視角。",
        resetPosition: "重設",
        resetPositionTitle: "重設裁切位置為置中",
        exportSummary: (year: string) => `匯出 ${year} 年度回顧`,
        exportingFallback: "導出中...",
        exportError: "導出年度回顧圖失敗，請檢查網路連線或稍後再試！",
        exportProgressCanvas: "建立畫布中...",
        exportProgressMonth: (month: number) => `正在合成 ${month} 月作品... (${month}/12)`,
        exportProgressDownload: "下載中...",
        compareButton: "雙年份比對",
      },
    },
    compare: {
      dialogAria: "跨年份作品對比",
      title: "跨年份作品對比 (Art Comparison)",
      subtitle: "左右挑選不同年份與月份的作品，一鍵生成高品質歷程對比圖",
      closeAria: "關閉對比視窗",
      panelA: "基準作品 (A)",
      panelB: "對比作品 (B)",
      yearLabel: "年份：",
      yearSelectAria: (title: string) => `${title}年份選擇`,
      yearOption: (year: string) => `${year} 年`,
      monthSelectTitle: "選擇有作品的月份：",
      monthSelectHint: "點擊切換月份作品",
      noArtInYear: "該年份無收錄作品",
      monthButton: (month: number, count: number) => `${month} 月 (${count})`,
      monthArtHeading: (year: string, month: number) => `${year} 年 ${month} 月作品：`,
      monthArtCount: (count: number) => `共 ${count} 張`,
      selectArtAria: (date: string) => `選擇 ${date} 作品`,
      previewBadge: (year: string, month: number) => `${year} 年 ${month} 月`,
      footerHint: "將以超高畫質合成緊湊對比圖，自動對齊完整畫作與年月標記",
      closeButton: "關閉",
      exporting: "合成導出中...",
      downloadButton: "下載對比圖 (JPG)",
      exportError: "導出對比圖失敗，請檢查圖片載入或稍後再試！",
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
      tools: {
        toggleButton: "書き出し・ツール",
        toggleAriaExpand: "書き出し・比較ツールを開く",
        toggleAriaCollapse: "書き出し・比較ツールを閉じる",
        guide:
          "使い方：各月の左右ボタンで代表作を選択 → 必要に応じて「画像位置を調整」でトリミング → 「年間まとめを書き出す」で12マスJPGを保存できます。",
        repositionStart: "画像位置を調整",
        repositionDone: "調整を完了",
        repositionBannerTitle: "位置調整モード中",
        repositionBannerBody:
          "下の各月画像をドラッグすると上下・左右の表示位置を調整できます。変更は自動保存され、年間まとめ画像にも反映されます。",
        resetPosition: "リセット",
        resetPositionTitle: "位置を中央にリセット",
        exportSummary: (year: string) => `${year} 年間まとめを書き出す`,
        exportingFallback: "書き出し中...",
        exportError:
          "年間まとめ画像の書き出しに失敗しました。通信環境をご確認のうえ再度お試しください。",
        exportProgressCanvas: "キャンバスを作成中...",
        exportProgressMonth: (month: number) => `${month}月の作品を合成中... (${month}/12)`,
        exportProgressDownload: "ダウンロード中...",
        compareButton: "2作品比較",
      },
    },
    compare: {
      dialogAria: "年別・月別作品比較",
      title: "年別・月別作品比較 (Art Comparison)",
      subtitle: "左右で異なる年・月の作品を選び、高画質の比較画像をワンクリックで書き出せます",
      closeAria: "比較モーダルを閉じる",
      panelA: "基準作品 (A)",
      panelB: "比較作品 (B)",
      yearLabel: "年：",
      yearSelectAria: (title: string) => `${title}の年を選択`,
      yearOption: (year: string) => `${year}年`,
      monthSelectTitle: "作品のある月を選択：",
      monthSelectHint: "クリックで月の作品を切り替え",
      noArtInYear: "この年の作品はありません",
      monthButton: (month: number, count: number) => `${month}月 (${count})`,
      monthArtHeading: (year: string, month: number) => `${year}年${month}月の作品：`,
      monthArtCount: (count: number) => `全 ${count} 点`,
      selectArtAria: (date: string) => `${date} の作品を選択`,
      previewBadge: (year: string, month: number) => `${year}年${month}月`,
      footerHint: "元の構図を保ったまま高画質で2作品を並べて保存します",
      closeButton: "閉じる",
      exporting: "書き出し中...",
      downloadButton: "比較画像を保存 (JPG)",
      exportError: "比較画像の書き出しに失敗しました。読み込み状況を確認して再度お試しください。",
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

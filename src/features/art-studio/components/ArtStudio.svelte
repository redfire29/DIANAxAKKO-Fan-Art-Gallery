<script lang="ts">
  import { onMount } from "svelte";
  import { getTranslations, type Locale } from "../../../i18n/translations";
  import type { StudioDataSource } from "../types";
  import CompareStudioTab from "./CompareStudioTab.svelte";
  import YearlyStudioTab from "./YearlyStudioTab.svelte";

  interface Props {
    locale: Locale;
    dataSource: StudioDataSource;
    yearlyBackUrl: string;
  }

  let { locale, dataSource, yearlyBackUrl }: Props = $props();
  let t = $derived(getTranslations(locale));

  let activeTab = $state<"yearly" | "compare">("yearly");
  let initialYear = $state("");

  onMount(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const yearParam = params.get("year");
    if (yearParam) {
      initialYear = yearParam;
    }
    if (params.get("tab") === "compare") {
      activeTab = "compare";
    }
  });
</script>

<div class="py-6 sm:py-10 px-4 sm:px-6 lg:px-8">
  <div class="max-w-7xl mx-auto 2xl:max-w-[1920px] flex flex-col gap-6">
    <!-- 頁面頂部標題與分頁切換 -->
    <div class="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
      <div class="flex flex-col gap-2">
        <a
          href={yearlyBackUrl}
          class="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-500 hover:text-blue-600 transition-colors w-fit"
        >
          <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 19l-7-7 7-7" />
          </svg>
          <span>{t.studio.backToYearly}</span>
        </a>
        <h1 class="text-2xl sm:text-3xl font-extrabold text-gray-900 tracking-tight">
          {t.studio.pageTitle}
        </h1>
        <p class="text-xs sm:text-sm text-gray-500">
          {t.studio.pageSubtitle}
        </p>
      </div>

      <div
        role="tablist"
        class="inline-flex items-center p-1 rounded-xl bg-gray-200/75 border border-gray-200 self-start sm:self-auto"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "yearly"}
          onclick={() => (activeTab = "yearly")}
          class="px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer {activeTab === 'yearly'
            ? 'bg-white text-blue-600 shadow-xs'
            : 'text-gray-600 hover:text-gray-900'}"
        >
          {t.studio.tabs.yearly}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "compare"}
          onclick={() => (activeTab = "compare")}
          class="px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer {activeTab === 'compare'
            ? 'bg-white text-blue-600 shadow-xs'
            : 'text-gray-600 hover:text-gray-900'}"
        >
          {t.studio.tabs.compare}
        </button>
      </div>
    </div>

    {#if activeTab === "yearly"}
      <YearlyStudioTab {locale} {dataSource} {initialYear} />
    {:else}
      <CompareStudioTab {locale} {dataSource} />
    {/if}
  </div>
</div>

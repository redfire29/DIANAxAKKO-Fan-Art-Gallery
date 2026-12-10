<script>
  import { onMount } from "svelte";
  import { galleryImages } from "../data/gallery";
  import { getTranslations } from "../i18n/translations";
  import {
    getItemKey,
    getThumbnailUrl,
    parseGalleryDate,
  } from "../utils/galleryMedia";
  import Lightbox from "./Lightbox.svelte";

  let { locale = "zh-TW", studioUrl = "/studio/" } = $props();
  let t = $derived(getTranslations(locale));

  const availableYears = [
    ...new Set(
      galleryImages
        .map((img) => parseGalleryDate(img.date).year)
        .filter(Boolean)
    ),
  ].sort((a, b) => Number(a) - Number(b));

  let selectedYear = $state(
    availableYears.length > 0
      ? availableYears[availableYears.length - 1]
      : new Date().getFullYear().toString()
  );
  let userIndices = $state({});
  let hasMounted = $state(false);

  // 載入與同步各月代表圖挑選紀錄（與排版工作室共用）
  onMount(() => {
    const saved = localStorage.getItem("yearly-gallery-indices");
    if (saved) {
      try {
        userIndices = JSON.parse(saved);
      } catch (e) {
        console.error("Failed to parse saved indices", e);
      }
    }
    hasMounted = true;
  });

  $effect(() => {
    if (!hasMounted || typeof localStorage === "undefined") return;
    localStorage.setItem("yearly-gallery-indices", JSON.stringify(userIndices));
  });

  // --- 年度與月份作品資料 ---
  let yearlyTotalCount = $derived(
    galleryImages.filter((img) => parseGalleryDate(img.date).year === selectedYear).length
  );

  let studioHref = $derived(
    `${studioUrl}?year=${encodeURIComponent(selectedYear)}`
  );

  const getMonthData = (month, year = selectedYear) => {
    return galleryImages
      .filter((img) => {
        const parsed = parseGalleryDate(img.date);
        return parsed.year === year && parsed.month === month;
      })
      .reverse();
  };

  const getMonthItem = (month, year = selectedYear, indices = userIndices) => {
    const data = getMonthData(month, year);
    if (data.length === 0) return null;
    const key = `${year}-${month}`;
    const index = indices[key] || 0;
    return data[index % data.length];
  };

  const getUserIndex = (month, year = selectedYear, indices = userIndices) => {
    const data = getMonthData(month, year);
    if (data.length === 0) return 0;
    const key = `${year}-${month}`;
    return ((indices[key] || 0) % data.length) + 1;
  };

  const stepMonthIndex = (month, delta) => {
    const count = getMonthData(month, selectedYear).length;
    if (count <= 1) return;
    const key = `${selectedYear}-${month}`;
    const currentIndex = userIndices[key] || 0;
    userIndices = {
      ...userIndices,
      [key]: (currentIndex + delta + count) % count,
    };
  };

  // --- 媒體載入狀態追蹤（避免快取／切換同月圖片時卡在 loading） ---
  let imageLoadStatus = $state({});

  const checkCachedMedia = (node, loadKey) => {
    const check = (currentKey) => {
      if (node.tagName === "VIDEO") {
        if (node.readyState >= 2) imageLoadStatus[currentKey] = true;
      } else if (node.complete && node.naturalWidth > 0) {
        imageLoadStatus[currentKey] = true;
      }
    };
    check(loadKey);
    return {
      update(newKey) {
        check(newKey);
      },
    };
  };

  // --- 燈箱控制 ---
  let isModalOpen = $state(false);
  let selectedModalImageIndex = $state(0);
  let modalImages = $state([]);

  const openModalForMonth = (month) => {
    const data = getMonthData(month, selectedYear);
    if (data.length === 0) return;

    modalImages = data;
    const key = `${selectedYear}-${month}`;
    const currentIdx = userIndices[key] || 0;
    selectedModalImageIndex = currentIdx % data.length;
    isModalOpen = true;
  };
</script>

<div class="py-8 sm:py-12 px-4 sm:px-6 lg:px-8">
  <div class="max-w-7xl mx-auto 2xl:max-w-[1920px]">
    <div class="text-center mb-8">
      <div class="mb-6 flex justify-center gap-4 flex-wrap items-center">
        {#each availableYears as year (year)}
          <button
            type="button"
            onclick={() => (selectedYear = year)}
            class="px-4 py-2 rounded-md text-sm font-medium border border-gray-300 transition-colors cursor-pointer {selectedYear === year
              ? 'bg-blue-600 text-white border-blue-600'
              : 'bg-white text-gray-700 hover:bg-gray-50'}"
          >
            {year}
          </button>
        {/each}

        <a
          href={studioHref}
          aria-label={t.yearly.openStudioAria}
          class="px-3.5 py-2 rounded-md text-sm font-medium border border-gray-300 bg-white text-gray-700 hover:text-gray-900 hover:bg-gray-50 transition-colors flex items-center gap-1.5 shadow-xs"
        >
          <svg class="w-4 h-4 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              stroke-width="2"
              d="M4 5a1 1 0 011-1h4a1 1 0 011 1v4a1 1 0 01-1 1H5a1 1 0 01-1-1V5zM14 5a1 1 0 011-1h4a1 1 0 011 1v4a1 1 0 01-1 1h-4a1 1 0 01-1-1V5zM4 15a1 1 0 011-1h4a1 1 0 011 1v4a1 1 0 01-1 1H5a1 1 0 01-1-1v-4zM14 15a1 1 0 011-1h4a1 1 0 011 1v4a1 1 0 01-1 1h-4a1 1 0 01-1-1v-4z"
            />
          </svg>
          <span>{t.yearly.openStudioButton}</span>
        </a>
      </div>

      <h1 class="text-3xl font-extrabold text-gray-900 sm:text-4xl lg:text-5xl">
        {t.yearly.heading(selectedYear)}
      </h1>
      <p class="mt-2 text-sm font-medium text-blue-600 bg-blue-50 inline-block px-4 py-1 rounded-full">
        {t.yearly.totalCount(yearlyTotalCount)}
      </p>
    </div>

    <div class="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
      {#each Array(12) as _, i (i)}
        {@const month = i + 1}
        {@const monthData = getMonthData(month, selectedYear)}
        {@const monthCount = monthData.length}
        {@const currentItem = getMonthItem(month, selectedYear, userIndices)}
        {@const thumbUrl = currentItem ? getThumbnailUrl(currentItem) : null}
        {@const loadKey = currentItem ? `${selectedYear}-${month}-${getItemKey(currentItem)}` : ""}

        <div class="bg-white rounded-xl shadow-sm overflow-hidden border border-gray-100 group flex flex-col">
          <!-- 月份標頭 -->
          <div class="p-3 bg-gray-50 border-b border-gray-100 flex justify-between items-center">
            <span class="font-bold text-gray-900">{t.yearly.monthLabel(month)}</span>
            {#if monthCount > 0}
              <span class="text-xs text-gray-400 font-medium">
                {getUserIndex(month, selectedYear, userIndices)} / {monthCount}
              </span>
            {/if}
          </div>

          <!-- 圖片容器 -->
          <div class="aspect-square relative overflow-hidden bg-gray-100 group/img border-t border-gray-100/50">
            {#if currentItem && thumbUrl}
              {#if !imageLoadStatus[loadKey]}
                <div class="absolute inset-0 bg-gray-200 animate-pulse z-0 pointer-events-none"></div>
              {/if}

              <button
                type="button"
                class="block w-full h-full relative text-left focus:outline-none focus:ring-2 focus:ring-inset focus:ring-blue-500 cursor-pointer"
                onclick={() => openModalForMonth(month)}
                aria-label={t.yearly.viewMonthAria(selectedYear, month)}
              >
                {#if currentItem.type === "video"}
                  <!-- svelte-ignore a11y_media_has_caption -->
                  <video
                    use:checkCachedMedia={loadKey}
                    src={thumbUrl}
                    class="w-full h-full object-cover transition-transform duration-300 relative z-10 group-hover/img:scale-105"
                    autoplay
                    loop
                    muted
                    playsinline
                    onloadeddata={() => (imageLoadStatus[loadKey] = true)}
                  ></video>
                {:else}
                  <img
                    use:checkCachedMedia={loadKey}
                    src={thumbUrl}
                    alt={t.yearly.monthImageAlt(selectedYear, month)}
                    class="w-full h-full object-cover transition-transform duration-300 relative z-10 group-hover/img:scale-105"
                    loading="lazy"
                    decoding="async"
                    onload={() => (imageLoadStatus[loadKey] = true)}
                    onerror={() => (imageLoadStatus[loadKey] = true)}
                  />
                {/if}

                {#if currentItem.type === "youtube"}
                  <div class="absolute inset-0 flex items-center justify-center pointer-events-none z-20">
                    <div class="w-10 h-10 bg-black/60 rounded-full flex items-center justify-center backdrop-blur-sm group-hover/img:bg-red-600 transition-colors shadow-lg">
                      <svg class="w-5 h-5 text-white ml-1" fill="currentColor" viewBox="0 0 24 24">
                        <path d="M8 5v14l11-7z" />
                      </svg>
                    </div>
                  </div>
                {/if}
              </button>

              {#if monthCount > 1}
                <button
                  type="button"
                  class="absolute left-2 top-1/2 -translate-y-1/2 p-1.5 bg-black/50 hover:bg-black/70 text-white rounded-full transition-all opacity-90 md:opacity-0 md:group-hover/img:opacity-100 focus:opacity-100 cursor-pointer z-20 border border-white/10"
                  onclick={(e) => {
                    e.stopPropagation();
                    stepMonthIndex(month, -1);
                  }}
                  aria-label={t.yearly.prevMonthImageAria(month)}
                >
                  <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 19l-7-7 7-7" />
                  </svg>
                </button>
                <button
                  type="button"
                  class="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 bg-black/50 hover:bg-black/70 text-white rounded-full transition-all opacity-90 md:opacity-0 md:group-hover/img:opacity-100 focus:opacity-100 cursor-pointer z-20 border border-white/10"
                  onclick={(e) => {
                    e.stopPropagation();
                    stepMonthIndex(month, 1);
                  }}
                  aria-label={t.yearly.nextMonthImageAria(month)}
                >
                  <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7" />
                  </svg>
                </button>
              {/if}
            {:else}
              <div class="w-full h-full flex flex-col items-center justify-center text-gray-400 bg-gray-50/50 p-4">
                <svg class="w-10 h-10 text-gray-300/80 mb-2.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    stroke-width="1.5"
                    d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253"
                  />
                </svg>
                <span class="text-xs font-semibold text-gray-400 italic">No Art</span>
              </div>
            {/if}
          </div>
        </div>
      {/each}
    </div>
  </div>
</div>

<Lightbox
  isOpen={isModalOpen}
  {locale}
  items={modalImages}
  bind:currentIndex={selectedModalImageIndex}
  onClose={() => (isModalOpen = false)}
/>

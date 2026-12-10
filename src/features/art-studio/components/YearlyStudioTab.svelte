<script lang="ts">
  import { onDestroy, onMount } from "svelte";
  import { getTranslations, type Locale } from "../../../i18n/translations";
  import {
    downloadExportResult,
    renderYearlyBatchCards,
    renderYearlyCanvas,
    resolveSingleCardDimensions,
    revokeExportResult,
  } from "../canvasExport";
  import { DEFAULT_CROP_TRANSFORM, normalizeTransform } from "../cropMath";
  import {
    ASPECT_PRESETS,
    BG_COLOR_SWATCHES,
    DEFAULT_YEARLY_CONFIG,
    LABEL_COLOR_SWATCHES,
    loadSavedTransforms,
    loadStorageJson,
    resolveAspectRatio,
    resolveRadiusTokens,
    resolveSpacingTokens,
    resolveThemePalette,
    resolveYearlyGrid,
    saveStorageJson,
    STUDIO_YEARLY_CONFIG_STORAGE_KEY,
    YEARLY_COLUMN_QUICK_OPTIONS,
    YEARLY_INDICES_STORAGE_KEY,
    YEARLY_OFFSETS_STORAGE_KEY,
    YEARLY_QUICK_PRESETS,
  } from "../presets";
  import type {
    BatchExportOptions,
    CropTransform,
    RenderedExportResult,
    StudioDataSource,
    StudioMediaItem,
    YearlyLayoutConfig,
    YearlySlotData,
  } from "../types";
  import BatchExportPreviewModal from "./BatchExportPreviewModal.svelte";
  import ColorPalettePicker from "./ColorPalettePicker.svelte";
  import EditableMediaFrame from "./EditableMediaFrame.svelte";
  import ExportPreviewModal from "./ExportPreviewModal.svelte";

  interface Props {
    locale: Locale;
    dataSource: StudioDataSource;
    initialYear?: string;
  }

  let { locale, dataSource, initialYear = "" }: Props = $props();
  let t = $derived(getTranslations(locale));

  const MONTH_LABELS = [
    "01 JAN",
    "02 FEB",
    "03 MAR",
    "04 APR",
    "05 MAY",
    "06 JUN",
    "07 JUL",
    "08 AUG",
    "09 SEP",
    "10 OCT",
    "11 NOV",
    "12 DEC",
  ];

  const availableYears = dataSource.availableYears;
  const fallbackYear =
    availableYears[availableYears.length - 1] ||
    new Date().getFullYear().toString();

  let selectedYear = $state(
    initialYear && availableYears.includes(initialYear)
      ? initialYear
      : fallbackYear
  );
  let userIndices = $state<Record<string, number>>({});
  let transforms = $state<Record<string, CropTransform>>({});
  let config = $state<YearlyLayoutConfig>({ ...DEFAULT_YEARLY_CONFIG });
  let editingMonth = $state<number | null>(null);
  let hasMounted = $state(false);

  let isExporting = $state(false);
  let exportProgress = $state("");
  let previewResult = $state<RenderedExportResult | null>(null);

  let isBatchModalOpen = $state(false);
  let isBatchLoading = $state(false);
  let batchProgress = $state("");
  let batchResults = $state<RenderedExportResult[]>([]);
  let batchOptions = $state<BatchExportOptions>({
    includeFrameAndLabel: true,
    includeEmptyMonths: false,
    includeCoverSummary: false,
  });

  onMount(() => {
    userIndices = loadStorageJson<Record<string, number>>(
      YEARLY_INDICES_STORAGE_KEY,
      {}
    );
    transforms = loadSavedTransforms();
    const savedConfig = loadStorageJson<Partial<YearlyLayoutConfig>>(
      STUDIO_YEARLY_CONFIG_STORAGE_KEY,
      {}
    );
    const migratedGrid = resolveYearlyGrid(savedConfig);
    config = {
      ...DEFAULT_YEARLY_CONFIG,
      ...savedConfig,
      columnsPerRow: migratedGrid.cols,
    };
    hasMounted = true;
  });

  onDestroy(() => {
    revokeExportResult(previewResult);
    batchResults.forEach(revokeExportResult);
  });

  $effect(() => {
    if (!hasMounted) return;
    saveStorageJson(YEARLY_INDICES_STORAGE_KEY, userIndices);
  });

  $effect(() => {
    if (!hasMounted) return;
    saveStorageJson(YEARLY_OFFSETS_STORAGE_KEY, transforms);
  });

  $effect(() => {
    if (!hasMounted) return;
    saveStorageJson(STUDIO_YEARLY_CONFIG_STORAGE_KEY, config);
  });

  $effect(() => {
    if (initialYear && availableYears.includes(initialYear)) {
      selectedYear = initialYear;
    }
  });

  let aspectRatio = $derived(
    resolveAspectRatio(
      config.aspectPreset,
      config.customRatioW,
      config.customRatioH
    )
  );
  let singleCardDim = $derived(resolveSingleCardDimensions(aspectRatio));
  let gridDims = $derived(resolveYearlyGrid(config));
  let mobileCols = $derived(Math.min(gridDims.cols, 2));
  let tabletCols = $derived(Math.min(gridDims.cols, 4));
  let spacingTokens = $derived(resolveSpacingTokens(config.spacing));
  let radiusTokens = $derived(resolveRadiusTokens(config.radius));
  let palette = $derived(
    resolveThemePalette(
      config.theme,
      config.customBgColor,
      config.labelBgColor
    )
  );

  let previewTitleText = $derived.by(() => {
    if (config.titleMode === "hidden") return "";
    if (config.titleMode === "custom") return config.customTitle.trim();
    return selectedYear;
  });

  function getMonthItems(month: number): StudioMediaItem[] {
    return dataSource.getMonthItems(selectedYear, month);
  }

  function getMonthItem(month: number): StudioMediaItem | null {
    const items = getMonthItems(month);
    if (items.length === 0) return null;
    const key = `${selectedYear}-${month}`;
    const idx = userIndices[key] || 0;
    return items[idx % items.length] || null;
  }

  function getMonthIndexDisplay(month: number): number {
    const items = getMonthItems(month);
    if (items.length === 0) return 0;
    const key = `${selectedYear}-${month}`;
    return ((userIndices[key] || 0) % items.length) + 1;
  }

  function stepMonthIndex(month: number, delta: number) {
    const items = getMonthItems(month);
    if (items.length <= 1) return;
    const key = `${selectedYear}-${month}`;
    const curr = userIndices[key] || 0;
    userIndices = {
      ...userIndices,
      [key]: (curr + delta + items.length) % items.length,
    };
  }

  function getMonthTransform(month: number): CropTransform {
    const key = `${selectedYear}-${month}`;
    return transforms[key] || DEFAULT_CROP_TRANSFORM;
  }

  function setMonthTransform(month: number, next: CropTransform) {
    const key = `${selectedYear}-${month}`;
    transforms = {
      ...transforms,
      [key]: normalizeTransform(next),
    };
  }

  function applyQuickPreset(patch: Partial<YearlyLayoutConfig>) {
    config = { ...config, ...patch };
  }

  function resetAllLayout() {
    config = { ...DEFAULT_YEARLY_CONFIG };
    editingMonth = null;
  }

  function closePreviewModal() {
    revokeExportResult(previewResult);
    previewResult = null;
  }

  function handleConfirmDownload() {
    if (!previewResult) return;
    downloadExportResult(previewResult);
  }

  async function handleExport() {
    if (isExporting) return;
    editingMonth = null;
    isExporting = true;
    exportProgress = t.studio.common.progressCanvas;

    const slots: YearlySlotData[] = Array.from({ length: 12 }, (_, idx) => {
      const month = idx + 1;
      return {
        month,
        item: getMonthItem(month),
        transform: getMonthTransform(month),
      };
    });

    try {
      const rendered = await renderYearlyCanvas({
        year: selectedYear,
        slots,
        config,
        monthLabels: MONTH_LABELS,
        onProgress: (msg) => {
          exportProgress = msg;
        },
        messages: {
          init: t.studio.common.progressCanvas,
          month: t.studio.yearly.progressMonth,
          download: t.studio.common.progressDownload,
        },
      });
      revokeExportResult(previewResult);
      previewResult = rendered;
    } catch (err) {
      console.error("匯出年度回顧失敗", err);
      alert(t.studio.common.exportError);
    } finally {
      isExporting = false;
      exportProgress = "";
    }
  }

  async function generateBatchCards(nextOptions: BatchExportOptions) {
    if (isBatchLoading) return;
    isBatchLoading = true;
    batchProgress = t.studio.common.progressCanvas;

    const slots: YearlySlotData[] = Array.from({ length: 12 }, (_, idx) => {
      const month = idx + 1;
      return {
        month,
        item: getMonthItem(month),
        transform: getMonthTransform(month),
      };
    });

    try {
      const rendered = await renderYearlyBatchCards({
        year: selectedYear,
        slots,
        config,
        monthLabels: MONTH_LABELS,
        options: nextOptions,
        onProgress: (msg) => {
          batchProgress = msg;
        },
        messages: {
          init: t.studio.common.progressCanvas,
          month: t.studio.yearly.progressMonth,
          download: t.studio.common.progressDownload,
        },
      });
      batchResults.forEach(revokeExportResult);
      batchResults = rendered;
    } catch (err) {
      console.error("批次單張合成失敗", err);
      alert(t.studio.common.exportError);
      isBatchModalOpen = false;
    } finally {
      isBatchLoading = false;
      batchProgress = "";
    }
  }

  function openBatchExportModal() {
    editingMonth = null;
    isBatchModalOpen = true;
    void generateBatchCards(batchOptions);
  }

  function handleChangeBatchOptions(next: BatchExportOptions) {
    batchOptions = next;
    void generateBatchCards(next);
  }

  function closeBatchModal() {
    isBatchModalOpen = false;
    batchResults.forEach(revokeExportResult);
    batchResults = [];
  }

  function handleKeydown(e: KeyboardEvent) {
    if (e.key === "Escape" && editingMonth !== null) {
      editingMonth = null;
    }
  }
</script>

<svelte:window onkeydown={handleKeydown} />

<div class="flex flex-col gap-6">
  <!-- 上方控制面板 -->
  <section class="bg-white border border-gray-200 rounded-2xl shadow-sm p-4 sm:p-5 flex flex-col gap-4">
    <!-- 第一列：年份、快速範本與匯出 -->
    <div class="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-gray-100">
      <div class="flex flex-wrap items-center gap-2">
        <span class="text-xs font-semibold text-gray-500 mr-1">
          {t.studio.yearly.yearLabel}
        </span>
        {#each availableYears as year (year)}
          <button
            type="button"
            onclick={() => {
              selectedYear = year;
              editingMonth = null;
            }}
            class="px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer {selectedYear === year
              ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
              : 'bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100'}"
          >
            {year}
          </button>
        {/each}
      </div>

      <div class="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onclick={resetAllLayout}
          class="px-3 py-2 rounded-lg text-xs font-semibold border border-gray-300 bg-white text-gray-700 hover:bg-gray-50 transition-colors cursor-pointer"
        >
          {t.studio.common.resetAll}
        </button>
        <button
          type="button"
          onclick={openBatchExportModal}
          disabled={isExporting || isBatchLoading}
          class="px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold border border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100 transition-colors cursor-pointer disabled:opacity-50"
        >
          {t.studio.common.exportBatchButton}
        </button>
        <button
          type="button"
          onclick={handleExport}
          disabled={isExporting}
          class="px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold bg-blue-600 hover:bg-blue-700 text-white transition-colors cursor-pointer disabled:opacity-50 flex items-center gap-2 shadow-xs"
        >
          {#if isExporting}
            <svg class="animate-spin h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
              <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
              <path
                class="opacity-75"
                fill="currentColor"
                d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
              ></path>
            </svg>
            <span>{exportProgress || t.studio.common.exportingFallback}</span>
          {:else}
            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                stroke-width="2"
                d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"
              />
            </svg>
            <span>{t.studio.common.exportJpg}</span>
          {/if}
        </button>
      </div>
    </div>

    <!-- 快速範本列 -->
    <div class="flex flex-wrap items-center gap-2">
      <span class="text-xs font-semibold text-gray-500 mr-1">
        {t.studio.yearly.quickPresetsLabel}
      </span>
      {#each YEARLY_QUICK_PRESETS as preset (preset.id)}
        <button
          type="button"
          onclick={() => applyQuickPreset(preset.patch)}
          class="px-2.5 py-1 rounded-md text-xs font-medium bg-indigo-50 text-indigo-700 hover:bg-indigo-100 border border-indigo-200 transition-colors cursor-pointer"
        >
          {t.studio.yearly.presets[preset.id]}
        </button>
      {/each}
    </div>

    <!-- 第二列：比例、網格、背景、間距、圓角、標籤 -->
    <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 pt-2 border-t border-gray-100">
      <!-- 圖片比例 -->
      <div class="flex flex-col gap-1.5">
        <span class="text-xs font-semibold text-gray-600">{t.studio.common.aspectLabel}</span>
        <div class="flex flex-wrap gap-1.5 items-center">
          {#each ASPECT_PRESETS as preset (preset.id)}
            <button
              type="button"
              onclick={() => (config.aspectPreset = preset.id)}
              class="px-2.5 py-1 rounded-md text-xs font-medium border transition-colors cursor-pointer {config.aspectPreset === preset.id
                ? 'bg-slate-800 text-white border-slate-800'
                : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'}"
            >
              {preset.id === "custom" ? t.studio.common.customRatioLabel : preset.id}
            </button>
          {/each}
        </div>
        {#if config.aspectPreset === "custom"}
          <div class="flex items-center gap-2 mt-1 text-xs">
            <label class="flex items-center gap-1 text-gray-600">
              <span>{t.studio.common.widthShort}</span>
              <input
                type="number"
                min="1"
                max="100"
                step="1"
                bind:value={config.customRatioW}
                class="w-16 px-2 py-1 rounded border border-gray-300 text-gray-800 bg-gray-50"
              />
            </label>
            <span class="text-gray-400">:</span>
            <label class="flex items-center gap-1 text-gray-600">
              <span>{t.studio.common.heightShort}</span>
              <input
                type="number"
                min="1"
                max="100"
                step="1"
                bind:value={config.customRatioH}
                class="w-16 px-2 py-1 rounded border border-gray-300 text-gray-800 bg-gray-50"
              />
            </label>
          </div>
        {/if}
        <div class="flex flex-wrap items-center gap-2 mt-0.5 text-[11px] text-gray-500">
          <span class="font-mono">{t.studio.common.batchSingleSizeHint(singleCardDim.width, singleCardDim.height)}</span>
          {#if singleCardDim.isXRecommended}
            <span class="px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200 font-semibold">
              {t.studio.common.batchXRecommendedBadge}
            </span>
          {/if}
        </div>
      </div>

      <!-- 每排張數 & 背景主題 -->
      <div class="flex flex-col gap-3">
        <div class="flex flex-col gap-1.5">
          <div class="flex items-center justify-between gap-2">
            <span class="text-xs font-semibold text-gray-600">{t.studio.yearly.gridLabel}</span>
            <span class="text-[11px] font-medium text-gray-400">
              {t.studio.yearly.columnsSummary(gridDims.cols, gridDims.rows)}
            </span>
          </div>
          <div class="flex flex-wrap items-center gap-1.5">
            {#each YEARLY_COLUMN_QUICK_OPTIONS as colCount (colCount)}
              <button
                type="button"
                onclick={() => (config.columnsPerRow = colCount)}
                class="px-2.5 py-1 rounded-md text-xs font-medium border transition-colors cursor-pointer {gridDims.cols === colCount
                  ? 'bg-slate-800 text-white border-slate-800'
                  : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'}"
              >
                {colCount}
              </button>
            {/each}

            <div class="inline-flex items-center rounded-md border border-gray-200 bg-gray-50 ml-1">
              <button
                type="button"
                onclick={() => (config.columnsPerRow = Math.max(1, gridDims.cols - 1))}
                disabled={gridDims.cols <= 1}
                aria-label={t.studio.yearly.decreaseColsAria}
                class="px-2 py-1 text-xs font-bold text-gray-700 hover:bg-gray-100 disabled:opacity-35 cursor-pointer"
              >
                −
              </button>
              <span class="px-2 text-xs font-mono font-semibold text-gray-800 min-w-[2rem] text-center">
                {gridDims.cols}
              </span>
              <button
                type="button"
                onclick={() => (config.columnsPerRow = Math.min(12, gridDims.cols + 1))}
                disabled={gridDims.cols >= 12}
                aria-label={t.studio.yearly.increaseColsAria}
                class="px-2 py-1 text-xs font-bold text-gray-700 hover:bg-gray-100 disabled:opacity-35 cursor-pointer"
              >
                +
              </button>
            </div>
          </div>
        </div>

        <div class="flex flex-col gap-2">
          <span class="text-xs font-semibold text-gray-600">{t.studio.common.themeLabel}</span>
          <div class="flex flex-wrap items-center gap-1.5">
            {#each [
              { id: "light", label: t.studio.common.themeLight },
              { id: "white", label: t.studio.common.themeWhite },
              { id: "dark", label: t.studio.common.themeDark },
            ] as item (item.id)}
              <button
                type="button"
                onclick={() => (config.theme = item.id as YearlyLayoutConfig["theme"])}
                class="px-2.5 py-1 rounded-md text-xs font-medium border transition-colors cursor-pointer {config.theme === item.id
                  ? 'bg-slate-800 text-white border-slate-800'
                  : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'}"
              >
                {item.label}
              </button>
            {/each}
          </div>
          <ColorPalettePicker
            swatches={BG_COLOR_SWATCHES}
            value={config.customBgColor}
            isCustomActive={config.theme === "custom"}
            pickerAriaLabel={t.studio.common.customBgAria}
            onSelect={(hex) => {
              config.customBgColor = hex;
              config.theme = "custom";
            }}
          />
        </div>
      </div>

      <!-- 間距、圓角、標籤位置 -->
      <div class="flex flex-col gap-3">
        <div class="flex flex-col gap-1.5">
          <span class="text-xs font-semibold text-gray-600">{t.studio.common.spacingLabel}</span>
          <div class="flex flex-wrap gap-1.5">
            {#each [
              { id: "none", label: t.studio.common.spacingNone },
              { id: "compact", label: t.studio.common.spacingCompact },
              { id: "normal", label: t.studio.common.spacingNormal },
              { id: "relaxed", label: t.studio.common.spacingRelaxed },
            ] as sp (sp.id)}
              <button
                type="button"
                onclick={() => (config.spacing = sp.id as YearlyLayoutConfig["spacing"])}
                class="px-2.5 py-1 rounded-md text-xs font-medium border transition-colors cursor-pointer {config.spacing === sp.id
                  ? 'bg-slate-800 text-white border-slate-800'
                  : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'}"
              >
                {sp.label}
              </button>
            {/each}
          </div>
        </div>

        <div class="flex flex-wrap gap-4">
          <div class="flex flex-col gap-1.5">
            <span class="text-xs font-semibold text-gray-600">{t.studio.common.radiusLabel}</span>
            <div class="flex gap-1.5">
              {#each [
                { id: "rounded", label: t.studio.common.radiusRounded },
                { id: "none", label: t.studio.common.radiusNone },
              ] as rad (rad.id)}
                <button
                  type="button"
                  onclick={() => (config.radius = rad.id as YearlyLayoutConfig["radius"])}
                  class="px-2.5 py-1 rounded-md text-xs font-medium border transition-colors cursor-pointer {config.radius === rad.id
                    ? 'bg-slate-800 text-white border-slate-800'
                    : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'}"
                >
                  {rad.label}
                </button>
              {/each}
            </div>
          </div>

          <div class="flex flex-col gap-1.5">
            <span class="text-xs font-semibold text-gray-600">{t.studio.common.labelPositionLabel}</span>
            <div class="flex flex-wrap gap-1.5">
              {#each [
                { id: "header", label: t.studio.common.labelHeader },
                { id: "overlay", label: t.studio.common.labelOverlay },
                { id: "hidden", label: t.studio.common.labelHidden },
              ] as lp (lp.id)}
                <button
                  type="button"
                  onclick={() => (config.labelPosition = lp.id as YearlyLayoutConfig["labelPosition"])}
                  class="px-2.5 py-1 rounded-md text-xs font-medium border transition-colors cursor-pointer {config.labelPosition === lp.id
                    ? 'bg-slate-800 text-white border-slate-800'
                    : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'}"
                >
                  {lp.label}
                </button>
              {/each}
            </div>
          </div>
        </div>

        {#if config.labelPosition !== "hidden"}
          <div class="flex flex-col gap-1.5">
            <span class="text-xs font-semibold text-gray-600">{t.studio.common.labelBgColorLabel}</span>
            <ColorPalettePicker
              swatches={LABEL_COLOR_SWATCHES}
              value={config.labelBgColor}
              isCustomActive={Boolean(config.labelBgColor)}
              allowAuto={true}
              autoLabel={t.studio.common.labelBgAuto}
              pickerAriaLabel={t.studio.common.customLabelBgAria}
              onSelect={(hex) => (config.labelBgColor = hex)}
              onSelectAuto={() => (config.labelBgColor = "")}
            />
          </div>
        {/if}
      </div>
    </div>

    <!-- 第三列：主標題與署名 -->
    <div class="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-gray-100">
      <div class="flex flex-col gap-1.5">
        <span class="text-xs font-semibold text-gray-600">{t.studio.yearly.titleModeLabel}</span>
        <div class="flex flex-wrap items-center gap-1.5">
          {#each [
            { id: "year", label: t.studio.yearly.titleModeYear },
            { id: "custom", label: t.studio.yearly.titleModeCustom },
            { id: "hidden", label: t.studio.yearly.titleModeHidden },
          ] as tm (tm.id)}
            <button
              type="button"
              onclick={() => (config.titleMode = tm.id as YearlyLayoutConfig["titleMode"])}
              class="px-2.5 py-1 rounded-md text-xs font-medium border transition-colors cursor-pointer {config.titleMode === tm.id
                ? 'bg-slate-800 text-white border-slate-800'
                : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'}"
            >
              {tm.label}
            </button>
          {/each}
          {#if config.titleMode === "custom"}
            <input
              type="text"
              bind:value={config.customTitle}
              placeholder={t.studio.yearly.customTitlePlaceholder}
              class="flex-1 min-w-[160px] px-2.5 py-1 rounded-md border border-gray-300 text-xs text-gray-800 bg-gray-50"
            />
          {/if}
        </div>
      </div>

      <div class="flex flex-col gap-1.5">
        <label class="flex flex-col gap-1.5">
          <span class="text-xs font-semibold text-gray-600">{t.studio.common.signatureLabel}</span>
          <input
            type="text"
            bind:value={config.signature}
            placeholder={t.studio.common.signaturePlaceholder}
            class="px-3 py-1.5 rounded-md border border-gray-300 text-xs text-gray-800 bg-gray-50"
          />
        </label>
      </div>
    </div>
  </section>

  <!-- 窄螢幕網格提示 -->
  <p class="lg:hidden text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 text-center">
    {t.studio.yearly.mobileGridNotice(gridDims.cols, gridDims.rows)}
  </p>

  <!-- 下方全寬即時所見即所得預覽畫布 -->
  <div
    class="rounded-2xl border border-gray-200 shadow-sm transition-colors"
    style="background: linear-gradient(180deg, {palette.bgStart} 0%, {palette.bgEnd} 100%); padding: {spacingTokens.cssPadPx}px;"
  >
    {#if previewTitleText}
      <h2
        class="text-center font-extrabold tracking-tight text-2xl sm:text-3xl lg:text-4xl mb-6"
        style="color: {palette.titleText};"
      >
        {previewTitleText}
      </h2>
    {/if}

    <div
      class="yearly-studio-grid"
      style="gap: {spacingTokens.cssGapPx}px; --cols-sm: {mobileCols}; --cols-md: {tabletCols}; --cols-lg: {gridDims.cols};"
    >
      {#each Array(12) as _, i (i)}
        {@const month = i + 1}
        {@const monthItems = getMonthItems(month)}
        {@const monthCount = monthItems.length}
        {@const currentItem = getMonthItem(month)}
        {@const transform = getMonthTransform(month)}
        {@const isEditing = editingMonth === month}

        <div
          class="group relative flex flex-col overflow-hidden transition-shadow {spacingTokens.cssGapPx > 0 ? 'shadow-sm' : ''}"
          style="background-color: {palette.cardBg}; border-radius: {radiusTokens.cssRadiusPx}px; border: {spacingTokens.cssGapPx > 0 || radiusTokens.cssRadiusPx > 0 ? `1px solid ${palette.cardBorder}` : 'none'};"
        >
          {#if config.labelPosition === "header"}
            <div
              class="px-3 py-2 flex items-center justify-between text-xs sm:text-sm font-bold"
              style="background-color: {palette.headerBg}; color: {palette.cardText}; border-bottom: 1px solid {palette.headerBorder};"
            >
              <span>{MONTH_LABELS[i]}</span>
              {#if monthCount > 0}
                <span class="text-[11px] font-medium" style="color: {palette.headerMutedText};">
                  {getMonthIndexDisplay(month)} / {monthCount}
                </span>
              {/if}
            </div>
          {/if}

          <div class="relative">
            <EditableMediaFrame
              item={currentItem}
              {aspectRatio}
              {transform}
              {isEditing}
              alt={t.yearly.monthImageAlt(selectedYear, month)}
              noArtLabel={t.studio.common.noArt}
              editLabel={t.studio.common.editButton}
              doneLabel={t.studio.common.doneButton}
              resetLabel={t.studio.common.resetCropButton}
              zoomInAria={t.studio.common.zoomInAria}
              zoomOutAria={t.studio.common.zoomOutAria}
              editingHint={t.studio.common.editingHint}
              onStartEdit={() => (editingMonth = month)}
              onStopEdit={() => (editingMonth = null)}
              onChangeTransform={(next) => setMonthTransform(month, next)}
            />

            {#if config.labelPosition === "overlay"}
              <div
                class="absolute top-2 left-2 z-20 px-2 py-0.5 rounded-md text-[11px] font-bold pointer-events-none backdrop-blur-xs"
                style="background-color: {palette.overlayBg}; color: {palette.overlayText};"
              >
                {MONTH_LABELS[i]}
              </div>
            {/if}

            {#if monthCount > 1 && !isEditing}
              <button
                type="button"
                onclick={(e) => {
                  e.stopPropagation();
                  stepMonthIndex(month, -1);
                }}
                aria-label={t.studio.yearly.prevMonthArtAria(month)}
                class="absolute left-1.5 top-1/2 -translate-y-1/2 p-1.5 rounded-full bg-black/55 hover:bg-black/75 text-white z-20 transition-opacity opacity-90 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 cursor-pointer"
              >
                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 19l-7-7 7-7" />
                </svg>
              </button>
              <button
                type="button"
                onclick={(e) => {
                  e.stopPropagation();
                  stepMonthIndex(month, 1);
                }}
                aria-label={t.studio.yearly.nextMonthArtAria(month)}
                class="absolute right-1.5 top-1/2 -translate-y-1/2 p-1.5 rounded-full bg-black/55 hover:bg-black/75 text-white z-20 transition-opacity opacity-90 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 cursor-pointer"
              >
                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7" />
                </svg>
              </button>
            {/if}
          </div>
        </div>
      {/each}
    </div>

    {#if config.signature.trim()}
      <p
        class="mt-5 text-right text-xs sm:text-sm font-semibold"
        style="color: {palette.mutedText};"
      >
        {config.signature.trim()}
      </p>
    {/if}
  </div>
</div>

<ExportPreviewModal
  result={previewResult}
  title={t.studio.common.previewModalTitle}
  subtitle={t.studio.common.previewModalSubtitle}
  downloadLabel={t.studio.common.previewDownloadButton}
  backLabel={t.studio.common.previewBackButton}
  closeAria={t.studio.common.previewCloseAria}
  onDownload={handleConfirmDownload}
  onClose={closePreviewModal}
/>

<BatchExportPreviewModal
  isOpen={isBatchModalOpen}
  results={batchResults}
  zipFilename={`${selectedYear}_Yearly_Cards_X.zip`}
  isLoading={isBatchLoading}
  progressText={batchProgress}
  options={batchOptions}
  showYearlyOptions={true}
  labels={{
    title: t.studio.common.batchModalTitle,
    subtitle: t.studio.common.batchModalSubtitle,
    xSizeTip: t.studio.common.batchXSizeTip,
    countBadge: t.studio.common.batchCountBadge,
    toggleFrame: t.studio.common.batchToggleFrame,
    toggleEmptyMonths: t.studio.common.batchToggleEmptyMonths,
    toggleCover: t.studio.common.batchToggleCover,
    emptyWarning: t.studio.common.batchEmptyWarning,
    downloadSingle: t.studio.common.batchDownloadSingle,
    downloadZip: t.studio.common.batchDownloadZip,
    packingZip: t.studio.common.batchPackingZip,
    backButton: t.studio.common.previewBackButton,
    closeAria: t.studio.common.previewCloseAria,
  }}
  onChangeOptions={handleChangeBatchOptions}
  onClose={closeBatchModal}
/>

<style>
  .yearly-studio-grid {
    display: grid;
    grid-template-columns: repeat(var(--cols-sm, 2), minmax(0, 1fr));
  }
  @media (min-width: 640px) {
    .yearly-studio-grid {
      grid-template-columns: repeat(var(--cols-md, 4), minmax(0, 1fr));
    }
  }
  @media (min-width: 1024px) {
    .yearly-studio-grid {
      grid-template-columns: repeat(var(--cols-lg, 4), minmax(0, 1fr));
    }
  }
</style>

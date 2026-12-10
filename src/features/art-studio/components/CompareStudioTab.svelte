<script lang="ts">
  import { onDestroy, onMount } from "svelte";
  import { getTranslations, type Locale } from "../../../i18n/translations";
  import {
    downloadExportResult,
    renderCompareBatchCards,
    renderCompareCanvas,
    resolveSingleCardDimensions,
    revokeExportResult,
    type CompareResolvedSlot,
  } from "../canvasExport";
  import { DEFAULT_CROP_TRANSFORM, normalizeTransform } from "../cropMath";
  import {
    ASPECT_PRESETS,
    BG_COLOR_SWATCHES,
    DEFAULT_COMPARE_CONFIG,
    LABEL_COLOR_SWATCHES,
    loadStorageJson,
    resolveAspectRatio,
    resolveRadiusTokens,
    resolveSpacingTokens,
    resolveThemePalette,
    saveStorageJson,
    STUDIO_COMPARE_CONFIG_STORAGE_KEY,
  } from "../presets";
  import type {
    BatchExportOptions,
    CompareLayoutConfig,
    CompareSlotState,
    CropTransform,
    RenderedExportResult,
    StudioDataSource,
    StudioMediaItem,
  } from "../types";
  import BatchExportPreviewModal from "./BatchExportPreviewModal.svelte";
  import ColorPalettePicker from "./ColorPalettePicker.svelte";
  import EditableMediaFrame from "./EditableMediaFrame.svelte";
  import ExportPreviewModal from "./ExportPreviewModal.svelte";

  interface Props {
    locale: Locale;
    dataSource: StudioDataSource;
  }

  let { locale, dataSource }: Props = $props();
  let t = $derived(getTranslations(locale));

  const availableYears = dataSource.availableYears;
  let config = $state<CompareLayoutConfig>({ ...DEFAULT_COMPARE_CONFIG });
  let slots = $state<CompareSlotState[]>([]);
  let showPickers = $state(true);
  let editingSlotId = $state<string | null>(null);
  let isExporting = $state(false);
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
  let hasMounted = $state(false);
  let slotSeq = 1;

  function createSlot(preferLatest: boolean): CompareSlotState {
    const year = preferLatest
      ? availableYears[availableYears.length - 1] || ""
      : availableYears[0] || "";
    const months = year ? dataSource.getAvailableMonths(year) : [];
    const month =
      months.length > 0
        ? preferLatest
          ? months[months.length - 1].month
          : months[0].month
        : null;
    const items = year && month ? dataSource.getMonthItems(year, month) : [];
    return {
      id: `slot-${slotSeq++}`,
      year,
      month,
      itemId: items[0]?.id ?? null,
      customLabel: "",
      transform: { ...DEFAULT_CROP_TRANSFORM },
    };
  }

  slots = [createSlot(false), createSlot(true)];

  onMount(() => {
    const saved = loadStorageJson<Partial<CompareLayoutConfig>>(
      STUDIO_COMPARE_CONFIG_STORAGE_KEY,
      {}
    );
    config = { ...DEFAULT_COMPARE_CONFIG, ...saved };
    if (config.orientation === "grid-2x2" && slots.length < 4) {
      config.orientation = "horizontal";
    }
    hasMounted = true;
  });

  onDestroy(() => {
    revokeExportResult(previewResult);
    batchResults.forEach(revokeExportResult);
  });

  $effect(() => {
    if (!hasMounted) return;
    saveStorageJson(STUDIO_COMPARE_CONFIG_STORAGE_KEY, config);
  });

  let aspectRatio = $derived(
    resolveAspectRatio(
      config.aspectPreset,
      config.customRatioW,
      config.customRatioH
    )
  );
  let singleCardDim = $derived(resolveSingleCardDimensions(aspectRatio));
  let spacingTokens = $derived(resolveSpacingTokens(config.spacing));
  let radiusTokens = $derived(resolveRadiusTokens(config.radius));
  let palette = $derived(
    resolveThemePalette(
      config.theme,
      config.customBgColor,
      config.labelBgColor
    )
  );

  let effectiveOrientation = $derived(
    config.orientation === "grid-2x2" && slots.length < 4
      ? "horizontal"
      : config.orientation
  );

  function resolveSlotItem(slot: CompareSlotState): StudioMediaItem | null {
    if (!slot.year || !slot.month) return null;
    const items = dataSource.getMonthItems(slot.year, slot.month);
    if (items.length === 0) return null;
    return items.find((i) => i.id === slot.itemId) || items[0] || null;
  }

  function formatSlotLabel(
    slot: CompareSlotState,
    item: StudioMediaItem | null
  ): string {
    if (slot.customLabel.trim()) return slot.customLabel.trim();
    if (item?.year && item?.month) {
      return `${item.year}.${String(item.month).padStart(2, "0")}`;
    }
    if (slot.year && slot.month) {
      return `${slot.year}.${String(slot.month).padStart(2, "0")}`;
    }
    return slot.year || "--";
  }

  function updateSlotYear(slotId: string, year: string) {
    const months = dataSource.getAvailableMonths(year);
    const month = months[0]?.month ?? null;
    const items = month ? dataSource.getMonthItems(year, month) : [];
    slots = slots.map((s) =>
      s.id === slotId
        ? { ...s, year, month, itemId: items[0]?.id ?? null }
        : s
    );
  }

  function updateSlotMonth(slotId: string, month: number) {
    slots = slots.map((s) => {
      if (s.id !== slotId) return s;
      const items = dataSource.getMonthItems(s.year, month);
      return { ...s, month, itemId: items[0]?.id ?? null };
    });
  }

  function updateSlotItem(slotId: string, itemId: string) {
    slots = slots.map((s) => (s.id === slotId ? { ...s, itemId } : s));
  }

  function updateSlotLabel(slotId: string, customLabel: string) {
    slots = slots.map((s) => (s.id === slotId ? { ...s, customLabel } : s));
  }

  function updateSlotTransform(slotId: string, transform: CropTransform) {
    const norm = normalizeTransform(transform);
    slots = slots.map((s) => (s.id === slotId ? { ...s, transform: norm } : s));
  }

  function addSlot() {
    if (slots.length >= 4) return;
    slots = [...slots, createSlot(true)];
  }

  function removeSlot(slotId: string) {
    if (slots.length <= 2) return;
    slots = slots.filter((s) => s.id !== slotId);
    if (editingSlotId === slotId) editingSlotId = null;
    if (config.orientation === "grid-2x2" && slots.length < 4) {
      config.orientation = "horizontal";
    }
  }

  function moveSlot(index: number, delta: number) {
    const target = index + delta;
    if (target < 0 || target >= slots.length) return;
    const copy = [...slots];
    const [moved] = copy.splice(index, 1);
    copy.splice(target, 0, moved);
    slots = copy;
  }

  function resetAllLayout() {
    config = { ...DEFAULT_COMPARE_CONFIG };
    editingSlotId = null;
  }

  let resolvedSlots = $derived.by(() => {
    return slots
      .map((slot) => {
        const item = resolveSlotItem(slot);
        if (!item) return null;
        return {
          slot,
          item,
          displayLabel: formatSlotLabel(slot, item),
        } satisfies CompareResolvedSlot;
      })
      .filter((entry): entry is CompareResolvedSlot => entry !== null);
  });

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
    if (resolvedSlots.length < 2) {
      alert(t.studio.compare.needMoreSlots);
      return;
    }
    editingSlotId = null;
    isExporting = true;
    try {
      const rendered = await renderCompareCanvas({
        slots: resolvedSlots,
        config,
        messages: {
          init: t.studio.common.progressCanvas,
          download: t.studio.common.progressDownload,
        },
      });
      revokeExportResult(previewResult);
      previewResult = rendered;
    } catch (err) {
      console.error("匯出比對圖失敗", err);
      alert(t.studio.common.exportError);
    } finally {
      isExporting = false;
    }
  }

  async function generateBatchCards(nextOptions: BatchExportOptions) {
    if (isBatchLoading) return;
    if (resolvedSlots.length < 2) {
      alert(t.studio.compare.needMoreSlots);
      isBatchModalOpen = false;
      return;
    }
    isBatchLoading = true;
    batchProgress = t.studio.common.progressCanvas;
    try {
      const rendered = await renderCompareBatchCards({
        slots: resolvedSlots,
        config,
        options: { includeFrameAndLabel: nextOptions.includeFrameAndLabel },
        onProgress: (msg) => {
          batchProgress = msg;
        },
        messages: {
          init: t.studio.common.progressCanvas,
          download: t.studio.common.progressDownload,
        },
      });
      batchResults.forEach(revokeExportResult);
      batchResults = rendered;
    } catch (err) {
      console.error("作品比對批次匯出失敗", err);
      alert(t.studio.common.exportError);
      isBatchModalOpen = false;
    } finally {
      isBatchLoading = false;
      batchProgress = "";
    }
  }

  function openBatchExportModal() {
    if (resolvedSlots.length < 2) {
      alert(t.studio.compare.needMoreSlots);
      return;
    }
    editingSlotId = null;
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
    if (e.key === "Escape" && editingSlotId !== null) {
      editingSlotId = null;
    }
  }
</script>

<svelte:window onkeydown={handleKeydown} />

<div class="flex flex-col gap-6">
  <!-- 上方設定面板 -->
  <section class="bg-white border border-gray-200 rounded-2xl shadow-sm p-4 sm:p-5 flex flex-col gap-4">
    <!-- 槽位操作與匯出列 -->
    <div class="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-gray-100">
      <div class="flex flex-wrap items-center gap-2">
        <span class="text-xs font-semibold text-gray-700 bg-gray-100 px-2.5 py-1 rounded-md">
          {t.studio.compare.slotsCount(slots.length)}
        </span>
        <button
          type="button"
          onclick={addSlot}
          disabled={slots.length >= 4}
          class="px-3 py-1.5 rounded-lg text-xs font-semibold border border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100 disabled:opacity-40 cursor-pointer transition-colors"
        >
          {t.studio.compare.addSlot}
        </button>
        <button
          type="button"
          onclick={() => (showPickers = !showPickers)}
          class="px-3 py-1.5 rounded-lg text-xs font-semibold border border-gray-200 bg-white text-gray-700 hover:bg-gray-50 cursor-pointer transition-colors"
        >
          {showPickers
            ? t.studio.compare.togglePickersClose
            : t.studio.compare.togglePickersOpen}
        </button>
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
          disabled={isExporting || isBatchLoading || resolvedSlots.length < 2}
          class="px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold border border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100 transition-colors cursor-pointer disabled:opacity-50"
        >
          {t.studio.common.exportBatchButton}
        </button>
        <button
          type="button"
          onclick={handleExport}
          disabled={isExporting || resolvedSlots.length < 2}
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
            <span>{t.studio.common.exportingFallback}</span>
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

    <!-- 排版控制列 -->
    <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
      <!-- 排列方向 & 尺寸模式 -->
      <div class="flex flex-col gap-3">
        <div class="flex flex-col gap-1.5">
          <span class="text-xs font-semibold text-gray-600">{t.studio.compare.orientationLabel}</span>
          <div class="flex flex-wrap gap-1.5">
            <button
              type="button"
              onclick={() => (config.orientation = "horizontal")}
              class="px-2.5 py-1 rounded-md text-xs font-medium border transition-colors cursor-pointer {effectiveOrientation === 'horizontal'
                ? 'bg-slate-800 text-white border-slate-800'
                : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'}"
            >
              {t.studio.compare.orientationHorizontal}
            </button>
            <button
              type="button"
              onclick={() => (config.orientation = "vertical")}
              class="px-2.5 py-1 rounded-md text-xs font-medium border transition-colors cursor-pointer {effectiveOrientation === 'vertical'
                ? 'bg-slate-800 text-white border-slate-800'
                : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'}"
            >
              {t.studio.compare.orientationVertical}
            </button>
            {#if slots.length === 4}
              <button
                type="button"
                onclick={() => (config.orientation = "grid-2x2")}
                class="px-2.5 py-1 rounded-md text-xs font-medium border transition-colors cursor-pointer {effectiveOrientation === 'grid-2x2'
                  ? 'bg-slate-800 text-white border-slate-800'
                  : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'}"
              >
                {t.studio.compare.orientationGrid2x2}
              </button>
            {/if}
          </div>
        </div>

        <div class="flex flex-col gap-1.5">
          <span class="text-xs font-semibold text-gray-600">{t.studio.compare.sizingModeLabel}</span>
          <div class="flex flex-wrap gap-1.5">
            <button
              type="button"
              onclick={() => {
                config.sizingMode = "original";
                editingSlotId = null;
              }}
              class="px-2.5 py-1 rounded-md text-xs font-medium border transition-colors cursor-pointer {config.sizingMode === 'original'
                ? 'bg-slate-800 text-white border-slate-800'
                : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'}"
            >
              {t.studio.compare.sizingOriginal}
            </button>
            <button
              type="button"
              onclick={() => (config.sizingMode = "crop")}
              class="px-2.5 py-1 rounded-md text-xs font-medium border transition-colors cursor-pointer {config.sizingMode === 'crop'
                ? 'bg-slate-800 text-white border-slate-800'
                : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'}"
            >
              {t.studio.compare.sizingCrop}
            </button>
          </div>
        </div>
      </div>

      <!-- 比例設定（僅統一裁切時） + 背景主題 -->
      <div class="flex flex-col gap-3">
        {#if config.sizingMode === "crop"}
          <div class="flex flex-col gap-1.5">
            <span class="text-xs font-semibold text-gray-600">{t.studio.common.aspectLabel}</span>
            <div class="flex flex-wrap gap-1.5">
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
        {/if}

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
                onclick={() => (config.theme = item.id as CompareLayoutConfig["theme"])}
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
                onclick={() => (config.spacing = sp.id as CompareLayoutConfig["spacing"])}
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
                  onclick={() => (config.radius = rad.id as CompareLayoutConfig["radius"])}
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
                  onclick={() => (config.labelPosition = lp.id as CompareLayoutConfig["labelPosition"])}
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

    <!-- 主標題與署名 -->
    <div class="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-gray-100">
      <label class="flex flex-col gap-1.5">
        <span class="text-xs font-semibold text-gray-600">{t.studio.compare.titleLabel}</span>
        <input
          type="text"
          bind:value={config.title}
          placeholder={t.studio.compare.titlePlaceholder}
          class="px-3 py-1.5 rounded-md border border-gray-300 text-xs text-gray-800 bg-gray-50"
        />
      </label>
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

    <!-- 摺疊選圖區 -->
    {#if showPickers}
      <div class="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 border-t border-gray-100">
        {#each slots as slot, idx (slot.id)}
          {@const months = dataSource.getAvailableMonths(slot.year)}
          {@const items = slot.month ? dataSource.getMonthItems(slot.year, slot.month) : []}
          {@const currentItem = resolveSlotItem(slot)}

          <div class="p-3.5 rounded-xl border border-gray-200 bg-gray-50/70 flex flex-col gap-3">
            <div class="flex items-center justify-between gap-2">
              <span class="text-xs font-bold text-gray-800">
                {t.studio.compare.slotTitle(idx)}
              </span>

              <div class="flex items-center gap-1">
                <button
                  type="button"
                  onclick={() => moveSlot(idx, -1)}
                  disabled={idx === 0}
                  aria-label={t.studio.compare.moveLeftAria}
                  class="px-2 py-1 rounded border border-gray-200 bg-white text-gray-600 hover:bg-gray-100 disabled:opacity-35 text-xs cursor-pointer"
                >
                  ←
                </button>
                <button
                  type="button"
                  onclick={() => moveSlot(idx, 1)}
                  disabled={idx === slots.length - 1}
                  aria-label={t.studio.compare.moveRightAria}
                  class="px-2 py-1 rounded border border-gray-200 bg-white text-gray-600 hover:bg-gray-100 disabled:opacity-35 text-xs cursor-pointer"
                >
                  →
                </button>
                {#if slots.length > 2}
                  <button
                    type="button"
                    onclick={() => removeSlot(slot.id)}
                    aria-label={t.studio.compare.removeSlotAria}
                    class="px-2 py-1 rounded border border-red-200 bg-red-50 text-red-600 hover:bg-red-100 text-xs font-semibold cursor-pointer"
                  >
                    ✕
                  </button>
                {/if}
              </div>
            </div>

            <div class="grid grid-cols-2 gap-2">
              <label class="flex flex-col gap-1 text-xs">
                <span class="text-gray-500 font-medium">{t.studio.compare.yearLabel}</span>
                <select
                  value={slot.year}
                  onchange={(e) => updateSlotYear(slot.id, e.currentTarget.value)}
                  class="px-2.5 py-1.5 rounded-md border border-gray-300 bg-white text-gray-800 text-xs font-medium"
                >
                  {#each availableYears as yr (yr)}
                    <option value={yr}>{yr}</option>
                  {/each}
                </select>
              </label>

              <label class="flex flex-col gap-1 text-xs">
                <span class="text-gray-500 font-medium">{t.studio.compare.monthLabel}</span>
                <select
                  value={slot.month ?? ""}
                  onchange={(e) => updateSlotMonth(slot.id, Number(e.currentTarget.value))}
                  disabled={months.length === 0}
                  class="px-2.5 py-1.5 rounded-md border border-gray-300 bg-white text-gray-800 text-xs font-medium"
                >
                  {#if months.length === 0}
                    <option value="">{t.studio.compare.noArtInYear}</option>
                  {:else}
                    {#each months as mObj (mObj.month)}
                      <option value={mObj.month}>
                        {t.studio.compare.monthOption(mObj.month, mObj.count)}
                      </option>
                    {/each}
                  {/if}
                </select>
              </label>
            </div>

            {#if items.length > 0}
              <div class="grid grid-cols-5 sm:grid-cols-6 gap-1.5 max-h-28 overflow-y-auto p-1.5 bg-white rounded-lg border border-gray-200">
                {#each items as item (item.id)}
                  <button
                    type="button"
                    onclick={() => updateSlotItem(slot.id, item.id)}
                    aria-label={item.date || item.id}
                    class="aspect-square rounded overflow-hidden border-2 transition-all cursor-pointer {currentItem?.id === item.id
                      ? 'border-blue-600 ring-2 ring-blue-100 scale-95'
                      : 'border-transparent opacity-75 hover:opacity-100'}"
                  >
                    <img
                      src={item.thumbUrl}
                      alt={item.date || ""}
                      class="w-full h-full object-cover"
                      loading="lazy"
                    />
                  </button>
                {/each}
              </div>
            {/if}

            <label class="flex flex-col gap-1 text-xs">
              <span class="text-gray-500 font-medium">{t.studio.compare.customLabel}</span>
              <input
                type="text"
                value={slot.customLabel}
                oninput={(e) => updateSlotLabel(slot.id, e.currentTarget.value)}
                placeholder={t.studio.compare.customLabelPlaceholder}
                class="px-2.5 py-1.5 rounded-md border border-gray-300 bg-white text-gray-800 text-xs"
              />
            </label>
          </div>
        {/each}
      </div>
    {/if}
  </section>

  <!-- 下方全寬即時合成預覽 -->
  <div
    class="rounded-2xl border border-gray-200 shadow-sm transition-colors"
    style="background: linear-gradient(180deg, {palette.bgStart} 0%, {palette.bgEnd} 100%); padding: {spacingTokens.cssPadPx}px;"
  >
    {#if config.title.trim()}
      <h2
        class="text-center font-extrabold tracking-tight text-2xl sm:text-3xl mb-6"
        style="color: {palette.titleText};"
      >
        {config.title.trim()}
      </h2>
    {/if}

    {#if resolvedSlots.length < 2}
      <p class="text-center text-sm py-16" style="color: {palette.mutedText};">
        {t.studio.compare.emptyPreviewHint}
      </p>
    {:else if config.sizingMode === "crop"}
      <div
        class={effectiveOrientation === "vertical"
          ? "flex flex-col max-w-2xl mx-auto"
          : effectiveOrientation === "grid-2x2"
            ? "grid grid-cols-1 sm:grid-cols-2 max-w-5xl mx-auto"
            : "grid grid-cols-1 sm:grid-cols-2 lg:grid-flow-col lg:auto-cols-fr"}
        style="gap: {spacingTokens.cssGapPx}px;"
      >
        {#each slots as slot (slot.id)}
          {@const item = resolveSlotItem(slot)}
          {@const label = formatSlotLabel(slot, item)}
          {@const isEditing = editingSlotId === slot.id}

          <div
            class="group relative flex flex-col overflow-hidden {spacingTokens.cssGapPx > 0 ? 'shadow-sm' : ''}"
            style="background-color: {palette.cardBg}; border-radius: {radiusTokens.cssRadiusPx}px; border: {spacingTokens.cssGapPx > 0 || radiusTokens.cssRadiusPx > 0 ? `1px solid ${palette.cardBorder}` : 'none'};"
          >
            {#if config.labelPosition === "header"}
              <div
                class="px-3 py-2 text-center text-xs sm:text-sm font-bold"
                style="background-color: {palette.headerBg}; color: {palette.cardText}; border-bottom: 1px solid {palette.headerBorder};"
              >
                {label}
              </div>
            {/if}

            <div class="relative">
              <EditableMediaFrame
                {item}
                {aspectRatio}
                transform={slot.transform}
                {isEditing}
                alt={label}
                noArtLabel={t.studio.common.noArt}
                editLabel={t.studio.common.editButton}
                doneLabel={t.studio.common.doneButton}
                resetLabel={t.studio.common.resetCropButton}
                zoomInAria={t.studio.common.zoomInAria}
                zoomOutAria={t.studio.common.zoomOutAria}
                editingHint={t.studio.common.editingHint}
                onStartEdit={() => (editingSlotId = slot.id)}
                onStopEdit={() => (editingSlotId = null)}
                onChangeTransform={(next) => updateSlotTransform(slot.id, next)}
              />

              {#if config.labelPosition === "overlay"}
                <div
                  class="absolute top-2 left-2 z-20 px-2.5 py-0.5 rounded-md text-xs font-bold pointer-events-none backdrop-blur-xs"
                  style="background-color: {palette.overlayBg}; color: {palette.overlayText};"
                >
                  {label}
                </div>
              {/if}
            </div>
          </div>
        {/each}
      </div>
    {:else}
      <!-- 保持原圖完整比例預覽 -->
      <div
        class={effectiveOrientation === "vertical"
          ? "flex flex-col max-w-2xl mx-auto"
          : effectiveOrientation === "grid-2x2"
            ? "grid grid-cols-1 sm:grid-cols-2 items-center max-w-5xl mx-auto"
            : "flex flex-col lg:flex-row items-center justify-center"}
        style="gap: {spacingTokens.cssGapPx}px;"
      >
        {#each resolvedSlots as entry (entry.slot.id)}
          <div
            class="relative flex flex-col overflow-hidden {effectiveOrientation === 'vertical' ? 'w-full' : 'w-full lg:w-auto lg:flex-1'} {spacingTokens.cssGapPx > 0 ? 'shadow-sm' : ''}"
            style="background-color: {palette.cardBg}; border-radius: {radiusTokens.cssRadiusPx}px; border: {spacingTokens.cssGapPx > 0 || radiusTokens.cssRadiusPx > 0 ? `1px solid ${palette.cardBorder}` : 'none'};"
          >
            {#if config.labelPosition === "header"}
              <div
                class="px-3 py-2 text-center text-xs sm:text-sm font-bold"
                style="background-color: {palette.headerBg}; color: {palette.cardText}; border-bottom: 1px solid {palette.headerBorder};"
              >
                {entry.displayLabel}
              </div>
            {/if}

            <div class="relative flex items-center justify-center bg-black/5">
              {#if entry.item.type === "video"}
                <!-- svelte-ignore a11y_media_has_caption -->
                <video
                  src={entry.item.previewUrl}
                  autoplay
                  loop
                  muted
                  playsinline
                  class={effectiveOrientation === "vertical"
                    ? "w-full h-auto block"
                    : "w-full lg:w-auto lg:max-h-[460px] object-contain block mx-auto"}
                ></video>
              {:else}
                <img
                  src={entry.item.previewUrl || entry.item.thumbUrl}
                  alt={entry.displayLabel}
                  class={effectiveOrientation === "vertical"
                    ? "w-full h-auto block"
                    : "w-full lg:w-auto lg:max-h-[460px] object-contain block mx-auto"}
                />
              {/if}

              {#if config.labelPosition === "overlay"}
                <div
                  class="absolute top-2 left-2 z-20 px-2.5 py-0.5 rounded-md text-xs font-bold pointer-events-none backdrop-blur-xs"
                  style="background-color: {palette.overlayBg}; color: {palette.overlayText};"
                >
                  {entry.displayLabel}
                </div>
              {/if}
            </div>
          </div>
        {/each}
      </div>
    {/if}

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
  zipFilename="Art_Comparison_Cards_X.zip"
  isLoading={isBatchLoading}
  progressText={batchProgress}
  options={batchOptions}
  showYearlyOptions={false}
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

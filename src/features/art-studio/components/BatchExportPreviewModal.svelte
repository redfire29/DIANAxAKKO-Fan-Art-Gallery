<script lang="ts">
  import { fade } from "svelte/transition";
  import { focusTrap } from "../../../utils/focusTrap";
  import { downloadExportResult } from "../canvasExport";
  import type { BatchExportOptions, RenderedExportResult } from "../types";
  import { downloadBlob, exportResultsToZipBlob } from "../zipPacker";

  interface Props {
    isOpen: boolean;
    results: RenderedExportResult[];
    zipFilename: string;
    isLoading: boolean;
    progressText?: string;
    options: BatchExportOptions;
    showYearlyOptions?: boolean;
    labels: {
      title: string;
      subtitle: string;
      xSizeTip: string;
      countBadge: (count: number) => string;
      toggleFrame: string;
      toggleEmptyMonths: string;
      toggleCover: string;
      emptyWarning: string;
      downloadSingle: string;
      downloadZip: (count: number) => string;
      packingZip: string;
      backButton: string;
      closeAria: string;
    };
    onChangeOptions: (next: BatchExportOptions) => void;
    onClose: () => void;
  }

  let {
    isOpen,
    results,
    zipFilename,
    isLoading,
    progressText = "",
    options,
    showYearlyOptions = false,
    labels,
    onChangeOptions,
    onClose,
  }: Props = $props();

  let isPackingZip = $state(false);

  let totalBytes = $derived(
    results.reduce((acc, r) => acc + (r.sizeBytes || 0), 0)
  );

  function formatBytes(bytes: number): string {
    if (!bytes || bytes <= 0) return "";
    if (bytes < 1024 * 1024) {
      return `${Math.max(1, Math.round(bytes / 1024))} KB`;
    }
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }

  $effect(() => {
    if (typeof document === "undefined") return;
    if (isOpen) {
      document.body.style.overflow = "hidden";
      return () => {
        document.body.style.overflow = "";
      };
    }
    document.body.style.overflow = "";
  });

  function handleKeydown(e: KeyboardEvent) {
    if (isOpen && e.key === "Escape") {
      onClose();
    }
  }

  async function handleDownloadZip() {
    if (isPackingZip || isLoading || results.length === 0) return;
    isPackingZip = true;
    try {
      const zipBlob = await exportResultsToZipBlob(results);
      downloadBlob(zipBlob, zipFilename);
    } catch (err) {
      console.error("打包 ZIP 失敗", err);
    } finally {
      isPackingZip = false;
    }
  }
</script>

<svelte:window onkeydown={handleKeydown} />

{#if isOpen}
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <!-- svelte-ignore a11y_click_events_have_key_events -->
  <div
    use:focusTrap
    role="dialog"
    aria-modal="true"
    aria-label={labels.title}
    tabindex="-1"
    transition:fade={{ duration: 150 }}
    onclick={onClose}
    class="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-3 sm:p-6 overflow-y-auto"
  >
    <div
      onclick={(e) => e.stopPropagation()}
      class="relative w-full max-w-6xl bg-white border border-gray-200 rounded-2xl shadow-2xl flex flex-col max-h-[92vh] overflow-hidden"
    >
      <!-- 標題列 -->
      <div class="px-5 py-3.5 border-b border-gray-100 flex items-center justify-between gap-3 bg-white">
        <div class="min-w-0">
          <div class="flex flex-wrap items-center gap-2">
            <h2 class="text-base sm:text-lg font-bold text-gray-900">
              {labels.title}
            </h2>
            <span class="px-2 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200 text-xs font-semibold">
              {labels.countBadge(results.length)}
            </span>
            {#if totalBytes > 0}
              <span class="px-2 py-0.5 rounded bg-gray-100 text-gray-600 text-xs font-mono font-medium">
                {formatBytes(totalBytes)}
              </span>
            {/if}
          </div>
          <p class="text-xs text-gray-500 mt-0.5">{labels.subtitle}</p>
        </div>

        <button
          type="button"
          onclick={onClose}
          aria-label={labels.closeAria}
          class="p-2 text-gray-400 hover:text-gray-700 hover:bg-gray-100 rounded-lg transition-colors cursor-pointer shrink-0"
        >
          <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>

      <!-- 開關列與 X 尺寸提示 -->
      <div class="px-5 py-3 border-b border-gray-100 bg-gray-50/80 flex flex-col gap-2.5">
        <div class="flex flex-wrap items-center gap-4 text-xs font-medium text-gray-700">
          <label class="inline-flex items-center gap-2 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={options.includeFrameAndLabel}
              disabled={isLoading}
              onchange={(e) =>
                onChangeOptions({
                  ...options,
                  includeFrameAndLabel: e.currentTarget.checked,
                })}
              class="w-4 h-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
            />
            <span>{labels.toggleFrame}</span>
          </label>

          {#if showYearlyOptions}
            <label class="inline-flex items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={options.includeEmptyMonths}
                disabled={isLoading}
                onchange={(e) =>
                  onChangeOptions({
                    ...options,
                    includeEmptyMonths: e.currentTarget.checked,
                  })}
                class="w-4 h-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
              />
              <span>{labels.toggleEmptyMonths}</span>
            </label>

            <label class="inline-flex items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={options.includeCoverSummary}
                disabled={isLoading}
                onchange={(e) =>
                  onChangeOptions({
                    ...options,
                    includeCoverSummary: e.currentTarget.checked,
                  })}
                class="w-4 h-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
              />
              <span>{labels.toggleCover}</span>
            </label>
          {/if}
        </div>

        <p class="text-[11px] text-blue-700 bg-blue-50/90 border border-blue-100 rounded-md px-2.5 py-1.5">
          {labels.xSizeTip}
        </p>
      </div>

      <!-- 網格預覽區 -->
      <div class="flex-1 overflow-y-auto p-4 sm:p-5 bg-gray-100">
        {#if isLoading}
          <div class="py-20 flex flex-col items-center justify-center gap-3 text-gray-600">
            <svg class="animate-spin h-8 w-8 text-blue-600" fill="none" viewBox="0 0 24 24">
              <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
              <path
                class="opacity-75"
                fill="currentColor"
                d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
              ></path>
            </svg>
            <span class="text-sm font-medium">{progressText}</span>
          </div>
        {:else if results.length === 0}
          <div class="py-20 text-center text-sm text-gray-500">
            {labels.emptyWarning}
          </div>
        {:else}
          <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
            {#each results as res, idx (res.filename)}
              <div class="bg-white rounded-xl border border-gray-200 shadow-xs overflow-hidden flex flex-col">
                <div
                  class="relative aspect-square p-2 flex items-center justify-center overflow-hidden"
                  style="background-color: #e5e7eb; background-image: linear-gradient(45deg, #d1d5db 25%, transparent 25%), linear-gradient(-45deg, #d1d5db 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #d1d5db 75%), linear-gradient(-45deg, transparent 75%, #d1d5db 75%); background-size: 16px 16px; background-position: 0 0, 0 8px, 8px -8px, -8px 0;"
                >
                  <span class="absolute top-2 left-2 px-1.5 py-0.5 rounded bg-slate-900/80 text-white text-[10px] font-mono font-bold z-10">
                    #{String(idx + 1).padStart(2, "0")}
                  </span>
                  <img
                    src={res.objectUrl}
                    alt={res.filename}
                    class="max-w-full max-h-full object-contain rounded shadow-sm"
                  />
                </div>

                <div class="p-2.5 flex flex-col gap-2 border-t border-gray-100">
                  <div class="min-w-0">
                    <p class="text-[11px] font-mono font-semibold text-gray-800 truncate" title={res.filename}>
                      {res.filename}
                    </p>
                    <p class="text-[10px] font-mono text-gray-500">
                      {res.width}×{res.height} px · {formatBytes(res.sizeBytes)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onclick={() => downloadExportResult(res)}
                    class="w-full py-1.5 rounded-md text-xs font-semibold border border-gray-200 bg-gray-50 hover:bg-gray-100 text-gray-700 transition-colors cursor-pointer"
                  >
                    {labels.downloadSingle}
                  </button>
                </div>
              </div>
            {/each}
          </div>
        {/if}
      </div>

      <!-- 底部操作列 -->
      <div class="px-5 py-3.5 border-t border-gray-100 bg-white flex flex-wrap items-center justify-between gap-3">
        <span class="text-xs font-mono text-gray-500 truncate max-w-full sm:max-w-md">
          {zipFilename}
        </span>

        <div class="flex items-center gap-2.5 ml-auto">
          <button
            type="button"
            onclick={onClose}
            class="px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold border border-gray-300 bg-white text-gray-700 hover:bg-gray-50 transition-colors cursor-pointer"
          >
            {labels.backButton}
          </button>
          <button
            type="button"
            onclick={handleDownloadZip}
            disabled={isLoading || isPackingZip || results.length === 0}
            class="px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold bg-blue-600 hover:bg-blue-700 text-white transition-colors cursor-pointer disabled:opacity-50 flex items-center gap-2 shadow-xs"
          >
            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                stroke-width="2"
                d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"
              />
            </svg>
            <span>
              {isPackingZip ? labels.packingZip : labels.downloadZip(results.length)}
            </span>
          </button>
        </div>
      </div>
    </div>
  </div>
{/if}

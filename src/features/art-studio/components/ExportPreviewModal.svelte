<script lang="ts">
  import { fade } from "svelte/transition";
  import { focusTrap } from "../../../utils/focusTrap";
  import type { RenderedExportResult } from "../types";

  interface Props {
    result: RenderedExportResult | null;
    title: string;
    subtitle?: string;
    downloadLabel: string;
    backLabel: string;
    closeAria: string;
    onDownload: () => void;
    onClose: () => void;
  }

  let {
    result,
    title,
    subtitle = "",
    downloadLabel,
    backLabel,
    closeAria,
    onDownload,
    onClose,
  }: Props = $props();

  function formatBytes(bytes: number): string {
    if (!bytes || bytes <= 0) return "";
    if (bytes < 1024 * 1024) {
      return `${Math.max(1, Math.round(bytes / 1024))} KB`;
    }
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }

  $effect(() => {
    if (typeof document === "undefined") return;
    if (result) {
      document.body.style.overflow = "hidden";
      return () => {
        document.body.style.overflow = "";
      };
    }
    document.body.style.overflow = "";
  });

  function handleKeydown(e: KeyboardEvent) {
    if (result && e.key === "Escape") {
      onClose();
    }
  }
</script>

<svelte:window onkeydown={handleKeydown} />

{#if result}
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <!-- svelte-ignore a11y_click_events_have_key_events -->
  <div
    use:focusTrap
    role="dialog"
    aria-modal="true"
    aria-label={title}
    tabindex="-1"
    transition:fade={{ duration: 150 }}
    onclick={onClose}
    class="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-3 sm:p-6 overflow-y-auto"
  >
    <div
      onclick={(e) => e.stopPropagation()}
      class="relative w-full max-w-5xl bg-white border border-gray-200 rounded-2xl shadow-2xl flex flex-col max-h-[92vh] overflow-hidden"
    >
      <div class="px-5 py-3.5 border-b border-gray-100 flex items-center justify-between gap-3 bg-white">
        <div class="min-w-0">
          <div class="flex flex-wrap items-center gap-2">
            <h2 class="text-base sm:text-lg font-bold text-gray-900">
              {title}
            </h2>
            <span class="px-2 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200 text-xs font-mono font-semibold">
              {result.width} × {result.height} px
            </span>
            {#if result.sizeBytes > 0}
              <span class="px-2 py-0.5 rounded bg-gray-100 text-gray-600 text-xs font-mono font-medium">
                {formatBytes(result.sizeBytes)}
              </span>
            {/if}
          </div>
          {#if subtitle}
            <p class="text-xs text-gray-500 mt-0.5">{subtitle}</p>
          {/if}
        </div>

        <button
          type="button"
          onclick={onClose}
          aria-label={closeAria}
          class="p-2 text-gray-400 hover:text-gray-700 hover:bg-gray-100 rounded-lg transition-colors cursor-pointer shrink-0"
        >
          <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>

      <!-- 中央預覽區（棋盤紋背景清楚辨識白邊／深色邊框） -->
      <div
        class="flex-1 overflow-auto p-4 sm:p-6 flex items-center justify-center"
        style="background-color: #e5e7eb; background-image: linear-gradient(45deg, #d1d5db 25%, transparent 25%), linear-gradient(-45deg, #d1d5db 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #d1d5db 75%), linear-gradient(-45deg, transparent 75%, #d1d5db 75%); background-size: 20px 20px; background-position: 0 0, 0 10px, 10px -10px, -10px 0;"
      >
        <img
          src={result.objectUrl}
          alt={result.filename}
          class="max-w-full max-h-[66vh] object-contain rounded-lg shadow-xl border border-black/10 bg-white"
        />
      </div>

      <div class="px-5 py-3.5 border-t border-gray-100 bg-white flex flex-wrap items-center justify-between gap-3">
        <span class="text-xs font-mono text-gray-500 truncate max-w-full sm:max-w-md">
          {result.filename}
        </span>
        <div class="flex items-center gap-2.5 ml-auto">
          <button
            type="button"
            onclick={onClose}
            class="px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold border border-gray-300 bg-white text-gray-700 hover:bg-gray-50 transition-colors cursor-pointer"
          >
            {backLabel}
          </button>
          <button
            type="button"
            onclick={onDownload}
            class="px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold bg-blue-600 hover:bg-blue-700 text-white transition-colors cursor-pointer flex items-center gap-2 shadow-xs"
          >
            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                stroke-width="2"
                d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"
              />
            </svg>
            <span>{downloadLabel}</span>
          </button>
        </div>
      </div>
    </div>
  </div>
{/if}

<script lang="ts">
  interface Props {
    swatches: readonly string[];
    value: string;
    isCustomActive: boolean;
    allowAuto?: boolean;
    autoLabel?: string;
    pickerAriaLabel: string;
    onSelect: (hex: string) => void;
    onSelectAuto?: () => void;
  }

  let {
    swatches,
    value,
    isCustomActive,
    allowAuto = false,
    autoLabel = "",
    pickerAriaLabel,
    onSelect,
    onSelectAuto,
  }: Props = $props();

  let normalizedValue = $derived((value || "").trim().toLowerCase());
  let pickerInputValue = $derived(
    /^#[0-9a-f]{6}$/i.test(normalizedValue) ? normalizedValue : "#6366f1"
  );
</script>

<div class="flex flex-wrap items-center gap-1.5">
  {#if allowAuto && onSelectAuto}
    <button
      type="button"
      onclick={onSelectAuto}
      class="px-2 py-1 rounded-md text-[11px] font-medium border transition-colors cursor-pointer {!isCustomActive
        ? 'bg-slate-800 text-white border-slate-800'
        : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'}"
    >
      {autoLabel}
    </button>
  {/if}

  {#each swatches as hex (hex)}
    {@const selected = isCustomActive && normalizedValue === hex.toLowerCase()}
    <button
      type="button"
      onclick={() => onSelect(hex)}
      title={hex}
      aria-label={hex}
      aria-pressed={selected}
      class="w-6 h-6 rounded-full border transition-transform cursor-pointer {selected
        ? 'ring-2 ring-blue-600 ring-offset-1 scale-110 border-slate-400'
        : 'border-gray-300 hover:scale-110'}"
      style="background-color: {hex};"
    ></button>
  {/each}

  <label
    title={pickerAriaLabel}
    class="relative w-6 h-6 rounded-full border border-gray-300 cursor-pointer overflow-hidden flex items-center justify-center transition-transform hover:scale-110 {isCustomActive &&
    !swatches.some((s) => s.toLowerCase() === normalizedValue)
      ? 'ring-2 ring-blue-600 ring-offset-1 scale-110'
      : ''}"
    style="background: conic-gradient(#ef4444, #f59e0b, #10b981, #3b82f6, #8b5cf6, #ec4899, #ef4444);"
  >
    <input
      type="color"
      value={pickerInputValue}
      oninput={(e) => onSelect(e.currentTarget.value)}
      aria-label={pickerAriaLabel}
      class="absolute inset-0 opacity-0 w-full h-full cursor-pointer"
    />
  </label>

  {#if isCustomActive && normalizedValue}
    <span class="text-[11px] font-mono text-gray-500 ml-0.5 uppercase">
      {normalizedValue}
    </span>
  {/if}
</div>

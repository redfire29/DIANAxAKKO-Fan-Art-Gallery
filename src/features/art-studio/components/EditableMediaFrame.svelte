<script lang="ts">
  import { onDestroy } from "svelte";
  import {
    applyDragDelta,
    applyZoomDelta,
    computeCoverMetrics,
    DEFAULT_CROP_TRANSFORM,
    MAX_ZOOM,
    MIN_ZOOM,
    normalizeTransform,
  } from "../cropMath";
  import type { CropTransform, StudioMediaItem } from "../types";

  interface Props {
    item: StudioMediaItem | null;
    aspectRatio: number;
    transform: CropTransform;
    isEditing: boolean;
    alt?: string;
    noArtLabel?: string;
    editLabel?: string;
    doneLabel?: string;
    resetLabel?: string;
    zoomInAria?: string;
    zoomOutAria?: string;
    editingHint?: string;
    onStartEdit: () => void;
    onStopEdit: () => void;
    onChangeTransform: (next: CropTransform) => void;
  }

  let {
    item,
    aspectRatio,
    transform,
    isEditing,
    alt = "",
    noArtLabel = "No Art",
    editLabel = "編輯",
    doneLabel = "完成",
    resetLabel = "重設",
    zoomInAria = "放大",
    zoomOutAria = "縮小",
    editingHint = "",
    onStartEdit,
    onStopEdit,
    onChangeTransform,
  }: Props = $props();

  let frameEl = $state<HTMLDivElement | null>(null);
  let mediaEl = $state<HTMLImageElement | HTMLVideoElement | null>(null);
  let mediaNaturalW = $state(0);
  let mediaNaturalH = $state(0);
  let isLoaded = $state(false);

  let dragState = $state<{
    startX: number;
    startY: number;
    initial: CropTransform;
    boxW: number;
    boxH: number;
    scaleW: number;
    scaleH: number;
  } | null>(null);

  let pinchStartDist = $state<number | null>(null);
  let pinchStartZoom = $state<number>(1);

  let currentItemKey = $derived(item ? `${item.id}:${item.previewUrl}` : "");
  $effect(() => {
    void currentItemKey;
    const el = mediaEl;
    if (el instanceof HTMLVideoElement) {
      if (el.readyState >= 1 && el.videoWidth > 0) {
        mediaNaturalW = el.videoWidth;
        mediaNaturalH = el.videoHeight;
        isLoaded = true;
        return;
      }
    } else if (el instanceof HTMLImageElement) {
      if (el.complete && el.naturalWidth > 0) {
        mediaNaturalW = el.naturalWidth;
        mediaNaturalH = el.naturalHeight;
        isLoaded = true;
        return;
      }
    }
    mediaNaturalW = 0;
    mediaNaturalH = 0;
    isLoaded = false;
  });

  let normalized = $derived(normalizeTransform(transform));
  let metrics = $derived.by(() => {
    if (!mediaNaturalW || !mediaNaturalH) return null;
    const safeRatio = aspectRatio > 0 && Number.isFinite(aspectRatio) ? aspectRatio : 1;
    return computeCoverMetrics(
      mediaNaturalW,
      mediaNaturalH,
      safeRatio * 1000,
      1000,
      normalized
    );
  });

  function handleImageLoad(e: Event) {
    const img = e.currentTarget as HTMLImageElement;
    if (img.naturalWidth > 0) {
      mediaNaturalW = img.naturalWidth;
      mediaNaturalH = img.naturalHeight;
    }
    isLoaded = true;
  }

  function handleVideoMeta(e: Event) {
    const vid = e.currentTarget as HTMLVideoElement;
    if (vid.videoWidth > 0) {
      mediaNaturalW = vid.videoWidth;
      mediaNaturalH = vid.videoHeight;
    }
    isLoaded = true;
  }

  function startDrag(clientX: number, clientY: number) {
    if (!isEditing || !frameEl) return;
    const rect = frameEl.getBoundingClientRect();
    const safeRatio = aspectRatio > 0 && Number.isFinite(aspectRatio) ? aspectRatio : 1;
    const boxW = rect.width || safeRatio * 1000;
    const boxH = rect.height || 1000;
    const activeMetrics =
      metrics ??
      computeCoverMetrics(
        mediaNaturalW || boxW,
        mediaNaturalH || boxH,
        boxW,
        boxH,
        normalized
      );
    dragState = {
      startX: clientX,
      startY: clientY,
      initial: normalized,
      boxW,
      boxH,
      scaleW: activeMetrics.scaleW,
      scaleH: activeMetrics.scaleH,
    };
  }

  function onMouseDown(e: MouseEvent) {
    if (!isEditing) return;
    const target = e.target as HTMLElement | null;
    if (target?.closest("[data-edit-control]")) return;
    e.preventDefault();
    startDrag(e.clientX, e.clientY);
  }

  function onWindowMouseMove(e: MouseEvent) {
    if (!dragState) return;
    const next = applyDragDelta(
      dragState.initial,
      e.clientX - dragState.startX,
      e.clientY - dragState.startY,
      dragState.boxW,
      dragState.boxH,
      dragState.scaleW,
      dragState.scaleH
    );
    onChangeTransform(next);
  }

  function onWindowMouseUp() {
    dragState = null;
  }

  function getTouchDistance(touches: TouchList): number {
    const dx = touches[0].clientX - touches[1].clientX;
    const dy = touches[0].clientY - touches[1].clientY;
    return Math.hypot(dx, dy);
  }

  /**
   * 僅於 isEditing === true 時攔截滾輪與觸控手勢，避免影響一般頁面捲動
   */
  function interactiveGestures(node: HTMLElement) {
    const onWheel = (e: WheelEvent) => {
      if (!isEditing || !item) return;
      e.preventDefault();
      e.stopPropagation();
      const step = -Math.sign(e.deltaY) * 0.1;
      onChangeTransform(applyZoomDelta(normalized, step));
    };

    const onTouchStart = (e: TouchEvent) => {
      if (!isEditing || !item) return;
      const target = e.target as HTMLElement | null;
      if (target?.closest("[data-edit-control]")) return;
      if (e.touches.length === 2) {
        e.preventDefault();
        dragState = null;
        pinchStartDist = getTouchDistance(e.touches);
        pinchStartZoom = normalized.zoom;
      } else if (e.touches.length === 1) {
        e.preventDefault();
        pinchStartDist = null;
        startDrag(e.touches[0].clientX, e.touches[0].clientY);
      }
    };

    const onTouchMove = (e: TouchEvent) => {
      if (!isEditing || !item) return;
      if (e.touches.length === 2 && pinchStartDist) {
        e.preventDefault();
        const dist = getTouchDistance(e.touches);
        const ratio = dist / Math.max(1, pinchStartDist);
        const targetZoom = Math.max(
          MIN_ZOOM,
          Math.min(MAX_ZOOM, Math.round(pinchStartZoom * ratio * 100) / 100)
        );
        onChangeTransform({ ...normalized, zoom: targetZoom });
      } else if (e.touches.length === 1 && dragState) {
        e.preventDefault();
        const next = applyDragDelta(
          dragState.initial,
          e.touches[0].clientX - dragState.startX,
          e.touches[0].clientY - dragState.startY,
          dragState.boxW,
          dragState.boxH,
          dragState.scaleW,
          dragState.scaleH
        );
        onChangeTransform(next);
      }
    };

    const onTouchEnd = () => {
      dragState = null;
      pinchStartDist = null;
    };

    node.addEventListener("wheel", onWheel, { passive: false });
    node.addEventListener("touchstart", onTouchStart, { passive: false });
    node.addEventListener("touchmove", onTouchMove, { passive: false });
    node.addEventListener("touchend", onTouchEnd);
    node.addEventListener("touchcancel", onTouchEnd);

    return {
      destroy() {
        node.removeEventListener("wheel", onWheel);
        node.removeEventListener("touchstart", onTouchStart);
        node.removeEventListener("touchmove", onTouchMove);
        node.removeEventListener("touchend", onTouchEnd);
        node.removeEventListener("touchcancel", onTouchEnd);
      },
    };
  }

  onDestroy(() => {
    dragState = null;
  });
</script>

<svelte:window onmousemove={onWindowMouseMove} onmouseup={onWindowMouseUp} />

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div
  bind:this={frameEl}
  use:interactiveGestures
  onmousedown={onMouseDown}
  style="aspect-ratio: {aspectRatio};"
  class="relative w-full overflow-hidden select-none {isEditing
    ? 'ring-2 ring-amber-500 ring-inset cursor-grab active:cursor-grabbing touch-none z-20'
    : 'bg-slate-200/40'}"
>
  {#if item && (item.previewUrl || item.thumbUrl)}
    {#if !isLoaded}
      <div class="absolute inset-0 bg-slate-300/40 animate-pulse pointer-events-none z-0"></div>
    {/if}

    {#if item.type === "video"}
      <!-- svelte-ignore a11y_media_has_caption -->
      <video
        bind:this={mediaEl}
        src={item.previewUrl}
        onloadedmetadata={handleVideoMeta}
        onloadeddata={handleVideoMeta}
        autoplay
        loop
        muted
        playsinline
        draggable="false"
        class={metrics
          ? "absolute max-w-none max-h-none object-cover pointer-events-none z-10"
          : "w-full h-full object-cover pointer-events-none z-10"}
        style={metrics
          ? `width: ${metrics.css.widthPct}%; height: ${metrics.css.heightPct}%; left: ${metrics.css.leftPct}%; top: ${metrics.css.topPct}%;`
          : `object-position: ${normalized.x}% ${normalized.y}%;`}
      ></video>
    {:else}
      <img
        bind:this={mediaEl}
        src={item.previewUrl || item.thumbUrl}
        {alt}
        loading="lazy"
        decoding="async"
        draggable="false"
        onload={handleImageLoad}
        onerror={() => (isLoaded = true)}
        class={metrics
          ? "absolute max-w-none max-h-none object-cover pointer-events-none z-10"
          : "w-full h-full object-cover pointer-events-none z-10"}
        style={metrics
          ? `width: ${metrics.css.widthPct}%; height: ${metrics.css.heightPct}%; left: ${metrics.css.leftPct}%; top: ${metrics.css.topPct}%;`
          : `object-position: ${normalized.x}% ${normalized.y}%;`}
      />
    {/if}

    {#if item.type === "youtube"}
      <div class="absolute inset-0 flex items-center justify-center pointer-events-none z-20">
        <div class="w-10 h-10 bg-black/60 rounded-full flex items-center justify-center backdrop-blur-xs shadow-lg">
          <svg class="w-5 h-5 text-white ml-0.5" fill="currentColor" viewBox="0 0 24 24">
            <path d="M8 5v14l11-7z" />
          </svg>
        </div>
      </div>
    {/if}

    <!-- 鎖定／編輯切換按鈕與控制列 -->
    {#if isEditing}
      {#if editingHint}
        <div
          data-edit-control
          class="absolute top-2 left-2 right-2 flex justify-center pointer-events-none z-30"
        >
          <span class="px-2 py-0.5 rounded bg-amber-600/90 text-white text-[10px] font-medium shadow-sm backdrop-blur-xs">
            {editingHint}
          </span>
        </div>
      {/if}

      <div
        data-edit-control
        class="absolute bottom-2 inset-x-2 flex items-center justify-between gap-1.5 bg-slate-900/85 text-white px-2 py-1 rounded-lg text-[11px] shadow-lg backdrop-blur-xs z-30"
      >
        <div class="flex items-center gap-1">
          <button
            type="button"
            onclick={() => onChangeTransform(applyZoomDelta(normalized, -0.15))}
            disabled={normalized.zoom <= MIN_ZOOM}
            aria-label={zoomOutAria}
            class="w-5 h-5 flex items-center justify-center rounded bg-white/15 hover:bg-white/25 disabled:opacity-35 cursor-pointer"
          >
            −
          </button>
          <span class="min-w-[2.6rem] text-center font-mono font-semibold">
            {normalized.zoom.toFixed(2)}x
          </span>
          <button
            type="button"
            onclick={() => onChangeTransform(applyZoomDelta(normalized, 0.15))}
            disabled={normalized.zoom >= MAX_ZOOM}
            aria-label={zoomInAria}
            class="w-5 h-5 flex items-center justify-center rounded bg-white/15 hover:bg-white/25 disabled:opacity-35 cursor-pointer"
          >
            +
          </button>
        </div>

        <div class="flex items-center gap-1">
          <button
            type="button"
            onclick={() => onChangeTransform({ ...DEFAULT_CROP_TRANSFORM })}
            class="px-1.5 py-0.5 rounded bg-white/15 hover:bg-white/25 font-medium cursor-pointer"
          >
            {resetLabel}
          </button>
          <button
            type="button"
            onclick={onStopEdit}
            class="px-2 py-0.5 rounded bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold cursor-pointer"
          >
            {doneLabel}
          </button>
        </div>
      </div>
    {:else}
      <button
        type="button"
        data-edit-control
        onclick={onStartEdit}
        class="absolute top-2 right-2 z-30 px-2 py-1 rounded-md bg-slate-900/70 hover:bg-slate-900 text-white text-[11px] font-semibold flex items-center gap-1 shadow-sm backdrop-blur-xs transition-opacity opacity-90 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 cursor-pointer"
      >
        <svg class="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path
            stroke-linecap="round"
            stroke-linejoin="round"
            stroke-width="2"
            d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z"
          />
        </svg>
        <span>{editLabel}</span>
      </button>
    {/if}
  {:else}
    <div class="w-full h-full flex flex-col items-center justify-center p-4 text-slate-400">
      <svg class="w-9 h-9 opacity-60 mb-1.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path
          stroke-linecap="round"
          stroke-linejoin="round"
          stroke-width="1.5"
          d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253"
        />
      </svg>
      <span class="text-xs font-semibold italic">{noArtLabel}</span>
    </div>
  {/if}
</div>

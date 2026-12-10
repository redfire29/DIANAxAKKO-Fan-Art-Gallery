import { computeCoverMetrics } from "./cropMath";
import {
  resolveAspectRatio,
  resolveRadiusTokens,
  resolveSpacingTokens,
  resolveThemePalette,
  resolveYearlyGrid,
  type ThemePalette,
} from "./presets";
import type {
  BatchExportOptions,
  CompareLayoutConfig,
  CompareSlotState,
  CropTransform,
  LabelPositionId,
  RadiusPresetId,
  RenderedExportResult,
  StudioMediaItem,
  ThemePresetId,
  YearlyLayoutConfig,
  YearlySlotData,
} from "./types";

const MAX_CANVAS_EDGE = 6400;
const MAX_CANVAS_PIXELS = 30_000_000;

type LoadedCanvasMedia = HTMLImageElement | HTMLVideoElement | HTMLCanvasElement;

/**
 * 載入圖片或影片第一幀作為 Canvas 繪製來源
 */
export function loadMediaElement(
  url: string
): Promise<HTMLImageElement | HTMLVideoElement> {
  return new Promise((resolve, reject) => {
    if (url.endsWith(".mp4") || url.includes(".mp4?")) {
      const vid = document.createElement("video");
      vid.crossOrigin = "anonymous";
      vid.muted = true;
      vid.playsInline = true;
      vid.preload = "auto";
      vid.onloadeddata = () => {
        vid.currentTime = 0.1;
      };
      vid.onseeked = () => resolve(vid);
      vid.onerror = (err) => reject(err);
      vid.src = url;
      vid.load();
      return;
    }

    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = url;
  });
}

function getMediaDimensions(media: LoadedCanvasMedia): {
  width: number;
  height: number;
} {
  if (media instanceof HTMLVideoElement) {
    return {
      width: Math.max(1, media.videoWidth || 1200),
      height: Math.max(1, media.videoHeight || 1200),
    };
  }
  if (media instanceof HTMLImageElement) {
    return {
      width: Math.max(1, media.naturalWidth || media.width || 1200),
      height: Math.max(1, media.naturalHeight || media.height || 1200),
    };
  }
  return {
    width: Math.max(1, media.width || 1200),
    height: Math.max(1, media.height || 1200),
  };
}

/**
 * 限制畫布總像素與單邊上限，避免極端長條圖超過瀏覽器 Canvas 記憶體上限
 */
export function fitCanvasScale(rawW: number, rawH: number): number {
  const safeW = Math.max(1, rawW);
  const safeH = Math.max(1, rawH);
  let scale = 1;
  if (safeW > MAX_CANVAS_EDGE || safeH > MAX_CANVAS_EDGE) {
    scale = Math.min(scale, MAX_CANVAS_EDGE / Math.max(safeW, safeH));
  }
  const pixels = safeW * safeH * scale * scale;
  if (pixels > MAX_CANVAS_PIXELS) {
    scale *= Math.sqrt(MAX_CANVAS_PIXELS / pixels);
  }
  return scale;
}

export function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number
): void {
  const r = Math.max(0, Math.min(radius, Math.min(width, height) / 2));
  if (r === 0) {
    ctx.rect(x, y, width, height);
    return;
  }
  if (ctx.roundRect) {
    ctx.roundRect(x, y, width, height, r);
    return;
  }
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + width - r, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + r);
  ctx.lineTo(x + width, y + height - r);
  ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  ctx.lineTo(x + r, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
}

function drawNoArtBox(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  text: string,
  palette: ThemePalette
): void {
  ctx.save();
  ctx.fillStyle = palette.placeholderBg;
  ctx.fillRect(x, y, w, h);

  const inset = Math.max(12, Math.round(Math.min(w, h) * 0.05));
  ctx.strokeStyle = palette.placeholderStroke;
  ctx.lineWidth = 3;
  ctx.setLineDash([10, 10]);
  ctx.strokeRect(x + inset, y + inset, w - inset * 2, h - inset * 2);

  const fontSize = Math.max(20, Math.round(Math.min(w, h) * 0.075));
  ctx.fillStyle = palette.mutedText;
  ctx.font = `italic bold ${fontSize}px 'Inter', sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, x + w / 2, y + h / 2);
  ctx.restore();
}

function drawYoutubeFallbackBox(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number
): void {
  ctx.save();
  const bgGrad = ctx.createLinearGradient(x, y, x, y + h);
  bgGrad.addColorStop(0, "#1e293b");
  bgGrad.addColorStop(1, "#0f172a");
  ctx.fillStyle = bgGrad;
  ctx.fillRect(x, y, w, h);

  const centerX = x + w / 2;
  const centerY = y + h / 2 - Math.round(h * 0.04);
  const radius = Math.max(32, Math.round(Math.min(w, h) * 0.13));

  ctx.fillStyle = "#dc2626";
  ctx.beginPath();
  ctx.arc(centerX, centerY, radius, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  const triOffset = Math.round(radius * 0.14);
  const triSize = Math.round(radius * 0.48);
  ctx.moveTo(centerX - triSize * 0.45 + triOffset, centerY - triSize * 0.75);
  ctx.lineTo(centerX - triSize * 0.45 + triOffset, centerY + triSize * 0.75);
  ctx.lineTo(centerX + triSize * 0.85 + triOffset, centerY);
  ctx.closePath();
  ctx.fill();

  const fontSize = Math.max(22, Math.round(Math.min(w, h) * 0.065));
  ctx.fillStyle = "#f8fafc";
  ctx.font = `bold ${fontSize}px 'Inter', sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("YouTube Shorts", centerX, centerY + radius + fontSize * 1.1);
  ctx.restore();
}

async function loadMediaWithYoutubeFallback(
  item: StudioMediaItem,
  fallbackAspect = 3 / 4
): Promise<LoadedCanvasMedia> {
  const targetUrl = item.exportUrl || item.previewUrl || item.thumbUrl;
  try {
    return await loadMediaElement(targetUrl);
  } catch (err) {
    if (item.type === "youtube") {
      const fallbackCanvas = document.createElement("canvas");
      fallbackCanvas.width = 1200;
      fallbackCanvas.height = Math.round(1200 / fallbackAspect);
      const fCtx = fallbackCanvas.getContext("2d");
      if (fCtx) {
        drawYoutubeFallbackBox(
          fCtx,
          0,
          0,
          fallbackCanvas.width,
          fallbackCanvas.height
        );
      }
      return fallbackCanvas;
    }
    throw err;
  }
}

function drawOverlayBadge(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  boxW: number,
  text: string,
  palette: ThemePalette
): void {
  if (!text) return;
  ctx.save();
  const fontSize = Math.max(22, Math.min(34, Math.round(boxW * 0.056)));
  ctx.font = `bold ${fontSize}px 'Inter', sans-serif`;
  const textWidth = ctx.measureText(text).width;
  const padX = Math.round(fontSize * 0.65);
  const badgeH = Math.round(fontSize * 1.7);
  const badgeW = textWidth + padX * 2;
  const margin = Math.max(14, Math.round(boxW * 0.032));
  const bx = x + margin;
  const by = y + margin;

  ctx.fillStyle = palette.overlayBg;
  ctx.beginPath();
  drawRoundedRect(ctx, bx, by, badgeW, badgeH, Math.round(badgeH * 0.32));
  ctx.fill();

  ctx.fillStyle = palette.overlayText;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(text, bx + padX, by + badgeH / 2);
  ctx.restore();
}

function paintCanvasBackground(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  palette: ThemePalette
): void {
  if (palette.bgStart === palette.bgEnd) {
    ctx.fillStyle = palette.bgStart;
  } else {
    const grad = ctx.createLinearGradient(0, 0, 0, height);
    grad.addColorStop(0, palette.bgStart);
    grad.addColorStop(1, palette.bgEnd);
    ctx.fillStyle = grad;
  }
  ctx.fillRect(0, 0, width, height);
}

export function downloadExportResult(result: RenderedExportResult): void {
  const link = document.createElement("a");
  link.download = result.filename;
  link.href = result.objectUrl;
  link.click();
}

export function revokeExportResult(
  result: RenderedExportResult | null | undefined
): void {
  if (!result || !result.isBlobUrl) return;
  try {
    URL.revokeObjectURL(result.objectUrl);
  } catch {
    // 忽略釋放失敗
  }
}

function canvasToExportResult(
  canvas: HTMLCanvasElement,
  filename: string
): Promise<RenderedExportResult> {
  return new Promise((resolve) => {
    if (typeof canvas.toBlob === "function") {
      canvas.toBlob(
        (blob) => {
          if (blob) {
            resolve({
              objectUrl: URL.createObjectURL(blob),
              filename,
              width: canvas.width,
              height: canvas.height,
              sizeBytes: blob.size,
              isBlobUrl: true,
              blob,
            });
            return;
          }
          const dataUrl = canvas.toDataURL("image/jpeg", 0.95);
          resolve({
            objectUrl: dataUrl,
            filename,
            width: canvas.width,
            height: canvas.height,
            sizeBytes: Math.round((dataUrl.length * 3) / 4),
            isBlobUrl: false,
          });
        },
        "image/jpeg",
        0.95
      );
      return;
    }

    const dataUrl = canvas.toDataURL("image/jpeg", 0.95);
    resolve({
      objectUrl: dataUrl,
      filename,
      width: canvas.width,
      height: canvas.height,
      sizeBytes: Math.round((dataUrl.length * 3) / 4),
      isBlobUrl: false,
    });
  });
}

export interface ExportYearlyOptions {
  year: string;
  slots: YearlySlotData[];
  config: YearlyLayoutConfig;
  monthLabels: string[];
  onProgress?: (message: string) => void;
  messages: {
    init: string;
    month: (month: number) => string;
    download: string;
  };
}

/**
 * 依自訂排版設定合成年度回顧 JPG 並回傳預覽結果
 */
export async function renderYearlyCanvas({
  year,
  slots,
  config,
  monthLabels,
  onProgress,
  messages,
}: ExportYearlyOptions): Promise<RenderedExportResult> {
  onProgress?.(messages.init);

  const { cols, rows } = resolveYearlyGrid(config);
  const ratio = resolveAspectRatio(
    config.aspectPreset,
    config.customRatioW,
    config.customRatioH
  );
  const spacing = resolveSpacingTokens(config.spacing);
  const radius = resolveRadiusTokens(config.radius);
  const palette = resolveThemePalette(
    config.theme,
    config.customBgColor,
    config.labelBgColor
  );

  const boxW = cols <= 2 ? 640 : cols <= 4 ? 500 : cols <= 6 ? 420 : 320;
  const imgH = Math.round(boxW / ratio);
  const headerH = config.labelPosition === "header" ? Math.round(Math.max(58, boxW * 0.135)) : 0;
  const boxH = headerH + imgH;

  const titleText =
    config.titleMode === "hidden"
      ? ""
      : config.titleMode === "custom"
        ? config.customTitle.trim()
        : year;
  const signatureText = config.signature.trim();

  const padX = spacing.canvasPadPx;
  const padTop = spacing.canvasPadPx;
  const padBottom = spacing.canvasPadPx;
  const titleBlockH = titleText ? 124 : 0;
  const signatureBlockH = signatureText ? 76 : 0;

  const rawW = padX * 2 + cols * boxW + (cols - 1) * spacing.canvasGapPx;
  const rawH =
    padTop +
    titleBlockH +
    rows * boxH +
    (rows - 1) * spacing.canvasGapPx +
    signatureBlockH +
    padBottom;

  const scale = fitCanvasScale(rawW, rawH);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(rawW * scale);
  canvas.height = Math.round(rawH * scale);

  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D context unavailable");
  ctx.scale(scale, scale);

  paintCanvasBackground(ctx, rawW, rawH, palette);

  if (titleText) {
    ctx.save();
    ctx.fillStyle = palette.titleText;
    const titleFontPx = Math.min(104, Math.max(64, Math.round(rawW * 0.042)));
    ctx.font = `bold ${titleFontPx}px 'Inter', sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(titleText, rawW / 2, padTop + titleBlockH * 0.45);
    ctx.restore();
  }

  const gridStartY = padTop + titleBlockH;

  for (let i = 0; i < 12; i++) {
    const slot = slots[i];
    const month = slot?.month ?? i + 1;
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = padX + col * (boxW + spacing.canvasGapPx);
    const y = gridStartY + row * (boxH + spacing.canvasGapPx);
    const cardRadius = radius.canvasRadiusPx;
    const labelText = monthLabels[i] || `${String(month).padStart(2, "0")}`;

    onProgress?.(messages.month(month));

    // 卡片陰影與底色
    ctx.save();
    ctx.fillStyle = palette.cardBg;
    if (spacing.canvasGapPx > 0) {
      ctx.shadowColor = palette.shadowColor;
      ctx.shadowBlur = 22;
      ctx.shadowOffsetY = 8;
    }
    ctx.beginPath();
    drawRoundedRect(ctx, x, y, boxW, boxH, cardRadius);
    ctx.fill();
    ctx.restore();

    // 裁切內容區
    ctx.save();
    ctx.beginPath();
    drawRoundedRect(ctx, x, y, boxW, boxH, cardRadius);
    ctx.clip();

    if (config.labelPosition === "header" && headerH > 0) {
      ctx.fillStyle = palette.headerBg;
      ctx.fillRect(x, y, boxW, headerH);

      ctx.strokeStyle = palette.headerBorder;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, y + headerH);
      ctx.lineTo(x + boxW, y + headerH);
      ctx.stroke();

      ctx.fillStyle = palette.cardText;
      const labelFontPx = Math.max(24, Math.round(headerH * 0.46));
      ctx.font = `bold ${labelFontPx}px 'Inter', sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(labelText, x + boxW / 2, y + headerH / 2);
    }

    const imgY = y + headerH;
    if (slot?.item) {
      try {
        const media = await loadMediaWithYoutubeFallback(slot.item, ratio);
        const { width: mW, height: mH } = getMediaDimensions(media);
        const { canvas: cRect } = computeCoverMetrics(
          mW,
          mH,
          boxW,
          imgH,
          slot.transform
        );
        ctx.drawImage(
          media,
          cRect.sx,
          cRect.sy,
          cRect.sW,
          cRect.sH,
          x,
          imgY,
          boxW,
          imgH
        );
      } catch (err) {
        console.error(`載入 ${month} 月作品失敗:`, err);
        drawNoArtBox(ctx, x, imgY, boxW, imgH, "Load Error", palette);
      }
    } else {
      drawNoArtBox(ctx, x, imgY, boxW, imgH, "NO ART", palette);
    }

    if (config.labelPosition === "overlay") {
      drawOverlayBadge(ctx, x, imgY, boxW, labelText, palette);
    }

    ctx.restore();

    if (spacing.canvasGapPx > 0 || cardRadius > 0) {
      ctx.save();
      ctx.strokeStyle = palette.cardBorder;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      drawRoundedRect(ctx, x, y, boxW, boxH, cardRadius);
      ctx.stroke();
      ctx.restore();
    }
  }

  if (signatureText) {
    ctx.save();
    ctx.fillStyle = palette.mutedText;
    ctx.font = "600 30px 'Inter', sans-serif";
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    ctx.fillText(
      signatureText,
      rawW - padX,
      rawH - padBottom - signatureBlockH * 0.35
    );
    ctx.restore();
  }

  onProgress?.(messages.download);
  return canvasToExportResult(canvas, `${year}_Summary_of_Art.jpg`);
}

export interface CompareResolvedSlot {
  slot: CompareSlotState;
  item: StudioMediaItem;
  displayLabel: string;
}

export interface ExportCompareOptions {
  slots: CompareResolvedSlot[];
  config: CompareLayoutConfig;
  onProgress?: (message: string) => void;
  messages: {
    init: string;
    download: string;
  };
}

interface PlacedCompareCard {
  item: StudioMediaItem;
  media: LoadedCanvasMedia;
  mW: number;
  mH: number;
  x: number;
  y: number;
  w: number;
  h: number;
  headerH: number;
  label: string;
  transform: CompareSlotState["transform"];
}

/**
 * 依自訂排版設定合成 2～4 張作品比對 JPG 並回傳預覽結果
 */
export async function renderCompareCanvas({
  slots,
  config,
  onProgress,
  messages,
}: ExportCompareOptions): Promise<RenderedExportResult> {
  if (slots.length < 2) {
    throw new Error("At least 2 compare slots are required");
  }

  onProgress?.(messages.init);

  const spacing = resolveSpacingTokens(config.spacing);
  const radius = resolveRadiusTokens(config.radius);
  const palette = resolveThemePalette(
    config.theme,
    config.customBgColor,
    config.labelBgColor
  );
  const cropRatio = resolveAspectRatio(
    config.aspectPreset,
    config.customRatioW,
    config.customRatioH
  );

  const orientation =
    config.orientation === "grid-2x2" && slots.length < 4
      ? "horizontal"
      : config.orientation;

  const loadedList = await Promise.all(
    slots.map(async (entry) => {
      const media = await loadMediaWithYoutubeFallback(
        entry.item,
        config.sizingMode === "crop" ? cropRatio : 3 / 4
      );
      const { width: mW, height: mH } = getMediaDimensions(media);
      return { ...entry, media, mW, mH };
    })
  );

  const pad = spacing.canvasPadPx;
  const gap = spacing.canvasGapPx;
  const labelHeaderH =
    config.labelPosition === "header" ? 76 : 0;
  const titleText = config.title.trim();
  const signatureText = config.signature.trim();
  const titleBlockH = titleText ? 110 : 0;
  const signatureBlockH = signatureText ? 72 : 0;

  const placed: PlacedCompareCard[] = [];
  let contentW = 0;
  let contentH = 0;

  if (config.sizingMode === "crop") {
    const cardW = orientation === "horizontal" && loadedList.length >= 3 ? 960 : 1080;
    const imgH = Math.round(cardW / cropRatio);
    const cardH = labelHeaderH + imgH;

    if (orientation === "horizontal") {
      contentW =
        loadedList.length * cardW + (loadedList.length - 1) * gap;
      contentH = cardH;
      loadedList.forEach((entry, idx) => {
        placed.push({
          item: entry.item,
          media: entry.media,
          mW: entry.mW,
          mH: entry.mH,
          x: pad + idx * (cardW + gap),
          y: pad + titleBlockH,
          w: cardW,
          h: imgH,
          headerH: labelHeaderH,
          label: entry.displayLabel,
          transform: entry.slot.transform,
        });
      });
    } else if (orientation === "vertical") {
      contentW = cardW;
      contentH =
        loadedList.length * cardH + (loadedList.length - 1) * gap;
      loadedList.forEach((entry, idx) => {
        placed.push({
          item: entry.item,
          media: entry.media,
          mW: entry.mW,
          mH: entry.mH,
          x: pad,
          y: pad + titleBlockH + idx * (cardH + gap),
          w: cardW,
          h: imgH,
          headerH: labelHeaderH,
          label: entry.displayLabel,
          transform: entry.slot.transform,
        });
      });
    } else {
      // grid-2x2
      contentW = cardW * 2 + gap;
      contentH = cardH * 2 + gap;
      loadedList.slice(0, 4).forEach((entry, idx) => {
        const col = idx % 2;
        const row = Math.floor(idx / 2);
        placed.push({
          item: entry.item,
          media: entry.media,
          mW: entry.mW,
          mH: entry.mH,
          x: pad + col * (cardW + gap),
          y: pad + titleBlockH + row * (cardH + gap),
          w: cardW,
          h: imgH,
          headerH: labelHeaderH,
          label: entry.displayLabel,
          transform: entry.slot.transform,
        });
      });
    }
  } else {
    // 保持原圖完整比例
    if (orientation === "horizontal") {
      const targetH = loadedList.length >= 3 ? 1320 : 1520;
      let cursorX = pad;
      for (const entry of loadedList) {
        const imgW = Math.round(targetH * (entry.mW / entry.mH));
        placed.push({
          item: entry.item,
          media: entry.media,
          mW: entry.mW,
          mH: entry.mH,
          x: cursorX,
          y: pad + titleBlockH,
          w: imgW,
          h: targetH,
          headerH: labelHeaderH,
          label: entry.displayLabel,
          transform: entry.slot.transform,
        });
        cursorX += imgW + gap;
      }
      contentW = cursorX - gap - pad;
      contentH = labelHeaderH + targetH;
    } else if (orientation === "vertical") {
      const targetW = 1440;
      let cursorY = pad + titleBlockH;
      for (const entry of loadedList) {
        const imgH = Math.round(targetW * (entry.mH / entry.mW));
        placed.push({
          item: entry.item,
          media: entry.media,
          mW: entry.mW,
          mH: entry.mH,
          x: pad,
          y: cursorY,
          w: targetW,
          h: imgH,
          headerH: labelHeaderH,
          label: entry.displayLabel,
          transform: entry.slot.transform,
        });
        cursorY += imgH + gap;
      }
      contentW = targetW;
      contentH = cursorY - gap - (pad + titleBlockH);
    } else {
      // grid-2x2：兩列各自等高對齊，整體置中
      const rowH = 1120;
      const topRow = loadedList.slice(0, 2);
      const bottomRow = loadedList.slice(2, 4);
      const rowWidth = (entries: typeof loadedList) =>
        entries.reduce((acc, e) => acc + Math.round(rowH * (e.mW / e.mH)), 0) +
        gap * Math.max(0, entries.length - 1);

      const topW = rowWidth(topRow);
      const bottomW = rowWidth(bottomRow);
      contentW = Math.max(topW, bottomW);
      contentH = (labelHeaderH + rowH) * 2 + gap;

      const placeRow = (entries: typeof loadedList, thisRowW: number, y: number) => {
        let cursorX = pad + Math.round((contentW - thisRowW) / 2);
        for (const entry of entries) {
          const imgW = Math.round(rowH * (entry.mW / entry.mH));
          placed.push({
            item: entry.item,
            media: entry.media,
            mW: entry.mW,
            mH: entry.mH,
            x: cursorX,
            y,
            w: imgW,
            h: rowH,
            headerH: labelHeaderH,
            label: entry.displayLabel,
            transform: entry.slot.transform,
          });
          cursorX += imgW + gap;
        }
      };

      placeRow(topRow, topW, pad + titleBlockH);
      placeRow(bottomRow, bottomW, pad + titleBlockH + labelHeaderH + rowH + gap);
    }
  }

  const rawW = pad * 2 + contentW;
  const rawH = pad * 2 + titleBlockH + contentH + signatureBlockH;
  const scale = fitCanvasScale(rawW, rawH);

  const canvas = document.createElement("canvas");
  canvas.width = Math.round(rawW * scale);
  canvas.height = Math.round(rawH * scale);

  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D context unavailable");
  ctx.scale(scale, scale);

  paintCanvasBackground(ctx, rawW, rawH, palette);

  if (titleText) {
    ctx.save();
    ctx.fillStyle = palette.titleText;
    const titleFontPx = Math.min(84, Math.max(52, Math.round(rawW * 0.032)));
    ctx.font = `bold ${titleFontPx}px 'Inter', sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(titleText, rawW / 2, pad + titleBlockH * 0.42);
    ctx.restore();
  }

  const cardRadius = radius.canvasRadiusPx;

  for (const card of placed) {
    const totalH = card.headerH + card.h;

    ctx.save();
    ctx.fillStyle = palette.cardBg;
    if (gap > 0) {
      ctx.shadowColor = palette.shadowColor;
      ctx.shadowBlur = 22;
      ctx.shadowOffsetY = 8;
    }
    ctx.beginPath();
    drawRoundedRect(ctx, card.x, card.y, card.w, totalH, cardRadius);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.beginPath();
    drawRoundedRect(ctx, card.x, card.y, card.w, totalH, cardRadius);
    ctx.clip();

    if (config.labelPosition === "header" && card.headerH > 0) {
      ctx.fillStyle = palette.headerBg;
      ctx.fillRect(card.x, card.y, card.w, card.headerH);

      ctx.strokeStyle = palette.headerBorder;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(card.x, card.y + card.headerH);
      ctx.lineTo(card.x + card.w, card.y + card.headerH);
      ctx.stroke();

      ctx.fillStyle = palette.cardText;
      ctx.font = "bold 40px 'Inter', sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(card.label, card.x + card.w / 2, card.y + card.headerH / 2);
    }

    const imgY = card.y + card.headerH;
    if (config.sizingMode === "crop") {
      const { canvas: cRect } = computeCoverMetrics(
        card.mW,
        card.mH,
        card.w,
        card.h,
        card.transform
      );
      ctx.drawImage(
        card.media,
        cRect.sx,
        cRect.sy,
        cRect.sW,
        cRect.sH,
        card.x,
        imgY,
        card.w,
        card.h
      );
    } else {
      ctx.drawImage(
        card.media,
        0,
        0,
        card.mW,
        card.mH,
        card.x,
        imgY,
        card.w,
        card.h
      );
    }

    if (config.labelPosition === "overlay") {
      drawOverlayBadge(ctx, card.x, imgY, card.w, card.label, palette);
    }

    ctx.restore();

    if (gap > 0 || cardRadius > 0) {
      ctx.save();
      ctx.strokeStyle = palette.cardBorder;
      ctx.lineWidth = 2;
      ctx.beginPath();
      drawRoundedRect(ctx, card.x, card.y, card.w, totalH, cardRadius);
      ctx.stroke();
      ctx.restore();
    }
  }

  if (signatureText) {
    ctx.save();
    ctx.fillStyle = palette.mutedText;
    ctx.font = "600 30px 'Inter', sans-serif";
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    ctx.fillText(
      signatureText,
      rawW - pad,
      rawH - pad - signatureBlockH * 0.32
    );
    ctx.restore();
  }

  onProgress?.(messages.download);
  const slug = loadedList
    .map((e) => e.displayLabel.replace(/[^a-zA-Z0-9._-]+/g, "_"))
    .slice(0, 4)
    .join("_vs_");
  return canvasToExportResult(canvas, `Art_Comparison_${slug || "export"}.jpg`);
}

/**
 * 依畫框比例對應 X (Twitter) 2026 多圖輪播高畫質標準像素尺寸
 */
export function resolveSingleCardDimensions(aspectRatio: number): {
  width: number;
  height: number;
  isXRecommended: boolean;
} {
  const safeRatio = aspectRatio > 0 && Number.isFinite(aspectRatio) ? aspectRatio : 1;
  const knownPresets: Array<{ ratio: number; width: number; height: number; xRec: boolean }> = [
    { ratio: 4 / 5, width: 1200, height: 1500, xRec: true },
    { ratio: 1, width: 1200, height: 1200, xRec: true },
    { ratio: 3 / 4, width: 1200, height: 1600, xRec: true },
    { ratio: 16 / 9, width: 1200, height: 675, xRec: true },
    { ratio: 2 / 3, width: 1200, height: 1800, xRec: false },
    { ratio: 4 / 3, width: 1200, height: 900, xRec: false },
  ];

  for (const preset of knownPresets) {
    if (Math.abs(safeRatio - preset.ratio) < 0.005) {
      return { width: preset.width, height: preset.height, isXRecommended: preset.xRec };
    }
  }

  let width = 1200;
  let height = Math.round(width / safeRatio);
  const maxEdge = 2048;
  if (height > maxEdge) {
    width = Math.max(320, Math.round(maxEdge * safeRatio));
    height = maxEdge;
  }
  return { width, height, isXRecommended: false };
}

interface RenderSingleCardParams {
  item: StudioMediaItem | null;
  transform: CropTransform;
  filename: string;
  labelText: string;
  aspectRatio: number;
  sizingMode: "crop" | "original";
  includeFrameAndLabel: boolean;
  theme: ThemePresetId;
  customBgColor: string;
  labelBgColor: string;
  labelPosition: LabelPositionId;
  radius: RadiusPresetId;
  signature: string;
}

async function renderSingleCardToResult({
  item,
  transform,
  filename,
  labelText,
  aspectRatio,
  sizingMode,
  includeFrameAndLabel,
  theme,
  customBgColor,
  labelBgColor,
  labelPosition,
  radius,
  signature,
}: RenderSingleCardParams): Promise<RenderedExportResult> {
  const palette = resolveThemePalette(theme, customBgColor, labelBgColor);
  const radiusTokens = resolveRadiusTokens(radius);

  let media: LoadedCanvasMedia | null = null;
  let loadFailed = false;
  let mW = 1200;
  let mH = 1200;

  if (item) {
    try {
      media = await loadMediaWithYoutubeFallback(
        item,
        sizingMode === "crop" ? aspectRatio : 3 / 4
      );
      const dims = getMediaDimensions(media);
      mW = dims.width;
      mH = dims.height;
    } catch (err) {
      console.error("單張匯出載入作品失敗:", err);
      loadFailed = true;
    }
  }

  let imgW: number;
  let imgH: number;
  if (sizingMode === "original" && media) {
    const maxEdge = 1600;
    if (mW >= mH) {
      imgW = Math.min(maxEdge, Math.max(1200, mW));
      imgH = Math.round(imgW * (mH / mW));
    } else {
      imgH = Math.min(maxEdge, Math.max(1200, mH));
      imgW = Math.round(imgH * (mW / mH));
    }
  } else {
    const dim = resolveSingleCardDimensions(aspectRatio);
    imgW = dim.width;
    imgH = dim.height;
  }

  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D context unavailable");

  if (!includeFrameAndLabel) {
    canvas.width = imgW;
    canvas.height = imgH;
    paintCanvasBackground(ctx, imgW, imgH, palette);

    if (media) {
      if (sizingMode === "crop") {
        const { canvas: cRect } = computeCoverMetrics(
          mW,
          mH,
          imgW,
          imgH,
          transform
        );
        ctx.drawImage(media, cRect.sx, cRect.sy, cRect.sW, cRect.sH, 0, 0, imgW, imgH);
      } else {
        ctx.drawImage(media, 0, 0, mW, mH, 0, 0, imgW, imgH);
      }
    } else {
      drawNoArtBox(ctx, 0, 0, imgW, imgH, loadFailed ? "Load Error" : "NO ART", palette);
    }

    return canvasToExportResult(canvas, filename);
  }

  // 附帶標籤與背景外框模式
  const pad = 40;
  const effectiveLabelPos = labelPosition === "hidden" ? "overlay" : labelPosition;
  const headerH =
    effectiveLabelPos === "header" && labelText
      ? Math.round(Math.max(76, imgW * 0.082))
      : 0;
  const signatureText = signature.trim();
  const signatureH = signatureText ? 52 : 0;

  const rawW = imgW + pad * 2;
  const rawH = imgH + headerH + pad * 2 + signatureH;
  const scale = fitCanvasScale(rawW, rawH);

  canvas.width = Math.round(rawW * scale);
  canvas.height = Math.round(rawH * scale);
  ctx.scale(scale, scale);

  paintCanvasBackground(ctx, rawW, rawH, palette);

  const cardX = pad;
  const cardY = pad;
  const cardW = imgW;
  const cardH = headerH + imgH;
  const cardRadius = radiusTokens.canvasRadiusPx;

  ctx.save();
  ctx.fillStyle = palette.cardBg;
  ctx.shadowColor = palette.shadowColor;
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 8;
  ctx.beginPath();
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, cardRadius);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.beginPath();
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, cardRadius);
  ctx.clip();

  if (headerH > 0 && labelText) {
    ctx.fillStyle = palette.headerBg;
    ctx.fillRect(cardX, cardY, cardW, headerH);

    ctx.strokeStyle = palette.headerBorder;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cardX, cardY + headerH);
    ctx.lineTo(cardX + cardW, cardY + headerH);
    ctx.stroke();

    ctx.fillStyle = palette.cardText;
    const fontPx = Math.max(32, Math.round(headerH * 0.46));
    ctx.font = `bold ${fontPx}px 'Inter', sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(labelText, cardX + cardW / 2, cardY + headerH / 2);
  }

  const imgY = cardY + headerH;
  if (media) {
    if (sizingMode === "crop") {
      const { canvas: cRect } = computeCoverMetrics(
        mW,
        mH,
        cardW,
        imgH,
        transform
      );
      ctx.drawImage(
        media,
        cRect.sx,
        cRect.sy,
        cRect.sW,
        cRect.sH,
        cardX,
        imgY,
        cardW,
        imgH
      );
    } else {
      ctx.drawImage(media, 0, 0, mW, mH, cardX, imgY, cardW, imgH);
    }
  } else {
    drawNoArtBox(
      ctx,
      cardX,
      imgY,
      cardW,
      imgH,
      loadFailed ? "Load Error" : "NO ART",
      palette
    );
  }

  if (effectiveLabelPos === "overlay" && labelText) {
    drawOverlayBadge(ctx, cardX, imgY, cardW, labelText, palette);
  }

  ctx.restore();

  ctx.save();
  ctx.strokeStyle = palette.cardBorder;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, cardRadius);
  ctx.stroke();
  ctx.restore();

  if (signatureText) {
    ctx.save();
    ctx.fillStyle = palette.mutedText;
    ctx.font = "600 28px 'Inter', sans-serif";
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    ctx.fillText(signatureText, rawW - pad, rawH - pad - signatureH * 0.3);
    ctx.restore();
  }

  return canvasToExportResult(canvas, filename);
}

export interface RenderYearlyBatchOptions {
  year: string;
  slots: YearlySlotData[];
  config: YearlyLayoutConfig;
  monthLabels: string[];
  options: BatchExportOptions;
  onProgress?: (message: string) => void;
  messages: {
    init: string;
    month: (month: number) => string;
    download: string;
  };
}

/**
 * 依序將年度表拆成多張單圖（適用 X 多圖輪播）
 */
export async function renderYearlyBatchCards({
  year,
  slots,
  config,
  monthLabels,
  options,
  onProgress,
  messages,
}: RenderYearlyBatchOptions): Promise<RenderedExportResult[]> {
  const results: RenderedExportResult[] = [];
  const ratio = resolveAspectRatio(
    config.aspectPreset,
    config.customRatioW,
    config.customRatioH
  );

  if (options.includeCoverSummary) {
    const summaryRes = await renderYearlyCanvas({
      year,
      slots,
      config,
      monthLabels,
      onProgress,
      messages,
    });
    results.push({
      ...summaryRes,
      filename: `00_${year}_Summary.jpg`,
    });
  }

  let seq = 1;
  for (let i = 0; i < slots.length; i++) {
    const slot = slots[i];
    if (!options.includeEmptyMonths && !slot.item) continue;

    onProgress?.(messages.month(slot.month));
    const rawLabel = monthLabels[i] || String(slot.month).padStart(2, "0");
    const slug = rawLabel.replace(/[^a-zA-Z0-9]+/g, "");
    const filename = `${String(seq).padStart(2, "0")}_${year}_${slug}.jpg`;
    seq += 1;

    const cardRes = await renderSingleCardToResult({
      item: slot.item,
      transform: slot.transform,
      filename,
      labelText: `${year} · ${rawLabel}`,
      aspectRatio: ratio,
      sizingMode: "crop",
      includeFrameAndLabel: options.includeFrameAndLabel,
      theme: config.theme,
      customBgColor: config.customBgColor,
      labelBgColor: config.labelBgColor,
      labelPosition: config.labelPosition,
      radius: config.radius,
      signature: config.signature,
    });
    results.push(cardRes);
  }

  onProgress?.(messages.download);
  return results;
}

export interface RenderCompareBatchOptions {
  slots: CompareResolvedSlot[];
  config: CompareLayoutConfig;
  options: Pick<BatchExportOptions, "includeFrameAndLabel">;
  onProgress?: (message: string) => void;
  messages: {
    init: string;
    download: string;
  };
}

/**
 * 依序將作品比對拆成多張單圖（適用 X 多圖輪播）
 */
export async function renderCompareBatchCards({
  slots,
  config,
  options,
  onProgress,
  messages,
}: RenderCompareBatchOptions): Promise<RenderedExportResult[]> {
  onProgress?.(messages.init);
  const results: RenderedExportResult[] = [];
  const cropRatio = resolveAspectRatio(
    config.aspectPreset,
    config.customRatioW,
    config.customRatioH
  );

  for (let i = 0; i < slots.length; i++) {
    const entry = slots[i];
    const slug =
      entry.displayLabel.replace(/[^a-zA-Z0-9._-]+/g, "_") || `item_${i + 1}`;
    const filename = `${String(i + 1).padStart(2, "0")}_${slug}.jpg`;

    const cardRes = await renderSingleCardToResult({
      item: entry.item,
      transform: entry.slot.transform,
      filename,
      labelText: entry.displayLabel,
      aspectRatio: cropRatio,
      sizingMode: config.sizingMode,
      includeFrameAndLabel: options.includeFrameAndLabel,
      theme: config.theme,
      customBgColor: config.customBgColor,
      labelBgColor: config.labelBgColor,
      labelPosition: config.labelPosition,
      radius: config.radius,
      signature: config.signature,
    });
    results.push(cardRes);
  }

  onProgress?.(messages.download);
  return results;
}

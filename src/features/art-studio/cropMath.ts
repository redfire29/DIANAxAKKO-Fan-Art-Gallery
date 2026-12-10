import type { CropTransform } from "./types";

export const DEFAULT_CROP_TRANSFORM: CropTransform = {
  x: 50,
  y: 50,
  zoom: 1,
};

export const MIN_ZOOM = 1;
export const MAX_ZOOM = 3;

export function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, value));
}

export function roundTo(value: number, decimals = 2): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

/**
 * 規範化裁切與縮放參數（向下相容舊版僅有 { x, y } 之紀錄）
 */
export function normalizeTransform(
  raw?: Partial<CropTransform> | null
): CropTransform {
  if (!raw || typeof raw !== "object") {
    return { ...DEFAULT_CROP_TRANSFORM };
  }
  const x =
    typeof raw.x === "number" && Number.isFinite(raw.x)
      ? clamp(raw.x, 0, 100)
      : DEFAULT_CROP_TRANSFORM.x;
  const y =
    typeof raw.y === "number" && Number.isFinite(raw.y)
      ? clamp(raw.y, 0, 100)
      : DEFAULT_CROP_TRANSFORM.y;
  const zoom =
    typeof raw.zoom === "number" && Number.isFinite(raw.zoom)
      ? roundTo(clamp(raw.zoom, MIN_ZOOM, MAX_ZOOM), 2)
      : DEFAULT_CROP_TRANSFORM.zoom;

  return { x, y, zoom };
}

export interface CoverMetrics {
  scaleW: number;
  scaleH: number;
  css: {
    widthPct: number;
    heightPct: number;
    leftPct: number;
    topPct: number;
  };
  canvas: {
    sx: number;
    sy: number;
    sW: number;
    sH: number;
  };
}

/**
 * 統一計算 DOM 預覽與 Canvas 匯出之 cover 裁切與縮放幾何參數，確保所見即所得且不留白邊
 */
export function computeCoverMetrics(
  mediaW: number,
  mediaH: number,
  boxW: number,
  boxH: number,
  rawTransform?: Partial<CropTransform> | null
): CoverMetrics {
  const safeMediaW = mediaW > 0 && Number.isFinite(mediaW) ? mediaW : 1;
  const safeMediaH = mediaH > 0 && Number.isFinite(mediaH) ? mediaH : 1;
  const safeBoxW = boxW > 0 && Number.isFinite(boxW) ? boxW : 1;
  const safeBoxH = boxH > 0 && Number.isFinite(boxH) ? boxH : 1;

  const { x, y, zoom } = normalizeTransform(rawTransform);
  const mediaRatio = safeMediaW / safeMediaH;
  const boxRatio = safeBoxW / safeBoxH;

  const scaleW = (mediaRatio > boxRatio ? mediaRatio / boxRatio : 1) * zoom;
  const scaleH = (mediaRatio > boxRatio ? 1 : boxRatio / mediaRatio) * zoom;

  const widthPct = scaleW * 100;
  const heightPct = scaleH * 100;
  const leftPct = -(scaleW - 1) * x;
  const topPct = -(scaleH - 1) * y;

  const sW = safeMediaW / scaleW;
  const sH = safeMediaH / scaleH;
  const sx = (safeMediaW - sW) * (x / 100);
  const sy = (safeMediaH - sH) * (y / 100);

  return {
    scaleW,
    scaleH,
    css: {
      widthPct,
      heightPct,
      leftPct,
      topPct,
    },
    canvas: {
      sx,
      sy,
      sW,
      sH,
    },
  };
}

/**
 * 依畫框溢位像素計算拖曳增量，使游標移動與圖片跟隨 1:1 貼合
 */
export function applyDragDelta(
  initial: CropTransform,
  deltaPxX: number,
  deltaPxY: number,
  boxPxW: number,
  boxPxH: number,
  scaleW: number,
  scaleH: number
): CropTransform {
  const norm = normalizeTransform(initial);
  const overflowX = (scaleW - 1) * Math.max(1, boxPxW);
  const overflowY = (scaleH - 1) * Math.max(1, boxPxH);

  const nextX =
    overflowX > 0.5
      ? clamp(norm.x - (deltaPxX / overflowX) * 100, 0, 100)
      : norm.x;
  const nextY =
    overflowY > 0.5
      ? clamp(norm.y - (deltaPxY / overflowY) * 100, 0, 100)
      : norm.y;

  return {
    x: roundTo(nextX, 2),
    y: roundTo(nextY, 2),
    zoom: norm.zoom,
  };
}

/**
 * 調整縮放倍率並限制於 [1, 3]
 */
export function applyZoomDelta(
  current: CropTransform,
  deltaZoom: number
): CropTransform {
  const norm = normalizeTransform(current);
  return {
    ...norm,
    zoom: roundTo(clamp(norm.zoom + deltaZoom, MIN_ZOOM, MAX_ZOOM), 2),
  };
}

import { galleryImages } from "../../data/gallery";
import {
  getHighResUrl,
  getItemKey,
  getLargeMediaUrl,
  getThumbnailUrl,
  parseGalleryDate,
} from "../../utils/galleryMedia";
import type {
  AvailableMonthInfo,
  StudioDataSource,
  StudioMediaItem,
  StudioMediaType,
} from "./types";

interface RawGalleryItem {
  url?: string;
  date?: string;
  type?: string;
  youtubeId?: string;
  link?: string;
  tags?: string[];
}

function normalizeMediaType(rawType?: string): StudioMediaType {
  if (rawType === "video") return "video";
  if (rawType === "youtube") return "youtube";
  return "image";
}

function toStudioMediaItem(item: RawGalleryItem): StudioMediaItem {
  const mediaType = normalizeMediaType(item.type);
  const parsed = parseGalleryDate(item.date || "");
  const thumbUrl = getThumbnailUrl(item);
  const previewUrl = getLargeMediaUrl(item);
  const exportUrl =
    mediaType === "youtube"
      ? thumbUrl
      : mediaType === "video"
        ? item.url || ""
        : getHighResUrl(item.url || "");

  return {
    id: getItemKey(item),
    type: mediaType,
    thumbUrl,
    previewUrl,
    exportUrl,
    date: item.date,
    year: parsed.year || undefined,
    month: parsed.month || undefined,
  };
}

/**
 * 將本站 gallery.js 轉換為零耦合 StudioDataSource
 */
export function createGalleryDataSource(): StudioDataSource {
  const rawItems = galleryImages as RawGalleryItem[];

  const availableYears = [
    ...new Set(
      rawItems
        .map((img) => parseGalleryDate(img.date || "").year)
        .filter(Boolean)
    ),
  ].sort((a, b) => Number(a) - Number(b));

  const getMonthItems = (year: string, month: number): StudioMediaItem[] => {
    if (!year || !month) return [];
    return rawItems
      .filter((img) => {
        const parsed = parseGalleryDate(img.date || "");
        return parsed.year === year && parsed.month === month;
      })
      .reverse()
      .map(toStudioMediaItem);
  };

  const getAvailableMonths = (year: string): AvailableMonthInfo[] => {
    const monthCounts: Record<number, number> = {};
    for (const img of rawItems) {
      const parsed = parseGalleryDate(img.date || "");
      if (parsed.year === year && parsed.month > 0) {
        monthCounts[parsed.month] = (monthCounts[parsed.month] || 0) + 1;
      }
    }
    return Object.keys(monthCounts)
      .map((m) => parseInt(m, 10))
      .sort((a, b) => a - b)
      .map((month) => ({ month, count: monthCounts[month] }));
  };

  return {
    availableYears,
    getMonthItems,
    getAvailableMonths,
  };
}

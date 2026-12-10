import { clamp, normalizeTransform } from "./cropMath";
import type {
  AspectPresetId,
  CompareLayoutConfig,
  CropTransform,
  GridPresetId,
  RadiusPresetId,
  SpacingPresetId,
  ThemePresetId,
  YearlyLayoutConfig,
} from "./types";

export const YEARLY_INDICES_STORAGE_KEY = "yearly-gallery-indices";
export const YEARLY_OFFSETS_STORAGE_KEY = "yearly-image-offsets";
export const STUDIO_YEARLY_CONFIG_STORAGE_KEY = "art-studio-yearly-config-v1";
export const STUDIO_COMPARE_CONFIG_STORAGE_KEY = "art-studio-compare-config-v1";

export const DEFAULT_YEARLY_CONFIG: YearlyLayoutConfig = {
  aspectPreset: "1:1",
  customRatioW: 4,
  customRatioH: 5,
  columnsPerRow: 4,
  theme: "light",
  customBgColor: "#f3f4f6",
  spacing: "normal",
  radius: "rounded",
  labelPosition: "header",
  labelBgColor: "",
  titleMode: "year",
  customTitle: "",
  signature: "",
};

export const YEARLY_COLUMN_QUICK_OPTIONS = [1, 2, 3, 4, 5, 6, 12] as const;

export const DEFAULT_COMPARE_CONFIG: CompareLayoutConfig = {
  orientation: "horizontal",
  sizingMode: "original",
  aspectPreset: "4:5",
  customRatioW: 4,
  customRatioH: 5,
  theme: "white",
  customBgColor: "#f8fafc",
  spacing: "normal",
  radius: "rounded",
  labelPosition: "header",
  labelBgColor: "",
  title: "",
  signature: "",
};

export const BG_COLOR_SWATCHES: readonly string[] = [
  "#f1f5f9",
  "#ffffff",
  "#fdf6ec",
  "#fdf2f8",
  "#eff6ff",
  "#f0fdf4",
  "#f5f3ff",
  "#fefce8",
  "#334155",
  "#0f172a",
  "#18181b",
  "#1f1428",
];

export const LABEL_COLOR_SWATCHES: readonly string[] = [
  "#ffffff",
  "#f1f5f9",
  "#fef3c7",
  "#fce7f3",
  "#dbeafe",
  "#dcfce7",
  "#ede9fe",
  "#e11d48",
  "#2563eb",
  "#059669",
  "#1e293b",
  "#09090b",
];

export const ASPECT_PRESETS: ReadonlyArray<{
  id: AspectPresetId;
  ratio: number | null;
}> = [
  { id: "1:1", ratio: 1 },
  { id: "4:5", ratio: 4 / 5 },
  { id: "3:4", ratio: 3 / 4 },
  { id: "2:3", ratio: 2 / 3 },
  { id: "4:3", ratio: 4 / 3 },
  { id: "16:9", ratio: 16 / 9 },
  { id: "custom", ratio: null },
];

export const GRID_PRESETS: ReadonlyArray<{
  id: GridPresetId;
  cols: number;
  rows: number;
}> = [
  { id: "4x3", cols: 4, rows: 3 },
  { id: "3x4", cols: 3, rows: 4 },
  { id: "6x2", cols: 6, rows: 2 },
  { id: "2x6", cols: 2, rows: 6 },
];

export interface YearlyQuickPreset {
  id: "classic" | "ig-portrait" | "dark-collage" | "wide-banner";
  patch: Partial<YearlyLayoutConfig>;
}

export const YEARLY_QUICK_PRESETS: ReadonlyArray<YearlyQuickPreset> = [
  {
    id: "classic",
    patch: {
      aspectPreset: "1:1",
      columnsPerRow: 4,
      theme: "light",
      spacing: "normal",
      radius: "rounded",
      labelPosition: "header",
      labelBgColor: "",
    },
  },
  {
    id: "ig-portrait",
    patch: {
      aspectPreset: "4:5",
      columnsPerRow: 3,
      theme: "white",
      spacing: "compact",
      radius: "rounded",
      labelPosition: "overlay",
      labelBgColor: "",
    },
  },
  {
    id: "dark-collage",
    patch: {
      aspectPreset: "3:4",
      columnsPerRow: 4,
      theme: "dark",
      spacing: "none",
      radius: "none",
      labelPosition: "overlay",
      labelBgColor: "",
    },
  },
  {
    id: "wide-banner",
    patch: {
      aspectPreset: "3:4",
      columnsPerRow: 6,
      theme: "light",
      spacing: "compact",
      radius: "rounded",
      labelPosition: "header",
      labelBgColor: "",
    },
  },
];

export function resolveAspectRatio(
  preset: AspectPresetId,
  customW = 4,
  customH = 5
): number {
  if (preset !== "custom") {
    const found = ASPECT_PRESETS.find((item) => item.id === preset);
    if (found?.ratio) return found.ratio;
  }
  const safeW = clamp(Number(customW) || 1, 0.25, 100);
  const safeH = clamp(Number(customH) || 1, 0.25, 100);
  return clamp(safeW / safeH, 0.25, 4);
}

export function resolveGridDimensions(gridPreset: GridPresetId): {
  cols: number;
  rows: number;
} {
  const found = GRID_PRESETS.find((g) => g.id === gridPreset);
  return found ? { cols: found.cols, rows: found.rows } : { cols: 4, rows: 3 };
}

/**
 * 解析年度表每排張數（1～12），向下相容舊版 gridPreset 設定
 */
export function resolveYearlyGrid(config: Partial<YearlyLayoutConfig>): {
  cols: number;
  rows: number;
} {
  let cols = 4;
  if (
    typeof config.columnsPerRow === "number" &&
    Number.isFinite(config.columnsPerRow)
  ) {
    cols = clamp(Math.round(config.columnsPerRow), 1, 12);
  } else if (config.gridPreset) {
    cols = resolveGridDimensions(config.gridPreset).cols;
  }
  return {
    cols,
    rows: Math.ceil(12 / cols),
  };
}

export interface SpacingTokens {
  cssGapPx: number;
  cssPadPx: number;
  canvasGapPx: number;
  canvasPadPx: number;
}

export function resolveSpacingTokens(spacing: SpacingPresetId): SpacingTokens {
  switch (spacing) {
    case "none":
      return { cssGapPx: 0, cssPadPx: 12, canvasGapPx: 0, canvasPadPx: 40 };
    case "compact":
      return { cssGapPx: 12, cssPadPx: 20, canvasGapPx: 20, canvasPadPx: 52 };
    case "relaxed":
      return { cssGapPx: 28, cssPadPx: 36, canvasGapPx: 56, canvasPadPx: 88 };
    case "normal":
    default:
      return { cssGapPx: 20, cssPadPx: 28, canvasGapPx: 36, canvasPadPx: 64 };
  }
}

export function resolveRadiusTokens(radius: RadiusPresetId): {
  cssRadiusPx: number;
  canvasRadiusPx: number;
} {
  if (radius === "none") {
    return { cssRadiusPx: 0, canvasRadiusPx: 0 };
  }
  return { cssRadiusPx: 12, canvasRadiusPx: 20 };
}

export interface ThemePalette {
  isDark: boolean;
  bgStart: string;
  bgEnd: string;
  cardBg: string;
  headerBg: string;
  headerBorder: string;
  titleText: string;
  cardText: string;
  headerMutedText: string;
  mutedText: string;
  cardBorder: string;
  placeholderBg: string;
  placeholderStroke: string;
  overlayBg: string;
  overlayText: string;
  shadowColor: string;
}

function parseHexColor(hex: string): { r: number; g: number; b: number } | null {
  const cleaned = (hex || "").trim().replace(/^#/, "");
  if (cleaned.length === 3) {
    const r = parseInt(cleaned[0] + cleaned[0], 16);
    const g = parseInt(cleaned[1] + cleaned[1], 16);
    const b = parseInt(cleaned[2] + cleaned[2], 16);
    if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return null;
    return { r, g, b };
  }
  if (cleaned.length === 6) {
    const r = parseInt(cleaned.slice(0, 2), 16);
    const g = parseInt(cleaned.slice(2, 4), 16);
    const b = parseInt(cleaned.slice(4, 6), 16);
    if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return null;
    return { r, g, b };
  }
  return null;
}

function getRelativeLuminance(r: number, g: number, b: number): number {
  const toLinear = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

function resolveBaseThemePalette(
  theme: ThemePresetId,
  customBgColor = "#f3f4f6"
): ThemePalette {
  if (theme === "white") {
    return {
      isDark: false,
      bgStart: "#ffffff",
      bgEnd: "#ffffff",
      cardBg: "#ffffff",
      headerBg: "#f8fafc",
      headerBorder: "#e2e8f0",
      titleText: "#0f172a",
      cardText: "#1e293b",
      headerMutedText: "#64748b",
      mutedText: "#64748b",
      cardBorder: "rgba(15, 23, 42, 0.1)",
      placeholderBg: "#f8fafc",
      placeholderStroke: "#cbd5e1",
      overlayBg: "rgba(15, 23, 42, 0.75)",
      overlayText: "#ffffff",
      shadowColor: "rgba(0, 0, 0, 0.07)",
    };
  }

  if (theme === "dark") {
    return {
      isDark: true,
      bgStart: "#0f172a",
      bgEnd: "#1e293b",
      cardBg: "#1e293b",
      headerBg: "#0f172a",
      headerBorder: "#334155",
      titleText: "#f8fafc",
      cardText: "#f1f5f9",
      headerMutedText: "#94a3b8",
      mutedText: "#94a3b8",
      cardBorder: "rgba(255, 255, 255, 0.14)",
      placeholderBg: "#0f172a",
      placeholderStroke: "#475569",
      overlayBg: "rgba(15, 23, 42, 0.82)",
      overlayText: "#f8fafc",
      shadowColor: "rgba(0, 0, 0, 0.35)",
    };
  }

  if (theme === "custom") {
    const rgb = parseHexColor(customBgColor);
    const validHex = rgb ? `#${customBgColor.trim().replace(/^#/, "")}` : "#f3f4f6";
    const isDark = rgb ? getRelativeLuminance(rgb.r, rgb.g, rgb.b) < 0.36 : false;

    if (isDark) {
      return {
        isDark: true,
        bgStart: validHex,
        bgEnd: validHex,
        cardBg: "rgba(15, 23, 42, 0.72)",
        headerBg: "rgba(15, 23, 42, 0.85)",
        headerBorder: "rgba(255, 255, 255, 0.16)",
        titleText: "#f8fafc",
        cardText: "#f1f5f9",
        headerMutedText: "#cbd5e1",
        mutedText: "#cbd5e1",
        cardBorder: "rgba(255, 255, 255, 0.18)",
        placeholderBg: "rgba(15, 23, 42, 0.6)",
        placeholderStroke: "rgba(255, 255, 255, 0.25)",
        overlayBg: "rgba(15, 23, 42, 0.82)",
        overlayText: "#f8fafc",
        shadowColor: "rgba(0, 0, 0, 0.3)",
      };
    }

    return {
      isDark: false,
      bgStart: validHex,
      bgEnd: validHex,
      cardBg: "#ffffff",
      headerBg: "rgba(248, 250, 252, 0.92)",
      headerBorder: "rgba(15, 23, 42, 0.1)",
      titleText: "#0f172a",
      cardText: "#1e293b",
      headerMutedText: "#475569",
      mutedText: "#475569",
      cardBorder: "rgba(15, 23, 42, 0.1)",
      placeholderBg: "#f8fafc",
      placeholderStroke: "#cbd5e1",
      overlayBg: "rgba(15, 23, 42, 0.75)",
      overlayText: "#ffffff",
      shadowColor: "rgba(0, 0, 0, 0.08)",
    };
  }

  return {
    isDark: false,
    bgStart: "#f8fafc",
    bgEnd: "#f1f5f9",
    cardBg: "#ffffff",
    headerBg: "#f8fafc",
    headerBorder: "#e2e8f0",
    titleText: "#0f172a",
    cardText: "#1e293b",
    headerMutedText: "#64748b",
    mutedText: "#64748b",
    cardBorder: "rgba(0, 0, 0, 0.08)",
    placeholderBg: "#f8fafc",
    placeholderStroke: "#cbd5e1",
    overlayBg: "rgba(15, 23, 42, 0.75)",
    overlayText: "#ffffff",
    shadowColor: "rgba(0, 0, 0, 0.08)",
  };
}

export function resolveThemePalette(
  theme: ThemePresetId,
  customBgColor = "#f3f4f6",
  labelBgColor = ""
): ThemePalette {
  const base = resolveBaseThemePalette(theme, customBgColor);
  const labelRgb = parseHexColor(labelBgColor);
  if (!labelRgb) return base;

  const validLabelHex = `#${labelBgColor.trim().replace(/^#/, "")}`;
  const labelIsDark =
    getRelativeLuminance(labelRgb.r, labelRgb.g, labelRgb.b) < 0.36;

  return {
    ...base,
    headerBg: validLabelHex,
    headerBorder: labelIsDark
      ? "rgba(255, 255, 255, 0.16)"
      : "rgba(15, 23, 42, 0.12)",
    cardText: labelIsDark ? "#f8fafc" : "#0f172a",
    headerMutedText: labelIsDark
      ? "rgba(248, 250, 252, 0.72)"
      : "rgba(15, 23, 42, 0.58)",
    overlayBg: `rgba(${labelRgb.r}, ${labelRgb.g}, ${labelRgb.b}, 0.88)`,
    overlayText: labelIsDark ? "#f8fafc" : "#0f172a",
  };
}

export function loadStorageJson<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function saveStorageJson(key: string, value: unknown): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // 忽略隱私模式或儲存容量限制錯誤
  }
}

export function loadSavedTransforms(): Record<string, CropTransform> {
  const raw = loadStorageJson<Record<string, Partial<CropTransform>>>(
    YEARLY_OFFSETS_STORAGE_KEY,
    {}
  );
  const result: Record<string, CropTransform> = {};
  if (!raw || typeof raw !== "object") return result;
  for (const [k, v] of Object.entries(raw)) {
    result[k] = normalizeTransform(v);
  }
  return result;
}

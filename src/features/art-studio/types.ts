export type StudioMediaType = "image" | "video" | "youtube";

export interface StudioMediaItem {
  id: string;
  type: StudioMediaType;
  thumbUrl: string;
  previewUrl: string;
  exportUrl: string;
  date?: string;
  year?: string;
  month?: number;
}

export interface AvailableMonthInfo {
  month: number;
  count: number;
}

export interface StudioDataSource {
  availableYears: string[];
  getMonthItems(year: string, month: number): StudioMediaItem[];
  getAvailableMonths(year: string): AvailableMonthInfo[];
}

export interface CropTransform {
  x: number;
  y: number;
  zoom: number;
}

export type AspectPresetId =
  | "1:1"
  | "4:5"
  | "3:4"
  | "2:3"
  | "4:3"
  | "16:9"
  | "custom";

export type GridPresetId = "4x3" | "3x4" | "6x2" | "2x6";

export type ThemePresetId = "light" | "white" | "dark" | "custom";

export type SpacingPresetId = "none" | "compact" | "normal" | "relaxed";

export type RadiusPresetId = "none" | "rounded";

export type LabelPositionId = "header" | "overlay" | "hidden";

export type YearlyTitleMode = "year" | "custom" | "hidden";

export interface YearlyLayoutConfig {
  aspectPreset: AspectPresetId;
  customRatioW: number;
  customRatioH: number;
  columnsPerRow: number;
  gridPreset?: GridPresetId;
  theme: ThemePresetId;
  customBgColor: string;
  spacing: SpacingPresetId;
  radius: RadiusPresetId;
  labelPosition: LabelPositionId;
  labelBgColor: string;
  titleMode: YearlyTitleMode;
  customTitle: string;
  signature: string;
}

export interface RenderedExportResult {
  objectUrl: string;
  filename: string;
  width: number;
  height: number;
  sizeBytes: number;
  isBlobUrl: boolean;
  blob?: Blob;
}

export interface BatchExportOptions {
  includeFrameAndLabel: boolean;
  includeEmptyMonths: boolean;
  includeCoverSummary: boolean;
}

export type CompareOrientationId = "horizontal" | "vertical" | "grid-2x2";

export type CompareSizingMode = "original" | "crop";

export interface CompareSlotState {
  id: string;
  year: string;
  month: number | null;
  itemId: string | null;
  customLabel: string;
  transform: CropTransform;
}

export interface CompareLayoutConfig {
  orientation: CompareOrientationId;
  sizingMode: CompareSizingMode;
  aspectPreset: AspectPresetId;
  customRatioW: number;
  customRatioH: number;
  theme: ThemePresetId;
  customBgColor: string;
  spacing: SpacingPresetId;
  radius: RadiusPresetId;
  labelPosition: LabelPositionId;
  labelBgColor: string;
  title: string;
  signature: string;
}

export interface YearlySlotData {
  month: number;
  item: StudioMediaItem | null;
  transform: CropTransform;
}

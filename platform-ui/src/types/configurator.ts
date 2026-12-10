export type Lang = 'en' | 'si';
export type DemoTier = 1 | 2 | 3;
export type ViewMode = '2d' | '3d';
export type View2DMode = 'front' | 'top';
export type CameraPreset = 'front' | 'crowd' | 'dj' | 'top' | 'side';

export type BoothId = 'none' | 'std' | 'pro';
export type BoothLedPattern = 'chevron' | 'rgb' | 'eq' | 'sync';
export type DanceFloorStyle = 'none' | 'starlight' | 'led' | 'checkered' | 'wood';
export type SoundId = 'none' | 's' | 'm' | 'l';
export type LightId = 'none' | 'par' | 'moving' | 'full';
export type ExtraId = 'laser' | 'fog' | 'truss';
export type LedPitch = '2.9' | '3.9' | '5.0';
export type LedVisualMode = 'eq' | 'waves' | 'custom';
export type LightAnimMode = 'static' | 'pulse' | 'chase' | 'rainbow';
export type VenueId = 'hall' | 'hotel' | 'outdoor';
export type ZoneId = 'colombo' | 'out';
export type PayPlanId = 'adv' | 'full';
export type PackageVariantId = 'ess' | 'sig' | 'pre';
export type EventPresetId = 'Wedding' | 'Corporate' | 'DJNight' | 'Concert';

export interface BilingualText {
  en: string;
  si: string;
}

export interface StageConfig {
  presetId: EventPresetId;
  ledW: number; // meters, snaps to 0.5m (0 to 12)
  ledH: number; // meters, snaps to 0.5m (2 to 5)
  pitch: LedPitch;
  stW: number; // meters (4 to 14)
  dfStyle: DanceFloorStyle;
  dfW: number; // meters (4 to 12)
  dfD: number; // meters (3 to 7)
  dfColor: string;
  booth: BoothId;
  boothLed: BoothLedPattern;
  sound: SoundId;
  lights: LightId;
  extras: ExtraId[];
  color: string;
  lmode: LightAnimMode;
  ledMode: LedVisualMode;
  title: string;
  venue: VenueId;
  night: boolean;
  crowd: number; // 0 to 180
  days: 1 | 2 | 3;
  zone: ZoneId;
  pay: PayPlanId;
  date: string;
}

export interface UploadedMedia {
  url: string;
  isVideo: boolean;
  width: number;
  height: number;
  name: string;
  element: HTMLImageElement | HTMLVideoElement;
}

export interface MediaQualityWarning {
  lowRes: boolean;
  aspectMismatch: boolean;
  imageAspect: number;
  wallAspect: number;
}

export interface QuoteLine {
  id: string;
  label: BilingualText;
  detail?: string;
  amount: number;
}

export interface ComplexityReason {
  id: string;
  label: BilingualText;
}

export interface TechnicalStats {
  areaSqm: number;
  panelsW: number;
  panelsH: number;
  totalPanels: number;
  resW: number;
  resH: number;
  minViewDistM: number;
  kw: number;
  generatorAdvised: boolean;
  crew: number;
}

export interface QuoteResult {
  lines: QuoteLine[];
  total: number;
  isComplex: boolean;
  complexityReasons: ComplexityReason[];
  low: number;
  high: number;
  advanceAmount: number;
  balanceAmount: number;
  stats: TechnicalStats;
}

export interface PackageVariant {
  id: PackageVariantId;
  name: BilingualText;
  tagline: BilingualText;
  popular?: boolean;
  patch: Pick<StageConfig, 'ledW' | 'ledH' | 'booth' | 'sound' | 'lights' | 'extras'>;
  quote: QuoteResult;
  deltaFromBase: number;
}

export interface SmartAddon {
  id: string;
  name: BilingualText;
  reason: BilingualText;
  patch: Partial<StageConfig>;
  delta: number;
}

export type ShowroomCategory = 'all' | 'led' | 'sound' | 'lighting' | 'booth' | 'fx';

export interface ShowroomItem {
  id: string;
  category: Exclude<ShowroomCategory, 'all'>;
  name: BilingualText;
  subtitle: BilingualText;
  dayRateLkr: number;
  rateUnit: BilingualText;
  specs: {
    label: string;
    value: string;
  }[];
  badge?: BilingualText;
  applyPatch: Partial<StageConfig>;
  svgType: 'led-fine' | 'led-outdoor' | 'sound-small' | 'sound-line' | 'light-moving' | 'light-full' | 'booth-pro' | 'booth-std' | 'fx-laser' | 'fx-truss';
}

export interface CuratedPackage {
  id: EventPresetId;
  name: BilingualText;
  categoryBadge: BilingualText;
  accent: 'gold' | 'crimson' | 'cyan';
  description: BilingualText;
  idealGuests: string;
  gearChips: BilingualText[];
  config: Partial<StageConfig>;
}

export interface SavedLead {
  ref: string;
  name: string;
  phone: string;
  email: string;
  note: string;
  date: string;
  createdAt: string;
  total: number;
  isComplex: boolean;
  low: number;
  high: number;
  shareUrl: string;
  summaryText: string;
}

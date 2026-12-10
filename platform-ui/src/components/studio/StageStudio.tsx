import React, { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Box,
  Camera,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Crown,
  Download,
  FileText,
  Info,
  Layers,
  Link2,
  Lock,
  MessageCircle,
  Monitor,
  Moon,
  Music2,
  Play,
  Plus,
  SlidersHorizontal,
  Sparkles,
  Square,
  Sun,
  Upload,
  User,
  Volume2,
  X,
  Zap,
} from 'lucide-react';
import {
  BOOTH_LED_PATTERNS,
  BOOTH_OPTIONS,
  COLOR_SWATCHES,
  DANCE_FLOOR_COLORS,
  DANCE_FLOOR_OPTIONS,
  EXTRA_OPTIONS,
  LED_PITCH_OPTIONS,
  LED_VISUAL_MODES,
  LIGHT_ANIM_MODES,
  LIGHTING_OPTIONS,
  PAY_PLAN_OPTIONS,
  SOUND_OPTIONS,
  TRANSPORT_ZONES,
  VENUE_OPTIONS,
} from '../../data/catalogue';
import { CURATED_PACKAGES, EVENT_PRESETS } from '../../data/presets';
import { formatLkr, t, UI_COPY } from '../../data/translations';
import {
  buildPackageVariants,
  buildSmartAddons,
  buildWhatsAppUrl,
  calculateQuote,
  encodeConfigToHash,
  formatQuoteSummary,
  snapLedDimension,
} from '../../engine/quoteEngine';
import { SfxTriggerId, SoundTrackId, stageSoundEngine } from '../../engine/soundEngine';
import {
  BoothId,
  BoothLedPattern,
  CameraPreset,
  DanceFloorStyle,
  DemoTier,
  EventPresetId,
  ExtraId,
  Lang,
  LedPitch,
  LedVisualMode,
  LightAnimMode,
  LightId,
  MediaQualityWarning,
  PackageVariantId,
  PayPlanId,
  SoundId,
  StageConfig,
  UploadedMedia,
  VenueId,
  View2DMode,
  ViewMode,
  ZoneId,
} from '../../types/configurator';
import { Stage2DCanvas, StageCanvasHandle } from './Stage2DCanvas';
import type { Stage3DHandle } from './Stage3DCanvas';
import { SoundFxPopover } from './SoundFxPopover';

const Stage3DCanvas = lazy(() =>
  import('./Stage3DCanvas').then((m) => ({ default: m.Stage3DCanvas })),
);

interface StageStudioProps {
  config: StageConfig;
  onUpdateConfig: (patch: Partial<StageConfig>) => void;
  onReplaceConfig: (next: StageConfig) => void;
  tier: DemoTier;
  onTierChange?: (tier: DemoTier) => void;
  lang: Lang;
  onOpenQuoteModal: () => void;
  onToast: (message: string, action?: { label: string; onClick: () => void }) => void;
  onRegisterPdfExporter?: (fn: () => void) => void;
}

const CAMERA_ORDER: CameraPreset[] = ['crowd', 'front', 'dj', 'top', 'side'];

const STEP_SHORT_LABELS: Array<{ en: string; si: string }> = [
  { en: 'Event', si: 'උත්සවය' },
  { en: 'Stage', si: 'ස්ටේජ්' },
  { en: 'Sound', si: 'සවුන්ඩ්' },
  { en: 'Lights', si: 'ලයිට්' },
  { en: 'Review', si: 'සමාලෝචන' },
];

const PLAN_STYLE_META: Record<
  EventPresetId,
  { swatch: string; envLabel: { en: string; si: string } }
> = {
  Wedding: {
    swatch: '#D97706',
    envLabel: { en: 'Indoor Ballroom · Pearl & Gold', si: 'බෝල්රූම් · රන්වන්' },
  },
  Corporate: {
    swatch: '#0284C7',
    envLabel: { en: 'Indoor Hall · Keynote Titanium', si: 'කෝපරේට් ශාලාව' },
  },
  DJNight: {
    swatch: '#E11D48',
    envLabel: { en: 'Indoor Club · Cyber Neon', si: 'ක්ලබ් නියෝන්' },
  },
  Concert: {
    swatch: '#7C3AED',
    envLabel: { en: 'Outdoor Lawn · Festival Stage', si: 'එළිමහන් ප්‍රසංග' },
  },
};

function useAnimatedNumber(target: number, durationMs = 240): number {
  const [display, setDisplay] = useState(target);
  const currentRef = useRef(target);

  useEffect(() => {
    const startVal = currentRef.current;
    if (startVal === target) return;
    let raf = 0;
    const t0 = performance.now();
    const tick = (now: number) => {
      const u = Math.min(1, (now - t0) / durationMs);
      const eased = 1 - Math.pow(1 - u, 3);
      const val = Math.round(startVal + (target - startVal) * eased);
      currentRef.current = val;
      setDisplay(val);
      if (u < 1) {
        raf = requestAnimationFrame(tick);
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, durationMs]);

  return display;
}

function formatCompactLkrRange(low: number, high: number, lang: Lang): string {
  const prefix = lang === 'si' ? 'රු.' : 'LKR';
  return `${prefix} ${Math.round(low).toLocaleString('en-US')} – ${Math.round(high).toLocaleString('en-US')}`;
}

function sliderTrackStyle(value: number, min: number, max: number): React.CSSProperties {
  const pct = max === min ? 0 : Math.max(0, Math.min(100, ((value - min) / (max - min)) * 100));
  return { '--slider-pct': `${pct}%` } as React.CSSProperties;
}

const CornerCheck: React.FC<{ active: boolean; gold?: boolean }> = ({ active, gold }) => {
  if (!active) return null;
  return (
    <span
      className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full ${
        gold
          ? 'bg-amber-500 text-white shadow-sm'
          : 'bg-[#E11D48] text-white shadow-sm'
      }`}
    >
      <Check className="h-2.5 w-2.5 stroke-[3]" />
    </span>
  );
};

export const StageStudio: React.FC<StageStudioProps> = ({
  config,
  onUpdateConfig,
  onReplaceConfig,
  tier,
  onTierChange,
  lang,
  onOpenQuoteModal,
  onToast,
  onRegisterPdfExporter,
}) => {
  const [viewMode, setViewMode] = useState<ViewMode>(tier === 1 ? '2d' : '3d');
  const [view2DMode, setView2DMode] = useState<View2DMode>('front');
  const [webglFailed, setWebglFailed] = useState(false);
  const [activeCam, setActiveCam] = useState<CameraPreset>('front');
  const [touring, setTouring] = useState(false);
  const [tourCaption, setTourCaption] = useState('');
  const [showDj, setShowDj] = useState(true);

  const [wizardMode, setWizardMode] = useState(true);
  const [step, setStep] = useState<number>(1);

  const [telemetryOpen, setTelemetryOpen] = useState(false);
  const [mediaPopoverOpen, setMediaPopoverOpen] = useState(false);
  const [soundPopoverOpen, setSoundPopoverOpen] = useState(false);
  const [audioPlaying, setAudioPlaying] = useState(false);
  const [audioTrack, setAudioTrack] = useState<SoundTrackId>('baila');
  const [audioVolume, setAudioVolume] = useState(0.85);
  const [isDesktop, setIsDesktop] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.matchMedia('(min-width: 1024px)').matches : true,
  );
  const [mobileCamBarOpen, setMobileCamBarOpen] = useState(false);
  const [desktopBreakdownOpen, setDesktopBreakdownOpen] = useState(false);
  const [mobileBreakdownOpen, setMobileBreakdownOpen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const [uploadedMedia, setUploadedMedia] = useState<UploadedMedia | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [baseVariantCfg, setBaseVariantCfg] = useState<StageConfig>(config);
  const [activeVariant, setActiveVariant] = useState<PackageVariantId>('sig');
  const variantLockRef = useRef(false);

  const stage2DRef = useRef<StageCanvasHandle | null>(null);
  const stage3DRef = useRef<Stage3DHandle | null>(null);
  const rightScrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (tier === 1) {
      setViewMode('2d');
    } else if (!webglFailed) {
      setViewMode('3d');
    }
    if (tier < 3) {
      stageSoundEngine.stop();
      setAudioPlaying(false);
      setSoundPopoverOpen(false);
    }
  }, [tier, webglFailed]);

  useEffect(() => {
    stageSoundEngine.applyRigProfile(config.sound);
  }, [config.sound]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(min-width: 1024px)');
    const sync = () => setIsDesktop(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  useEffect(() => {
    return () => {
      stageSoundEngine.stop();
    };
  }, []);

  const notifyLockedTier = useCallback(
    (requiredTier: 2 | 3, customMsg?: string) => {
      const msg =
        customMsg ??
        (requiredTier === 2
          ? t(UI_COPY.studio.lockedTier2, lang)
          : t(UI_COPY.studio.lockedTier3, lang));
      if (onTierChange) {
        onToast(msg, {
          label: lang === 'si' ? `Tier ${requiredTier}` : `Try Tier ${requiredTier}`,
          onClick: () => onTierChange(requiredTier),
        });
      } else {
        onToast(msg);
      }
    },
    [lang, onTierChange, onToast],
  );

  const startAudioWithProfile = async (trackToPlay: SoundTrackId, showPlayingToast = true) => {
    const effectiveVolume = audioVolume > 0 ? audioVolume : 0.85;
    if (audioVolume <= 0) {
      setAudioVolume(effectiveVolume);
    }
    stageSoundEngine.setVolume(effectiveVolume);
    stageSoundEngine.applyRigProfile(config.sound);
    const ok = await stageSoundEngine.start(trackToPlay);
    setAudioPlaying(ok);
    if (ok) {
      if (showPlayingToast) {
        onToast(lang === 'si' ? 'ලයිව් සවුන්ඩ් සක්‍රීයයි' : 'Live Concert Audio Playing');
      }
    } else {
      onToast(lang === 'si' ? 'ශබ්දය සක්‍රීය කිරීමට නැවත Play ඔබන්න' : 'Tap Play again to enable audio');
    }
    return ok;
  };

  const handleToggleAudio = async () => {
    if (tier < 3) {
      notifyLockedTier(
        3,
        lang === 'si'
          ? 'ලයිව් සවුන්ඩ් සහ FX Tier 3 (Pro 3D) හි ලබාගත හැක'
          : 'Live Concert Sound & FX is unlocked in Tier 3 (Pro 3D)',
      );
      return;
    }
    if (audioPlaying) {
      stageSoundEngine.stop();
      setAudioPlaying(false);
    } else {
      await startAudioWithProfile(audioTrack, true);
    }
  };

  const handleSelectTrack = async (tr: SoundTrackId) => {
    setAudioTrack(tr);
    stageSoundEngine.setTrack(tr);
    if (tier >= 3) {
      await startAudioWithProfile(tr, false);
    }
  };

  const handleTriggerSfx = async (fx: SfxTriggerId) => {
    if (tier < 3) {
      notifyLockedTier(3);
      return;
    }
    const effectiveVolume = audioVolume > 0 ? audioVolume : 0.85;
    if (audioVolume <= 0) {
      setAudioVolume(effectiveVolume);
    }
    stageSoundEngine.setVolume(effectiveVolume);
    await stageSoundEngine.triggerSfx(fx);
    stage3DRef.current?.triggerFxBurst(fx);
  };

  useEffect(() => {
    if (variantLockRef.current) {
      variantLockRef.current = false;
      return;
    }
    setBaseVariantCfg(config);
    setActiveVariant('sig');
  }, [config]);

  useEffect(() => {
    return () => {
      if (uploadedMedia?.url) {
        URL.revokeObjectURL(uploadedMedia.url);
      }
    };
  }, [uploadedMedia]);

  const effectiveView: ViewMode = tier === 1 || webglFailed ? '2d' : viewMode;
  const quote = useMemo(() => calculateQuote(config), [config]);
  const variants = useMemo(() => buildPackageVariants(baseVariantCfg), [baseVariantCfg]);
  const smartAddons = useMemo(() => buildSmartAddons(config), [config]);

  const animTotal = useAnimatedNumber(quote.total);
  const animLow = useAnimatedNumber(quote.low);
  const animHigh = useAnimatedNumber(quote.high);

  const formattedSingleLinePrice = quote.isComplex
    ? formatCompactLkrRange(animLow, animHigh, lang)
    : formatLkr(animTotal, lang);

  const mediaWarning: MediaQualityWarning | null = useMemo(() => {
    if (!uploadedMedia || config.ledW <= 0) return null;
    const { width, height } = uploadedMedia;
    if (!width || !height) return null;
    const imageAspect = width / height;
    const wallAspect = config.ledW / config.ledH;
    const aspectMismatch = Math.abs(imageAspect - wallAspect) / wallAspect > 0.35;
    const lowRes = width < quote.stats.resW * 0.55 || height < quote.stats.resH * 0.55;
    if (!aspectMismatch && !lowRes) return null;
    return { lowRes, aspectMismatch, imageAspect, wallAspect };
  }, [uploadedMedia, config.ledW, config.ledH, quote.stats.resW, quote.stats.resH]);

  const shareUrl = useMemo(() => encodeConfigToHash(config, tier, lang), [config, tier, lang]);

  useEffect(() => {
    const hashIdx = shareUrl.indexOf('#');
    if (hashIdx !== -1) {
      window.history.replaceState(null, '', `${window.location.pathname}${shareUrl.slice(hashIdx)}`);
    }
  }, [shareUrl]);

  const captureCurrentSnapshot = useCallback((): string | null => {
    if (effectiveView === '3d') {
      return stage3DRef.current?.captureSnapshot() ?? null;
    }
    return stage2DRef.current?.captureSnapshot() ?? null;
  }, [effectiveView]);

  const handleDownloadSnapshot = () => {
    if (tier < 2) {
      notifyLockedTier(2);
      return;
    }
    const dataUrl = captureCurrentSnapshot();
    if (!dataUrl) return;
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `stage-setup-${config.ledW}x${config.ledH}m.png`;
    a.click();
    onToast(lang === 'si' ? 'පින්තූරය සුරැකුණා ✓' : 'PNG Snapshot saved');
  };

  const handleExportPdf = useCallback(() => {
    if (tier < 3) {
      notifyLockedTier(3);
      return;
    }
    const img = captureCurrentSnapshot();
    const win = window.open('', '_blank');
    if (!win) {
      onToast(lang === 'si' ? 'Pop-up අවසර දෙන්න' : 'Please allow pop-ups to print Quote PDF');
      return;
    }
    const totalDisplay = quote.isComplex
      ? formatCompactLkrRange(quote.low, quote.high, lang)
      : formatLkr(quote.total, lang);

    win.document.write(`<!doctype html><html><head><title>Stage Quote — ${config.title || 'Event Setup'}</title>
      <style>
        body{font-family:Inter,system-ui,"Noto Sans Sinhala",sans-serif;margin:36px;color:#0F172A}
        h1{margin:0 0 4px;font-size:24px} .sub{color:#64748B;font-size:13px;margin-bottom:16px}
        img{width:100%;max-height:360px;object-fit:cover;border-radius:12px;border:1px solid #E2E8F0}
        .specs{display:flex;gap:12px;margin:14px 0;font-size:12px;color:#334155}
        .specs span{background:#F1F5F9;padding:5px 10px;border-radius:6px;font-family:monospace}
        table{width:100%;border-collapse:collapse;margin-top:16px;font-size:14px}
        td{padding:9px 0;border-bottom:1px solid #E2E8F0} td:last-child{text-align:right;font-family:monospace;font-weight:600}
        .tot td{border-top:2px solid #0F172A;font-size:16px;font-weight:800;padding-top:12px}
        .note{margin-top:22px;font-size:12px;color:#64748B}
      </style></head><body>
      <h1>[Brand Studio] · Stage Quote</h1>
      <div class="sub">${config.title || 'Custom Stage Setup'} ${config.date ? `· ${config.date}` : ''}</div>
      ${img ? `<img src="${img}" alt="Stage Preview" />` : ''}
      <div class="specs">
        <span>LED: ${config.ledW}m × ${config.ledH}m (P${config.pitch})</span>
        <span>Res: ${quote.stats.resW}×${quote.stats.resH}px</span>
        <span>Power: ${quote.stats.kw} kW</span>
        <span>Crew: ${quote.stats.crew}</span>
      </div>
      <table>
        ${quote.lines.map((l) => `<tr><td>${t(l.label, lang)}</td><td>${formatLkr(l.amount, lang)}</td></tr>`).join('')}
        <tr class="tot"><td>${quote.isComplex ? 'Estimated Range (Complex Build)' : 'Estimated Total'}</td><td>${totalDisplay}</td></tr>
      </table>
      <p class="note">Indicative estimate generated via Stage Studio. Final site rigging & availability confirmed by production engineer.</p>
      <script>setTimeout(() => window.print(), 350);</script>
      </body></html>`);
    win.document.close();
  }, [tier, captureCurrentSnapshot, quote, config, lang, onToast, notifyLockedTier]);

  useEffect(() => {
    onRegisterPdfExporter?.(handleExportPdf);
  }, [onRegisterPdfExporter, handleExportPdf]);

  const handleCopyShareLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      onToast(t(UI_COPY.studio.copied, lang));
      setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      onToast(shareUrl);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (uploadedMedia?.url) {
      URL.revokeObjectURL(uploadedMedia.url);
    }

    const url = URL.createObjectURL(file);
    if (file.type.startsWith('video/')) {
      const video = document.createElement('video');
      video.src = url;
      video.muted = true;
      video.loop = true;
      video.playsInline = true;
      video.onloadedmetadata = () => {
        setUploadedMedia({
          url,
          isVideo: true,
          width: video.videoWidth,
          height: video.videoHeight,
          name: file.name,
          element: video,
        });
        video.play().catch(() => {});
        onUpdateConfig({ ledMode: 'custom' });
      };
    } else {
      const img = new Image();
      img.onload = () => {
        setUploadedMedia({
          url,
          isVideo: false,
          width: img.naturalWidth,
          height: img.naturalHeight,
          name: file.name,
          element: img,
        });
        onUpdateConfig({ ledMode: 'custom' });
      };
      img.src = url;
    }
    e.target.value = '';
  };

  const handleSelectCamera = (cam: CameraPreset) => {
    setActiveCam(cam);
    stage3DRef.current?.goToCamera(cam);
  };

  const handleToggleTour = () => {
    if (touring) {
      stage3DRef.current?.stopTour();
    } else {
      stage3DRef.current?.startTour();
    }
  };

  const handleWebGLUnavailable = useCallback(() => {
    setWebglFailed(true);
    setViewMode('2d');
    onToast(
      lang === 'si'
        ? '3D සඳහා WebGL නොමැත — 2D බ්ලූප්‍රින්ට් වෙත මාරු විය'
        : 'WebGL unavailable — switched to automatic 2D Blueprint fallback',
    );
  }, [lang, onToast]);

  const handleTalkToTech = () => {
    const prefix =
      lang === 'si'
        ? 'මට මෙම ස්ටේජ් සෙටප් එක ගැන තාක්ෂණ කණ්ඩායම සමඟ කතා කරන්න අවශ්‍යයි:\n'
        : 'Hi, I would like to discuss this stage setup with a production technician:\n';
    const msg = `${prefix}${formatQuoteSummary(config, quote, lang)}\n${shareUrl}`;
    window.open(buildWhatsAppUrl(msg), '_blank', 'noopener,noreferrer');
  };

  const toggleExtra = (id: ExtraId) => {
    const exists = config.extras.includes(id);
    const next = exists ? config.extras.filter((x) => x !== id) : [...config.extras, id];
    onUpdateConfig({ extras: next });
  };

  const handleStepJump = (nextStep: number) => {
    setStep(nextStep);
    setWizardMode(true);
    rightScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const showSection = (sectionStep: number) => !wizardMode || step === sectionStep;
  const isTier3Locked = tier < 3;

  // Light-Studio Telemetry Popover
  const renderTelemetryPopover = () => (
    <div className="glass-studio w-[min(324px,calc(100vw-2rem))] rounded-2xl p-4">
      <div className="mb-3 flex items-center justify-between">
        <span className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-sky-700">
          <Zap className="h-3.5 w-3.5" />
          Stage Telemetry
        </span>
        <button
          type="button"
          onClick={() => setTelemetryOpen(false)}
          className="rounded-lg p-1 text-slate-400 transition hover:bg-slate-100 hover:text-[#0B101D]"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="grid grid-cols-2 gap-2 text-xs">
        <div className="control-well rounded-xl p-2.5">
          <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            LED Resolution
          </span>
          <span className="tabular-nums-mono mt-0.5 block font-extrabold text-sky-700">
            {quote.stats.resW} × {quote.stats.resH} px
          </span>
        </div>
        <div className="control-well rounded-xl p-2.5">
          <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            0.5m Cabinets
          </span>
          <span className="tabular-nums-mono mt-0.5 block font-extrabold text-[#0B101D]">
            {quote.stats.totalPanels} ({quote.stats.panelsW}×{quote.stats.panelsH})
          </span>
        </div>
        <div className="control-well rounded-xl p-2.5">
          <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            {t(UI_COPY.studio.viewingDist, lang)}
          </span>
          <span className="tabular-nums-mono mt-0.5 block font-extrabold text-[#0B101D]">
            ≥ {quote.stats.minViewDistM.toFixed(1)} m
          </span>
        </div>
        <div className="control-well rounded-xl p-2.5">
          <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            Load & Crew
          </span>
          <span className="tabular-nums-mono mt-0.5 block font-extrabold text-sky-700">
            {quote.stats.kw} kW · {quote.stats.crew} Crew
          </span>
        </div>
      </div>

      {quote.stats.generatorAdvised ? (
        <div className="mt-3 flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 p-2.5 text-[11px] font-medium text-amber-900">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <span>{t(UI_COPY.studio.generatorWarn, lang)}</span>
        </div>
      ) : (
        <div className="mt-3 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-2.5 text-[11px] font-medium text-emerald-800">
          <Check className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
          <span>
            {lang === 'si'
              ? 'සම්මත ශාලා විදුලිය ප්‍රමාණවත් (≤ 10 kW)'
              : 'Standard venue 3-phase / commercial supply sufficient (≤ 10 kW)'}
          </span>
        </div>
      )}
    </div>
  );

  // Light-Studio LED Media Popover
  const renderMediaPopover = () => (
    <div className="glass-studio w-[min(350px,calc(100vw-2rem))] rounded-2xl p-4">
      <div className="mb-3 flex items-center justify-between">
        <span className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-[#0B101D]">
          <Monitor className="h-3.5 w-3.5 text-[#E11D48]" />
          LED Screen Simulator
        </span>
        <button
          type="button"
          onClick={() => setMediaPopoverOpen(false)}
          className="rounded-lg p-1 text-slate-400 transition hover:bg-slate-100 hover:text-[#0B101D]"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <label className="mb-1.5 block text-[11px] font-semibold text-slate-500">
        {lang === 'si' ? 'තිරයේ පෙන්වන නම / ශීර්ෂය' : 'Live Event Title on LED Wall'}
      </label>
      <input
        type="text"
        maxLength={32}
        value={config.title}
        onChange={(e) => onUpdateConfig({ title: e.target.value })}
        placeholder="e.g. Nimal & Kamani"
        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-semibold text-[#0B101D] placeholder-slate-400 outline-none transition focus:border-[#E11D48] focus:ring-4 focus:ring-[#E11D48]/10"
      />

      <div className="mt-3 grid grid-cols-3 gap-1.5">
        {(['eq', 'waves', 'custom'] as LedVisualMode[]).map((mode) => {
          const lockedCustom = mode === 'custom' && tier < 2;
          const active = config.ledMode === mode;
          return (
            <button
              key={mode}
              type="button"
              onClick={() => {
                if (lockedCustom) {
                  notifyLockedTier(2);
                  return;
                }
                if (mode === 'custom') {
                  fileInputRef.current?.click();
                } else {
                  onUpdateConfig({ ledMode: mode });
                }
              }}
              className={`flex items-center justify-center gap-1 rounded-xl px-2 py-2 text-[11px] font-bold transition ${
                active
                  ? 'studio-card-active text-[#0B101D]'
                  : 'studio-card text-slate-600'
              } ${lockedCustom ? 'opacity-50' : ''}`}
            >
              {mode === 'custom' && <Upload className="h-3 w-3 text-[#E11D48]" />}
              <span className="truncate">
                {mode === 'custom' ? 'Upload' : t(LED_VISUAL_MODES[mode], lang)}
              </span>
            </button>
          );
        })}
      </div>

      {uploadedMedia && (
        <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-[11px]">
          <span className="truncate font-medium text-slate-700">{uploadedMedia.name}</span>
          <span className="tabular-nums-mono shrink-0 font-bold text-sky-700">
            {uploadedMedia.width}×{uploadedMedia.height}
          </span>
        </div>
      )}

      {mediaWarning && (
        <div className="mt-2.5 space-y-1.5 rounded-xl border border-amber-300 bg-amber-50 p-2.5 text-[11px] font-medium text-amber-900">
          {mediaWarning.lowRes && (
            <div className="flex items-start gap-1.5">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
              <span>
                Low resolution for this {config.ledW}×{config.ledH}m wall (recommended ≥ {quote.stats.resW}×
                {quote.stats.resH}px).
              </span>
            </div>
          )}
          {mediaWarning.aspectMismatch && (
            <div className="flex items-start gap-1.5">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
              <span>
                Aspect ratio mismatch ({mediaWarning.imageAspect.toFixed(2)}:1 vs wall{' '}
                {mediaWarning.wallAspect.toFixed(2)}:1) — edges are center-cropped.
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );

  // Light-Studio Itemised Breakdown List
  const renderBreakdownLines = () => (
    <div className="space-y-2">
      {quote.lines.map((line) => (
        <div key={line.id} className="flex items-start justify-between gap-3 text-xs">
          <div className="min-w-0">
            <span className="block font-medium text-slate-800">{t(line.label, lang)}</span>
            {line.detail && <span className="text-[10px] text-slate-500">{line.detail}</span>}
          </div>
          <span className="tabular-nums-mono shrink-0 font-bold text-[#0B101D]">
            {formatLkr(line.amount, lang)}
          </span>
        </div>
      ))}

      {quote.isComplex && (
        <div className="mt-2 rounded-xl border border-amber-200 bg-amber-50/80 p-2.5">
          <span className="block text-[10px] font-bold uppercase tracking-[0.14em] text-amber-800">
            Complex Build Factors (Low–High Range)
          </span>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {quote.complexityReasons.map((r) => (
              <span
                key={r.id}
                className="rounded-md border border-amber-200 bg-white px-2 py-0.5 text-[10px] font-medium text-amber-900"
              >
                {t(r.label, lang)}
              </span>
            ))}
          </div>
        </div>
      )}

      <div className="mt-2 flex items-center justify-between border-t border-slate-200 pt-2 text-[11px] text-slate-500">
        <span>{t(PAY_PLAN_OPTIONS[config.pay], lang)}</span>
        <span className="tabular-nums-mono font-bold text-[#0B101D]">
          {config.pay === 'adv'
            ? `Advance ${formatLkr(quote.advanceAmount, lang)}`
            : formatLkr(quote.total, lang)}
        </span>
      </div>
    </div>
  );

  return (
    <div className="relative flex min-h-[calc(100vh-3.5rem)] flex-col bg-[#F4F6FA] lg:h-[calc(100vh-3.5rem)] lg:flex-row lg:overflow-hidden">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*,video/*"
        onChange={handleFileUpload}
        className="hidden"
      />

      {/* =====================================================================
          LEFT / TOP: STAGE CANVAS VIEWPORT WITH FROSTED PEARL GLASS CAPSULES
         ===================================================================== */}
      <div className="sticky top-14 z-20 flex flex-col bg-[#EEF1F6] lg:static lg:z-auto lg:h-full lg:flex-1">
        <div className="relative h-[42vh] min-h-[240px] w-full overflow-hidden border-b border-slate-200 bg-[#0D1320] lg:h-full lg:border-b-0 lg:border-r lg:border-slate-200/90">
          {effectiveView === '2d' ? (
            <Stage2DCanvas
              ref={stage2DRef}
              config={config}
              tier={tier}
              view2DMode={view2DMode}
              uploadedMedia={uploadedMedia}
              showDj={showDj}
            />
          ) : (
            <Suspense
              fallback={
                <div className="flex h-full w-full flex-col items-center justify-center gap-3 bg-[#F4F6FA] text-[11px] font-bold uppercase tracking-[0.22em] text-slate-500">
                  <span className="h-8 w-8 animate-spin rounded-full border-2 border-slate-300 border-t-[#E11D48]" />
                  <span>Loading 3D Stage Studio</span>
                </div>
              }
            >
              <Stage3DCanvas
                ref={stage3DRef}
                config={config}
                tier={tier}
                uploadedMedia={uploadedMedia}
                showDj={showDj}
                onTourStateChange={(isTouring, cap) => {
                  setTouring(isTouring);
                  setTourCaption(cap || '');
                }}
                onWebGLUnavailable={handleWebGLUnavailable}
              />
            </Suspense>
          )}

          {/* Tour Caption Pill */}
          {touring && tourCaption && (
            <div className="glass-capsule pointer-events-none absolute left-1/2 top-4 z-20 -translate-x-1/2 rounded-full px-4 py-1.5 text-xs font-bold tracking-wide text-[#0B101D] lg:top-16">
              {tourCaption}
            </div>
          )}

          {/* DESKTOP TOP-LEFT: SINGLE FROSTED PEARL-GLASS CAPSULE */}
          <div className="pointer-events-none absolute left-4 top-3.5 z-20 hidden max-w-[calc(100%-320px)] lg:flex">
            <div className="glass-capsule pointer-events-auto flex items-center gap-1 whitespace-nowrap rounded-full px-1.5 py-1">
              <button
                type="button"
                onClick={() => setViewMode('2d')}
                className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold transition ${
                  effectiveView === '2d'
                    ? 'bg-[#0B101D] text-white shadow-sm'
                    : 'text-slate-600 hover:text-[#0B101D]'
                }`}
              >
                <Layers className="h-3 w-3" />
                <span>2D</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  if (tier === 1) {
                    notifyLockedTier(2);
                    return;
                  }
                  if (webglFailed) {
                    onToast('WebGL not supported on this browser');
                    return;
                  }
                  setViewMode('3d');
                }}
                className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold transition ${
                  effectiveView === '3d'
                    ? 'bg-[#0B101D] text-white shadow-sm'
                    : tier === 1
                      ? 'text-slate-400'
                      : 'text-slate-600 hover:text-[#0B101D]'
                }`}
              >
                {tier === 1 ? <Lock className="h-2.5 w-2.5" /> : <Box className="h-3 w-3" />}
                <span>3D</span>
              </button>

              <span className="mx-0.5 h-3.5 w-px bg-slate-300/80" />

              {effectiveView === '2d' ? (
                <>
                  {(['front', 'top'] as View2DMode[]).map((sub) => (
                    <button
                      key={sub}
                      type="button"
                      onClick={() => setView2DMode(sub)}
                      className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                        view2DMode === sub
                          ? 'bg-[#E11D48]/12 font-bold text-[#E11D48]'
                          : 'text-slate-600 hover:text-[#0B101D]'
                      }`}
                    >
                      {sub === 'front' ? t(UI_COPY.studio.frontView, lang) : t(UI_COPY.studio.topView, lang)}
                    </button>
                  ))}
                </>
              ) : (
                <>
                  {CAMERA_ORDER.map((cam) => (
                    <button
                      key={cam}
                      type="button"
                      onClick={() => handleSelectCamera(cam)}
                      className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                        activeCam === cam && !touring
                          ? 'bg-[#E11D48]/12 font-bold text-[#E11D48]'
                          : 'text-slate-600 hover:text-[#0B101D]'
                      }`}
                    >
                      {t(UI_COPY.studio.cams[cam], lang)}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={handleToggleTour}
                    className={`flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold transition ${
                      touring
                        ? 'bg-amber-500/15 text-amber-700'
                        : 'text-slate-600 hover:bg-slate-900/5 hover:text-[#0B101D]'
                    }`}
                  >
                    {touring ? <Square className="h-2.5 w-2.5" /> : <Play className="h-2.5 w-2.5 text-[#E11D48]" />}
                    <span>{touring ? t(UI_COPY.studio.stopTour, lang) : 'Tour'}</span>
                  </button>
                </>
              )}

              <span className="mx-0.5 h-3.5 w-px bg-slate-300/80" />

              {/* Stage Ambience Night / Day Toggle */}
              <button
                type="button"
                onClick={() => {
                  if (isTier3Locked) return notifyLockedTier(3);
                  onUpdateConfig({ night: true });
                }}
                title="Evening / Night Stage Lighting"
                className={`flex items-center gap-1 rounded-full px-2 py-1 text-[11px] font-semibold transition ${
                  (isTier3Locked ? true : config.night)
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-500 hover:text-[#0B101D]'
                }`}
              >
                <Moon className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={() => {
                  if (isTier3Locked) return notifyLockedTier(3);
                  onUpdateConfig({ night: false });
                }}
                title="Daylight Venue Preview"
                className={`flex items-center gap-1 rounded-full px-2 py-1 text-[11px] font-semibold transition ${
                  !isTier3Locked && !config.night
                    ? 'bg-amber-400/25 text-amber-800'
                    : isTier3Locked
                      ? 'text-slate-400'
                      : 'text-slate-500 hover:text-[#0B101D]'
                }`}
              >
                {isTier3Locked ? <Lock className="h-2.5 w-2.5" /> : <Sun className="h-3 w-3" />}
              </button>
            </div>
          </div>

          {/* DESKTOP TOP-RIGHT COMPACT TELEMETRY CAPSULE */}
          <div className="absolute right-4 top-3.5 z-20 hidden lg:block">
            <button
              type="button"
              onClick={() => {
                setTelemetryOpen((v) => !v);
                setMediaPopoverOpen(false);
                setSoundPopoverOpen(false);
              }}
              className="glass-capsule tabular-nums-mono flex items-center gap-2 rounded-full px-3.5 py-1.5 text-[11px] font-bold text-[#0B101D] transition hover:bg-white"
            >
              <span className="text-sky-700">
                {config.ledW > 0 ? `${config.ledW.toFixed(1)}m × ${config.ledH.toFixed(1)}m` : 'No LED'}
              </span>
              <span className="text-slate-300">·</span>
              <span>P{config.pitch}</span>
              <span className="text-slate-300">·</span>
              <span className="text-sky-700">{quote.stats.kw} kW</span>
              <span className="text-slate-300">·</span>
              <span>{quote.stats.crew} Crew</span>
              {quote.stats.generatorAdvised ? (
                <AlertTriangle className="h-3.5 w-3.5 text-amber-500" />
              ) : (
                <Info className="h-3.5 w-3.5 text-slate-400" />
              )}
            </button>

            {isDesktop && telemetryOpen && <div className="mt-2 flex justify-end">{renderTelemetryPopover()}</div>}
          </div>

          {/* DESKTOP BOTTOM-CENTER UNIFIED PEARL-GLASS DOCK */}
          <div className="absolute bottom-5 left-1/2 z-20 hidden -translate-x-1/2 flex-col items-center gap-2.5 lg:flex">
            {isDesktop && mediaPopoverOpen && renderMediaPopover()}
            {isDesktop && soundPopoverOpen && tier >= 3 && (
              <SoundFxPopover
                lang={lang}
                soundRig={config.sound}
                playing={audioPlaying}
                track={audioTrack}
                volume={audioVolume}
                onTogglePlay={handleToggleAudio}
                onSelectTrack={handleSelectTrack}
                onVolumeChange={(v) => {
                  setAudioVolume(v);
                  stageSoundEngine.setVolume(v);
                }}
                onTriggerSfx={handleTriggerSfx}
                onClose={() => setSoundPopoverOpen(false)}
              />
            )}

            <div className="glass-capsule flex items-center gap-0.5 whitespace-nowrap rounded-2xl p-1.5">
              <button
                type="button"
                onClick={() => void handleToggleAudio()}
                className={`group flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-1.5 text-[11px] font-bold transition-all duration-150 hover:-translate-y-0.5 ${
                  audioPlaying
                    ? 'bg-emerald-50 text-emerald-800'
                    : tier < 3
                      ? 'text-slate-400 hover:bg-slate-900/[0.04]'
                      : 'text-slate-700 hover:bg-slate-900/[0.06] hover:text-[#0B101D]'
                }`}
              >
                {tier < 3 ? (
                  <Lock className="h-3 w-3 shrink-0 text-slate-400" />
                ) : audioPlaying ? (
                  <span className="relative flex h-2.5 w-2.5 items-center justify-center">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-500 opacity-75" />
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
                  </span>
                ) : (
                  <Volume2 className="h-3.5 w-3.5 shrink-0 text-[#E11D48]" />
                )}
                <span>{audioPlaying ? 'Sound On' : 'Play Sound'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (tier < 3) {
                    notifyLockedTier(
                      3,
                      lang === 'si'
                        ? 'ලයිව් සවුන්ඩ් සහ FX Tier 3 (Pro 3D) හි ලබාගත හැක'
                        : 'Switch to Tier 3 (Pro 3D) to unlock Live Sound & FX',
                    );
                    return;
                  }
                  setSoundPopoverOpen((v) => !v);
                  setMediaPopoverOpen(false);
                  setTelemetryOpen(false);
                }}
                className={`flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-1.5 text-[11px] font-semibold transition-all duration-150 hover:-translate-y-0.5 ${
                  soundPopoverOpen
                    ? 'bg-slate-900 text-white'
                    : tier < 3
                      ? 'text-slate-400 hover:bg-slate-900/[0.04]'
                      : 'text-slate-700 hover:bg-slate-900/[0.06] hover:text-[#0B101D]'
                }`}
              >
                <Music2 className="h-3.5 w-3.5 shrink-0" />
                <span>FX Deck</span>
              </button>

              <span className="mx-1 h-4 w-px shrink-0 bg-slate-300/80" />

              <button
                type="button"
                onClick={() => {
                  setMediaPopoverOpen((v) => !v);
                  setSoundPopoverOpen(false);
                  setTelemetryOpen(false);
                }}
                className={`flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-1.5 text-[11px] font-semibold transition-all duration-150 hover:-translate-y-0.5 ${
                  mediaPopoverOpen
                    ? 'bg-[#E11D48] text-white'
                    : 'text-slate-700 hover:bg-slate-900/[0.06] hover:text-[#0B101D]'
                }`}
              >
                <Monitor className="h-3.5 w-3.5 shrink-0" />
                <span>{t(UI_COPY.studio.ledMedia, lang)}</span>
                {mediaWarning && <AlertTriangle className="h-3 w-3 shrink-0 text-amber-500" />}
              </button>

              <button
                type="button"
                onClick={handleDownloadSnapshot}
                className={`flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-1.5 text-[11px] font-semibold transition-all duration-150 hover:-translate-y-0.5 ${
                  tier < 2
                    ? 'text-slate-400 hover:bg-slate-900/[0.04]'
                    : 'text-slate-700 hover:bg-slate-900/[0.06] hover:text-[#0B101D]'
                }`}
              >
                {tier < 2 ? (
                  <Lock className="h-3 w-3 shrink-0 text-slate-400" />
                ) : (
                  <Download className="h-3.5 w-3.5 shrink-0" />
                )}
                <span>Snapshot</span>
              </button>

              <button
                type="button"
                onClick={handleExportPdf}
                className={`flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-1.5 text-[11px] font-semibold transition-all duration-150 hover:-translate-y-0.5 ${
                  tier < 3
                    ? 'text-slate-400 hover:bg-slate-900/[0.04]'
                    : 'text-slate-700 hover:bg-slate-900/[0.06] hover:text-[#0B101D]'
                }`}
              >
                {tier < 3 ? (
                  <Lock className="h-3 w-3 shrink-0 text-slate-400" />
                ) : (
                  <FileText className="h-3.5 w-3.5 shrink-0" />
                )}
                <span>PDF</span>
              </button>

              <span className="mx-1 h-4 w-px shrink-0 bg-slate-300/80" />

              <button
                type="button"
                onClick={handleCopyShareLink}
                className="flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-1.5 text-[11px] font-semibold text-slate-700 transition-all duration-150 hover:-translate-y-0.5 hover:bg-slate-900/[0.06] hover:text-[#0B101D]"
              >
                {copiedLink ? (
                  <Check className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                ) : (
                  <Link2 className="h-3.5 w-3.5 shrink-0 text-sky-600" />
                )}
                <span>{copiedLink ? t(UI_COPY.studio.copied, lang) : 'Share'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* MOBILE SLIM LIGHT-MODE ACTION RAIL */}
        <div className="relative border-b border-slate-200 bg-white lg:hidden">
          <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto px-3 py-2">
            <button
              type="button"
              onClick={() => {
                if (effectiveView === '2d') {
                  setView2DMode((m) => (m === 'front' ? 'top' : 'front'));
                } else {
                  setMobileCamBarOpen((v) => !v);
                  setMediaPopoverOpen(false);
                  setTelemetryOpen(false);
                  setSoundPopoverOpen(false);
                }
              }}
              className={`flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-bold ${
                mobileCamBarOpen
                  ? 'border-[#E11D48] bg-rose-50 text-[#E11D48]'
                  : 'border-slate-200 bg-slate-50 text-slate-700'
              }`}
            >
              <Camera className="h-3 w-3 text-sky-600" />
              <span>
                {effectiveView === '2d'
                  ? view2DMode === 'front'
                    ? 'Front'
                    : 'Top'
                  : t(UI_COPY.studio.cams[activeCam], lang)}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (tier === 1) return notifyLockedTier(2);
                if (webglFailed) return onToast('WebGL unavailable');
                setViewMode((v) => (v === '3d' ? '2d' : '3d'));
              }}
              className="flex shrink-0 items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-[11px] font-bold text-slate-700"
            >
              {tier === 1 ? <Lock className="h-3 w-3 text-slate-400" /> : <Box className="h-3 w-3 text-[#E11D48]" />}
              <span>{effectiveView === '3d' ? '3D · 2D' : '2D · 3D'}</span>
            </button>

            <button
              type="button"
              onClick={() => void handleToggleAudio()}
              className={`flex shrink-0 touch-manipulation items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-bold active:scale-95 ${
                audioPlaying
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                  : tier < 3
                    ? 'border-slate-200 bg-slate-50 text-slate-400'
                    : 'border-rose-200 bg-rose-50/70 text-[#0B101D]'
              }`}
            >
              {tier < 3 ? (
                <Lock className="h-3 w-3" />
              ) : audioPlaying ? (
                <span className="relative flex h-2 w-2 items-center justify-center">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-500 opacity-75" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
                </span>
              ) : (
                <Volume2 className="h-3 w-3 text-[#E11D48]" />
              )}
              <span>{audioPlaying ? 'Sound On' : 'Play Sound'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (tier < 3) {
                  notifyLockedTier(3);
                  return;
                }
                const nextOpen = !soundPopoverOpen;
                setSoundPopoverOpen(nextOpen);
                setMediaPopoverOpen(false);
                setTelemetryOpen(false);
                setMobileCamBarOpen(false);
                if (nextOpen && !audioPlaying) {
                  void startAudioWithProfile(audioTrack, false);
                }
              }}
              className={`flex shrink-0 touch-manipulation items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-bold active:scale-95 ${
                soundPopoverOpen
                  ? 'border-slate-900 bg-[#0B101D] text-white'
                  : tier < 3
                    ? 'border-slate-200 bg-slate-50 text-slate-400'
                    : 'border-slate-200 bg-slate-50 text-slate-700'
              }`}
            >
              {tier < 3 ? (
                <Lock className="h-3 w-3" />
              ) : (
                <Music2 className={`h-3 w-3 ${soundPopoverOpen ? 'text-rose-400' : 'text-[#E11D48]'}`} />
              )}
              <span>Sound FX</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setMediaPopoverOpen((v) => !v);
                setSoundPopoverOpen(false);
                setTelemetryOpen(false);
                setMobileCamBarOpen(false);
              }}
              className={`flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-bold ${
                mediaPopoverOpen
                  ? 'border-[#E11D48] bg-rose-50 text-[#E11D48]'
                  : 'border-slate-200 bg-slate-50 text-slate-700'
              }`}
            >
              <Monitor className="h-3 w-3 text-slate-500" />
              <span>{t(UI_COPY.studio.ledMedia, lang)}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setTelemetryOpen((v) => !v);
                setMediaPopoverOpen(false);
                setMobileCamBarOpen(false);
                setSoundPopoverOpen(false);
              }}
              className={`tabular-nums-mono flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-bold ${
                telemetryOpen
                  ? 'border-sky-400 bg-sky-50 text-sky-800'
                  : 'border-sky-200 bg-sky-50/70 text-sky-700'
              }`}
            >
              <Zap className="h-3 w-3" />
              <span>
                {quote.stats.kw}kW · {quote.stats.crew}C
              </span>
            </button>

            <button
              type="button"
              onClick={handleCopyShareLink}
              className="flex shrink-0 items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-[11px] font-bold text-slate-700"
            >
              <Link2 className="h-3 w-3 text-sky-600" />
              <span>{copiedLink ? '✓' : 'Share'}</span>
            </button>
          </div>

          {mobileCamBarOpen && effectiveView === '3d' && (
            <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto border-t border-slate-100 bg-slate-50 px-3 py-2">
              {CAMERA_ORDER.map((cam) => (
                <button
                  key={cam}
                  type="button"
                  onClick={() => {
                    handleSelectCamera(cam);
                    setMobileCamBarOpen(false);
                  }}
                  className={`shrink-0 rounded-full px-3 py-1 text-xs font-bold ${
                    activeCam === cam ? 'bg-[#0B101D] text-white' : 'border border-slate-200 bg-white text-slate-700'
                  }`}
                >
                  {t(UI_COPY.studio.cams[cam], lang)}
                </button>
              ))}
              <button
                type="button"
                onClick={handleToggleTour}
                className="shrink-0 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-bold text-amber-800"
              >
                {touring ? 'Stop' : '▶ Tour'}
              </button>
            </div>
          )}

          {!isDesktop && soundPopoverOpen && tier >= 3 && (
            <div className="flex max-h-[calc(100dvh-42vh-9.5rem)] items-start justify-center overflow-y-auto overscroll-contain border-t border-slate-200 bg-slate-50 p-3 pb-5">
              <SoundFxPopover
                lang={lang}
                soundRig={config.sound}
                playing={audioPlaying}
                track={audioTrack}
                volume={audioVolume}
                onTogglePlay={handleToggleAudio}
                onSelectTrack={handleSelectTrack}
                onVolumeChange={(v) => {
                  setAudioVolume(v);
                  stageSoundEngine.setVolume(v);
                }}
                onTriggerSfx={handleTriggerSfx}
                onClose={() => setSoundPopoverOpen(false)}
              />
            </div>
          )}

          {!isDesktop && mediaPopoverOpen && (
            <div className="flex max-h-[calc(100dvh-42vh-9.5rem)] items-start justify-center overflow-y-auto overscroll-contain border-t border-slate-200 bg-slate-50 p-3 pb-5">
              {renderMediaPopover()}
            </div>
          )}

          {!isDesktop && telemetryOpen && (
            <div className="flex max-h-[calc(100dvh-42vh-9.5rem)] items-start justify-center overflow-y-auto overscroll-contain border-t border-slate-200 bg-slate-50 p-3 pb-5">
              {renderTelemetryPopover()}
            </div>
          )}
        </div>
      </div>

      {/* =====================================================================
          RIGHT / BOTTOM: STAGE CONTROL STUDIO (Apple/Porsche Light Studio Dock)
         ===================================================================== */}
      <aside className="flex w-full flex-col bg-white pb-24 lg:h-full lg:w-[412px] lg:shrink-0 lg:pb-0">
        {/* Top Studio Mode Header + Minimal 5-Step Segmented Bar */}
        <div className="border-b border-slate-200/80 bg-[#FAFBFD] px-5 pb-3.5 pt-4">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="truncate font-heading text-[15px] font-extrabold tracking-tight text-[#0B101D]">
                  {lang === 'si' ? 'ස්ටේජ් ස්ටුඩියෝ' : 'Stage Control Studio'}
                </h1>
                <span
                  className={`shrink-0 rounded-full border px-2 py-0.5 text-[9.5px] font-extrabold uppercase tracking-wider ${
                    tier === 3
                      ? 'border-amber-300 bg-amber-50 text-amber-800'
                      : tier === 2
                        ? 'border-rose-200 bg-rose-50 text-[#E11D48]'
                        : 'border-sky-200 bg-sky-50 text-sky-700'
                  }`}
                >
                  Tier {tier}
                </span>
              </div>
              <p className="mt-0.5 truncate text-[11px] font-medium text-slate-500">
                {t(UI_COPY.tierDescriptions[tier], lang)}
              </p>
            </div>

            <button
              type="button"
              onClick={() => setWizardMode((v) => !v)}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-bold text-slate-700 shadow-sm transition hover:border-slate-300 hover:bg-slate-50"
            >
              <SlidersHorizontal className="h-3 w-3 text-[#E11D48]" />
              <span>{wizardMode ? t(UI_COPY.studio.allOptionsMode, lang) : t(UI_COPY.studio.wizardMode, lang)}</span>
            </button>
          </div>

          {/* Minimal 5-Step Horizontal Segmented Bar with Elevated White Pill */}
          {wizardMode && (
            <div className="mt-3.5">
              <div className="relative grid grid-cols-5 rounded-xl border border-slate-200/90 bg-[#EEF1F6] p-1">
                <div
                  className="pointer-events-none absolute bottom-1 left-1 top-1 w-[calc((100%-8px)/5)] rounded-lg border border-slate-200/80 bg-white shadow-sm transition-transform duration-300 ease-out"
                  style={{ transform: `translateX(${(step - 1) * 100}%)` }}
                />

                {STEP_SHORT_LABELS.map((lbl, idx) => {
                  const num = idx + 1;
                  const active = step === num;
                  const done = step > num;
                  return (
                    <button
                      key={num}
                      type="button"
                      onClick={() => handleStepJump(num)}
                      title={t(UI_COPY.studio.steps[idx], lang)}
                      className={`relative z-10 flex items-center justify-center gap-1 rounded-lg py-1.5 text-[11px] font-bold transition-colors ${
                        active
                          ? 'text-[#0B101D]'
                          : done
                            ? 'text-slate-700 hover:text-[#0B101D]'
                            : 'text-slate-400 hover:text-slate-700'
                      }`}
                    >
                      {done && <Check className="h-2.5 w-2.5 shrink-0 text-emerald-600 stroke-[3]" />}
                      <span className="truncate">{t(lbl, lang)}</span>
                    </button>
                  );
                })}
              </div>

              <div className="mt-2.5 flex items-center justify-between text-[11px]">
                <span className="font-bold text-[#0B101D]">
                  <span className="tabular-nums-mono mr-1.5 text-[10px] font-extrabold text-[#E11D48]">
                    0{step}/05
                  </span>
                  {t(UI_COPY.studio.steps[step - 1], lang)}
                </span>
                <div className="h-[3.5px] w-20 overflow-hidden rounded-full bg-slate-200">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#E11D48] to-[#FF4D6A] transition-all duration-300 ease-out"
                    style={{ width: `${(step / 5) * 100}%` }}
                  />
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Independent Scrollable Control Body */}
        <div ref={rightScrollRef} className="flex-1 overflow-y-auto px-5 py-5">
          <div key={wizardMode ? `step-${step}` : 'all-options'} className="animate-step-in space-y-6">
            {/* ---------------- STEP 1: EVENT PLAN & INDOOR/OUTDOOR VENUE ---------------- */}
            {showSection(1) && (
              <div className="space-y-5">
                {/* 4 Signature Event Preset Plans */}
                <div>
                  <span className="mb-2.5 block text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">
                    {lang === 'si' ? 'පැකේජ් සැලැස්ම තෝරන්න (4 Plans)' : 'Select Event Plan (4 Signature Designs)'}
                  </span>
                  <div className="grid grid-cols-2 gap-2.5">
                    {CURATED_PACKAGES.map((pkg) => {
                      const active = config.presetId === pkg.id;
                      const meta = PLAN_STYLE_META[pkg.id];
                      return (
                        <button
                          key={pkg.id}
                          type="button"
                          onClick={() => {
                            onReplaceConfig({
                              ...EVENT_PRESETS[pkg.id],
                              date: config.date,
                              days: config.days,
                              zone: config.zone,
                              pay: config.pay,
                            });
                            const presetTrack: Record<typeof pkg.id, SoundTrackId> = {
                              Wedding: 'wedding',
                              Corporate: 'corporate',
                              DJNight: 'baila',
                              Concert: 'club',
                            };
                            setAudioTrack(presetTrack[pkg.id]);
                            stageSoundEngine.setTrack(presetTrack[pkg.id]);
                            stage3DRef.current?.goToCamera('front');
                          }}
                          className={`rounded-2xl p-3.5 text-left ${
                            active ? 'studio-card-active' : 'studio-card'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span className="flex items-center gap-1.5 text-xs font-extrabold leading-snug text-[#0B101D]">
                              <span
                                className="h-2.5 w-2.5 shrink-0 rounded-full"
                                style={{ backgroundColor: meta.swatch }}
                              />
                              {t(pkg.name, lang)}
                            </span>
                            <CornerCheck active={active} />
                          </div>
                          <span className="mt-1.5 block text-[10px] font-semibold text-slate-500">
                            {t(meta.envLabel, lang)}
                          </span>
                          <span className="mt-0.5 block text-[10px] text-slate-400">{pkg.idealGuests}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Indoor / Outdoor Venue Environment */}
                <div>
                  <div className="mb-2.5 flex items-center justify-between">
                    <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">
                      {lang === 'si' ? 'ගෘහස්ථ / එළිමහන් ස්ථානය' : 'Indoor / Outdoor Venue Preview'}
                    </span>
                    {isTier3Locked && (
                      <button
                        type="button"
                        onClick={() => onTierChange?.(3)}
                        className="rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-amber-800 transition hover:bg-amber-100"
                      >
                        Unlock · Tier 3
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {(['hall', 'hotel', 'outdoor'] as VenueId[]).map((v) => {
                      const active = config.venue === v;
                      return (
                        <button
                          key={v}
                          type="button"
                          onClick={() => {
                            if (isTier3Locked) return notifyLockedTier(3);
                            onUpdateConfig({ venue: v });
                          }}
                          className={`flex flex-col justify-between rounded-xl px-3 py-2.5 text-left transition ${
                            active
                              ? 'border-2 border-amber-500 bg-amber-50/70 text-[#0B101D] shadow-sm'
                              : 'studio-card text-slate-600'
                          } ${isTier3Locked && !active ? 'opacity-65' : ''}`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="truncate text-[11px] font-bold text-[#0B101D]">
                              {t(VENUE_OPTIONS[v].label, lang)}
                            </span>
                            <CornerCheck active={active} gold />
                          </div>
                          <span className="mt-0.5 text-[9.5px] font-medium text-slate-500">
                            {v === 'outdoor' ? 'Outdoor' : 'Indoor'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Guest Count Crowd Preview */}
                <div className="control-well rounded-2xl p-4">
                  <div className="mb-3 flex items-center justify-between">
                    <span className="text-xs font-bold text-[#0B101D]">
                      {lang === 'si' ? 'අමුත්තන් ප්‍රමාණය' : 'Audience Crowd Scale'}
                    </span>
                    <span className="tabular-nums-mono rounded-md border border-slate-200 bg-white px-2.5 py-0.5 text-[11px] font-bold text-sky-700 shadow-sm">
                      {config.crowd} {lang === 'si' ? 'දෙනා' : 'Guests'}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={180}
                    step={10}
                    value={config.crowd}
                    onChange={(e) => onUpdateConfig({ crowd: Number(e.target.value) })}
                    className="studio-slider"
                    style={sliderTrackStyle(config.crowd, 0, 180)}
                  />
                </div>

                {/* Stage Deck Width */}
                <div className="control-well rounded-2xl p-4">
                  <div className="mb-3 flex items-center justify-between">
                    <span className="text-xs font-bold text-[#0B101D]">
                      {lang === 'si' ? 'ස්ටේජ් පළල' : 'Stage Platform Width'}
                    </span>
                    <span className="tabular-nums-mono rounded-md border border-slate-200 bg-white px-2.5 py-0.5 text-[11px] font-bold text-sky-700 shadow-sm">
                      {config.stW.toFixed(1)} m
                    </span>
                  </div>
                  <input
                    type="range"
                    min={4}
                    max={14}
                    step={1}
                    value={config.stW}
                    onChange={(e) => onUpdateConfig({ stW: Number(e.target.value) })}
                    className="studio-slider"
                    style={sliderTrackStyle(config.stW, 4, 14)}
                  />
                </div>

                {/* Customizable Front Dance Floor */}
                <div className="control-well space-y-3.5 rounded-2xl p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="text-xs font-bold text-[#0B101D]">
                        {lang === 'si' ? 'ඉදිරිපස ඩාන්ස් ෆ්ලෝර්' : 'Front Dance Floor'}
                      </span>
                      <p className="text-[10px] font-medium text-slate-500">
                        {lang === 'si'
                          ? 'වර්ගය, ප්‍රමාණය සහ වර්ණය වෙනස් කරන්න'
                          : 'Customize surface finish, size & glow'}
                      </p>
                    </div>
                    <span className="tabular-nums-mono rounded-md border border-slate-200 bg-white px-2.5 py-0.5 text-[11px] font-bold text-sky-700 shadow-sm">
                      {config.dfStyle === 'none'
                        ? lang === 'si'
                          ? 'නැත'
                          : 'Off'
                        : `${config.dfW}×${config.dfD}m`}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-5 lg:grid-cols-3">
                    {(['starlight', 'led', 'checkered', 'wood', 'none'] as DanceFloorStyle[]).map(
                      (styleId) => {
                        const opt = DANCE_FLOOR_OPTIONS[styleId];
                        const active = config.dfStyle === styleId;
                        return (
                          <button
                            key={styleId}
                            type="button"
                            onClick={() => onUpdateConfig({ dfStyle: styleId })}
                            className={`flex items-center justify-between gap-1 rounded-xl px-2.5 py-2 text-left transition ${
                              active
                                ? 'border-2 border-[#E11D48] bg-rose-50/70 text-[#0B101D] shadow-sm'
                                : 'studio-card text-slate-600'
                            }`}
                          >
                            <span className="flex min-w-0 items-center gap-1.5">
                              <span
                                className="h-2.5 w-2.5 shrink-0 rounded-full border border-slate-300/80"
                                style={{ backgroundColor: opt.swatch }}
                              />
                              <span className="truncate text-[10.5px] font-bold">
                                {t(opt.shortLabel, lang)}
                              </span>
                            </span>
                            <CornerCheck active={active} />
                          </button>
                        );
                      },
                    )}
                  </div>

                  {config.dfStyle !== 'none' && (
                    <div className="space-y-3 border-t border-slate-200/70 pt-3">
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <div className="mb-1.5 flex items-center justify-between text-[11px]">
                            <span className="font-semibold text-slate-600">
                              {lang === 'si' ? 'පළල' : 'Width'}
                            </span>
                            <span className="tabular-nums-mono font-bold text-[#0B101D]">
                              {config.dfW.toFixed(0)} m
                            </span>
                          </div>
                          <input
                            type="range"
                            min={4}
                            max={12}
                            step={1}
                            value={config.dfW}
                            onChange={(e) => onUpdateConfig({ dfW: Number(e.target.value) })}
                            className="studio-slider"
                            style={sliderTrackStyle(config.dfW, 4, 12)}
                          />
                        </div>
                        <div>
                          <div className="mb-1.5 flex items-center justify-between text-[11px]">
                            <span className="font-semibold text-slate-600">
                              {lang === 'si' ? 'ගැඹුර' : 'Depth'}
                            </span>
                            <span className="tabular-nums-mono font-bold text-[#0B101D]">
                              {config.dfD.toFixed(1)} m
                            </span>
                          </div>
                          <input
                            type="range"
                            min={3}
                            max={7}
                            step={0.5}
                            value={config.dfD}
                            onChange={(e) => onUpdateConfig({ dfD: Number(e.target.value) })}
                            className="studio-slider"
                            style={sliderTrackStyle(config.dfD, 3, 7)}
                          />
                        </div>
                      </div>

                      <div>
                        <div className="mb-1.5 flex items-center justify-between text-[10.5px]">
                          <span className="font-semibold text-slate-600">
                            {lang === 'si' ? 'ඩාන්ස් ෆ්ලෝර් වර්ණය / LED තීරුව' : 'Floor Trim & Glow Color'}
                          </span>
                          <span className="tabular-nums-mono text-[10px] font-bold text-slate-400">
                            {(config.dfW * config.dfD).toFixed(1)} m²
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          {DANCE_FLOOR_COLORS.map((sw) => {
                            const active = config.dfColor.toLowerCase() === sw.hex.toLowerCase();
                            return (
                              <button
                                key={sw.hex}
                                type="button"
                                title={sw.name}
                                onClick={() => onUpdateConfig({ dfColor: sw.hex })}
                                className={`h-6 w-6 rounded-full border transition ${
                                  active
                                    ? 'scale-110 border-[#E11D48] ring-2 ring-[#E11D48]/30'
                                    : 'border-slate-300 hover:scale-105'
                                }`}
                                style={{ backgroundColor: sw.hex }}
                              />
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* ---------------- STEP 2: STAGE & LED WALL ---------------- */}
            {showSection(2) && (
              <div className="space-y-5">
                <div className="control-well space-y-4 rounded-2xl p-4">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-500">
                      {lang === 'si' ? 'LED වෝල් ප්‍රමාණය (0.5m පැනල්)' : 'Modular LED Wall (0.5m Panels)'}
                    </span>
                    <span className="tabular-nums-mono rounded-md border border-sky-200 bg-sky-50 px-2 py-0.5 text-[10.5px] font-bold text-sky-700">
                      {quote.stats.areaSqm} m²
                    </span>
                  </div>

                  <div>
                    <div className="mb-2 flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-600">
                        {lang === 'si' ? 'පළල (Width)' : 'Width'}
                      </span>
                      <span className="tabular-nums-mono rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-bold text-[#0B101D] shadow-sm">
                        {config.ledW === 0
                          ? 'None'
                          : `${config.ledW.toFixed(1)} m · ${quote.stats.panelsW}p`}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={12}
                      step={0.5}
                      value={config.ledW}
                      onChange={(e) =>
                        onUpdateConfig({ ledW: snapLedDimension(Number(e.target.value), 0, 12) })
                      }
                      className="studio-slider"
                      style={sliderTrackStyle(config.ledW, 0, 12)}
                    />
                  </div>

                  {config.ledW > 0 && (
                    <div>
                      <div className="mb-2 flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-600">
                          {lang === 'si' ? 'උස (Height)' : 'Height'}
                        </span>
                        <span className="tabular-nums-mono rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-bold text-[#0B101D] shadow-sm">
                          {config.ledH.toFixed(1)} m · {quote.stats.panelsH}p
                        </span>
                      </div>
                      <input
                        type="range"
                        min={2}
                        max={5}
                        step={0.5}
                        value={config.ledH}
                        onChange={(e) =>
                          onUpdateConfig({ ledH: snapLedDimension(Number(e.target.value), 2, 5) })
                        }
                        className="studio-slider"
                        style={sliderTrackStyle(config.ledH, 2, 5)}
                      />
                    </div>
                  )}
                </div>

                {config.ledW > 0 && (
                  <div>
                    <div className="mb-2.5 flex items-center justify-between">
                      <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">
                        {lang === 'si' ? 'පික්සල් පිච්' : 'Pixel Pitch'}
                      </span>
                      <span className="tabular-nums-mono text-[10.5px] font-bold text-sky-700">
                        {quote.stats.resW}×{quote.stats.resH} px
                      </span>
                    </div>
                    <div className="space-y-2">
                      {(['2.9', '3.9', '5.0'] as LedPitch[]).map((pitch) => {
                        const opt = LED_PITCH_OPTIONS[pitch];
                        const active = config.pitch === pitch;
                        return (
                          <button
                            key={pitch}
                            type="button"
                            onClick={() => onUpdateConfig({ pitch })}
                            className={`flex w-full items-center justify-between gap-3 rounded-2xl p-3.5 text-left ${
                              active ? 'studio-card-active' : 'studio-card'
                            }`}
                          >
                            <div className="min-w-0">
                              <span className="block text-xs font-bold text-[#0B101D]">
                                {t(opt.label, lang)}
                              </span>
                              <span className="mt-0.5 block text-[11px] text-slate-500">
                                {t(opt.note, lang)}
                              </span>
                            </div>
                            <div className="flex shrink-0 items-center gap-2">
                              <span className="tabular-nums-mono rounded-md border border-sky-200 bg-sky-50 px-2 py-0.5 text-[10px] font-bold text-sky-700">
                                ≥{opt.minViewDistM}m
                              </span>
                              <CornerCheck active={active} />
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {config.ledW > 0 && (
                  <div className="control-well rounded-2xl p-4">
                    <span className="mb-2.5 block text-[10px] font-bold uppercase tracking-[0.16em] text-slate-500">
                      {lang === 'si' ? 'තිරයේ පෙන්වන්නේ' : 'Screen Content Simulator'}
                    </span>
                    <input
                      type="text"
                      maxLength={32}
                      value={config.title}
                      onChange={(e) => onUpdateConfig({ title: e.target.value })}
                      placeholder={lang === 'si' ? 'ඉවෙන්ට් නම, උදා: Nimal & Kamani' : 'Event title e.g. Nimal & Kamani'}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-[#0B101D] placeholder-slate-400 outline-none transition focus:border-[#E11D48] focus:ring-4 focus:ring-[#E11D48]/10"
                    />
                    <div className="mt-2.5 grid grid-cols-3 gap-1.5">
                      {(['eq', 'waves', 'custom'] as LedVisualMode[]).map((m) => {
                        const locked = m === 'custom' && tier < 2;
                        const active = config.ledMode === m;
                        return (
                          <button
                            key={m}
                            type="button"
                            onClick={() => {
                              if (locked) return notifyLockedTier(2);
                              if (m === 'custom') fileInputRef.current?.click();
                              else onUpdateConfig({ ledMode: m });
                            }}
                            className={`flex items-center justify-center gap-1 rounded-xl px-2 py-2 text-[11px] font-bold transition ${
                              active ? 'studio-card-active text-[#0B101D]' : 'studio-card text-slate-600'
                            } ${locked ? 'opacity-50' : ''}`}
                          >
                            {m === 'custom' && <Upload className="h-3 w-3 text-[#E11D48]" />}
                            <span className="truncate">
                              {m === 'custom'
                                ? lang === 'si'
                                  ? 'අප්ලෝඩ්'
                                  : 'Upload'
                                : t(LED_VISUAL_MODES[m], lang)}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ---------------- STEP 3: SOUND & DJ BOOTH ---------------- */}
            {showSection(3) && (
              <div className="space-y-5">
                <div>
                  <span className="mb-2.5 block text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">
                    {lang === 'si' ? 'DJ බූත්' : 'DJ Console & Booth'}
                  </span>
                  <div className="space-y-2">
                    {(['none', 'std', 'pro'] as BoothId[]).map((id) => {
                      const opt = BOOTH_OPTIONS[id];
                      const active = config.booth === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => onUpdateConfig({ booth: id })}
                          className={`flex w-full items-center justify-between gap-3 rounded-2xl p-3.5 text-left ${
                            active ? 'studio-card-active' : 'studio-card'
                          }`}
                        >
                          <div className="min-w-0">
                            <span className="flex items-center gap-1.5 text-xs font-bold text-[#0B101D]">
                              {t(opt.label, lang)}
                              {id === 'pro' && (
                                <span className="rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-[9px] font-bold uppercase text-amber-800">
                                  LED Facade
                                </span>
                              )}
                            </span>
                            <span className="mt-0.5 block text-[11px] text-slate-500">
                              {t(opt.desc, lang)}
                            </span>
                          </div>
                          <div className="flex shrink-0 items-center gap-2">
                            <span className="tabular-nums-mono text-xs font-bold text-[#0B101D]">
                              {opt.priceLkr === 0 ? '—' : formatLkr(opt.priceLkr, lang)}
                            </span>
                            <CornerCheck active={active} />
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {config.booth !== 'none' && (
                    <div className="mt-2.5 space-y-2.5">
                      <div className="control-well rounded-xl p-3">
                        <div className="mb-2 flex items-center justify-between">
                          <span className="text-[10.5px] font-bold text-[#0B101D]">
                            {lang === 'si' ? 'DJ ඉදිරිපස LED රටාව' : 'DJ Front LED Matrix'}
                          </span>
                          <span className="rounded-full bg-rose-50 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-[#E11D48]">
                            3-Panel LED
                          </span>
                        </div>
                        <div className="grid grid-cols-2 gap-1.5">
                          {(['chevron', 'rgb', 'eq', 'sync'] as BoothLedPattern[]).map((patId) => {
                            const pat = BOOTH_LED_PATTERNS[patId];
                            const active = config.boothLed === patId;
                            return (
                              <button
                                key={patId}
                                type="button"
                                onClick={() => onUpdateConfig({ boothLed: patId })}
                                className={`flex items-center justify-between gap-1.5 rounded-lg px-2.5 py-1.5 text-left transition ${
                                  active
                                    ? 'border-2 border-[#E11D48] bg-rose-50/70 text-[#0B101D] shadow-sm'
                                    : 'studio-card text-slate-600'
                                }`}
                              >
                                <span className="flex min-w-0 items-center gap-1.5">
                                  <span
                                    className="h-2.5 w-2.5 shrink-0 rounded-full border border-slate-300"
                                    style={{ backgroundColor: pat.swatch }}
                                  />
                                  <span className="truncate text-[10px] font-bold">
                                    {t(pat.label, lang)}
                                  </span>
                                </span>
                                <CornerCheck active={active} />
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => setShowDj((v) => !v)}
                        className="control-well flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-left transition hover:border-slate-300"
                      >
                        <span className="flex items-center gap-2 text-xs font-bold text-slate-700">
                          <User className="h-3.5 w-3.5 text-slate-500" />
                          <span>{lang === 'si' ? 'DJ ශිල්පියා පෙන්වන්න' : 'Show DJ Performer'}</span>
                        </span>
                        <span
                          className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                            showDj ? 'bg-[#E11D48]' : 'bg-slate-300'
                          }`}
                        >
                          <span
                            className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow transition-transform ${
                              showDj ? 'translate-x-[18px]' : 'translate-x-1'
                            }`}
                          />
                        </span>
                      </button>
                    </div>
                  )}
                </div>

                <div>
                  <span className="mb-2.5 block text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">
                    {lang === 'si' ? 'සවුන්ඩ් සිස්ටම්' : 'Sound Array System'}
                  </span>
                  <div className="space-y-2">
                    {(['none', 's', 'm', 'l'] as SoundId[]).map((id) => {
                      const opt = SOUND_OPTIONS[id];
                      const active = config.sound === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => onUpdateConfig({ sound: id })}
                          className={`flex w-full items-center justify-between gap-3 rounded-2xl p-3.5 text-left ${
                            active ? 'studio-card-active' : 'studio-card'
                          }`}
                        >
                          <div className="min-w-0">
                            <span className="block text-xs font-bold text-[#0B101D]">
                              {t(opt.label, lang)}
                            </span>
                            <span className="mt-0.5 block text-[11px] text-slate-500">
                              {t(opt.desc, lang)}
                            </span>
                          </div>
                          <div className="flex shrink-0 items-center gap-2">
                            <span className="tabular-nums-mono text-xs font-bold text-[#0B101D]">
                              {opt.priceLkr === 0 ? '—' : formatLkr(opt.priceLkr, lang)}
                            </span>
                            <CornerCheck active={active} />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div
                  className={`control-well rounded-2xl p-3.5 transition ${
                    tier < 3 ? 'opacity-65' : ''
                  }`}
                >
                  <div className="flex items-center justify-between gap-2.5">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-rose-200 bg-rose-50 text-[#E11D48]">
                        <Music2 className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <span className="block truncate text-xs font-bold text-[#0B101D]">
                          {lang === 'si' ? 'සවුන්ඩ් සිස්ටම් එක අහන්න' : 'Audition Live Sound Rig'}
                        </span>
                        <span className="block truncate text-[10.5px] text-slate-500">
                          {lang === 'si'
                            ? 'Tier 3 · FFT 3D Equalizer සහ FX'
                            : 'Tier 3 · Real-time bass EQ + 3D lighting sync'}
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleToggleAudio()}
                      className={`flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-2 text-[11px] font-bold transition ${
                        audioPlaying
                          ? 'border border-emerald-300 bg-emerald-50 text-emerald-800'
                          : tier >= 3
                            ? 'bg-[#0B101D] text-white shadow-sm hover:bg-slate-800'
                            : 'border border-slate-200 bg-white text-slate-400'
                      }`}
                    >
                      {tier < 3 ? (
                        <>
                          <Lock className="h-3 w-3" />
                          <span>Tier 3</span>
                        </>
                      ) : audioPlaying ? (
                        <>
                          <Square className="h-2.5 w-2.5" />
                          <span>Stop</span>
                        </>
                      ) : (
                        <>
                          <Play className="h-2.5 w-2.5" />
                          <span>Play</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* ---------------- STEP 4: LIGHTING & FX ---------------- */}
            {showSection(4) && (
              <div className="space-y-5">
                <div>
                  <span className="mb-2.5 block text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">
                    {lang === 'si' ? 'ලයිටින් රිග්' : 'Lighting Fixtures'}
                  </span>
                  <div className="space-y-2">
                    {(['none', 'par', 'moving', 'full'] as LightId[]).map((id) => {
                      const opt = LIGHTING_OPTIONS[id];
                      const active = config.lights === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => onUpdateConfig({ lights: id })}
                          className={`flex w-full items-center justify-between gap-3 rounded-2xl p-3.5 text-left ${
                            active ? 'studio-card-active' : 'studio-card'
                          }`}
                        >
                          <div className="min-w-0">
                            <span className="block text-xs font-bold text-[#0B101D]">
                              {t(opt.label, lang)}
                            </span>
                            <span className="mt-0.5 block text-[11px] text-slate-500">
                              {t(opt.desc, lang)}
                            </span>
                          </div>
                          <div className="flex shrink-0 items-center gap-2">
                            <span className="tabular-nums-mono text-xs font-bold text-[#0B101D]">
                              {opt.priceLkr === 0 ? '—' : formatLkr(opt.priceLkr, lang)}
                            </span>
                            <CornerCheck active={active} />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <span className="mb-2.5 block text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">
                    {lang === 'si' ? 'අමතර FX සහ ට්‍රස්' : 'FX & Rigging Extras'}
                  </span>
                  <div className="space-y-2">
                    {(['truss', 'fog', 'laser'] as ExtraId[]).map((id) => {
                      const opt = EXTRA_OPTIONS[id];
                      const active = config.extras.includes(id);
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => toggleExtra(id)}
                          className={`flex w-full items-center justify-between gap-3 rounded-2xl p-3.5 text-left ${
                            active ? 'studio-card-active' : 'studio-card'
                          }`}
                        >
                          <div className="min-w-0">
                            <span className="block text-xs font-bold text-[#0B101D]">
                              {t(opt.label, lang)}
                            </span>
                            <span className="mt-0.5 block text-[11px] text-slate-500">
                              {t(opt.desc, lang)}
                            </span>
                          </div>
                          <div className="flex shrink-0 items-center gap-2">
                            <span className="tabular-nums-mono text-xs font-bold text-[#0B101D]">
                              +{formatLkr(opt.priceLkr, lang)}
                            </span>
                            <CornerCheck active={active} />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="control-well rounded-2xl p-4">
                  <span className="mb-3 block text-[10px] font-bold uppercase tracking-[0.16em] text-slate-500">
                    {lang === 'si' ? 'ආලෝක වර්ණ තේමාව' : 'Lighting Colour Theme'}
                  </span>
                  <div className="flex flex-wrap gap-2.5">
                    {COLOR_SWATCHES.map((sw) => {
                      const active = config.color.toLowerCase() === sw.hex.toLowerCase();
                      return (
                        <button
                          key={sw.hex}
                          type="button"
                          title={sw.name}
                          onClick={() => onUpdateConfig({ color: sw.hex })}
                          className={`h-7 w-7 rounded-full border-2 transition-transform ${
                            active
                              ? 'scale-110 border-[#0B101D] ring-2 ring-[#0B101D]/20'
                              : 'border-white shadow-sm hover:scale-105'
                          }`}
                          style={{
                            backgroundColor: sw.hex,
                          }}
                        />
                      );
                    })}
                  </div>
                </div>

                <div className={isTier3Locked ? 'opacity-60' : ''}>
                  <div className="mb-2.5 flex items-center justify-between">
                    <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">
                      {lang === 'si' ? 'ලයිට් ඇනිමේෂන් මෝඩ්' : 'DMX Light Mode'}
                    </span>
                    {isTier3Locked ? (
                      <button
                        type="button"
                        onClick={() => onTierChange?.(3)}
                        className="rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-[9px] font-bold uppercase text-amber-800 transition hover:bg-amber-100"
                      >
                        Unlock · Tier 3
                      </button>
                    ) : (
                      <span className="rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-[9px] font-bold uppercase text-amber-800">
                        Tier 3
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-4 gap-1.5">
                    {(['static', 'pulse', 'chase', 'rainbow'] as LightAnimMode[]).map((m) => {
                      const active = (isTier3Locked ? 'pulse' : config.lmode) === m;
                      return (
                        <button
                          key={m}
                          type="button"
                          onClick={() => {
                            if (isTier3Locked) return notifyLockedTier(3);
                            onUpdateConfig({ lmode: m });
                          }}
                          className={`rounded-xl px-2 py-2 text-[11px] font-bold transition ${
                            active
                              ? 'border-2 border-amber-500 bg-amber-50 text-[#0B101D]'
                              : 'studio-card text-slate-600'
                          }`}
                        >
                          {t(LIGHT_ANIM_MODES[m], lang)}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* ---------------- STEP 5: REVIEW, PACKAGES, SMART ADD-ONS & LOGISTICS ---------------- */}
            {showSection(5) && (
              <div className="space-y-5">
                <div>
                  <span className="mb-2.5 block text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">
                    {lang === 'si' ? 'ඔබේ පැකේජ් මට්ටම තෝරන්න' : 'Compare Package Levels'}
                  </span>
                  <div className="space-y-2.5">
                    {variants.map((v) => {
                      const active = activeVariant === v.id;
                      return (
                        <button
                          key={v.id}
                          type="button"
                          onClick={() => {
                            variantLockRef.current = true;
                            setActiveVariant(v.id);
                            onUpdateConfig(v.patch);
                          }}
                          className={`w-full rounded-2xl p-3.5 text-left ${
                            active ? 'studio-card-active' : 'studio-card'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="flex items-center gap-1.5 text-xs font-bold text-[#0B101D]">
                              {v.popular && <Crown className="h-3.5 w-3.5 text-amber-500" />}
                              {t(v.name, lang)}
                              {v.popular && (
                                <span className="rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-[9px] font-bold uppercase text-amber-800">
                                  {lang === 'si' ? 'ජනප්‍රියම' : 'Recommended'}
                                </span>
                              )}
                            </span>
                            <span className="tabular-nums-mono text-xs font-extrabold text-[#0B101D]">
                              {formatLkr(v.quote.total, lang)}
                            </span>
                          </div>
                          <div className="mt-1 flex items-center justify-between text-[11px] text-slate-500">
                            <span>{t(v.tagline, lang)}</span>
                            <span className="tabular-nums-mono text-[10px] font-bold text-sky-700">
                              {v.id === 'sig'
                                ? 'Base'
                                : `${v.deltaFromBase >= 0 ? '+' : '−'}${formatLkr(Math.abs(v.deltaFromBase), lang)}`}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <span className="mb-2.5 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">
                    <Sparkles className="h-3 w-3 text-amber-500" />
                    {lang === 'si' ? 'ස්මාර්ට් එකතු කිරීම්' : 'Smart Add-Ons'}
                  </span>
                  {smartAddons.length > 0 ? (
                    <div className="space-y-2">
                      {smartAddons.map((addon) => (
                        <button
                          key={addon.id}
                          type="button"
                          onClick={() => onUpdateConfig(addon.patch)}
                          className="studio-card flex w-full items-center justify-between gap-2 rounded-2xl p-3.5 text-left"
                        >
                          <div>
                            <span className="flex items-center gap-1 text-xs font-bold text-[#0B101D]">
                              <Plus className="h-3.5 w-3.5 text-[#E11D48]" />
                              {t(addon.name, lang)}
                            </span>
                            <span className="mt-0.5 block text-[11px] text-slate-500">
                              {t(addon.reason, lang)}
                            </span>
                          </div>
                          <span className="tabular-nums-mono shrink-0 text-xs font-bold text-sky-700">
                            +{formatLkr(addon.delta, lang)}
                          </span>
                        </button>
                      ))}
                    </div>
                  ) : (
                    <p className="control-well rounded-xl px-3.5 py-2.5 text-xs font-medium text-slate-500">
                      {lang === 'si' ? 'ඔබේ සෙටප් එක දැනටමත් පරිපූර්ණයි.' : 'Your rig is already fully equipped.'}
                    </p>
                  )}
                </div>

                <div className="control-well space-y-3 rounded-2xl p-4">
                  <span className="block text-[10px] font-bold uppercase tracking-[0.16em] text-slate-500">
                    {lang === 'si' ? 'ඉවෙන්ට් ලොජිස්ටික්ස්' : 'Event Logistics'}
                  </span>

                  <div className="grid grid-cols-3 gap-1.5">
                    {([1, 2, 3] as const).map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => onUpdateConfig({ days: d })}
                        className={`rounded-xl py-2 text-xs font-bold transition ${
                          config.days === d
                            ? 'studio-card-active text-[#0B101D]'
                            : 'studio-card text-slate-600'
                        }`}
                      >
                        {d} {lang === 'si' ? 'දින' : d === 1 ? 'Day' : 'Days'}
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-2 gap-1.5">
                    {(['colombo', 'out'] as ZoneId[]).map((z) => (
                      <button
                        key={z}
                        type="button"
                        onClick={() => onUpdateConfig({ zone: z })}
                        className={`rounded-xl px-2 py-2 text-xs font-bold transition ${
                          config.zone === z
                            ? 'studio-card-active text-[#0B101D]'
                            : 'studio-card text-slate-600'
                        }`}
                      >
                        {t(TRANSPORT_ZONES[z].label, lang)}
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 gap-1.5">
                    {(['adv', 'full'] as PayPlanId[]).map((py) => (
                      <button
                        key={py}
                        type="button"
                        onClick={() => onUpdateConfig({ pay: py })}
                        className={`rounded-xl px-3 py-2 text-left text-xs font-bold transition ${
                          config.pay === py
                            ? 'border-2 border-amber-500 bg-amber-50 text-[#0B101D]'
                            : 'studio-card text-slate-600'
                        }`}
                      >
                        {t(PAY_PLAN_OPTIONS[py], lang)}
                      </button>
                    ))}
                  </div>

                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-500">
                      {lang === 'si' ? 'ඉවෙන්ට් දිනය (විකල්ප)' : 'Preferred Event Date'}
                    </label>
                    <input
                      type="date"
                      value={config.date}
                      onChange={(e) => onUpdateConfig({ date: e.target.value })}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-[#0B101D] outline-none transition focus:border-[#E11D48]"
                    />
                  </div>
                  <p className="text-[10px] leading-relaxed text-slate-500">
                    {lang === 'si'
                      ? 'දින 2 සිට උපකරණ ගාස්තුවට 25% වට්ටමක්. කාර්ය මණ්ඩලය සහ ප්‍රවාහනය ඇතුළත්.'
                      : 'Multi-day hire: 25% off hardware from Day 2 onward. Crew & transport included.'}
                  </p>
                </div>
              </div>
            )}

            {/* Guided Wizard Prev / Next Buttons */}
            {wizardMode && (
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  disabled={step === 1}
                  onClick={() => handleStepJump(Math.max(1, step - 1))}
                  className="inline-flex items-center justify-center gap-1 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:opacity-35"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  <span>{t(UI_COPY.studio.back, lang)}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (step === 5) onOpenQuoteModal();
                    else handleStepJump(step + 1);
                  }}
                  className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl bg-[#0B101D] px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-slate-800"
                >
                  <span>{step === 5 ? t(UI_COPY.studio.confirmQuote, lang) : t(UI_COPY.studio.next, lang)}</span>
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>
        </div>

        {/* =====================================================================
            DESKTOP STICKY LIGHT-STUDIO CHECKOUT FOOTER
           ===================================================================== */}
        <div className="hidden border-t border-slate-200 bg-[#FAFBFD] px-5 py-4 lg:block">
          <div
            className={`grid transition-[grid-template-rows,opacity,margin] duration-300 ease-out ${
              desktopBreakdownOpen ? 'mb-3 grid-rows-[1fr] opacity-100' : 'mb-0 grid-rows-[0fr] opacity-0'
            }`}
          >
            <div className="overflow-hidden">
              <div className="max-h-56 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm">
                {renderBreakdownLines()}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setDesktopBreakdownOpen((v) => !v)}
            className="group mb-3.5 flex w-full items-center justify-between gap-2 text-left"
          >
            <div className="min-w-0 flex-1">
              <span className="block text-[10px] font-bold uppercase tracking-[0.15em] text-slate-400">
                {quote.isComplex ? (
                  <span className="text-amber-700">{t(UI_COPY.studio.estRange, lang)}</span>
                ) : (
                  <span>{t(UI_COPY.studio.estTotal, lang)}</span>
                )}
              </span>
              <div
                className="tabular-nums-mono mt-0.5 whitespace-nowrap font-extrabold tracking-tight text-[#0B101D]"
                style={{ fontSize: 'clamp(1.04rem, 1.34vw, 1.35rem)' }}
              >
                {formattedSingleLinePrice}
              </div>
            </div>

            <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[10.5px] font-bold text-slate-700 shadow-sm transition group-hover:border-slate-300 group-hover:bg-slate-50">
              <span>{lang === 'si' ? 'විස්තර' : 'Breakdown'}</span>
              {desktopBreakdownOpen ? (
                <ChevronDown className="h-3 w-3 text-sky-600" />
              ) : (
                <ChevronUp className="h-3 w-3 text-sky-600" />
              )}
            </span>
          </button>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onOpenQuoteModal}
              className="cta-crimson flex items-center justify-center gap-1.5 rounded-xl px-3 py-3 text-xs font-bold tracking-wide text-white"
            >
              <span>{t(UI_COPY.studio.confirmQuote, lang)}</span>
            </button>
            <button
              type="button"
              onClick={handleTalkToTech}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-3 text-xs font-bold text-[#0B101D] shadow-sm transition hover:border-slate-300 hover:bg-slate-50"
            >
              <MessageCircle className="h-3.5 w-3.5 text-emerald-600" />
              <span className="truncate">{t(UI_COPY.studio.talkTech, lang)}</span>
            </button>
          </div>
        </div>
      </aside>

      {/* =====================================================================
          MOBILE FIXED BOTTOM LIGHT-MODE CONVERSION BAR + SLIDE-UP BREAKDOWN
         ===================================================================== */}
      {mobileBreakdownOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/35 backdrop-blur-sm lg:hidden"
          onClick={() => setMobileBreakdownOpen(false)}
        />
      )}

      <div className="fixed inset-x-0 bottom-0 z-50 border-t border-slate-200 bg-white/95 backdrop-blur-xl lg:hidden">
        {mobileBreakdownOpen && (
          <div className="max-h-[58vh] overflow-y-auto border-b border-slate-200 px-4 py-4">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-[10.5px] font-bold uppercase tracking-[0.15em] text-[#0B101D]">
                {t(UI_COPY.studio.breakdown, lang)}
              </span>
              <button
                type="button"
                onClick={() => setMobileBreakdownOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:text-[#0B101D]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {renderBreakdownLines()}
            <button
              type="button"
              onClick={handleTalkToTech}
              className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 py-2.5 text-xs font-bold text-[#0B101D]"
            >
              <MessageCircle className="h-3.5 w-3.5 text-emerald-600" />
              <span>{t(UI_COPY.studio.talkTech, lang)}</span>
            </button>
          </div>
        )}

        <div className="flex items-center justify-between gap-2 px-3 py-2.5 sm:px-4">
          <button
            type="button"
            onClick={() => setMobileBreakdownOpen((v) => !v)}
            className="min-w-0 flex-1 text-left"
          >
            <span className="flex items-center gap-1 text-[9.5px] font-bold uppercase tracking-[0.14em] text-slate-400">
              <span className="truncate">{quote.isComplex ? 'Est. Range' : 'Est. Total'}</span>
              <ChevronUp
                className={`h-3 w-3 shrink-0 text-sky-600 transition-transform ${
                  mobileBreakdownOpen ? 'rotate-180' : ''
                }`}
              />
            </span>
            <span
              className="tabular-nums-mono block whitespace-nowrap font-extrabold tracking-tight text-[#0B101D]"
              style={{ fontSize: 'clamp(0.82rem, 3.6vw, 1.04rem)' }}
            >
              {formattedSingleLinePrice}
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenQuoteModal}
            className="cta-crimson shrink-0 whitespace-nowrap rounded-xl px-3.5 py-2.5 text-xs font-bold text-white active:scale-95 sm:px-5 sm:text-sm"
          >
            {t(UI_COPY.studio.getQuote, lang)} →
          </button>
        </div>
      </div>
    </div>
  );
};

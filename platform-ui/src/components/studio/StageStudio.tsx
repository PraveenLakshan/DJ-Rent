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
  BOOTH_OPTIONS,
  COLOR_SWATCHES,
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
  CameraPreset,
  DemoTier,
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
  lang: Lang;
  onOpenQuoteModal: () => void;
  onToast: (message: string) => void;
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

/** Smooth Porsche-configurator-style numeric interpolation for live LKR totals */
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

/** Single-prefix compact LKR range: "LKR 759,920 – 925,120" (never wraps awkwardly) */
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
      className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
        gold
          ? 'border-[#E5B96F]/70 bg-[#E5B96F]/20 text-[#E5B96F]'
          : 'border-[#FF3D57]/70 bg-[#FF3D57]/20 text-[#FF3D57]'
      }`}
    >
      <Check className="h-2.5 w-2.5 stroke-[2.75]" />
    </span>
  );
};

export const StageStudio: React.FC<StageStudioProps> = ({
  config,
  onUpdateConfig,
  onReplaceConfig,
  tier,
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

  // Floating popovers & drawers
  const [telemetryOpen, setTelemetryOpen] = useState(false);
  const [mediaPopoverOpen, setMediaPopoverOpen] = useState(false);
  const [soundPopoverOpen, setSoundPopoverOpen] = useState(false);
  const [audioPlaying, setAudioPlaying] = useState(false);
  const [audioTrack, setAudioTrack] = useState<SoundTrackId>('baila');
  const [audioVolume, setAudioVolume] = useState(0.85);
  const [mobileCamBarOpen, setMobileCamBarOpen] = useState(false);
  const [desktopBreakdownOpen, setDesktopBreakdownOpen] = useState(false);
  const [mobileBreakdownOpen, setMobileBreakdownOpen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  // Uploaded LED Media + Aspect/Res Quality Check
  const [uploadedMedia, setUploadedMedia] = useState<UploadedMedia | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Package Variant anchor (Essential / Signature / Premium)
  const [baseVariantCfg, setBaseVariantCfg] = useState<StageConfig>(config);
  const [activeVariant, setActiveVariant] = useState<PackageVariantId>('sig');
  const variantLockRef = useRef(false);

  // Canvas refs for snapshot & camera calls
  const stage2DRef = useRef<StageCanvasHandle | null>(null);
  const stage3DRef = useRef<Stage3DHandle | null>(null);
  const rightScrollRef = useRef<HTMLDivElement | null>(null);

  // Sync viewMode with Tier switcher & auto-stop Tier 3 live audio if tier drops below 3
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

  // Keep Web Audio acoustic EQ synced with user's selected sound rig + clean stop on unmount
  useEffect(() => {
    stageSoundEngine.applyRigProfile(config.sound);
  }, [config.sound]);

  useEffect(() => {
    return () => {
      stageSoundEngine.stop();
    };
  }, []);

  const handleToggleAudio = async () => {
    if (tier < 3) {
      onToast(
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
      stageSoundEngine.setVolume(audioVolume);
      stageSoundEngine.applyRigProfile(config.sound);
      const ok = await stageSoundEngine.start(audioTrack);
      setAudioPlaying(ok);
      if (ok) {
        onToast(lang === 'si' ? 'ලයිව් සවුන්ඩ් සක්‍රීයයි' : 'Live Concert Audio Playing');
      }
    }
  };

  const handleSelectTrack = async (tr: SoundTrackId) => {
    setAudioTrack(tr);
    stageSoundEngine.setTrack(tr);
    if (tier >= 3) {
      stageSoundEngine.setVolume(audioVolume);
      stageSoundEngine.applyRigProfile(config.sound);
      const ok = await stageSoundEngine.start(tr);
      setAudioPlaying(ok);
    }
  };

  const handleTriggerSfx = async (fx: SfxTriggerId) => {
    if (tier < 3) {
      onToast(t(UI_COPY.studio.lockedTier3, lang));
      return;
    }
    stageSoundEngine.setVolume(audioVolume);
    await stageSoundEngine.triggerSfx(fx);
    stage3DRef.current?.triggerFxBurst(fx);
  };

  // Keep package variant anchor synced when user edits individual sliders/chips
  useEffect(() => {
    if (variantLockRef.current) {
      variantLockRef.current = false;
      return;
    }
    setBaseVariantCfg(config);
    setActiveVariant('sig');
  }, [config]);

  // Revoke object URL on cleanup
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

  // Compute uploaded LED graphic quality warning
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

  // Keep URL hash cleanly synced while inside Studio
  useEffect(() => {
    const hashIdx = shareUrl.indexOf('#');
    if (hashIdx !== -1) {
      window.history.replaceState(null, '', shareUrl.slice(hashIdx));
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
      onToast(t(UI_COPY.studio.lockedTier2, lang));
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
      onToast(t(UI_COPY.studio.lockedTier3, lang));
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
  }, [tier, captureCurrentSnapshot, quote, config, lang, onToast]);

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

  // Reusable Telemetry Popover Panel
  const renderTelemetryPopover = () => (
    <div className="glass-studio w-[min(320px,calc(100vw-2rem))] rounded-2xl p-4 shadow-2xl">
      <div className="mb-3 flex items-center justify-between">
        <span className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-[#22D3EE]">
          <Zap className="h-3.5 w-3.5" />
          Stage Telemetry
        </span>
        <button
          type="button"
          onClick={() => setTelemetryOpen(false)}
          className="rounded-lg p-1 text-slate-400 transition hover:bg-white/10 hover:text-white"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="grid grid-cols-2 gap-2 text-xs">
        <div className="control-well rounded-xl p-2.5">
          <span className="block text-[10px] uppercase tracking-wider text-[#7D889E]">LED Resolution</span>
          <span className="tabular-nums-mono mt-0.5 block font-bold text-[#22D3EE]">
            {quote.stats.resW} × {quote.stats.resH} px
          </span>
        </div>
        <div className="control-well rounded-xl p-2.5">
          <span className="block text-[10px] uppercase tracking-wider text-[#7D889E]">0.5m Cabinets</span>
          <span className="tabular-nums-mono mt-0.5 block font-bold text-[#F3F5F9]">
            {quote.stats.totalPanels} ({quote.stats.panelsW}×{quote.stats.panelsH})
          </span>
        </div>
        <div className="control-well rounded-xl p-2.5">
          <span className="block text-[10px] uppercase tracking-wider text-[#7D889E]">
            {t(UI_COPY.studio.viewingDist, lang)}
          </span>
          <span className="tabular-nums-mono mt-0.5 block font-bold text-[#F3F5F9]">
            ≥ {quote.stats.minViewDistM.toFixed(1)} m
          </span>
        </div>
        <div className="control-well rounded-xl p-2.5">
          <span className="block text-[10px] uppercase tracking-wider text-[#7D889E]">Load & Crew</span>
          <span className="tabular-nums-mono mt-0.5 block font-bold text-[#22D3EE]">
            {quote.stats.kw} kW · {quote.stats.crew} Crew
          </span>
        </div>
      </div>

      {quote.stats.generatorAdvised ? (
        <div className="mt-3 flex items-start gap-2 rounded-xl border border-amber-400/30 bg-amber-500/[0.08] p-2.5 text-[11px] text-amber-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
          <span>{t(UI_COPY.studio.generatorWarn, lang)}</span>
        </div>
      ) : (
        <div className="mt-3 flex items-center gap-2 rounded-xl border border-emerald-500/25 bg-emerald-500/[0.08] p-2.5 text-[11px] text-emerald-300">
          <Check className="h-3.5 w-3.5 shrink-0" />
          <span>
            {lang === 'si'
              ? 'සම්මත ශාලා විදුලිය ප්‍රමාණවත් (≤ 10 kW)'
              : 'Standard venue 3-phase / commercial supply sufficient (≤ 10 kW)'}
          </span>
        </div>
      )}
    </div>
  );

  // Reusable LED Media Popover Panel
  const renderMediaPopover = () => (
    <div className="glass-studio w-[min(350px,calc(100vw-2rem))] rounded-2xl p-4 shadow-2xl">
      <div className="mb-3 flex items-center justify-between">
        <span className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-[#F3F5F9]">
          <Monitor className="h-3.5 w-3.5 text-[#FF3D57]" />
          LED Screen Simulator
        </span>
        <button
          type="button"
          onClick={() => setMediaPopoverOpen(false)}
          className="rounded-lg p-1 text-slate-400 transition hover:bg-white/10 hover:text-white"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <label className="mb-1.5 block text-[11px] font-medium text-[#7D889E]">
        {lang === 'si' ? 'තිරයේ පෙන්වන නම / ශීර්ෂය' : 'Live Event Title on LED Wall'}
      </label>
      <input
        type="text"
        maxLength={32}
        value={config.title}
        onChange={(e) => onUpdateConfig({ title: e.target.value })}
        placeholder="e.g. Nimal & Kamani"
        className="w-full rounded-xl border border-white/[0.1] bg-[#07090D] px-3 py-2.5 text-sm text-[#F3F5F9] placeholder-slate-500 outline-none transition focus:border-[#FF3D57]/75"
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
                  onToast(t(UI_COPY.studio.lockedTier2, lang));
                  return;
                }
                if (mode === 'custom') {
                  fileInputRef.current?.click();
                } else {
                  onUpdateConfig({ ledMode: mode });
                }
              }}
              className={`flex items-center justify-center gap-1 rounded-xl border px-2 py-2 text-[11px] font-semibold transition ${
                active
                  ? 'border-[#FF3D57]/75 bg-[#FF3D57]/12 text-white'
                  : 'border-white/[0.07] bg-[#0B0E14] text-slate-300 hover:border-white/20'
              } ${lockedCustom ? 'opacity-50' : ''}`}
            >
              {mode === 'custom' && <Upload className="h-3 w-3" />}
              <span className="truncate">
                {mode === 'custom' ? 'Upload' : t(LED_VISUAL_MODES[mode], lang)}
              </span>
            </button>
          );
        })}
      </div>

      {uploadedMedia && (
        <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-white/[0.07] bg-[#0B0E14] px-3 py-2 text-[11px]">
          <span className="truncate text-slate-200">{uploadedMedia.name}</span>
          <span className="tabular-nums-mono shrink-0 text-[#22D3EE]">
            {uploadedMedia.width}×{uploadedMedia.height}
          </span>
        </div>
      )}

      {mediaWarning && (
        <div className="mt-2.5 space-y-1.5 rounded-xl border border-amber-400/30 bg-amber-500/[0.08] p-2.5 text-[11px] text-amber-200">
          {mediaWarning.lowRes && (
            <div className="flex items-start gap-1.5">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
              <span>
                Low resolution for this {config.ledW}×{config.ledH}m wall (recommended ≥ {quote.stats.resW}×
                {quote.stats.resH}px).
              </span>
            </div>
          )}
          {mediaWarning.aspectMismatch && (
            <div className="flex items-start gap-1.5">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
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

  // Reusable Itemised Breakdown List
  const renderBreakdownLines = () => (
    <div className="space-y-2">
      {quote.lines.map((line) => (
        <div key={line.id} className="flex items-start justify-between gap-3 text-xs">
          <div className="min-w-0">
            <span className="block text-[#E2E7F0]">{t(line.label, lang)}</span>
            {line.detail && <span className="text-[10px] text-[#7D889E]">{line.detail}</span>}
          </div>
          <span className="tabular-nums-mono shrink-0 font-semibold text-[#F3F5F9]">
            {formatLkr(line.amount, lang)}
          </span>
        </div>
      ))}

      {quote.isComplex && (
        <div className="mt-2 rounded-xl border border-[#E5B96F]/25 bg-[#E5B96F]/[0.06] p-2.5">
          <span className="block text-[10px] font-bold uppercase tracking-[0.14em] text-[#E5B96F]">
            Complex Build Factors (Low–High Range)
          </span>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {quote.complexityReasons.map((r) => (
              <span
                key={r.id}
                className="rounded-md border border-[#E5B96F]/20 bg-[#07090D]/80 px-2 py-0.5 text-[10px] text-amber-100/90"
              >
                {t(r.label, lang)}
              </span>
            ))}
          </div>
        </div>
      )}

      <div className="mt-2 flex items-center justify-between border-t border-white/[0.07] pt-2 text-[11px] text-[#7D889E]">
        <span>{t(PAY_PLAN_OPTIONS[config.pay], lang)}</span>
        <span className="tabular-nums-mono text-slate-200">
          {config.pay === 'adv'
            ? `Advance ${formatLkr(quote.advanceAmount, lang)}`
            : formatLkr(quote.total, lang)}
        </span>
      </div>
    </div>
  );

  return (
    <div className="relative flex min-h-[calc(100vh-3.5rem)] flex-col bg-[#07090D] lg:h-[calc(100vh-3.5rem)] lg:flex-row lg:overflow-hidden">
      {/* Hidden File Input for LED Content Upload */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*,video/*"
        onChange={handleFileUpload}
        className="hidden"
      />

      {/* =====================================================================
          LEFT / TOP: STAGE CANVAS VIEWPORT
          - Desktop: Flex-1 unobstructed 100% height canvas with ultra-calm glass capsules
          - Mobile: 42vh sticky unobstructed canvas (ZERO floating HUD clutter over stage!)
         ===================================================================== */}
      <div className="sticky top-14 z-20 flex flex-col bg-[#07090D] lg:static lg:z-auto lg:h-full lg:flex-1">
        {/* Canvas Container */}
        <div className="relative h-[42vh] min-h-[240px] w-full overflow-hidden border-b border-white/[0.07] bg-[#06080D] lg:h-full lg:border-b-0 lg:border-r lg:border-white/[0.06]">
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
                <div className="flex h-full w-full flex-col items-center justify-center gap-3 bg-[#06080D] text-[11px] uppercase tracking-[0.22em] text-slate-400">
                  <span className="h-8 w-8 animate-spin rounded-full border-2 border-white/10 border-t-[#FF3D57]" />
                  <span>Loading Stage Studio 3D</span>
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

          {/* Subtle Cinematic Studio Vignette Frame */}
          <div
            className="pointer-events-none absolute inset-0 z-10"
            style={{
              boxShadow: 'inset 0 0 96px rgba(4, 6, 10, 0.64)',
            }}
          />

          {/* Tour Caption Pill (only when Play Tour is actively running) */}
          {touring && tourCaption && (
            <div className="glass-capsule pointer-events-none absolute left-1/2 top-4 z-20 -translate-x-1/2 rounded-full px-4 py-1.5 text-xs font-semibold tracking-wide text-[#F3F5F9] shadow-xl lg:top-16">
              {tourCaption}
            </div>
          )}

          {/* DESKTOP TOP-LEFT: SINGLE COHESIVE FROSTED-GLASS CAPSULE */}
          <div className="pointer-events-none absolute left-4 top-3.5 z-20 hidden max-w-[calc(100%-320px)] lg:flex">
            <div className="glass-capsule pointer-events-auto flex items-center gap-1 whitespace-nowrap rounded-full px-1.5 py-1">
              {/* 2D / 3D Switch */}
              <button
                type="button"
                onClick={() => setViewMode('2d')}
                className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                  effectiveView === '2d'
                    ? 'bg-white text-[#07090D] shadow-sm'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Layers className="h-3 w-3" />
                <span>2D</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  if (tier === 1) {
                    onToast(t(UI_COPY.studio.lockedTier2, lang));
                    return;
                  }
                  if (webglFailed) {
                    onToast('WebGL not supported on this browser');
                    return;
                  }
                  setViewMode('3d');
                }}
                className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                  effectiveView === '3d'
                    ? 'bg-white text-[#07090D] shadow-sm'
                    : tier === 1
                      ? 'text-slate-500'
                      : 'text-slate-300 hover:text-white'
                }`}
              >
                {tier === 1 ? <Lock className="h-2.5 w-2.5" /> : <Box className="h-3 w-3" />}
                <span>3D</span>
              </button>

              <span className="mx-0.5 h-3.5 w-px bg-white/10" />

              {/* 2D Sub-View OR 3D Camera Presets */}
              {effectiveView === '2d' ? (
                <>
                  {(['front', 'top'] as View2DMode[]).map((sub) => (
                    <button
                      key={sub}
                      type="button"
                      onClick={() => setView2DMode(sub)}
                      className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition ${
                        view2DMode === sub
                          ? 'bg-white/[0.14] text-white'
                          : 'text-slate-400 hover:text-white'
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
                      className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition ${
                        activeCam === cam && !touring
                          ? 'bg-white/[0.15] text-white'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {t(UI_COPY.studio.cams[cam], lang)}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={handleToggleTour}
                    className={`flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium transition ${
                      touring
                        ? 'bg-[#E5B96F]/20 text-[#E5B96F]'
                        : 'text-slate-400 hover:bg-white/[0.06] hover:text-[#E5B96F]'
                    }`}
                  >
                    {touring ? <Square className="h-2.5 w-2.5" /> : <Play className="h-2.5 w-2.5" />}
                    <span>{touring ? t(UI_COPY.studio.stopTour, lang) : 'Tour'}</span>
                  </button>
                </>
              )}

              <span className="mx-0.5 h-3.5 w-px bg-white/10" />

              {/* Night / Day Compact Toggle (Tier 3) */}
              <button
                type="button"
                onClick={() => {
                  if (isTier3Locked) return onToast(t(UI_COPY.studio.lockedTier3, lang));
                  onUpdateConfig({ night: true });
                }}
                title={t(UI_COPY.studio.night, lang)}
                className={`flex items-center gap-1 rounded-full px-2 py-1 text-[11px] font-medium transition ${
                  (isTier3Locked ? true : config.night)
                    ? 'bg-white/[0.14] text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Moon className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={() => {
                  if (isTier3Locked) return onToast(t(UI_COPY.studio.lockedTier3, lang));
                  onUpdateConfig({ night: false });
                }}
                title={t(UI_COPY.studio.day, lang)}
                className={`flex items-center gap-1 rounded-full px-2 py-1 text-[11px] font-medium transition ${
                  !isTier3Locked && !config.night
                    ? 'bg-[#E5B96F]/25 text-[#E5B96F]'
                    : isTier3Locked
                      ? 'text-slate-600'
                      : 'text-slate-400 hover:text-white'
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
              className="glass-capsule tabular-nums-mono flex items-center gap-2 rounded-full px-3 py-1.5 text-[11px] font-medium text-slate-200 transition hover:border-white/20 hover:text-white"
            >
              <span className="text-[#22D3EE]">
                {config.ledW > 0 ? `${config.ledW.toFixed(1)}m × ${config.ledH.toFixed(1)}m` : 'No LED'}
              </span>
              <span className="text-white/20">·</span>
              <span>P{config.pitch}</span>
              <span className="text-white/20">·</span>
              <span className="text-[#22D3EE]">{quote.stats.kw} kW</span>
              <span className="text-white/20">·</span>
              <span>{quote.stats.crew} Crew</span>
              {quote.stats.generatorAdvised ? (
                <AlertTriangle className="h-3 w-3 text-amber-400" />
              ) : (
                <Info className="h-3 w-3 text-slate-400" />
              )}
            </button>

            {telemetryOpen && <div className="mt-2 flex justify-end">{renderTelemetryPopover()}</div>}
          </div>

          {/* DESKTOP BOTTOM-CENTER UNIFIED macOS-STYLE TRANSLUCENT DOCK */}
          <div className="absolute bottom-5 left-1/2 z-20 hidden -translate-x-1/2 flex-col items-center gap-2.5 lg:flex">
            {mediaPopoverOpen && renderMediaPopover()}
            {soundPopoverOpen && tier >= 3 && (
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

            <div className="glass-capsule flex items-center gap-0.5 whitespace-nowrap rounded-2xl p-1.5 shadow-[0_18px_48px_rgba(0,0,0,0.65)]">
              {/* Sound Play/Mute — cohesive monochrome + subtle live equalizer dot */}
              <button
                type="button"
                onClick={() => void handleToggleAudio()}
                className={`group flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-1.5 text-[11px] font-medium transition-all duration-150 hover:-translate-y-0.5 ${
                  audioPlaying
                    ? 'bg-white/[0.12] text-white'
                    : tier < 3
                      ? 'text-slate-500 hover:bg-white/[0.04]'
                      : 'text-slate-200 hover:bg-white/[0.08] hover:text-white'
                }`}
              >
                {tier < 3 ? (
                  <Lock className="h-3 w-3 shrink-0 text-slate-500" />
                ) : audioPlaying ? (
                  <span className="relative flex h-2.5 w-2.5 items-center justify-center">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
                  </span>
                ) : (
                  <Volume2 className="h-3.5 w-3.5 shrink-0 text-slate-300 transition group-hover:text-white" />
                )}
                <span>{audioPlaying ? 'Sound On' : 'Play Sound'}</span>
              </button>

              {/* FX Deck */}
              <button
                type="button"
                onClick={() => {
                  if (tier < 3) {
                    onToast(
                      lang === 'si'
                        ? 'ලයිව් සවුන්ඩ් සහ FX Tier 3 (Pro 3D) හි ලබාගත හැක'
                        : 'Switch Preview Tier to Tier 3 (Pro 3D) to unlock Live Sound & FX',
                    );
                    return;
                  }
                  setSoundPopoverOpen((v) => !v);
                  setMediaPopoverOpen(false);
                  setTelemetryOpen(false);
                }}
                className={`flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-1.5 text-[11px] font-medium transition-all duration-150 hover:-translate-y-0.5 ${
                  soundPopoverOpen
                    ? 'bg-white/[0.14] text-white'
                    : tier < 3
                      ? 'text-slate-500 hover:bg-white/[0.04]'
                      : 'text-slate-200 hover:bg-white/[0.08] hover:text-white'
                }`}
              >
                <Music2 className="h-3.5 w-3.5 shrink-0 text-slate-300" />
                <span>FX Deck</span>
              </button>

              <span className="mx-1 h-4 w-px shrink-0 bg-white/10" />

              {/* LED Media */}
              <button
                type="button"
                onClick={() => {
                  setMediaPopoverOpen((v) => !v);
                  setSoundPopoverOpen(false);
                  setTelemetryOpen(false);
                }}
                className={`flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-1.5 text-[11px] font-medium transition-all duration-150 hover:-translate-y-0.5 ${
                  mediaPopoverOpen
                    ? 'bg-white/[0.14] text-white'
                    : 'text-slate-200 hover:bg-white/[0.08] hover:text-white'
                }`}
              >
                <Monitor className="h-3.5 w-3.5 shrink-0 text-slate-300" />
                <span>{t(UI_COPY.studio.ledMedia, lang)}</span>
                {mediaWarning && <AlertTriangle className="h-3 w-3 shrink-0 text-amber-400" />}
              </button>

              {/* Snapshot */}
              <button
                type="button"
                onClick={handleDownloadSnapshot}
                className={`flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-1.5 text-[11px] font-medium transition-all duration-150 hover:-translate-y-0.5 ${
                  tier < 2
                    ? 'text-slate-500 hover:bg-white/[0.04]'
                    : 'text-slate-200 hover:bg-white/[0.08] hover:text-white'
                }`}
              >
                {tier < 2 ? (
                  <Lock className="h-3 w-3 shrink-0 text-slate-500" />
                ) : (
                  <Download className="h-3.5 w-3.5 shrink-0 text-slate-300" />
                )}
                <span>Snapshot</span>
              </button>

              {/* PDF Quote */}
              <button
                type="button"
                onClick={handleExportPdf}
                className={`flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-1.5 text-[11px] font-medium transition-all duration-150 hover:-translate-y-0.5 ${
                  tier < 3
                    ? 'text-slate-500 hover:bg-white/[0.04]'
                    : 'text-slate-200 hover:bg-white/[0.08] hover:text-white'
                }`}
              >
                {tier < 3 ? (
                  <Lock className="h-3 w-3 shrink-0 text-slate-500" />
                ) : (
                  <FileText className="h-3.5 w-3.5 shrink-0 text-slate-300" />
                )}
                <span>PDF</span>
              </button>

              <span className="mx-1 h-4 w-px shrink-0 bg-white/10" />

              {/* Share Link */}
              <button
                type="button"
                onClick={handleCopyShareLink}
                className="flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-1.5 text-[11px] font-medium text-slate-200 transition-all duration-150 hover:-translate-y-0.5 hover:bg-white/[0.08] hover:text-white"
              >
                {copiedLink ? (
                  <Check className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                ) : (
                  <Link2 className="h-3.5 w-3.5 shrink-0 text-slate-300" />
                )}
                <span>{copiedLink ? t(UI_COPY.studio.copied, lang) : 'Share'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* MOBILE SLIM HORIZONTAL ACTION RAIL DIRECTLY BENEATH CANVAS EDGE */}
        <div className="relative border-b border-white/[0.07] bg-[#0B0E14] lg:hidden">
          <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto px-3 py-2">
            {/* Camera / 2D View Switch */}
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
              className={`flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-medium ${
                mobileCamBarOpen
                  ? 'border-[#FF3D57]/75 bg-[#FF3D57]/12 text-white'
                  : 'border-white/[0.08] bg-[#121620] text-slate-200'
              }`}
            >
              <Camera className="h-3 w-3 text-slate-300" />
              <span>
                {effectiveView === '2d'
                  ? view2DMode === 'front'
                    ? 'Front'
                    : 'Top'
                  : t(UI_COPY.studio.cams[activeCam], lang)}
              </span>
            </button>

            {/* 2D / 3D Switch */}
            <button
              type="button"
              onClick={() => {
                if (tier === 1) return onToast(t(UI_COPY.studio.lockedTier2, lang));
                if (webglFailed) return onToast('WebGL unavailable');
                setViewMode((v) => (v === '3d' ? '2d' : '3d'));
              }}
              className="flex shrink-0 items-center gap-1.5 rounded-full border border-white/[0.08] bg-[#121620] px-3 py-1.5 text-[11px] font-medium text-slate-200"
            >
              {tier === 1 ? <Lock className="h-3 w-3 text-slate-500" /> : <Box className="h-3 w-3 text-[#FF3D57]" />}
              <span>{effectiveView === '3d' ? '3D · 2D' : '2D · 3D'}</span>
            </button>

            {/* Sound FX (Tier 3) */}
            <button
              type="button"
              onClick={() => {
                if (tier < 3) {
                  onToast(t(UI_COPY.studio.lockedTier3, lang));
                  return;
                }
                setSoundPopoverOpen((v) => !v);
                setMediaPopoverOpen(false);
                setTelemetryOpen(false);
                setMobileCamBarOpen(false);
              }}
              className={`flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-medium ${
                soundPopoverOpen || audioPlaying
                  ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-200'
                  : tier < 3
                    ? 'border-white/[0.07] bg-[#121620] text-slate-500'
                    : 'border-white/[0.08] bg-[#121620] text-slate-200'
              }`}
            >
              {tier < 3 ? (
                <Lock className="h-3 w-3" />
              ) : audioPlaying ? (
                <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
              ) : (
                <Music2 className="h-3 w-3 text-slate-300" />
              )}
              <span>{audioPlaying ? 'Sound On' : 'Sound FX'}</span>
            </button>

            {/* LED Media */}
            <button
              type="button"
              onClick={() => {
                setMediaPopoverOpen((v) => !v);
                setSoundPopoverOpen(false);
                setTelemetryOpen(false);
                setMobileCamBarOpen(false);
              }}
              className={`flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-medium ${
                mediaPopoverOpen
                  ? 'border-[#FF3D57]/75 bg-[#FF3D57]/12 text-white'
                  : 'border-white/[0.08] bg-[#121620] text-slate-200'
              }`}
            >
              <Monitor className="h-3 w-3 text-slate-300" />
              <span>{t(UI_COPY.studio.ledMedia, lang)}</span>
            </button>

            {/* Telemetry Specs */}
            <button
              type="button"
              onClick={() => {
                setTelemetryOpen((v) => !v);
                setMediaPopoverOpen(false);
                setMobileCamBarOpen(false);
                setSoundPopoverOpen(false);
              }}
              className={`tabular-nums-mono flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-medium ${
                telemetryOpen
                  ? 'border-[#22D3EE]/60 bg-[#22D3EE]/12 text-[#22D3EE]'
                  : 'border-[#22D3EE]/20 bg-[#0E1821] text-[#22D3EE]'
              }`}
            >
              <Zap className="h-3 w-3" />
              <span>
                {quote.stats.kw}kW · {quote.stats.crew}C
              </span>
            </button>

            {/* Share Link */}
            <button
              type="button"
              onClick={handleCopyShareLink}
              className="flex shrink-0 items-center gap-1 rounded-full border border-white/[0.08] bg-[#121620] px-3 py-1.5 text-[11px] font-medium text-slate-200"
            >
              <Link2 className="h-3 w-3 text-slate-300" />
              <span>{copiedLink ? '✓' : 'Share'}</span>
            </button>
          </div>

          {/* Mobile Expandable Sub-Bars */}
          {mobileCamBarOpen && effectiveView === '3d' && (
            <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto border-t border-white/[0.06] bg-[#080B10] px-3 py-2">
              {CAMERA_ORDER.map((cam) => (
                <button
                  key={cam}
                  type="button"
                  onClick={() => {
                    handleSelectCamera(cam);
                    setMobileCamBarOpen(false);
                  }}
                  className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium ${
                    activeCam === cam ? 'bg-white text-[#07090D]' : 'bg-[#121620] text-slate-300'
                  }`}
                >
                  {t(UI_COPY.studio.cams[cam], lang)}
                </button>
              ))}
              <button
                type="button"
                onClick={handleToggleTour}
                className="shrink-0 rounded-full bg-[#E5B96F]/15 px-3 py-1 text-xs font-medium text-[#E5B96F]"
              >
                {touring ? 'Stop' : '▶ Tour'}
              </button>
            </div>
          )}

          {soundPopoverOpen && tier >= 3 && (
            <div className="flex justify-center border-t border-white/[0.07] bg-[#080B10] p-3">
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

          {mediaPopoverOpen && (
            <div className="flex justify-center border-t border-white/[0.07] bg-[#080B10] p-3">
              {renderMediaPopover()}
            </div>
          )}

          {telemetryOpen && (
            <div className="flex justify-center border-t border-white/[0.07] bg-[#080B10] p-3">
              {renderTelemetryPopover()}
            </div>
          )}
        </div>
      </div>

      {/* =====================================================================
          RIGHT / BOTTOM: STAGE CONTROL STUDIO (Layered Obsidian Porsche Panel)
         ===================================================================== */}
      <aside className="flex w-full flex-col bg-[#0B0E14] pb-24 lg:h-full lg:w-[404px] lg:shrink-0 lg:pb-0">
        {/* Top Studio Mode Header + Minimal 5-Step Segmented Bar */}
        <div className="border-b border-white/[0.06] bg-[#0D1018] px-5 pb-3.5 pt-4">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="truncate font-heading text-[15px] font-extrabold tracking-tight text-[#F3F5F9]">
                  {lang === 'si' ? 'ස්ටේජ් ස්ටුඩියෝ' : 'Stage Control Studio'}
                </h1>
                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400/90 shadow-[0_0_8px_rgba(52,211,153,0.7)]" />
              </div>
              <p className="mt-0.5 truncate text-[11px] text-[#7D889E]">
                {t(UI_COPY.tierDescriptions[tier], lang)}
              </p>
            </div>

            <button
              type="button"
              onClick={() => setWizardMode((v) => !v)}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-white/[0.08] bg-[#121620] px-3 py-1.5 text-[11px] font-medium text-slate-200 transition hover:border-white/20 hover:bg-[#171C28]"
            >
              <SlidersHorizontal className="h-3 w-3 text-[#FF3D57]" />
              <span>{wizardMode ? t(UI_COPY.studio.allOptionsMode, lang) : t(UI_COPY.studio.wizardMode, lang)}</span>
            </button>
          </div>

          {/* Minimal 5-Step Horizontal Segmented Bar with Animated Active Pill */}
          {wizardMode && (
            <div className="mt-3.5">
              <div className="relative grid grid-cols-5 rounded-xl border border-white/[0.06] bg-[#121620] p-1">
                {/* Sliding active segment indicator */}
                <div
                  className="pointer-events-none absolute bottom-1 left-1 top-1 w-[calc((100%-8px)/5)] rounded-lg border border-white/[0.08] bg-[#1D2332] shadow-sm transition-transform duration-300 ease-out"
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
                      className={`relative z-10 flex items-center justify-center gap-1 rounded-lg py-1.5 text-[11px] font-semibold transition-colors ${
                        active
                          ? 'text-[#F3F5F9]'
                          : done
                            ? 'text-slate-300 hover:text-white'
                            : 'text-[#6D778C] hover:text-slate-300'
                      }`}
                    >
                      {done && <Check className="h-2.5 w-2.5 shrink-0 text-[#22D3EE]" />}
                      <span className="truncate">{t(lbl, lang)}</span>
                    </button>
                  );
                })}
              </div>

              {/* Clean Active Step Context Hairline */}
              <div className="mt-2.5 flex items-center justify-between text-[11px]">
                <span className="font-medium text-[#D6DCE8]">
                  <span className="tabular-nums-mono mr-1.5 text-[10px] font-semibold text-[#FF3D57]">
                    0{step}/05
                  </span>
                  {t(UI_COPY.studio.steps[step - 1], lang)}
                </span>
                <div className="h-[3px] w-20 overflow-hidden rounded-full bg-white/[0.06]">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#FF3D57] to-[#FF6B7F] transition-all duration-300 ease-out"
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
            {/* ---------------- STEP 1: EVENT & VENUE ---------------- */}
            {showSection(1) && (
              <div className="space-y-5">
                {/* Event Presets */}
                <div>
                  <span className="mb-2.5 block text-[10px] font-semibold uppercase tracking-[0.16em] text-[#7D889E]">
                    {lang === 'si' ? 'පැකේජ් ප්‍රීසෙට්' : 'Event Preset'}
                  </span>
                  <div className="grid grid-cols-2 gap-2.5">
                    {CURATED_PACKAGES.map((pkg) => {
                      const active = config.presetId === pkg.id;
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
                            active ? 'studio-card-active text-[#F3F5F9]' : 'studio-card text-slate-300'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span className="block text-xs font-semibold leading-snug text-[#F3F5F9]">
                              {t(pkg.name, lang)}
                            </span>
                            <CornerCheck active={active} />
                          </div>
                          <span className="mt-1 block text-[10.5px] text-[#7D889E]">{pkg.idealGuests}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Venue Template (Tier 3) */}
                <div className={isTier3Locked ? 'opacity-55' : ''}>
                  <div className="mb-2.5 flex items-center justify-between">
                    <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#7D889E]">
                      {lang === 'si' ? 'ස්ථානය / වෙන්යු' : 'Venue Environment'}
                    </span>
                    <span className="rounded-full border border-[#E5B96F]/30 bg-[#E5B96F]/[0.08] px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-[#E5B96F]">
                      Tier 3
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {(['hall', 'hotel', 'outdoor'] as VenueId[]).map((v) => {
                      const active = (isTier3Locked ? 'hall' : config.venue) === v;
                      return (
                        <button
                          key={v}
                          type="button"
                          onClick={() => {
                            if (isTier3Locked) return onToast(t(UI_COPY.studio.lockedTier3, lang));
                            onUpdateConfig({ venue: v });
                          }}
                          className={`flex flex-col justify-between rounded-xl px-3 py-2.5 text-left transition ${
                            active
                              ? 'border border-[#E5B96F]/65 bg-[#E5B96F]/[0.08] text-[#F3F5F9]'
                              : 'studio-card text-slate-300'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="truncate text-[11px] font-semibold">
                              {t(VENUE_OPTIONS[v].label, lang)}
                            </span>
                            <CornerCheck active={active} gold />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Guest Count Crowd Preview */}
                <div className="control-well rounded-2xl p-4">
                  <div className="mb-3 flex items-center justify-between">
                    <span className="text-xs font-medium text-[#D6DCE8]">
                      {lang === 'si' ? 'අමුත්තන් ප්‍රමාණය' : 'Audience Crowd Scale'}
                    </span>
                    <span className="tabular-nums-mono rounded-md border border-white/[0.06] bg-[#0B0E14] px-2 py-0.5 text-[11px] font-semibold text-[#22D3EE]">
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
                    <span className="text-xs font-medium text-[#D6DCE8]">
                      {lang === 'si' ? 'ස්ටේජ් පළල' : 'Stage Platform Width'}
                    </span>
                    <span className="tabular-nums-mono rounded-md border border-white/[0.06] bg-[#0B0E14] px-2 py-0.5 text-[11px] font-semibold text-[#22D3EE]">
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
              </div>
            )}

            {/* ---------------- STEP 2: STAGE & LED WALL ---------------- */}
            {showSection(2) && (
              <div className="space-y-5">
                {/* LED Dimensions (0.5m panel snap) */}
                <div className="control-well space-y-4 rounded-2xl p-4">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#7D889E]">
                      {lang === 'si' ? 'LED වෝල් ප්‍රමාණය (0.5m පැනල්)' : 'Modular LED Wall (0.5m Panels)'}
                    </span>
                    <span className="tabular-nums-mono rounded-md border border-[#22D3EE]/20 bg-[#22D3EE]/[0.08] px-2 py-0.5 text-[10.5px] font-semibold text-[#22D3EE]">
                      {quote.stats.areaSqm} m²
                    </span>
                  </div>

                  <div>
                    <div className="mb-2 flex items-center justify-between text-xs">
                      <span className="text-[#B8C2D6]">{lang === 'si' ? 'පළල (Width)' : 'Width'}</span>
                      <span className="tabular-nums-mono rounded-md border border-white/[0.06] bg-[#0B0E14] px-2 py-0.5 text-[11px] font-semibold text-[#F3F5F9]">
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
                        <span className="text-[#B8C2D6]">{lang === 'si' ? 'උස (Height)' : 'Height'}</span>
                        <span className="tabular-nums-mono rounded-md border border-white/[0.06] bg-[#0B0E14] px-2 py-0.5 text-[11px] font-semibold text-[#F3F5F9]">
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

                {/* Pixel Pitch Selector */}
                {config.ledW > 0 && (
                  <div>
                    <div className="mb-2.5 flex items-center justify-between">
                      <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#7D889E]">
                        {lang === 'si' ? 'පික්සල් පිච්' : 'Pixel Pitch'}
                      </span>
                      <span className="tabular-nums-mono text-[10.5px] text-[#22D3EE]">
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
                              active ? 'studio-card-active text-[#F3F5F9]' : 'studio-card text-slate-300'
                            }`}
                          >
                            <div className="min-w-0">
                              <span className="block text-xs font-semibold text-[#F3F5F9]">
                                {t(opt.label, lang)}
                              </span>
                              <span className="mt-0.5 block text-[11px] text-[#7D889E]">
                                {t(opt.note, lang)}
                              </span>
                            </div>
                            <div className="flex shrink-0 items-center gap-2">
                              <span className="tabular-nums-mono rounded-md border border-white/[0.06] bg-[#0B0E14] px-2 py-0.5 text-[10px] text-[#22D3EE]">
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

                {/* LED Screen Content Input & Upload */}
                {config.ledW > 0 && (
                  <div className="control-well rounded-2xl p-4">
                    <span className="mb-2.5 block text-[10px] font-semibold uppercase tracking-[0.16em] text-[#7D889E]">
                      {lang === 'si' ? 'තිරයේ පෙන්වන්නේ' : 'Screen Content Simulator'}
                    </span>
                    <input
                      type="text"
                      maxLength={32}
                      value={config.title}
                      onChange={(e) => onUpdateConfig({ title: e.target.value })}
                      placeholder={lang === 'si' ? 'ඉවෙන්ට් නම, උදා: Nimal & Kamani' : 'Event title e.g. Nimal & Kamani'}
                      className="w-full rounded-xl border border-white/[0.08] bg-[#0B0E14] px-3.5 py-2.5 text-sm text-[#F3F5F9] placeholder-slate-500 outline-none transition focus:border-[#FF3D57]/75"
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
                              if (locked) return onToast(t(UI_COPY.studio.lockedTier2, lang));
                              if (m === 'custom') fileInputRef.current?.click();
                              else onUpdateConfig({ ledMode: m });
                            }}
                            className={`flex items-center justify-center gap-1 rounded-xl border px-2 py-2 text-[11px] font-semibold transition ${
                              active
                                ? 'border-[#FF3D57]/75 bg-[#FF3D57]/12 text-white'
                                : 'border-white/[0.07] bg-[#0B0E14] text-slate-300 hover:border-white/20'
                            } ${locked ? 'opacity-50' : ''}`}
                          >
                            {m === 'custom' && <Upload className="h-3 w-3" />}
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
                {/* DJ Booth */}
                <div>
                  <span className="mb-2.5 block text-[10px] font-semibold uppercase tracking-[0.16em] text-[#7D889E]">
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
                            active ? 'studio-card-active text-[#F3F5F9]' : 'studio-card text-slate-300'
                          }`}
                        >
                          <div className="min-w-0">
                            <span className="flex items-center gap-1.5 text-xs font-semibold text-[#F3F5F9]">
                              {t(opt.label, lang)}
                              {id === 'pro' && (
                                <span className="rounded-full border border-[#E5B96F]/30 bg-[#E5B96F]/10 px-2 py-0.5 text-[9px] font-semibold uppercase text-[#E5B96F]">
                                  LED Facade
                                </span>
                              )}
                            </span>
                            <span className="mt-0.5 block text-[11px] text-[#7D889E]">
                              {t(opt.desc, lang)}
                            </span>
                          </div>
                          <div className="flex shrink-0 items-center gap-2">
                            <span className="tabular-nums-mono text-xs font-semibold text-[#F3F5F9]">
                              {opt.priceLkr === 0 ? '—' : formatLkr(opt.priceLkr, lang)}
                            </span>
                            <CornerCheck active={active} />
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {/* Show DJ Performer Toggle */}
                  {config.booth !== 'none' && (
                    <button
                      type="button"
                      onClick={() => setShowDj((v) => !v)}
                      className="control-well mt-2.5 flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-left transition hover:border-white/15"
                    >
                      <span className="flex items-center gap-2 text-xs font-medium text-[#D6DCE8]">
                        <User className="h-3.5 w-3.5 text-[#7D889E]" />
                        <span>{lang === 'si' ? 'DJ ශිල්පියා පෙන්වන්න' : 'Show DJ Performer'}</span>
                      </span>
                      <span
                        className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors ${
                          showDj
                            ? 'border-[#FF3D57]/60 bg-[#FF3D57]/80'
                            : 'border-white/10 bg-[#0B0E14]'
                        }`}
                      >
                        <span
                          className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow transition-transform ${
                            showDj ? 'translate-x-[18px]' : 'translate-x-0.5'
                          }`}
                        />
                      </span>
                    </button>
                  )}
                </div>

                {/* Sound Arrays */}
                <div>
                  <span className="mb-2.5 block text-[10px] font-semibold uppercase tracking-[0.16em] text-[#7D889E]">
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
                            active ? 'studio-card-active text-[#F3F5F9]' : 'studio-card text-slate-300'
                          }`}
                        >
                          <div className="min-w-0">
                            <span className="block text-xs font-semibold text-[#F3F5F9]">
                              {t(opt.label, lang)}
                            </span>
                            <span className="mt-0.5 block text-[11px] text-[#7D889E]">
                              {t(opt.desc, lang)}
                            </span>
                          </div>
                          <div className="flex shrink-0 items-center gap-2">
                            <span className="tabular-nums-mono text-xs font-semibold text-[#F3F5F9]">
                              {opt.priceLkr === 0 ? '—' : formatLkr(opt.priceLkr, lang)}
                            </span>
                            <CornerCheck active={active} />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Tier 3 Audition Sound System Card */}
                <div
                  className={`control-well rounded-2xl p-3.5 transition ${
                    tier < 3 ? 'opacity-60' : ''
                  }`}
                >
                  <div className="flex items-center justify-between gap-2.5">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-white/[0.08] bg-[#0B0E14] text-[#E5B96F]">
                        <Music2 className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <span className="block truncate text-xs font-semibold text-[#F3F5F9]">
                          {lang === 'si' ? 'සවුන්ඩ් සිස්ටම් එක අහන්න' : 'Audition Live Sound Rig'}
                        </span>
                        <span className="block truncate text-[10.5px] text-[#7D889E]">
                          {lang === 'si'
                            ? 'Tier 3 · FFT 3D Equalizer සහ FX'
                            : 'Tier 3 · Real-time bass EQ + 3D lighting sync'}
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleToggleAudio()}
                      className={`flex shrink-0 items-center gap-1.5 rounded-xl border px-3 py-2 text-[11px] font-semibold transition ${
                        audioPlaying
                          ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200'
                          : tier >= 3
                            ? 'border-white/15 bg-white/[0.08] text-white hover:bg-white/[0.14]'
                            : 'border-white/10 bg-white/[0.03] text-slate-500'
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
                {/* Lighting Rig */}
                <div>
                  <span className="mb-2.5 block text-[10px] font-semibold uppercase tracking-[0.16em] text-[#7D889E]">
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
                            active ? 'studio-card-active text-[#F3F5F9]' : 'studio-card text-slate-300'
                          }`}
                        >
                          <div className="min-w-0">
                            <span className="block text-xs font-semibold text-[#F3F5F9]">
                              {t(opt.label, lang)}
                            </span>
                            <span className="mt-0.5 block text-[11px] text-[#7D889E]">
                              {t(opt.desc, lang)}
                            </span>
                          </div>
                          <div className="flex shrink-0 items-center gap-2">
                            <span className="tabular-nums-mono text-xs font-semibold text-[#F3F5F9]">
                              {opt.priceLkr === 0 ? '—' : formatLkr(opt.priceLkr, lang)}
                            </span>
                            <CornerCheck active={active} />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* FX & Rigging Extras */}
                <div>
                  <span className="mb-2.5 block text-[10px] font-semibold uppercase tracking-[0.16em] text-[#7D889E]">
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
                            active ? 'studio-card-active text-[#F3F5F9]' : 'studio-card text-slate-300'
                          }`}
                        >
                          <div className="min-w-0">
                            <span className="block text-xs font-semibold text-[#F3F5F9]">
                              {t(opt.label, lang)}
                            </span>
                            <span className="mt-0.5 block text-[11px] text-[#7D889E]">
                              {t(opt.desc, lang)}
                            </span>
                          </div>
                          <div className="flex shrink-0 items-center gap-2">
                            <span className="tabular-nums-mono text-xs font-semibold text-[#F3F5F9]">
                              +{formatLkr(opt.priceLkr, lang)}
                            </span>
                            <CornerCheck active={active} />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Color Swatches */}
                <div className="control-well rounded-2xl p-4">
                  <span className="mb-3 block text-[10px] font-semibold uppercase tracking-[0.16em] text-[#7D889E]">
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
                              ? 'scale-110 border-white ring-2 ring-white/25'
                              : 'border-white/10 hover:scale-105'
                          }`}
                          style={{
                            backgroundColor: sw.hex,
                            boxShadow: active ? `0 0 14px ${sw.hex}88` : undefined,
                          }}
                        />
                      );
                    })}
                  </div>
                </div>

                {/* Light Mode (Tier 3) */}
                <div className={isTier3Locked ? 'opacity-55' : ''}>
                  <div className="mb-2.5 flex items-center justify-between">
                    <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#7D889E]">
                      {lang === 'si' ? 'ලයිට් ඇනිමේෂන් මෝඩ්' : 'DMX Light Mode'}
                    </span>
                    <span className="rounded-full border border-[#E5B96F]/30 bg-[#E5B96F]/[0.08] px-2 py-0.5 text-[9px] font-semibold uppercase text-[#E5B96F]">
                      Tier 3
                    </span>
                  </div>
                  <div className="grid grid-cols-4 gap-1.5">
                    {(['static', 'pulse', 'chase', 'rainbow'] as LightAnimMode[]).map((m) => {
                      const active = (isTier3Locked ? 'pulse' : config.lmode) === m;
                      return (
                        <button
                          key={m}
                          type="button"
                          onClick={() => {
                            if (isTier3Locked) return onToast(t(UI_COPY.studio.lockedTier3, lang));
                            onUpdateConfig({ lmode: m });
                          }}
                          className={`rounded-xl border px-2 py-2 text-[11px] font-semibold transition ${
                            active
                              ? 'border-[#E5B96F]/70 bg-[#E5B96F]/12 text-[#F3F5F9]'
                              : 'border-white/[0.07] bg-[#121620] text-slate-300 hover:border-white/15'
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
                {/* Auto-generated Essential / Signature / Premium Variant Comparison */}
                <div>
                  <span className="mb-2.5 block text-[10px] font-semibold uppercase tracking-[0.16em] text-[#7D889E]">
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
                            <span className="flex items-center gap-1.5 text-xs font-semibold text-[#F3F5F9]">
                              {v.popular && <Crown className="h-3.5 w-3.5 text-[#E5B96F]" />}
                              {t(v.name, lang)}
                              {v.popular && (
                                <span className="rounded-full border border-[#E5B96F]/30 bg-[#E5B96F]/10 px-2 py-0.5 text-[9px] font-semibold uppercase text-[#E5B96F]">
                                  {lang === 'si' ? 'ජනප්‍රියම' : 'Recommended'}
                                </span>
                              )}
                            </span>
                            <span className="tabular-nums-mono text-xs font-bold text-[#F3F5F9]">
                              {formatLkr(v.quote.total, lang)}
                            </span>
                          </div>
                          <div className="mt-1 flex items-center justify-between text-[11px] text-[#7D889E]">
                            <span>{t(v.tagline, lang)}</span>
                            <span className="tabular-nums-mono text-[10px] text-[#22D3EE]">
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

                {/* Rule-Based Smart Add-ons */}
                <div>
                  <span className="mb-2.5 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#7D889E]">
                    <Sparkles className="h-3 w-3 text-[#E5B96F]" />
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
                            <span className="flex items-center gap-1 text-xs font-semibold text-[#F3F5F9]">
                              <Plus className="h-3.5 w-3.5 text-[#FF3D57]" />
                              {t(addon.name, lang)}
                            </span>
                            <span className="mt-0.5 block text-[11px] text-[#7D889E]">
                              {t(addon.reason, lang)}
                            </span>
                          </div>
                          <span className="tabular-nums-mono shrink-0 text-xs font-semibold text-[#22D3EE]">
                            +{formatLkr(addon.delta, lang)}
                          </span>
                        </button>
                      ))}
                    </div>
                  ) : (
                    <p className="control-well rounded-xl px-3.5 py-2.5 text-xs text-[#7D889E]">
                      {lang === 'si' ? 'ඔබේ සෙටප් එක දැනටමත් පරිපූර්ණයි.' : 'Your rig is already fully equipped.'}
                    </p>
                  )}
                </div>

                {/* Event Logistics: Days, Zone, Date, Payment Plan */}
                <div className="control-well space-y-3 rounded-2xl p-4">
                  <span className="block text-[10px] font-semibold uppercase tracking-[0.16em] text-[#7D889E]">
                    {lang === 'si' ? 'ඉවෙන්ට් ලොජිස්ටික්ස්' : 'Event Logistics'}
                  </span>

                  <div className="grid grid-cols-3 gap-1.5">
                    {([1, 2, 3] as const).map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => onUpdateConfig({ days: d })}
                        className={`rounded-xl border py-2 text-xs font-semibold transition ${
                          config.days === d
                            ? 'border-[#FF3D57]/75 bg-[#FF3D57]/12 text-[#F3F5F9]'
                            : 'border-white/[0.07] bg-[#0B0E14] text-slate-300 hover:border-white/15'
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
                        className={`rounded-xl border px-2 py-2 text-xs font-semibold transition ${
                          config.zone === z
                            ? 'border-[#FF3D57]/75 bg-[#FF3D57]/12 text-[#F3F5F9]'
                            : 'border-white/[0.07] bg-[#0B0E14] text-slate-300 hover:border-white/15'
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
                        className={`rounded-xl border px-3 py-2 text-left text-xs font-semibold transition ${
                          config.pay === py
                            ? 'border-[#E5B96F]/65 bg-[#E5B96F]/10 text-[#F3F5F9]'
                            : 'border-white/[0.07] bg-[#0B0E14] text-slate-300 hover:border-white/15'
                        }`}
                      >
                        {t(PAY_PLAN_OPTIONS[py], lang)}
                      </button>
                    ))}
                  </div>

                  <div>
                    <label className="mb-1 block text-[11px] text-[#7D889E]">
                      {lang === 'si' ? 'ඉවෙන්ට් දිනය (විකල්ප)' : 'Preferred Event Date'}
                    </label>
                    <input
                      type="date"
                      value={config.date}
                      onChange={(e) => onUpdateConfig({ date: e.target.value })}
                      className="w-full rounded-xl border border-white/[0.08] bg-[#0B0E14] px-3 py-2.5 text-xs text-[#F3F5F9] outline-none transition focus:border-[#FF3D57]/75"
                    />
                  </div>
                  <p className="text-[10px] leading-relaxed text-[#6D778C]">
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
                  className="inline-flex items-center justify-center gap-1 rounded-xl border border-white/[0.08] bg-[#121620] px-4 py-2.5 text-xs font-semibold text-slate-300 transition hover:border-white/15 hover:text-white disabled:opacity-30"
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
                  className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl border border-white/[0.09] bg-white/[0.07] px-4 py-2.5 text-xs font-semibold text-[#F3F5F9] transition hover:bg-white/[0.12]"
                >
                  <span>{step === 5 ? t(UI_COPY.studio.confirmQuote, lang) : t(UI_COPY.studio.next, lang)}</span>
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>
        </div>

        {/* =====================================================================
            DESKTOP STICKY CHECKOUT FOOTER (Zero Price Wrapping + Animated Drawer)
           ===================================================================== */}
        <div className="hidden border-t border-white/[0.08] bg-[#090C12] px-5 py-4 lg:block">
          {/* Smoothly Animated Itemised Breakdown Drawer (zero layout jump) */}
          <div
            className={`grid transition-[grid-template-rows,opacity,margin] duration-300 ease-out ${
              desktopBreakdownOpen ? 'mb-3 grid-rows-[1fr] opacity-100' : 'mb-0 grid-rows-[0fr] opacity-0'
            }`}
          >
            <div className="overflow-hidden">
              <div className="max-h-56 overflow-y-auto rounded-2xl border border-white/[0.07] bg-[#11151F] p-3.5 shadow-inner">
                {renderBreakdownLines()}
              </div>
            </div>
          </div>

          {/* Interactive Single-Line Price + Breakdown Pill Row */}
          <button
            type="button"
            onClick={() => setDesktopBreakdownOpen((v) => !v)}
            className="group mb-3.5 flex w-full items-center justify-between gap-2 text-left"
          >
            <div className="min-w-0 flex-1">
              <span className="block text-[10px] font-semibold uppercase tracking-[0.15em] text-[#7D889E]">
                {quote.isComplex ? (
                  <span className="text-[#E5B96F]">{t(UI_COPY.studio.estRange, lang)}</span>
                ) : (
                  <span>{t(UI_COPY.studio.estTotal, lang)}</span>
                )}
              </span>
              <div
                className="tabular-nums-mono mt-0.5 whitespace-nowrap font-extrabold tracking-tight text-[#F3F5F9]"
                style={{ fontSize: 'clamp(1.02rem, 1.32vw, 1.32rem)' }}
              >
                {formattedSingleLinePrice}
              </div>
            </div>

            <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-white/[0.09] bg-white/[0.04] px-2.5 py-1 text-[10.5px] font-medium text-slate-300 transition group-hover:border-white/20 group-hover:bg-white/[0.08] group-hover:text-white">
              <span>{lang === 'si' ? 'විස්තර' : 'Breakdown'}</span>
              {desktopBreakdownOpen ? (
                <ChevronDown className="h-3 w-3 text-[#22D3EE]" />
              ) : (
                <ChevronUp className="h-3 w-3 text-[#22D3EE]" />
              )}
            </span>
          </button>

          {/* Refined Dual CTA */}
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
              className="flex items-center justify-center gap-1.5 rounded-xl border border-white/[0.1] bg-white/[0.04] px-3 py-3 text-xs font-semibold text-[#E2E7F0] backdrop-blur-md transition hover:border-white/20 hover:bg-white/[0.08] hover:text-white"
            >
              <MessageCircle className="h-3.5 w-3.5 text-emerald-400" />
              <span className="truncate">{t(UI_COPY.studio.talkTech, lang)}</span>
            </button>
          </div>
        </div>
      </aside>

      {/* =====================================================================
          MOBILE FIXED BOTTOM CONVERSION BAR + SLIDE-UP ITEMISED BREAKDOWN SHEET
          (Clean single-line LKR down to 320px width, zero horizontal overflow!)
         ===================================================================== */}
      {mobileBreakdownOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/65 backdrop-blur-sm lg:hidden"
          onClick={() => setMobileBreakdownOpen(false)}
        />
      )}

      <div className="fixed inset-x-0 bottom-0 z-50 border-t border-white/[0.1] bg-[#090C12]/95 backdrop-blur-xl lg:hidden">
        {/* Slide-up Breakdown Sheet */}
        {mobileBreakdownOpen && (
          <div className="max-h-[58vh] overflow-y-auto border-b border-white/[0.07] px-4 py-4">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-[10.5px] font-bold uppercase tracking-[0.15em] text-[#F3F5F9]">
                {t(UI_COPY.studio.breakdown, lang)}
              </span>
              <button
                type="button"
                onClick={() => setMobileBreakdownOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {renderBreakdownLines()}
            <button
              type="button"
              onClick={handleTalkToTech}
              className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-white/[0.1] bg-white/[0.05] py-2.5 text-xs font-semibold text-[#F3F5F9]"
            >
              <MessageCircle className="h-3.5 w-3.5 text-emerald-400" />
              <span>{t(UI_COPY.studio.talkTech, lang)}</span>
            </button>
          </div>
        )}

        {/* Compact Single-Line Conversion Bar */}
        <div className="flex items-center justify-between gap-2 px-3 py-2.5 sm:px-4">
          <button
            type="button"
            onClick={() => setMobileBreakdownOpen((v) => !v)}
            className="min-w-0 flex-1 text-left"
          >
            <span className="flex items-center gap-1 text-[9.5px] font-semibold uppercase tracking-[0.14em] text-[#7D889E]">
              <span className="truncate">
                {quote.isComplex ? 'Est. Range' : 'Est. Total'}
              </span>
              <ChevronUp
                className={`h-3 w-3 shrink-0 text-[#22D3EE] transition-transform ${
                  mobileBreakdownOpen ? 'rotate-180' : ''
                }`}
              />
            </span>
            <span
              className="tabular-nums-mono block whitespace-nowrap font-extrabold tracking-tight text-[#F3F5F9]"
              style={{ fontSize: 'clamp(0.8rem, 3.6vw, 1.02rem)' }}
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

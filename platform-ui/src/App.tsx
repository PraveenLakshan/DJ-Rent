import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { DemoClosedScreen } from './components/DemoClosedScreen';
import { Navbar } from './components/Navbar';
import { QuoteModal } from './components/studio/QuoteModal';
import { StageStudio } from './components/studio/StageStudio';
import { DEFAULT_CONFIG } from './data/presets';
import { calculateQuote, decodeConfigFromHash, encodeConfigToHash } from './engine/quoteEngine';
import { DemoTier, Lang, StageConfig } from './types/configurator';

/**
 * Set to true to display the "Proposal Demo Closed / Client Approved" landing page
 * to public visitors. Internal team can still access the live studio via `?preview=quinn`.
 */
const DEMO_CLOSED = true;

interface ToastState {
  message: string;
  actionLabel?: string;
  onAction?: () => void;
}

function readInitialStudioState(): {
  lang: Lang;
  tier: DemoTier;
  config: StageConfig;
} {
  let savedLang: Lang = 'en';
  try {
    const stored = localStorage.getItem('brand_studio_lang');
    if (stored === 'si') savedLang = 'si';
  } catch {
    // Ignore storage errors
  }

  if (typeof window === 'undefined') {
    return { lang: savedLang, tier: 2, config: DEFAULT_CONFIG };
  }

  const parsed = decodeConfigFromHash(window.location.hash);
  const queryTierRaw = Number(new URLSearchParams(window.location.search).get('tier'));
  const queryTier: DemoTier | undefined =
    queryTierRaw === 1 || queryTierRaw === 2 || queryTierRaw === 3 ? queryTierRaw : undefined;

  return {
    lang: parsed.lang ?? savedLang,
    tier: parsed.tier ?? queryTier ?? 2,
    config:
      Object.keys(parsed.patch).length > 0
        ? { ...DEFAULT_CONFIG, ...parsed.patch }
        : DEFAULT_CONFIG,
  };
}

export const App: React.FC = () => {
  const initialState = useMemo(() => readInitialStudioState(), []);
  const allowInternalPreview = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('preview') === 'quinn';
  }, []);

  const [lang, setLang] = useState<Lang>(initialState.lang);
  const [tier, setTier] = useState<DemoTier>(initialState.tier);
  const [config, setConfig] = useState<StageConfig>(initialState.config);
  const [quoteModalOpen, setQuoteModalOpen] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);

  const toastTimerRef = useRef<number | null>(null);
  const pdfExporterRef = useRef<(() => void) | null>(null);

  const showToast = useCallback(
    (message: string, action?: { label: string; onClick: () => void }) => {
      setToast({
        message,
        actionLabel: action?.label,
        onAction: action?.onClick,
      });
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = window.setTimeout(() => setToast(null), action ? 3600 : 2400);
    },
    [],
  );

  const handleTierChange = useCallback(
    (nextTier: DemoTier) => {
      setTier(nextTier);
      showToast(
        nextTier === 1
          ? lang === 'si'
            ? 'Tier 1: 2D Architectural Studio'
            : 'Tier 1: 2D Architectural Blueprint'
          : nextTier === 2
            ? lang === 'si'
              ? 'Tier 2: Real-Time 3D Studio'
              : 'Tier 2: Real-Time 3D Studio'
            : lang === 'si'
              ? 'Tier 3: Pro 3D (ස්ථාන, දිවා/රාත්‍රී සහ ලයිව් සවුන්ඩ්)'
              : 'Tier 3: Pro 3D (Venues, Day/Night, Live Sound & PDF)',
      );
    },
    [lang, showToast],
  );

  useEffect(() => {
    document.documentElement.lang = lang;
    try {
      localStorage.setItem('brand_studio_lang', lang);
    } catch {
      // Ignore storage errors
    }
  }, [lang]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  const handleUpdateConfig = useCallback((patch: Partial<StageConfig>) => {
    setConfig((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleReplaceConfig = useCallback((next: StageConfig) => {
    setConfig(next);
  }, []);

  const quote = useMemo(() => calculateQuote(config), [config]);
  const shareUrl = useMemo(() => encodeConfigToHash(config, tier, lang), [config, tier, lang]);

  if (DEMO_CLOSED && !allowInternalPreview) {
    return <DemoClosedScreen initialLang={lang} />;
  }

  return (
    <div className="min-h-screen bg-[#F7F8FB] text-[#0B101D]">
      <Navbar
        lang={lang}
        onLangChange={setLang}
        tier={tier}
        onTierChange={handleTierChange}
      />

      <StageStudio
        config={config}
        onUpdateConfig={handleUpdateConfig}
        onReplaceConfig={handleReplaceConfig}
        tier={tier}
        onTierChange={handleTierChange}
        lang={lang}
        onOpenQuoteModal={() => setQuoteModalOpen(true)}
        onToast={showToast}
        onRegisterPdfExporter={(fn) => {
          pdfExporterRef.current = fn;
        }}
      />

      <QuoteModal
        open={quoteModalOpen}
        onClose={() => setQuoteModalOpen(false)}
        config={config}
        quote={quote}
        lang={lang}
        shareUrl={shareUrl}
        canExportPdf={tier >= 3}
        onExportPdf={() => pdfExporterRef.current?.()}
      />

      {/* Crisp Light-Studio Floating Toast */}
      {toast && (
        <div className="glass-studio fixed bottom-20 left-1/2 z-[80] flex max-w-[calc(100vw-1.5rem)] -translate-x-1/2 items-center gap-2.5 rounded-full px-4 py-2 text-xs font-bold text-[#0B101D] lg:bottom-8">
          <span className="h-2 w-2 shrink-0 rounded-full bg-[#E11D48]" />
          <span className="truncate">{toast.message}</span>
          {toast.actionLabel && toast.onAction && (
            <button
              type="button"
              onClick={() => {
                const fn = toast.onAction;
                setToast(null);
                fn?.();
              }}
              className="shrink-0 rounded-full bg-[#0B101D] px-2.5 py-1 text-[11px] font-bold text-white transition hover:bg-slate-800"
            >
              {toast.actionLabel}
            </button>
          )}
        </div>
      )}
    </div>
  );
};

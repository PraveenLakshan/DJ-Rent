import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Navbar } from './components/Navbar';
import { HeroSection } from './components/landing/HeroSection';
import { HowItWorksFooter } from './components/landing/HowItWorksFooter';
import { LedTeaserStrip } from './components/landing/LedTeaserStrip';
import { PackagesSection } from './components/landing/PackagesSection';
import { ShowroomSection } from './components/landing/ShowroomSection';
import { QuoteModal } from './components/studio/QuoteModal';
import { StageStudio } from './components/studio/StageStudio';
import { DEFAULT_CONFIG, EVENT_PRESETS } from './data/presets';
import { calculateQuote, decodeConfigFromHash, encodeConfigToHash } from './engine/quoteEngine';
import {
  CuratedPackage,
  DemoTier,
  EventPresetId,
  Lang,
  ShowroomItem,
  StageConfig,
} from './types/configurator';

export const App: React.FC = () => {
  const [lang, setLang] = useState<Lang>(() => {
    try {
      const saved = localStorage.getItem('brand_studio_lang');
      return saved === 'si' ? 'si' : 'en';
    } catch {
      return 'en';
    }
  });
  const [tier, setTier] = useState<DemoTier>(2);
  const [activeView, setActiveView] = useState<'landing' | 'studio'>(() =>
    typeof window !== 'undefined' && window.location.pathname.replace(/\/+$/, '') === '/studio'
      ? 'studio'
      : 'landing',
  );
  const [config, setConfig] = useState<StageConfig>(DEFAULT_CONFIG);
  const [quoteModalOpen, setQuoteModalOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const toastTimerRef = useRef<number | null>(null);
  const pdfExporterRef = useRef<(() => void) | null>(null);

  const showToast = useCallback((message: string) => {
    setToastMsg(message);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMsg(null), 2400);
  }, []);

  // Hydrate state if opened from a shareable #studio?... link
  useEffect(() => {
    const parsed = decodeConfigFromHash(window.location.hash);
    if (parsed.lang) setLang(parsed.lang);
    if (parsed.tier) setTier(parsed.tier);
    if (Object.keys(parsed.patch).length > 0) {
      setConfig((prev) => ({ ...prev, ...parsed.patch }));
    }
    if (parsed.openStudio) {
      setActiveView('studio');
    }
  }, []);

  // Persist language choice
  useEffect(() => {
    document.documentElement.lang = lang;
    try {
      localStorage.setItem('brand_studio_lang', lang);
    } catch {
      // Ignore storage errors
    }
  }, [lang]);

  const handleUpdateConfig = useCallback((patch: Partial<StageConfig>) => {
    setConfig((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleReplaceConfig = useCallback((next: StageConfig) => {
    setConfig(next);
  }, []);

  const handleNavigateView = (view: 'landing' | 'studio', sectionId?: string) => {
    setActiveView(view);
    if (view === 'landing') {
      const basePath = window.location.pathname.replace(/\/studio\/?$/, '') || '/';
      window.history.replaceState(null, '', basePath);
      if (sectionId) {
        window.setTimeout(() => {
          document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 60);
      } else {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    } else {
      window.scrollTo({ top: 0 });
    }
  };

  // Seamless Landing -> Stage Studio pre-populated transitions
  const handleQuickLaunch = (presetId: EventPresetId, guests: number) => {
    const base = EVENT_PRESETS[presetId];
    setConfig({
      ...base,
      crowd: guests,
      sound: guests > 120 && base.sound === 's' ? 'm' : base.sound,
    });
    setActiveView('studio');
    window.scrollTo({ top: 0 });
  };

  const handleLaunchWithLedText = (title: string, color: string) => {
    setConfig((prev) => ({
      ...prev,
      ledW: Math.max(prev.ledW, 10),
      ledH: Math.max(prev.ledH, 4),
      stW: Math.max(prev.stW, 12),
      title,
      color,
    }));
    setActiveView('studio');
    window.scrollTo({ top: 0 });
  };

  const handleCustomizePackage = (pkg: CuratedPackage) => {
    setConfig({ ...DEFAULT_CONFIG, ...pkg.config });
    setActiveView('studio');
    window.scrollTo({ top: 0 });
  };

  const handleBookPackage = (pkg: CuratedPackage) => {
    setConfig({ ...DEFAULT_CONFIG, ...pkg.config });
    setQuoteModalOpen(true);
  };

  const handleTestItemInStudio = (item: ShowroomItem) => {
    setConfig((prev) => ({
      ...prev,
      ...item.applyPatch,
    }));
    setActiveView('studio');
    window.scrollTo({ top: 0 });
    showToast(
      lang === 'si'
        ? `${item.name.si} ස්ටේජ් එකට එකතු වුණා`
        : `Loaded ${item.name.en} into Stage Studio`,
    );
  };

  const quote = useMemo(() => calculateQuote(config), [config]);
  const shareUrl = useMemo(() => encodeConfigToHash(config, tier, lang), [config, tier, lang]);

  return (
    <div className="min-h-screen bg-[#07090D] text-[#EEF2F9]">
      <Navbar
        lang={lang}
        onLangChange={setLang}
        tier={tier}
        onTierChange={(nextTier) => {
          setTier(nextTier);
          showToast(
            nextTier === 1
              ? 'Previewing Tier 1: 2D Blueprint'
              : nextTier === 2
                ? 'Previewing Tier 2: Real-Time 3D'
                : 'Previewing Tier 3: Pro 3D (Venues, Day/Night & DMX FX)',
          );
        }}
        activeView={activeView}
        onNavigateView={handleNavigateView}
      />

      {activeView === 'landing' ? (
        <main>
          <HeroSection lang={lang} onQuickLaunch={handleQuickLaunch} />
          <LedTeaserStrip lang={lang} onLaunchWithLedText={handleLaunchWithLedText} />
          <PackagesSection
            lang={lang}
            onCustomizePackage={handleCustomizePackage}
            onBookPackage={handleBookPackage}
          />
          <ShowroomSection lang={lang} onTestItemInStudio={handleTestItemInStudio} />
          <HowItWorksFooter lang={lang} onOpenStudio={() => handleNavigateView('studio')} />
        </main>
      ) : (
        <StageStudio
          config={config}
          onUpdateConfig={handleUpdateConfig}
          onReplaceConfig={handleReplaceConfig}
          tier={tier}
          lang={lang}
          onOpenQuoteModal={() => setQuoteModalOpen(true)}
          onToast={showToast}
          onRegisterPdfExporter={(fn) => {
            pdfExporterRef.current = fn;
          }}
        />
      )}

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

      {/* Toast Notification */}
      {toastMsg && (
        <div className="glass-studio fixed bottom-20 left-1/2 z-[80] -translate-x-1/2 rounded-full border border-[#FF3D57]/50 px-5 py-2.5 text-xs font-semibold text-white shadow-crimson-glow lg:bottom-8">
          {toastMsg}
        </div>
      )}
    </div>
  );
};

export default App;

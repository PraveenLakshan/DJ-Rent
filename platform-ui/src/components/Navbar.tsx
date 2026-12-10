import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, Check, ChevronDown, Layers, Menu, Sparkles, X } from 'lucide-react';
import { t, UI_COPY } from '../data/translations';
import { DemoTier, Lang } from '../types/configurator';

interface NavbarProps {
  lang: Lang;
  onLangChange: (lang: Lang) => void;
  tier: DemoTier;
  onTierChange: (tier: DemoTier) => void;
  activeView: 'landing' | 'studio';
  onNavigateView: (view: 'landing' | 'studio', sectionId?: string) => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  lang,
  onLangChange,
  tier,
  onTierChange,
  activeView,
  onNavigateView,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [tierMenuOpen, setTierMenuOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setTierMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const handleAnchor = (sectionId: string) => {
    setMobileMenuOpen(false);
    if (activeView !== 'landing') {
      onNavigateView('landing', sectionId);
    } else {
      const el = document.getElementById(sectionId);
      el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const tierList: DemoTier[] = [1, 2, 3];

  return (
    <header
      className="sticky top-0 z-50 w-full border-b border-slate-200/80"
      style={{
        backgroundColor: 'rgba(255, 255, 255, 0.86)',
        backdropFilter: 'blur(22px) saturate(180%)',
        WebkitBackdropFilter: 'blur(22px) saturate(180%)',
      }}
    >
      <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between gap-3 px-4 sm:px-6">
        {/* Brand */}
        <button
          type="button"
          onClick={() => onNavigateView('landing')}
          className="group flex shrink-0 items-center gap-2.5 text-left"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-[#FF3355] to-[#E11D48] shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_6px_16px_-3px_rgba(225,29,72,0.42)] transition-transform group-hover:scale-105">
            <Sparkles className="h-3.5 w-3.5 text-white" />
          </span>
          <div className="leading-none">
            <span className="block font-heading text-sm font-extrabold tracking-tight text-[#0B101D]">
              {t(UI_COPY.brandName, lang)}
            </span>
            <span className="mt-0.5 hidden text-[9.5px] font-bold uppercase tracking-[0.22em] text-slate-400 sm:block">
              Stage Studio · LK
            </span>
          </div>
        </button>

        {/* Center Navigation Links (Desktop) */}
        <nav className="hidden items-center gap-1 lg:flex">
          <button
            type="button"
            onClick={() => handleAnchor('packages')}
            className="rounded-full px-3.5 py-1.5 text-[13px] font-semibold text-slate-600 transition hover:bg-slate-100 hover:text-[#0B101D]"
          >
            {t(UI_COPY.nav.packages, lang)}
          </button>
          <button
            type="button"
            onClick={() => handleAnchor('showroom')}
            className="rounded-full px-3.5 py-1.5 text-[13px] font-semibold text-slate-600 transition hover:bg-slate-100 hover:text-[#0B101D]"
          >
            {t(UI_COPY.nav.showroom, lang)}
          </button>
          <button
            type="button"
            onClick={() => onNavigateView('studio')}
            className={`rounded-full px-3.5 py-1.5 text-[13px] font-semibold transition ${
              activeView === 'studio'
                ? 'bg-[#0B101D] text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-100 hover:text-[#0B101D]'
            }`}
          >
            {t(UI_COPY.nav.studio, lang)}
          </button>
          <button
            type="button"
            onClick={() => handleAnchor('how-it-works')}
            className="rounded-full px-3.5 py-1.5 text-[13px] font-semibold text-slate-600 transition hover:bg-slate-100 hover:text-[#0B101D]"
          >
            {t(UI_COPY.nav.howItWorks, lang)}
          </button>
        </nav>

        {/* Right Controls: Demo Tier Switcher + Lang + CTA */}
        <div className="flex items-center gap-2">
          {/* Clean Segmented / Dropdown Demo Tier Pill */}
          <div ref={dropdownRef} className="relative hidden md:block">
            <button
              type="button"
              onClick={() => setTierMenuOpen((v) => !v)}
              className="flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50/90 px-3 py-1.5 text-xs font-medium text-slate-700 shadow-sm transition hover:border-slate-300 hover:bg-white"
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  tier === 3 ? 'bg-amber-500' : tier === 2 ? 'bg-[#E11D48]' : 'bg-sky-500'
                }`}
              />
              <span className="text-slate-500">Plan:</span>
              <span className="font-bold text-[#0B101D]">
                {tier === 1 ? 'Tier 1 · 2D' : tier === 2 ? 'Tier 2 · 3D' : 'Tier 3 · Pro 3D'}
              </span>
              <ChevronDown
                className={`h-3.5 w-3.5 text-slate-400 transition-transform ${
                  tierMenuOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {tierMenuOpen && (
              <div className="glass-studio absolute right-0 mt-2 w-64 rounded-2xl p-1.5">
                <div className="px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">
                  Client Demo Tier
                </div>
                {tierList.map((tId) => {
                  const active = tier === tId;
                  return (
                    <button
                      key={tId}
                      type="button"
                      onClick={() => {
                        onTierChange(tId);
                        setTierMenuOpen(false);
                      }}
                      className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left transition ${
                        active
                          ? 'bg-[#FFF1F3] text-[#0B101D]'
                          : 'text-slate-700 hover:bg-slate-100/80'
                      }`}
                    >
                      <div>
                        <span className="block text-xs font-bold text-[#0B101D]">
                          {UI_COPY.tiers[tId].en}
                        </span>
                        <span className="block text-[10.5px] text-slate-500">
                          {t(UI_COPY.tierDescriptions[tId], lang)}
                        </span>
                      </div>
                      {active && <Check className="h-4 w-4 text-[#E11D48]" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Minimal Language Toggle */}
          <div className="flex items-center rounded-full border border-slate-200 bg-slate-100/90 p-0.5">
            {(['en', 'si'] as Lang[]).map((l) => (
              <button
                key={l}
                type="button"
                onClick={() => onLangChange(l)}
                className={`rounded-full px-2.5 py-1 text-[11px] font-bold transition ${
                  lang === l
                    ? 'bg-white text-[#0B101D] shadow-sm'
                    : 'text-slate-500 hover:text-[#0B101D]'
                }`}
              >
                {l === 'en' ? 'EN' : 'සිං'}
              </button>
            ))}
          </div>

          {/* Primary CTA */}
          {activeView === 'landing' ? (
            <button
              type="button"
              onClick={() => onNavigateView('studio')}
              className="cta-crimson hidden items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-bold text-white sm:inline-flex"
            >
              <span>{t(UI_COPY.nav.buildCta, lang)}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onNavigateView('landing')}
              className="hidden items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 shadow-sm transition hover:border-slate-300 hover:bg-slate-50 hover:text-[#0B101D] sm:inline-flex"
            >
              {t(UI_COPY.nav.backHome, lang)}
            </button>
          )}

          {/* Mobile Menu Button */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 shadow-sm lg:hidden"
            aria-label="Toggle Menu"
          >
            {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Mobile / Tablet Dropdown */}
      {mobileMenuOpen && (
        <div className="border-t border-slate-200 bg-white/95 px-4 pb-5 pt-4 backdrop-blur-2xl lg:hidden">
          <div className="mb-4">
            <div className="mb-2 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.18em] text-slate-400">
              <Layers className="h-3 w-3 text-[#E11D48]" />
              Preview Demo Tier
            </div>
            <div className="grid grid-cols-3 gap-1.5 rounded-xl border border-slate-200 bg-slate-100 p-1">
              {tierList.map((tId) => (
                <button
                  key={tId}
                  type="button"
                  onClick={() => onTierChange(tId)}
                  className={`rounded-lg px-2 py-2 text-xs font-bold transition ${
                    tier === tId
                      ? 'bg-white text-[#0B101D] shadow-sm'
                      : 'text-slate-500 hover:text-[#0B101D]'
                  }`}
                >
                  Tier {tId}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => handleAnchor('packages')}
              className="control-well rounded-xl px-3 py-2.5 text-left text-xs font-semibold text-slate-700"
            >
              {t(UI_COPY.nav.packages, lang)}
            </button>
            <button
              type="button"
              onClick={() => handleAnchor('showroom')}
              className="control-well rounded-xl px-3 py-2.5 text-left text-xs font-semibold text-slate-700"
            >
              {t(UI_COPY.nav.showroom, lang)}
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onNavigateView('studio');
              }}
              className="control-well rounded-xl px-3 py-2.5 text-left text-xs font-semibold text-slate-700"
            >
              {t(UI_COPY.nav.studio, lang)}
            </button>
            <button
              type="button"
              onClick={() => handleAnchor('how-it-works')}
              className="control-well rounded-xl px-3 py-2.5 text-left text-xs font-semibold text-slate-700"
            >
              {t(UI_COPY.nav.howItWorks, lang)}
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              onNavigateView('studio');
            }}
            className="cta-crimson mt-3 flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-xs font-bold text-white"
          >
            <span>{t(UI_COPY.nav.buildCta, lang)}</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </header>
  );
};

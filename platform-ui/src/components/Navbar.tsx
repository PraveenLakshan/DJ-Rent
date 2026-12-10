import React from 'react';
import { Sparkles } from 'lucide-react';
import { t, UI_COPY } from '../data/translations';
import { DemoTier, Lang } from '../types/configurator';

interface NavbarProps {
  lang: Lang;
  onLangChange: (lang: Lang) => void;
  tier: DemoTier;
  onTierChange: (tier: DemoTier) => void;
}

const TIER_META: Record<
  DemoTier,
  {
    shortLabel: string;
    fullLabel: string;
    dotClass: string;
    activeRingClass: string;
  }
> = {
  1: {
    shortLabel: 'T1 · 2D',
    fullLabel: 'Tier 1 · 2D',
    dotClass: 'bg-sky-500',
    activeRingClass: 'ring-sky-500/20',
  },
  2: {
    shortLabel: 'T2 · 3D',
    fullLabel: 'Tier 2 · 3D',
    dotClass: 'bg-[#E11D48]',
    activeRingClass: 'ring-[#E11D48]/20',
  },
  3: {
    shortLabel: 'T3 · Pro',
    fullLabel: 'Tier 3 · Pro 3D',
    dotClass: 'bg-amber-500',
    activeRingClass: 'ring-amber-500/25',
  },
};

const TIER_LIST: DemoTier[] = [1, 2, 3];

export const Navbar: React.FC<NavbarProps> = ({
  lang,
  onLangChange,
  tier,
  onTierChange,
}) => {
  return (
    <header
      className="sticky top-0 z-50 w-full border-b border-slate-200/80"
      style={{
        backgroundColor: 'rgba(255, 255, 255, 0.88)',
        backdropFilter: 'blur(22px) saturate(180%)',
        WebkitBackdropFilter: 'blur(22px) saturate(180%)',
      }}
    >
      <div className="mx-auto flex h-14 max-w-[1600px] items-center justify-between gap-2 px-3 sm:px-6">
        {/* Left: Studio Brand */}
        <div className="flex shrink-0 items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-[#FF3355] to-[#E11D48] shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_6px_16px_-3px_rgba(225,29,72,0.42)]">
            <Sparkles className="h-3.5 w-3.5 text-white" />
          </span>
          <div className="hidden leading-none md:block">
            <span className="block font-heading text-sm font-extrabold tracking-tight text-[#0B101D]">
              {t(UI_COPY.brandName, lang)}
            </span>
            <span className="mt-0.5 block text-[9.5px] font-bold uppercase tracking-[0.22em] text-slate-400">
              Stage Studio · LK
            </span>
          </div>
        </div>

        {/* Center: Always-Visible Precision Tier Switcher */}
        <div
          role="group"
          aria-label="Select Studio Tier"
          className="flex min-w-0 items-center rounded-full border border-slate-200/90 bg-slate-100/90 p-1 shadow-[inset_0_1px_2px_rgba(15,23,42,0.04)]"
        >
          {TIER_LIST.map((tId) => {
            const active = tier === tId;
            const meta = TIER_META[tId];
            const desc = t(UI_COPY.tierDescriptions[tId], lang);
            return (
              <button
                key={tId}
                type="button"
                aria-pressed={active}
                title={`${meta.fullLabel} — ${desc}`}
                onClick={() => onTierChange(tId)}
                className={`flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1.5 text-[11px] font-bold transition-all sm:px-3.5 sm:text-xs ${
                  active
                    ? `bg-white text-[#0B101D] shadow-sm ring-1 ${meta.activeRingClass}`
                    : 'text-slate-500 hover:text-[#0B101D]'
                }`}
              >
                <span
                  className={`h-2 w-2 shrink-0 rounded-full transition-transform ${meta.dotClass} ${
                    active ? 'scale-110' : 'opacity-65'
                  }`}
                />
                <span className="sm:hidden">{meta.shortLabel}</span>
                <span className="hidden sm:inline">{meta.fullLabel}</span>
              </button>
            );
          })}
        </div>

        {/* Right: Compact Language Toggle */}
        <div className="flex shrink-0 items-center rounded-full border border-slate-200 bg-slate-100/90 p-0.5">
          {(['en', 'si'] as Lang[]).map((l) => (
            <button
              key={l}
              type="button"
              onClick={() => onLangChange(l)}
              className={`rounded-full px-2 py-1 text-[10.5px] font-bold transition sm:px-2.5 sm:text-[11px] ${
                lang === l
                  ? 'bg-white text-[#0B101D] shadow-sm'
                  : 'text-slate-500 hover:text-[#0B101D]'
              }`}
            >
              {l === 'en' ? 'EN' : 'සිං'}
            </button>
          ))}
        </div>
      </div>
    </header>
  );
};

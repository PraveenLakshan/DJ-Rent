import React, { useState } from 'react';
import { ArrowRight, Sparkles, Users } from 'lucide-react';
import { CURATED_PACKAGES } from '../../data/presets';
import { t, UI_COPY } from '../../data/translations';
import { EventPresetId, Lang } from '../../types/configurator';

interface HeroSectionProps {
  lang: Lang;
  onQuickLaunch: (presetId: EventPresetId, guests: number) => void;
}

export const HeroSection: React.FC<HeroSectionProps> = ({ lang, onQuickLaunch }) => {
  const [selectedPreset, setSelectedPreset] = useState<EventPresetId>('Wedding');
  const [guests, setGuests] = useState<number>(120);

  return (
    <section className="relative overflow-hidden border-b border-white/[0.06] bg-[#07090D]">
      {/* Atmospheric Concert Stage Light Beams & Radial Glows */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div
          className="absolute -top-44 left-1/2 h-[560px] w-[960px] -translate-x-1/2 rounded-full opacity-35 blur-[130px]"
          style={{
            background:
              'radial-gradient(circle, rgba(255,61,87,0.5) 0%, rgba(229,185,111,0.18) 45%, rgba(7,9,13,0) 75%)',
          }}
        />
        {/* Animated Stage Cones */}
        <div
          className="animate-beam-slow absolute -top-20 left-[18%] h-[580px] w-[220px] origin-top opacity-35 blur-2xl"
          style={{
            background: 'linear-gradient(180deg, rgba(255,61,87,0.42) 0%, rgba(255,61,87,0) 100%)',
            clipPath: 'polygon(42% 0%, 58% 0%, 100% 100%, 0% 100%)',
          }}
        />
        <div
          className="animate-beam-alt absolute -top-20 right-[18%] h-[580px] w-[240px] origin-top opacity-30 blur-2xl"
          style={{
            background: 'linear-gradient(180deg, rgba(229,185,111,0.38) 0%, rgba(229,185,111,0) 100%)',
            clipPath: 'polygon(42% 0%, 58% 0%, 100% 100%, 0% 100%)',
          }}
        />
        <div
          className="animate-beam-slow absolute -top-16 left-1/2 h-[540px] w-[260px] -translate-x-1/2 origin-top opacity-25 blur-3xl"
          style={{
            background: 'linear-gradient(180deg, rgba(34,211,238,0.3) 0%, rgba(34,211,238,0) 100%)',
            clipPath: 'polygon(40% 0%, 60% 0%, 100% 100%, 0% 100%)',
          }}
        />
        {/* Architectural subtle stage grid */}
        <div
          className="absolute inset-0 opacity-[0.06]"
          style={{
            backgroundImage:
              'linear-gradient(rgba(255,255,255,0.25) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.25) 1px, transparent 1px)',
            backgroundSize: '64px 64px',
            maskImage: 'radial-gradient(ellipse at 50% 35%, black 30%, transparent 78%)',
          }}
        />
      </div>

      <div className="relative mx-auto flex min-h-[calc(100vh-4rem)] max-w-[1320px] flex-col justify-center px-4 pb-16 pt-14 sm:px-6 lg:pb-24 lg:pt-20">
        {/* Eyebrow */}
        <div className="mx-auto mb-6 inline-flex items-center gap-2 rounded-full border border-[#E5B96F]/30 bg-[#E5B96F]/10 px-4 py-1.5 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#E5B96F]">
          <Sparkles className="h-3.5 w-3.5" />
          <span>{t(UI_COPY.hero.eyebrow, lang)}</span>
        </div>

        {/* Display Headline */}
        <h1 className="mx-auto max-w-4xl text-center font-display text-4xl font-extrabold leading-[1.06] tracking-tight text-white sm:text-6xl lg:text-7xl">
          <span className="block">{t(UI_COPY.hero.titleLine1, lang)}</span>
          <span className="mt-1 block bg-gradient-to-r from-white via-[#FFE2E6] to-[#FF3D57] bg-clip-text text-transparent">
            {t(UI_COPY.hero.titleLine2, lang)}
          </span>
        </h1>

        <p className="mx-auto mt-6 max-w-2xl text-center text-base leading-relaxed text-slate-300 sm:text-lg">
          {t(UI_COPY.hero.subtitle, lang)}
        </p>

        {/* Telemetry trust markers */}
        <div className="mx-auto mt-7 flex flex-wrap items-center justify-center gap-2.5 text-xs">
          <span className="tabular-nums-mono rounded-full border border-[#22D3EE]/25 bg-[#22D3EE]/10 px-3 py-1 text-[#22D3EE]">
            0.5m Modular LED Sizing
          </span>
          <span className="tabular-nums-mono rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-slate-300">
            2D Blueprint + Real-Time 3D
          </span>
          <span className="tabular-nums-mono rounded-full border border-[#E5B96F]/25 bg-[#E5B96F]/10 px-3 py-1 text-[#E5B96F]">
            Instant Itemised LKR Quote
          </span>
        </div>

        {/* Floating Glass Quick-Launch Dock */}
        <div className="glass-studio mx-auto mt-10 w-full max-w-4xl rounded-3xl p-4 shadow-2xl sm:p-5">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.45fr_0.95fr_auto] lg:items-center">
            {/* Event Type Chips */}
            <div>
              <span className="mb-2 block text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-400">
                {t(UI_COPY.hero.eventTypeLabel, lang)}
              </span>
              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                {CURATED_PACKAGES.map((pkg) => {
                  const active = selectedPreset === pkg.id;
                  return (
                    <button
                      key={pkg.id}
                      type="button"
                      onClick={() => setSelectedPreset(pkg.id)}
                      className={`rounded-xl border px-3 py-2.5 text-xs font-semibold transition sm:text-[13px] ${
                        active
                          ? 'border-[#FF3D57] bg-[#FF3D57]/15 text-white shadow-[0_0_20px_-6px_rgba(255,61,87,0.65)]'
                          : 'border-white/[0.08] bg-[#0B0E15] text-slate-300 hover:border-white/20 hover:text-white'
                      }`}
                    >
                      {t(pkg.name, lang)}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Guest Count Slider */}
            <div className="rounded-2xl border border-white/[0.07] bg-[#0B0E15]/80 px-4 py-3">
              <div className="mb-2 flex items-center justify-between text-xs">
                <span className="flex items-center gap-1.5 font-medium text-slate-400">
                  <Users className="h-3.5 w-3.5 text-[#22D3EE]" />
                  {t(UI_COPY.hero.guestsLabel, lang)}
                </span>
                <span className="tabular-nums-mono font-bold text-[#22D3EE]">
                  {guests} {lang === 'si' ? 'දෙනා' : 'Guests'}
                </span>
              </div>
              <input
                type="range"
                min={20}
                max={180}
                step={10}
                value={guests}
                onChange={(e) => setGuests(Number(e.target.value))}
                className="studio-slider"
                style={{ '--slider-pct': `${((guests - 20) / (180 - 20)) * 100}%` } as React.CSSProperties}
                aria-label="Guest Count"
              />
            </div>

            {/* Launch Button */}
            <button
              type="button"
              onClick={() => onQuickLaunch(selectedPreset, guests)}
              className="flex h-full min-h-[54px] items-center justify-center gap-2 rounded-2xl bg-[#FF3D57] px-6 py-3.5 text-sm font-bold text-white shadow-crimson-glow transition hover:bg-[#ff5168] active:scale-[0.98]"
            >
              <span>{t(UI_COPY.hero.launchBtn, lang)}</span>
              <ArrowRight className="h-4 w-4 shrink-0" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};

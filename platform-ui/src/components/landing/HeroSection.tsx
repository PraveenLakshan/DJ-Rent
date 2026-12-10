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
    <section className="relative overflow-hidden border-b border-slate-200/80 bg-gradient-to-b from-[#FFFFFF] via-[#F8F9FC] to-[#F3F5FA]">
      {/* Architectural Sunlit Studio Aurora & Subtle Drafting Grid */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div
          className="absolute -top-36 left-1/2 h-[540px] w-[1040px] -translate-x-1/2 rounded-full opacity-70 blur-[120px]"
          style={{
            background:
              'radial-gradient(circle, rgba(225,29,72,0.14) 0%, rgba(245,158,11,0.12) 42%, rgba(14,165,233,0.08) 72%, rgba(255,255,255,0) 88%)',
          }}
        />
        <div
          className="animate-beam-slow absolute -top-16 left-[16%] h-[520px] w-[240px] origin-top opacity-55 blur-2xl"
          style={{
            background: 'linear-gradient(180deg, rgba(225,29,72,0.16) 0%, rgba(225,29,72,0) 100%)',
            clipPath: 'polygon(42% 0%, 58% 0%, 100% 100%, 0% 100%)',
          }}
        />
        <div
          className="animate-beam-alt absolute -top-16 right-[16%] h-[520px] w-[240px] origin-top opacity-55 blur-2xl"
          style={{
            background: 'linear-gradient(180deg, rgba(217,119,6,0.16) 0%, rgba(217,119,6,0) 100%)',
            clipPath: 'polygon(42% 0%, 58% 0%, 100% 100%, 0% 100%)',
          }}
        />
        <div
          className="absolute inset-0 opacity-[0.35]"
          style={{
            backgroundImage:
              'linear-gradient(rgba(15,23,42,0.045) 1px, transparent 1px), linear-gradient(90deg, rgba(15,23,42,0.045) 1px, transparent 1px)',
            backgroundSize: '64px 64px',
            maskImage: 'radial-gradient(ellipse at 50% 35%, black 32%, transparent 78%)',
          }}
        />
      </div>

      <div className="relative mx-auto flex min-h-[calc(100vh-3.5rem)] max-w-[1320px] flex-col justify-center px-4 pb-16 pt-12 sm:px-6 lg:pb-20 lg:pt-16">
        {/* Eyebrow */}
        <div className="mx-auto mb-6 inline-flex items-center gap-2 rounded-full border border-amber-300/80 bg-amber-50/90 px-4 py-1.5 text-[11px] font-bold uppercase tracking-[0.2em] text-amber-800 shadow-sm">
          <Sparkles className="h-3.5 w-3.5 text-amber-600" />
          <span>{t(UI_COPY.hero.eyebrow, lang)}</span>
        </div>

        {/* Display Headline */}
        <h1 className="mx-auto max-w-4xl text-center font-display text-4xl font-extrabold leading-[1.06] tracking-tight text-[#0B101D] sm:text-6xl lg:text-7xl">
          <span className="block">{t(UI_COPY.hero.titleLine1, lang)}</span>
          <span className="mt-1 block bg-gradient-to-r from-[#E11D48] via-[#F43F5E] to-[#B45309] bg-clip-text text-transparent">
            {t(UI_COPY.hero.titleLine2, lang)}
          </span>
        </h1>

        <p className="mx-auto mt-6 max-w-2xl text-center text-base leading-relaxed text-slate-600 sm:text-lg">
          {t(UI_COPY.hero.subtitle, lang)}
        </p>

        {/* Telemetry trust markers */}
        <div className="mx-auto mt-7 flex flex-wrap items-center justify-center gap-2.5 text-xs font-semibold">
          <span className="tabular-nums-mono rounded-full border border-sky-200 bg-sky-50 px-3.5 py-1 text-sky-700">
            0.5m Modular LED Sizing
          </span>
          <span className="tabular-nums-mono rounded-full border border-slate-200 bg-white px-3.5 py-1 text-slate-700 shadow-sm">
            Indoor & Outdoor 2D + 3D Studio
          </span>
          <span className="tabular-nums-mono rounded-full border border-amber-200 bg-amber-50 px-3.5 py-1 text-amber-800">
            Instant Itemised LKR Quote
          </span>
        </div>

        {/* Floating Pearl-Glass Quick-Launch Dock */}
        <div className="glass-studio mx-auto mt-10 w-full max-w-4xl rounded-3xl p-4 sm:p-5">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.45fr_0.95fr_auto] lg:items-center">
            {/* Event Type Chips */}
            <div>
              <span className="mb-2 block text-[11px] font-bold uppercase tracking-[0.16em] text-slate-400">
                {t(UI_COPY.hero.eventTypeLabel, lang)}
              </span>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {CURATED_PACKAGES.map((pkg) => {
                  const active = selectedPreset === pkg.id;
                  return (
                    <button
                      key={pkg.id}
                      type="button"
                      onClick={() => setSelectedPreset(pkg.id)}
                      className={`rounded-xl px-3 py-2.5 text-xs font-bold transition sm:text-[13px] ${
                        active
                          ? 'studio-card-active text-[#0B101D]'
                          : 'studio-card text-slate-600 hover:text-[#0B101D]'
                      }`}
                    >
                      {t(pkg.name, lang)}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Guest Count Slider */}
            <div className="control-well rounded-2xl px-4 py-3">
              <div className="mb-2.5 flex items-center justify-between text-xs">
                <span className="flex items-center gap-1.5 font-semibold text-slate-600">
                  <Users className="h-3.5 w-3.5 text-sky-600" />
                  {t(UI_COPY.hero.guestsLabel, lang)}
                </span>
                <span className="tabular-nums-mono rounded-md border border-slate-200 bg-white px-2 py-0.5 font-bold text-sky-700 shadow-sm">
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
              className="cta-crimson flex h-full min-h-[54px] items-center justify-center gap-2 rounded-2xl px-6 py-3.5 text-sm font-bold text-white"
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

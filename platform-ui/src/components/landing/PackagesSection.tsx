import React from 'react';
import { ArrowRight, CheckCircle2, Crown, Sliders, Users } from 'lucide-react';
import { CURATED_PACKAGES, DEFAULT_CONFIG } from '../../data/presets';
import { formatLkr, t, UI_COPY } from '../../data/translations';
import { calculateQuote } from '../../engine/quoteEngine';
import { CuratedPackage, Lang, StageConfig } from '../../types/configurator';

interface PackagesSectionProps {
  lang: Lang;
  onCustomizePackage: (pkg: CuratedPackage) => void;
  onBookPackage: (pkg: CuratedPackage) => void;
}

export const PackagesSection: React.FC<PackagesSectionProps> = ({
  lang,
  onCustomizePackage,
  onBookPackage,
}) => {
  return (
    <section id="packages" className="border-b border-white/[0.06] bg-[#07090D] py-16 sm:py-24">
      <div className="mx-auto max-w-[1320px] px-4 sm:px-6">
        <div className="mb-10 flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#FF3D57]">
              {t(UI_COPY.packagesSection.eyebrow, lang)}
            </p>
            <h2 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
              {t(UI_COPY.packagesSection.title, lang)}
            </h2>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-400 sm:text-base">
              {t(UI_COPY.packagesSection.subtitle, lang)}
            </p>
          </div>
        </div>

        {/* 4-Card Luxury Bento Grid */}
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {CURATED_PACKAGES.map((pkg, idx) => {
            const fullCfg: StageConfig = { ...DEFAULT_CONFIG, ...pkg.config };
            const quote = calculateQuote(fullCfg);
            const isGold = pkg.accent === 'gold';
            const isCyan = pkg.accent === 'cyan';

            return (
              <article
                key={pkg.id}
                className={`group relative flex flex-col justify-between overflow-hidden rounded-3xl border bg-[#11151E] p-6 transition-all duration-300 hover:-translate-y-0.5 sm:p-7 ${
                  isGold
                    ? 'border-[#E5B96F]/30 hover:border-[#E5B96F]/60'
                    : isCyan
                      ? 'border-[#22D3EE]/25 hover:border-[#22D3EE]/50'
                      : 'border-white/[0.09] hover:border-[#FF3D57]/50'
                }`}
              >
                {/* Ambient corner radial */}
                <div
                  className="pointer-events-none absolute -right-16 -top-16 h-52 w-52 rounded-full opacity-20 blur-3xl transition-opacity group-hover:opacity-35"
                  style={{
                    backgroundColor: isGold ? '#E5B96F' : isCyan ? '#22D3EE' : '#FF3D57',
                  }}
                />

                <div className="relative">
                  {/* Header Badges */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold uppercase tracking-wider ${
                        isGold
                          ? 'border border-[#E5B96F]/35 bg-[#E5B96F]/15 text-[#E5B96F]'
                          : isCyan
                            ? 'border border-[#22D3EE]/30 bg-[#22D3EE]/10 text-[#22D3EE]'
                            : 'border border-[#FF3D57]/35 bg-[#FF3D57]/15 text-[#FF3D57]'
                      }`}
                    >
                      {isGold && <Crown className="h-3 w-3" />}
                      {t(pkg.categoryBadge, lang)}
                    </span>

                    <span className="tabular-nums-mono inline-flex items-center gap-1 rounded-full border border-white/[0.08] bg-[#0A0D14] px-2.5 py-1 text-[11px] text-slate-300">
                      <Users className="h-3 w-3 text-[#22D3EE]" />
                      {pkg.idealGuests}
                    </span>
                  </div>

                  {/* Title & Desc */}
                  <div className="mt-4 flex items-baseline justify-between gap-4">
                    <h3 className="font-display text-2xl font-extrabold text-white">
                      {t(pkg.name, lang)}
                    </h3>
                    <span className="tabular-nums-mono text-xs text-slate-500">
                      0{idx + 1}
                    </span>
                  </div>
                  <p className="mt-2 text-sm leading-relaxed text-slate-400">
                    {t(pkg.description, lang)}
                  </p>

                  {/* Gear Chips */}
                  <div className="mt-5 flex flex-wrap gap-2">
                    {pkg.gearChips.map((chip, cIdx) => (
                      <span
                        key={cIdx}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.08] bg-[#0A0D14] px-3 py-1.5 text-xs font-medium text-slate-200"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5 text-[#22D3EE]" />
                        {t(chip, lang)}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Footer Pricing & Dual CTAs */}
                <div className="relative mt-7 border-t border-white/[0.07] pt-5">
                  <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
                    <div>
                      <span className="block text-[11px] uppercase tracking-widest text-slate-400">
                        {t(UI_COPY.packagesSection.startingFrom, lang)}
                      </span>
                      <span className="tabular-nums-mono text-2xl font-bold text-white">
                        {formatLkr(quote.total, lang)}
                      </span>
                    </div>
                    <span className="tabular-nums-mono rounded-lg border border-[#22D3EE]/25 bg-[#22D3EE]/10 px-2.5 py-1 text-[11px] text-[#22D3EE]">
                      {quote.stats.kw} kW · {quote.stats.crew} Crew
                    </span>
                  </div>

                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <button
                      type="button"
                      onClick={() => onBookPackage(pkg)}
                      className="flex items-center justify-center gap-2 rounded-xl bg-[#FF3D57] px-4 py-3 text-xs font-bold text-white shadow-crimson-glow transition hover:bg-[#ff5168] sm:text-sm"
                    >
                      <span>{t(UI_COPY.packagesSection.bookBtn, lang)}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onCustomizePackage(pkg)}
                      className="flex items-center justify-center gap-2 rounded-xl border border-white/[0.14] bg-white/[0.04] px-4 py-3 text-xs font-semibold text-white transition hover:border-white/30 hover:bg-white/[0.09] sm:text-sm"
                    >
                      <Sliders className="h-3.5 w-3.5 text-[#E5B96F]" />
                      <span>{t(UI_COPY.packagesSection.customizeBtn, lang)}</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
};

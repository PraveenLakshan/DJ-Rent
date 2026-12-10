import React from 'react';
import { ArrowRight, CheckCircle2, Crown, MapPin, Sliders, Sparkles, Users } from 'lucide-react';
import { CURATED_PACKAGES, DEFAULT_CONFIG } from '../../data/presets';
import { formatLkr, t, UI_COPY } from '../../data/translations';
import { calculateQuote } from '../../engine/quoteEngine';
import { CuratedPackage, EventPresetId, Lang, StageConfig } from '../../types/configurator';

interface PackagesSectionProps {
  lang: Lang;
  onCustomizePackage: (pkg: CuratedPackage) => void;
  onBookPackage: (pkg: CuratedPackage) => void;
}

/** Bespoke architectural stage preview art for each of the 4 Event Plans */
const PlanStageArt: React.FC<{ id: EventPresetId; title: string }> = ({ id, title }) => {
  const palette: Record<
    EventPresetId,
    { bg1: string; bg2: string; accent: string; secondary: string; venueTag: string }
  > = {
    Wedding: {
      bg1: '#261A11',
      bg2: '#140D08',
      accent: '#F5C469',
      secondary: '#FFF3D6',
      venueTag: 'Indoor Ballroom · Pearl & Gold',
    },
    Corporate: {
      bg1: '#10203B',
      bg2: '#091224',
      accent: '#38BDF8',
      secondary: '#E0F2FE',
      venueTag: 'Indoor Keynote Hall · Titanium',
    },
    DJNight: {
      bg1: '#2A0E24',
      bg2: '#0E0A1A',
      accent: '#FF3D57',
      secondary: '#22D3EE',
      venueTag: 'Indoor Club Arena · Cyber Neon',
    },
    Concert: {
      bg1: '#1D153B',
      bg2: '#0B1328',
      accent: '#A855F7',
      secondary: '#34D399',
      venueTag: 'Outdoor Festival Lawn · Mainstage',
    },
  };

  const p = palette[id];

  return (
    <div
      className="relative mb-5 h-44 w-full overflow-hidden rounded-2xl border border-slate-200/80 shadow-inner"
      style={{
        background: `radial-gradient(circle at 50% 35%, ${p.bg1} 0%, ${p.bg2} 100%)`,
      }}
    >
      {/* Top Venue Pill */}
      <span className="absolute left-3 top-3 z-10 inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/10 px-2.5 py-1 text-[10px] font-semibold tracking-wide text-white/90 backdrop-blur-md">
        <MapPin className="h-2.5 w-2.5" style={{ color: p.accent }} />
        {p.venueTag}
      </span>

      {/* Bespoke Plan Stage Vector Preview */}
      <svg viewBox="0 0 420 176" className="h-full w-full">
        <defs>
          <radialGradient id={`halo-${id}`} cx="50%" cy="48%" r="48%">
            <stop offset="0%" stopColor={p.accent} stopOpacity="0.42" />
            <stop offset="100%" stopColor={p.accent} stopOpacity="0" />
          </radialGradient>
          <linearGradient id={`beam-${id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={p.secondary} stopOpacity="0.46" />
            <stop offset="100%" stopColor={p.accent} stopOpacity="0" />
          </linearGradient>
        </defs>

        <rect width="420" height="176" fill={`url(#halo-${id})`} />

        {/* Wedding Chandeliers / Corporate Light Ribs / Concert Arch / Club Lasers */}
        {id === 'Wedding' && (
          <g stroke="#F5C469" strokeOpacity="0.65">
            {[95, 210, 325].map((cx, i) => (
              <g key={i}>
                <line x1={cx} y1="0" x2={cx} y2="20" strokeWidth="1.2" />
                <ellipse cx={cx} cy="22" rx="16" ry="3.5" fill="none" strokeWidth="1.5" />
                <ellipse cx={cx} cy="27" rx="10" ry="2.5" fill="none" strokeWidth="1.2" />
              </g>
            ))}
            {/* Twin Warm Floral/Fairy Arch Columns */}
            <rect x="108" y="54" width="10" height="82" rx="5" fill="#FFF3D6" fillOpacity="0.24" stroke="#F5C469" />
            <rect x="302" y="54" width="10" height="82" rx="5" fill="#FFF3D6" fillOpacity="0.24" stroke="#F5C469" />
          </g>
        )}

        {id === 'Corporate' && (
          <g>
            {/* Keynote Angled Brushed Titanium Side Blades */}
            <polygon points="84,52 114,46 114,136 84,136" fill="#1E3A5F" stroke="#38BDF8" strokeOpacity="0.65" />
            <polygon points="336,52 306,46 306,136 336,136" fill="#1E3A5F" stroke="#38BDF8" strokeOpacity="0.65" />
            <line x1="99" y1="54" x2="99" y2="132" stroke="#38BDF8" strokeWidth="2" />
            <line x1="321" y1="54" x2="321" y2="132" stroke="#38BDF8" strokeWidth="2" />
          </g>
        )}

        {id === 'DJNight' && (
          <g>
            {/* Club Laser Fan + Angled Neon Cyber Blades */}
            {[-95, -55, -18, 18, 55, 95].map((dx, i) => (
              <line
                key={i}
                x1="210"
                y1="42"
                x2={210 + dx * 1.45}
                y2="140"
                stroke={i % 2 === 0 ? '#22D3EE' : '#FF3D57'}
                strokeOpacity="0.45"
                strokeWidth="1.5"
              />
            ))}
            <line x1="104" y1="58" x2="114" y2="134" stroke="#FF3D57" strokeWidth="3" />
            <line x1="92" y1="68" x2="102" y2="134" stroke="#22D3EE" strokeWidth="2.5" />
            <line x1="316" y1="58" x2="306" y2="134" stroke="#FF3D57" strokeWidth="3" />
            <line x1="328" y1="68" x2="318" y2="134" stroke="#22D3EE" strokeWidth="2.5" />
          </g>
        )}

        {id === 'Concert' && (
          <g>
            {/* Arched Stadium Touring Canopy + Flanking Line Array Towers */}
            <path
              d="M 62 46 Q 210 18 358 46"
              fill="none"
              stroke="#A855F7"
              strokeWidth="3"
              strokeOpacity="0.85"
            />
            {[0, 1, 2, 3, 4].map((k) => (
              <g key={k}>
                <rect x="66" y={52 + k * 9} width="20" height="7" rx="1.5" fill="#171E30" stroke="#64748B" strokeWidth="0.8" />
                <rect x="334" y={52 + k * 9} width="20" height="7" rx="1.5" fill="#171E30" stroke="#64748B" strokeWidth="0.8" />
              </g>
            ))}
          </g>
        )}

        {/* Overhead Truss Span */}
        <rect x="78" y="38" width="264" height="7" rx="2" fill="#1B2336" stroke="#475569" strokeWidth="1" />

        {/* Volumetric Light Cones */}
        {[122, 166, 210, 254, 298].map((bx, i) => (
          <polygon
            key={i}
            points={`${bx - 2},45 ${bx + 2},45 ${bx + 24},136 ${bx - 24},136`}
            fill={`url(#beam-${id})`}
          />
        ))}

        {/* Main LED Wall */}
        <rect
          x={id === 'Concert' ? 92 : 122}
          y="54"
          width={id === 'Concert' ? 236 : 176}
          height="78"
          rx="4"
          fill="#070B14"
          stroke={p.accent}
          strokeWidth="1.6"
        />

        {/* Equalizer / Wave Silhouette Inside Screen */}
        {Array.from({ length: 18 }).map((_, i) => {
          const sx = (id === 'Concert' ? 102 : 130) + i * (id === 'Concert' ? 12.2 : 9);
          const bh = 12 + ((i * 19 + 7) % 28);
          return (
            <rect
              key={i}
              x={sx}
              y={128 - bh}
              width="5"
              height={bh}
              rx="2"
              fill={p.accent}
              fillOpacity="0.55"
            />
          );
        })}

        {/* Screen Title */}
        <text
          x="210"
          y="86"
          textAnchor="middle"
          fill="#FFFFFF"
          fontSize="13"
          fontWeight="800"
          fontFamily="Plus Jakarta Sans, sans-serif"
        >
          {title}
        </text>

        {/* DJ Booth Monolith */}
        <rect x="176" y="114" width="68" height="22" rx="3" fill="#0F1523" stroke={p.accent} strokeWidth="1.4" />
        <rect x="182" y="119" width="56" height="12" rx="2" fill={p.accent} fillOpacity="0.38" />

        {/* Subwoofer Banks */}
        {[52, 344].map((sx, idx) => (
          <g key={idx}>
            <rect x={sx} y="114" width="24" height="22" rx="2" fill="#101624" stroke="#334155" />
            <rect x={sx} y="136" width="24" height="10" rx="2" fill="#0B101D" />
          </g>
        ))}

        {/* Stage Platform Deck */}
        <rect
          x="74"
          y="136"
          width="272"
          height="12"
          rx="2"
          fill={id === 'Wedding' ? '#F3EDE2' : '#151D2E'}
        />
        <rect x="76" y="140" width="268" height="2.5" fill={p.accent} />
      </svg>
    </div>
  );
};

export const PackagesSection: React.FC<PackagesSectionProps> = ({
  lang,
  onCustomizePackage,
  onBookPackage,
}) => {
  return (
    <section id="packages" className="border-b border-slate-200/80 bg-[#F7F8FB] py-16 sm:py-24">
      <div className="mx-auto max-w-[1320px] px-4 sm:px-6">
        <div className="mb-10 flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div>
            <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.2em] text-[#E11D48]">
              <Sparkles className="h-3.5 w-3.5" />
              {t(UI_COPY.packagesSection.eyebrow, lang)}
            </p>
            <h2 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-[#0B101D] sm:text-4xl">
              {t(UI_COPY.packagesSection.title, lang)}
            </h2>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-600 sm:text-base">
              {t(UI_COPY.packagesSection.subtitle, lang)}
            </p>
          </div>
        </div>

        {/* 4-Plan Signature Luxury Bento Grid */}
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          {CURATED_PACKAGES.map((pkg, idx) => {
            const fullCfg: StageConfig = { ...DEFAULT_CONFIG, ...pkg.config };
            const quote = calculateQuote(fullCfg);
            const isGold = pkg.accent === 'gold';
            const isCyan = pkg.accent === 'cyan';

            return (
              <article
                key={pkg.id}
                className={`group relative flex flex-col justify-between overflow-hidden rounded-3xl border bg-white p-6 shadow-luxury-card transition-all duration-300 hover:-translate-y-1 hover:shadow-xl sm:p-7 ${
                  isGold
                    ? 'border-amber-200/90 hover:border-amber-400'
                    : isCyan
                      ? 'border-sky-200/90 hover:border-sky-400'
                      : 'border-slate-200/90 hover:border-[#E11D48]/60'
                }`}
              >
                <div className="relative">
                  {/* Bespoke Stage Architecture Preview Header */}
                  <PlanStageArt id={pkg.id} title={fullCfg.title} />

                  {/* Header Badges */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold uppercase tracking-wider ${
                        isGold
                          ? 'border border-amber-300 bg-amber-50 text-amber-800'
                          : isCyan
                            ? 'border border-sky-200 bg-sky-50 text-sky-700'
                            : 'border border-rose-200 bg-rose-50 text-[#E11D48]'
                      }`}
                    >
                      {isGold && <Crown className="h-3 w-3 text-amber-600" />}
                      {t(pkg.categoryBadge, lang)}
                    </span>

                    <span className="tabular-nums-mono inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700">
                      <Users className="h-3 w-3 text-sky-600" />
                      {pkg.idealGuests}
                    </span>
                  </div>

                  {/* Title & Desc */}
                  <div className="mt-4 flex items-baseline justify-between gap-4">
                    <h3 className="font-display text-2xl font-extrabold text-[#0B101D]">
                      {t(pkg.name, lang)}
                    </h3>
                    <span className="tabular-nums-mono rounded-md bg-slate-100 px-2 py-0.5 text-xs font-bold text-slate-500">
                      PLAN 0{idx + 1}
                    </span>
                  </div>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">
                    {t(pkg.description, lang)}
                  </p>

                  {/* Gear Chips */}
                  <div className="mt-5 flex flex-wrap gap-2">
                    {pkg.gearChips.map((chip, cIdx) => (
                      <span
                        key={cIdx}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200/90 bg-[#F7F9FC] px-3 py-1.5 text-xs font-semibold text-slate-700"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                        {t(chip, lang)}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Footer Pricing & Dual CTAs */}
                <div className="relative mt-7 border-t border-slate-100 pt-5">
                  <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
                    <div>
                      <span className="block text-[11px] font-bold uppercase tracking-widest text-slate-400">
                        {t(UI_COPY.packagesSection.startingFrom, lang)}
                      </span>
                      <span className="tabular-nums-mono text-2xl font-extrabold text-[#0B101D]">
                        {formatLkr(quote.total, lang)}
                      </span>
                    </div>
                    <span className="tabular-nums-mono rounded-lg border border-sky-200 bg-sky-50 px-2.5 py-1 text-[11px] font-semibold text-sky-700">
                      {quote.stats.kw} kW · {quote.stats.crew} Crew
                    </span>
                  </div>

                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <button
                      type="button"
                      onClick={() => onBookPackage(pkg)}
                      className="cta-crimson flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-xs font-bold text-white sm:text-sm"
                    >
                      <span>{t(UI_COPY.packagesSection.bookBtn, lang)}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onCustomizePackage(pkg)}
                      className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs font-bold text-[#0B101D] transition hover:border-slate-300 hover:bg-slate-100 sm:text-sm"
                    >
                      <Sliders className="h-3.5 w-3.5 text-[#E11D48]" />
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

import React, { useState } from 'react';
import { Plus, Sparkles } from 'lucide-react';
import { SHOWROOM_ITEMS } from '../../data/catalogue';
import { formatLkr, t, UI_COPY } from '../../data/translations';
import { Lang, ShowroomCategory, ShowroomItem } from '../../types/configurator';

interface ShowroomSectionProps {
  lang: Lang;
  onTestItemInStudio: (item: ShowroomItem) => void;
}

const CATEGORIES: ShowroomCategory[] = ['all', 'led', 'sound', 'lighting', 'booth', 'fx'];

const GearIllustration: React.FC<{ type: ShowroomItem['svgType'] }> = ({ type }) => {
  switch (type) {
    case 'led-fine':
    case 'led-outdoor':
      return (
        <svg viewBox="0 0 220 110" className="h-28 w-full">
          <defs>
            <linearGradient id={`g-${type}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor={type === 'led-fine' ? '#F59E0B' : '#0EA5E9'} stopOpacity="0.85" />
              <stop offset="100%" stopColor="#E11D48" stopOpacity="0.7" />
            </linearGradient>
          </defs>
          <rect x="24" y="14" width="172" height="78" rx="6" fill="#0F172A" stroke="#334155" strokeWidth="2" />
          <rect x="30" y="20" width="160" height="66" rx="3" fill={`url(#g-${type})`} />
          {[1, 2, 3, 4, 5, 6, 7].map((i) => (
            <line key={i} x1={30 + i * 20} y1="20" x2={30 + i * 20} y2="86" stroke="#0F172A" strokeOpacity="0.35" />
          ))}
          {[1, 2].map((i) => (
            <line key={i} x1="30" y1={20 + i * 22} x2="190" y2={20 + i * 22} stroke="#0F172A" strokeOpacity="0.35" />
          ))}
          <rect x="16" y="94" width="188" height="6" rx="3" fill="#94A3B8" />
        </svg>
      );
    case 'sound-line':
    case 'sound-small':
      return (
        <svg viewBox="0 0 220 110" className="h-28 w-full">
          {[56, 126].map((x, idx) => (
            <g key={idx}>
              {[18, 44, 70].map((y, r) => (
                <g key={r}>
                  <rect x={x} y={y} width="38" height="22" rx="4" fill="#1E293B" stroke="#475569" strokeWidth="1.5" />
                  <circle cx={x + 19} cy={y + 11} r="7" fill="#0F172A" stroke="#38BDF8" strokeWidth="1.4" />
                  <circle cx={x + 19} cy={y + 11} r="2.5" fill="#E11D48" />
                </g>
              ))}
            </g>
          ))}
        </svg>
      );
    case 'light-moving':
    case 'light-full':
      return (
        <svg viewBox="0 0 220 110" className="h-28 w-full">
          <line x1="20" y1="18" x2="200" y2="18" stroke="#64748B" strokeWidth="4" strokeLinecap="round" />
          {[50, 110, 170].map((cx, i) => (
            <g key={i}>
              <polygon
                points={`${cx},26 ${cx - 26},102 ${cx + 26},102`}
                fill={i === 1 ? '#E11D48' : i === 0 ? '#0EA5E9' : '#F59E0B'}
                fillOpacity="0.28"
              />
              <rect x={cx - 8} y="16" width="16" height="12" rx="3" fill="#1E293B" stroke="#475569" />
            </g>
          ))}
        </svg>
      );
    case 'booth-pro':
    case 'booth-std':
      return (
        <svg viewBox="0 0 220 110" className="h-28 w-full">
          <rect x="44" y="34" width="132" height="58" rx="6" fill="#0F172A" stroke="#334155" strokeWidth="2" />
          <rect
            x="54"
            y="44"
            width="112"
            height="38"
            rx="4"
            fill={type === 'booth-pro' ? '#E11D48' : '#1E293B'}
            fillOpacity={type === 'booth-pro' ? '0.7' : '1'}
            stroke={type === 'booth-pro' ? '#FB7185' : '#475569'}
          />
          <circle cx="82" cy="28" r="7" fill="#1E293B" stroke="#0284C7" strokeWidth="1.5" />
          <circle cx="138" cy="28" r="7" fill="#1E293B" stroke="#0284C7" strokeWidth="1.5" />
          <rect x="98" y="24" width="24" height="8" rx="2" fill="#475569" />
        </svg>
      );
    case 'fx-laser':
      return (
        <svg viewBox="0 0 220 110" className="h-28 w-full">
          <rect x="94" y="14" width="32" height="12" rx="3" fill="#1E293B" stroke="#475569" />
          {[-68, -42, -16, 16, 42, 68].map((dx, i) => (
            <line
              key={i}
              x1="110"
              y1="26"
              x2={110 + dx}
              y2="102"
              stroke={i % 2 === 0 ? '#0284C7' : '#10B981'}
              strokeWidth="2.2"
              strokeOpacity="0.85"
            />
          ))}
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 220 110" className="h-28 w-full">
          <rect x="28" y="20" width="164" height="12" fill="none" stroke="#475569" strokeWidth="2.5" />
          <line x1="36" y1="32" x2="36" y2="96" stroke="#475569" strokeWidth="4" />
          <line x1="184" y1="32" x2="184" y2="96" stroke="#475569" strokeWidth="4" />
          {[0, 1, 2, 3, 4, 5, 6].map((i) => (
            <line
              key={i}
              x1={32 + i * 22}
              y1={i % 2 === 0 ? 20 : 32}
              x2={54 + i * 22}
              y2={i % 2 === 0 ? 32 : 20}
              stroke="#64748B"
              strokeWidth="1.8"
            />
          ))}
        </svg>
      );
  }
};

export const ShowroomSection: React.FC<ShowroomSectionProps> = ({ lang, onTestItemInStudio }) => {
  const [category, setCategory] = useState<ShowroomCategory>('all');

  const filtered =
    category === 'all'
      ? SHOWROOM_ITEMS
      : SHOWROOM_ITEMS.filter((item) => item.category === category);

  return (
    <section id="showroom" className="border-b border-slate-200/80 bg-[#FFFFFF] py-16 sm:py-24">
      <div className="mx-auto max-w-[1320px] px-4 sm:px-6">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-amber-700">
              {t(UI_COPY.showroomSection.eyebrow, lang)}
            </p>
            <h2 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-[#0B101D] sm:text-4xl">
              {t(UI_COPY.showroomSection.title, lang)}
            </h2>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-600 sm:text-base">
              {t(UI_COPY.showroomSection.subtitle, lang)}
            </p>
          </div>

          {/* Filterable Category Pills */}
          <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
            {CATEGORIES.map((cat) => {
              const active = category === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`shrink-0 rounded-full border px-4 py-2 text-xs font-bold transition sm:text-sm ${
                    active
                      ? 'border-[#0B101D] bg-[#0B101D] text-white shadow-md'
                      : 'border-slate-200 bg-slate-50 text-slate-600 hover:border-slate-300 hover:bg-white hover:text-[#0B101D]'
                  }`}
                >
                  {t(UI_COPY.showroomSection.categories[cat], lang)}
                </button>
              );
            })}
          </div>
        </div>

        {/* Equipment Grid */}
        <div className="mt-9 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((item) => (
            <div
              key={item.id}
              className="group flex flex-col justify-between rounded-3xl border border-slate-200/90 bg-white p-5 shadow-luxury-card transition hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-lg"
            >
              <div>
                {/* Visual Box */}
                <div className="relative mb-4 overflow-hidden rounded-2xl border border-slate-200/70 bg-gradient-to-b from-[#F8FAFC] to-[#EEF2F8] px-3 py-4">
                  {item.badge && (
                    <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-800 shadow-sm">
                      <Sparkles className="h-2.5 w-2.5 text-amber-600" />
                      {t(item.badge, lang)}
                    </span>
                  )}
                  <GearIllustration type={item.svgType} />
                </div>

                <h3 className="font-display text-lg font-extrabold text-[#0B101D]">
                  {t(item.name, lang)}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600 sm:text-sm">
                  {t(item.subtitle, lang)}
                </p>

                {/* Spec Badges */}
                <div className="mt-4 flex flex-wrap gap-1.5">
                  {item.specs.map((sp) => (
                    <span
                      key={sp.label}
                      className="tabular-nums-mono rounded-lg border border-sky-200/80 bg-sky-50/80 px-2.5 py-1 text-[11px] font-semibold text-sky-800"
                    >
                      <span className="text-slate-500">{sp.label}:</span> {sp.value}
                    </span>
                  ))}
                </div>
              </div>

              <div className="mt-5 flex items-center justify-between gap-3 border-t border-slate-100 pt-4">
                <div>
                  <span className="tabular-nums-mono block text-base font-extrabold text-[#0B101D]">
                    {formatLkr(item.dayRateLkr, lang)}
                  </span>
                  <span className="text-[11px] font-medium text-slate-500">{t(item.rateUnit, lang)}</span>
                </div>
                <button
                  type="button"
                  onClick={() => onTestItemInStudio(item)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-bold text-[#E11D48] transition hover:border-[#E11D48] hover:bg-[#E11D48] hover:text-white"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>{t(UI_COPY.showroomSection.testBtn, lang)}</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

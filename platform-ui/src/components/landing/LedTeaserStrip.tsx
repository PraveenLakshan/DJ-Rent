import React, { useState } from 'react';
import { ArrowRight, MonitorPlay, Sparkles } from 'lucide-react';
import { t, UI_COPY } from '../../data/translations';
import { Lang } from '../../types/configurator';

interface LedTeaserStripProps {
  lang: Lang;
  onLaunchWithLedText: (text: string, accentColor: string) => void;
}

const SAMPLE_PROMPTS = [
  { text: 'Nimal & Kamani', color: '#E5B96F' },
  { text: 'Annual Gala 2027', color: '#38BDF8' },
  { text: 'COLOMBO NIGHTS', color: '#FF3D57' },
];

export const LedTeaserStrip: React.FC<LedTeaserStripProps> = ({ lang, onLaunchWithLedText }) => {
  const [ledText, setLedText] = useState('Nimal & Kamani');
  const [accentColor, setAccentColor] = useState('#E5B96F');

  const bars = [38, 65, 82, 48, 92, 60, 74, 88, 52, 95, 70, 56, 86, 62, 78, 44, 68, 84, 50, 72, 90, 58, 76, 42];

  return (
    <section className="relative border-b border-slate-200/80 bg-[#FFFFFF] py-14 sm:py-20">
      <div className="mx-auto max-w-[1320px] px-4 sm:px-6">
        <div className="grid grid-cols-1 items-center gap-8 rounded-3xl border border-slate-200/90 bg-gradient-to-br from-[#F9FAFC] to-[#F1F4F9] p-6 shadow-luxury-card sm:p-8 lg:grid-cols-[1fr_1.2fr] lg:gap-12 lg:p-10">
          {/* Left Light Studio Controls */}
          <div>
            <div className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-sky-200 bg-sky-50 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.16em] text-sky-700">
              <MonitorPlay className="h-3.5 w-3.5" />
              <span>{t(UI_COPY.teaser.badge, lang)}</span>
            </div>

            <h2 className="font-display text-2xl font-extrabold leading-tight tracking-tight text-[#0B101D] sm:text-3xl">
              {t(UI_COPY.teaser.headline, lang)}
            </h2>

            <div className="mt-5">
              <input
                type="text"
                maxLength={32}
                value={ledText}
                onChange={(e) => setLedText(e.target.value)}
                placeholder={t(UI_COPY.teaser.placeholder, lang)}
                className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3.5 text-base font-semibold text-[#0B101D] placeholder-slate-400 shadow-sm outline-none transition focus:border-[#E11D48] focus:ring-4 focus:ring-[#E11D48]/10"
              />

              {/* Sample Quick Presets */}
              <div className="mt-3 flex flex-wrap items-center gap-2">
                {SAMPLE_PROMPTS.map((item) => (
                  <button
                    key={item.text}
                    type="button"
                    onClick={() => {
                      setLedText(item.text);
                      setAccentColor(item.color);
                    }}
                    className="flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-sm transition hover:border-slate-300 hover:text-[#0B101D]"
                  >
                    <span
                      className="h-2.5 w-2.5 rounded-full ring-2 ring-slate-100"
                      style={{ backgroundColor: item.color }}
                    />
                    {item.text}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={() => onLaunchWithLedText(ledText.trim() || 'LIVE STAGE', accentColor)}
              className="cta-crimson mt-6 inline-flex w-full items-center justify-center gap-2 rounded-2xl px-6 py-3.5 text-sm font-bold text-white sm:w-auto"
            >
              <Sparkles className="h-4 w-4" />
              <span>{t(UI_COPY.teaser.openBtn, lang)}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>

          {/* Right Framed Cinema LED Stage Theater Card */}
          <div className="relative overflow-hidden rounded-2xl border border-slate-300/80 bg-[#0D1322] p-4 shadow-2xl sm:p-6">
            <div
              className="pointer-events-none absolute -top-12 left-1/2 h-48 w-[85%] -translate-x-1/2 rounded-full opacity-40 blur-3xl transition-colors duration-500"
              style={{ backgroundColor: accentColor }}
            />

            {/* Top Telemetry Bar */}
            <div className="relative mb-3 flex items-center justify-between text-[11px]">
              <span className="tabular-nums-mono rounded-full border border-sky-400/35 bg-sky-400/15 px-2.5 py-0.5 font-semibold text-sky-300">
                10.0m × 4.0m · P2.9
              </span>
              <span className="tabular-nums-mono text-slate-300">3448 × 1379 px · 160 Panels</span>
            </div>

            {/* Truss & LED Screen */}
            <div className="relative mx-auto overflow-hidden rounded-xl border-2 border-[#273147] bg-[#070B14] shadow-2xl">
              <div className="flex h-3.5 items-center justify-around border-b border-white/10 bg-[#182032] px-4">
                {[0, 1, 2, 3, 4, 5].map((i) => (
                  <span
                    key={i}
                    className="h-1.5 w-3 rounded-full transition-colors duration-300"
                    style={{
                      backgroundColor: accentColor,
                      boxShadow: `0 0 10px ${accentColor}`,
                    }}
                  />
                ))}
              </div>

              <div className="relative flex h-44 items-center justify-center overflow-hidden px-4 sm:h-52">
                <div className="absolute inset-x-3 bottom-0 flex h-32 items-end justify-between gap-1 opacity-55">
                  {bars.map((h, i) => (
                    <div
                      key={i}
                      className="w-full origin-bottom rounded-t-sm transition-colors duration-500"
                      style={{
                        height: `${h}%`,
                        background: `linear-gradient(180deg, #FFFFFF 0%, ${accentColor} 65%, transparent 100%)`,
                        animation: `eqPulse ${1.3 + (i % 5) * 0.28}s ease-in-out infinite`,
                        animationDelay: `${i * 0.08}s`,
                      }}
                    />
                  ))}
                </div>

                <div
                  className="pointer-events-none absolute inset-0 opacity-30"
                  style={{
                    backgroundImage:
                      'linear-gradient(rgba(0,0,0,0.6) 1px, transparent 1px), linear-gradient(90deg, rgba(0,0,0,0.6) 1px, transparent 1px)',
                    backgroundSize: '18px 18px',
                  }}
                />

                <div className="relative z-10 text-center">
                  <p
                    className="break-words font-display text-2xl font-extrabold tracking-tight text-white sm:text-4xl"
                    style={{
                      textShadow: `0 0 24px ${accentColor}, 0 2px 10px rgba(0,0,0,0.9)`,
                    }}
                  >
                    {ledText.trim() || 'YOUR EVENT TITLE'}
                  </p>
                </div>
              </div>

              <div className="relative h-9 border-t border-white/10 bg-[#121828]">
                <div
                  className="mx-auto -mt-3.5 h-6 w-28 rounded-t-md border border-white/20 bg-[#192136] shadow-lg"
                  style={{
                    boxShadow: `0 -2px 16px -4px ${accentColor}`,
                  }}
                >
                  <div
                    className="mx-2 mt-1.5 h-2.5 rounded-sm opacity-85"
                    style={{ backgroundColor: accentColor }}
                  />
                </div>
                <div
                  className="absolute inset-x-0 bottom-0 h-1 transition-colors duration-500"
                  style={{ backgroundColor: accentColor }}
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

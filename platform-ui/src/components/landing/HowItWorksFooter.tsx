import React from 'react';
import { ArrowRight, ShieldCheck, Sparkles, Zap } from 'lucide-react';
import { t, UI_COPY } from '../../data/translations';
import { Lang } from '../../types/configurator';

interface HowItWorksFooterProps {
  lang: Lang;
  onOpenStudio: () => void;
}

export const HowItWorksFooter: React.FC<HowItWorksFooterProps> = ({ lang, onOpenStudio }) => {
  return (
    <>
      <section id="how-it-works" className="border-b border-slate-200/80 bg-[#F7F8FB] py-16 sm:py-24">
        <div className="mx-auto max-w-[1320px] px-4 sm:px-6">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#E11D48]">
              {t(UI_COPY.howItWorks.eyebrow, lang)}
            </p>
            <h2 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-[#0B101D] sm:text-4xl">
              {t(UI_COPY.howItWorks.title, lang)}
            </h2>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {UI_COPY.howItWorks.steps.map((step) => (
              <div
                key={step.num}
                className="relative rounded-3xl border border-slate-200/90 bg-white p-6 shadow-luxury-card"
              >
                <span className="tabular-nums-mono inline-flex h-10 w-10 items-center justify-center rounded-xl border border-rose-200 bg-rose-50 text-sm font-extrabold text-[#E11D48]">
                  {step.num}
                </span>
                <h3 className="mt-4 font-display text-lg font-extrabold text-[#0B101D]">
                  {t(step.title, lang)}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  {t(step.desc, lang)}
                </p>
              </div>
            ))}
          </div>

          {/* Credibility & Metrics Strip */}
          <div className="mt-12 grid grid-cols-1 gap-4 rounded-3xl border border-slate-200/90 bg-white p-6 shadow-luxury-card sm:grid-cols-3 sm:p-8">
            <div className="flex items-start gap-3.5">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-amber-200 bg-amber-50 text-amber-600">
                <Sparkles className="h-5 w-5" />
              </span>
              <div>
                <p className="tabular-nums-mono text-2xl font-extrabold text-[#0B101D]">500+</p>
                <p className="text-xs font-medium text-slate-500">
                  {lang === 'si' ? 'විවාහ, කෝපරේට් සහ ප්‍රසංග නිෂ්පාදන' : 'Weddings, corporate galas & live shows'}
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3.5">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-sky-200 bg-sky-50 text-sky-600">
                <Zap className="h-5 w-5" />
              </span>
              <div>
                <p className="tabular-nums-mono text-2xl font-extrabold text-[#0B101D]">&lt; 60 sec</p>
                <p className="text-xs font-medium text-slate-500">
                  {lang === 'si' ? 'ක්ෂණික දෘශ්‍ය ස්ටේජ් සහ මිල ඇස්තමේන්තුව' : 'From custom stage design to itemised LKR quote'}
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3.5">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-rose-200 bg-rose-50 text-[#E11D48]">
                <ShieldCheck className="h-5 w-5" />
              </span>
              <div>
                <p className="tabular-nums-mono text-2xl font-extrabold text-[#0B101D]">24h Tech</p>
                <p className="text-xs font-medium text-slate-500">
                  {lang === 'si' ? 'ඉංජිනේරු තහවුරු කිරීම සහ තාක්ෂණික පරීක්ෂාව' : 'Engineer availability & power verification'}
                </p>
              </div>
            </div>
          </div>

          {/* Closing Conversion Banner */}
          <div className="mt-12 flex flex-col items-start justify-between gap-6 rounded-3xl border border-rose-200/80 bg-gradient-to-r from-[#FFF5F7] via-[#FFFFFF] to-[#FEF9EE] p-7 shadow-luxury-card sm:flex-row sm:items-center sm:p-10">
            <div>
              <h3 className="font-display text-2xl font-extrabold text-[#0B101D] sm:text-3xl">
                {lang === 'si'
                  ? 'ඔබේ උත්සවයේ ස්ටේජ් එක දැන්ම සකසා බලන්න'
                  : 'Ready to design your event stage?'}
              </h3>
              <p className="mt-2 text-sm text-slate-600">
                {lang === 'si'
                  ? 'LED වෝල් ප්‍රමාණය, ලයිටින් සහ සවුන්ඩ් සජීවීව පරීක්ෂා කර කොටේෂන් එක WhatsApp කරගන්න.'
                  : 'Launch the live studio, preview indoor & outdoor stages, and share your setup link in one tap.'}
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenStudio}
              className="cta-crimson inline-flex shrink-0 items-center gap-2 rounded-2xl px-6 py-4 text-sm font-bold text-white"
            >
              <span>{t(UI_COPY.nav.buildCta, lang)}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </section>

      <footer className="bg-white py-10">
        <div className="mx-auto flex max-w-[1320px] flex-col items-center justify-between gap-4 px-4 text-xs text-slate-500 sm:flex-row sm:px-6">
          <div className="flex items-center gap-2">
            <span className="font-display font-extrabold text-[#0B101D]">[Brand Studio]</span>
            <span>·</span>
            <span>Colombo, Sri Lanka</span>
          </div>
          <p>{t(UI_COPY.studio.demoNotice, lang)}</p>
        </div>
      </footer>
    </>
  );
};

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
      <section id="how-it-works" className="border-b border-white/[0.06] bg-[#07090D] py-16 sm:py-24">
        <div className="mx-auto max-w-[1320px] px-4 sm:px-6">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#FF3D57]">
              {t(UI_COPY.howItWorks.eyebrow, lang)}
            </p>
            <h2 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
              {t(UI_COPY.howItWorks.title, lang)}
            </h2>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {UI_COPY.howItWorks.steps.map((step) => (
              <div
                key={step.num}
                className="relative rounded-3xl border border-white/[0.08] bg-[#11151E] p-6"
              >
                <span className="tabular-nums-mono inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#FF3D57]/30 bg-[#FF3D57]/10 text-sm font-bold text-[#FF3D57]">
                  {step.num}
                </span>
                <h3 className="mt-4 font-display text-lg font-bold text-white">
                  {t(step.title, lang)}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-400">
                  {t(step.desc, lang)}
                </p>
              </div>
            ))}
          </div>

          {/* Credibility & Metrics Strip */}
          <div className="mt-12 grid grid-cols-1 gap-4 rounded-3xl border border-white/[0.08] bg-gradient-to-r from-[#11151E] via-[#151A26] to-[#11151E] p-6 sm:grid-cols-3 sm:p-8">
            <div className="flex items-start gap-3.5">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E5B96F]/15 text-[#E5B96F]">
                <Sparkles className="h-5 w-5" />
              </span>
              <div>
                <p className="tabular-nums-mono text-2xl font-bold text-white">500+</p>
                <p className="text-xs text-slate-400">
                  {lang === 'si' ? 'විවාහ, කෝපරේට් සහ ප්‍රසංග නිෂ්පාදන' : 'Weddings, corporate galas & live shows'}
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3.5">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#22D3EE]/15 text-[#22D3EE]">
                <Zap className="h-5 w-5" />
              </span>
              <div>
                <p className="tabular-nums-mono text-2xl font-bold text-white">&lt; 60 sec</p>
                <p className="text-xs text-slate-400">
                  {lang === 'si' ? 'ක්ෂණික දෘශ්‍ය ස්ටේජ් සහ මිල ඇස්තමේන්තුව' : 'From custom stage design to itemised LKR quote'}
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3.5">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FF3D57]/15 text-[#FF3D57]">
                <ShieldCheck className="h-5 w-5" />
              </span>
              <div>
                <p className="tabular-nums-mono text-2xl font-bold text-white">24h Tech</p>
                <p className="text-xs text-slate-400">
                  {lang === 'si' ? 'ඉංජිනේරු තහවුරු කිරීම සහ තාක්ෂණික පරීක්ෂාව' : 'Engineer availability & power verification'}
                </p>
              </div>
            </div>
          </div>

          {/* Closing Conversion Banner */}
          <div className="mt-12 flex flex-col items-start justify-between gap-6 rounded-3xl border border-[#FF3D57]/30 bg-gradient-to-br from-[#1C1119] via-[#11151E] to-[#0B0E15] p-7 sm:flex-row sm:items-center sm:p-10">
            <div>
              <h3 className="font-display text-2xl font-extrabold text-white sm:text-3xl">
                {lang === 'si'
                  ? 'ඔබේ උත්සවයේ ස්ටේජ් එක දැන්ම සකසා බලන්න'
                  : 'Ready to design your event stage?'}
              </h3>
              <p className="mt-2 text-sm text-slate-300">
                {lang === 'si'
                  ? 'LED වෝල් ප්‍රමාණය, ලයිටින් සහ සවුන්ඩ් සජීවීව පරීක්ෂා කර කොටේෂන් එක WhatsApp කරගන්න.'
                  : 'Launch the live studio, upload your event visual onto the LED wall, and share the link in one tap.'}
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenStudio}
              className="inline-flex shrink-0 items-center gap-2 rounded-2xl bg-[#FF3D57] px-6 py-4 text-sm font-bold text-white shadow-crimson-glow transition hover:bg-[#ff5168]"
            >
              <span>{t(UI_COPY.nav.buildCta, lang)}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </section>

      <footer className="bg-[#05070B] py-10">
        <div className="mx-auto flex max-w-[1320px] flex-col items-center justify-between gap-4 px-4 text-xs text-slate-500 sm:flex-row sm:px-6">
          <div className="flex items-center gap-2">
            <span className="font-display font-bold text-slate-200">[Brand Studio]</span>
            <span>·</span>
            <span>Colombo, Sri Lanka</span>
          </div>
          <p>{t(UI_COPY.studio.demoNotice, lang)}</p>
        </div>
      </footer>
    </>
  );
};

import React, { useState } from 'react';
import {
  ArrowUpRight,
  CheckCircle2,
  Clock,
  Globe,
  Layers,
  Lock,
  Mail,
  Phone,
  Rocket,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { Lang } from '../types/configurator';

interface DemoClosedScreenProps {
  initialLang?: Lang;
}

const CDN_IMAGES = {
  heroStage:
    'https://images.unsplash.com/photo-1755428283580-f43377341bd9?auto=format&fit=crop&w=1400&q=85',
  crowdLights:
    'https://images.unsplash.com/photo-1780703913917-c605a6f260d1?auto=format&fit=crop&w=900&q=85',
  venueSpotlights:
    'https://images.unsplash.com/photo-1783497803748-ae0068bc9f3f?auto=format&fit=crop&w=900&q=85',
} as const;

export const DemoClosedScreen: React.FC<DemoClosedScreenProps> = ({ initialLang = 'en' }) => {
  const [lang, setLang] = useState<Lang>(initialLang);
  const [heroSrc, setHeroSrc] = useState<string>(CDN_IMAGES.heroStage);
  const isSi = lang === 'si';

  return (
    <div className="relative flex min-h-screen flex-col justify-between overflow-x-hidden bg-[#F7F8FC] text-[#0B101D]">
      {/* Subtle Architectural Light-Mode Dot Grid & Pearl/Gold/Crimson Ambient Washes */}
      <div
        className="pointer-events-none fixed inset-0 opacity-80"
        style={{
          backgroundImage: 'radial-gradient(rgba(15, 23, 42, 0.06) 1px, transparent 1px)',
          backgroundSize: '24px 24px',
        }}
      />
      <div
        className="pointer-events-none fixed -top-44 right-[-8%] h-[560px] w-[720px] rounded-full blur-[130px]"
        style={{
          background:
            'radial-gradient(circle, rgba(229,185,111,0.32) 0%, rgba(204,14,38,0.10) 48%, rgba(247,248,252,0) 76%)',
        }}
      />
      <div
        className="pointer-events-none fixed -bottom-48 left-[-8%] h-[500px] w-[640px] rounded-full blur-[130px]"
        style={{
          background:
            'radial-gradient(circle, rgba(56,189,248,0.14) 0%, rgba(229,185,111,0.16) 52%, rgba(247,248,252,0) 76%)',
        }}
      />

      {/* Sleek Frosted Top Navigation Bar */}
      <header className="relative z-20 w-full border-b border-slate-200/70 bg-white/75 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3.5">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-[#CC0E26] via-[#B40C21] to-[#870717] shadow-md shadow-rose-900/20 ring-1 ring-black/5">
              <span className="font-['Syne'] text-xl font-extrabold tracking-tight text-white">Q</span>
            </div>
            <div>
              <div className="flex items-center gap-1.5 text-sm font-extrabold tracking-tight text-[#0B101D] sm:text-[15.5px]">
                <span>QUINN GLOBAL</span>
                <span className="font-semibold text-slate-400">(Pvt) Ltd</span>
              </div>
              <div className="font-['JetBrains_Mono'] text-[10px] font-bold uppercase tracking-[0.2em] text-[#B4822C]">
                EVENT EXPERIENCE STUDIO · LK
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <div className="hidden items-center gap-2 rounded-full border border-amber-200/90 bg-amber-50/90 px-3.5 py-1.5 shadow-sm sm:inline-flex">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-amber-400 opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-amber-500" />
              </span>
              <span className="font-['JetBrains_Mono'] text-[10px] font-bold uppercase tracking-[0.14em] text-amber-800">
                {isSi ? 'ඇඩ්වාන්ස් ගෙවීම අපේක්ෂාවෙන්' : 'AWAITING KICKOFF ADVANCE'}
              </span>
            </div>

            <div className="flex items-center gap-1 rounded-full border border-slate-200/90 bg-white p-1 shadow-sm">
              <button
                type="button"
                onClick={() => setLang('en')}
                className={`rounded-full px-3 py-1 text-[11px] font-bold transition ${
                  !isSi
                    ? 'bg-[#0B101D] text-white shadow-sm'
                    : 'text-slate-500 hover:text-[#0B101D]'
                }`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => setLang('si')}
                className={`rounded-full px-3 py-1 text-[11px] font-bold transition ${
                  isSi
                    ? 'bg-[#0B101D] text-white shadow-sm'
                    : 'text-slate-500 hover:text-[#0B101D]'
                }`}
              >
                සිං
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Luxury Architectural Showcase Card */}
      <main className="relative z-10 mx-auto my-8 w-full max-w-6xl px-4 sm:px-6 lg:my-10 lg:px-8">
        <div className="relative overflow-hidden rounded-[34px] border border-white bg-white/90 p-5 shadow-[0_32px_95px_-28px_rgba(15,23,42,0.14)] ring-1 ring-slate-200/80 backdrop-blur-2xl sm:p-8 lg:p-11">
          {/* Subtle Brushed Champagne-Gold Top Accent Hairline */}
          <div className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-transparent via-[#D4A44C] to-transparent opacity-85" />

          <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-11">
            {/* LEFT COLUMN: Editorial Status, Milestone Roadmap & Agency Actions */}
            <div className="lg:col-span-7">
              {/* Elevated Dual Status Badges */}
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3.5 py-1.5 font-['JetBrains_Mono'] text-[10.5px] font-bold uppercase tracking-[0.13em] text-emerald-700 shadow-xs">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                  {isSi ? 'සේවාදායකයා අනුමත කළා' : 'CLIENT APPROVED'}
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-3.5 py-1.5 font-['JetBrains_Mono'] text-[10.5px] font-bold uppercase tracking-[0.13em] text-[#BE123C] shadow-xs">
                  <Lock className="h-3 w-3" />
                  {isSi ? 'ඩෙමෝ පිටුව වසා ඇත' : 'PROPOSAL DEMO CLOSED'}
                </span>
              </div>

              {/* Editorial Display Heading */}
              <h1 className="mt-5 font-['Plus_Jakarta_Sans'] text-3xl font-extrabold leading-[1.12] tracking-tight text-[#0B101D] sm:text-4xl lg:text-[42px]">
                {isSi ? (
                  <>
                    මෙම පෙරදසුන් ඩෙමෝ පිටුව{' '}
                    <span className="bg-gradient-to-r from-[#CC0E26] to-[#C5963E] bg-clip-text text-transparent">
                      නිල වශයෙන් වසා ඇත.
                    </span>
                  </>
                ) : (
                  <>
                    Proposal Demo Closed —{' '}
                    <span className="bg-gradient-to-r from-[#CC0E26] via-[#D92D46] to-[#B88428] bg-clip-text text-transparent">
                      Awaiting Kickoff Advance.
                    </span>
                  </>
                )}
              </h1>

              {/* Clean Title-Case Description */}
              <p className="mt-4 max-w-xl text-sm leading-relaxed text-slate-600 sm:text-[15px]">
                {isSi
                  ? 'මෙම අන්තර්ක්‍රියාකාරී 2D සහ 3D ස්ටේජ් පෙරදසුන් වෙබ් අඩවිය අපගේ සේවාදායකයාගේ ඇගයීම සඳහා පමණක් නිර්මාණය කරන ලදී. යෝජනාව දැන් නිල වශයෙන් අනුමත වී ඇති අතර, මූලික ඇඩ්වාන්ස් ගෙවීම ලැබුණු වහාම සම්පූර්ණ නිෂ්පාදන කටයුතු ආරම්භ කෙරේ — පොදු ඩෙමෝ ප්‍රවේශය දැන් වසා ඇත.'
                  : 'This Private 2D & Real-Time 3D Stage Experience Preview Was Crafted Exclusively For Client Proposal Evaluation. The Proposal Has Been Officially Approved, And Custom Development Will Commence Upon Receipt Of The Kickoff Advance — Public Preview Access Is Now Closed.'}
              </p>

              {/* Modern 3-Step Delivery Roadmap Cards */}
              <div className="mt-7 grid grid-cols-1 gap-3.5 sm:grid-cols-3">
                {/* Step 01: Completed */}
                <div className="relative overflow-hidden rounded-2xl border border-emerald-200/90 bg-gradient-to-b from-emerald-50/75 to-white p-4 shadow-sm">
                  <div className="flex items-center justify-between">
                    <span className="font-['JetBrains_Mono'] text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                      01 · DEMO
                    </span>
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    </span>
                  </div>
                  <div className="mt-2.5 text-xs font-extrabold text-[#0B101D]">
                    {isSi ? 'යෝජනාව අනුමතයි' : 'Proposal Approved'}
                  </div>
                  <div className="mt-0.5 text-[11px] font-medium text-slate-500">
                    {isSi ? 'Tier 2 · 3D තහවුරු විය' : 'Tier 2 · 3D Signed Off'}
                  </div>
                </div>

                {/* Step 02: Active Next Gate — Awaiting Advance */}
                <div className="relative overflow-hidden rounded-2xl border border-amber-300 bg-gradient-to-b from-amber-50/90 to-white p-4 shadow-md shadow-amber-900/5 ring-1 ring-amber-200/60">
                  <div className="flex items-center justify-between">
                    <span className="font-['JetBrains_Mono'] text-[10px] font-bold uppercase tracking-wider text-amber-800">
                      02 · KICKOFF
                    </span>
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-amber-100 text-amber-700">
                      <Clock className="h-3.5 w-3.5" />
                    </span>
                  </div>
                  <div className="mt-2.5 text-xs font-extrabold text-[#0B101D]">
                    {isSi ? 'ඇඩ්වාන්ස් අපේක්ෂාවෙන්' : 'Awaiting Advance'}
                  </div>
                  <div className="mt-0.5 text-[11px] font-medium text-amber-800/80">
                    {isSi ? 'ලැබුණු වහාම වැඩ ඇරඹේ' : 'Build Starts Upon Receipt'}
                  </div>
                </div>

                {/* Step 03: Scheduled Build & Launch */}
                <div className="relative overflow-hidden rounded-2xl border border-slate-200/90 bg-slate-50/75 p-4">
                  <div className="flex items-center justify-between">
                    <span className="font-['JetBrains_Mono'] text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      03 · DELIVERY
                    </span>
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white text-slate-400 ring-1 ring-slate-200">
                      <Rocket className="h-3.5 w-3.5" />
                    </span>
                  </div>
                  <div className="mt-2.5 text-xs font-extrabold text-slate-700">
                    {isSi ? 'නිෂ්පාදනය සහ දියත් කිරීම' : 'Build & Official Launch'}
                  </div>
                  <div className="mt-0.5 text-[11px] font-medium text-slate-500">
                    {isSi ? 'සති 6ක කාලරාමුව' : '6-Week Delivery Schedule'}
                  </div>
                </div>
              </div>

              {/* Approved Scope Feature Pills */}
              <div className="mt-5 flex flex-wrap items-center gap-2">
                {[
                  isSi ? '3D ස්ටේජ් පෙරදසුන' : 'Real-Time 3D Engine',
                  isSi ? 'අභිරුචි ඩාන්ස් ෆ්ලෝර්' : 'Custom Dance Floor',
                  isSi ? '3-පැනල් LED බූත්' : '3-Panel LED Booth',
                  isSi ? 'සිංහල / ඉංග්‍රීසි' : 'Bilingual EN / SI',
                  isSi ? 'ඇඩ්මින් පැනලය' : 'Advanced Admin Panel',
                ].map((chip) => (
                  <span
                    key={chip}
                    className="inline-flex items-center gap-1.5 rounded-full border border-slate-200/90 bg-white px-3 py-1.5 text-[11px] font-bold text-slate-700 shadow-xs"
                  >
                    <Sparkles className="h-3 w-3 text-[#C5963E]" />
                    {chip}
                  </span>
                ))}
              </div>

              {/* Agency Contact Action Row */}
              <div className="mt-7 border-t border-slate-200/80 pt-6">
                <p className="text-xs font-bold text-slate-500">
                  {isSi
                    ? 'ඔබේ ව්‍යාපාරය සඳහාද මෙවැනිම නවීන 3D වෙබ් පද්ධතියක් නිර්මාණය කරගැනීමට සම්බන්ධ වන්න:'
                    : 'Looking To Commission A Bespoke Interactive 3D Platform Or Need Authorized Project Access?'}
                </p>
                <div className="mt-3.5 flex flex-wrap items-center gap-2.5">
                  <a
                    href="mailto:contact@globalquinn.com"
                    className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-[#0B101D] to-[#1E293B] px-5 py-3 text-xs font-bold text-white shadow-lg shadow-slate-900/15 transition duration-200 hover:-translate-y-0.5 hover:from-[#CC0E26] hover:to-[#A60B1E]"
                  >
                    <Mail className="h-3.5 w-3.5" />
                    <span>contact@globalquinn.com</span>
                    <ArrowUpRight className="h-3.5 w-3.5 opacity-80" />
                  </a>
                  <a
                    href="tel:+94707087737"
                    className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-xs font-bold text-[#0B101D] shadow-sm transition hover:-translate-y-0.5 hover:border-slate-300 hover:bg-slate-50"
                  >
                    <Phone className="h-3.5 w-3.5 text-[#CC0E26]" />
                    <span>+94 70 708 7737</span>
                  </a>
                  <a
                    href="https://www.globalquinn.com"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-xs font-bold text-[#0B101D] shadow-sm transition hover:-translate-y-0.5 hover:border-slate-300 hover:bg-slate-50"
                  >
                    <Globe className="h-3.5 w-3.5 text-[#B4822C]" />
                    <span>globalquinn.com</span>
                  </a>
                </div>
              </div>
            </div>

            {/* RIGHT COLUMN: Gallery-Framed Visual Showcase (Crisp Frosted Pearl Overlays!) */}
            <div className="space-y-4 lg:col-span-5">
              {/* Primary Hero Visual Card inside Crisp White Gallery Mat */}
              <div className="rounded-[26px] border border-slate-200/90 bg-white p-2.5 shadow-[0_24px_55px_-20px_rgba(15,23,42,0.18)]">
                <div className="group relative aspect-[4/3] w-full overflow-hidden rounded-[20px] bg-gradient-to-br from-slate-900 via-[#1b1525] to-slate-800">
                  <img
                    src={heroSrc}
                    alt="Live DJ Stage Lighting And Event Production"
                    onError={() => {
                      if (heroSrc !== CDN_IMAGES.crowdLights) {
                        setHeroSrc(CDN_IMAGES.crowdLights);
                      }
                    }}
                    className="h-full w-full object-cover transition duration-700 group-hover:scale-105"
                  />
                  {/* Soft Editorial Scrim */}
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/60 via-transparent to-slate-950/30" />

                  {/* Top Floating Crisp Frosted White & Emerald Badges */}
                  <div className="absolute left-3 right-3 top-3 flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-white/95 px-3 py-1.5 font-['JetBrains_Mono'] text-[10px] font-bold uppercase tracking-wider text-[#0B101D] shadow-md backdrop-blur-md">
                      <Layers className="h-3 w-3 text-[#CC0E26]" />
                      TIER 2 · EXPERIENCE 3D
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2.5 py-1.5 font-['JetBrains_Mono'] text-[9.5px] font-bold uppercase tracking-wider text-white shadow-md">
                      <ShieldCheck className="h-3 w-3" />
                      APPROVED
                    </span>
                  </div>

                  {/* Bottom Floating Crisp White Telemetry Card */}
                  <div className="absolute bottom-3 left-3 right-3 rounded-2xl border border-white/80 bg-white/95 p-3.5 shadow-xl backdrop-blur-md">
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="truncate text-xs font-extrabold text-[#0B101D]">
                          {isSi
                            ? '3D ස්ටේජ් සහ ලයිටින් පද්ධතිය'
                            : 'Interactive Stage & Lighting Suite'}
                        </div>
                        <div className="mt-0.5 truncate text-[11px] font-semibold text-slate-500">
                          {isSi
                            ? 'සජීවී WebGL පෙරදසුන · ඇඩ්වාන්ස් ලැබුණු පසු ඇරඹේ'
                            : 'Real-Time WebGL · Ready For Kickoff'}
                        </div>
                      </div>
                      <span className="shrink-0 rounded-xl border border-amber-200 bg-amber-50 px-2.5 py-1 font-['JetBrains_Mono'] text-[10px] font-bold uppercase tracking-wide text-amber-800">
                        {isSi ? 'ඊළඟ: ඇඩ්වාන්ස්' : 'NEXT: ADVANCE'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Secondary Dual Gallery Cards inside Crisp White Mat Frames */}
              <div className="grid grid-cols-2 gap-3.5">
                <div className="rounded-[20px] border border-slate-200/90 bg-white p-2 shadow-md shadow-slate-900/5">
                  <div className="group relative aspect-[16/10] overflow-hidden rounded-[14px] bg-slate-900">
                    <img
                      src={CDN_IMAGES.crowdLights}
                      alt="Event Audience And Dance Floor Lighting"
                      className="h-full w-full object-cover transition duration-700 group-hover:scale-105"
                    />
                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/65 via-transparent to-transparent" />
                    <div className="absolute bottom-2 left-2 right-2">
                      <span className="inline-block rounded-lg bg-white/95 px-2.5 py-1 text-[10.5px] font-extrabold text-[#0B101D] shadow-sm backdrop-blur-sm">
                        {isSi ? 'සජීවී පේක්ෂකාගාරය' : 'Crowd & Dance Floor'}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="rounded-[20px] border border-slate-200/90 bg-white p-2 shadow-md shadow-slate-900/5">
                  <div className="group relative aspect-[16/10] overflow-hidden rounded-[14px] bg-slate-900">
                    <img
                      src={CDN_IMAGES.venueSpotlights}
                      alt="Stage Spotlights And Volumetric LED Rig"
                      className="h-full w-full object-cover transition duration-700 group-hover:scale-105"
                    />
                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/65 via-transparent to-transparent" />
                    <div className="absolute bottom-2 left-2 right-2">
                      <span className="inline-block rounded-lg bg-white/95 px-2.5 py-1 text-[10.5px] font-extrabold text-[#0B101D] shadow-sm backdrop-blur-sm">
                        {isSi ? 'LED සහ ලයිටින් රිග්' : 'LED & Lighting Rig'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Clean Architectural Footer */}
      <footer className="relative z-10 mx-auto flex w-full max-w-6xl flex-col items-center justify-between gap-2 px-4 pb-6 text-center font-['JetBrains_Mono'] text-[10.5px] font-medium text-slate-400 sm:flex-row sm:px-6 lg:px-8">
        <span>
          © {new Date().getFullYear()} QUINN GLOBAL (Pvt) Ltd · Gampaha, Western Province, Sri Lanka
        </span>
        <span className="text-slate-500">
          Private Client Proposal Archive · Status: Approved — Awaiting Advance
        </span>
      </footer>
    </div>
  );
};

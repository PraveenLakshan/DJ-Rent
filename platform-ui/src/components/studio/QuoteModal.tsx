import React, { useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  ExternalLink,
  FileText,
  MessageCircle,
  Sparkles,
  X,
} from 'lucide-react';
import { PAY_PLAN_OPTIONS } from '../../data/catalogue';
import { formatLkr, t, UI_COPY } from '../../data/translations';
import { buildWhatsAppUrl, formatQuoteSummary } from '../../engine/quoteEngine';
import { Lang, QuoteResult, SavedLead, StageConfig } from '../../types/configurator';

interface QuoteModalProps {
  open: boolean;
  onClose: () => void;
  config: StageConfig;
  quote: QuoteResult;
  lang: Lang;
  shareUrl: string;
  onExportPdf?: () => void;
  canExportPdf?: boolean;
}

const NEXT_STEPS = [
  { en: 'Request received with exact rig specs', si: 'සම්පූර්ණ සෙටප් විස්තරය ලැබුණා', time: 'Now' },
  { en: 'Engineer verifies availability & power', si: 'ලබාගත හැකිදැයි ඉංජිනේරු තහවුරු කිරීම', time: '< 24h' },
  { en: '30% advance holds your event date', si: '30% ඇඩ්වාන්ස් ගෙවා දිනය වෙන්කරන්න', time: 'Same day' },
  { en: 'Site check, setup & showtime', si: 'තාක්ෂණික පරීක්ෂාව සහ සෙටප්', time: 'Event day' },
];

export const QuoteModal: React.FC<QuoteModalProps> = ({
  open,
  onClose,
  config,
  quote,
  lang,
  shareUrl,
  onExportPdf,
  canExportPdf = true,
}) => {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [date, setDate] = useState(config.date || '');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [savedLead, setSavedLead] = useState<SavedLead | null>(null);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !phone.trim()) {
      setError(
        lang === 'si'
          ? 'කරුණාකර ඔබේ නම සහ දුරකථන අංකය ඇතුළත් කරන්න.'
          : 'Please enter your name and phone / WhatsApp number.',
      );
      return;
    }
    setError('');

    const now = new Date();
    const ref = `QG-${String(now.getFullYear()).slice(2)}${String(now.getMonth() + 1).padStart(
      2,
      '0',
    )}${String(now.getDate()).padStart(2, '0')}-${Math.random()
      .toString(36)
      .slice(2, 6)
      .toUpperCase()}`;

    const cfgWithDate: StageConfig = { ...config, date: date || config.date };
    const summaryText = formatQuoteSummary(cfgWithDate, quote, lang);
    const fullMessage = `${summaryText}\n\nRef: ${ref}\nPayment Plan: ${t(
      PAY_PLAN_OPTIONS[config.pay],
      lang,
    )}\nClient: ${name.trim()} · ${phone.trim()}${email.trim() ? ` · ${email.trim()}` : ''}${
      note.trim() ? `\nNotes: ${note.trim()}` : ''
    }\nSetup Link: ${shareUrl}`;

    const lead: SavedLead = {
      ref,
      name: name.trim(),
      phone: phone.trim(),
      email: email.trim(),
      note: note.trim(),
      date: date || config.date,
      createdAt: now.toISOString(),
      total: quote.total,
      isComplex: quote.isComplex,
      low: quote.low,
      high: quote.high,
      shareUrl,
      summaryText: fullMessage,
    };

    try {
      const existing = JSON.parse(localStorage.getItem('brand_studio_leads') || '[]') as SavedLead[];
      existing.push(lead);
      localStorage.setItem('brand_studio_leads', JSON.stringify(existing));
    } catch {
      // Ignore storage quota errors
    }

    setSavedLead(lead);
  };

  const resetAndClose = () => {
    setSavedLead(null);
    setError('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
    >
      <div className="relative max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-3xl border border-white/[0.12] bg-[#11151E] p-6 shadow-2xl">
        <button
          type="button"
          onClick={resetAndClose}
          className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-white/[0.04] text-slate-400 transition hover:bg-white/10 hover:text-white"
          aria-label="Close"
        >
          <X className="h-4 w-4" />
        </button>

        {!savedLead ? (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E5B96F]/30 bg-[#E5B96F]/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-widest text-[#E5B96F]">
                <Sparkles className="h-3 w-3" />
                {quote.isComplex ? t(UI_COPY.studio.estRange, lang) : t(UI_COPY.studio.exactQuoteBadge, lang)}
              </span>
              <h3 className="mt-3 font-display text-2xl font-extrabold text-white">
                {t(UI_COPY.modal.title, lang)}
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-400 sm:text-sm">
                {t(UI_COPY.modal.subtitle, lang)}
              </p>
            </div>

            {/* Compact Price + Telemetry Recap */}
            <div className="rounded-2xl border border-white/[0.08] bg-[#07090D] p-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="text-xs uppercase tracking-wider text-slate-400">
                  {config.title || 'Custom Stage Setup'}
                </span>
                <span className="tabular-nums-mono text-lg font-bold text-white">
                  {quote.isComplex
                    ? `${formatLkr(quote.low, lang)} – ${formatLkr(quote.high, lang)}`
                    : formatLkr(quote.total, lang)}
                </span>
              </div>
              <div className="mt-2 flex flex-wrap gap-2 text-[11px]">
                <span className="tabular-nums-mono rounded-md bg-[#22D3EE]/10 px-2 py-0.5 text-[#22D3EE]">
                  {config.ledW > 0 ? `${config.ledW.toFixed(1)}×${config.ledH.toFixed(1)}m P${config.pitch}` : 'No LED'}
                </span>
                <span className="tabular-nums-mono rounded-md bg-white/[0.06] px-2 py-0.5 text-slate-300">
                  {quote.stats.kw} kW · {quote.stats.crew} Crew
                </span>
                <span className="rounded-md bg-[#E5B96F]/10 px-2 py-0.5 text-[#E5B96F]">
                  {t(PAY_PLAN_OPTIONS[config.pay], lang)}
                </span>
              </div>
            </div>

            <div className="space-y-3">
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={t(UI_COPY.modal.namePlaceholder, lang)}
                className="w-full rounded-xl border border-white/[0.1] bg-[#07090D] px-3.5 py-3 text-sm text-white placeholder-slate-500 outline-none focus:border-[#FF3D57]"
              />
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <input
                  type="tel"
                  inputMode="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder={t(UI_COPY.modal.phonePlaceholder, lang)}
                  className="w-full rounded-xl border border-white/[0.1] bg-[#07090D] px-3.5 py-3 text-sm text-white placeholder-slate-500 outline-none focus:border-[#FF3D57]"
                />
                <div className="relative">
                  <Calendar className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                  <input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full rounded-xl border border-white/[0.1] bg-[#07090D] py-3 pl-9 pr-3 text-sm text-white outline-none focus:border-[#FF3D57]"
                  />
                </div>
              </div>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={t(UI_COPY.modal.emailPlaceholder, lang)}
                className="w-full rounded-xl border border-white/[0.1] bg-[#07090D] px-3.5 py-3 text-sm text-white placeholder-slate-500 outline-none focus:border-[#FF3D57]"
              />
              <textarea
                rows={2}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder={t(UI_COPY.modal.venuePlaceholder, lang)}
                className="w-full rounded-xl border border-white/[0.1] bg-[#07090D] px-3.5 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-[#FF3D57]"
              />
            </div>

            {error && (
              <p className="rounded-xl border border-[#FF3D57]/40 bg-[#FF3D57]/10 px-3 py-2 text-xs text-[#FF8898]">
                {error}
              </p>
            )}

            <div className="flex flex-col gap-2.5 pt-1 sm:flex-row">
              <button
                type="submit"
                className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#FF3D57] px-4 py-3.5 text-sm font-bold text-white shadow-crimson-glow transition hover:bg-[#ff5168]"
              >
                <MessageCircle className="h-4 w-4" />
                <span>{t(UI_COPY.modal.submit, lang)}</span>
              </button>
              <button
                type="button"
                onClick={resetAndClose}
                className="rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3.5 text-sm font-semibold text-slate-300 transition hover:bg-white/[0.08]"
              >
                {t(UI_COPY.modal.cancel, lang)}
              </button>
            </div>
          </form>
        ) : (
          <div className="space-y-5">
            <div className="flex items-start gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-400">
                <CheckCircle2 className="h-6 w-6" />
              </span>
              <div>
                <h3 className="font-display text-xl font-extrabold text-white">
                  {t(UI_COPY.modal.successTitle, lang)}
                </h3>
                <p className="tabular-nums-mono mt-0.5 text-sm font-bold text-[#FF3D57]">
                  {savedLead.ref}
                </p>
              </div>
            </div>

            <div className="rounded-2xl border border-white/[0.08] bg-[#07090D] p-4 text-xs text-slate-300">
              <div className="flex justify-between">
                <span className="text-slate-400">Client</span>
                <span className="font-semibold text-white">
                  {savedLead.name} · {savedLead.phone}
                </span>
              </div>
              <div className="mt-1.5 flex justify-between">
                <span className="text-slate-400">Estimate</span>
                <span className="tabular-nums-mono font-bold text-white">
                  {savedLead.isComplex
                    ? `${formatLkr(savedLead.low, lang)} – ${formatLkr(savedLead.high, lang)}`
                    : formatLkr(savedLead.total, lang)}
                </span>
              </div>
              {savedLead.date && (
                <div className="mt-1.5 flex justify-between">
                  <span className="text-slate-400">Event Date</span>
                  <span className="tabular-nums-mono text-[#22D3EE]">{savedLead.date}</span>
                </div>
              )}
            </div>

            <ol className="space-y-2.5 text-xs">
              {NEXT_STEPS.map((st, idx) => (
                <li key={idx} className="flex items-center justify-between gap-2 text-slate-300">
                  <span className="flex items-center gap-2.5">
                    <span className="tabular-nums-mono flex h-5 w-5 items-center justify-center rounded-full bg-white/[0.08] text-[10px] font-bold text-white">
                      {idx + 1}
                    </span>
                    <span>{lang === 'si' ? st.si : st.en}</span>
                  </span>
                  <span className="tabular-nums-mono text-[11px] text-slate-500">{st.time}</span>
                </li>
              ))}
            </ol>

            <div className="flex flex-col gap-2.5 sm:flex-row">
              <a
                href={buildWhatsAppUrl(savedLead.summaryText)}
                target="_blank"
                rel="noopener noreferrer"
                className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#FF3D57] px-4 py-3.5 text-sm font-bold text-white shadow-crimson-glow transition hover:bg-[#ff5168]"
              >
                <MessageCircle className="h-4 w-4" />
                <span>{t(UI_COPY.modal.openWhatsapp, lang)}</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>

              {canExportPdf && onExportPdf && (
                <button
                  type="button"
                  onClick={onExportPdf}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.05] px-4 py-3.5 text-sm font-semibold text-white transition hover:bg-white/10"
                >
                  <FileText className="h-4 w-4 text-[#E5B96F]" />
                  <span>PDF</span>
                </button>
              )}

              <button
                type="button"
                onClick={resetAndClose}
                className="rounded-xl border border-white/10 px-4 py-3.5 text-sm font-semibold text-slate-300 hover:bg-white/[0.05]"
              >
                {t(UI_COPY.modal.close, lang)}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

import {
  BOOTH_OPTIONS,
  DANCE_FLOOR_OPTIONS,
  EXTRA_OPTIONS,
  LED_PITCH_OPTIONS,
  LIGHTING_OPTIONS,
  PRICING_RULES,
  SOUND_OPTIONS,
  TRANSPORT_ZONES,
} from '../data/catalogue';
import { formatLkr, t } from '../data/translations';
import {
  ComplexityReason,
  Lang,
  LightId,
  PackageVariant,
  QuoteLine,
  QuoteResult,
  SmartAddon,
  SoundId,
  StageConfig,
  TechnicalStats,
} from '../types/configurator';

const SOUND_LADDER: SoundId[] = ['none', 's', 'm', 'l'];
const LIGHT_LADDER: LightId[] = ['none', 'par', 'moving', 'full'];

/** Snap any meter value cleanly to 0.5m LED cabinet increments. */
export function snapLedDimension(meters: number, min: number, max: number): number {
  const snapped = Math.round(meters / PRICING_RULES.panelSizeM) * PRICING_RULES.panelSizeM;
  return Math.max(min, Math.min(max, snapped));
}

export function computeTechnicalStats(cfg: StageConfig): TechnicalStats {
  const ledW = cfg.ledW > 0 ? snapLedDimension(cfg.ledW, 0, 12) : 0;
  const ledH = cfg.ledW > 0 ? snapLedDimension(cfg.ledH, 2, 5) : 0;
  const areaSqm = Number((ledW * ledH).toFixed(2));
  const panelsW = Math.round(ledW / PRICING_RULES.panelSizeM);
  const panelsH = Math.round(ledH / PRICING_RULES.panelSizeM);
  const totalPanels = panelsW * panelsH;

  const pitchMm = Number(cfg.pitch);
  const resW = ledW > 0 ? Math.round((ledW * 1000) / pitchMm) : 0;
  const resH = ledW > 0 ? Math.round((ledH * 1000) / pitchMm) : 0;
  const minViewDistM = LED_PITCH_OPTIONS[cfg.pitch].minViewDistM;

  const extrasWatts = cfg.extras.reduce((sum, ex) => sum + EXTRA_OPTIONS[ex].watts, 0);
  const dfAreaSqm = cfg.dfStyle !== 'none' ? cfg.dfW * cfg.dfD : 0;
  const dfWatts = dfAreaSqm * DANCE_FLOOR_OPTIONS[cfg.dfStyle].wattsPerSqm;
  const totalWatts =
    areaSqm * 350 +
    LIGHTING_OPTIONS[cfg.lights].watts +
    SOUND_OPTIONS[cfg.sound].watts +
    BOOTH_OPTIONS[cfg.booth].watts +
    dfWatts +
    extrasWatts;

  const kw = Number((totalWatts / 1000).toFixed(1));
  const crew =
    2 +
    (areaSqm >= 20 ? 1 : 0) +
    (cfg.lights === 'full' || cfg.sound === 'l' ? 1 : 0);

  return {
    areaSqm,
    panelsW,
    panelsH,
    totalPanels,
    resW,
    resH,
    minViewDistM,
    kw,
    generatorAdvised: kw > PRICING_RULES.generatorThresholdKw,
    crew,
  };
}

export function calculateQuote(cfg: StageConfig): QuoteResult {
  const stats = computeTechnicalStats(cfg);
  const days = cfg.days;
  const dayFactor = 1 + (1 - PRICING_RULES.multiDayDiscount) * (days - 1);
  const daySuffix = days > 1 ? ` ×${days}d` : '';

  const lines: QuoteLine[] = [];
  const pushLine = (id: string, en: string, si: string, amount: number, detail?: string) => {
    if (amount > 0) {
      lines.push({ id, label: { en, si }, amount: Math.round(amount), detail });
    }
  };

  // 1. LED Wall (panel-snapped area × rate × pitch multiplier × multi-day factor)
  if (stats.areaSqm > 0) {
    const pitchInfo = LED_PITCH_OPTIONS[cfg.pitch];
    const ledCost = stats.areaSqm * PRICING_RULES.ledPerSqmLkr * pitchInfo.multiplier * dayFactor;
    pushLine(
      'led',
      `LED Wall ${cfg.ledW.toFixed(1)}×${cfg.ledH.toFixed(1)}m · ${pitchInfo.shortLabel}${daySuffix}`,
      `LED වෝල් ${cfg.ledW.toFixed(1)}×${cfg.ledH.toFixed(1)}m · ${pitchInfo.shortLabel}${daySuffix}`,
      ledCost,
      `${stats.totalPanels} panels (${stats.panelsW}×${stats.panelsH})`,
    );
  }

  // 2. Stage deck
  const stageCost = cfg.stW * PRICING_RULES.stagePerMLkr * dayFactor;
  pushLine(
    'stage',
    `Stage Platform ${cfg.stW}m${daySuffix}`,
    `ස්ටේජ් ප්ලැට්ෆෝම් ${cfg.stW}m${daySuffix}`,
    stageCost,
  );

  // 2B. Custom Dance Floor
  if (cfg.dfStyle !== 'none') {
    const dfOpt = DANCE_FLOOR_OPTIONS[cfg.dfStyle];
    const dfArea = Number((cfg.dfW * cfg.dfD).toFixed(1));
    const dfCost = dfArea * dfOpt.ratePerSqmLkr * dayFactor;
    pushLine(
      'dancefloor',
      `Dance Floor · ${dfOpt.label.en} (${cfg.dfW}×${cfg.dfD}m)${daySuffix}`,
      `ඩාන්ස් ෆ්ලෝර් · ${dfOpt.label.si} (${cfg.dfW}×${cfg.dfD}m)${daySuffix}`,
      dfCost,
      `${dfArea} m²`,
    );
  }

  // 3. DJ Booth
  if (cfg.booth !== 'none') {
    const b = BOOTH_OPTIONS[cfg.booth];
    pushLine('booth', `${b.label.en}${daySuffix}`, `${b.label.si}${daySuffix}`, b.priceLkr * dayFactor);
  }

  // 4. Sound System
  if (cfg.sound !== 'none') {
    const s = SOUND_OPTIONS[cfg.sound];
    pushLine(
      'sound',
      `Sound · ${s.label.en}${daySuffix}`,
      `සවුන්ඩ් · ${s.label.si}${daySuffix}`,
      s.priceLkr * dayFactor,
    );
  }

  // 5. Lighting
  if (cfg.lights !== 'none') {
    const l = LIGHTING_OPTIONS[cfg.lights];
    pushLine(
      'lights',
      `Lighting · ${l.label.en}${daySuffix}`,
      `ලයිටින් · ${l.label.si}${daySuffix}`,
      l.priceLkr * dayFactor,
    );
  }

  // 6. Extras
  for (const ex of cfg.extras) {
    const opt = EXTRA_OPTIONS[ex];
    pushLine(`ex-${ex}`, `${opt.label.en}${daySuffix}`, `${opt.label.si}${daySuffix}`, opt.priceLkr * dayFactor);
  }

  // 7. Technical Crew
  const crewCost = stats.crew * PRICING_RULES.crewDayRateLkr * days;
  pushLine(
    'crew',
    `Technical Crew (${stats.crew} × ${days}d)`,
    `තාක්ෂණික කණ්ඩායම (${stats.crew} × දින ${days})`,
    crewCost,
  );

  // 8. Transport
  const zoneInfo = TRANSPORT_ZONES[cfg.zone];
  pushLine(
    'transport',
    `Transport · ${zoneInfo.label.en}`,
    `ප්‍රවාහනය · ${zoneInfo.label.si}`,
    zoneInfo.feeLkr,
  );

  const total = lines.reduce((sum, l) => sum + l.amount, 0);

  // Conditional complexity detection (matches Blueprint & A4 §7 rules)
  const complexityReasons: ComplexityReason[] = [];
  if (stats.areaSqm >= PRICING_RULES.complexLedAreaThresholdSqm) {
    complexityReasons.push({
      id: 'large-led',
      label: { en: `Large LED wall (${stats.areaSqm} m²)`, si: `විශාල LED වෝල් (${stats.areaSqm} m²)` },
    });
  }
  if (cfg.venue === 'outdoor') {
    complexityReasons.push({
      id: 'outdoor',
      label: { en: 'Outdoor weatherproofing & rigging', si: 'එළිමහන් ආරක්ෂණය සහ රිගින්' },
    });
  }
  if (cfg.extras.includes('truss') && (cfg.lights === 'full' || stats.areaSqm >= 20)) {
    complexityReasons.push({
      id: 'rigging',
      label: { en: 'Heavy overhead rigging', si: 'බර ඉහළ ට්‍රස් රිගින්' },
    });
  }
  if (cfg.zone === 'out') {
    complexityReasons.push({
      id: 'outstation',
      label: { en: 'Outstation logistics', si: 'කොළඹින් පිටත ප්‍රවාහනය' },
    });
  }
  if (days >= 2) {
    complexityReasons.push({
      id: 'multiday',
      label: { en: `Multi-day hire (${days} days)`, si: `බහු-දින කුලිය (${days} දින)` },
    });
  }

  const isComplex = complexityReasons.length > 0;
  const low = Math.round(total * PRICING_RULES.complexRangeLowFactor);
  const high = Math.round(total * PRICING_RULES.complexRangeHighFactor);

  const advanceAmount =
    cfg.pay === 'adv' ? Math.round(total * PRICING_RULES.advanceDepositPercent) : total;
  const balanceAmount = Math.max(0, total - advanceAmount);

  return {
    lines,
    total,
    isComplex,
    complexityReasons,
    low,
    high,
    advanceAmount,
    balanceAmount,
    stats,
  };
}

/**
 * Generates Essential / Signature (current) / Premium variants around a base configuration.
 */
export function buildPackageVariants(baseCfg: StageConfig): PackageVariant[] {
  const stepSound = (id: SoundId, dir: 1 | -1): SoundId => {
    if (id === 'none') return dir > 0 ? 'm' : 'none';
    const idx = SOUND_LADDER.indexOf(id);
    const nextIdx = Math.max(1, Math.min(SOUND_LADDER.length - 1, idx + dir));
    return SOUND_LADDER[nextIdx];
  };

  const stepLight = (id: LightId, dir: 1 | -1): LightId => {
    if (id === 'none') return dir > 0 ? 'par' : 'none';
    const idx = LIGHT_LADDER.indexOf(id);
    const nextIdx = Math.max(1, Math.min(LIGHT_LADDER.length - 1, idx + dir));
    return LIGHT_LADDER[nextIdx];
  };

  const baseQuote = calculateQuote(baseCfg);

  const essPatch: PackageVariant['patch'] = {
    ledW: baseCfg.ledW === 0 ? 0 : snapLedDimension(Math.max(2.5, baseCfg.ledW * 0.75), 2, 12),
    ledH: snapLedDimension(Math.max(2, baseCfg.ledH - 0.5), 2, 5),
    booth: baseCfg.booth === 'none' ? 'none' : 'std',
    sound: stepSound(baseCfg.sound, -1),
    lights: baseCfg.lights === 'none' ? 'none' : 'par',
    extras: [],
  };

  const sigPatch: PackageVariant['patch'] = {
    ledW: baseCfg.ledW,
    ledH: baseCfg.ledH,
    booth: baseCfg.booth,
    sound: baseCfg.sound,
    lights: baseCfg.lights,
    extras: [...baseCfg.extras],
  };

  const preExtras = new Set(baseCfg.extras);
  preExtras.add('fog');
  preExtras.add('truss');
  const preLights = stepLight(baseCfg.lights, 1);
  if (preLights === 'moving' || preLights === 'full') preExtras.add('laser');

  const prePatch: PackageVariant['patch'] = {
    ledW: baseCfg.ledW === 0 ? 4 : snapLedDimension(Math.min(12, baseCfg.ledW + 2), 2, 12),
    ledH: snapLedDimension(Math.min(5, baseCfg.ledH + 0.5), 2, 5),
    booth: 'pro',
    sound: stepSound(baseCfg.sound, 1),
    lights: preLights,
    extras: [...preExtras],
  };

  const essQuote = calculateQuote({ ...baseCfg, ...essPatch });
  const preQuote = calculateQuote({ ...baseCfg, ...prePatch });

  return [
    {
      id: 'ess',
      name: { en: 'Essential', si: 'එසෙන්ෂල්' },
      tagline: { en: 'Lean & budget-smart', si: 'සරල සහ අරපිරිමැසුම්දායක' },
      patch: essPatch,
      quote: essQuote,
      deltaFromBase: essQuote.total - baseQuote.total,
    },
    {
      id: 'sig',
      name: { en: 'Signature', si: 'සිග්නේචර්' },
      tagline: { en: 'Your selected balance', si: 'ඔබ තෝරාගත් සෙටප් එක' },
      popular: true,
      patch: sigPatch,
      quote: baseQuote,
      deltaFromBase: 0,
    },
    {
      id: 'pre',
      name: { en: 'Premium', si: 'ප්‍රීමියම්' },
      tagline: { en: 'The show-stopper rig', si: 'උපරිම ප්‍රීමියම් අත්දැකීම' },
      patch: prePatch,
      quote: preQuote,
      deltaFromBase: preQuote.total - baseQuote.total,
    },
  ];
}

/**
 * Context-aware rule-based upsells (max 3 returned).
 */
export function buildSmartAddons(cfg: StageConfig): SmartAddon[] {
  const currentTotal = calculateQuote(cfg).total;
  const list: SmartAddon[] = [];

  const consider = (
    id: string,
    name: SmartAddon['name'],
    reason: SmartAddon['reason'],
    patch: Partial<StageConfig>,
  ) => {
    const nextTotal = calculateQuote({ ...cfg, ...patch }).total;
    const delta = nextTotal - currentTotal;
    if (delta > 0) {
      list.push({ id, name, reason, patch, delta });
    }
  };

  if (cfg.crowd > 120 && cfg.sound !== 'l' && cfg.sound !== 'none') {
    const nextSound = SOUND_LADDER[Math.min(3, SOUND_LADDER.indexOf(cfg.sound) + 1)];
    consider(
      'upgrade-sound',
      { en: 'Upgrade Sound Array', si: 'සවුන්ඩ් සිස්ටම් වැඩි කරන්න' },
      { en: `Recommended for ${cfg.crowd}+ guests`, si: `අමුත්තන් ${cfg.crowd}+ සඳහා නිර්දේශිතයි` },
      { sound: nextSound },
    );
  }

  if (!cfg.extras.includes('fog') && cfg.lights !== 'none') {
    consider(
      'add-fog',
      EXTRA_OPTIONS.fog.label,
      { en: 'Makes lighting beams visible in event photos', si: 'ලයිට් ධාරා ඡායාරූප වලට පැහැදිලිව පෙනෙයි' },
      { extras: [...cfg.extras, 'fog'] },
    );
  }

  if (cfg.lights !== 'none' && !cfg.extras.includes('truss')) {
    consider(
      'add-truss',
      EXTRA_OPTIONS.truss.label,
      { en: 'Clean overhead aluminium rig for fixtures', si: 'ලයිට් සඳහා ප්‍රොෆෙෂනල් ට්‍රස් රිග් එකක්' },
      { extras: [...cfg.extras, 'truss'] },
    );
  }

  if ((cfg.lights === 'moving' || cfg.lights === 'full') && !cfg.extras.includes('laser')) {
    consider(
      'add-laser',
      EXTRA_OPTIONS.laser.label,
      { en: 'High-impact peak moment for night events', si: 'රාත්‍රී උත්සවයට විශේෂ ආකර්ෂණයක්' },
      { extras: [...cfg.extras, 'laser'] },
    );
  }

  if (cfg.ledW > 0 && cfg.ledW < 6) {
    consider(
      'wider-led',
      { en: 'LED Wall +2.0m Wider', si: 'LED තිරය මීටර් 2ක් පළල්' },
      { en: 'Sharper visibility from back tables', si: 'ශාලාවේ පිටුපසටද පැහැදිලිව පෙනෙයි' },
      { ledW: snapLedDimension(cfg.ledW + 2, 2, 12) },
    );
  }

  return list.slice(0, 3);
}

/** Encode current setup into compact URL search params for shareable links. */
export function encodeConfigToHash(cfg: StageConfig, tier: number, lang: Lang): string {
  const params = new URLSearchParams({
    w: String(cfg.ledW),
    h: String(cfg.ledH),
    p: cfg.pitch,
    s: String(cfg.stW),
    dfs: cfg.dfStyle,
    dfw: String(cfg.dfW),
    dfd: String(cfg.dfD),
    dfc: cfg.dfColor.replace('#', ''),
    b: cfg.booth,
    bl: cfg.boothLed,
    so: cfg.sound,
    l: cfg.lights,
    x: cfg.extras.join(','),
    c: cfg.color.replace('#', ''),
    lm: cfg.lmode,
    em: cfg.ledMode === 'custom' ? 'eq' : cfg.ledMode,
    v: cfg.venue,
    n: cfg.night ? '1' : '0',
    g: String(cfg.crowd),
    dy: String(cfg.days),
    z: cfg.zone,
    py: cfg.pay,
    t: cfg.title,
    d: cfg.date,
    tr: String(tier),
    lg: lang,
  });
  return `${window.location.origin}${window.location.pathname}#studio?${params.toString()}`;
}

export function decodeConfigFromHash(hash: string): {
  patch: Partial<StageConfig>;
  tier?: 1 | 2 | 3;
  lang?: Lang;
  openStudio: boolean;
} {
  if (!hash) return { patch: {}, openStudio: false };
  const openStudio = hash.startsWith('#studio');
  const qIndex = hash.indexOf('?');
  if (qIndex === -1) return { patch: {}, openStudio };

  const p = new URLSearchParams(hash.slice(qIndex + 1));

  const tr = Number(p.get('tr'));
  const tier = tr === 1 || tr === 2 || tr === 3 ? tr : undefined;

  const lg = p.get('lg');
  const lang: Lang | undefined = lg === 'en' || lg === 'si' ? lg : undefined;

  if (!p.has('w')) return { patch: {}, tier, lang, openStudio };

  const patch: Partial<StageConfig> = {};
  const ledW = Number(p.get('w'));
  const ledH = Number(p.get('h'));
  const stW = Number(p.get('s'));
  if (!Number.isNaN(ledW)) patch.ledW = snapLedDimension(ledW, 0, 12);
  if (!Number.isNaN(ledH)) patch.ledH = snapLedDimension(ledH, 2, 5);
  if (!Number.isNaN(stW)) patch.stW = Math.max(4, Math.min(14, Math.round(stW)));

  const pitch = p.get('p');
  if (pitch === '2.9' || pitch === '3.9' || pitch === '5.0') patch.pitch = pitch;

  const booth = p.get('b');
  if (booth === 'none' || booth === 'std' || booth === 'pro') patch.booth = booth;

  const bl = p.get('bl');
  if (bl === 'chevron' || bl === 'rgb' || bl === 'eq' || bl === 'sync') patch.boothLed = bl;

  const dfs = p.get('dfs');
  if (dfs === 'none' || dfs === 'starlight' || dfs === 'led' || dfs === 'checkered' || dfs === 'wood') {
    patch.dfStyle = dfs;
  }
  const dfw = Number(p.get('dfw'));
  if (!Number.isNaN(dfw) && dfw >= 4) patch.dfW = Math.max(4, Math.min(12, Math.round(dfw)));
  const dfd = Number(p.get('dfd'));
  if (!Number.isNaN(dfd) && dfd >= 3) patch.dfD = Math.max(3, Math.min(7, Math.round(dfd * 2) / 2));
  const dfc = p.get('dfc');
  if (dfc && /^[0-9a-fA-F]{6}$/.test(dfc)) patch.dfColor = `#${dfc}`;

  const sound = p.get('so');
  if (sound === 'none' || sound === 's' || sound === 'm' || sound === 'l') patch.sound = sound;

  const lights = p.get('l');
  if (lights === 'none' || lights === 'par' || lights === 'moving' || lights === 'full') patch.lights = lights;

  const extrasRaw = p.get('x');
  if (extrasRaw !== null) {
    patch.extras = extrasRaw
      .split(',')
      .filter((x): x is StageConfig['extras'][number] => x === 'laser' || x === 'fog' || x === 'truss');
  }

  const color = p.get('c');
  if (color && /^[0-9a-fA-F]{6}$/.test(color)) patch.color = `#${color}`;

  const lmode = p.get('lm');
  if (lmode === 'static' || lmode === 'pulse' || lmode === 'chase' || lmode === 'rainbow') patch.lmode = lmode;

  const em = p.get('em');
  if (em === 'eq' || em === 'waves') patch.ledMode = em;

  const venue = p.get('v');
  if (venue === 'hall' || venue === 'hotel' || venue === 'outdoor') patch.venue = venue;

  if (p.has('n')) patch.night = p.get('n') !== '0';

  const crowd = Number(p.get('g'));
  if (!Number.isNaN(crowd)) patch.crowd = Math.max(0, Math.min(180, Math.round(crowd / 10) * 10));

  const days = Number(p.get('dy'));
  if (days === 1 || days === 2 || days === 3) patch.days = days;

  const zone = p.get('z');
  if (zone === 'colombo' || zone === 'out') patch.zone = zone;

  const pay = p.get('py');
  if (pay === 'adv' || pay === 'full') patch.pay = pay;

  const title = p.get('t');
  if (title !== null) patch.title = title.slice(0, 32);

  const date = p.get('d');
  if (date !== null) patch.date = date;

  return { patch, tier, lang, openStudio: true };
}

export function formatQuoteSummary(cfg: StageConfig, quote: QuoteResult, lang: Lang): string {
  const header =
    lang === 'si'
      ? `මගේ ඉවෙන්ට් ස්ටේජ් සෙටප්${cfg.title ? ` — ${cfg.title}` : ''}${cfg.date ? ` (${cfg.date})` : ''}`
      : `My Event Stage Setup${cfg.title ? ` — ${cfg.title}` : ''}${cfg.date ? ` (${cfg.date})` : ''}`;

  const lineText = quote.lines.map((l) => `• ${t(l.label, lang)} — ${formatLkr(l.amount, lang)}`).join('\n');
  const totalLine = quote.isComplex
    ? `${lang === 'si' ? 'ඇස්තමේන්තු පරාසය' : 'Estimated Range'}: ${formatLkr(quote.low, lang)} – ${formatLkr(quote.high, lang)}`
    : `${lang === 'si' ? 'මුළු මිල' : 'Estimated Total'}: ${formatLkr(quote.total, lang)}`;

  const techLine = `Specs: ${quote.stats.resW}×${quote.stats.resH}px · ${quote.stats.kw} kW · ${quote.stats.crew} Crew`;
  return `${header}\n${lineText}\n${totalLine}\n${techLine}`;
}

export function buildWhatsAppUrl(message: string): string {
  const num = PRICING_RULES.ownerWhatsAppNumber;
  return `https://wa.me/${num}?text=${encodeURIComponent(message)}`;
}

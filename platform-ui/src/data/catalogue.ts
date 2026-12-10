import {
  BilingualText,
  BoothId,
  BoothLedPattern,
  DanceFloorStyle,
  ExtraId,
  LedPitch,
  LedVisualMode,
  LightAnimMode,
  LightId,
  PayPlanId,
  ShowroomItem,
  SoundId,
  VenueId,
  ZoneId,
} from '../types/configurator';

/**
 * Pricing rates & equipment options extracted from dj-configurator/index.html
 * and structured for clean API / PHP-MySQL CMS hydration later.
 */
export const PRICING_RULES = {
  ledPerSqmLkr: 9000,
  panelSizeM: 0.5, // LED panels snap to 0.5m x 0.5m cabinets
  stagePerMLkr: 2500,
  crewDayRateLkr: 15000,
  multiDayDiscount: 0.25, // Day 2+ hardware at 25% off
  complexRangeLowFactor: 0.92, // -8%
  complexRangeHighFactor: 1.12, // +12%
  complexLedAreaThresholdSqm: 24,
  generatorThresholdKw: 10,
  advanceDepositPercent: 0.3,
  ownerWhatsAppNumber: '', // Configure e.g. '94771234567' in production
} as const;

export const TRANSPORT_ZONES: Record<ZoneId, { label: BilingualText; feeLkr: number }> = {
  colombo: {
    label: { en: 'Colombo Metro', si: 'කොළඹ ප්‍රදේශය' },
    feeLkr: 12000,
  },
  out: {
    label: { en: 'Outstation', si: 'කොළඹින් පිටත' },
    feeLkr: 35000,
  },
};

export const LED_PITCH_OPTIONS: Record<
  LedPitch,
  { label: BilingualText; shortLabel: string; multiplier: number; minViewDistM: number; note: BilingualText }
> = {
  '2.9': {
    label: { en: 'P2.9 · Indoor Fine', si: 'P2.9 · ඉන්ඩෝර් ෆයින්' },
    shortLabel: 'P2.9',
    multiplier: 1.25,
    minViewDistM: 2.9,
    note: { en: 'Crisp close-up clarity for weddings & corporate galas', si: 'විවාහ සහ කෝපරේට් සඳහා ඉහළ පැහැදිලිතාව' },
  },
  '3.9': {
    label: { en: 'P3.9 · Standard', si: 'P3.9 · සාමාන්‍ය' },
    shortLabel: 'P3.9',
    multiplier: 1.0,
    minViewDistM: 3.9,
    note: { en: 'Balanced indoor/stage workhorse pitch', si: 'බොහෝ උත්සව සඳහා සුදුසු සම්මත පිච්' },
  },
  '5.0': {
    label: { en: 'P5.0 · Outdoor Bright', si: 'P5.0 · එළිමහන' },
    shortLabel: 'P5.0',
    multiplier: 0.85,
    minViewDistM: 5.0,
    note: { en: 'High-nit weatherproof panels for concerts & lawns', si: 'එළිමහන් ප්‍රසංග සඳහා ඉහළ දීප්තිය' },
  },
};

export const BOOTH_OPTIONS: Record<
  BoothId,
  { label: BilingualText; desc: BilingualText; priceLkr: number; watts: number }
> = {
  none: {
    label: { en: 'No Booth', si: 'බූත් නැත' },
    desc: { en: 'Stage without DJ console', si: 'DJ බූත් රහිතව' },
    priceLkr: 0,
    watts: 0,
  },
  std: {
    label: { en: 'Standard DJ Booth', si: 'සාමාන්‍ය DJ බූත්' },
    desc: { en: 'Clean black facade + Pioneer CDJ rig', si: 'සම්මත DJ බූත් + කොන්සෝල්' },
    priceLkr: 35000,
    watts: 500,
  },
  pro: {
    label: { en: 'Pro LED Booth', si: 'ප්‍රෝ LED බූත්' },
    desc: { en: 'Illuminated LED front fascia + pro decks', si: 'LED ඉදිරිපස සහිත ප්‍රෝ බූත්' },
    priceLkr: 65000,
    watts: 800,
  },
};

export const BOOTH_LED_PATTERNS: Record<
  BoothLedPattern,
  { label: BilingualText; swatch: string }
> = {
  chevron: {
    label: { en: 'Gold / Accent X', si: 'X රටාව' },
    swatch: '#E5B96F',
  },
  rgb: {
    label: { en: 'RGB Matrix X', si: 'RGB මැට්‍රික්ස්' },
    swatch: '#22C55E',
  },
  eq: {
    label: { en: 'EQ Spectrum', si: 'EQ ස්පෙක්ට්‍රම්' },
    swatch: '#38BDF8',
  },
  sync: {
    label: { en: 'Sync Wall', si: 'වෝල් සින්ක්' },
    swatch: '#E11D48',
  },
};

export const DANCE_FLOOR_OPTIONS: Record<
  DanceFloorStyle,
  {
    label: BilingualText;
    shortLabel: BilingualText;
    desc: BilingualText;
    ratePerSqmLkr: number;
    wattsPerSqm: number;
    swatch: string;
  }
> = {
  starlight: {
    label: { en: 'Starlight Acrylic', si: 'ස්ටාර්ලයිට් ඇක්‍රිලික්' },
    shortLabel: { en: 'Starlight', si: 'ස්ටාර්ලයිට්' },
    desc: { en: 'Pearl/ivory glossy deck with twinkling LED stars', si: 'දිලිසෙන LED තරු සහිත ඇක්‍රිලික්' },
    ratePerSqmLkr: 2200,
    wattsPerSqm: 12,
    swatch: '#E5B96F',
  },
  led: {
    label: { en: 'Interactive LED Matrix', si: 'LED මැට්‍රික්ස්' },
    shortLabel: { en: 'LED Matrix', si: 'LED ෆ්ලෝර්' },
    desc: { en: 'Beat-synced full RGB glowing video tiles', si: 'සංගීතයට දැල්වෙන LED ටයිල්' },
    ratePerSqmLkr: 3200,
    wattsPerSqm: 45,
    swatch: '#FF3D57',
  },
  checkered: {
    label: { en: 'Marble Checkered', si: 'චෙකර්ඩ් මාබල්' },
    shortLabel: { en: 'Checkered', si: 'චෙකර්ඩ්' },
    desc: { en: 'Classic glossy black & pearl ballroom squares', si: 'කළු සහ සුදු මාබල් රටාව' },
    ratePerSqmLkr: 1800,
    wattsPerSqm: 5,
    swatch: '#334155',
  },
  wood: {
    label: { en: 'Oak Ballroom Parquet', si: 'ඕක් පාර්කට්' },
    shortLabel: { en: 'Oak Wood', si: 'ඕක් ලී' },
    desc: { en: 'Warm polished timber parquet with brass trim', si: 'උණුසුම් ලී පාර්කට් ඩාන්ස් ෆ්ලෝර්' },
    ratePerSqmLkr: 1600,
    wattsPerSqm: 5,
    swatch: '#9A6338',
  },
  none: {
    label: { en: 'No Dance Floor', si: 'ඩාන්ස් ෆ්ලෝර් නැත' },
    shortLabel: { en: 'None', si: 'නැත' },
    desc: { en: 'Use existing venue floor surface', si: 'ශාලාවේ බිම පමණක්' },
    ratePerSqmLkr: 0,
    wattsPerSqm: 0,
    swatch: '#94A3B8',
  },
};

export const DANCE_FLOOR_COLORS = [
  { hex: '#E5B96F', name: 'Champagne Gold' },
  { hex: '#F8FAFC', name: 'Pearl White' },
  { hex: '#FF3D57', name: 'Crimson Neon' },
  { hex: '#22D3EE', name: 'Electric Cyan' },
  { hex: '#5FA8FF', name: 'Royal Blue' },
  { hex: '#A06BFF', name: 'Club Violet' },
  { hex: '#1E293B', name: 'Midnight Slate' },
] as const;

export const SOUND_OPTIONS: Record<
  SoundId,
  { label: BilingualText; desc: BilingualText; priceLkr: number; watts: number; stacksPerSide: number; rows: number }
> = {
  none: {
    label: { en: 'No Sound', si: 'සවුන්ඩ් නැත' },
    desc: { en: 'Visuals / venue PA only', si: 'සවුන්ඩ් රහිතව' },
    priceLkr: 0,
    watts: 0,
    stacksPerSide: 0,
    rows: 0,
  },
  s: {
    label: { en: 'Small (2 Stacks)', si: 'කුඩා (ස්ටැක් 2)' },
    desc: { en: 'Up to 80 guests · intimate halls', si: 'අමුත්තන් 80 දක්වා' },
    priceLkr: 25000,
    watts: 1200,
    stacksPerSide: 1,
    rows: 2,
  },
  m: {
    label: { en: 'Medium (4 Stacks)', si: 'මධ්‍යම (ස්ටැක් 4)' },
    desc: { en: '80–250 guests · weddings & galas', si: 'අමුත්තන් 80–250 දක්වා' },
    priceLkr: 55000,
    watts: 3000,
    stacksPerSide: 2,
    rows: 3,
  },
  l: {
    label: { en: 'Large Line Array (8 Stacks)', si: 'විශාල (ස්ටැක් 8)' },
    desc: { en: '250+ guests · concerts & outdoor', si: 'අමුත්තන් 250+ සහ එළිමහන්' },
    priceLkr: 95000,
    watts: 7000,
    stacksPerSide: 3,
    rows: 4,
  },
};

export const LIGHTING_OPTIONS: Record<
  LightId,
  { label: BilingualText; desc: BilingualText; priceLkr: number; watts: number; fixtureCount: number }
> = {
  none: {
    label: { en: 'No Lights', si: 'ලයිට් නැත' },
    desc: { en: 'Ambient venue lighting only', si: 'ලයිට් රහිතව' },
    priceLkr: 0,
    watts: 0,
    fixtureCount: 0,
  },
  par: {
    label: { en: 'LED Par Wash ×6', si: 'පාර් ලයිට් ×6' },
    desc: { en: 'Warm architectural stage wash', si: 'සුමුදු ස්ටේජ් ආලෝකය' },
    priceLkr: 15000,
    watts: 600,
    fixtureCount: 6,
  },
  moving: {
    label: { en: 'Moving Heads ×6', si: 'මූවින් හෙඩ් ×6' },
    desc: { en: 'Dynamic DMX beams & floor pools', si: 'චලනය වන DMX ආලෝක ධාරා' },
    priceLkr: 45000,
    watts: 2700,
    fixtureCount: 6,
  },
  full: {
    label: { en: 'Full Concert Rig ×12', si: 'සම්පූර්ණ රිග් ×12' },
    desc: { en: '6 moving heads + 6 high-output beams', si: 'මූවින් හෙඩ් සහ බීම් 12ක්' },
    priceLkr: 80000,
    watts: 3300,
    fixtureCount: 12,
  },
};

export const EXTRA_OPTIONS: Record<
  ExtraId,
  { label: BilingualText; desc: BilingualText; priceLkr: number; watts: number }
> = {
  truss: {
    label: { en: 'Box Truss Rigging', si: 'ට්‍රස් ෆ්‍රේම්' },
    desc: { en: 'Aluminium overhead goal-post truss', si: 'ඇලුමිනියම් ඉහළ ට්‍රස් රිග්' },
    priceLkr: 22000,
    watts: 0,
  },
  fog: {
    label: { en: 'Haze / Fog FX', si: 'ෆොග් / හේස් FX' },
    desc: { en: 'Reveals light beams in photos & video', si: 'ලයිට් කදම්භ පැහැදිලි කරයි' },
    priceLkr: 8000,
    watts: 1000,
  },
  laser: {
    label: { en: 'Show Laser Array', si: 'ලේසර් සිස්ටම්' },
    desc: { en: 'High-impact aerial laser beams', si: 'රාත්‍රී විශේෂ ලේසර් දසුන්' },
    priceLkr: 20000,
    watts: 150,
  },
};

export const VENUE_OPTIONS: Record<VenueId, { label: BilingualText; desc: BilingualText }> = {
  hall: {
    label: { en: 'Event Hall', si: 'ශාලාව' },
    desc: { en: 'Dark studio & banquet hall', si: 'අඳුරු උත්සව ශාලාව' },
  },
  hotel: {
    label: { en: 'Hotel Ballroom', si: 'හෝටල් බෝල්රූම්' },
    desc: { en: 'Chandeliers, gold trim & drapery', si: 'විසිතුරු හෝටල් බෝල්රූම්' },
  },
  outdoor: {
    label: { en: 'Outdoor Lawn', si: 'එළිමහන' },
    desc: { en: 'Open sky, perimeter trees & starfield', si: 'එළිමහන් උත්සව භූමිය' },
  },
};

export const LIGHT_ANIM_MODES: Record<LightAnimMode, BilingualText> = {
  static: { en: 'Static', si: 'ස්ථිර' },
  pulse: { en: 'Pulse', si: 'ස්පන්දන' },
  chase: { en: 'Chase', si: 'චේස්' },
  rainbow: { en: 'Rainbow', si: 'රේන්බෝ' },
};

export const LED_VISUAL_MODES: Record<LedVisualMode, BilingualText> = {
  eq: { en: 'Equalizer', si: 'ඉක්වලයිසර්' },
  waves: { en: 'Waves', si: 'රැල්ල' },
  custom: { en: 'Upload Image / Video', si: 'පින්තූර / වීඩියෝ' },
};

export const PAY_PLAN_OPTIONS: Record<PayPlanId, BilingualText> = {
  adv: { en: '30% Advance · Balance Pre-Event', si: '30% ඇඩ්වාන්ස් · ඉතිරිය පෙර' },
  full: { en: 'Full Payment on Confirmation', si: 'තහවුරු කරද්දී සම්පූර්ණයෙන්' },
};

export const COLOR_SWATCHES = [
  { hex: '#FF3D57', name: 'Crimson Pulse' },
  { hex: '#E5B96F', name: 'Champagne Gold' },
  { hex: '#FFD9A0', name: 'Warm Wedding' },
  { hex: '#22D3EE', name: 'Electric Cyan' },
  { hex: '#5FA8FF', name: 'Corporate Blue' },
  { hex: '#A06BFF', name: 'Festival Violet' },
  { hex: '#2EE6A6', name: 'Emerald Club' },
] as const;

export const SHOWROOM_ITEMS: ShowroomItem[] = [
  {
    id: 'led-p29-fine',
    category: 'led',
    name: { en: 'P2.9 Fine-Pitch Indoor LED Wall', si: 'P2.9 ඉන්ඩෝර් LED වෝල්' },
    subtitle: {
      en: 'Ultra-sharp 0.5m modular cabinets ideal for wedding monograms and hotel ballrooms.',
      si: 'විවාහ සහ හෝටල් බෝල්රූම් සඳහා ඉතා පැහැදිලි 0.5m මොඩියුලර් පැනල්.',
    },
    dayRateLkr: 11250,
    rateUnit: { en: '/ m² per day', si: '/ වර්ග මීටරයට' },
    specs: [
      { label: 'Pitch', value: '2.9 mm' },
      { label: 'Cabinet', value: '0.5 × 0.5 m' },
      { label: 'Power', value: '350 W/m²' },
    ],
    badge: { en: 'Wedding Favourite', si: 'විවාහ සඳහා විශේෂයි' },
    applyPatch: { ledW: 6, ledH: 3, pitch: '2.9', venue: 'hotel', color: '#E5B96F' },
    svgType: 'led-fine',
  },
  {
    id: 'led-p50-outdoor',
    category: 'led',
    name: { en: 'P5.0 High-Nit Outdoor Concert Wall', si: 'P5.0 එළිමහන් LED වෝල්' },
    subtitle: {
      en: 'IP65 weatherproof high-brightness panels built for daylight visibility and big stages.',
      si: 'දිවා කාලයේ පවා පැහැදිලි, වැස්සට ඔරොත්තු දෙන එළිමහන් LED පැනල්.',
    },
    dayRateLkr: 7650,
    rateUnit: { en: '/ m² per day', si: '/ වර්ග මීටරයට' },
    specs: [
      { label: 'Pitch', value: '5.0 mm' },
      { label: 'Brightness', value: '5,500 nit' },
      { label: 'Min View', value: '5.0 m' },
    ],
    applyPatch: { ledW: 10, ledH: 4, pitch: '5.0', venue: 'outdoor', stW: 12 },
    svgType: 'led-outdoor',
  },
  {
    id: 'sound-line-array',
    category: 'sound',
    name: { en: 'Concert Dual-18 Line Array (8 Stacks)', si: 'විශාල ලයින් ඇරේ (ස්ටැක් 8)' },
    subtitle: {
      en: 'High-headroom subwoofers + line-array tops engineered for 250–1,000+ crowds.',
      si: 'අමුත්තන් 250–1,000+ සඳහා ඉහළ බලැති සබ්වූෆර් සහ ස්පීකර් පද්ධතිය.',
    },
    dayRateLkr: 95000,
    rateUnit: { en: '/ event', si: '/ ඉවෙන්ට් එකට' },
    specs: [
      { label: 'Load', value: '7.0 kW' },
      { label: 'Stacks', value: '4L + 4R' },
      { label: 'Crowd', value: '250+ ppl' },
    ],
    badge: { en: 'Festival Spec', si: 'ප්‍රසංග මට්ටම' },
    applyPatch: { sound: 'l', stW: 12 },
    svgType: 'sound-line',
  },
  {
    id: 'sound-ballroom-med',
    category: 'sound',
    name: { en: 'Ballroom Precision PA (4 Stacks)', si: 'බෝල්රූම් සවුන්ඩ් (ස්ටැක් 4)' },
    subtitle: {
      en: 'Clean vocal projection and deep bass balance tailored for hotels and banquet halls.',
      si: 'හෝටල් ශාලා සඳහා පැහැදිලි හඬ සහ බේස් සමබරතාව.',
    },
    dayRateLkr: 55000,
    rateUnit: { en: '/ event', si: '/ ඉවෙන්ට් එකට' },
    specs: [
      { label: 'Load', value: '3.0 kW' },
      { label: 'Stacks', value: '2L + 2R' },
      { label: 'Crowd', value: '80–250' },
    ],
    applyPatch: { sound: 'm' },
    svgType: 'sound-small',
  },
  {
    id: 'light-moving-6',
    category: 'lighting',
    name: { en: 'DMX Moving-Head Beam Pack ×6', si: 'මූවින් හෙඩ් බීම් ×6' },
    subtitle: {
      en: 'Motorised sharp beams with live DMX pulse, chase, and colour theme synchronisation.',
      si: 'DMX පාලනයෙන් චලනය වන තියුණු ආලෝක ධාරා 6ක්.',
    },
    dayRateLkr: 45000,
    rateUnit: { en: '/ event', si: '/ ඉවෙන්ට් එකට' },
    specs: [
      { label: 'Fixtures', value: '6 Heads' },
      { label: 'Load', value: '2.7 kW' },
      { label: 'Control', value: 'DMX512' },
    ],
    applyPatch: { lights: 'moving', lmode: 'pulse' },
    svgType: 'light-moving',
  },
  {
    id: 'light-full-rig',
    category: 'lighting',
    name: { en: 'Full Concert Lighting Rig ×12', si: 'සම්පූර්ණ කන්සර්ට් රිග් ×12' },
    subtitle: {
      en: '12 overhead fixtures combining sweeping beams, colour washes, and club strobe modes.',
      si: 'ආලෝක උපකරණ 12කින් යුත් සම්පූර්ණ ප්‍රසංග ආලෝක පද්ධතිය.',
    },
    dayRateLkr: 80000,
    rateUnit: { en: '/ event', si: '/ ඉවෙන්ට් එකට' },
    specs: [
      { label: 'Fixtures', value: '12 Units' },
      { label: 'Load', value: '3.3 kW' },
      { label: 'Modes', value: '4 DMX' },
    ],
    badge: { en: 'Pro Stage', si: 'ප්‍රෝ ස්ටේජ්' },
    applyPatch: { lights: 'full', extras: ['truss', 'fog'], lmode: 'rainbow' },
    svgType: 'light-full',
  },
  {
    id: 'booth-pro-led',
    category: 'booth',
    name: { en: 'Pro DJ Booth with LED Front', si: 'ප්‍රෝ LED DJ බූත්' },
    subtitle: {
      en: 'Signature glowing front-panel DJ console with dual Pioneer CDJs, mixer, and monitor.',
      si: 'LED ඉදිරිපස තිරය සහිත සුඛෝපභෝගී DJ කොන්සෝල් එක.',
    },
    dayRateLkr: 65000,
    rateUnit: { en: '/ event', si: '/ ඉවෙන්ට් එකට' },
    specs: [
      { label: 'Width', value: '2.8 m' },
      { label: 'Power', value: '0.8 kW' },
      { label: 'Finish', value: 'LED Fascia' },
    ],
    badge: { en: 'Signature', si: 'සිග්නේචර්' },
    applyPatch: { booth: 'pro' },
    svgType: 'booth-pro',
  },
  {
    id: 'booth-std-console',
    category: 'booth',
    name: { en: 'Standard Black DJ Console', si: 'සාමාන්‍ය DJ බූත්' },
    subtitle: {
      en: 'Minimal matte-obsidian booth with clean cable management and full DJ deck setup.',
      si: 'පිරිසිදු කළු පැහැති සම්මත DJ බූත් සහ කොන්සෝලය.',
    },
    dayRateLkr: 35000,
    rateUnit: { en: '/ event', si: '/ ඉවෙන්ට් එකට' },
    specs: [
      { label: 'Width', value: '2.8 m' },
      { label: 'Power', value: '0.5 kW' },
      { label: 'Finish', value: 'Matte Black' },
    ],
    applyPatch: { booth: 'std' },
    svgType: 'booth-std',
  },
  {
    id: 'fx-laser-haze',
    category: 'fx',
    name: { en: 'Aerial Show Laser + Haze Bundle', si: 'ලේසර් සහ හේස් FX' },
    subtitle: {
      en: 'High-contrast atmospheric haze paired with sweeping aerial show lasers for nightlife impact.',
      si: 'ලයිට් ධාරා මතුකරන හේස් සහ රාත්‍රී ලේසර් පද්ධතිය.',
    },
    dayRateLkr: 28000,
    rateUnit: { en: '/ event', si: '/ ඉවෙන්ට් එකට' },
    specs: [
      { label: 'Laser', value: '9-Beam RGB' },
      { label: 'Haze', value: '1.0 kW' },
      { label: 'Effect', value: 'Night Peak' },
    ],
    applyPatch: { extras: ['laser', 'fog'], night: true },
    svgType: 'fx-laser',
  },
  {
    id: 'fx-box-truss',
    category: 'fx',
    name: { en: 'Goal-Post Aluminium Box Truss', si: 'ඇලුමිනියම් බොක්ස් ට්‍රස්' },
    subtitle: {
      en: 'Load-rated overhead aluminium span scaling cleanly from 4m to 14m stage widths.',
      si: 'මීටර් 4 සිට 14 දක්වා ස්ටේජ් සඳහා ශක්තිමත් ඇලුමිනියම් ට්‍රස් රිග්.',
    },
    dayRateLkr: 22000,
    rateUnit: { en: '/ event', si: '/ ඉවෙන්ට් එකට' },
    specs: [
      { label: 'Span', value: '4–14 m' },
      { label: 'Material', value: 'Alloy 6082' },
      { label: 'Use', value: 'Rigging' },
    ],
    applyPatch: { extras: ['truss'] },
    svgType: 'fx-truss',
  },
];

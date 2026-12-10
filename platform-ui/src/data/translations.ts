import { BilingualText, Lang } from '../types/configurator';

export const t = (text: BilingualText, lang: Lang): string =>
  lang === 'si' ? text.si : text.en;

export const formatLkr = (amount: number, lang: Lang): string => {
  const prefix = lang === 'si' ? 'රු. ' : 'LKR ';
  return prefix + Math.round(amount).toLocaleString('en-US');
};

export const UI_COPY = {
  brandName: { en: '[Brand Studio]', si: '[Brand Studio]' },
  nav: {
    packages: { en: 'Packages', si: 'පැකේජ්' },
    showroom: { en: 'Showroom', si: 'උපකරණ' },
    studio: { en: 'Stage Studio', si: 'ස්ටේජ් ස්ටුඩියෝ' },
    howItWorks: { en: 'How It Works', si: 'ක්‍රියාවලිය' },
    buildCta: { en: 'Build Your Stage', si: 'ස්ටේජ් එක හදන්න' },
    backHome: { en: 'Showroom Home', si: 'මුල් පිටුව' },
  },
  tiers: {
    1: { en: 'Tier 1: 2D', si: 'Tier 1: 2D' },
    2: { en: 'Tier 2: 3D', si: 'Tier 2: 3D' },
    3: { en: 'Tier 3: Pro 3D', si: 'Tier 3: Pro 3D' },
  },
  tierDescriptions: {
    1: { en: 'Launch · 2D Blueprint', si: 'ලොන්ච් · 2D බ්ලූප්‍රින්ට්' },
    2: { en: 'Experience · Real-Time 3D', si: 'එක්ස්පීරියන්ස් · 3D ප්‍රිවීව්' },
    3: { en: 'Signature · Venues & Pro FX', si: 'සිග්නේචර් · ප්‍රෝ 3D' },
  },
  hero: {
    eyebrow: {
      en: 'SRI LANKA’S LIVE STAGE CONFIGURATOR',
      si: 'ශ්‍රී ලංකාවේ පළමු ලයිව් ස්ටේජ් කස්ටමයිසරය',
    },
    titleLine1: {
      en: 'See Your Stage',
      si: 'ඉවෙන්ට් එක බුක් කරන්න කලින්',
    },
    titleLine2: {
      en: 'Before You Book It.',
      si: 'ස්ටේජ් එක සජීවීව දකින්න.',
    },
    subtitle: {
      en: 'Design your DJ booth, line-array sound, intelligent lighting, and custom-sized LED wall in real time. Watch the stage transform and get an itemised LKR quote in seconds.',
      si: 'DJ බූත්, සවුන්ඩ්, ලයිටින් සහ LED වෝල් ප්‍රමාණය ඔබටම සකසා ගන්න. ස්ටේජ් එක එවෙලේම වෙනස් වන අයුරු බලා ක්ෂණික LKR කොටේෂන් එකක් ලබාගන්න.',
    },
    eventTypeLabel: { en: 'Event Type', si: 'ඉවෙන්ට් වර්ගය' },
    guestsLabel: { en: 'Guests', si: 'අමුත්තන්' },
    launchBtn: { en: 'Launch Stage Studio', si: 'ස්ටේජ් ස්ටුඩියෝ අරින්න' },
  },
  teaser: {
    badge: { en: 'LIVE LED PREVIEW', si: 'ලයිව් LED ප්‍රිවීව්' },
    headline: {
      en: 'See your name or brand on a 10m LED wall in 5 seconds.',
      si: 'තත්පර 5කින් ඔබේ නම හෝ සන්නාමය 10m LED තිරයක දකින්න.',
    },
    placeholder: {
      en: 'Type event title e.g. Nimal & Kamani',
      si: 'උදා: Nimal & Kamani හෝ Annual Gala 2027',
    },
    openBtn: {
      en: 'Open This on Live Stage',
      si: 'ලයිව් ස්ටේජ් එකේ බලන්න',
    },
  },
  packagesSection: {
    eyebrow: { en: 'TWO WAYS TO BUY · CURATED PACKAGES', si: 'සූදානම් පැකේජ්' },
    title: { en: 'Ready-Made Production Rigs', si: 'ඉක්මන් තීරණයට සූදානම් පැකේජ්' },
    subtitle: {
      en: 'Pick a proven event setup to book immediately, or launch any package straight into the Stage Studio to tweak every fixture.',
      si: 'ඔබේ උත්සවයට ගැලපෙන පැකේජ් එකක් කෙලින්ම බුක් කරන්න, නැතහොත් ස්ටේජ් ස්ටුඩියෝ වෙත ගොස් ඔබට අවශ්‍ය ලෙස වෙනස් කරගන්න.',
    },
    startingFrom: { en: 'Estimated from', si: 'ආරම්භක ඇස්තමේන්තුව' },
    bookBtn: { en: 'Book Package', si: 'පැකේජ් බුක් කරන්න' },
    customizeBtn: { en: 'Customize in Studio', si: 'ස්ටුඩියෝවේ සකසන්න' },
  },
  showroomSection: {
    eyebrow: { en: 'DIGITAL EQUIPMENT SHOWROOM', si: 'උපකරණ ප්‍රදර්ශනාගාරය' },
    title: { en: 'Explore Concert-Grade Hardware', si: 'ප්‍රීමියම් ඉවෙන්ට් උපකරණ' },
    subtitle: {
      en: 'Every fixture, speaker stack, and LED cabinet in our catalogue maps directly to the live configurator and transparent day rates.',
      si: 'අපගේ සෑම LED පැනලයක්ම, සවුන්ඩ් සිස්ටම් එකක්ම සහ ලයිට් රිග් එකක්ම කෙලින්ම ස්ටේජ් ස්ටුඩියෝවේ පරීක්ෂා කළ හැකිය.',
    },
    testBtn: { en: 'Test in Stage Studio', si: 'ස්ටේජ් ස්ටුඩියෝවේ බලන්න' },
    categories: {
      all: { en: 'All Gear', si: 'සියල්ල' },
      led: { en: 'LED Walls', si: 'LED වෝල්' },
      sound: { en: 'Sound Arrays', si: 'සවුන්ඩ්' },
      lighting: { en: 'Lighting Rigs', si: 'ලයිටින්' },
      booth: { en: 'DJ Booths', si: 'DJ බූත්' },
      fx: { en: 'FX & Truss', si: 'FX සහ ට්‍රස්' },
    },
  },
  howItWorks: {
    eyebrow: { en: 'FROM ENQUIRY-AND-WAIT TO SEE-AND-BOOK', si: 'ක්‍රියාවලිය' },
    title: { en: 'Four Steps to Showtime', si: 'පියවර 4කින් ඔබේ උත්සවයට' },
    steps: [
      {
        num: '01',
        title: { en: 'Pick or Build', si: 'තෝරන්න හෝ හදන්න' },
        desc: {
          en: 'Start from a curated Wedding, Corporate, or Concert rig—or dial in custom LED dimensions and fixtures.',
          si: 'සූදානම් පැකේජ් එකකින් පටන් ගන්න, නැතහොත් LED ප්‍රමාණය සහ උපකරණ ඔබටම තෝරාගන්න.',
        },
      },
      {
        num: '02',
        title: { en: 'Preview Live', si: 'සජීවීව දකින්න' },
        desc: {
          en: 'Inspect 2D elevation/floorplans or orbit a real-time 3D stage with crowd scale and your own screen media.',
          si: '2D බ්ලූප්‍රින්ට් හෝ 3D ස්ටේජ් එක කරකවා බලන්න, ඔබේ පින්තූර/වීඩියෝ තිරයේ පරීක්ෂා කරන්න.',
        },
      },
      {
        num: '03',
        title: { en: 'Instant Quote', si: 'ක්ෂණික කොටේෂන්' },
        desc: {
          en: 'See transparent LKR line-by-line totals, power kW load, crew count, and shareable links immediately.',
          si: 'විනිවිද පෙනෙන LKR මිල ගණන්, විදුලි බලය සහ කාර්ය මණ්ඩලය එවෙලේම දැනගන්න.',
        },
      },
      {
        num: '04',
        title: { en: 'Tech Confirm & Showtime', si: 'තහවුරු කර ෂෝ එකට' },
        desc: {
          en: 'Send your exact setup to our engineers on WhatsApp or request confirmation to lock your event date.',
          si: 'ඔබේ සම්පූර්ණ සෙටප් එක එක ක්ලික් එකකින් WhatsApp හරහා යවා දිනය වෙන්කරගන්න.',
        },
      },
    ],
  },
  studio: {
    wizardMode: { en: 'Guided Steps', si: 'පියවරෙන් පියවර' },
    allOptionsMode: { en: 'All Options', si: 'සියලු විකල්ප' },
    steps: [
      { en: 'Event & Venue', si: 'ස්ථානය' },
      { en: 'Stage & LED', si: 'LED තිරය' },
      { en: 'Sound & Booth', si: 'සවුන්ඩ්' },
      { en: 'Lights & FX', si: 'ලයිටින්' },
      { en: 'Review', si: 'සමාලෝචනය' },
    ],
    blueprint2d: { en: '2D Blueprint', si: '2D බ්ලූප්‍රින්ට්' },
    stage3d: { en: '3D Stage', si: '3D ස්ටේජ්' },
    frontView: { en: 'Front Elevation', si: 'ඉදිරිපස' },
    topView: { en: 'Top Floorplan', si: 'ඉහළ සැලැස්ම' },
    cams: {
      crowd: { en: 'Crowd', si: 'අමුත්තන්' },
      front: { en: 'Front', si: 'ඉදිරිපස' },
      dj: { en: 'DJ POV', si: 'DJ දෘශ්‍යය' },
      top: { en: 'Top', si: 'ඉහළින්' },
      side: { en: 'Side', si: 'පැත්තෙන්' },
    },
    playTour: { en: 'Play Tour', si: 'ටූර් එක' },
    stopTour: { en: 'Stop Tour', si: 'නවත්වන්න' },
    day: { en: 'Day', si: 'දවල්' },
    night: { en: 'Night', si: 'රාත්‍රී' },
    ledMedia: { en: 'LED Media', si: 'LED තිරය' },
    snapshot: { en: 'PNG Snapshot', si: 'පින්තූරය' },
    copyLink: { en: 'Share Link', si: 'ලින්ක් කොපි' },
    copied: { en: 'Link Copied', si: 'කොපි වුණා' },
    pdfQuote: { en: 'PDF Quote', si: 'PDF කොටේෂන්' },
    confirmQuote: { en: 'Confirm Quote', si: 'කොටේෂන් තහවුරු' },
    talkTech: { en: 'Talk to Technician', si: 'තාක්ෂණික සහාය' },
    getQuote: { en: 'Get Quote', si: 'කොටේෂන් ගන්න' },
    estTotal: { en: 'Estimated Total', si: 'ඇස්තමේන්තු මුළු මිල' },
    estRange: { en: 'Estimated Range (Complex Build)', si: 'ඇස්තමේන්තු පරාසය (සංකීර්ණ)' },
    exactQuoteBadge: { en: 'Standard Build · Itemised', si: 'සම්මත සෙටප් · නිශ්චිත මිල' },
    breakdown: { en: 'Itemised Breakdown', si: 'මිල විස්තරය' },
    generatorWarn: {
      en: 'Dedicated generator / 3-phase power advised (> 10 kW)',
      si: 'වෙනම ජෙනරේටරයක් හෝ 3-phase විදුලිය නිර්දේශිතයි (> 10 kW)',
    },
    viewingDist: { en: 'Min. viewing distance', si: 'අවම නැරඹුම් දුර' },
    lockedTier2: { en: 'Available in Tier 2 (3D)', si: 'Tier 2 (3D) හි ලබාගත හැක' },
    lockedTier3: { en: 'Available in Tier 3 (Pro 3D)', si: 'Tier 3 (Pro 3D) හි ලබාගත හැක' },
    back: { en: 'Back', si: 'ආපසු' },
    next: { en: 'Next Step', si: 'ඊළඟ පියවර' },
    demoNotice: {
      en: 'Indicative demo rates (LKR) · Final rates set via Admin CMS',
      si: 'ආදර්ශ මිල ගණන් (රු.) · සැබෑ මිල ඇඩ්මින් පැනලයෙන් සකසයි',
    },
  },
  modal: {
    title: { en: 'Confirm Your Stage Quote', si: 'ඔබේ ස්ටේජ් කොටේෂන් එක තහවුරු කරන්න' },
    subtitle: {
      en: 'We receive your exact stage configuration, power estimate, and preferred event date. A production engineer will confirm availability within 24 hours.',
      si: 'ඔබේ සම්පූර්ණ ස්ටේජ් සෙටප් එක සහ දිනය අපට ලැබේ. පැය 24ක් ඇතුළත අපේ ඉංජිනේරුවෙකු තහවුරු කරයි.',
    },
    namePlaceholder: { en: 'Full Name *', si: 'සම්පූර්ණ නම *' },
    phonePlaceholder: { en: 'Phone / WhatsApp (+94...) *', si: 'දුරකථන / WhatsApp *' },
    emailPlaceholder: { en: 'Email (optional)', si: 'ඊමේල් (අවශ්‍ය නම්)' },
    venuePlaceholder: { en: 'Venue name & special requests', si: 'උත්සව ශාලාව සහ සටහන්' },
    submit: { en: 'Lock Quote & Open WhatsApp', si: 'තහවුරු කර WhatsApp යවන්න' },
    cancel: { en: 'Cancel', si: 'අවලංගු කරන්න' },
    successTitle: { en: 'Quote Reference Locked', si: 'කොටේෂන් අංකය සුරැකුණා' },
    openWhatsapp: { en: 'Send Setup on WhatsApp', si: 'WhatsApp හරහා යවන්න' },
    close: { en: 'Close', si: 'වසන්න' },
  },
} as const;

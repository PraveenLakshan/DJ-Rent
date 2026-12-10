# Rough Idea Blueprint — Event & DJ Stage Configurator Platform

> **Status:** Working concept synthesis based on existing workspace proposals, screenshots, and the interactive 2D/3D prototype. No production code or existing files have been modified.

---

## 1. Workspace Inventory

| File | Type | Summary |
|---|---|---|
| `event-configurator-proposal.html` | HTML Slide Deck | Concise 12-slide bilingual pitch deck (6 English + 6 Sinhala) introducing 3 tiers (*Launch · 2D*, *Experience · 3D*, *Signature · Advanced 3D*) at LKR 75k / 185k / 375k and one LKR 7,500/mo care plan. |
| `Event_Configurator_Proposal_EN_SI.pdf` | PDF (12 pages) | Rendered PDF export of `event-configurator-proposal.html` (identical content). |
| `event-platform-enterprise-proposal.html` | HTML Slide Deck | Commercial 14-slide deck (12 EN + 2 SI summary) positioning an "Event Experience Platform" with 6 modules, illustrative ROI business case, 3 care plans, and renamed tiers (*Foundation*, *Professional*, *Enterprise*). |
| `Event_Platform_Enterprise_Proposal.pdf` | PDF (14 pages) | Rendered PDF export of `event-platform-enterprise-proposal.html` (identical content). |
| `Event_Platform_Proposal_A4.html` | HTML A4 Document | Detailed 25-page client proposal covering visual tier captures, 7-step configurator spec, pricing-rules formulas, admin CMS, 28-row scope matrix, NFRs, Next.js + Three.js/R3F architecture, Gantt charts, governance, IP, and T&Cs. |
| `Event_Platform_Proposal_A4.pdf` | PDF (25 pages) | Rendered PDF export of `Event_Platform_Proposal_A4.html` (identical content). |
| `dj-configurator/index.html` | Interactive Prototype | Single-file HTML/CSS/JS + Three.js r160 stage configurator featuring 2D/3D camera modes, tier-gating switcher, 5-step wizard + all-options mode, procedural 3D stage/crowd/venues, LED canvas texture & media upload, live LKR quote, upsell cards, URL sharing, PNG/print-PDF export, and WhatsApp/localStorage lead flow. |
| `assets/tier_1.png` | Screenshot | Prototype capture of Tier 1 (*Launch*): flat front-on orthographic view of an 8 m × 3.5 m LED wall ("Annual Gala 2027"), equalizer graphic, DJ booth, speaker stacks, and static blue light cones. |
| `assets/tier_2.png` | Screenshot | Prototype capture of Tier 2 (*Experience*): 3D perspective view of the same 8 m × 3.5 m stage with bloom, moving light beams, stage floor pools, and instanced crowd silhouettes. |
| `assets/tier_3.png` | Screenshot | Prototype capture of Tier 3 (*Signature*): 3D perspective view inside the hotel ballroom venue with maroon wall panels, gold trim, rainbow light mode, green lasers, larger speaker stacks, crowd, and a 10 m × 4 m LED wall ("Nimal & Kamani"). |

---

## 2. Project Vision & Rough Concept

The platform is a branded website for a Sri Lankan DJ, sound, lighting, and LED-wall rental business that turns slow WhatsApp/phone quote exchanges into a visual **"explore → configure → see live price → enquire/book"** flow.

### Core Concept (Written Docs + Visual Prototype Combined)
- **Two ways to buy:**
  1. **Digital Showroom (Ready-made):** Curated event packages (Wedding, Birthday, Corporate, Concert) and individual equipment pages backed by real photos and past-event videos, managed by the client's staff without a developer.
  2. **Build-Your-Own Stage Configurator:** An interactive visual builder (dark nightlife UI `#0B0E14` with crimson `#ff3d57` accents) where buyers resize the stage and LED wall, choose DJ booth, sound stacks, lighting rigs, and extras (truss, fog, laser), preview custom text/images/videos on the LED wall, and watch an itemised LKR price update in real time.
- **Guided upsell & technical transparency:** The prototype pairs the visual stage with auto-generated *Essential / Signature / Premium* comparison cards, contextual *Smart add-ons* (e.g., larger sound when guest count > 100), and live technical estimates (pixel resolution, kW power draw with generator alert, crew count).
- **Sales-assist, not blind automation:** Standard setups show clear itemised pricing; complex builds (large walls, outdoor venues, rigging, outstation transport, multi-day hires) present a price range and offer a **Dual CTA** — *Request/Confirm Quote* or *Talk to a Technician* — sending the full setup and shareable link directly to the team via WhatsApp, email, or admin lead inbox.

---

## 3. Tier-by-Tier Rough Mapping

> **Legend:** `[Docs]` = directly stated in proposal files · `[Prototype]` = implemented in `dj-configurator/index.html` · `[Inferred]` = architectural/product connection inferred to align with your PHP → React tier structure.

### Tier 1: PHP + 2D Preview (*Launch / Foundation* — LKR 75,000 · 3 weeks)
- **Core Scope**
  - `[Docs]` Branded digital showroom: curated event packages, equipment catalogue pages, photo/video gallery, mobile-first layout.
  - `[Docs]` Basic admin panel to manage items, prices, presets, and basic media uploads; 1-hour training.
  - `[Inferred]` Built on a lightweight PHP + MySQL stack (e.g., clean PHP/PDO or Laravel/Slim) suited to low-cost local shared hosting/cPanel and a 3-week delivery window.
- **2D Customization Mechanics**
  - `[Docs]` Guided configurator wizard with 3 event presets, 1 default venue context, resizable LED wall + pixel-pitch guidance, DJ booth, sound, lighting, and extras.
  - `[Docs]` Flat 2D stage preview (`tier_1.png` shows front-on layout with floating LED dimension badge; A4 §6 also mentions top-down layout).
  - `[Inferred]` Replace the prototype's WebGL orthographic renderer with a pure **HTML5 2D Canvas or SVG** renderer (front view + optional top-down footprint) so Tier 1 has zero WebGL overhead and loads reliably on entry-level phones.
- **Quote Flow**
  - `[Docs]` Live itemised LKR calculator, lead-capture form + Dual CTA (*Request Quote* / *Talk to Technician*), WhatsApp and email quote hand-off.
  - `[Inferred]` Server-side PHP quote validation + simple DB lead table (replacing the prototype's `localStorage` storage) and email/WhatsApp notification trigger.

### Tier 2: React + 3D Preview (*Experience / Professional* — LKR 185,000 · 6 weeks)
- **Core Scope**
  - `[Docs]` Everything in Tier 1, expanded to 6 event presets, bilingual **English + Sinhala** UI, admin media upload manager, lead list with pipeline statuses (`new → contacted → quoted → won/lost`), basic insights, automatic 2D fallback on weak devices, and 2-hour training.
  - `[Docs]` `[Inferred]` Frontend built in **React + TypeScript + Three.js / React Three Fiber** (Next.js per A4 §11 for showroom SEO, or React SPA paired with a shared PHP/Node API if upgrading from Tier 1).
- **3D Viewer Interactions**
  - `[Docs]` `[Prototype]` Real-time 3D stage with orbit/zoom/pan controls, 4 camera presets (*Front*, *Crowd view*, *Top*, *Side*), auto-rotate, and guided camera *Play tour*.
  - `[Docs]` `[Prototype]` Instanced crowd preview (0–180 guests scaled to stage/hall), animated moving heads, pulsing floor light pools, woofer/DJ beat motion, and bloom.
  - `[Docs]` `[Prototype]` LED Content Simulator: live event title overlay, equalizer/wave graphics, and client-side photo/video upload mapped onto the LED wall; PNG snapshot download.
- **Booking & Quote Flow**
  - `[Docs]` Upgraded quote engine: complex-build price-range logic, crew count, transport zones, multi-day hire discounts, and kW power/generator estimates.
  - `[Docs]` `[Prototype]` Shareable setup link (URL state or saved short-link ID), WhatsApp hand-off, booking request with **manual date hold**.
  - `[Prototype]` `[Inferred]` Auto-generated *Essential / Signature / Premium* package switcher and rule-based *Smart add-ons* to lift average booking value.

### Tier 3: React Flagship + Advanced 3D (*Signature / Enterprise* — LKR 375,000 · 10 weeks)
- **Premium 3D & Live Customizations**
  - `[Docs]` `[Prototype]` 5+ venue templates (Indoor Hall, Hotel Ballroom, Outdoor Lawn, Club, etc.), 4+ lighting modes (*Static, Pulse, Chase, Rainbow*), custom light colour themes, and **Day / Night** environment switching.
  - `[Docs]` 12 event presets and a 3D item/scene content manager (admin-configurable dimensions/mappings for approved low-poly assets).
- **Booking, Payments & Commercial Automation**
  - `[Docs]` Branded **PDF quote export** embedding a rendered snapshot of the customer's configured stage and itemised breakdown.
  - `[Docs]` Live **date availability & booking calendar** to prevent double-booking, paired with **online advance/deposit payment** via a Sri Lankan payment gateway (`[Inferred]` e.g., PayHere or WebXPay).
  - `[Docs]` Advanced pricing rules (seasonal rates, bundles, promotional codes, rule preview before publishing).
- **Enterprise Admin & Insights**
  - `[Docs]` Full **Insights dashboard** (most-configured packages/sizes, funnel drop-off, lead sources, win/loss tracking).
  - `[Docs]` Multi-user roles & permissions, activity audit log, branded transactional emails, advanced media manager, and 4-hour training with video guides.

---

## 4. Review of Existing 2D & 3D Samples

### What Works Well Today (`dj-configurator/index.html` & `assets/tier_1..3.png`)
- **Effective live sales demo:** The *Preview as: Launch / Experience / Signature* switcher lets a prospect immediately feel the difference between 2D static, 3D live + crowd, and 3D venues + rainbow lighting + lasers in one screen.
- **Zero-asset procedural stage:** Stage deck, LED frame, truss bays, stacked speakers, moving heads, lasers, fog planes, instanced crowd, and 3 venues are all generated procedurally—giving instant parametric resizing without waiting on heavy 3D files.
- **Working LED content simulator:** Dynamic `<canvas>` texture with pixel-grid pattern, auto-fitting EN/SI title text, and local image/video upload clearly demonstrates the "see your own event" hook.
- **Conversion-focused UX patterns:** Guided wizard + "All options" toggle, live kW/crew/resolution badges, *Essential/Signature/Premium* comparison cards, contextual *Smart add-ons*, and URL-hash sharing are already wired end to end.

### How the Samples Should Evolve into Production
1. **True 2D Engine for Tier 1 & Fallback:** Decouple 2D from Three.js. Currently, `tier_1.png` still initializes WebGL + bloom and renders an orthographic 3D scene (causing artifacts like a dark back-wall pillar slicing vertically above the truss and the DJ's head overlapping the LED text). Build a crisp SVG/Canvas 2D front + top-down planner for Tier 1 and Tier 2/3 low-end fallback.
2. **Hybrid Procedural + Low-Poly `.glb` Models:** Keep parametric code for scalable geometry (stage, LED wall, truss spans, room shells) and replace primitive boxes/spheres (DJ booth, decks, speaker cabinets, moving heads, DJ figure) with Draco/KTX2-compressed `.glb` models reflecting the client's real gear.
3. **Database-Driven Pricing & Real Persistence:** Extract hardcoded `RATES`, `PRESETS`, `CREW_RATE`, and `TRANSPORT` into a backend API + admin CMS; replace `localStorage` leads, empty `OWNER_WA`, and browser `print()` PDF popups with real database records, server-side PDF rendering, and proper notifications.
4. **LED & Lighting Fidelity:** Snap LED sizing to real cabinet modules (e.g., 0.5 m × 0.5 m), add aspect-ratio/low-resolution upload warnings (specified in A4 §6, missing in prototype), and upgrade volumetric beams/fog/lasers (current `THREE.Line` lasers are fixed 1px width on most GPUs).

### Early Performance, Mobile & Asset-Loading Risks
- **Per-frame GPU/CPU churn in `loop()`:**
  - `drawLed()` runs at 60 fps even in flat Tier 1, recreating `ctx.createPattern(gridPat, 'repeat')` every frame and forcing `ledTex.needsUpdate = true` (full texture upload every frame).
  - `UnrealBloomPass` runs full post-processing passes even when `bloom.strength === 0`, and `preserveDrawingBuffer: true` degrades mobile tile-based GPU performance (snapshot capture can instead trigger immediately after a single on-demand render).
- **Full scene rebuild + memory leaks on slider drag:** Every slider `input` event triggers `clearScene()` + `build()`, causing frame drops on mid-range phones. `ledMesh`'s material and `beamMat()` shader materials are not tracked in `mats[]` for disposal, and `URL.createObjectURL()` is never revoked on repeat uploads.
- **CDN waterfall & cold start:** Loading unbundled `three@0.160.0` from `unpkg.com` via importmap risks missing the "< 3 s on 4G" target. Production needs bundled, tree-shaken builds, lazy-loaded 3D chunks, and local/CDN-cached assets.
- **Mobile layout breakage in prototype CSS:**
  - `.cta` uses `display:grid!important; min-width:340px!important` (line 65), overriding the mobile media query (`flex-direction:row`) and overflowing narrow 320–360 px screens.
  - On mobile (`58vh` canvas), the absolute-positioned `.hud` overlays and obscures the stage, while `.lines` is set to `display:none`—hiding the itemised quote breakdown from mobile buyers entirely.
  - No WebGL capability check or automatic 2D fallback exists yet in code.
- **Showroom media weight:** Client-uploaded event videos can exhaust storage/bandwidth quickly unless strictly capped, transcoded, or embedded via an external video host (YouTube/Vimeo/Cloudflare Stream).

---

## 5. Gaps, Conflicts & Open Questions

### Contradictions Across Documents & Prototype

| Topic | Conflict Found in Workspace |
|---|---|
| **Tech stack across tiers** | Your target roadmap specifies **Tier 1 = PHP + 2D** and **Tier 2/3 = React + 3D**, whereas `Event_Platform_Proposal_A4.html` (§11) specifies **Next.js + React + R3F** across all tiers with a "pay the difference" upgrade path and no mention of PHP. |
| **Tier naming** | `event-configurator-proposal.html` and the prototype (plus `tier_1..3.png`) use **Launch / Experience / Signature**; `event-platform-enterprise-proposal.html` and `Event_Platform_Proposal_A4.html` use **Foundation / Professional / Enterprise**. Meanwhile, the prototype also uses *Signature* as a customer equipment package level (*Essential / Signature / Premium*). |
| **PDF quote export** | Restricted to **Tier 3** in both slide decks, A4 §1C/1D, and the prototype, **but** ticked as **✓ included in all 3 tiers** in A4 §9 (Functional Scope Matrix). |
| **Bilingual EN / SI** | Listed in **Tier 2+** in `event-platform-enterprise-proposal.html` §7 and A4 §1C/§9, listed as **Enterprise (Tier 3)** in A4 §1 (Exec Summary) and §10 (NFRs), and unlocked in **all tiers** in the prototype. |
| **Booking & date hold** | Assigned to **Tier 2** in A4 §1C & §9 (*Booking request & date hold*), but restricted to **Tier 3** in both slide decks and the prototype (which locks the date picker to Tier 3). |
| **Shareable setup link** | Tier 2+ in `event-configurator-proposal.html`, "Basic" in Tier 1 in `event-platform-enterprise-proposal.html`, ✓ all tiers in A4 §9, and active in all tiers in the prototype. |
| **Wizard steps** | A4 §6 specifies a **7-step wizard**; the prototype implements a **5-step wizard** with different grouping. |
| **LED pricing unit & pitches** | Slide decks reference **per sq.ft**, A4 §7 models **0.5 m panel count**, and the prototype calculates **per m²**. Pitch options differ (`P2.6 / P3.9 / P4.8` in A4 §6 vs `P2.9 / P3.9 / P5.0` in prototype). |
| **Price-range behaviour** | A4 §7 states only **complex builds** show a Low–High range (standard builds show one exact figure); the prototype applies a fixed `−8% / +12%` range to **every** quote. |
| **2D view & capture mismatch** | A4 §6 promises **top-down and front** 2D views, but `tier_1.png` and prototype only provide front-on. A4 §1B captions claim all 3 captures show the same `8 m × 3.5 m` stage, though `tier_3.png` displays `10 m × 4 m`. |
| **Care plan SLAs & 3D demo** | Slide deck 1 promises a 3D demo in **7 days** and lists 1 care plan (LKR 7,500); A4 puts 3D demo at Week 5 (M4) and lists 3 care plans whose response SLAs differ between Enterprise deck slide 9 (*Business: 2 days, Priority: same-day*) and A4 §16 (*Essential: 2 days, Business: 1 day, Priority: 4 hrs*). |

### Missing Decisions to Clarify Before Technical Spec
- **Stack & Upgrade Boundary:** Should Tier 1 be a standalone PHP app (cheaper initial launch, rewrite on upgrade) or a **PHP REST API + Admin** shared across all tiers so Tier 2 simply swaps/upgrades the frontend to React + R3F?
- **Pricing & Tax Rules:** Real client rate card; LED pricing unit (sq.ft vs m² vs cabinet); whether DJ/MC performance fees are separate from DJ booth hardware; exact complexity triggers and `±%` range; multi-day discount % (docs cite 15–30%, prototype uses 25%); outstation transport calculation (zones vs km); VAT/SSCL tax handling; quote validity period; deposit %.
- **Gear Catalogue & Stock Model:** Final equipment list, presets, and whether Tier 3's booking calendar tracks **whole-business single-date availability** or **per-item stock inventory across concurrent events** (e.g., two weddings on the same Saturday).
- **Booking & Payments:** Expiration rules for manual date holds (Tier 2); chosen Sri Lankan payment gateway (PayHere / WebXPay / bank transfer slip upload); cancellation/refund terms; `wa.me` deep links vs WhatsApp Business API.
- **Admin, Media & Compliance:** Hosting environment (shared cPanel vs VPS/Cloud + S3/R2), video upload size caps vs external embeds, who provides Sinhala copy for admin-added items, and retention/deletion policy for customer-uploaded LED preview photos/videos under Sri Lanka's PDPA.

---

## 6. Recommended Next Steps

1. **Resolve Internal Proposal & Stack Conflicts (1–2 days)**
   - Lock one consistent set of tier names, reconcile the feature matrix (especially PDF export, bilingual EN/SI, date hold, and SLAs) across all proposals, and decide the PHP (Tier 1) → React (Tier 2/3) architectural boundary.
2. **Run Client Discovery Workshop (Half-day)**
   - Walk the client through `dj-configurator/index.html`, confirm their preferred tier, and collect real inputs: equipment catalogue, rate card, LED panel dimensions/pitches, complexity rules, concurrent-booking reality, media samples, brand assets, and payment gateway preference.
3. **Lock Master Proposal & Commercial Sign-Off (2–3 days)**
   - Consolidate into one canonical client-facing proposal (replacing `[Client Name]` placeholders and reconciling the 3 overlapping proposal files), attach the locked scope matrix and milestone acceptance criteria, and secure kickoff approval.
4. **Draft Technical Specification & Architecture Blueprint (3–5 days)**
   - Define database schema (catalogue, pricing rules, leads, bookings/inventory), API contract, true 2D SVG/Canvas renderer spec, R3F 3D scene & `.glb` asset budget, mobile layout wireframes, and security/PDPA handling.
5. **Execute Technical Validation Spike (Week 1 of Build)**
   - Benchmark the 2D renderer, WebGL device-fallback detector, and optimized 3D scene (fixing per-frame canvas redraws and material leaks) on a mid-range Android device over throttled 4G before building out full showroom and admin modules.

import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { LIGHTING_OPTIONS, SOUND_OPTIONS } from '../../data/catalogue';
import { DemoTier, StageConfig, UploadedMedia, VenueId, View2DMode } from '../../types/configurator';

export interface StageCanvasHandle {
  captureSnapshot: () => string | null;
}

interface Stage2DCanvasProps {
  config: StageConfig;
  tier: DemoTier;
  view2DMode: View2DMode;
  uploadedMedia: UploadedMedia | null;
  showDj?: boolean;
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  return [
    parseInt(clean.slice(0, 2), 16) || 255,
    parseInt(clean.slice(2, 4), 16) || 61,
    parseInt(clean.slice(4, 6), 16) || 87,
  ];
}

function rgba(hex: string, alpha: number): string {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export const Stage2DCanvas = forwardRef<StageCanvasHandle, Stage2DCanvasProps>(
  ({ config, tier, view2DMode, uploadedMedia, showDj = true }, ref) => {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const configRef = useRef(config);
    const tierRef = useRef(tier);
    const modeRef = useRef(view2DMode);
    const mediaRef = useRef(uploadedMedia);
    const showDjRef = useRef(showDj);

    configRef.current = config;
    tierRef.current = tier;
    modeRef.current = view2DMode;
    mediaRef.current = uploadedMedia;
    showDjRef.current = showDj;

    useImperativeHandle(ref, () => ({
      captureSnapshot: () => {
        const c = canvasRef.current;
        if (!c) return null;
        return c.toDataURL('image/png');
      },
    }));

    useEffect(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const stageBuf = document.createElement('canvas');
      const sctx = stageBuf.getContext('2d')!;

      let rafId = 0;
      let disposed = false;

      const triggerRedraw = () => {
        if (disposed) return;
        cancelAnimationFrame(rafId);
        rafId = requestAnimationFrame(renderFrame);
      };

      /** Well-Lit Architectural Indoor & Outdoor Venue Backdrops (Zero Pitch-Black Voids!) */
      const drawVenueBackdrop = (
        g: CanvasRenderingContext2D,
        w: number,
        h: number,
        floorY: number,
        venue: VenueId,
        night: boolean,
        accent: string,
      ) => {
        const cx = w / 2;

        if (venue === 'hotel') {
          // === 5-STAR LUXURY INDOOR BALLROOM (Warm Cream Wainscot, Gold Moldings & Chandeliers) ===
          const bg = g.createLinearGradient(0, 0, 0, floorY);
          bg.addColorStop(0, night ? '#271C13' : '#57422E');
          bg.addColorStop(0.55, night ? '#3A2A1C' : '#70573F');
          bg.addColorStop(1, night ? '#2A1E14' : '#54402D');
          g.fillStyle = bg;
          g.fillRect(0, 0, w, floorY);

          // Wainscot Wall Molding Frames across Ballroom Rear Wall
          const panelCount = 5;
          const pGap = w * 0.03;
          const pW = (w - pGap * (panelCount + 1)) / panelCount;
          for (let i = 0; i < panelCount; i++) {
            const px = pGap + i * (pW + pGap);
            const py = floorY * 0.18;
            const ph = floorY * 0.72;
            g.fillStyle = night ? 'rgba(78, 58, 40, 0.42)' : 'rgba(148, 118, 88, 0.35)';
            g.strokeStyle = 'rgba(240, 196, 117, 0.42)';
            g.lineWidth = 1.2;
            g.fillRect(px, py, pW, ph);
            g.strokeRect(px, py, pW, ph);
          }

          // Fluted Marble Columns + Glowing Wall Sconces
          for (const f of [0.06, 0.19, 0.81, 0.94]) {
            const x = w * f;
            const colW = Math.max(18, w * 0.024);
            const colGrad = g.createLinearGradient(x - colW / 2, 0, x + colW / 2, 0);
            colGrad.addColorStop(0, night ? '#261B13' : '#574331');
            colGrad.addColorStop(0.5, night ? '#5E4834' : '#9E8267');
            colGrad.addColorStop(1, night ? '#261B13' : '#574331');
            g.fillStyle = colGrad;
            g.fillRect(x - colW / 2, 0, colW, floorY);

            const wash = g.createRadialGradient(x, floorY * 0.42, 3, x, floorY * 0.42, w * 0.09);
            wash.addColorStop(0, 'rgba(255, 224, 156, 0.48)');
            wash.addColorStop(1, 'rgba(255, 210, 130, 0)');
            g.fillStyle = wash;
            g.fillRect(x - w * 0.09, 0, w * 0.18, floorY);

            g.fillStyle = '#FFEAB8';
            g.fillRect(x - 3, floorY * 0.39, 6, 18);
            g.fillStyle = '#F0C475';
            g.fillRect(x - colW * 0.65, floorY - 8, colW * 1.3, 4);
          }

          // 3 Sparkling Crystal-Gold Chandeliers
          for (const cf of [0.23, 0.5, 0.77]) {
            const chx = w * cf;
            const chy = Math.max(42, h * 0.125);
            const rad = Math.min(115, w * 0.12);
            const halo = g.createRadialGradient(chx, chy, 4, chx, chy, rad);
            halo.addColorStop(0, 'rgba(255, 234, 178, 0.65)');
            halo.addColorStop(0.45, 'rgba(240, 196, 117, 0.18)');
            halo.addColorStop(1, 'rgba(240, 196, 117, 0)');
            g.fillStyle = halo;
            g.beginPath();
            g.arc(chx, chy, rad, 0, Math.PI * 2);
            g.fill();

            g.strokeStyle = '#F0C475';
            g.lineWidth = 1.6;
            g.beginPath();
            g.moveTo(chx, 0);
            g.lineTo(chx, chy - 10);
            g.stroke();

            for (let tierIdx = 0; tierIdx < 3; tierIdx++) {
              const rw = (36 - tierIdx * 10) * Math.min(1.05, w / 860);
              const ry = chy - 8 + tierIdx * 8;
              g.strokeStyle = '#FFE4A3';
              g.lineWidth = 2.2;
              g.beginPath();
              g.moveTo(chx - rw, ry);
              g.lineTo(chx + rw, ry);
              g.stroke();
            }
          }

          // Polished Warm Emperador Marble Floor
          const fl = g.createLinearGradient(0, floorY, 0, h);
          fl.addColorStop(0, night ? '#2D2016' : '#4E3B2B');
          fl.addColorStop(1, night ? '#150F0A' : '#2B2017');
          g.fillStyle = fl;
          g.fillRect(0, floorY, w, h - floorY);
        } else if (venue === 'outdoor') {
          // === LUXURY OUTDOOR COASTAL RESORT / FESTIVAL LAWN (Day & Night!) ===
          const sky = g.createLinearGradient(0, 0, 0, floorY);
          if (night) {
            sky.addColorStop(0, '#0D1D3E');
            sky.addColorStop(0.55, '#193366');
            sky.addColorStop(1, '#2D528C');
          } else {
            sky.addColorStop(0, '#3B7DD8');
            sky.addColorStop(0.58, '#82BBF7');
            sky.addColorStop(1, '#FFEAD0');
          }
          g.fillStyle = sky;
          g.fillRect(0, 0, w, floorY);

          if (night) {
            g.fillStyle = 'rgba(240, 248, 255, 0.85)';
            for (let i = 0; i < 70; i++) {
              const sx = (((i * 197 + 43) % 1000) / 1000) * w;
              const sy = (((i * 113 + 19) % 1000) / 1000) * (floorY * 0.68);
              const r = i % 5 === 0 ? 1.6 : 1.0;
              g.beginPath();
              g.arc(sx, sy, r, 0, Math.PI * 2);
              g.fill();
            }
          } else {
            const sx = w * 0.75;
            const sy = floorY * 0.34;
            const sunG = g.createRadialGradient(sx, sy, 8, sx, sy, w * 0.26);
            sunG.addColorStop(0, 'rgba(255, 252, 235, 0.96)');
            sunG.addColorStop(0.25, 'rgba(255, 224, 166, 0.5)');
            sunG.addColorStop(1, 'rgba(255, 210, 150, 0)');
            g.fillStyle = sunG;
            g.fillRect(0, 0, w, floorY);
          }

          // Coastal Ocean Shimmer + Resort Stone Balustrade
          g.fillStyle = night ? '#142F59' : '#3C84C6';
          g.fillRect(0, floorY - 22, w, 14);
          g.fillStyle = night ? '#46536B' : '#EBF0F7';
          g.fillRect(0, floorY - 8, w, 8);

          // Festoon String Lights
          g.strokeStyle = night ? 'rgba(255,255,255,0.22)' : 'rgba(30,41,59,0.22)';
          g.lineWidth = 1.1;
          g.beginPath();
          g.moveTo(0, h * 0.13);
          g.quadraticCurveTo(cx, h * 0.21, w, h * 0.13);
          g.stroke();
          for (let i = 1; i < 16; i++) {
            const u = i / 16;
            const bx = u * w;
            const by = (1 - u) * (1 - u) * (h * 0.13) + 2 * (1 - u) * u * (h * 0.21) + u * u * (h * 0.13);
            const bg = g.createRadialGradient(bx, by, 1, bx, by, 9);
            bg.addColorStop(0, '#FFF5D6');
            bg.addColorStop(0.45, 'rgba(255, 214, 130, 0.6)');
            bg.addColorStop(1, 'rgba(255, 214, 130, 0)');
            g.fillStyle = bg;
            g.beginPath();
            g.arc(bx, by, 9, 0, Math.PI * 2);
            g.fill();
          }

          // Sunlit / Uplit Tropical Palms on Outer Flanks
          const drawPalm = (px: number, lean: number, scale: number) => {
            const baseY = floorY - 6;
            const topX = px + lean;
            const topY = floorY - h * 0.44 * scale;
            g.strokeStyle = night ? '#2E2620' : '#6B533E';
            g.lineWidth = Math.max(5, 7.5 * scale);
            g.beginPath();
            g.moveTo(px, baseY);
            g.quadraticCurveTo(px + lean * 0.35, (baseY + topY) / 2, topX, topY);
            g.stroke();

            g.strokeStyle = night ? '#1E4632' : '#2E733F';
            g.lineWidth = Math.max(2.2, 3.5 * scale);
            for (let a = 0; a < 7; a++) {
              const ang = -Math.PI * 0.92 + (a / 6) * Math.PI * 1.1;
              const len = (38 + (a % 2) * 14) * scale;
              g.beginPath();
              g.moveTo(topX, topY);
              g.quadraticCurveTo(
                topX + Math.cos(ang) * len * 0.6,
                topY + Math.sin(ang) * len * 0.45 - 8,
                topX + Math.cos(ang) * len,
                topY + Math.sin(ang) * len + 12,
              );
              g.stroke();
            }
          };
          drawPalm(w * 0.055, 18, 1.0);
          drawPalm(w * 0.945, -18, 1.04);

          // Lush Emerald Lawn Floor
          const lawn = g.createLinearGradient(0, floorY, 0, h);
          lawn.addColorStop(0, night ? '#152D1E' : '#31633A');
          lawn.addColorStop(1, night ? '#0B1710' : '#1E3F24');
          g.fillStyle = lawn;
          g.fillRect(0, floorY, w, h - floorY);
        } else {
          // === MODERN ARCHITECTURAL INDOOR KEYNOTE / CONCERT HALL (Well-Lit Slate & Platinum!) ===
          const bg = g.createLinearGradient(0, 0, 0, floorY);
          bg.addColorStop(0, night ? '#101A2E' : '#27395A');
          bg.addColorStop(0.58, night ? '#182642' : '#364D75');
          bg.addColorStop(1, night ? '#1E3052' : '#435E8C');
          g.fillStyle = bg;
          g.fillRect(0, 0, w, floorY);

          // Architectural Acoustic Wall Slats
          g.fillStyle = night ? 'rgba(35, 52, 84, 0.42)' : 'rgba(255, 255, 255, 0.08)';
          const slatStep = Math.max(28, w / 28);
          for (let x = slatStep; x < w; x += slatStep) {
            g.fillRect(x, floorY * 0.16, slatStep * 0.52, floorY * 0.84);
          }

          // Curved Overhead Architectural Portal Arches with Glowing Linear Coves
          for (let i = 0; i < 3; i++) {
            const ry = h * (0.045 + i * 0.055);
            g.strokeStyle = 'rgba(142, 197, 255, 0.28)';
            g.lineWidth = 2.2;
            g.beginPath();
            g.moveTo(w * 0.03, floorY * 0.36);
            g.quadraticCurveTo(cx, ry, w * 0.97, floorY * 0.36);
            g.stroke();
          }

          // Vertical Color-Synced Side Light Blades
          for (const side of [-1, 1]) {
            for (let k = 0; k < 2; k++) {
              const fx = cx + side * w * (0.42 + k * 0.045);
              g.fillStyle = rgba(accent, 0.42 - k * 0.12);
              g.fillRect(fx, floorY * 0.24, 2.5, floorY * 0.62);
            }
          }

          // Glossy Satin-Slate Studio Floor
          const fl = g.createLinearGradient(0, floorY, 0, h);
          fl.addColorStop(0, night ? '#182338' : '#2D3F61');
          fl.addColorStop(1, night ? '#0D1422' : '#1B273E');
          g.fillStyle = fl;
          g.fillRect(0, floorY, w, h - floorY);

          g.strokeStyle = 'rgba(148, 163, 184, 0.12)';
          g.lineWidth = 1;
          g.beginPath();
          for (let i = -5; i <= 5; i++) {
            g.moveTo(cx + i * (w * 0.09), floorY);
            g.lineTo(cx + i * (w * 0.2), h);
          }
          g.stroke();
        }

        const hLine = g.createLinearGradient(0, 0, w, 0);
        hLine.addColorStop(0, 'rgba(255,255,255,0)');
        hLine.addColorStop(0.5, rgba(accent, 0.5));
        hLine.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = hLine;
        g.fillRect(0, floorY - 0.5, w, 1.5);
      };

      const drawStageRig = (
        g: CanvasRenderingContext2D,
        w: number,
        floorY: number,
        ppm: number,
        timeSec: number,
      ) => {
        const cfg = configRef.current;
        const activeTier = tierRef.current;
        const media = mediaRef.current;
        const night = activeTier >= 3 ? cfg.night : true;
        const accent = cfg.color;
        const cx = w / 2;
        const isWeddingPlan = cfg.presetId === 'Wedding';

        const stageH = 0.84 * ppm;
        const stageW = cfg.stW * ppm;
        const stageTopY = floorY - stageH;

        const lightSpec = LIGHTING_OPTIONS[cfg.lights];
        const soundSpec = SOUND_OPTIONS[cfg.sound];
        const hasTruss = cfg.extras.includes('truss') || lightSpec.fixtureCount > 0;
        const trussY = stageTopY - (Math.max(cfg.ledH, 2.5) + 1.15) * ppm;
        const trussH = Math.max(12, 0.45 * ppm);
        const towerW = Math.max(10, 0.36 * ppm);

        // 1. Atmospheric Stage Halo Glow
        const haloR = Math.max(stageW * 0.68, 190);
        const halo = g.createRadialGradient(
          cx,
          stageTopY - cfg.ledH * 0.5 * ppm,
          8,
          cx,
          stageTopY - cfg.ledH * 0.5 * ppm,
          haloR,
        );
        halo.addColorStop(0, rgba(accent, night ? 0.36 : 0.18));
        halo.addColorStop(0.5, rgba(accent, night ? 0.1 : 0.04));
        halo.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = halo;
        g.fillRect(0, 0, w, floorY);

        // 2. Touring Box Truss + Bespoke Concert Arched Crown when presetId === 'Concert'
        if (hasTruss) {
          const spanHalf = stageW / 2 + 0.9 * ppm;
          const leftX = cx - spanHalf;
          const rightX = cx + spanHalf;
          const towerLX = cx - stageW / 2 - 0.16 * ppm;
          const towerRX = cx + stageW / 2 + 0.16 * ppm;
          const trussStroke = isWeddingPlan ? '#D6B172' : '#4D5B78';

          if (cfg.presetId === 'Concert') {
            // Arched Stadium Festival Roof Crown
            g.strokeStyle = '#64748B';
            g.lineWidth = 3;
            g.beginPath();
            g.moveTo(leftX, trussY - 4);
            g.quadraticCurveTo(cx, trussY - 1.35 * ppm, rightX, trussY - 4);
            g.stroke();
          }

          for (const tx of [towerLX, towerRX]) {
            g.fillStyle = isWeddingPlan ? '#2B2117' : '#121826';
            g.fillRect(tx - towerW / 2, trussY, towerW, floorY - trussY);
            g.strokeStyle = trussStroke;
            g.lineWidth = 1.6;
            g.strokeRect(tx - towerW / 2, trussY, towerW, floorY - trussY);

            const segs = Math.max(6, Math.round((floorY - trussY) / Math.max(14, towerW * 1.4)));
            g.strokeStyle = isWeddingPlan ? 'rgba(240,196,117,0.4)' : 'rgba(148, 163, 184, 0.38)';
            g.lineWidth = 1;
            g.beginPath();
            for (let i = 0; i < segs; i++) {
              const y0 = trussY + (i / segs) * (floorY - trussY);
              const y1 = trussY + ((i + 1) / segs) * (floorY - trussY);
              g.moveTo(tx + (i % 2 === 0 ? -towerW / 2 : towerW / 2), y0);
              g.lineTo(tx + (i % 2 === 0 ? towerW / 2 : -towerW / 2), y1);
            }
            g.stroke();
            g.fillStyle = isWeddingPlan ? '#8C6D3F' : '#242E42';
            g.fillRect(tx - towerW * 0.65, trussY - 2, towerW * 1.3, trussH + 4);
            g.fillRect(tx - towerW * 0.95, floorY - 6, towerW * 1.9, 6);
          }

          g.fillStyle = isWeddingPlan ? 'rgba(38, 28, 19, 0.9)' : 'rgba(16, 22, 34, 0.9)';
          g.fillRect(leftX, trussY, spanHalf * 2, trussH);
          g.strokeStyle = trussStroke;
          g.lineWidth = 2;
          g.beginPath();
          g.moveTo(leftX, trussY);
          g.lineTo(rightX, trussY);
          g.moveTo(leftX, trussY + trussH);
          g.lineTo(rightX, trussY + trussH);
          g.stroke();

          const bays = Math.max(8, Math.round(cfg.stW * 1.8));
          g.strokeStyle = isWeddingPlan ? 'rgba(240,196,117,0.4)' : 'rgba(148, 163, 184, 0.38)';
          g.lineWidth = 1;
          g.beginPath();
          for (let i = 0; i < bays; i++) {
            const x0 = leftX + (i / bays) * (spanHalf * 2);
            const x1 = leftX + ((i + 1) / bays) * (spanHalf * 2);
            g.moveTo(x0, i % 2 === 0 ? trussY : trussY + trussH);
            g.lineTo(x1, i % 2 === 0 ? trussY + trussH : trussY);
          }
          g.stroke();

          g.fillStyle = isWeddingPlan ? '#221911' : '#0D121D';
          g.fillRect(leftX - 4, trussY - 7, spanHalf * 2 + 8, 7);
          g.fillStyle = rgba(accent, 0.92);
          g.fillRect(leftX - 2, trussY - 2, spanHalf * 2 + 4, 2.2);
        }

        // 2B. Bespoke 4-Plan Flanking Stage Architecture!
        const flankX = Math.min(stageW / 2 - 0.45 * ppm, Math.max((cfg.ledW / 2 + 0.72) * ppm, 2.3 * ppm));
        const wingH = Math.max(2.6, cfg.ledH) * ppm;
        if (cfg.presetId === 'Wedding') {
          for (const side of [-1, 1]) {
            const px = cx + side * flankX;
            const colW = 0.52 * ppm;
            g.fillStyle = '#F5EFE4';
            g.strokeStyle = '#E5B96F';
            g.lineWidth = 1.6;
            g.fillRect(px - colW / 2, stageTopY - wingH, colW, wingH);
            g.strokeRect(px - colW / 2, stageTopY - wingH, colW, wingH);
            // Fairy light strands
            g.fillStyle = '#FFEAB8';
            g.fillRect(px - 1, stageTopY - wingH + 6, 2, wingH - 12);
          }
        } else if (cfg.presetId === 'Corporate') {
          for (const side of [-1, 1]) {
            const px = cx + side * flankX;
            const wW = 0.75 * ppm;
            g.fillStyle = '#24344D';
            g.strokeStyle = '#7DD3FC';
            g.lineWidth = 1.5;
            g.fillRect(px - wW / 2, stageTopY - wingH, wW, wingH);
            g.strokeRect(px - wW / 2, stageTopY - wingH, wW, wingH);
            g.fillStyle = '#38BDF8';
            g.fillRect(px - 1.5, stageTopY - wingH + 8, 3, wingH - 16);
          }
        } else if (cfg.presetId === 'DJNight') {
          for (const side of [-1, 1]) {
            for (let b = 0; b < 3; b++) {
              const bx = cx + side * (flankX - 0.15 * ppm + b * 0.28 * ppm);
              const bh = (2.5 - b * 0.34) * ppm;
              g.strokeStyle = b % 2 === 0 ? accent : '#22D3EE';
              g.lineWidth = 3.2;
              g.beginPath();
              g.moveTo(bx, stageTopY);
              g.lineTo(bx + side * 0.22 * ppm, stageTopY - bh);
              g.stroke();
            }
          }
        }

        // 3. Cinema-Grade LED Wall
        if (cfg.ledW > 0) {
          const ledW = cfg.ledW * ppm;
          const ledH = cfg.ledH * ppm;
          const ledX = cx - ledW / 2;
          const ledY = stageTopY - ledH - 0.15 * ppm;

          g.save();
          g.shadowColor = 'rgba(0,0,0,0.65)';
          g.shadowBlur = 22;
          g.fillStyle = '#0A0F1A';
          g.strokeStyle = isWeddingPlan ? 'rgba(240,196,117,0.45)' : 'rgba(255,255,255,0.24)';
          g.lineWidth = 2;
          g.fillRect(ledX - 4, ledY - 4, ledW + 8, ledH + 8);
          g.strokeRect(ledX - 4, ledY - 4, ledW + 8, ledH + 8);
          g.restore();

          g.save();
          g.beginPath();
          g.rect(ledX, ledY, ledW, ledH);
          g.clip();

          const screenBg = g.createRadialGradient(cx, ledY + ledH * 0.82, 6, cx, ledY + ledH * 0.5, ledW * 0.72);
          screenBg.addColorStop(0, rgba(accent, 0.38));
          screenBg.addColorStop(0.5, isWeddingPlan ? '#1B130B' : '#0B1222');
          screenBg.addColorStop(1, '#050811');
          g.fillStyle = screenBg;
          g.fillRect(ledX, ledY, ledW, ledH);

          const canDrawMedia =
            cfg.ledMode === 'custom' &&
            media &&
            (media.isVideo
              ? (media.element as HTMLVideoElement).readyState >= 2
              : (media.element as HTMLImageElement).complete &&
                (media.element as HTMLImageElement).naturalWidth > 0);

          if (canDrawMedia && media) {
            const mw = media.width || 16;
            const mh = media.height || 9;
            const sc = Math.max(ledW / mw, ledH / mh);
            g.drawImage(media.element, ledX + (ledW - mw * sc) / 2, ledY + (ledH - mh * sc) / 2, mw * sc, mh * sc);
          } else if (cfg.ledMode === 'waves') {
            if (isWeddingPlan) {
              g.strokeStyle = rgba(accent, 0.35);
              g.lineWidth = 1.6;
              const rr = ledH * 0.32;
              g.beginPath();
              g.arc(cx - rr * 0.25, ledY + ledH * 0.42, rr, 0, Math.PI * 2);
              g.stroke();
              g.beginPath();
              g.arc(cx + rr * 0.25, ledY + ledH * 0.42, rr, 0, Math.PI * 2);
              g.stroke();
            }

            for (let k = 0; k < 5; k++) {
              g.beginPath();
              g.moveTo(ledX, ledY + ledH);
              for (let x = 0; x <= ledW; x += 6) {
                const wy =
                  ledY +
                  ledH * (0.56 + k * 0.065) +
                  Math.sin(x / Math.max(24, ledW / 7) + timeSec * (1 + k * 0.22) + k) * (ledH * 0.065);
                g.lineTo(ledX + x, wy);
              }
              g.lineTo(ledX + ledW, ledY + ledH);
              g.closePath();
              const wg = g.createLinearGradient(0, ledY + ledH * 0.45, 0, ledY + ledH);
              wg.addColorStop(0, rgba(accent, 0.4 - k * 0.04));
              wg.addColorStop(1, rgba(accent, 0.03));
              g.fillStyle = wg;
              g.fill();
            }
          } else {
            const nb = 56;
            const bw = ledW / nb;
            const barPad = Math.max(1.2, bw * 0.32);
            const barThick = Math.max(1.5, bw - barPad * 2);
            const baselineY = ledY + ledH * 0.9;
            for (let i = 0; i < nb; i++) {
              const dist = Math.abs(i - (nb - 1) / 2) / ((nb - 1) / 2);
              const env = Math.pow(1 - dist * 0.7, 1.25);
              const amp = (0.14 + 0.36 * Math.abs(Math.sin(timeSec * 1.9 + i * 0.3))) * env;
              const barH = ledH * Math.min(0.46, amp);
              const x = ledX + i * bw + barPad;
              const yTop = baselineY - barH;
              const bg = g.createLinearGradient(0, yTop, 0, baselineY);
              bg.addColorStop(0, 'rgba(255,255,255,0.94)');
              bg.addColorStop(0.24, rgba(accent, 0.9));
              bg.addColorStop(1, rgba(accent, 0.16));
              g.fillStyle = bg;
              g.beginPath();
              g.roundRect(x, yTop, barThick, barH, barThick / 2);
              g.fill();
            }
          }

          const cols = Math.round(cfg.ledW / 0.5);
          const rows = Math.round(cfg.ledH / 0.5);
          g.strokeStyle = 'rgba(0,0,0,0.24)';
          g.lineWidth = 0.8;
          g.beginPath();
          for (let i = 1; i < cols; i++) {
            const gx = ledX + (i / cols) * ledW;
            g.moveTo(gx, ledY);
            g.lineTo(gx, ledY + ledH);
          }
          for (let j = 1; j < rows; j++) {
            const gy = ledY + (j / rows) * ledH;
            g.moveTo(ledX, gy);
            g.lineTo(ledX + ledW, gy);
          }
          g.stroke();

          if (cfg.title.trim()) {
            const scrim = g.createRadialGradient(cx, ledY + ledH * 0.34, 8, cx, ledY + ledH * 0.34, ledW * 0.45);
            scrim.addColorStop(0, 'rgba(5,7,14,0.68)');
            scrim.addColorStop(1, 'rgba(5,7,14,0)');
            g.fillStyle = scrim;
            g.fillRect(ledX, ledY, ledW, ledH * 0.62);

            let fs = Math.max(14, Math.min(ledH * 0.21, 36));
            g.font = `800 ${fs}px "Plus Jakarta Sans", "Noto Sans Sinhala", sans-serif`;
            while (g.measureText(cfg.title).width > ledW * 0.84 && fs > 11) {
              fs -= 2;
              g.font = `800 ${fs}px "Plus Jakarta Sans", "Noto Sans Sinhala", sans-serif`;
            }
            g.textAlign = 'center';
            g.textBaseline = 'middle';
            g.shadowColor = rgba(accent, 0.75);
            g.shadowBlur = 14;
            g.fillStyle = '#FFFFFF';
            g.fillText(cfg.title, cx, ledY + ledH * 0.34);
            g.shadowBlur = 0;

            const ruleW = Math.min(ledW * 0.34, g.measureText(cfg.title).width * 0.6);
            const rGrad = g.createLinearGradient(cx - ruleW / 2, 0, cx + ruleW / 2, 0);
            rGrad.addColorStop(0, 'rgba(255,255,255,0)');
            rGrad.addColorStop(0.5, rgba(accent, 0.96));
            rGrad.addColorStop(1, 'rgba(255,255,255,0)');
            g.fillStyle = rGrad;
            g.fillRect(cx - ruleW / 2, ledY + ledH * 0.45, ruleW, 2);
          }

          g.strokeStyle = rgba(accent, 0.48);
          g.lineWidth = 2;
          g.strokeRect(ledX + 1, ledY + 1, ledW - 2, ledH - 2);
          g.restore();
        }

        // 4. Volumetric God-Ray Beams
        if (lightSpec.fixtureCount > 0) {
          g.save();
          g.globalCompositeOperation = 'screen';
          const count = lightSpec.fixtureCount;
          const beamTopY = trussY + trussH;

          for (let i = 0; i < count; i++) {
            const fx = cx - stageW / 2 + ((i + 0.5) / count) * stageW;
            const isRainbow = activeTier >= 3 && cfg.lmode === 'rainbow';
            const hue = ((i / count) * 360 + timeSec * 36) % 360;
            const beamCol = (a: number) => (isRainbow ? `hsla(${hue}, 88%, 62%, ${a})` : rgba(accent, a));
            const sway =
              activeTier >= 2 && cfg.lights !== 'par' ? Math.sin(timeSec * 1.15 + i * 0.85) * (0.55 * ppm) : 0;
            const outerSpread = (cfg.lights === 'par' ? 0.95 : 1.35) * ppm;
            const innerSpread = outerSpread * 0.36;

            const bGrad = g.createLinearGradient(fx, beamTopY, fx + sway, stageTopY);
            bGrad.addColorStop(0, beamCol(night ? 0.3 : 0.14));
            bGrad.addColorStop(0.55, beamCol(night ? 0.11 : 0.05));
            bGrad.addColorStop(1, 'rgba(0,0,0,0)');
            g.fillStyle = bGrad;
            g.beginPath();
            g.moveTo(fx - 4, beamTopY);
            g.lineTo(fx + 4, beamTopY);
            g.lineTo(fx + sway + outerSpread, stageTopY);
            g.lineTo(fx + sway - outerSpread, stageTopY);
            g.closePath();
            g.fill();

            const cGrad = g.createLinearGradient(fx, beamTopY, fx + sway, stageTopY);
            cGrad.addColorStop(0, night ? 'rgba(255,255,255,0.46)' : 'rgba(255,255,255,0.2)');
            cGrad.addColorStop(0.4, beamCol(night ? 0.22 : 0.08));
            cGrad.addColorStop(1, 'rgba(0,0,0,0)');
            g.fillStyle = cGrad;
            g.beginPath();
            g.moveTo(fx - 1.5, beamTopY);
            g.lineTo(fx + 1.5, beamTopY);
            g.lineTo(fx + sway + innerSpread, stageTopY);
            g.lineTo(fx + sway - innerSpread, stageTopY);
            g.closePath();
            g.fill();

            const flare = g.createRadialGradient(fx, beamTopY + 4, 1, fx, beamTopY + 4, 14);
            flare.addColorStop(0, 'rgba(255,255,255,0.94)');
            flare.addColorStop(0.35, beamCol(0.55));
            flare.addColorStop(1, 'rgba(0,0,0,0)');
            g.fillStyle = flare;
            g.beginPath();
            g.arc(fx, beamTopY + 4, 14, 0, Math.PI * 2);
            g.fill();

            g.fillStyle = '#151C2B';
            g.fillRect(fx - 6, beamTopY - 3, 12, 8);
          }
          g.restore();
        }

        if (cfg.extras.includes('laser') && night) {
          g.save();
          g.globalCompositeOperation = 'screen';
          const oy = trussY + trussH + 4;
          for (let i = -4; i <= 4; i++) {
            const tx = cx + i * (stageW * 0.13);
            const lg = g.createLinearGradient(cx, oy, tx, stageTopY);
            lg.addColorStop(0, 'rgba(53,255,159,0.75)');
            lg.addColorStop(1, 'rgba(53,255,159,0)');
            g.strokeStyle = lg;
            g.lineWidth = 1.8;
            g.beginPath();
            g.moveTo(cx, oy);
            g.lineTo(tx, stageTopY);
            g.stroke();
          }
          g.restore();
        }

        // 5. Stage Platform (Pearl-Marble for Wedding vs Obsidian/Titanium!)
        const deckGrad = g.createLinearGradient(0, stageTopY, 0, floorY);
        if (isWeddingPlan) {
          deckGrad.addColorStop(0, '#EFE7D8');
          deckGrad.addColorStop(0.22, '#3B2D20');
          deckGrad.addColorStop(1, '#1E160F');
        } else {
          deckGrad.addColorStop(0, '#232D42');
          deckGrad.addColorStop(0.18, '#131A28');
          deckGrad.addColorStop(1, '#0B0F18');
        }
        g.fillStyle = deckGrad;
        g.fillRect(cx - stageW / 2, stageTopY, stageW, stageH);
        g.strokeStyle = isWeddingPlan ? 'rgba(240,196,117,0.45)' : 'rgba(255,255,255,0.18)';
        g.lineWidth = 1.2;
        g.strokeRect(cx - stageW / 2, stageTopY, stageW, stageH);

        g.save();
        g.shadowColor = accent;
        g.shadowBlur = 12;
        g.fillStyle = accent;
        g.fillRect(cx - stageW / 2, stageTopY + stageH * 0.24, stageW, Math.max(2.5, stageH * 0.1));
        g.fillRect(cx - stageW / 2 + 8, floorY - 4, stageW - 16, 2);
        g.restore();

        for (const side of [-1, 1]) {
          const sx = side === -1 ? cx - stageW / 2 - 0.65 * ppm : cx + stageW / 2;
          for (let st = 0; st < 3; st++) {
            const sh = stageH * ((3 - st) / 3);
            g.fillStyle = isWeddingPlan ? '#2B2016' : '#121826';
            g.fillRect(sx, floorY - sh, 0.62 * ppm, sh);
            g.fillStyle = rgba(accent, 0.78);
            g.fillRect(sx, floorY - sh, 0.62 * ppm, 2);
          }
        }

        // 6. Monolithic DJ Console + Monitors + Toggleable DJ Artist
        if (cfg.booth !== 'none') {
          const bW = 3.3 * ppm;
          const bH = 1.06 * ppm;
          const bX = cx - bW / 2;
          const bY = stageTopY - bH;

          if (showDjRef.current) {
            const djBeat = Math.pow(Math.abs(Math.sin(timeSec * Math.PI * 2.1)), 4);
            const djSway = Math.sin(timeSec * Math.PI * 2.1) * 0.035 * ppm;
            const djBob = djBeat * 0.028 * ppm;
            const hypeLeft = Math.sin(timeSec * 0.85) > 0.2;
            const djCx = cx + djSway;
            const shoulderY = bY - 0.44 * ppm - djBob;
            const headY = bY - 0.66 * ppm - djBob;
            const headR = 0.145 * ppm;

            g.save();
            // Tailored DJ jacket torso
            const suitCol = isWeddingPlan ? '#1E2538' : '#151B2B';
            g.fillStyle = suitCol;
            g.beginPath();
            g.moveTo(djCx - 0.3 * ppm, bY + 2);
            g.quadraticCurveTo(djCx - 0.32 * ppm, shoulderY + 0.02 * ppm, djCx - 0.22 * ppm, shoulderY - 0.03 * ppm);
            g.lineTo(djCx + 0.22 * ppm, shoulderY - 0.03 * ppm);
            g.quadraticCurveTo(djCx + 0.32 * ppm, shoulderY + 0.02 * ppm, djCx + 0.3 * ppm, bY + 2);
            g.closePath();
            g.fill();
            g.strokeStyle = rgba(accent, 0.5);
            g.lineWidth = 1.2;
            g.stroke();

            // Crisp shirt V-collar
            g.fillStyle = '#F3EFE6';
            g.beginPath();
            g.moveTo(djCx - 0.07 * ppm, shoulderY - 0.02 * ppm);
            g.lineTo(djCx + 0.07 * ppm, shoulderY - 0.02 * ppm);
            g.lineTo(djCx, shoulderY + 0.15 * ppm);
            g.closePath();
            g.fill();

            // Articulated DJ Arms (Right mixing on decks, Left mixing or pumping overhead!)
            g.lineCap = 'round';
            g.lineJoin = 'round';
            // Right arm -> mixing on console
            const rShX = djCx + 0.25 * ppm;
            const rElX = djCx + 0.36 * ppm + Math.sin(timeSec * 4.2) * 0.03 * ppm;
            const rElY = bY - 0.16 * ppm;
            const rHandX = djCx + 0.26 * ppm + Math.cos(timeSec * 4.2) * 0.04 * ppm;
            const rHandY = bY - 0.02 * ppm;
            g.strokeStyle = suitCol;
            g.lineWidth = Math.max(4, 0.1 * ppm);
            g.beginPath();
            g.moveTo(rShX, shoulderY + 0.04 * ppm);
            g.lineTo(rElX, rElY);
            g.stroke();
            g.strokeStyle = '#C98C62';
            g.lineWidth = Math.max(3, 0.075 * ppm);
            g.beginPath();
            g.moveTo(rElX, rElY);
            g.lineTo(rHandX, rHandY);
            g.stroke();

            // Left arm -> hype pump overhead or mixing
            const lShX = djCx - 0.25 * ppm;
            if (hypeLeft) {
              const pump = Math.sin(timeSec * Math.PI * 4.2) * 0.09 * ppm;
              const lElX = djCx - 0.42 * ppm;
              const lElY = shoulderY - 0.16 * ppm + pump * 0.5;
              const lHandX = djCx - 0.47 * ppm + Math.sin(timeSec * 3.1) * 0.04 * ppm;
              const lHandY = headY - 0.26 * ppm + pump;
              g.strokeStyle = suitCol;
              g.lineWidth = Math.max(4, 0.1 * ppm);
              g.beginPath();
              g.moveTo(lShX, shoulderY + 0.04 * ppm);
              g.lineTo(lElX, lElY);
              g.stroke();
              g.strokeStyle = '#C98C62';
              g.lineWidth = Math.max(3, 0.075 * ppm);
              g.beginPath();
              g.moveTo(lElX, lElY);
              g.lineTo(lHandX, lHandY);
              g.stroke();
              g.fillStyle = '#C98C62';
              g.beginPath();
              g.arc(lHandX, lHandY, Math.max(2.5, 0.045 * ppm), 0, Math.PI * 2);
              g.fill();
            } else {
              const lElX = djCx - 0.36 * ppm - Math.cos(timeSec * 3.8) * 0.03 * ppm;
              const lElY = bY - 0.16 * ppm;
              const lHandX = djCx - 0.24 * ppm + Math.sin(timeSec * 3.8) * 0.04 * ppm;
              const lHandY = bY - 0.02 * ppm;
              g.strokeStyle = suitCol;
              g.lineWidth = Math.max(4, 0.1 * ppm);
              g.beginPath();
              g.moveTo(lShX, shoulderY + 0.04 * ppm);
              g.lineTo(lElX, lElY);
              g.stroke();
              g.strokeStyle = '#C98C62';
              g.lineWidth = Math.max(3, 0.075 * ppm);
              g.beginPath();
              g.moveTo(lElX, lElY);
              g.lineTo(lHandX, lHandY);
              g.stroke();
            }

            // Neck & Head (warm realistic skin tone)
            g.fillStyle = '#B87A50';
            g.fillRect(djCx - 0.055 * ppm, headY + headR * 0.72, 0.11 * ppm, 0.12 * ppm);
            g.fillStyle = '#C98C62';
            g.beginPath();
            g.ellipse(djCx, headY, headR * 0.92, headR * 1.06, 0, 0, Math.PI * 2);
            g.fill();

            // Styled short dark hair
            g.fillStyle = '#171210';
            g.beginPath();
            g.arc(djCx, headY - headR * 0.15, headR * 0.98, Math.PI * 1.04, Math.PI * 1.96);
            g.closePath();
            g.fill();

            // Studio Over-Ear DJ Headphones + glowing accent rings
            g.strokeStyle = isWeddingPlan ? '#E5B96F' : '#94A3B8';
            g.lineWidth = Math.max(2, 0.034 * ppm);
            g.beginPath();
            g.arc(djCx, headY - headR * 0.05, headR * 1.15, Math.PI * 1.08, Math.PI * 1.92);
            g.stroke();
            for (const s of [-1, 1]) {
              g.fillStyle = '#111724';
              g.beginPath();
              g.roundRect(
                djCx + s * headR * 0.92 - 0.035 * ppm,
                headY - 0.05 * ppm,
                0.07 * ppm,
                0.13 * ppm,
                3,
              );
              g.fill();
              g.fillStyle = accent;
              g.fillRect(djCx + s * headR * 1.02 - 1, headY - 0.02 * ppm, 2, 0.07 * ppm);
            }
            g.restore();
          }

          // === MODERN 3-PANEL FACETED WRAP-AROUND LED PIXEL MATRIX DJ BOOTH ===
          const beat2d = Math.pow(Math.abs(Math.sin(timeSec * Math.PI * 2.1)), 4);
          const wingW = bW * 0.23;
          const centerW = bW - wingW * 2;
          const bLeftX = bX;
          const bCenterX = bLeftX + wingW;
          const bRightX = bCenterX + centerW;
          const trimCol = isWeddingPlan ? '#E5B96F' : '#64748B';
          const pat = cfg.boothLed || 'chevron';

          // Dark anodized outer housing + beveled top counter
          g.fillStyle = '#090D16';
          g.strokeStyle = trimCol;
          g.lineWidth = 1.6;
          g.fillRect(bLeftX, bY, bW, bH);
          g.strokeRect(bLeftX, bY, bW, bH);

          // Glowing 3-panel LED pixel dot matrix inside the DJ front facade!
          const padX = Math.max(4, 0.08 * ppm);
          const padY = Math.max(4, 0.08 * ppm);
          const mX = bLeftX + padX;
          const mY = bY + padY;
          const mW = bW - padX * 2;
          const mH = bH - padY * 2;
          const [ar, ag, ab] = hexToRgb(accent);

          g.fillStyle = '#05070E';
          g.fillRect(mX, mY, mW, mH);

          if (pat === 'sync') {
            const sGrad = g.createLinearGradient(mX, mY, mX, mY + mH);
            sGrad.addColorStop(0, rgba(accent, 0.72));
            sGrad.addColorStop(1, '#090E1C');
            g.fillStyle = sGrad;
            g.fillRect(mX, mY, mW, mH);
            if (cfg.title.trim()) {
              g.save();
              g.font = `800 ${Math.max(8, Math.min(13, mH * 0.34))}px "Plus Jakarta Sans", sans-serif`;
              g.fillStyle = '#FFFFFF';
              g.textAlign = 'center';
              g.textBaseline = 'middle';
              g.fillText(cfg.title.slice(0, 18), cx, mY + mH * 0.5);
              g.restore();
            }
          } else {
            const cols = 30;
            const rows = 10;
            const cw = mW / cols;
            const ch = mH / rows;
            const dotR = Math.max(1.2, Math.min(cw, ch) * 0.33);

            for (let r = 0; r < rows; r++) {
              const ny = (r + 0.5) / rows;
              const cyNorm = Math.abs(ny - 0.5) * 2;
              const py = mY + (r + 0.5) * ch;

              for (let c = 0; c < cols; c++) {
                const nx = (c + 0.5) / cols;
                const cxNorm = Math.abs(nx - 0.5) * 2;
                const px = mX + (c + 0.5) * cw;
                let col = 'rgba(28, 34, 52, 0.5)';

                if (pat === 'rgb') {
                  const diag = Math.abs(cxNorm - cyNorm);
                  if (diag < 0.23) {
                    col = `rgba(255, 42, 62, ${0.82 + beat2d * 0.18})`;
                  } else if (diag < 0.46 && cyNorm > cxNorm) {
                    col = `rgba(34, 255, 102, ${0.78 + beat2d * 0.2})`;
                  } else if (cyNorm > cxNorm + 0.42) {
                    col = `rgba(48, 118, 255, ${0.78 + beat2d * 0.18})`;
                  } else if (cxNorm > 0.78 && diag > 0.36) {
                    const sw = Math.sin(timeSec * 3.4 + ny * 6) > 0;
                    col = sw ? 'rgba(255, 56, 76, 0.78)' : 'rgba(34, 235, 112, 0.75)';
                  }
                } else if (pat === 'chevron') {
                  const diag = Math.abs(cxNorm - cyNorm);
                  const dia = Math.abs(cxNorm * 0.85 + cyNorm * 0.85 - ((timeSec * 0.65) % 1.6));
                  if (diag < 0.18) {
                    col = `rgba(${Math.min(255, ar + 70)}, ${Math.min(255, ag + 70)}, ${Math.min(255, ab + 70)}, 0.95)`;
                  } else if (dia < 0.18 || cxNorm > 0.9 || cyNorm > 0.86) {
                    col = `rgba(${ar}, ${ag}, ${ab}, ${0.76 + beat2d * 0.22})`;
                  } else if (diag < 0.34) {
                    col = `rgba(${ar}, ${ag}, ${ab}, 0.42)`;
                  }
                } else {
                  const amp =
                    (0.18 +
                      0.64 * Math.abs(Math.sin(timeSec * 2.8 + c * 0.42)) +
                      beat2d * 0.22) *
                    (1 - cxNorm * 0.3);
                  const rowFromBot = (rows - 1 - r) / (rows - 1);
                  if (rowFromBot <= amp) {
                    col =
                      rowFromBot > amp - 0.14
                        ? '#FFFFFF'
                        : rowFromBot > 0.62
                          ? 'rgba(255, 68, 108, 0.9)'
                          : `rgba(${ar}, ${ag}, ${ab}, 0.88)`;
                  }
                }

                g.fillStyle = col;
                g.beginPath();
                g.arc(px, py, dotR, 0, Math.PI * 2);
                g.fill();
              }
            }
          }

          // Vertical 3-panel faceted hinge dividers (Left Wing | Center | Right Wing) + Glossy Sheen
          for (const divX of [bCenterX, bRightX]) {
            g.fillStyle = trimCol;
            g.fillRect(divX - 1.5, bY, 3, bH);
            g.fillStyle = rgba(accent, 0.85);
            g.fillRect(divX - 0.6, bY + 2, 1.2, bH - 4);
          }
          // Subtle acrylic diagonal highlight
          const glassSheen = g.createLinearGradient(bLeftX, bY, bRightX, bY + bH);
          glassSheen.addColorStop(0, 'rgba(255,255,255,0.14)');
          glassSheen.addColorStop(0.5, 'rgba(255,255,255,0.02)');
          glassSheen.addColorStop(1, 'rgba(255,255,255,0.09)');
          g.fillStyle = glassSheen;
          g.fillRect(mX, mY, mW, mH);

          // Top metallic counter rail + Pro edge-lit glow rail
          g.fillStyle = trimCol;
          g.fillRect(bLeftX - 3, bY - 3, bW + 6, 4);
          if (cfg.booth === 'pro') {
            g.save();
            g.shadowColor = accent;
            g.shadowBlur = 8;
            g.fillStyle = accent;
            g.fillRect(bLeftX - 3, bY - 4, bW + 6, 2);
            g.fillRect(bLeftX - 3, bY, 2, bH);
            g.fillRect(bLeftX + bW + 1, bY, 2, bH);
            g.restore();
          }

          // Sleek Angled Pro DJ Laptop on Left-Center Console
          const lapX = cx - 0.92 * ppm;
          g.fillStyle = '#334155';
          g.fillRect(lapX - 0.16 * ppm, bY - 0.24 * ppm, 0.32 * ppm, 0.21 * ppm);
          g.fillStyle = '#38BDF8';
          g.fillRect(lapX - 0.13 * ppm, bY - 0.21 * ppm, 0.26 * ppm, 0.14 * ppm);

          for (const side of [-1, 1]) {
            const mx = cx + side * 1.46 * ppm;
            g.fillStyle = '#171F30';
            g.fillRect(mx - 0.14 * ppm, bY - 0.36 * ppm, 0.28 * ppm, 0.36 * ppm);
            g.fillStyle = '#38BDF8';
            g.fillRect(mx - 2, bY - 0.3 * ppm, 4, 2);
          }

          for (const side of [-1, 1]) {
            const mx = cx + side * 2.28 * ppm;
            g.fillStyle = '#151D2C';
            g.strokeStyle = '#384661';
            g.lineWidth = 1;
            g.beginPath();
            g.moveTo(mx - 0.32 * ppm, stageTopY);
            g.lineTo(mx + 0.32 * ppm, stageTopY);
            g.lineTo(mx + 0.22 * ppm, stageTopY - 0.24 * ppm);
            g.lineTo(mx - 0.22 * ppm, stageTopY - 0.24 * ppm);
            g.closePath();
            g.fill();
            g.stroke();
          }

          // Sleek Stage-Front LED Wash Bar Uplights along stage lip
          const barCount = cfg.stW >= 10 ? 6 : 4;
          for (let b = 0; b < barCount; b++) {
            const bx = cx - stageW / 2 + 0.8 * ppm + (b / Math.max(1, barCount - 1)) * (stageW - 1.6 * ppm);
            g.fillStyle = '#121826';
            g.fillRect(bx - 0.24 * ppm, stageTopY - 4, 0.48 * ppm, 4);
            g.fillStyle = rgba(accent, 0.9);
            g.fillRect(bx - 0.2 * ppm, stageTopY - 5, 0.4 * ppm, 1.5);
          }
        }

        // 7. Flown Line Arrays & Ground Subwoofers
        if (soundSpec.stacksPerSide > 0) {
          for (const side of [-1, 1]) {
            const subW = 0.96 * ppm;
            const subH = 0.64 * ppm;
            const subRows = cfg.sound === 's' ? 1 : cfg.sound === 'm' ? 2 : 3;
            for (let c = 0; c < soundSpec.stacksPerSide; c++) {
              for (let r = 0; r < subRows; r++) {
                const sx =
                  side === -1
                    ? cx - stageW / 2 - 0.85 * ppm - (c + 1) * (subW + 4)
                    : cx + stageW / 2 + 0.85 * ppm + c * (subW + 4);
                const sy = floorY - (r + 1) * (subH + 2);
                g.fillStyle = '#111723';
                g.strokeStyle = '#334059';
                g.lineWidth = 1.2;
                g.fillRect(sx, sy, subW, subH);
                g.strokeRect(sx, sy, subW, subH);
                g.fillStyle = '#1B2334';
                g.fillRect(sx + 4, sy + 4, subW - 8, subH - 8);
                g.fillStyle = '#38BDF8';
                g.fillRect(sx + subW - 8, sy + 6, 3, 2);
              }
            }

            if (cfg.sound === 'm' || cfg.sound === 'l') {
              const hangCount = cfg.sound === 'l' ? 6 : 4;
              const hangX = cx + side * (stageW / 2 + 0.68 * ppm);
              const topY = trussY + trussH + 8;
              g.strokeStyle = '#64748B';
              g.lineWidth = 2;
              g.beginPath();
              g.moveTo(hangX, trussY + trussH);
              g.lineTo(hangX, topY);
              g.stroke();

              const cabW = 0.88 * ppm;
              const cabH = 0.27 * ppm;
              for (let k = 0; k < hangCount; k++) {
                const cy = topY + k * (cabH + 2.5);
                g.fillStyle = '#141B29';
                g.strokeStyle = '#3B4863';
                g.lineWidth = 1;
                g.fillRect(hangX - cabW / 2, cy, cabW, cabH);
                g.strokeRect(hangX - cabW / 2, cy, cabW, cabH);
                g.fillStyle = '#64748B';
                g.fillRect(hangX - cabW / 2 + 2, cy + 2, 2, cabH - 4);
                g.fillRect(hangX + cabW / 2 - 4, cy + 2, 2, cabH - 4);
              }
            }
          }
        }
      };

      const draw2DDanceFloor = (
        g: CanvasRenderingContext2D,
        w: number,
        h: number,
        floorY: number,
        ppm: number,
        cfg: StageConfig,
        night: boolean,
        timeSec: number,
      ) => {
        if (cfg.dfStyle === 'none') return null;
        const bandH = h - floorY;
        if (bandH < 36) return null;

        const cx = w / 2;
        const yTop = floorY + 5;
        const depthFactor = Math.max(0.58, Math.min(0.98, 0.56 + (cfg.dfD / 7) * 0.4));
        const yBot = Math.min(h - 4, yTop + (bandH - 9) * depthFactor);
        const topHalfW = Math.min(w * 0.36, Math.max(w * 0.16, (cfg.dfW * ppm) * 0.48));
        const botHalfW = Math.min(w * 0.47, topHalfW * (1.35 + depthFactor * 0.22));
        const beat = Math.pow(Math.abs(Math.sin(timeSec * Math.PI * 2.1)), 4);
        const floorAccent = cfg.dfColor || cfg.color;
        const style = cfg.dfStyle;

        // Helper mapping normalized dance floor coords (u in [-1, 1], v in [0, 1]) to screen perspective
        const mapPt = (u: number, v: number): [number, number] => {
          const pv = Math.pow(Math.max(0, Math.min(1, v)), 1.24);
          const y = yTop + (yBot - yTop) * pv;
          const halfW = topHalfW + (botHalfW - topHalfW) * pv;
          return [cx + u * halfW, y];
        };

        // Soft ambient glow halo beneath dance floor
        g.save();
        const halo = g.createRadialGradient(
          cx,
          (yTop + yBot) * 0.52,
          12,
          cx,
          (yTop + yBot) * 0.52,
          botHalfW * 1.12,
        );
        halo.addColorStop(0, rgba(floorAccent, night ? 0.25 + beat * 0.08 : 0.12));
        halo.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = halo;
        g.fillRect(0, floorY, w, bandH);

        // Beveled outer ramp border trapezoid
        const pad = 7;
        g.beginPath();
        g.moveTo(cx - topHalfW - pad * 0.65, yTop - 1.5);
        g.lineTo(cx + topHalfW + pad * 0.65, yTop - 1.5);
        g.lineTo(cx + botHalfW + pad, yBot + 2);
        g.lineTo(cx - botHalfW - pad, yBot + 2);
        g.closePath();
        g.fillStyle = style === 'starlight' || style === 'wood' ? '#C49A52' : '#334155';
        g.fill();

        // Main dance floor clip path
        g.beginPath();
        g.moveTo(cx - topHalfW, yTop);
        g.lineTo(cx + topHalfW, yTop);
        g.lineTo(cx + botHalfW, yBot);
        g.lineTo(cx - botHalfW, yBot);
        g.closePath();
        g.save();
        g.clip();

        const cols = Math.max(4, Math.round(cfg.dfW));
        const rows = Math.max(3, Math.round(cfg.dfD));

        if (style === 'starlight') {
          const baseG = g.createLinearGradient(0, yTop, 0, yBot);
          baseG.addColorStop(0, night ? '#C9B99F' : '#EAE0CE');
          baseG.addColorStop(0.55, night ? '#D9CCB5' : '#F3EBDD');
          baseG.addColorStop(1, night ? '#BCA98B' : '#DFD2BC');
          g.fillStyle = baseG;
          g.fillRect(cx - botHalfW - 4, yTop - 2, botHalfW * 2 + 8, yBot - yTop + 4);

          // Glossy Champagne Acrylic Panel Checkerboard
          for (let r = 0; r < rows; r++) {
            const v0 = r / rows;
            const v1 = (r + 1) / rows;
            for (let c = 0; c < cols; c++) {
              const u0 = -1 + (c / cols) * 2;
              const u1 = -1 + ((c + 1) / cols) * 2;
              const [x00, y00] = mapPt(u0, v0);
              const [x10, y10] = mapPt(u1, v0);
              const [x11, y11] = mapPt(u1, v1);
              const [x01, y01] = mapPt(u0, v1);
              g.fillStyle = (r + c) % 2 === 0 ? 'rgba(255, 250, 240, 0.34)' : 'rgba(136, 108, 72, 0.2)';
              g.beginPath();
              g.moveTo(x00, y00);
              g.lineTo(x10, y10);
              g.lineTo(x11, y11);
              g.lineTo(x01, y01);
              g.closePath();
              g.fill();
            }
          }

          // Champagne bronze tile seams
          g.strokeStyle = 'rgba(128, 96, 48, 0.48)';
          g.lineWidth = 1.1;
          g.beginPath();
          for (let c = 1; c < cols; c++) {
            const u = -1 + (c / cols) * 2;
            const [x0, y0] = mapPt(u, 0);
            const [x1, y1] = mapPt(u, 1);
            g.moveTo(x0, y0);
            g.lineTo(x1, y1);
          }
          for (let r = 1; r < rows; r++) {
            const v = r / rows;
            const [x0, y0] = mapPt(-1, v);
            const [x1, y1] = mapPt(1, v);
            g.moveTo(x0, y0);
            g.lineTo(x1, y1);
          }
          g.stroke();

          // Perspective Center Crest & Subtle Etched Monogram
          const [ccx, ccy] = mapPt(0, 0.46);
          g.strokeStyle = rgba(floorAccent, 0.68 + beat * 0.16);
          g.lineWidth = 1.6;
          const rx = (topHalfW + botHalfW) * 0.13;
          const ry = (yBot - yTop) * 0.15;
          g.beginPath();
          g.ellipse(ccx - rx * 0.2, ccy, rx, ry, 0, 0, Math.PI * 2);
          g.stroke();
          g.beginPath();
          g.ellipse(ccx + rx * 0.2, ccy, rx, ry, 0, 0, Math.PI * 2);
          g.stroke();

          if (cfg.title.trim()) {
            g.save();
            g.translate(ccx, ccy);
            g.scale(1, 0.56);
            g.font = '700 13px "Plus Jakarta Sans", "Noto Sans Sinhala", sans-serif';
            g.fillStyle = 'rgba(72, 50, 22, 0.6)';
            g.textAlign = 'center';
            g.textBaseline = 'middle';
            g.fillText(cfg.title.slice(0, 20), 0, 0);
            g.restore();
          }

          // Twinkling Starlight LED Pin-Lights
          for (let i = 0; i < 48; i++) {
            const su = -0.9 + (((i * 197 + 23) % 941) / 941) * 1.8;
            const sv = 0.08 + (((i * 131 + 59) % 887) / 887) * 0.86;
            const [sx, sy] = mapPt(su, sv);
            const tw = 0.25 + 0.75 * Math.pow(0.5 + 0.5 * Math.sin(timeSec * (2.3 + (i % 4) * 0.5) + i * 1.7), 2);
            const rDot = (1.3 + sv * 1.3) * (0.8 + tw * 0.55);
            const sg = g.createRadialGradient(sx, sy, 0.2, sx, sy, rDot * 2.4);
            sg.addColorStop(0, `rgba(255, 252, 236, ${0.95 * tw})`);
            sg.addColorStop(0.5, rgba(floorAccent, 0.5 * tw));
            sg.addColorStop(1, 'rgba(255, 224, 150, 0)');
            g.fillStyle = sg;
            g.beginPath();
            g.arc(sx, sy, rDot * 2.4, 0, Math.PI * 2);
            g.fill();
          }
        } else if (style === 'checkered') {
          // Luxury Glossy Black & Pearl Marble Ballroom Checkered Dance Floor!
          g.fillStyle = '#0D121D';
          g.fillRect(cx - botHalfW - 4, yTop - 2, botHalfW * 2 + 8, yBot - yTop + 4);
          for (let r = 0; r < rows; r++) {
            const v0 = r / rows;
            const v1 = (r + 1) / rows;
            for (let c = 0; c < cols; c++) {
              const u0 = -1 + (c / cols) * 2;
              const u1 = -1 + ((c + 1) / cols) * 2;
              const [x00, y00] = mapPt(u0, v0);
              const [x10, y10] = mapPt(u1, v0);
              const [x11, y11] = mapPt(u1, v1);
              const [x01, y01] = mapPt(u0, v1);
              const isLight = (r + c) % 2 === 0;
              g.fillStyle = isLight ? '#D4CCC0' : '#151B29';
              g.strokeStyle = isLight ? 'rgba(120, 110, 96, 0.3)' : 'rgba(148, 163, 184, 0.16)';
              g.lineWidth = 0.9;
              g.beginPath();
              g.moveTo(x00, y00);
              g.lineTo(x10, y10);
              g.lineTo(x11, y11);
              g.lineTo(x01, y01);
              g.closePath();
              g.fill();
              g.stroke();
            }
          }
        } else if (style === 'wood') {
          // Warm Polished Oak Ballroom Parquet Floor!
          g.fillStyle = '#714628';
          g.fillRect(cx - botHalfW - 4, yTop - 2, botHalfW * 2 + 8, yBot - yTop + 4);
          for (let r = 0; r < rows; r++) {
            const v0 = r / rows;
            const v1 = (r + 1) / rows;
            for (let c = 0; c < cols; c++) {
              const u0 = -1 + (c / cols) * 2;
              const u1 = -1 + ((c + 1) / cols) * 2;
              const [x00, y00] = mapPt(u0, v0);
              const [x10, y10] = mapPt(u1, v0);
              const [x11, y11] = mapPt(u1, v1);
              const [x01, y01] = mapPt(u0, v1);
              g.fillStyle = (r + c) % 2 === 0 ? '#8E5A35' : '#7A4B2A';
              g.strokeStyle = 'rgba(42, 24, 12, 0.42)';
              g.lineWidth = 1;
              g.beginPath();
              g.moveTo(x00, y00);
              g.lineTo(x10, y10);
              g.lineTo(x11, y11);
              g.lineTo(x01, y01);
              g.closePath();
              g.fill();
              g.stroke();
            }
          }
        } else {
          // Interactive Beat-Synced RGB LED Matrix Dance Floor!
          g.fillStyle = '#070B16';
          g.fillRect(cx - botHalfW - 4, yTop - 2, botHalfW * 2 + 8, yBot - yTop + 4);
          for (let r = 0; r < rows; r++) {
            const v0 = r / rows;
            const v1 = (r + 1) / rows;
            for (let c = 0; c < cols; c++) {
              const u0 = -1 + (c / cols) * 2;
              const u1 = -1 + ((c + 1) / cols) * 2;
              const [x00, y00] = mapPt(u0, v0);
              const [x10, y10] = mapPt(u1, v0);
              const [x11, y11] = mapPt(u1, v1);
              const [x01, y01] = mapPt(u0, v1);
              const dist = Math.hypot((u0 + u1) * 0.5, (v0 + v1) * 0.5 - 0.5);
              const wave = 0.5 + 0.5 * Math.sin(timeSec * 3.8 - dist * 8.5 + (r + c) * 0.5);
              const glow = Math.min(1, 0.22 + wave * 0.52 + beat * 0.34);
              const altCyan = (r + c) % 2 === 1 && cfg.presetId === 'DJNight';
              const tileCol = (a: number) => (altCyan ? `rgba(34, 211, 238, ${a})` : rgba(floorAccent, a));
              g.fillStyle = tileCol(0.18 + glow * 0.44);
              g.strokeStyle = tileCol(0.42 + glow * 0.48);
              g.lineWidth = 1.2;
              g.beginPath();
              g.moveTo(x00, y00);
              g.lineTo(x10, y10);
              g.lineTo(x11, y11);
              g.lineTo(x01, y01);
              g.closePath();
              g.fill();
              g.stroke();
            }
          }
        }

        // Glossy specular floor sheen
        const sheen = g.createLinearGradient(cx - botHalfW, yTop, cx + botHalfW, yBot);
        sheen.addColorStop(0, 'rgba(255,255,255,0.14)');
        sheen.addColorStop(0.45, 'rgba(255,255,255,0.03)');
        sheen.addColorStop(1, 'rgba(255,255,255,0.08)');
        g.fillStyle = sheen;
        g.fillRect(cx - botHalfW, yTop, botHalfW * 2, yBot - yTop);
        g.restore();

        // Customizable Glowing Perimeter LED Trim Frame
        g.save();
        g.shadowColor = floorAccent;
        g.shadowBlur = 10;
        g.strokeStyle = rgba(floorAccent, 0.94);
        g.lineWidth = 2.4;
        g.beginPath();
        g.moveTo(cx - topHalfW, yTop);
        g.lineTo(cx + topHalfW, yTop);
        g.lineTo(cx + botHalfW, yBot);
        g.lineTo(cx - botHalfW, yBot);
        g.closePath();
        g.stroke();
        g.restore();

        g.restore();
        return { mapPt, yTop, yBot, topHalfW, botHalfW };
      };

      const drawRealistic2DCrowd = (
        g: CanvasRenderingContext2D,
        w: number,
        h: number,
        floorY: number,
        crowdCount: number,
        presetId: StageConfig['presetId'],
        accent: string,
        timeSec: number,
        dfGeom: {
          mapPt: (u: number, v: number) => [number, number];
          yTop: number;
          yBot: number;
          topHalfW: number;
          botHalfW: number;
        } | null,
      ) => {
        if (crowdCount <= 0) return;

        const bandH = h - floorY;
        if (bandH < 44) return;

        const skinTones = ['#D69E76', '#C28559', '#A66B43', '#E3B490', '#8E5835', '#B87C52'];
        const hairTones = ['#141110', '#231A15', '#2F2018', '#1A161A', '#3B281C'];
        const maleOutfits =
          presetId === 'Wedding'
            ? ['#1E273B', '#2C2630', '#1E2F2F', '#322A24', '#DBD1C2', '#263147']
            : presetId === 'Corporate'
              ? ['#1B263B', '#273042', '#1F3452', '#2E3545', '#CBD5E1']
              : ['#1C2233', '#2E1E32', '#1E2E42', '#3B232C', '#E2E8F0', '#27293D'];
        const femaleOutfits =
          presetId === 'Wedding'
            ? ['#A31D36', '#D49A45', '#1D6E5A', '#6E2859', '#E9DAC2', '#C74C60', '#265680', '#B85E2F']
            : presetId === 'Corporate'
              ? ['#1E3A5F', '#80253D', '#264653', '#3D3157', '#CBB99F', '#2B3A54']
              : ['#E11D48', '#2563EB', '#9333EA', '#0EA5E9', '#F59E0B', '#F1F5F9', '#EC4899'];

        const tempo = presetId === 'Wedding' ? 4.4 : presetId === 'Corporate' ? 4.6 : 5.7;
        const beat = Math.pow(Math.abs(Math.sin(timeSec * Math.PI * 2.1)), 4);

        type Dancer2D = {
          footX: number;
          footY: number;
          scale: number;
          isFemale: boolean;
          hasSkirt: boolean;
          skin: string;
          hair: string;
          outfit: string;
          pants: string;
          style: 'baila' | 'handsUp' | 'clap' | 'wave' | 'couple' | 'groove';
          phase: number;
          speed: number;
          coupleDir?: number;
          onFloor: boolean;
        };

        const dancers: Dancer2D[] = [];
        const baseScale = Math.min(1.12, Math.max(0.58, bandH / 165));

        // 1. Active Full-Body Dancers ON the Illuminated Dance Floor (leaving center showcase visible!)
        if (dfGeom) {
          const floorCount = Math.min(14, Math.max(4, Math.round(crowdCount / 10)));
          const coupleCount =
            presetId === 'Wedding'
              ? Math.min(3, Math.floor(floorCount / 3))
              : presetId === 'Corporate'
                ? Math.min(2, Math.floor(floorCount / 4))
                : 1;

          // Place dancing couples gracefully on left/right sides of the dance floor
          const coupleSlots = [-0.66, 0.66, -0.44, 0.44];
          for (let cp = 0; cp < coupleCount; cp++) {
            const cu = coupleSlots[cp % coupleSlots.length] + Math.sin(cp * 4.3) * 0.05;
            const cv = cp < 2 ? 0.48 + cp * 0.08 : 0.72;
            const phase = cp * 1.85;
            const swayU = Math.sin(timeSec * tempo * 0.45 + phase) * 0.025;
            const sep = 0.085;
            for (let side = 0; side < 2; side++) {
              const dir = side === 0 ? -1 : 1;
              const isFemale = side === 1;
              const [fx, fy] = dfGeom.mapPt(cu + dir * sep + swayU, cv);
              const idx = cp * 2 + side;
              dancers.push({
                footX: fx,
                footY: fy,
                scale: baseScale * (0.58 + cv * 0.42),
                isFemale,
                hasSkirt: isFemale,
                skin: skinTones[(idx * 5 + 1) % skinTones.length],
                hair: hairTones[(idx * 3) % hairTones.length],
                outfit: isFemale
                  ? femaleOutfits[(idx * 3 + 1) % femaleOutfits.length]
                  : maleOutfits[(idx * 2) % maleOutfits.length],
                pants: '#171C28',
                style: 'couple',
                phase,
                speed: 0.9,
                coupleDir: -dir, // lean/reach toward partner
                onFloor: true,
              });
            }
          }

          // Place energetic Baila / Hands-Up / Wave / Clap dancers framing the dance floor
          const soloCount = Math.max(4, floorCount - coupleCount * 2);
          const styles: Dancer2D['style'][] =
            presetId === 'Wedding'
              ? ['baila', 'wave', 'clap', 'handsUp', 'baila']
              : presetId === 'Corporate'
                ? ['clap', 'wave', 'baila', 'groove', 'handsUp']
                : ['handsUp', 'baila', 'wave', 'baila', 'clap', 'handsUp'];

          for (let i = 0; i < soloCount; i++) {
            const row = i % 2;
            const slot = Math.floor(i / 2);
            const perRow = Math.ceil(soloCount / 2);
            const rawU = -0.84 + ((slot + 0.5 + (row * 0.24 - 0.12)) / Math.max(1, perRow)) * 1.68;
            let u = Math.max(-0.9, Math.min(0.9, rawU + Math.sin(i * 5.7) * 0.05));
            const v = row === 0 ? 0.34 + ((i * 23) % 10) * 0.022 : 0.72 + ((i * 19) % 10) * 0.018;
            // Keep central monogram/tile showcase clear on the back/mid dance floor
            if (row === 0 && Math.abs(u) < 0.28) {
              u = (u >= 0 ? 1 : -1) * (0.34 + (i % 3) * 0.14);
            }
            const [fx, fy] = dfGeom.mapPt(u, v);
            const isFemale = (i + row) % 2 === 1;
            const idx = i + 17;
            dancers.push({
              footX: fx,
              footY: fy,
              scale: baseScale * (0.58 + v * 0.44),
              isFemale,
              hasSkirt: isFemale && (presetId === 'Wedding' || i % 3 !== 0),
              skin: skinTones[(idx * 7) % skinTones.length],
              hair: hairTones[(idx * 5) % hairTones.length],
              outfit: isFemale
                ? femaleOutfits[(idx * 3) % femaleOutfits.length]
                : maleOutfits[(idx * 3 + 1) % maleOutfits.length],
              pants: '#171D2B',
              style: styles[i % styles.length],
              phase: i * 1.37 + row * 0.8,
              speed: 0.92 + (i % 4) * 0.07,
              onFloor: true,
            });
          }
        }

        // 2. Flanking Audience Guests along Left & Right Edges outside the dance floor
        const flankCount = Math.min(18, Math.max(4, Math.round(crowdCount / 10)));
        for (let i = 0; i < flankCount; i++) {
          const isLeft = i % 2 === 0;
          const k = Math.floor(i / 2);
          const perSide = Math.ceil(flankCount / 2);
          const depthT = (k + 0.4) / Math.max(1, perSide);
          const footY = floorY + bandH * (0.36 + depthT * 0.68);
          const edgeHalfW = dfGeom
            ? dfGeom.topHalfW + (dfGeom.botHalfW - dfGeom.topHalfW) * Math.min(1, depthT)
            : w * 0.3;
          const availSide = Math.max(24, w / 2 - edgeHalfW - 14);
          const sideFrac = 0.25 + (((i * 29) % 10) / 10) * 0.68;
          const footX = isLeft
            ? Math.max(18, w / 2 - edgeHalfW - availSide * sideFrac)
            : Math.min(w - 18, w / 2 + edgeHalfW + availSide * sideFrac);
          const isFemale = i % 3 === 1;
          const idx = i + 41;
          dancers.push({
            footX,
            footY,
            scale: baseScale * (0.64 + depthT * 0.48),
            isFemale,
            hasSkirt: isFemale,
            skin: skinTones[(idx * 3) % skinTones.length],
            hair: hairTones[(idx * 7) % hairTones.length],
            outfit: isFemale
              ? femaleOutfits[(idx * 2) % femaleOutfits.length]
              : maleOutfits[(idx * 2 + 1) % maleOutfits.length],
            pants: '#131824',
            style: i % 4 === 0 ? 'wave' : i % 3 === 0 ? 'clap' : 'groove',
            phase: i * 1.15,
            speed: 0.88 + (i % 3) * 0.08,
            onFloor: false,
          });
        }

        // Sort back-to-front for natural depth overlap
        dancers.sort((a, b) => a.footY - b.footY);

        for (let i = 0; i < dancers.length; i++) {
          const d = dancers[i];
          const sc = d.scale;
          const ph = timeSec * tempo * d.speed + d.phase;
          const halfPh = ph * 0.5;

          const bounce =
            d.style === 'handsUp'
              ? Math.abs(Math.sin(ph)) * (5.2 + beat * 3.5) * sc
              : d.style === 'baila'
                ? Math.abs(Math.sin(ph)) * (4.4 + beat * 2.8) * sc
                : d.style === 'couple'
                  ? Math.abs(Math.sin(halfPh)) * (2.6 + beat * 1.8) * sc
                  : Math.abs(Math.sin(ph)) * (2.4 + beat * 2.0) * sc;

          const hipSway =
            d.style === 'baila'
              ? Math.sin(halfPh) * 5.2 * sc
              : d.style === 'couple'
                ? Math.sin(halfPh) * 3.4 * sc
                : Math.sin(halfPh) * 2.4 * sc;

          const torsoLean =
            d.style === 'baila'
              ? Math.sin(halfPh) * 0.14
              : d.style === 'couple'
                ? (d.coupleDir ?? 1) * 0.07 + Math.sin(halfPh) * 0.08
                : Math.sin(halfPh) * 0.06;

          const fx = d.footX + hipSway * 0.45;
          const fy = d.footY;

          // Proportions (full height ~ 78 * sc)
          const legH = 33 * sc;
          const torsoH = 26 * sc;
          const headR = 6.8 * sc;
          const shW = (d.isFemale ? 11.2 : 13.4) * sc;
          const hipW = (d.isFemale ? 10.6 : 9.4) * sc;
          const hipY = fy - legH - bounce;
          const shY = hipY - torsoH;
          const shX = fx + torsoLean * torsoH;
          const headX = shX + torsoLean * 8 * sc;
          const headY = shY - headR * 1.48;

          // Contact Shadow on Dance Floor / Venue Floor
          g.fillStyle = d.onFloor ? 'rgba(10, 12, 20, 0.34)' : 'rgba(5, 8, 15, 0.42)';
          g.beginPath();
          g.ellipse(fx, fy + 1.5 * sc, 12.5 * sc, 3.6 * sc, 0, 0, Math.PI * 2);
          g.fill();

          // Legs or Flowing Dress/Saree Skirt
          const stepL = Math.sin(halfPh) * (d.style === 'baila' ? 3.8 : 2.1) * sc;
          const stepR = -stepL;
          g.lineCap = 'round';
          g.lineJoin = 'round';

          if (d.hasSkirt) {
            // Subtle shoes peeking beneath skirt
            g.fillStyle = '#1B1819';
            g.beginPath();
            g.ellipse(fx - 4.2 * sc, fy - 1.2 * sc + Math.max(0, stepL * 0.35), 3.4 * sc, 1.8 * sc, 0, 0, Math.PI * 2);
            g.ellipse(fx + 4.2 * sc, fy - 1.2 * sc + Math.max(0, stepR * 0.35), 3.4 * sc, 1.8 * sc, 0, 0, Math.PI * 2);
            g.fill();

            // Flared swaying evening dress / saree skirt
            const hemSway = hipSway * 0.7;
            const skirtGrad = g.createLinearGradient(fx - hipW, hipY, fx + hipW, fy);
            skirtGrad.addColorStop(0, d.outfit);
            skirtGrad.addColorStop(1, '#111622');
            g.fillStyle = skirtGrad;
            g.beginPath();
            g.moveTo(fx - hipW * 0.78, hipY - 2 * sc);
            g.lineTo(fx + hipW * 0.78, hipY - 2 * sc);
            g.quadraticCurveTo(fx + hipW * 1.28 + hemSway * 0.5, hipY + legH * 0.52, fx + hipW * 1.42 + hemSway, fy - 2.5 * sc);
            g.quadraticCurveTo(fx + hemSway * 0.6, fy + 1.2 * sc, fx - hipW * 1.42 + hemSway, fy - 2.5 * sc);
            g.quadraticCurveTo(fx - hipW * 1.28 + hemSway * 0.5, hipY + legH * 0.52, fx - hipW * 0.78, hipY - 2 * sc);
            g.closePath();
            g.fill();
            g.strokeStyle = rgba(accent, 0.28);
            g.lineWidth = 0.8;
            g.stroke();
          } else {
            // Articulated trousers + distinct dark dress shoes stepping to the rhythm
            const lFootX = fx - 5.2 * sc + stepL * 0.45;
            const lFootY = fy - 1.5 * sc - Math.max(0, -stepL * 0.45);
            const rFootX = fx + 5.2 * sc + stepR * 0.45;
            const rFootY = fy - 1.5 * sc - Math.max(0, -stepR * 0.45);
            g.strokeStyle = d.pants;
            g.lineWidth = Math.max(3.2, 6.2 * sc);
            g.beginPath();
            g.moveTo(fx - 4.4 * sc, hipY);
            g.lineTo(lFootX, lFootY);
            g.moveTo(fx + 4.4 * sc, hipY);
            g.lineTo(rFootX, rFootY);
            g.stroke();

            // Distinct leather shoes
            g.fillStyle = '#0F1117';
            g.beginPath();
            g.ellipse(lFootX, lFootY + 1.2 * sc, 3.8 * sc, 2.0 * sc, 0, 0, Math.PI * 2);
            g.ellipse(rFootX, rFootY + 1.2 * sc, 3.8 * sc, 2.0 * sc, 0, 0, Math.PI * 2);
            g.fill();
          }

          // Compute Articulated 2-Segment Arm Targets (tucked smoothly into shoulders!)
          const lShX = shX - shW * 0.82;
          const rShX = shX + shW * 0.82;
          const armY = shY + 3.5 * sc;
          let lElX = lShX - 4 * sc;
          let lElY = armY + 11 * sc;
          let lHnX = lElX - 2 * sc;
          let lHnY = lElY + 10 * sc;
          let rElX = rShX + 4 * sc;
          let rElY = armY + 11 * sc;
          let rHnX = rElX + 2 * sc;
          let rHnY = rElY + 10 * sc;

          if (d.style === 'handsUp') {
            const pL = Math.sin(ph) * 5.2 * sc;
            const pR = Math.sin(ph + 0.4) * 5.2 * sc;
            lElX = lShX - 8 * sc;
            lElY = armY - 9 * sc + pL * 0.4;
            lHnX = lShX - 6 * sc + Math.sin(halfPh) * 3 * sc;
            lHnY = headY - 14 * sc + pL;
            rElX = rShX + 8 * sc;
            rElY = armY - 9 * sc + pR * 0.4;
            rHnX = rShX + 6 * sc + Math.sin(halfPh) * 3 * sc;
            rHnY = headY - 14 * sc + pR;
          } else if (d.style === 'baila') {
            const sw = Math.sin(ph);
            const sw2 = Math.cos(halfPh);
            lElX = lShX - (8 + sw2 * 3.5) * sc;
            lElY = armY + (6 - sw * 5) * sc;
            lHnX = lElX + (5 + sw * 4.5) * sc;
            lHnY = lElY - (7 + sw * 4) * sc;
            rElX = rShX + (8 - sw2 * 3.5) * sc;
            rElY = armY + (6 + sw * 5) * sc;
            rHnX = rElX - (5 - sw * 4.5) * sc;
            rHnY = rElY - (7 - sw * 4) * sc;
          } else if (d.style === 'wave') {
            const raiseRight = i % 2 === 0;
            const waveX = Math.sin(halfPh) * 7.5 * sc;
            if (raiseRight) {
              rElX = rShX + 7 * sc + waveX * 0.35;
              rElY = armY - 9 * sc;
              rHnX = rShX + 5 * sc + waveX;
              rHnY = headY - 15 * sc;
              lElX = lShX - 6 * sc;
              lElY = armY + 9 * sc;
              lHnX = lShX - 1.5 * sc;
              lHnY = hipY - 2 * sc;
            } else {
              lElX = lShX - 7 * sc + waveX * 0.35;
              lElY = armY - 9 * sc;
              lHnX = lShX - 5 * sc + waveX;
              lHnY = headY - 15 * sc;
              rElX = rShX + 6 * sc;
              rElY = armY + 9 * sc;
              rHnX = rShX + 1.5 * sc;
              rHnY = hipY - 2 * sc;
            }
          } else if (d.style === 'clap') {
            const cl = Math.pow(0.5 + 0.5 * Math.sin(ph), 2);
            lElX = lShX - 6.5 * sc;
            lElY = armY + 7 * sc;
            lHnX = shX - (6.5 - cl * 5.2) * sc;
            lHnY = armY + 1 * sc;
            rElX = rShX + 6.5 * sc;
            rElY = armY + 7 * sc;
            rHnX = shX + (6.5 - cl * 5.2) * sc;
            rHnY = armY + 1 * sc;
          } else if (d.style === 'couple') {
            const dir = d.coupleDir ?? 1;
            if (dir > 0) {
              // Reach right arm toward partner on the right
              rElX = rShX + 6 * sc;
              rElY = armY + 4 * sc;
              rHnX = rShX + 12 * sc;
              rHnY = armY - 2 * sc + Math.sin(halfPh) * 2.5 * sc;
              lElX = lShX - 5 * sc;
              lElY = armY + 9 * sc;
              lHnX = lShX - 1 * sc;
              lHnY = hipY - 3 * sc;
            } else {
              // Reach left arm toward partner on the left
              lElX = lShX - 6 * sc;
              lElY = armY + 4 * sc;
              lHnX = lShX - 12 * sc;
              lHnY = armY - 2 * sc + Math.sin(halfPh) * 2.5 * sc;
              rElX = rShX + 5 * sc;
              rElY = armY + 9 * sc;
              rHnX = rShX + 1 * sc;
              rHnY = hipY - 3 * sc;
            }
          } else {
            // Relaxed spectator groove
            const sw = Math.sin(halfPh) * 3.5 * sc;
            lElX = lShX - 4.5 * sc;
            lElY = armY + 10 * sc;
            lHnX = lElX + sw * 0.4;
            lHnY = lElY + 8 * sc - Math.abs(sw) * 0.4;
            rElX = rShX + 4.5 * sc;
            rElY = armY + 10 * sc;
            rHnX = rElX - sw * 0.4;
            rHnY = rElY + 8 * sc - Math.abs(sw) * 0.4;
          }

          // Draw Upper Arms & Forearms (sleeveless for some dresses, jacket sleeves for suits!)
          const sleeveless = d.isFemale && i % 3 !== 0;
          const upperCol = sleeveless ? d.skin : d.outfit;
          const foreCol = d.isFemale || presetId === 'DJNight' || presetId === 'Concert' ? d.skin : d.outfit;

          g.strokeStyle = upperCol;
          g.lineWidth = Math.max(2.6, 5.0 * sc);
          g.beginPath();
          g.moveTo(lShX, armY);
          g.lineTo(lElX, lElY);
          g.moveTo(rShX, armY);
          g.lineTo(rElX, rElY);
          g.stroke();

          g.strokeStyle = foreCol;
          g.lineWidth = Math.max(2.2, 4.1 * sc);
          g.beginPath();
          g.moveTo(lElX, lElY);
          g.lineTo(lHnX, lHnY);
          g.moveTo(rElX, rElY);
          g.lineTo(rHnX, rHnY);
          g.stroke();

          // Hands
          g.fillStyle = d.skin;
          g.beginPath();
          g.arc(lHnX, lHnY, Math.max(1.5, 2.3 * sc), 0, Math.PI * 2);
          g.arc(rHnX, rHnY, Math.max(1.5, 2.3 * sc), 0, Math.PI * 2);
          g.fill();

          // Sculpted Shaded Torso with Stage Rim-Light Highlight
          const torsoGrad = g.createLinearGradient(shX - shW, shY, shX + shW, hipY);
          torsoGrad.addColorStop(0, d.outfit);
          torsoGrad.addColorStop(1, '#121826');
          g.fillStyle = torsoGrad;
          g.beginPath();
          g.moveTo(shX - shW, shY + 3.5 * sc);
          g.quadraticCurveTo(shX, shY - 2.2 * sc, shX + shW, shY + 3.5 * sc);
          g.lineTo(fx + hipW * 0.85, hipY + 1 * sc);
          g.lineTo(fx - hipW * 0.85, hipY + 1 * sc);
          g.closePath();
          g.fill();
          g.strokeStyle = rgba(accent, d.onFloor ? 0.36 : 0.24);
          g.lineWidth = 0.9;
          g.stroke();

          // Subtle clothing detail: saree diagonal gold drape or suit waist belt/back vent
          if (d.hasSkirt && presetId === 'Wedding') {
            g.strokeStyle = 'rgba(240, 200, 120, 0.55)';
            g.lineWidth = Math.max(1.2, 2.2 * sc);
            g.beginPath();
            g.moveTo(shX - shW * 0.55, shY + 2 * sc);
            g.lineTo(fx + hipW * 0.72, hipY - 1 * sc);
            g.stroke();
          } else if (!d.isFemale) {
            g.fillStyle = 'rgba(10, 12, 18, 0.45)';
            g.fillRect(fx - hipW * 0.84, hipY - 2.2 * sc, hipW * 1.68, 2.2 * sc);
          }

          // Neck & Head (warm realistic skin tone)
          g.fillStyle = d.skin;
          g.fillRect(headX - 2.4 * sc, shY - 4.2 * sc, 4.8 * sc, 5.2 * sc);
          g.beginPath();
          g.ellipse(headX, headY, headR * 0.92, headR * 1.05, torsoLean * 0.6, 0, Math.PI * 2);
          g.fill();

          // Varied Realistic Hairstyles (viewed from behind / 3/4 toward stage!)
          g.fillStyle = d.hair;
          if (d.isFemale) {
            if (i % 3 === 0) {
              // Festive Updo Bun + Sleek Crown
              g.beginPath();
              g.arc(headX, headY - headR * 0.1, headR * 1.02, 0, Math.PI * 2);
              g.fill();
              g.beginPath();
              g.arc(headX, headY - headR * 1.05, headR * 0.48, 0, Math.PI * 2);
              g.fill();
            } else {
              // Flowing Wavy Shoulder-Length Hair
              g.beginPath();
              g.arc(headX, headY - headR * 0.12, headR * 1.04, Math.PI * 0.95, Math.PI * 2.05);
              g.lineTo(headX + headR * 1.18, shY + 5.5 * sc);
              g.quadraticCurveTo(headX, shY + 8.5 * sc, headX - headR * 1.18, shY + 5.5 * sc);
              g.closePath();
              g.fill();
            }
          } else {
            // Styled Short Back-View Hair
            g.beginPath();
            g.arc(headX, headY - headR * 0.16, headR * 1.02, Math.PI * 0.92, Math.PI * 2.08);
            g.quadraticCurveTo(headX, headY + headR * 0.55, headX - headR * 0.98, headY + headR * 0.12);
            g.closePath();
            g.fill();
          }

          // Subtle Stage Rim-Light Glint on Crown of Hair
          g.strokeStyle = rgba(accent, d.onFloor ? 0.58 : 0.34);
          g.lineWidth = 1.1;
          g.beginPath();
          g.arc(headX, headY - headR * 0.14, headR * 1.04, Math.PI * 1.18, Math.PI * 1.82);
          g.stroke();
        }
      };

      const drawFrontElevation = (w: number, h: number, timeSec: number) => {
        const cfg = configRef.current;
        const activeTier = tierRef.current;
        const night = activeTier >= 3 ? cfg.night : true;
        const venue: VenueId = cfg.venue;

        const soundSpec = SOUND_OPTIONS[cfg.sound];
        const sideWingM = soundSpec.stacksPerSide > 0 ? soundSpec.stacksPerSide * 1.15 + 1.8 : 1.2;
        const totalWorldW = Math.max(cfg.stW + sideWingM * 2 + 2.6, 11.8);
        const trussTopM = 0.84 + Math.max(cfg.ledH, 2.5) + 1.65;
        const totalWorldH = trussTopM + 2.6;

        const padX = w * 0.08;
        const padTop = h * 0.13;
        const floorY = Math.round(h * 0.69);
        const ppm = Math.min((w - padX * 2) / totalWorldW, (floorY - padTop) / totalWorldH);
        const cx = w / 2;

        drawVenueBackdrop(ctx, w, h, floorY, venue, night, cfg.color);

        const stageW = cfg.stW * ppm;
        const contactG = ctx.createRadialGradient(cx, floorY + 2, 10, cx, floorY + 2, stageW * 0.76);
        contactG.addColorStop(0, 'rgba(0,0,0,0.58)');
        contactG.addColorStop(0.6, 'rgba(0,0,0,0.22)');
        contactG.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = contactG;
        ctx.beginPath();
        ctx.ellipse(cx, floorY + 2, stageW * 0.78, Math.max(18, 0.9 * ppm), 0, 0, Math.PI * 2);
        ctx.fill();

        const bufW = Math.max(1, Math.floor(w));
        const bufH = Math.max(1, Math.floor(floorY));
        if (stageBuf.width !== bufW || stageBuf.height !== bufH) {
          stageBuf.width = bufW;
          stageBuf.height = bufH;
        }
        sctx.clearRect(0, 0, bufW, bufH);
        drawStageRig(sctx, bufW, bufH, ppm, timeSec);

        if (venue !== 'outdoor') {
          ctx.save();
          ctx.beginPath();
          ctx.rect(0, floorY, w, h - floorY);
          ctx.clip();
          ctx.translate(0, floorY * 2);
          ctx.scale(1, -0.5);
          ctx.globalAlpha = night ? 0.24 : 0.15;
          ctx.drawImage(stageBuf, 0, 0);
          ctx.restore();
        }

        // Customizable Illuminated Perspective Dance Floor right in front of the stage!
        const dfGeom = draw2DDanceFloor(ctx, w, h, floorY, ppm, cfg, night, timeSec);

        ctx.drawImage(stageBuf, 0, 0);

        // Crisp Frosted Light-Studio Dimension Callout Pill
        const stageTopY = floorY - 0.84 * ppm;
        if (cfg.ledW > 0) {
          const ledW = cfg.ledW * ppm;
          const ledH = cfg.ledH * ppm;
          const ledX = cx - ledW / 2;
          const ledY = stageTopY - ledH - 0.15 * ppm;
          const arrowY = ledY - 18;

          ctx.strokeStyle = 'rgba(125, 211, 252, 0.85)';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(ledX, arrowY);
          ctx.lineTo(ledX + ledW, arrowY);
          ctx.moveTo(ledX, arrowY - 4);
          ctx.lineTo(ledX, arrowY + 4);
          ctx.moveTo(ledX + ledW, arrowY - 4);
          ctx.lineTo(ledX + ledW, arrowY + 4);
          ctx.stroke();

          const label = `${cfg.ledW.toFixed(1)}m × ${cfg.ledH.toFixed(1)}m · P${cfg.pitch}`;
          ctx.font = '700 11px "JetBrains Mono", monospace';
          const tw = ctx.measureText(label).width + 18;
          ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
          ctx.strokeStyle = 'rgba(14, 165, 233, 0.5)';
          ctx.beginPath();
          ctx.roundRect(cx - tw / 2, arrowY - 11, tw, 22, 11);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#0369A1';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(label, cx, arrowY);
        }

        drawRealistic2DCrowd(ctx, w, h, floorY, cfg.crowd, cfg.presetId, cfg.color, timeSec, dfGeom);
      };

      /** Crisp Luxury Light-Mode Architectural CAD Top-Down Floorplan! */
      const drawTopFloorplan = (w: number, h: number) => {
        const cfg = configRef.current;

        // Clean Light-Studio Drafting Sheet
        ctx.fillStyle = '#F7F9FC';
        ctx.fillRect(0, 0, w, h);

        const step = 28;
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.055)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let x = 0; x <= w; x += step) {
          ctx.moveTo(x, 0);
          ctx.lineTo(x, h);
        }
        for (let y = 0; y <= h; y += step) {
          ctx.moveTo(0, y);
          ctx.lineTo(w, y);
        }
        ctx.stroke();

        const stageDepthM = 5.4;
        const soundSpec = SOUND_OPTIONS[cfg.sound];
        const totalWorldW = Math.max(cfg.stW + 7.5, 14);
        const totalWorldD = 17.5;

        const padX = w * 0.08;
        const padY = h * 0.14;
        const ppm = Math.min((w - padX * 2) / totalWorldW, (h - padY * 2) / totalWorldD);

        const cx = w / 2;
        const stageTopY = padY + 1.1 * ppm;
        const stageW = cfg.stW * ppm;
        const stageD = stageDepthM * ppm;

        // 90° Cobalt Acoustic Dispersion Cones
        if (soundSpec.stacksPerSide > 0) {
          const throwR = (cfg.sound === 'l' ? 11.5 : cfg.sound === 'm' ? 8.8 : 6.2) * ppm;
          for (const side of [-1, 1]) {
            const ox = cx + side * (stageW / 2 + 0.85 * ppm);
            const oy = stageTopY + stageD * 0.78;
            const arcGrad = ctx.createRadialGradient(ox, oy, 4, ox, oy, throwR);
            arcGrad.addColorStop(0, 'rgba(2, 132, 199, 0.22)');
            arcGrad.addColorStop(0.65, 'rgba(2, 132, 199, 0.06)');
            arcGrad.addColorStop(1, 'rgba(2, 132, 199, 0)');
            ctx.fillStyle = arcGrad;
            ctx.beginPath();
            ctx.moveTo(ox, oy);
            ctx.arc(ox, oy, throwR, Math.PI * 0.22, Math.PI * 0.78);
            ctx.closePath();
            ctx.fill();
          }
        }

        // Stage Platform Footprint
        ctx.fillStyle = '#FFFFFF';
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 2;
        ctx.fillRect(cx - stageW / 2, stageTopY, stageW, stageD);
        ctx.strokeRect(cx - stageW / 2, stageTopY, stageW, stageD);

        if (cfg.ledW > 0) {
          const ledW = cfg.ledW * ppm;
          const ledThick = Math.max(8, 0.34 * ppm);
          const lx = cx - ledW / 2;
          const ly = stageTopY + 0.35 * ppm;
          ctx.fillStyle = '#E11D48';
          ctx.fillRect(lx, ly, ledW, ledThick);
          const panels = Math.round(cfg.ledW / 0.5);
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 1;
          for (let i = 1; i < panels; i++) {
            const tx = lx + (i / panels) * ledW;
            ctx.beginPath();
            ctx.moveTo(tx, ly);
            ctx.lineTo(tx, ly + ledThick);
            ctx.stroke();
          }

          ctx.font = '700 10.5px "JetBrains Mono", monospace';
          ctx.fillStyle = '#0369A1';
          ctx.textAlign = 'center';
          ctx.fillText(`LED WALL · ${cfg.ledW.toFixed(1)}m × ${cfg.ledH.toFixed(1)}m (${panels} CABINETS)`, cx, stageTopY - 12);
        }

        if (cfg.booth !== 'none') {
          const bW = 3.2 * ppm;
          const bD = 1.18 * ppm;
          const by = stageTopY + stageD * 0.44;
          ctx.fillStyle = '#F1F5F9';
          ctx.strokeStyle = cfg.booth === 'pro' ? '#E11D48' : '#334155';
          ctx.lineWidth = 1.8;
          ctx.fillRect(cx - bW / 2, by, bW, bD);
          ctx.strokeRect(cx - bW / 2, by, bW, bD);
          ctx.fillStyle = '#0F172A';
          ctx.font = '700 8.5px "JetBrains Mono", monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(cfg.booth === 'pro' ? 'PRO DJ' : 'DJ BOOTH', cx, by + bD / 2);
        }

        const lightSpec = LIGHTING_OPTIONS[cfg.lights];
        if (cfg.extras.includes('truss') || lightSpec.fixtureCount > 0) {
          const trussY = stageTopY + stageD * 0.8;
          ctx.save();
          ctx.setLineDash([6, 4]);
          ctx.strokeStyle = '#64748B';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(cx - stageW / 2 - 0.5 * ppm, trussY);
          ctx.lineTo(cx + stageW / 2 + 0.5 * ppm, trussY);
          ctx.stroke();
          ctx.restore();
        }

        if (soundSpec.stacksPerSide > 0) {
          const sw = 0.9 * ppm;
          const sd = 0.72 * ppm;
          const sy = stageTopY + stageD * 0.74;
          for (const side of [-1, 1]) {
            for (let c = 0; c < soundSpec.stacksPerSide; c++) {
              const sx =
                side === -1
                  ? cx - stageW / 2 - 0.8 * ppm - (c + 1) * (sw + 3)
                  : cx + stageW / 2 + 0.8 * ppm + c * (sw + 3);
              ctx.fillStyle = '#E0F2FE';
              ctx.strokeStyle = '#0284C7';
              ctx.lineWidth = 1.5;
              ctx.fillRect(sx, sy, sw, sd);
              ctx.strokeRect(sx, sy, sw, sd);
            }
          }
        }

        // Customizable Dance Floor Footprint directly in front of the Stage
        const hasDf = cfg.dfStyle !== 'none';
        const dfWM = Math.max(4, Math.min(12, cfg.dfW || 7));
        const dfDM = Math.max(3, Math.min(7, cfg.dfD || 5));
        const dfW = dfWM * ppm;
        const dfH = dfDM * ppm;
        const dfTop = stageTopY + stageD + 0.5 * ppm;
        const dfLeft = cx - dfW / 2;

        if (hasDf) {
          const dfAccent = cfg.dfColor || cfg.color;
          ctx.fillStyle =
            cfg.dfStyle === 'wood'
              ? '#FDF3E7'
              : cfg.dfStyle === 'checkered'
                ? '#F1F5F9'
                : cfg.dfStyle === 'starlight'
                  ? '#FFFBF0'
                  : '#EFF6FF';
          ctx.strokeStyle = dfAccent;
          ctx.lineWidth = 2;
          ctx.fillRect(dfLeft, dfTop, dfW, dfH);
          ctx.strokeRect(dfLeft, dfTop, dfW, dfH);

          const tileCols = Math.max(4, Math.round(dfWM));
          const tileRows = Math.max(3, Math.round(dfDM));
          if (cfg.dfStyle === 'checkered') {
            for (let r = 0; r < tileRows; r++) {
              for (let c = 0; c < tileCols; c++) {
                if ((r + c) % 2 === 1) {
                  ctx.fillStyle = 'rgba(15, 23, 42, 0.14)';
                  ctx.fillRect(dfLeft + (c / tileCols) * dfW, dfTop + (r / tileRows) * dfH, dfW / tileCols, dfH / tileRows);
                }
              }
            }
          }
          ctx.strokeStyle = rgba(dfAccent, 0.25);
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          for (let c = 1; c < tileCols; c++) {
            const tx = dfLeft + (c / tileCols) * dfW;
            ctx.moveTo(tx, dfTop);
            ctx.lineTo(tx, dfTop + dfH);
          }
          for (let r = 1; r < tileRows; r++) {
            const ty = dfTop + (r / tileRows) * dfH;
            ctx.moveTo(dfLeft, ty);
            ctx.lineTo(dfLeft + dfW, ty);
          }
          ctx.stroke();

          ctx.font = '700 9px "JetBrains Mono", monospace';
          ctx.fillStyle = '#0F172A';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(
            `DANCE FLOOR (${cfg.dfStyle.toUpperCase()}) · ${dfWM.toFixed(1)}m × ${dfDM.toFixed(1)}m`,
            cx,
            dfTop + 11,
          );
        }

        const crowdTop = hasDf ? dfTop + dfH + 0.45 * ppm : stageTopY + stageD + 1.2 * ppm;
        const crowdW = Math.min(w - padX * 2, (cfg.stW + 4.4) * ppm);
        const crowdH = Math.max(42, h - crowdTop - padY * 0.85);
        ctx.fillStyle = 'rgba(255,255,255,0.7)';
        ctx.strokeStyle = '#CBD5E1';
        ctx.setLineDash([5, 4]);
        ctx.fillRect(cx - crowdW / 2, crowdTop, crowdW, crowdH);
        ctx.strokeRect(cx - crowdW / 2, crowdTop, crowdW, crowdH);
        ctx.setLineDash([]);

        if (cfg.crowd > 0) {
          // Dancers on Dance Floor
          const dfGuests = hasDf ? Math.min(Math.round(cfg.crowd * 0.28), 26) : 0;
          if (hasDf) {
            const dfCols = Math.max(6, Math.round(dfW / 24));
            for (let i = 0; i < dfGuests; i++) {
              const r = Math.floor(i / dfCols);
              const c = i % dfCols;
              const dx = dfLeft + 14 + (c / Math.max(1, dfCols - 1)) * (dfW - 28) + Math.sin(i * 2.7) * 4;
              const dy = dfTop + 24 + r * 16 + Math.cos(i * 3.1) * 3;
              if (dy < dfTop + dfH - 10) {
                ctx.fillStyle = cfg.dfColor || '#D97706';
                ctx.beginPath();
                ctx.arc(dx, dy, 3.2, 0, Math.PI * 2);
                ctx.fill();
              }
            }
          }

          // Surrounding Audience Guests
          const outerGuests = Math.max(0, cfg.crowd - dfGuests);
          const cols = Math.max(10, Math.round(crowdW / 16));
          for (let i = 0; i < outerGuests; i++) {
            const r = Math.floor(i / cols);
            const c = i % cols;
            const dx = cx - crowdW / 2 + 12 + (c / Math.max(1, cols - 1)) * (crowdW - 24);
            const dy = crowdTop + 14 + r * 14;
            if (dy < crowdTop + crowdH - 12) {
              ctx.fillStyle = '#475569';
              ctx.beginPath();
              ctx.arc(dx, dy, 3.0, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        }

        const fohW = 128;
        const fohY = crowdTop + crowdH + 10;
        ctx.fillStyle = '#FFFFFF';
        ctx.strokeStyle = '#0284C7';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.roundRect(cx - fohW / 2, fohY, fohW, 22, 6);
        ctx.fill();
        ctx.stroke();
        ctx.font = '700 9.5px "JetBrains Mono", monospace';
        ctx.fillStyle = '#0369A1';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`FOH · ${cfg.crowd} GUESTS`, cx, fohY + 11);
      };

      const renderFrame = (ts: number) => {
        if (disposed) return;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const rect = canvas.getBoundingClientRect();
        const w = Math.max(1, Math.floor(rect.width));
        const h = Math.max(1, Math.floor(rect.height));

        if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
          canvas.width = Math.floor(w * dpr);
          canvas.height = Math.floor(h * dpr);
        }

        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        const timeSec = ts / 1000;
        if (modeRef.current === 'top') {
          drawTopFloorplan(w, h);
        } else {
          drawFrontElevation(w, h, timeSec);
        }

        const needsContinuousLoop = modeRef.current === 'front';

        if (needsContinuousLoop) {
          rafId = requestAnimationFrame(renderFrame);
        }
      };

      const handleResize = () => {
        triggerRedraw();
      };

      const ro = new ResizeObserver(handleResize);
      ro.observe(canvas);
      rafId = requestAnimationFrame(renderFrame);

      return () => {
        disposed = true;
        cancelAnimationFrame(rafId);
        ro.disconnect();
      };
    }, [config, tier, view2DMode, uploadedMedia, showDj]);

    return (
      <canvas
        ref={canvasRef}
        className="block h-full w-full select-none"
        aria-label="Luxury Architectural 2D Stage Studio Preview"
      />
    );
  },
);

Stage2DCanvas.displayName = 'Stage2DCanvas';

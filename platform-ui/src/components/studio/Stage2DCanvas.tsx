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
            g.fillStyle = '#1B2334';
            g.beginPath();
            g.roundRect(cx - 0.28 * ppm, bY - 0.48 * ppm, 0.56 * ppm, 0.5 * ppm, 8);
            g.fill();
            g.beginPath();
            g.arc(cx, bY - 0.64 * ppm, 0.155 * ppm, 0, Math.PI * 2);
            g.fill();
          }

          g.fillStyle = isWeddingPlan ? '#F2EAE0' : '#0E131F';
          g.strokeStyle = cfg.booth === 'pro' ? rgba(accent, 0.9) : isWeddingPlan ? '#D6B172' : '#404E6B';
          g.lineWidth = 1.6;
          g.fillRect(bX, bY, bW, bH);
          g.strokeRect(bX, bY, bW, bH);

          const pad = Math.max(5, 0.12 * ppm);
          const fGrad = g.createLinearGradient(bX, bY, bX, bY + bH);
          fGrad.addColorStop(0, cfg.booth === 'pro' ? rgba(accent, 0.75) : rgba(accent, 0.28));
          fGrad.addColorStop(1, isWeddingPlan ? '#2D2116' : '#0B101B');
          g.fillStyle = fGrad;
          g.fillRect(bX + pad, bY + pad, bW - pad * 2, bH - pad * 2);

          for (const side of [-1, 1]) {
            const mx = cx + side * 1.42 * ppm;
            g.fillStyle = '#171F30';
            g.fillRect(mx - 0.14 * ppm, bY - 0.36 * ppm, 0.28 * ppm, 0.36 * ppm);
            g.fillStyle = '#38BDF8';
            g.fillRect(mx - 2, bY - 0.3 * ppm, 4, 2);
          }

          for (const side of [-1, 1]) {
            const mx = cx + side * 2.25 * ppm;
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

      const drawClean2DCrowd = (
        g: CanvasRenderingContext2D,
        w: number,
        h: number,
        floorY: number,
        crowdCount: number,
        accent: string,
        timeSec: number,
      ) => {
        if (crowdCount <= 0) return;

        const bandH = h - floorY;
        if (bandH < 44) return;

        const visiblePeople = Math.min(44, Math.max(8, Math.round(crowdCount / 4.2)));
        const rows = crowdCount <= 60 ? 1 : 2;

        for (let row = 0; row < rows; row++) {
          const perRow = Math.ceil(visiblePeople / rows);
          const rowBaseY = h + (row === 0 ? 10 : 18);
          const figScale = row === 0 ? Math.min(1, bandH / 120) * 0.78 : Math.min(1, bandH / 120) * 0.94;
          const headR = 9.5 * figScale;
          const shoulderW = 28 * figScale;
          const bodyH = 44 * figScale;

          for (let i = 0; i < perRow; i++) {
            const frac = (i + 0.5 + (row * 0.37 + Math.sin(i * 3.1) * 0.14)) / perRow;
            const px = Math.max(16, Math.min(w - 16, frac * w));
            const hVar = 0.88 + ((i * 37 + row * 19) % 10) * 0.024;
            const bob = Math.sin(timeSec * 2.4 + i * 0.9 + row) * 1.4;
            const topHeadY = rowBaseY - bodyH * hVar - headR * 2.1 + bob;
            if (topHeadY < floorY + 6) continue;

            const fillCol = row === 0 ? '#1C2538' : '#121826';
            g.fillStyle = fillCol;
            g.strokeStyle = rgba(accent, row === 0 ? 0.34 : 0.2);
            g.lineWidth = 1;

            g.beginPath();
            g.roundRect(
              px - (shoulderW * hVar) / 2,
              topHeadY + headR * 1.95,
              shoulderW * hVar,
              bodyH * hVar + 18,
              [14 * figScale, 14 * figScale, 0, 0],
            );
            g.fill();
            g.stroke();

            g.beginPath();
            g.arc(px, topHeadY + headR, headR * hVar, 0, Math.PI * 2);
            g.fill();
            g.stroke();
          }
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
        const padTop = h * 0.14;
        const floorY = Math.round(h * 0.75);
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
          ctx.globalAlpha = night ? 0.32 : 0.18;
          ctx.drawImage(stageBuf, 0, 0);
          ctx.restore();
        }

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

        drawClean2DCrowd(ctx, w, h, floorY, cfg.crowd, cfg.color, timeSec);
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

        const crowdTop = stageTopY + stageD + 1.4 * ppm;
        const crowdW = Math.min(w - padX * 2, (cfg.stW + 4) * ppm);
        const crowdH = Math.max(48, h - crowdTop - padY * 0.85);
        ctx.fillStyle = 'rgba(255,255,255,0.7)';
        ctx.strokeStyle = '#CBD5E1';
        ctx.setLineDash([5, 4]);
        ctx.fillRect(cx - crowdW / 2, crowdTop, crowdW, crowdH);
        ctx.strokeRect(cx - crowdW / 2, crowdTop, crowdW, crowdH);
        ctx.setLineDash([]);

        if (cfg.crowd > 0) {
          const cols = Math.max(10, Math.round(crowdW / 16));
          for (let i = 0; i < cfg.crowd; i++) {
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
          drawFrontElevation(w, h, tierRef.current === 1 ? 0 : timeSec);
        }

        const needsContinuousLoop =
          modeRef.current === 'front' &&
          (tierRef.current >= 2 ||
            Boolean(mediaRef.current?.isVideo && configRef.current.ledMode === 'custom'));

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

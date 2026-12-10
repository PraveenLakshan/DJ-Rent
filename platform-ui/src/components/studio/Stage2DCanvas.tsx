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

      /** Architectural Luxury Backdrop tailored cleanly per Venue & Day/Night */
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
          // 5-Star Luxury Ballroom
          const bg = g.createLinearGradient(0, 0, 0, floorY);
          bg.addColorStop(0, night ? '#120A07' : '#261A12');
          bg.addColorStop(0.65, night ? '#1E120C' : '#3B291D');
          bg.addColorStop(1, night ? '#140C08' : '#261A12');
          g.fillStyle = bg;
          g.fillRect(0, 0, w, floorY);

          // Fluted Architectural Wall Columns + Warm Champagne Uplights
          const colPositions = [0.06, 0.16, 0.84, 0.94];
          for (const f of colPositions) {
            const x = w * f;
            const colW = Math.max(18, w * 0.024);
            const colGrad = g.createLinearGradient(x - colW / 2, 0, x + colW / 2, 0);
            colGrad.addColorStop(0, '#0E0906');
            colGrad.addColorStop(0.5, '#2A1D15');
            colGrad.addColorStop(1, '#0E0906');
            g.fillStyle = colGrad;
            g.fillRect(x - colW / 2, 0, colW, floorY);

            // Warm Champagne Gold Wall Wash
            const wash = g.createRadialGradient(x, floorY * 0.35, 2, x, floorY * 0.35, w * 0.09);
            wash.addColorStop(0, 'rgba(229, 185, 111, 0.28)');
            wash.addColorStop(1, 'rgba(229, 185, 111, 0)');
            g.fillStyle = wash;
            g.fillRect(x - w * 0.09, 0, w * 0.18, floorY);

            // Gold trim strip
            g.fillStyle = 'rgba(229, 185, 111, 0.45)';
            g.fillRect(x - colW / 2, floorY - 8, colW, 3);
          }

          // 3 Suspended Crystal-Gold Chandeliers in Upper Hall
          for (const cf of [0.22, 0.5, 0.78]) {
            const chx = w * cf;
            const chy = Math.max(36, h * 0.11);
            const halo = g.createRadialGradient(chx, chy, 4, chx, chy, Math.min(110, w * 0.12));
            halo.addColorStop(0, 'rgba(255, 224, 158, 0.42)');
            halo.addColorStop(0.45, 'rgba(229, 185, 111, 0.12)');
            halo.addColorStop(1, 'rgba(229, 185, 111, 0)');
            g.fillStyle = halo;
            g.beginPath();
            g.arc(chx, chy, Math.min(110, w * 0.12), 0, Math.PI * 2);
            g.fill();

            g.strokeStyle = 'rgba(229, 185, 111, 0.75)';
            g.lineWidth = 1.5;
            g.beginPath();
            g.moveTo(chx, 0);
            g.lineTo(chx, chy - 8);
            g.stroke();

            for (let tierIdx = 0; tierIdx < 3; tierIdx++) {
              const rw = (34 - tierIdx * 10) * Math.min(1, w / 900);
              const ry = chy - 6 + tierIdx * 8;
              g.strokeStyle = 'rgba(255, 219, 145, 0.85)';
              g.lineWidth = 2;
              g.beginPath();
              g.moveTo(chx - rw, ry);
              g.lineTo(chx + rw, ry);
              g.stroke();
            }
          }

          // Polished Dark Marble Floor
          const fl = g.createLinearGradient(0, floorY, 0, h);
          fl.addColorStop(0, '#160F0B');
          fl.addColorStop(1, '#070504');
          g.fillStyle = fl;
          g.fillRect(0, floorY, w, h - floorY);
        } else if (venue === 'outdoor') {
          // Luxury Tropical Coastal Resort / Open-Air Festival
          const sky = g.createLinearGradient(0, 0, 0, floorY);
          if (night) {
            sky.addColorStop(0, '#040814');
            sky.addColorStop(0.55, '#0B1633');
            sky.addColorStop(1, '#1A2D52');
          } else {
            // Cinematic Golden-Hour Sunset
            sky.addColorStop(0, '#1A2B52');
            sky.addColorStop(0.52, '#4F4C75');
            sky.addColorStop(0.84, '#CE7D56');
            sky.addColorStop(1, '#EAB278');
          }
          g.fillStyle = sky;
          g.fillRect(0, 0, w, floorY);

          if (night) {
            // Crisp Stars
            g.fillStyle = 'rgba(235, 245, 255, 0.75)';
            for (let i = 0; i < 65; i++) {
              const sx = ((i * 197 + 43) % 1000) / 1000 * w;
              const sy = ((i * 113 + 19) % 1000) / 1000 * (floorY * 0.68);
              const r = i % 5 === 0 ? 1.5 : 0.9;
              g.beginPath();
              g.arc(sx, sy, r, 0, Math.PI * 2);
              g.fill();
            }
          } else {
            // Soft Golden-Hour Sun Disc & Horizon Glow
            const sx = w * 0.72;
            const sy = floorY * 0.74;
            const sunG = g.createRadialGradient(sx, sy, 6, sx, sy, w * 0.28);
            sunG.addColorStop(0, 'rgba(255, 244, 214, 0.92)');
            sunG.addColorStop(0.22, 'rgba(255, 190, 118, 0.48)');
            sunG.addColorStop(1, 'rgba(255, 160, 96, 0)');
            g.fillStyle = sunG;
            g.fillRect(0, 0, w, floorY);
          }

          // Distant Ocean Horizon Line
          g.fillStyle = night ? 'rgba(9, 22, 46, 0.82)' : 'rgba(42, 65, 98, 0.55)';
          g.fillRect(0, floorY - 14, w, 14);

          // Warm Festoon Light Catena Arching Across Top-Left & Top-Right
          g.strokeStyle = 'rgba(255,255,255,0.16)';
          g.lineWidth = 1;
          g.beginPath();
          g.moveTo(0, h * 0.14);
          g.quadraticCurveTo(cx, h * 0.22, w, h * 0.14);
          g.stroke();
          for (let i = 1; i < 16; i++) {
            const u = i / 16;
            const bx = u * w;
            const by = (1 - u) * (1 - u) * (h * 0.14) + 2 * (1 - u) * u * (h * 0.22) + u * u * (h * 0.14);
            const bg = g.createRadialGradient(bx, by, 1, bx, by, 9);
            bg.addColorStop(0, '#FFF1C9');
            bg.addColorStop(0.4, 'rgba(255, 210, 130, 0.55)');
            bg.addColorStop(1, 'rgba(255, 210, 130, 0)');
            g.fillStyle = bg;
            g.beginPath();
            g.arc(bx, by, 9, 0, Math.PI * 2);
            g.fill();
          }

          // Tasteful Silhouetted Palms Framed Strictly at Far Outer Edges
          const drawPalm = (px: number, lean: number, scale: number) => {
            const baseY = floorY;
            const topX = px + lean;
            const topY = floorY - h * 0.42 * scale;
            g.strokeStyle = night ? '#080E14' : '#1E1A18';
            g.lineWidth = Math.max(4, 7 * scale);
            g.beginPath();
            g.moveTo(px, baseY);
            g.quadraticCurveTo(px + lean * 0.35, (baseY + topY) / 2, topX, topY);
            g.stroke();

            g.strokeStyle = night ? '#091519' : '#19291E';
            g.lineWidth = Math.max(2, 3.2 * scale);
            for (let a = 0; a < 7; a++) {
              const ang = -Math.PI * 0.92 + (a / 6) * Math.PI * 1.1;
              const len = (36 + (a % 2) * 14) * scale;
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
          drawPalm(w * 0.04, 18, 1.0);
          drawPalm(w * 0.96, -18, 1.05);

          // Landscaped Dark Emerald Lawn Floor
          const lawn = g.createLinearGradient(0, floorY, 0, h);
          lawn.addColorStop(0, night ? '#0B1610' : '#1D3220');
          lawn.addColorStop(1, night ? '#050907' : '#0E1910');
          g.fillStyle = lawn;
          g.fillRect(0, floorY, w, h - floorY);
        } else {
          // Modern Architectural Concert Arena / Obsidian Porsche Studio
          const bg = g.createLinearGradient(0, 0, 0, floorY);
          bg.addColorStop(0, '#04060B');
          bg.addColorStop(0.6, '#090D18');
          bg.addColorStop(1, '#0D1322');
          g.fillStyle = bg;
          g.fillRect(0, 0, w, floorY);

          // Subtle Architectural Blueprint Micro-Grid
          g.strokeStyle = 'rgba(148, 163, 184, 0.045)';
          g.lineWidth = 1;
          const step = 34;
          g.beginPath();
          for (let x = 0; x <= w; x += step) {
            g.moveTo(x, 0);
            g.lineTo(x, floorY);
          }
          for (let y = 0; y <= floorY; y += step) {
            g.moveTo(0, y);
            g.lineTo(w, y);
          }
          g.stroke();

          // Architectural Curved Arena Ceiling Ribs
          g.strokeStyle = 'rgba(255, 255, 255, 0.045)';
          g.lineWidth = 2;
          for (let i = 0; i < 3; i++) {
            const ry = h * (0.04 + i * 0.06);
            g.beginPath();
            g.moveTo(w * 0.04, floorY * 0.35);
            g.quadraticCurveTo(cx, ry, w * 0.96, floorY * 0.35);
            g.stroke();
          }

          // Vertical Glowing Side Acoustic Fin Accents
          for (const side of [-1, 1]) {
            for (let k = 0; k < 2; k++) {
              const fx = cx + side * w * (0.43 + k * 0.045);
              g.fillStyle = rgba(accent, 0.22 - k * 0.07);
              g.fillRect(fx, floorY * 0.26, 2, floorY * 0.56);
            }
          }

          // Glossy Dark Epoxy Arena Floor with Subtle Perspective Lines
          const fl = g.createLinearGradient(0, floorY, 0, h);
          fl.addColorStop(0, '#0C111D');
          fl.addColorStop(1, '#05070B');
          g.fillStyle = fl;
          g.fillRect(0, floorY, w, h - floorY);

          g.strokeStyle = 'rgba(148, 163, 184, 0.06)';
          g.lineWidth = 1;
          g.beginPath();
          for (let i = -5; i <= 5; i++) {
            g.moveTo(cx + i * (w * 0.09), floorY);
            g.lineTo(cx + i * (w * 0.2), h);
          }
          g.stroke();
        }

        // Horizon Floor Divider Hairline
        const hLine = g.createLinearGradient(0, 0, w, 0);
        hLine.addColorStop(0, 'rgba(255,255,255,0)');
        hLine.addColorStop(0.5, rgba(accent, 0.35));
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
        if (night) {
          const haloR = Math.max(stageW * 0.68, 190);
          const halo = g.createRadialGradient(
            cx,
            stageTopY - cfg.ledH * 0.5 * ppm,
            8,
            cx,
            stageTopY - cfg.ledH * 0.5 * ppm,
            haloR,
          );
          halo.addColorStop(0, rgba(accent, 0.32));
          halo.addColorStop(0.5, rgba(accent, 0.08));
          halo.addColorStop(1, 'rgba(0,0,0,0)');
          g.fillStyle = halo;
          g.fillRect(0, 0, w, floorY);
        }

        // 2. Flagship Matte-Black Touring Concert Truss + Slim Roof Fascia Canopy
        if (hasTruss) {
          const spanHalf = stageW / 2 + 0.9 * ppm;
          const leftX = cx - spanHalf;
          const rightX = cx + spanHalf;
          const towerLX = cx - stageW / 2 - 0.16 * ppm;
          const towerRX = cx + stageW / 2 + 0.16 * ppm;

          for (const tx of [towerLX, towerRX]) {
            g.fillStyle = '#0D111A';
            g.fillRect(tx - towerW / 2, trussY, towerW, floorY - trussY);
            g.strokeStyle = '#333D52';
            g.lineWidth = 1.6;
            g.strokeRect(tx - towerW / 2, trussY, towerW, floorY - trussY);

            const segs = Math.max(6, Math.round((floorY - trussY) / Math.max(14, towerW * 1.4)));
            g.strokeStyle = 'rgba(148, 163, 184, 0.34)';
            g.lineWidth = 1;
            g.beginPath();
            for (let i = 0; i < segs; i++) {
              const y0 = trussY + (i / segs) * (floorY - trussY);
              const y1 = trussY + ((i + 1) / segs) * (floorY - trussY);
              g.moveTo(tx + (i % 2 === 0 ? -towerW / 2 : towerW / 2), y0);
              g.lineTo(tx + (i % 2 === 0 ? towerW / 2 : -towerW / 2), y1);
            }
            g.stroke();
            // Machined Corner Junction Block + Baseplate
            g.fillStyle = '#1E2534';
            g.fillRect(tx - towerW * 0.65, trussY - 2, towerW * 1.3, trussH + 4);
            g.fillRect(tx - towerW * 0.95, floorY - 6, towerW * 1.9, 6);
          }

          // Matte-Black Horizontal Box Truss Span
          g.fillStyle = 'rgba(11, 14, 22, 0.86)';
          g.fillRect(leftX, trussY, spanHalf * 2, trussH);
          g.strokeStyle = '#3B465E';
          g.lineWidth = 2;
          g.beginPath();
          g.moveTo(leftX, trussY);
          g.lineTo(rightX, trussY);
          g.moveTo(leftX, trussY + trussH);
          g.lineTo(rightX, trussY + trussH);
          g.stroke();

          const bays = Math.max(8, Math.round(cfg.stW * 1.8));
          g.strokeStyle = 'rgba(148, 163, 184, 0.35)';
          g.lineWidth = 1;
          g.beginPath();
          for (let i = 0; i < bays; i++) {
            const x0 = leftX + (i / bays) * (spanHalf * 2);
            const x1 = leftX + ((i + 1) / bays) * (spanHalf * 2);
            g.moveTo(x0, i % 2 === 0 ? trussY : trussY + trussH);
            g.lineTo(x1, i % 2 === 0 ? trussY + trussH : trussY);
          }
          g.stroke();

          // Architectural Concert Roof Fascia Cap + Glowing Accent Trim
          g.fillStyle = '#090C12';
          g.fillRect(leftX - 4, trussY - 7, spanHalf * 2 + 8, 7);
          g.fillStyle = rgba(accent, 0.9);
          g.fillRect(leftX - 2, trussY - 2, spanHalf * 2 + 4, 2);
        }

        // Flanking Architectural LED Totem Pillars
        if (cfg.lights === 'moving' || cfg.lights === 'full') {
          for (const side of [-1, 1]) {
            const tx = cx + side * Math.min(stageW / 2 - 0.5 * ppm, Math.max((cfg.ledW / 2 + 0.65) * ppm, 2.2 * ppm));
            const th = 2.6 * ppm;
            g.fillStyle = '#0D111A';
            g.fillRect(tx - 4.5, stageTopY - th, 9, th);
            g.fillStyle = accent;
            g.shadowColor = accent;
            g.shadowBlur = 12;
            g.fillRect(tx - 1.5, stageTopY - th + 6, 3, th - 12);
            g.shadowBlur = 0;
          }
        }

        // 3. Cinema-Grade LED Wall
        if (cfg.ledW > 0) {
          const ledW = cfg.ledW * ppm;
          const ledH = cfg.ledH * ppm;
          const ledX = cx - ledW / 2;
          const ledY = stageTopY - ledH - 0.15 * ppm;

          g.save();
          g.shadowColor = 'rgba(0,0,0,0.82)';
          g.shadowBlur = 24;
          g.fillStyle = '#070A10';
          g.strokeStyle = 'rgba(255,255,255,0.18)';
          g.lineWidth = 2;
          g.fillRect(ledX - 4, ledY - 4, ledW + 8, ledH + 8);
          g.strokeRect(ledX - 4, ledY - 4, ledW + 8, ledH + 8);
          g.restore();

          g.save();
          g.beginPath();
          g.rect(ledX, ledY, ledW, ledH);
          g.clip();

          const screenBg = g.createRadialGradient(cx, ledY + ledH * 0.82, 6, cx, ledY + ledH * 0.5, ledW * 0.72);
          screenBg.addColorStop(0, rgba(accent, 0.34));
          screenBg.addColorStop(0.5, '#090E1A');
          screenBg.addColorStop(1, '#04060B');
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
              wg.addColorStop(0, rgba(accent, 0.36 - k * 0.04));
              wg.addColorStop(1, rgba(accent, 0.02));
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
              bg.addColorStop(0, 'rgba(255,255,255,0.92)');
              bg.addColorStop(0.24, rgba(accent, 0.88));
              bg.addColorStop(1, rgba(accent, 0.14));
              g.fillStyle = bg;
              g.beginPath();
              g.roundRect(x, yTop, barThick, barH, barThick / 2);
              g.fill();
            }
          }

          // Subtle 0.5m Modular Panel Grid
          const cols = Math.round(cfg.ledW / 0.5);
          const rows = Math.round(cfg.ledH / 0.5);
          g.strokeStyle = 'rgba(0,0,0,0.26)';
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

          // Title Typography
          if (cfg.title.trim()) {
            const scrim = g.createRadialGradient(cx, ledY + ledH * 0.34, 8, cx, ledY + ledH * 0.34, ledW * 0.45);
            scrim.addColorStop(0, 'rgba(5,7,12,0.72)');
            scrim.addColorStop(1, 'rgba(5,7,12,0)');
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
            g.shadowColor = rgba(accent, 0.72);
            g.shadowBlur = 14;
            g.fillStyle = '#FFFFFF';
            g.fillText(cfg.title, cx, ledY + ledH * 0.34);
            g.shadowBlur = 0;

            const ruleW = Math.min(ledW * 0.34, g.measureText(cfg.title).width * 0.6);
            const rGrad = g.createLinearGradient(cx - ruleW / 2, 0, cx + ruleW / 2, 0);
            rGrad.addColorStop(0, 'rgba(255,255,255,0)');
            rGrad.addColorStop(0.5, rgba(accent, 0.95));
            rGrad.addColorStop(1, 'rgba(255,255,255,0)');
            g.fillStyle = rGrad;
            g.fillRect(cx - ruleW / 2, ledY + ledH * 0.45, ruleW, 2);
          }

          g.strokeStyle = rgba(accent, 0.45);
          g.lineWidth = 2;
          g.strokeRect(ledX + 1, ledY + 1, ledW - 2, ledH - 2);
          g.restore();
        }

        // 4. Feathered Volumetric God-Ray Beams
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
            bGrad.addColorStop(0, beamCol(night ? 0.28 : 0.1));
            bGrad.addColorStop(0.55, beamCol(night ? 0.1 : 0.04));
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
            cGrad.addColorStop(0, night ? 'rgba(255,255,255,0.44)' : 'rgba(255,255,255,0.16)');
            cGrad.addColorStop(0.4, beamCol(night ? 0.2 : 0.06));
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
            flare.addColorStop(0, 'rgba(255,255,255,0.92)');
            flare.addColorStop(0.35, beamCol(0.5));
            flare.addColorStop(1, 'rgba(0,0,0,0)');
            g.fillStyle = flare;
            g.beginPath();
            g.arc(fx, beamTopY + 4, 14, 0, Math.PI * 2);
            g.fill();

            g.fillStyle = '#0F131D';
            g.fillRect(fx - 6, beamTopY - 3, 12, 8);
          }
          g.restore();
        }

        // Lasers
        if (cfg.extras.includes('laser') && night) {
          g.save();
          g.globalCompositeOperation = 'screen';
          const oy = trussY + trussH + 4;
          for (let i = -4; i <= 4; i++) {
            const tx = cx + i * (stageW * 0.13);
            const lg = g.createLinearGradient(cx, oy, tx, stageTopY);
            lg.addColorStop(0, 'rgba(53,255,159,0.72)');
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

        // 5. Multi-Tier Obsidian Stage Deck + Dual LED Channels + Entry Steps
        const deckGrad = g.createLinearGradient(0, stageTopY, 0, floorY);
        deckGrad.addColorStop(0, '#1B2232');
        deckGrad.addColorStop(0.16, '#0E121C');
        deckGrad.addColorStop(1, '#07090F');
        g.fillStyle = deckGrad;
        g.fillRect(cx - stageW / 2, stageTopY, stageW, stageH);
        g.strokeStyle = 'rgba(255,255,255,0.14)';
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
            g.fillStyle = '#0D111A';
            g.fillRect(sx, floorY - sh, 0.62 * ppm, sh);
            g.fillStyle = rgba(accent, 0.72);
            g.fillRect(sx, floorY - sh, 0.62 * ppm, 2);
          }
        }

        // 6. Monolithic Obsidian DJ Console + Monitors + Toggleable DJ Artist
        if (cfg.booth !== 'none') {
          const bW = 3.3 * ppm;
          const bH = 1.06 * ppm;
          const bX = cx - bW / 2;
          const bY = stageTopY - bH;

          if (showDjRef.current) {
            g.fillStyle = '#121622';
            g.beginPath();
            g.roundRect(cx - 0.28 * ppm, bY - 0.48 * ppm, 0.56 * ppm, 0.5 * ppm, 8);
            g.fill();
            g.beginPath();
            g.arc(cx, bY - 0.64 * ppm, 0.155 * ppm, 0, Math.PI * 2);
            g.fill();
          }

          g.fillStyle = '#080B12';
          g.strokeStyle = cfg.booth === 'pro' ? rgba(accent, 0.85) : '#333F56';
          g.lineWidth = 1.6;
          g.fillRect(bX, bY, bW, bH);
          g.strokeRect(bX, bY, bW, bH);

          const pad = Math.max(5, 0.12 * ppm);
          const fGrad = g.createLinearGradient(bX, bY, bX, bY + bH);
          fGrad.addColorStop(0, cfg.booth === 'pro' ? rgba(accent, 0.72) : rgba(accent, 0.22));
          fGrad.addColorStop(1, '#090D16');
          g.fillStyle = fGrad;
          g.fillRect(bX + pad, bY + pad, bW - pad * 2, bH - pad * 2);

          // Studio Monitors on booth edges
          for (const side of [-1, 1]) {
            const mx = cx + side * 1.42 * ppm;
            g.fillStyle = '#111622';
            g.fillRect(mx - 0.14 * ppm, bY - 0.36 * ppm, 0.28 * ppm, 0.36 * ppm);
            g.fillStyle = '#22D3EE';
            g.fillRect(mx - 2, bY - 0.3 * ppm, 4, 2);
          }

          // Floor Wedge Monitors
          for (const side of [-1, 1]) {
            const mx = cx + side * 2.25 * ppm;
            g.fillStyle = '#0F141F';
            g.strokeStyle = '#2B354A';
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

        // 7. Stealth Tour-Grade Flown Line Arrays & Dual-18 Ground Subwoofers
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
                g.fillStyle = '#0A0D13';
                g.strokeStyle = '#252E40';
                g.lineWidth = 1.2;
                g.fillRect(sx, sy, subW, subH);
                g.strokeRect(sx, sy, subW, subH);
                g.fillStyle = '#141925';
                g.fillRect(sx + 4, sy + 4, subW - 8, subH - 8);
                g.fillStyle = '#22D3EE';
                g.fillRect(sx + subW - 8, sy + 6, 3, 2);
              }
            }

            if (cfg.sound === 'm' || cfg.sound === 'l') {
              const hangCount = cfg.sound === 'l' ? 6 : 4;
              const hangX = cx + side * (stageW / 2 + 0.68 * ppm);
              const topY = trussY + trussH + 8;
              g.strokeStyle = '#526077';
              g.lineWidth = 2;
              g.beginPath();
              g.moveTo(hangX, trussY + trussH);
              g.lineTo(hangX, topY);
              g.stroke();

              const cabW = 0.88 * ppm;
              const cabH = 0.27 * ppm;
              for (let k = 0; k < hangCount; k++) {
                const cy = topY + k * (cabH + 2.5);
                g.fillStyle = '#0C1018';
                g.strokeStyle = '#2F394D';
                g.lineWidth = 1;
                g.fillRect(hangX - cabW / 2, cy, cabW, cabH);
                g.strokeRect(hangX - cabW / 2, cy, cabW, cabH);
                g.fillStyle = '#475569';
                g.fillRect(hangX - cabW / 2 + 2, cy + 2, 2, cabH - 4);
                g.fillRect(hangX + cabW / 2 - 4, cy + 2, 2, cabH - 4);
              }
            }
          }
        }
      };

      /** Clean, Atmospheric Stylized Crowd Silhouettes strictly below stage deck */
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

        // Strictly stays below floorY so the stage deck, subs & DJ booth are 100% unobstructed!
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
            const frac = (i + 0.5 + ((row * 0.37 + Math.sin(i * 3.1) * 0.14))) / perRow;
            const px = Math.max(16, Math.min(w - 16, frac * w));
            const hVar = 0.88 + ((i * 37 + row * 19) % 10) * 0.024;
            const bob = Math.sin(timeSec * 2.4 + i * 0.9 + row) * 1.4;
            const topHeadY = rowBaseY - bodyH * hVar - headR * 2.1 + bob;
            // Safety clamp: never overlap above floorY + 6
            if (topHeadY < floorY + 6) continue;

            // Subtle stage rim highlight on shoulders & head
            const fillCol = row === 0 ? '#111622' : '#090C14';
            g.fillStyle = fillCol;
            g.strokeStyle = rgba(accent, row === 0 ? 0.24 : 0.14);
            g.lineWidth = 1;

            // Sculpted shoulders + torso arc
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

            // Head
            g.beginPath();
            g.arc(px, topHeadY + headR, headR * hVar, 0, Math.PI * 2);
            g.fill();
            g.stroke();

            // Occasional subtle warm smartphone screen glow
            if ((i + row * 5) % 9 === 0) {
              g.fillStyle = 'rgba(219, 238, 255, 0.78)';
              g.fillRect(px + shoulderW * 0.34, topHeadY + 2, 4, 6.5);
            }
          }
        }
      };

      const drawFrontElevation = (w: number, h: number, timeSec: number) => {
        const cfg = configRef.current;
        const activeTier = tierRef.current;
        const night = activeTier >= 3 ? cfg.night : true;
        const venue: VenueId = activeTier >= 3 ? cfg.venue : 'hall';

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

        // 1. Cohesive Architectural Luxury Venue Backdrop
        drawVenueBackdrop(ctx, w, h, floorY, venue, night, cfg.color);

        // Soft grounding contact shadow beneath stage deck
        const stageW = cfg.stW * ppm;
        const contactG = ctx.createRadialGradient(cx, floorY + 2, 10, cx, floorY + 2, stageW * 0.76);
        contactG.addColorStop(0, 'rgba(0,0,0,0.72)');
        contactG.addColorStop(0.6, 'rgba(0,0,0,0.28)');
        contactG.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = contactG;
        ctx.beginPath();
        ctx.ellipse(cx, floorY + 2, stageW * 0.78, Math.max(18, 0.9 * ppm), 0, 0, Math.PI * 2);
        ctx.fill();

        // Render Stage Rig into Offscreen Buffer for Real-Time Mirrored Floor Reflection
        const bufW = Math.max(1, Math.floor(w));
        const bufH = Math.max(1, Math.floor(floorY));
        if (stageBuf.width !== bufW || stageBuf.height !== bufH) {
          stageBuf.width = bufW;
          stageBuf.height = bufH;
        }
        sctx.clearRect(0, 0, bufW, bufH);
        drawStageRig(sctx, bufW, bufH, ppm, timeSec);

        // 2. Soft Mirror Reflection on Glossy Studio / Ballroom Floor
        if (venue !== 'outdoor') {
          ctx.save();
          ctx.beginPath();
          ctx.rect(0, floorY, w, h - floorY);
          ctx.clip();
          ctx.translate(0, floorY * 2);
          ctx.scale(1, -0.5);
          ctx.globalAlpha = night ? 0.34 : 0.18;
          ctx.drawImage(stageBuf, 0, 0);
          ctx.restore();
        }

        // Stamp Main Stage Rig
        ctx.drawImage(stageBuf, 0, 0);

        // 3. Architectural CAD Dimension Callouts (Electric Cyan)
        const stageTopY = floorY - 0.84 * ppm;
        if (cfg.ledW > 0) {
          const ledW = cfg.ledW * ppm;
          const ledH = cfg.ledH * ppm;
          const ledX = cx - ledW / 2;
          const ledY = stageTopY - ledH - 0.15 * ppm;
          const arrowY = ledY - 18;

          ctx.strokeStyle = 'rgba(34,211,238,0.82)';
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.moveTo(ledX, arrowY);
          ctx.lineTo(ledX + ledW, arrowY);
          ctx.moveTo(ledX, arrowY - 4);
          ctx.lineTo(ledX, arrowY + 4);
          ctx.moveTo(ledX + ledW, arrowY - 4);
          ctx.lineTo(ledX + ledW, arrowY + 4);
          ctx.stroke();

          const label = `${cfg.ledW.toFixed(1)}m × ${cfg.ledH.toFixed(1)}m · P${cfg.pitch}`;
          ctx.font = '600 11px "JetBrains Mono", monospace';
          const tw = ctx.measureText(label).width + 18;
          ctx.fillStyle = 'rgba(7, 15, 24, 0.9)';
          ctx.strokeStyle = 'rgba(34,211,238,0.65)';
          ctx.beginPath();
          ctx.roundRect(cx - tw / 2, arrowY - 11, tw, 22, 11);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#22D3EE';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(label, cx, arrowY);
        }

        // 4. Clean Non-Obstructive Audience Silhouettes Below Stage Deck
        drawClean2DCrowd(ctx, w, h, floorY, cfg.crowd, cfg.color, timeSec);
      };

      const drawTopFloorplan = (w: number, h: number) => {
        const cfg = configRef.current;
        const accent = cfg.color;

        ctx.fillStyle = '#06090F';
        ctx.fillRect(0, 0, w, h);

        const step = 28;
        ctx.strokeStyle = 'rgba(34,211,238,0.055)';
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

        if (soundSpec.stacksPerSide > 0) {
          const throwR = (cfg.sound === 'l' ? 11.5 : cfg.sound === 'm' ? 8.8 : 6.2) * ppm;
          for (const side of [-1, 1]) {
            const ox = cx + side * (stageW / 2 + 0.85 * ppm);
            const oy = stageTopY + stageD * 0.78;
            const arcGrad = ctx.createRadialGradient(ox, oy, 4, ox, oy, throwR);
            arcGrad.addColorStop(0, 'rgba(34, 211, 238, 0.22)');
            arcGrad.addColorStop(0.65, 'rgba(34, 211, 238, 0.06)');
            arcGrad.addColorStop(1, 'rgba(34, 211, 238, 0)');
            ctx.fillStyle = arcGrad;
            ctx.beginPath();
            ctx.moveTo(ox, oy);
            ctx.arc(ox, oy, throwR, Math.PI * 0.22, Math.PI * 0.78);
            ctx.closePath();
            ctx.fill();
          }
        }

        ctx.fillStyle = '#111724';
        ctx.strokeStyle = 'rgba(255,255,255,0.4)';
        ctx.lineWidth = 1.8;
        ctx.fillRect(cx - stageW / 2, stageTopY, stageW, stageD);
        ctx.strokeRect(cx - stageW / 2, stageTopY, stageW, stageD);

        if (cfg.ledW > 0) {
          const ledW = cfg.ledW * ppm;
          const ledThick = Math.max(8, 0.34 * ppm);
          const lx = cx - ledW / 2;
          const ly = stageTopY + 0.35 * ppm;
          ctx.fillStyle = rgba(accent, 0.9);
          ctx.fillRect(lx, ly, ledW, ledThick);
          const panels = Math.round(cfg.ledW / 0.5);
          ctx.strokeStyle = '#06090F';
          ctx.lineWidth = 1;
          for (let i = 1; i < panels; i++) {
            const tx = lx + (i / panels) * ledW;
            ctx.beginPath();
            ctx.moveTo(tx, ly);
            ctx.lineTo(tx, ly + ledThick);
            ctx.stroke();
          }

          ctx.font = '600 10px "JetBrains Mono", monospace';
          ctx.fillStyle = '#22D3EE';
          ctx.textAlign = 'center';
          ctx.fillText(`LED WALL · ${cfg.ledW.toFixed(1)}m × ${cfg.ledH.toFixed(1)}m (${panels} WIDE)`, cx, stageTopY - 12);
        }

        if (cfg.booth !== 'none') {
          const bW = 3.2 * ppm;
          const bD = 1.18 * ppm;
          const by = stageTopY + stageD * 0.44;
          ctx.fillStyle = '#090D15';
          ctx.strokeStyle = cfg.booth === 'pro' ? accent : '#64748B';
          ctx.lineWidth = 1.8;
          ctx.fillRect(cx - bW / 2, by, bW, bD);
          ctx.strokeRect(cx - bW / 2, by, bW, bD);
          ctx.fillStyle = '#CBD5E1';
          ctx.font = '600 8.5px "JetBrains Mono", monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(cfg.booth === 'pro' ? 'PRO DJ' : 'DJ', cx, by + bD / 2);
        }

        const lightSpec = LIGHTING_OPTIONS[cfg.lights];
        if (cfg.extras.includes('truss') || lightSpec.fixtureCount > 0) {
          const trussY = stageTopY + stageD * 0.8;
          ctx.save();
          ctx.setLineDash([6, 4]);
          ctx.strokeStyle = '#94A3B8';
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
              ctx.fillStyle = '#121928';
              ctx.strokeStyle = '#22D3EE';
              ctx.lineWidth = 1.4;
              ctx.fillRect(sx, sy, sw, sd);
              ctx.strokeRect(sx, sy, sw, sd);
            }
          }
        }

        const crowdTop = stageTopY + stageD + 1.4 * ppm;
        const crowdW = Math.min(w - padX * 2, (cfg.stW + 4) * ppm);
        const crowdH = Math.max(48, h - crowdTop - padY * 0.85);
        ctx.strokeStyle = 'rgba(255,255,255,0.12)';
        ctx.setLineDash([4, 4]);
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
              ctx.fillStyle = 'rgba(226,232,240,0.58)';
              ctx.beginPath();
              ctx.arc(dx, dy, 3.1, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        }

        const fohW = 116;
        const fohY = crowdTop + crowdH + 10;
        ctx.fillStyle = '#0D1622';
        ctx.strokeStyle = 'rgba(34,211,238,0.45)';
        ctx.beginPath();
        ctx.roundRect(cx - fohW / 2, fohY, fohW, 20, 6);
        ctx.fill();
        ctx.stroke();
        ctx.font = '600 9.5px "JetBrains Mono", monospace';
        ctx.fillStyle = '#22D3EE';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`FOH · ${cfg.crowd} GUESTS`, cx, fohY + 10);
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

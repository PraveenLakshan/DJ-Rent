import React, { useEffect, useState } from 'react';
import {
  Flame,
  Music2,
  Pause,
  Play,
  Radio,
  Sparkles,
  Users,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import { SOUND_OPTIONS } from '../../data/catalogue';
import { t } from '../../data/translations';
import {
  SfxTriggerId,
  SOUND_TRACKS,
  SoundTrackId,
  stageSoundEngine,
} from '../../engine/soundEngine';
import { Lang, SoundId } from '../../types/configurator';

interface SoundFxPopoverProps {
  lang: Lang;
  soundRig: SoundId;
  playing: boolean;
  track: SoundTrackId;
  volume: number;
  onTogglePlay: () => void;
  onSelectTrack: (track: SoundTrackId) => void;
  onVolumeChange: (v: number) => void;
  onTriggerSfx: (fx: SfxTriggerId) => void;
  onClose: () => void;
}

const RIG_ACOUSTIC_BADGES: Record<SoundId, { en: string; si: string }> = {
  none: { en: 'Muted Rig · Ambient Only', si: 'සවුන්ඩ් නැත' },
  s: { en: '2-Stack PA · Focused Clarity', si: 'ස්ටැක් 2 · පැහැදිලි හඬ' },
  m: { en: '4-Stack Ballroom · Warm Sub +3dB', si: 'ස්ටැක් 4 · බෝල්රූම් බේස්' },
  l: { en: '8-Stack Line Array · Sub +6.8dB · Arena', si: 'ස්ටැක් 8 · ප්‍රසංග බේස්' },
};

const SFX_PADS: Array<{
  id: SfxTriggerId;
  label: { en: string; si: string };
  color: string;
  Icon: React.FC<{ className?: string }>;
}> = [
  { id: 'spark', label: { en: 'Spark Burst', si: 'ස්පාක් FX' }, color: '#D97706', Icon: Flame },
  { id: 'laser', label: { en: 'Laser Sweep', si: 'ලේසර්' }, color: '#059669', Icon: Sparkles },
  { id: 'cheer', label: { en: 'Crowd Roar', si: 'ප්‍රේක්ෂක හඬ' }, color: '#0284C7', Icon: Users },
  { id: 'drop', label: { en: 'Bass Drop', si: 'බේස් ඩ්‍රොප්' }, color: '#E11D48', Icon: Zap },
];

export const SoundFxPopover: React.FC<SoundFxPopoverProps> = ({
  lang,
  soundRig,
  playing,
  track,
  volume,
  onTogglePlay,
  onSelectTrack,
  onVolumeChange,
  onTriggerSfx,
  onClose,
}) => {
  const [levels, setLevels] = useState<number[]>([8, 12, 10, 14, 10, 8, 12, 9]);

  useEffect(() => {
    let raf = 0;
    const tick = () => {
      const frame = stageSoundEngine.sampleTelemetry();
      if (frame.active) {
        const next: number[] = [];
        for (let i = 0; i < 8; i++) {
          const v = frame.bins[i * 3] || 0;
          next.push(Math.max(10, Math.min(100, Math.round((v / 255) * 100))));
        }
        setLevels(next);
      } else {
        setLevels([8, 8, 8, 8, 8, 8, 8, 8]);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <div className="glass-studio w-[min(370px,calc(100vw-2rem))] rounded-2xl p-4">
      {/* Header */}
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl border border-rose-200 bg-rose-50 text-[#E11D48]">
            <Music2 className="h-4 w-4" />
          </span>
          <div>
            <span className="block font-heading text-xs font-extrabold text-[#0B101D]">
              {lang === 'si' ? 'ලයිව් සවුන්ඩ් සහ FX ඩෙක්' : 'Live Concert Sound & FX'}
            </span>
            <span className="tabular-nums-mono block text-[10px] font-semibold text-sky-700">
              {t(RIG_ACOUSTIC_BADGES[soundRig], lang)}
            </span>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg p-1 text-slate-400 transition hover:bg-slate-100 hover:text-[#0B101D]"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Play / Pause + Master Volume Deck */}
      <div className="control-well flex items-center gap-3 rounded-xl p-3">
        <button
          type="button"
          onClick={onTogglePlay}
          className={`flex h-10 w-10 shrink-0 touch-manipulation items-center justify-center rounded-xl transition active:scale-95 ${
            playing
              ? 'cta-crimson text-white'
              : 'bg-[#0B101D] text-white shadow-md hover:bg-slate-800'
          }`}
          aria-label={playing ? 'Pause live audio' : 'Play live audio'}
        >
          {playing ? <Pause className="h-4 w-4" /> : <Play className="ml-0.5 h-4 w-4" />}
        </button>

        <div className="min-w-0 flex-1">
          <div className="mb-1.5 flex items-center justify-between text-[11px]">
            <span className="flex items-center gap-1.5 font-bold text-[#0B101D]">
              {volume === 0 ? (
                <VolumeX className="h-3.5 w-3.5 text-slate-400" />
              ) : (
                <Volume2 className="h-3.5 w-3.5 text-[#E11D48]" />
              )}
              <span>
                {playing
                  ? volume === 0
                    ? 'Muted (0%)'
                    : 'Audio-Reactive 3D Live'
                  : 'Tap Play to Audition'}
              </span>
            </span>
            <span className="tabular-nums-mono text-[10px] font-semibold text-slate-500">
              {Math.round(volume * 100)}%
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={volume}
            onChange={(e) => onVolumeChange(Number(e.target.value))}
            onInput={(e) => onVolumeChange(Number((e.target as HTMLInputElement).value))}
            className="studio-slider touch-manipulation"
            style={{ '--slider-pct': `${volume * 100}%` } as React.CSSProperties}
          />
        </div>

        {/* Real-Time FFT Output Level Meter */}
        <div className="flex h-9 items-end gap-0.5 rounded-lg border border-slate-200 bg-white px-1.5 py-1 shadow-inner">
          {levels.map((lvl, idx) => (
            <span
              key={idx}
              className="w-1 rounded-full transition-[height] duration-75"
              style={{
                height: `${lvl}%`,
                backgroundColor: lvl > 75 ? '#E11D48' : lvl > 45 ? '#D97706' : '#0284C7',
              }}
            />
          ))}
        </div>
      </div>

      {/* Event Soundtrack Mood Selector */}
      <div className="mt-3">
        <span className="mb-1.5 block text-[10px] font-bold uppercase tracking-wider text-slate-400">
          {lang === 'si' ? 'ඉවෙන්ට් සංගීත මෝඩ්' : 'Event Soundtrack Mood'}
        </span>
        <div className="grid grid-cols-2 gap-1.5">
          {SOUND_TRACKS.map((tr) => {
            const active = track === tr.id;
            return (
              <button
                key={tr.id}
                type="button"
                onClick={() => onSelectTrack(tr.id)}
                className={`touch-manipulation rounded-xl px-2.5 py-2 text-left transition active:scale-[0.98] ${
                  active
                    ? 'studio-card-active text-[#0B101D]'
                    : 'studio-card text-slate-700'
                }`}
              >
                <span className="block text-[11px] font-bold text-[#0B101D]">{t(tr.label, lang)}</span>
                <span className="tabular-nums-mono block text-[9.5px] text-slate-500">
                  {tr.tag} · {tr.bpm} BPM
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Interactive Concert SFX Pads */}
      <div className="mt-3">
        <span className="mb-1.5 flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-slate-400">
          <span>{lang === 'si' ? 'සජීවී ස්ටේජ් FX බොත්තම්' : 'Live Stage FX Triggers'}</span>
          <span className="flex items-center gap-1 text-[9.5px] font-semibold text-sky-700">
            <Radio className="h-3 w-3" />
            Audio + 3D Sync
          </span>
        </span>
        <div className="grid grid-cols-2 gap-1.5">
          {SFX_PADS.map(({ id, label, color, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => onTriggerSfx(id)}
              className="studio-card group flex touch-manipulation items-center gap-2 rounded-xl px-3 py-2.5 text-left active:scale-[0.97]"
            >
              <span
                className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg"
                style={{ backgroundColor: `${color}18`, color }}
              >
                <Icon className="h-3.5 w-3.5" />
              </span>
              <span className="text-[11px] font-bold text-[#0B101D]">{t(label, lang)}</span>
            </button>
          ))}
        </div>
      </div>

      <p className="mt-2.5 text-[10px] text-slate-500">
        {lang === 'si'
          ? `දැනට සක්‍රීය: ${SOUND_OPTIONS[soundRig].label.si} EQ ප්‍රොෆයිලය.`
          : `Acoustic profile dynamically matched to ${SOUND_OPTIONS[soundRig].label.en}.`}
      </p>
    </div>
  );
};

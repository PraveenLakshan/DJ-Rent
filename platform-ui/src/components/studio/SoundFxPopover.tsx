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
  { id: 'spark', label: { en: 'Spark Burst', si: 'ස්පාක් FX' }, color: '#E5B96F', Icon: Flame },
  { id: 'laser', label: { en: 'Laser Sweep', si: 'ලේසර්' }, color: '#2EE6A6', Icon: Sparkles },
  { id: 'cheer', label: { en: 'Crowd Roar', si: 'ප්‍රේක්ෂක හඬ' }, color: '#22D3EE', Icon: Users },
  { id: 'drop', label: { en: 'Bass Drop', si: 'බේස් ඩ්‍රොප්' }, color: '#FF3D57', Icon: Zap },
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

  // Live FFT Level Meter inside the Sound FX Deck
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
    <div className="glass-studio w-[min(370px,calc(100vw-2rem))] rounded-2xl border border-[#E5B96F]/30 p-4 shadow-2xl">
      {/* Header */}
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#E5B96F]/15 text-[#E5B96F]">
            <Music2 className="h-4 w-4" />
          </span>
          <div>
            <span className="block font-heading text-xs font-extrabold text-white">
              {lang === 'si' ? 'ලයිව් සවුන්ඩ් සහ FX ඩෙක්' : 'Live Concert Sound & FX'}
            </span>
            <span className="tabular-nums-mono block text-[10px] text-[#22D3EE]">
              {t(RIG_ACOUSTIC_BADGES[soundRig], lang)}
            </span>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Play / Pause + Master Volume Deck */}
      <div className="flex items-center gap-3 rounded-xl border border-white/[0.08] bg-[#07090D] p-3">
        <button
          type="button"
          onClick={onTogglePlay}
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition ${
            playing
              ? 'bg-[#FF3D57] text-white shadow-crimson-glow'
              : 'bg-[#E5B96F] text-[#07090D] shadow-gold-glow hover:brightness-110'
          }`}
          aria-label={playing ? 'Pause live audio' : 'Play live audio'}
        >
          {playing ? <Pause className="h-4 w-4" /> : <Play className="ml-0.5 h-4 w-4" />}
        </button>

        <div className="min-w-0 flex-1">
          <div className="mb-1.5 flex items-center justify-between text-[11px]">
            <span className="flex items-center gap-1.5 font-semibold text-slate-200">
              {volume === 0 ? (
                <VolumeX className="h-3.5 w-3.5 text-slate-500" />
              ) : (
                <Volume2 className="h-3.5 w-3.5 text-[#E5B96F]" />
              )}
              <span>{playing ? 'Audio-Reactive 3D Live' : 'Tap Play to Audition'}</span>
            </span>
            <span className="tabular-nums-mono text-[10px] text-slate-400">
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
            className="studio-slider"
            style={{ '--slider-pct': `${volume * 100}%` } as React.CSSProperties}
          />
        </div>

        {/* Real-Time FFT Output Level Meter */}
        <div className="flex h-9 items-end gap-0.5 rounded-lg border border-white/[0.06] bg-[#0B0F18] px-1.5 py-1">
          {levels.map((lvl, idx) => (
            <span
              key={idx}
              className="w-1 rounded-full transition-[height] duration-75"
              style={{
                height: `${lvl}%`,
                backgroundColor: lvl > 75 ? '#FF3D57' : lvl > 45 ? '#E5B96F' : '#22D3EE',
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
                className={`rounded-xl border px-2.5 py-2 text-left transition ${
                  active
                    ? 'border-[#E5B96F] bg-[#E5B96F]/15 text-white'
                    : 'border-white/[0.07] bg-[#0A0E16] text-slate-300 hover:border-white/20'
                }`}
              >
                <span className="block text-[11px] font-bold">{t(tr.label, lang)}</span>
                <span className="tabular-nums-mono block text-[9.5px] text-slate-400">
                  {tr.tag} · {tr.bpm} BPM
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Interactive Concert SFX Pads (Fire Audio + Synchronized 3D Stage Reaction) */}
      <div className="mt-3">
        <span className="mb-1.5 flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-slate-400">
          <span>{lang === 'si' ? 'සජීවී ස්ටේජ් FX බොත්තම්' : 'Live Stage FX Triggers'}</span>
          <span className="flex items-center gap-1 text-[9.5px] text-[#22D3EE]">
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
              className="group flex items-center gap-2 rounded-xl border border-white/[0.09] bg-[#0A0E16] px-3 py-2.5 text-left transition hover:border-white/25 hover:bg-[#131926] active:scale-[0.97]"
            >
              <span
                className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg"
                style={{ backgroundColor: `${color}22`, color }}
              >
                <Icon className="h-3.5 w-3.5" />
              </span>
              <span className="text-[11px] font-bold text-slate-100">{t(label, lang)}</span>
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

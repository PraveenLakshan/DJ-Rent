import { SoundId } from '../types/configurator';

export type SoundTrackId = 'wedding' | 'corporate' | 'baila' | 'club';
export type SfxTriggerId = 'spark' | 'laser' | 'cheer' | 'drop';

export interface SoundTrackMeta {
  id: SoundTrackId;
  label: { en: string; si: string };
  bpm: number;
  tag: string;
}

export const SOUND_TRACKS: SoundTrackMeta[] = [
  {
    id: 'wedding',
    label: { en: 'Luxury Wedding', si: 'විවාහ සංගීතය' },
    bpm: 106,
    tag: 'Warm Grand Piano',
  },
  {
    id: 'corporate',
    label: { en: 'Gala Lounge', si: 'කෝපරේට් ගාලා' },
    bpm: 118,
    tag: 'Deep House',
  },
  {
    id: 'baila',
    label: { en: 'Colombo Baila', si: 'කොළඹ බයිලා' },
    bpm: 126,
    tag: 'Festival Groove',
  },
  {
    id: 'club',
    label: { en: 'Concert Drop', si: 'ක්ලබ් / කන්සර්ට්' },
    bpm: 128,
    tag: 'Peak EDM',
  },
];

export interface AudioTelemetryFrame {
  active: boolean;
  bass: number;
  mid: number;
  high: number;
  energy: number;
  bins: Uint8Array;
}

/**
 * Mastered Web Audio API Concert Sound & Acoustic Rig Simulator.
 * - Properly unlocks & awaits AudioContext.resume() on user gesture.
 * - Uses a DynamicsCompressorNode master limiter + rich upper harmonics so audio is
 *   clear, punchy, and unmistakable on both laptop speakers and headphones.
 * - Dynamically alters EQ + concert-hall reverb based on selected Sound System (s / m / l).
 */
class StageSoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private lowShelf: BiquadFilterNode | null = null;
  private highShelf: BiquadFilterNode | null = null;
  private reverbGain: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private freqData: Uint8Array<ArrayBuffer> = new Uint8Array(new ArrayBuffer(64));

  private playing = false;
  private track: SoundTrackId = 'baila';
  private soundRig: SoundId = 'm';
  private volume = 0.85;
  private stepIdx = 0;
  private stepTimer: number | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private mobileSessionUnlocked = false;
  private unlockAudioEl: HTMLAudioElement | null = null;

  /**
   * Unlocks iOS/mobile playback audio session so Web Audio plays reliably
   * even on mobile Safari when the hardware silent switch is enabled.
   */
  private unlockMobileAudioSession() {
    if (typeof window === 'undefined') return;
    try {
      const nav = navigator as unknown as { audioSession?: { type: string } };
      if (nav.audioSession && nav.audioSession.type !== 'playback') {
        nav.audioSession.type = 'playback';
      }
    } catch {
      // Ignore unsupported audioSession API
    }

    if (this.mobileSessionUnlocked) return;
    try {
      // 44-byte minimal silent WAV (1 sample, 8kHz mono PCM)
      const silentWav =
        'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';
      if (!this.unlockAudioEl) {
        const audio = document.createElement('audio');
        audio.setAttribute('playsinline', '');
        audio.setAttribute('webkit-playsinline', '');
        audio.preload = 'auto';
        audio.volume = 0.01;
        audio.src = silentWav;
        this.unlockAudioEl = audio;
      }
      const p = this.unlockAudioEl.play();
      if (p && typeof p.then === 'function') {
        p.then(() => {
          this.mobileSessionUnlocked = true;
        }).catch(() => {
          // Non-fatal: Web Audio may still work directly
        });
      } else {
        this.mobileSessionUnlocked = true;
      }
    } catch {
      // Ignore HTMLAudio fallback errors
    }
  }

  private primeContextBuffer(ctx: AudioContext) {
    try {
      const silentBuf = ctx.createBuffer(1, 1, ctx.sampleRate);
      const src = ctx.createBufferSource();
      src.buffer = silentBuf;
      src.connect(ctx.destination);
      src.start(0);
    } catch {
      // Ignore priming errors
    }
  }

  private async ensureReadyContext(): Promise<AudioContext | null> {
    if (typeof window === 'undefined') return null;

    this.unlockMobileAudioSession();

    if (this.ctx && this.ctx.state === 'closed') {
      this.ctx = null;
      this.lowShelf = null;
      this.highShelf = null;
      this.reverbGain = null;
      this.masterGain = null;
      this.analyser = null;
      this.noiseBuffer = null;
    }

    let resumePromise: Promise<void> | null = null;

    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;

      const ctx = new AudioCtx();
      // Trigger resume & silent buffer synchronously inside the user gesture before heavy work
      if (ctx.state !== 'running') {
        resumePromise = ctx.resume().catch(() => {});
      }
      this.primeContextBuffer(ctx);

      const lowShelf = ctx.createBiquadFilter();
      lowShelf.type = 'lowshelf';
      lowShelf.frequency.value = 120;

      const highShelf = ctx.createBiquadFilter();
      highShelf.type = 'highshelf';
      highShelf.frequency.value = 4200;

      // Master bus limiter/compressor for loud, polished, zero-clipping sound
      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -14;
      compressor.knee.value = 18;
      compressor.ratio.value = 6;
      compressor.attack.value = 0.005;
      compressor.release.value = 0.16;

      const masterGain = ctx.createGain();
      masterGain.gain.value = this.volume;

      const analyser = ctx.createAnalyser();
      analyser.fftSize = 128;
      analyser.smoothingTimeConstant = 0.74;
      this.freqData = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));

      lowShelf.connect(highShelf);
      highShelf.connect(compressor);
      compressor.connect(masterGain);
      masterGain.connect(analyser);
      analyser.connect(ctx.destination);

      // Procedural Concert Hall Reverb Impulse (non-fatal if mobile device rejects Convolver)
      let reverbGain: GainNode | null = null;
      try {
        const convolver = ctx.createConvolver();
        convolver.buffer = this.createHallImpulse(ctx, 1.35, 2.5);
        reverbGain = ctx.createGain();
        reverbGain.gain.value = 0.22;
        highShelf.connect(convolver);
        convolver.connect(reverbGain);
        reverbGain.connect(compressor);
      } catch {
        reverbGain = null;
      }

      this.lowShelf = lowShelf;
      this.highShelf = highShelf;
      this.reverbGain = reverbGain;
      this.masterGain = masterGain;
      this.analyser = analyser;
      this.noiseBuffer = this.createNoiseBuffer(ctx, 2.2);
      this.ctx = ctx;
      this.applyRigProfile(this.soundRig);
    } else if (this.ctx.state !== 'running') {
      resumePromise = this.ctx.resume().catch(() => {});
      this.primeContextBuffer(this.ctx);
    }

    if (resumePromise) {
      await resumePromise;
    }

    if (this.ctx && this.ctx.state !== 'running') {
      try {
        await this.ctx.resume();
      } catch {
        return this.ctx;
      }
    }
    return this.ctx;
  }

  private createNoiseBuffer(ctx: AudioContext, durationSec: number): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * durationSec);
    const buf = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buf;
  }

  private createHallImpulse(ctx: AudioContext, durationSec: number, decay: number): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * durationSec);
    const buf = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buf.getChannelData(ch);
      for (let i = 0; i < length; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, decay);
      }
    }
    return buf;
  }

  public applyRigProfile(rig: SoundId) {
    this.soundRig = rig;
    if (!this.ctx || !this.lowShelf || !this.highShelf) return;
    const now = this.ctx.currentTime;
    if (rig === 'none') {
      // Still clearly audible in audition mode, just dry monitor level
      this.lowShelf.gain.setValueAtTime(-3, now);
      this.highShelf.gain.setValueAtTime(-2, now);
      this.reverbGain?.gain.setValueAtTime(0.06, now);
    } else if (rig === 's') {
      this.lowShelf.gain.setValueAtTime(0, now);
      this.highShelf.gain.setValueAtTime(2.0, now);
      this.reverbGain?.gain.setValueAtTime(0.14, now);
    } else if (rig === 'm') {
      this.lowShelf.gain.setValueAtTime(3.8, now);
      this.highShelf.gain.setValueAtTime(2.5, now);
      this.reverbGain?.gain.setValueAtTime(0.24, now);
    } else {
      this.lowShelf.gain.setValueAtTime(7.2, now);
      this.highShelf.gain.setValueAtTime(3.6, now);
      this.reverbGain?.gain.setValueAtTime(0.36, now);
    }
  }

  public setVolume(v: number) {
    this.volume = Math.max(0, Math.min(1, v));
    if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setValueAtTime(this.volume, now);
    }
  }

  public setTrack(track: SoundTrackId) {
    this.track = track;
    if (this.playing) {
      this.restartScheduler();
    }
  }

  public isPlaying(): boolean {
    return this.playing;
  }

  public async start(track?: SoundTrackId): Promise<boolean> {
    if (track) this.track = track;
    const ctx = await this.ensureReadyContext();
    if (!ctx || ctx.state !== 'running') {
      this.stop();
      return false;
    }
    if (this.masterGain) {
      const now = ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setValueAtTime(this.volume, now);
    }
    this.playing = true;
    this.restartScheduler();
    return true;
  }

  public stop() {
    this.playing = false;
    if (this.stepTimer !== null) {
      window.clearInterval(this.stepTimer);
      this.stepTimer = null;
    }
  }

  private restartScheduler() {
    if (this.stepTimer !== null) {
      window.clearInterval(this.stepTimer);
      this.stepTimer = null;
    }
    const meta = SOUND_TRACKS.find((t) => t.id === this.track) ?? SOUND_TRACKS[0];
    const stepMs = (60 / meta.bpm / 4) * 1000;
    this.stepIdx = 0;
    this.triggerStep(0);
    this.stepTimer = window.setInterval(() => {
      if (!this.playing) return;
      this.stepIdx = (this.stepIdx + 1) % 32;
      this.triggerStep(this.stepIdx);
    }, stepMs);
  }

  private triggerStep(step: number) {
    const ctx = this.ctx;
    const dest = this.lowShelf;
    if (!ctx || !dest) return;
    if (ctx.state !== 'running') {
      if (this.playing && ctx.state !== 'closed') {
        ctx.resume().catch(() => {});
      }
      return;
    }
    const now = ctx.currentTime + 0.015;

    if (this.track === 'wedding') {
      // Rich romantic grand-piano/keys arpeggio + warm chord bed + soft punchy kick
      if (step % 4 === 0) this.playPunchKick(ctx, dest, now, 0.55, 130, 52, 0.22);
      if (step % 8 === 4) this.playClap(ctx, dest, now, 0.16);
      if (step % 2 === 1) this.playHiHat(ctx, dest, now, 0.08, 0.045);
      if (step % 16 === 0) {
        const chord = step === 0 ? [220, 277.18, 329.63, 415.3] : [174.61, 220, 261.63, 329.63];
        this.playRichChords(ctx, dest, now, chord, 1.85, 0.24);
      }
      const arp = [440, 554.37, 659.25, 830.61, 659.25, 554.37, 493.88, 659.25];
      if (step % 2 === 0) {
        this.playBellKey(ctx, dest, now, arp[(step / 2) % arp.length], 0.22, 0.34);
      }
      const bass = [110, 110, 110, 110, 87.31, 87.31, 98, 98];
      if (step % 4 === 0) {
        this.playHarmonicBass(ctx, dest, now, bass[Math.floor(step / 4) % bass.length], 0.32, 0.36);
      }
    } else if (this.track === 'corporate') {
      // Sleek modern Deep-House Gala Groove
      if (step % 4 === 0) this.playPunchKick(ctx, dest, now, 0.72, 145, 52, 0.21);
      if (step % 4 === 2) this.playHiHat(ctx, dest, now, 0.16, 0.07);
      if (step % 8 === 4) this.playClap(ctx, dest, now, 0.28);
      const bassNotes = [130.81, 130.81, 146.83, 164.81, 110.0, 110.0, 123.47, 146.83];
      if (step % 4 === 0 || step % 4 === 3) {
        this.playHarmonicBass(ctx, dest, now, bassNotes[Math.floor(step / 4) % bassNotes.length], 0.38, 0.24);
      }
      if (step % 16 === 0 || step % 16 === 6 || step % 16 === 12) {
        const chord = step < 16 ? [261.63, 311.13, 392.0, 466.16] : [220, 261.63, 329.63, 392.0];
        this.playRichChords(ctx, dest, now, chord, 0.65, 0.24);
      }
    } else if (this.track === 'baila') {
      // Energetic Colombo Baila / Festival Groove — super catchy & rhythmic!
      if (step % 4 === 0) this.playPunchKick(ctx, dest, now, 0.85, 155, 55, 0.19);
      if (step % 4 === 2 || step % 4 === 3) this.playHiHat(ctx, dest, now, step % 4 === 2 ? 0.18 : 0.1, 0.055);
      if (step % 8 === 4 || step % 16 === 14) this.playClap(ctx, dest, now, 0.35);
      const bailaBass = [146.83, 146.83, 220.0, 196.0, 164.81, 164.81, 220.0, 196.0];
      if (step % 2 === 0) {
        this.playHarmonicBass(ctx, dest, now, bailaBass[Math.floor(step / 4) % bailaBass.length], 0.4, 0.16);
      }
      const melody = [
        587.33, 0, 659.25, 739.99, 880, 0, 739.99, 659.25, 587.33, 0, 493.88, 587.33, 659.25, 0, 587.33, 440,
      ];
      const mNote = melody[step % melody.length];
      if (mNote > 0) {
        this.playBellKey(ctx, dest, now, mNote, 0.26, 0.19);
      }
    } else {
      // Peak Concert / Festival EDM Drop
      if (step % 4 === 0) this.playPunchKick(ctx, dest, now, 0.92, 168, 46, 0.23);
      if (step % 4 === 2) this.playHiHat(ctx, dest, now, 0.2, 0.085);
      if (step % 8 === 4) this.playClap(ctx, dest, now, 0.4);
      const subNotes = [110.0, 110.0, 110.0, 130.81, 98.0, 98.0, 123.47, 130.81];
      if (step % 2 === 1) {
        this.playHarmonicBass(ctx, dest, now, subNotes[Math.floor(step / 4) % subNotes.length], 0.46, 0.18);
      }
      if (step % 8 === 0 || step % 8 === 3 || step % 8 === 6) {
        const lead = step < 16 ? [440, 523.25, 659.25] : [392, 493.88, 587.33];
        this.playLeadStab(ctx, dest, now, lead, 0.24, 0.24);
      }
    }
  }

  /** Punchy club kick with upper-mid click transient so it cuts through laptop speakers */
  private playPunchKick(
    ctx: AudioContext,
    dest: AudioNode,
    time: number,
    vol: number,
    startHz: number,
    endHz: number,
    dur: number,
  ) {
    // Sub body
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(startHz, time);
    osc.frequency.exponentialRampToValueAtTime(endHz, time + 0.075);
    g.gain.setValueAtTime(vol, time);
    g.gain.exponentialRampToValueAtTime(0.001, time + dur);
    osc.connect(g);
    g.connect(dest);
    osc.start(time);
    osc.stop(time + dur + 0.02);

    // Audible beater click transient (cuts through laptop speakers)
    const click = ctx.createOscillator();
    const cg = ctx.createGain();
    click.type = 'triangle';
    click.frequency.setValueAtTime(640, time);
    click.frequency.exponentialRampToValueAtTime(140, time + 0.025);
    cg.gain.setValueAtTime(vol * 0.42, time);
    cg.gain.exponentialRampToValueAtTime(0.001, time + 0.03);
    click.connect(cg);
    cg.connect(dest);
    click.start(time);
    click.stop(time + 0.035);
  }

  /** Harmonic bass with warm mid-range overtones audible on any speaker */
  private playHarmonicBass(ctx: AudioContext, dest: AudioNode, time: number, freq: number, vol: number, dur: number) {
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, time);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(920, time);
    filter.frequency.exponentialRampToValueAtTime(240, time + dur);
    g.gain.setValueAtTime(vol, time);
    g.gain.exponentialRampToValueAtTime(0.001, time + dur);
    osc.connect(filter);
    filter.connect(g);
    g.connect(dest);
    osc.start(time);
    osc.stop(time + dur + 0.02);
  }

  private playRichChords(ctx: AudioContext, dest: AudioNode, time: number, freqs: number[], dur: number, vol: number) {
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2400, time);
    filter.frequency.exponentialRampToValueAtTime(1100, time + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, time);
    g.gain.linearRampToValueAtTime(vol / freqs.length, time + 0.08);
    g.gain.exponentialRampToValueAtTime(0.001, time + dur);
    filter.connect(g);
    g.connect(dest);
    for (const f of freqs) {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, time);
      osc.connect(filter);
      osc.start(time);
      osc.stop(time + dur + 0.04);
    }
  }

  private playBellKey(ctx: AudioContext, dest: AudioNode, time: number, freq: number, vol: number, dur: number) {
    const osc = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc2.type = 'sine';
    osc.frequency.setValueAtTime(freq, time);
    osc2.frequency.setValueAtTime(freq * 2, time);
    g.gain.setValueAtTime(vol, time);
    g.gain.exponentialRampToValueAtTime(0.001, time + dur);
    osc.connect(g);
    osc2.connect(g);
    g.connect(dest);
    osc.start(time);
    osc2.start(time);
    osc.stop(time + dur + 0.02);
    osc2.stop(time + dur + 0.02);
  }

  private playLeadStab(ctx: AudioContext, dest: AudioNode, time: number, freqs: number[], dur: number, vol: number) {
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(3400, time);
    filter.frequency.exponentialRampToValueAtTime(700, time + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol / freqs.length, time);
    g.gain.exponentialRampToValueAtTime(0.001, time + dur);
    filter.connect(g);
    g.connect(dest);
    for (const f of freqs) {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, time);
      osc.connect(filter);
      osc.start(time);
      osc.stop(time + dur + 0.03);
    }
  }

  private playHiHat(ctx: AudioContext, dest: AudioNode, time: number, vol: number, dur: number) {
    if (!this.noiseBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 6200;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, time);
    g.gain.exponentialRampToValueAtTime(0.001, time + dur);
    src.connect(hp);
    hp.connect(g);
    g.connect(dest);
    src.start(time);
    src.stop(time + dur + 0.02);
  }

  private playClap(ctx: AudioContext, dest: AudioNode, time: number, vol: number) {
    if (!this.noiseBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1550;
    bp.Q.value = 1.2;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, time);
    g.gain.exponentialRampToValueAtTime(0.001, time + 0.16);
    src.connect(bp);
    bp.connect(g);
    g.connect(dest);
    src.start(time);
    src.stop(time + 0.18);
  }

  /** Trigger interactive live concert SFX pads (awaits AudioContext resume cleanly!) */
  public async triggerSfx(id: SfxTriggerId): Promise<void> {
    const ctx = await this.ensureReadyContext();
    const dest = this.lowShelf;
    if (!ctx || !dest || ctx.state !== 'running') return;
    const now = ctx.currentTime + 0.01;

    if (id === 'spark') {
      if (!this.noiseBuffer) return;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(2800, now);
      bp.frequency.exponentialRampToValueAtTime(6800, now + 0.7);
      bp.Q.value = 0.85;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.02, now);
      g.gain.linearRampToValueAtTime(0.55, now + 0.1);
      g.gain.exponentialRampToValueAtTime(0.001, now + 1.45);
      src.connect(bp);
      bp.connect(g);
      g.connect(dest);
      src.start(now);
      src.stop(now + 1.5);
    } else if (id === 'laser') {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(1950, now);
      osc.frequency.exponentialRampToValueAtTime(220, now + 0.55);
      const filt = ctx.createBiquadFilter();
      filt.type = 'bandpass';
      filt.frequency.setValueAtTime(1600, now);
      filt.frequency.exponentialRampToValueAtTime(420, now + 0.55);
      filt.Q.value = 3.5;
      g.gain.setValueAtTime(0.52, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.58);
      osc.connect(filt);
      filt.connect(g);
      g.connect(dest);
      osc.start(now);
      osc.stop(now + 0.62);
    } else if (id === 'cheer') {
      if (!this.noiseBuffer) return;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1050, now);
      bp.frequency.linearRampToValueAtTime(1750, now + 0.7);
      bp.Q.value = 0.7;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.02, now);
      g.gain.linearRampToValueAtTime(0.52, now + 0.35);
      g.gain.exponentialRampToValueAtTime(0.001, now + 1.9);
      src.connect(bp);
      bp.connect(g);
      g.connect(dest);
      src.start(now);
      src.stop(now + 1.95);
    } else {
      // Festival Sub-Bass Impact + Punch Harmonic Sweep
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(190, now);
      osc.frequency.exponentialRampToValueAtTime(44, now + 1.15);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(950, now);
      lp.frequency.exponentialRampToValueAtTime(120, now + 1.15);
      g.gain.setValueAtTime(0.85, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 1.35);
      osc.connect(lp);
      lp.connect(g);
      g.connect(dest);
      osc.start(now);
      osc.stop(now + 1.4);
    }
  }

  public sampleTelemetry(): AudioTelemetryFrame {
    if (!this.analyser || !this.ctx || this.ctx.state !== 'running') {
      return { active: false, bass: 0, mid: 0, high: 0, energy: 0, bins: this.freqData };
    }
    this.analyser.getByteFrequencyData(this.freqData);

    let bassSum = 0;
    let midSum = 0;
    let highSum = 0;
    const len = this.freqData.length;
    for (let i = 0; i < len; i++) {
      const v = this.freqData[i] / 255;
      if (i < 6) bassSum += v;
      else if (i < 22) midSum += v;
      else highSum += v;
    }

    const bass = bassSum / 6;
    const mid = midSum / 16;
    const high = highSum / Math.max(1, len - 22);
    const energy = bass * 0.52 + mid * 0.32 + high * 0.16;

    return {
      active: this.playing || energy > 0.025,
      bass,
      mid,
      high,
      energy,
      bins: this.freqData,
    };
  }
}

export const stageSoundEngine = new StageSoundEngine();

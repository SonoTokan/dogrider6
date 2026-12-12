import type { SettingsState, WeaponClass } from './types';
import { funnyVoice } from './voice';

class GameAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private volumeConfig = { master: 0.72, sfx: 0.85, ambient: 0.45 };

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.sfxGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);
      this.applyVolumes();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public syncSettings(settings: SettingsState): void {
    this.volumeConfig = {
      master: settings.masterVolume,
      sfx: settings.sfxVolume,
      ambient: settings.ambientVolume,
    };
    this.applyVolumes();
  }

  private applyVolumes(): void {
    if (this.masterGain) {
      this.masterGain.gain.value = Math.max(0, Math.min(1, this.volumeConfig.master));
    }
    if (this.sfxGain) {
      this.sfxGain.gain.value = Math.max(0, Math.min(1, this.volumeConfig.sfx));
    }
  }

  public playGunshot(weaponClass: WeaponClass, highTier = false): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;

    // White noise crack
    const dur = weaponClass === 'rifle' ? 0.22 : weaponClass === 'smg' ? 0.08 : 0.13;
    const bufferSize = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.28));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value =
      weaponClass === 'rifle' ? 750 : weaponClass === 'smg' ? 1450 : 1100;
    filter.Q.value = weaponClass === 'rifle' ? 0.7 : 1.2;

    const gain = ctx.createGain();
    const peak = weaponClass === 'rifle' ? 0.45 : weaponClass === 'smg' ? 0.22 : 0.32;
    gain.gain.setValueAtTime(peak, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    noise.start(now);

    // Low punch oscillator
    const osc = ctx.createOscillator();
    osc.type = highTier ? 'sawtooth' : 'triangle';
    const startFreq = weaponClass === 'rifle' ? 165 : weaponClass === 'smg' ? 230 : 195;
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + dur * 0.8);

    const oscGain = ctx.createGain();
    oscGain.gain.setValueAtTime(peak * 0.7, now);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + dur * 0.85);
    osc.connect(oscGain);
    oscGain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + dur);
  }

  public playReload(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    [0, 0.14].forEach((offset, idx) => {
      const osc = ctx.createOscillator();
      osc.type = 'square';
      osc.frequency.setValueAtTime(idx === 0 ? 520 : 780, now + offset);
      osc.frequency.exponentialRampToValueAtTime(240, now + offset + 0.05);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.12, now + offset);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.06);
      osc.connect(g);
      g.connect(this.sfxGain!);
      osc.start(now + offset);
      osc.stop(now + offset + 0.07);
    });
  }

  public playBikeBell(tone: 'classic' | 'brass' | 'airhorn' | 'postal' = 'postal'): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;

    if (tone === 'airhorn') {
      [340, 428].forEach((freq) => {
        const osc = ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, now);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.16, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
        osc.connect(g);
        g.connect(this.sfxGain!);
        osc.start(now);
        osc.stop(now + 0.36);
      });
      return;
    }

    const baseFreq = tone === 'brass' ? 1480 : tone === 'classic' ? 1850 : 1620;
    [0, 0.12].forEach((offset) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(baseFreq, now + offset);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.22, now + offset);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.28);
      osc.connect(g);
      g.connect(this.sfxGain!);
      osc.start(now + offset);
      osc.stop(now + offset + 0.3);
    });
  }

  public playBonePickup(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    [660, 990].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.055);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.16, now + i * 0.055);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.055 + 0.14);
      osc.connect(g);
      g.connect(this.sfxGain!);
      osc.start(now + i * 0.055);
      osc.stop(now + i * 0.055 + 0.15);
    });
  }

  public playMailDelivery(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.05);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.14, now + i * 0.05);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.05 + 0.16);
      osc.connect(g);
      g.connect(this.sfxGain!);
      osc.start(now + i * 0.05);
      osc.stop(now + i * 0.05 + 0.18);
    });
  }

  public playDogBark(pitchMult = 1.0): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(290 * pitchMult, now);
    osc.frequency.exponentialRampToValueAtTime(140 * pitchMult, now + 0.12);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 950;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(filter);
    filter.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  public playJump(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(170, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.14);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.16, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  public playCrash(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const dur = 0.25;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      ch[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.35));
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filt = ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.value = 460;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.36, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(filt);
    filt.connect(g);
    g.connect(this.sfxGain);
    src.start(now);
  }

  public playHitMarker(bleed = false): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = bleed ? 'sawtooth' : 'triangle';
    osc.frequency.setValueAtTime(bleed ? 980 : 1220, now);
    osc.frequency.exponentialRampToValueAtTime(bleed ? 310 : 620, now + 0.08);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  public playInvasionAlarm(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    [0, 0.24].forEach((offset) => {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(440, now + offset);
      osc.frequency.linearRampToValueAtTime(620, now + offset + 0.18);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.18, now + offset);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.22);
      osc.connect(g);
      g.connect(this.sfxGain!);
      osc.start(now + offset);
      osc.stop(now + offset + 0.23);
    });
  }

  public playThunder(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const dur = 1.1;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      ch[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.45));
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filt = ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.value = 180;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.35 * this.volumeConfig.ambient, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(filt);
    filt.connect(g);
    g.connect(this.sfxGain);
    src.start(now);
  }

  private lastVoiceScreamAt = 0;

  public playExplosion(scale: 'normal' | 'large' = 'normal'): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const isLarge = scale === 'large';
    const dur = isLarge ? 1.25 : 0.68;

    // 1. Sub-bass shockwave boom
    const sub = ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(isLarge ? 105 : 135, now);
    sub.frequency.exponentialRampToValueAtTime(isLarge ? 18 : 28, now + (isLarge ? 0.72 : 0.4));
    const subGain = ctx.createGain();
    subGain.gain.setValueAtTime(isLarge ? 0.95 : 0.56, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + dur * 0.8);
    sub.connect(subGain);
    subGain.connect(this.sfxGain);
    sub.start(now);
    sub.stop(now + dur * 0.85);

    // 2. Fiery roaring noise blast
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const env = Math.exp(-i / (len * (isLarge ? 0.42 : 0.3)));
      const crackle = Math.random() > 0.96 ? 1.6 : 1.0;
      ch[i] = (Math.random() * 2 - 1) * env * crackle;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buf;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(isLarge ? 1850 : 1250, now);
    filter.frequency.exponentialRampToValueAtTime(isLarge ? 130 : 210, now + dur);

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(isLarge ? 0.92 : 0.52, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(this.sfxGain);
    noise.start(now);

    // 3. Extra metallic crunch layer for large vehicles
    if (isLarge) {
      const crunch = ctx.createOscillator();
      crunch.type = 'sawtooth';
      crunch.frequency.setValueAtTime(240, now);
      crunch.frequency.exponentialRampToValueAtTime(42, now + 0.48);
      const cFilter = ctx.createBiquadFilter();
      cFilter.type = 'bandpass';
      cFilter.frequency.value = 520;
      cFilter.Q.value = 1.6;
      const cGain = ctx.createGain();
      cGain.gain.setValueAtTime(0.45, now);
      cGain.gain.exponentialRampToValueAtTime(0.001, now + 0.52);
      crunch.connect(cFilter);
      cFilter.connect(cGain);
      cGain.connect(this.sfxGain);
      crunch.start(now);
      crunch.stop(now + 0.55);
    }
  }

  public playDeathScream(
    intensity: 'normal' | 'gunshot' | 'explosion' | 'mega_explosion' = 'normal',
    isAlly = false
  ): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;

    // Volume, duration, and intensity scale dramatically with explosion size!
    const cfg =
      intensity === 'mega_explosion'
        ? { gain: 1.48, dur: 1.38, startFreq: 560, peakFreq: 1080, endFreq: 210, vibRate: 17, vibDepth: 48 }
        : intensity === 'explosion'
          ? { gain: 0.96, dur: 1.02, startFreq: 490, peakFreq: 860, endFreq: 225, vibRate: 14, vibDepth: 34 }
          : intensity === 'gunshot'
            ? { gain: 0.68, dur: 0.82, startFreq: 450, peakFreq: 740, endFreq: 215, vibRate: 13, vibDepth: 26 }
            : { gain: 0.48, dur: 0.66, startFreq: 390, peakFreq: 640, endFreq: 205, vibRate: 11, vibDepth: 20 };

    const pitchShift = isAlly ? 1.12 + (Math.random() - 0.5) * 0.08 : 1.0;

    // Compressor prevents harsh digital clipping while keeping mega_explosion noticeably the loudest
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -8;
    comp.knee.value = 12;
    comp.ratio.value = 6;
    comp.connect(this.sfxGain);

    // Dual vocal cord oscillators
    const osc1 = ctx.createOscillator();
    osc1.type = 'sawtooth';
    const osc2 = ctx.createOscillator();
    osc2.type = 'triangle';

    const f0 = cfg.startFreq * pitchShift;
    const fPeak = cfg.peakFreq * pitchShift;
    const fEnd = cfg.endFreq * pitchShift;

    // Classic comedic "Ai-you-wei — AAAAAH!!" pitch contour
    osc1.frequency.setValueAtTime(f0, now);
    osc1.frequency.linearRampToValueAtTime(fPeak, now + cfg.dur * 0.16);
    osc1.frequency.linearRampToValueAtTime(fPeak * 0.88, now + cfg.dur * 0.45);
    osc1.frequency.exponentialRampToValueAtTime(fEnd, now + cfg.dur);

    osc2.frequency.setValueAtTime(f0 * 1.5, now);
    osc2.frequency.linearRampToValueAtTime(fPeak * 1.48, now + cfg.dur * 0.16);
    osc2.frequency.exponentialRampToValueAtTime(fEnd * 1.35, now + cfg.dur);

    // Shaky panic vibrato
    const lfo = ctx.createOscillator();
    lfo.frequency.value = cfg.vibRate;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = cfg.vibDepth;
    lfo.connect(lfoGain);
    lfoGain.connect(osc1.frequency);
    lfoGain.connect(osc2.frequency);

    // Human/hound vocal formant filter ("Ah-Ouu-Wei!")
    const formant = ctx.createBiquadFilter();
    formant.type = 'bandpass';
    formant.frequency.setValueAtTime(920, now);
    formant.frequency.linearRampToValueAtTime(1650, now + cfg.dur * 0.22);
    formant.frequency.exponentialRampToValueAtTime(620, now + cfg.dur);
    formant.Q.value = intensity === 'mega_explosion' ? 1.8 : 2.5;

    const voiceGain = ctx.createGain();
    voiceGain.gain.setValueAtTime(0.01, now);
    voiceGain.gain.linearRampToValueAtTime(cfg.gain, now + 0.045);
    voiceGain.gain.setValueAtTime(cfg.gain * 0.92, now + cfg.dur * 0.48);
    voiceGain.gain.exponentialRampToValueAtTime(0.001, now + cfg.dur);

    osc1.connect(formant);
    osc2.connect(formant);
    formant.connect(voiceGain);
    voiceGain.connect(comp);

    osc1.start(now);
    osc2.start(now);
    lfo.start(now);
    osc1.stop(now + cfg.dur + 0.04);
    osc2.stop(now + cfg.dur + 0.04);
    lfo.stop(now + cfg.dur + 0.04);

    // Extra harmonic shriek layer for large vehicle mega-explosion scream!
    if (intensity === 'mega_explosion') {
      const shriek = ctx.createOscillator();
      shriek.type = 'sawtooth';
      shriek.frequency.setValueAtTime(fPeak * 1.25, now + 0.04);
      shriek.frequency.exponentialRampToValueAtTime(fEnd * 1.8, now + cfg.dur);
      const sGain = ctx.createGain();
      sGain.gain.setValueAtTime(0.55, now + 0.04);
      sGain.gain.exponentialRampToValueAtTime(0.001, now + cfg.dur);
      shriek.connect(sGain);
      sGain.connect(comp);
      shriek.start(now + 0.04);
      shriek.stop(now + cfg.dur + 0.04);
    }

    // Optional comedic Chinese voice shout via Web Speech API
    this.speakComicScream(intensity, isAlly);
  }

  private speakComicScream(
    intensity: 'normal' | 'gunshot' | 'explosion' | 'mega_explosion',
    isAlly: boolean
  ): void {
    const nowMs = Date.now();
    const isPriority = intensity === 'mega_explosion' || !isAlly;
    if (!isPriority && nowMs - this.lastVoiceScreamAt < 1100) return;
    this.lastVoiceScreamAt = nowMs;
    funnyVoice.speakScream(intensity, isAlly);
  }
}

export const audioEngine = new GameAudioEngine();

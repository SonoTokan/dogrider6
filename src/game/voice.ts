import type { SettingsState } from './types';

export type VoiceTone =
  | 'axis_villain'
  | 'postal_huang'
  | 'announcer'
  | 'panic'
  | 'victory'
  | 'achievement'
  | 'scream_normal'
  | 'scream_mega';

export interface VoiceSubtitleEvent {
  id: string;
  speaker: string;
  line: string;
  tone: VoiceTone;
  durationMs: number;
}

type SubtitleListener = (evt: VoiceSubtitleEvent) => void;

class FunnyVoiceEngine {
  private enabled = true;
  private volume = 0.92;
  private masterVolume = 0.72;
  private ctx: AudioContext | null = null;
  private cooldowns = new Map<string, number>();
  private listeners = new Set<SubtitleListener>();
  private cachedChineseVoice: SpeechSynthesisVoice | null = null;
  private voicesLoaded = false;

  // Real TTS WAV audio cache & playback state (works reliably inside all browsers & iframes!)
  private bufferCache = new Map<string, AudioBuffer>();
  private rawCache = new Map<string, ArrayBuffer>();
  private inflightFetches = new Map<string, Promise<ArrayBuffer | null>>();
  private currentSource: AudioBufferSourceNode | null = null;
  private currentGain: GainNode | null = null;
  private isPlayingAudio = false;
  private speechSeq = 0;
  private activeUtterance: SpeechSynthesisUtterance | null = null;
  private fallbackTimer: number | null = null;
  private prewarmed = false;
  private serverTtsDisabledUntil = 0;

  constructor() {
    if (typeof window !== 'undefined') {
      // Load OS speechSynthesis voices as backup
      if ('speechSynthesis' in window) {
        const loadVoices = () => {
          const list = window.speechSynthesis.getVoices();
          if (list.length > 0) {
            this.voicesLoaded = true;
            this.cachedChineseVoice =
              list.find((v) => /zh[-_]?CN/i.test(v.lang) && /Microsoft|Google|Tingting|Meijia|Sinji|Xiaoxiao/i.test(v.name)) ||
              list.find((v) => /zh[-_]?CN/i.test(v.lang)) ||
              list.find((v) => /^zh/i.test(v.lang)) ||
              null;
          }
        };
        loadVoices();
        window.speechSynthesis.addEventListener?.('voiceschanged', loadVoices);
      }

      // Unlock Web Audio Context on the very first user click / keypress / touch
      const unlockAudio = () => {
        const ctx = this.ensureAudioCtx();
        if (ctx && ctx.state === 'suspended') {
          void ctx.resume();
        }
        this.prewarmed = true;
      };
      window.addEventListener('pointerdown', unlockAudio, { passive: true });
      window.addEventListener('keydown', unlockAudio, { passive: true });
      window.addEventListener('touchstart', unlockAudio, { passive: true });
    }
  }

  public syncSettings(settings: SettingsState): void {
    this.enabled = settings.funnyVoiceEnabled ?? true;
    this.volume = typeof settings.voiceVolume === 'number' ? settings.voiceVolume : 0.92;
    this.masterVolume = typeof settings.masterVolume === 'number' ? settings.masterVolume : 0.72;
    if (this.currentGain) {
      this.currentGain.gain.value = Math.max(0, Math.min(1.35, this.volume * this.masterVolume * 1.15));
    }
    if (!this.enabled) {
      this.stopCurrentPlayback();
    }
  }

  private stopCurrentPlayback(): void {
    if (this.fallbackTimer !== null) {
      window.clearTimeout(this.fallbackTimer);
      this.fallbackTimer = null;
    }
    if (this.currentSource) {
      try {
        this.currentSource.onended = null;
        this.currentSource.stop();
        this.currentSource.disconnect();
      } catch {
        // Ignore already-stopped source
      }
      this.currentSource = null;
      this.currentGain = null;
    }
    this.isPlayingAudio = false;
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore
      }
    }
    this.activeUtterance = null;
  }

  public subscribeSubtitle(fn: SubtitleListener): () => void {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  }

  private emitSubtitle(speaker: string, line: string, tone: VoiceTone, durationMs = 3400): void {
    const evt: VoiceSubtitleEvent = {
      id: `v_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      speaker,
      line,
      tone,
      durationMs,
    };
    for (const fn of this.listeners) {
      fn(evt);
    }
  }

  private ensureAudioCtx(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private playCartoonSting(tone: VoiceTone): void {
    const ctx = this.ensureAudioCtx();
    if (!ctx) return;
    const gainScale = Math.max(0.05, Math.min(1, this.volume * this.masterVolume));
    const now = ctx.currentTime;

    const playNote = (
      freqStart: number,
      freqEnd: number,
      offset: number,
      dur: number,
      type: OscillatorType,
      vol: number
    ) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freqStart, now + offset);
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + offset + dur);
      g.gain.setValueAtTime(vol * gainScale, now + offset);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + dur);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + dur + 0.02);
    };

    if (tone === 'axis_villain') {
      playNote(293.66, 311.13, 0, 0.11, 'sawtooth', 0.14);
      playNote(369.99, 392.0, 0.12, 0.11, 'sawtooth', 0.15);
      playNote(440.0, 587.33, 0.24, 0.24, 'sawtooth', 0.17);
    } else if (tone === 'achievement') {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
        playNote(f, f * 1.01, idx * 0.06, 0.2, 'triangle', 0.14);
      });
    } else if (tone === 'victory') {
      [440, 554.37, 659.25, 880].forEach((f, idx) => {
        playNote(f, f * 1.02, idx * 0.075, 0.22, 'sine', 0.15);
      });
    } else if (tone === 'panic') {
      playNote(480, 390, 0, 0.14, 'sawtooth', 0.11);
      playNote(370, 290, 0.15, 0.14, 'sawtooth', 0.11);
      playNote(275, 165, 0.31, 0.28, 'sawtooth', 0.13);
    } else if (tone === 'postal_huang') {
      playNote(240, 520, 0, 0.1, 'sine', 0.13);
      playNote(520, 390, 0.11, 0.1, 'triangle', 0.11);
    } else if (tone === 'scream_normal' || tone === 'scream_mega') {
      // Scream SFX already played by GameAudioEngine; keep voice clear without extra sting
      return;
    } else {
      playNote(392, 523.25, 0, 0.11, 'triangle', 0.12);
    }
  }

  private async fetchTtsAudio(line: string, tone: VoiceTone): Promise<ArrayBuffer | null> {
    if (Date.now() < this.serverTtsDisabledUntil) return null;
    const key = `${tone}|${line}`;
    const existingRaw = this.rawCache.get(key);
    if (existingRaw) return existingRaw;

    const inflight = this.inflightFetches.get(key);
    if (inflight) return inflight;

    const task = (async (): Promise<ArrayBuffer | null> => {
      try {
        const res = await fetch('/api/tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: line, tone }),
        });
        if (!res.ok) {
          if (res.status === 429) {
            // Free-tier TTS quota reached; switch cleanly to local browser voice for 30 minutes
            this.serverTtsDisabledUntil = Date.now() + 30 * 60_000;
          } else if (res.status === 503 || res.status === 502) {
            this.serverTtsDisabledUntil = Date.now() + 5 * 60_000;
          }
          return null;
        }
        const buf = await res.arrayBuffer();
        if (buf.byteLength <= 44) return null;
        if (this.rawCache.size > 90) {
          const first = this.rawCache.keys().next().value;
          if (first) {
            this.rawCache.delete(first);
            this.bufferCache.delete(first);
          }
        }
        this.rawCache.set(key, buf);
        return buf;
      } catch {
        return null;
      }
    })();

    this.inflightFetches.set(key, task);
    try {
      return await task;
    } finally {
      this.inflightFetches.delete(key);
    }
  }

  private async playAudioBuffer(
    rawWav: ArrayBuffer,
    cacheKey: string,
    tone: VoiceTone,
    seq: number,
    volumeBoost = 1.0
  ): Promise<boolean> {
    const ctx = this.ensureAudioCtx();
    if (!ctx) return false;
    if (ctx.state === 'suspended') {
      try {
        await ctx.resume();
      } catch {
        // Continue and attempt playback anyway
      }
    }

    let decoded = this.bufferCache.get(cacheKey);
    if (!decoded) {
      try {
        // Clone ArrayBuffer because decodeAudioData detaches the buffer
        decoded = await ctx.decodeAudioData(rawWav.slice(0));
        this.bufferCache.set(cacheKey, decoded);
      } catch {
        return false;
      }
    }

    // If a newer priority line superseded this one while fetching/decoding, abort
    if (seq !== this.speechSeq || !this.enabled) return true;

    this.stopCurrentPlayback();

    const source = ctx.createBufferSource();
    source.buffer = decoded;

    // Subtle playful cartoon delivery speed tweaks
    if (tone === 'postal_huang') source.playbackRate.value = 1.08;
    else if (tone === 'axis_villain') source.playbackRate.value = 0.98;
    else if (tone === 'panic') source.playbackRate.value = 1.12;
    else if (tone === 'scream_mega') source.playbackRate.value = 1.08;
    else if (tone === 'scream_normal') source.playbackRate.value = 1.06;
    else source.playbackRate.value = 1.04;

    const gain = ctx.createGain();
    const targetVol = Math.max(0.15, Math.min(1.6, this.volume * this.masterVolume * 1.2 * volumeBoost));
    gain.gain.value = targetVol;

    // Gentle limiter so loud screams stay punchy without clipping
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -6;
    comp.ratio.value = 4;

    source.connect(gain);
    gain.connect(comp);
    comp.connect(ctx.destination);

    this.currentSource = source;
    this.currentGain = gain;
    this.isPlayingAudio = true;

    source.onended = () => {
      if (this.currentSource === source) {
        this.currentSource = null;
        this.currentGain = null;
        this.isPlayingAudio = false;
      }
    };

    try {
      source.start(0);
      return true;
    } catch {
      this.isPlayingAudio = false;
      return false;
    }
  }

  private speakViaBrowserFallback(line: string, tone: VoiceTone, interrupt: boolean, volumeBoost = 1.0): void {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      const synth = window.speechSynthesis;
      const hadActive = synth.speaking || synth.pending;

      const queueUtterance = () => {
        if (!this.enabled) return;
        if (!this.voicesLoaded) {
          const list = synth.getVoices();
          if (list.length > 0) {
            this.voicesLoaded = true;
            this.cachedChineseVoice =
              list.find((v) => /zh[-_]?CN/i.test(v.lang)) ||
              list.find((v) => /^zh/i.test(v.lang)) ||
              null;
          }
        }

        const utter = new SpeechSynthesisUtterance(line);
        utter.lang = 'zh-CN';
        if (this.cachedChineseVoice) {
          utter.voice = this.cachedChineseVoice;
        }
        utter.volume = Math.max(0.15, Math.min(1, this.volume * this.masterVolume * volumeBoost));

        if (tone === 'axis_villain') {
          utter.pitch = 0.76;
          utter.rate = 1.12;
        } else if (tone === 'postal_huang') {
          utter.pitch = 1.38;
          utter.rate = 1.22;
        } else if (tone === 'panic' || tone === 'scream_normal') {
          utter.pitch = 1.48;
          utter.rate = 1.28;
        } else if (tone === 'scream_mega') {
          utter.pitch = 1.58;
          utter.rate = 1.35;
        } else if (tone === 'achievement' || tone === 'victory') {
          utter.pitch = 1.22;
          utter.rate = 1.15;
        } else {
          utter.pitch = 1.16;
          utter.rate = 1.16;
        }

        // Pin utterance to class instance to prevent Chrome GC bug from silencing speech
        this.activeUtterance = utter;
        utter.onend = () => {
          if (this.activeUtterance === utter) this.activeUtterance = null;
        };
        utter.onerror = () => {
          if (this.activeUtterance === utter) this.activeUtterance = null;
        };

        if (synth.paused) synth.resume();
        synth.speak(utter);
      };

      if (interrupt && hadActive) {
        synth.cancel();
        // Avoid Chromium same-tick cancel()+speak() drop bug with a brief defer
        if (this.fallbackTimer !== null) window.clearTimeout(this.fallbackTimer);
        this.fallbackTimer = window.setTimeout(() => {
          this.fallbackTimer = null;
          queueUtterance();
        }, 45);
      } else if (!hadActive || interrupt) {
        queueUtterance();
      }
    } catch {
      // Ignore speech synthesis errors
    }
  }

  public speak(options: {
    speaker: string;
    line: string;
    tone?: VoiceTone;
    cooldownKey?: string;
    cooldownMs?: number;
    interrupt?: boolean;
    durationMs?: number;
    volumeBoost?: number;
  }): void {
    const {
      speaker,
      line,
      tone = 'announcer',
      cooldownKey,
      cooldownMs = 4500,
      interrupt = false,
      durationMs = 3600,
      volumeBoost = 1.0,
    } = options;

    if (!this.enabled) return;
    if (this.volume <= 0.02 || this.masterVolume <= 0.02) return;

    const now = Date.now();
    if (cooldownKey) {
      const until = this.cooldowns.get(cooldownKey) || 0;
      if (now < until) return;
      this.cooldowns.set(cooldownKey, now + cooldownMs);
    }

    if (!interrupt && this.isPlayingAudio) {
      // Non-priority ambient chatter yields while another voice line is actively playing
      return;
    }

    this.emitSubtitle(speaker, line, tone, durationMs);
    this.playCartoonSting(tone);

    const seq = ++this.speechSeq;
    const cacheKey = `${tone}|${line}`;

    // Fast path: already decoded in browser memory -> zero-latency playback!
    const cachedRaw = this.rawCache.get(cacheKey);
    if (cachedRaw) {
      void this.playAudioBuffer(cachedRaw, cacheKey, tone, seq, volumeBoost).then((ok) => {
        if (!ok && seq === this.speechSeq) {
          this.speakViaBrowserFallback(line, tone, interrupt, volumeBoost);
        }
      });
      return;
    }

    // Async path: fetch real Gemini TTS WAV from server /api/tts, fallback to fixed speechSynthesis if unavailable
    void this.fetchTtsAudio(line, tone).then(async (wav) => {
      if (seq !== this.speechSeq || !this.enabled) return;
      if (wav) {
        const played = await this.playAudioBuffer(wav, cacheKey, tone, seq, volumeBoost);
        if (played) return;
      }
      if (seq === this.speechSeq) {
        this.speakViaBrowserFallback(line, tone, interrupt, volumeBoost);
      }
    });
  }

  public speakScream(
    intensity: 'normal' | 'gunshot' | 'explosion' | 'mega_explosion',
    isAlly: boolean
  ): void {
    const lines: Record<typeof intensity, string[]> = {
      normal: isAlly
        ? ['哎呦喂！啊！', '哎呦喂！救命啊！']
        : ['哎呦喂！啊——！', '哎呦喂！摔惨啦！啊！'],
      gunshot: isAlly
        ? ['哎呦喂！队友中枪啦！啊！', '哎呦喂！挨枪子啦！啊！']
        : ['哎呦喂！中枪啦！啊——！', '哎呦喂！被打中啦！救命啊！'],
      explosion: isAlly
        ? ['哎呦喂！队友被炸到啦！啊！', '哎呦喂！爆炸误伤啦！啊！']
        : ['哎呦喂！车炸啦！啊——！', '哎呦喂！炸飞啦！救命啊！'],
      mega_explosion: isAlly
        ? ['哎呦喂！！大车爆炸把队友炸飞啦！！啊啊啊！！', '哎呦喂！！大型车炸啦！！盟军救命啊！！']
        : ['哎呦喂！！大型车爆炸啦！！啊啊啊啊——！！', '哎呦喂！！撞大车炸飞啦！！啊啊啊！！'],
    };

    const pool = lines[intensity];
    const line = pool[Math.floor(Math.random() * pool.length)];
    const isMega = intensity === 'mega_explosion';
    const boost = isMega ? 1.35 : intensity === 'explosion' ? 1.12 : intensity === 'gunshot' ? 1.0 : 0.88;

    this.speak({
      speaker: isAlly ? '盟军队友惨叫' : '我方惨叫',
      line,
      tone: isMega ? 'scream_mega' : 'scream_normal',
      cooldownKey: isMega ? undefined : `scream_${isAlly ? 'ally' : 'player'}_${intensity}`,
      cooldownMs: isAlly ? 1800 : 900,
      interrupt: isMega || !isAlly,
      durationMs: isMega ? 3600 : 2600,
      volumeBoost: boost,
    });
  }

  public speakAxisProtagonistTakeover(): void {
    this.speak({
      speaker: '轴心国入侵者·狙击猎犬',
      line: '啊哈！我才是主角！盟军小黄防卫队靠边站，哈哈哈！',
      tone: 'axis_villain',
      interrupt: true,
      durationMs: 5600,
      volumeBoost: 1.15,
    });
  }

  public speakRandom(
    category:
      | 'run_start_postal'
      | 'run_start_axis'
      | 'hit_allied_huang'
      | 'jump'
      | 'delivery'
      | 'bleed'
      | 'headshot'
      | 'skill'
      | 'defeat'
      | 'victory'
      | 'scorecard',
    dogName?: string
  ): void {
    const pools: Record<
      string,
      { speaker: string; lines: string[]; tone: VoiceTone; cooldownMs: number; interrupt?: boolean }
    > = {
      run_start_postal: {
        speaker: dogName || '邮递小黄',
        lines: [
          '大狗上车，脚蹬踩冒烟，快递冲冲冲汪！',
          '闪开闪开！本汪今天要创下送快递光速纪录！',
          '叮铃铃！城市霸主邮递小黄出动啦！',
        ],
        tone: 'postal_huang',
        cooldownMs: 3000,
        interrupt: true,
      },
      run_start_axis: {
        speaker: '轴心国入侵者·狙击猎犬',
        lines: [
          '嘿嘿嘿，狙击猎犬已潜入！盟军小黄防卫队，准备好把主角让给我了吗？',
          '瞄准镜擦亮了！今天整条街的主角光环归本猎犬所有！',
        ],
        tone: 'axis_villain',
        cooldownMs: 3000,
        interrupt: true,
      },
      hit_allied_huang: {
        speaker: '轴心国入侵者·狙击猎犬',
        lines: [
          '打中盟军小黄防卫队啦！冲过终点我就是真主角！',
          '嘿嘿，小黄邮递员屁股中弹了吧！主角宝座我要抢走咯！',
          '正中盟军小黄防卫队！这下看谁还是大狗骑自行车的主角！',
        ],
        tone: 'axis_villain',
        cooldownMs: 4200,
        interrupt: true,
      },
      jump: {
        speaker: dogName || '邮递小黄',
        lines: [
          '芜湖！大狗起飞咯汪！',
          '地心引力管不着我这辆二八大杠！',
          '飞跃路障！狗耳朵都要吹翻啦！',
        ],
        tone: 'postal_huang',
        cooldownMs: 7500,
      },
      delivery: {
        speaker: dogName || '邮递小黄',
        lines: [
          '五星好评！快递精准砸进信箱汪！',
          '叮咚，您的骨头包裹已签收！',
          '单手投递不减速，狗界劳模就是我！',
        ],
        tone: 'postal_huang',
        cooldownMs: 6500,
      },
      bleed: {
        speaker: '战术搞笑播报',
        lines: [
          '哎哟喂！敌犬漏番茄酱啦！',
          '狙击精英附体！这枪给对面开了个大洞！',
          '流血警告！快给对面叫一只兽医汪！',
        ],
        tone: 'announcer',
        cooldownMs: 6000,
      },
      headshot: {
        speaker: '狙击搞笑解说',
        lines: [
          '正中狗头！慢动作给全场观众欣赏一下！',
          '爆头特写！狗头保不住咯哈哈哈！',
          '百步穿杨！这一枪能写进汪星教科书！',
        ],
        tone: 'victory',
        cooldownMs: 3500,
        interrupt: true,
      },
      skill: {
        speaker: dogName || '大狗车手',
        lines: [
          '大招开启！全城让路汪汪汪！',
          '超级加速！自行车要变火箭啦！',
          '看本汪的绝招！嗷呜！',
        ],
        tone: 'postal_huang',
        cooldownMs: 5000,
      },
      defeat: {
        speaker: dogName || '大狗车手',
        lines: [
          '哎呀妈呀！车链子掉啦，我的骨头撒一地啦！',
          '呜呜呜，撞成狗饼干了，扶我起来还能再骑！',
          '刹车片冒烟了汪！下局一定加倍奉还！',
        ],
        tone: 'panic',
        cooldownMs: 2500,
        interrupt: true,
      },
      victory: {
        speaker: dogName || '邮递小黄',
        lines: [
          '冲线胜利！全城最帅骑车大狗就是我汪！',
          '冠军到手！今晚必须加十根大排骨！',
        ],
        tone: 'victory',
        cooldownMs: 2500,
        interrupt: true,
      },
      scorecard: {
        speaker: '汪星教务处主任',
        lines: [
          '成绩单新鲜出炉！快拿去跟小伙伴炫耀吧汪！',
          '官方盖章认证！这波骑行成绩相当哇塞！',
        ],
        tone: 'achievement',
        cooldownMs: 1800,
        interrupt: true,
      },
    };

    const entry = pools[category];
    if (!entry) return;
    const line = entry.lines[Math.floor(Math.random() * entry.lines.length)];
    this.speak({
      speaker: entry.speaker,
      line,
      tone: entry.tone,
      cooldownKey: category,
      cooldownMs: entry.cooldownMs,
      interrupt: entry.interrupt,
    });
  }
}

export const funnyVoice = new FunnyVoiceEngine();

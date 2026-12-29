import type { BikeCC, GameOptions, WeatherMode } from './types';
import {
  CRASH_POOLS,
  EVENT_POOLS,
  LANDMARK_TEXT_TO_ID,
  UNIQUE_VOICE_FILES,
  VOICE_CATALOG,
  type TamilEventKey,
  type VoiceId,
} from './voiceLines';

export type { TamilEventKey };

export interface RadioTrack {
  name: string;
  freq?: string;
  vibe: string;
  mood?: 'lofi' | 'gaana' | 'ambient' | 'retro';
  url?: string;
  bpm?: number;
  scale?: number[];
  bass?: number[];
  custom?: boolean;
}

export const PUSHPA_BGM_TRACKS: RadioTrack[] = [
  {
    name: 'Pushpa 2 Teaser BGM',
    freq: 'BGM 1/4',
    vibe: 'Pushpa 2 Brand BGM · Queue #1',
    mood: 'gaana',
    url: '/assets/bgm/Pushpa-2-Teaser-BGM.mp3',
  },
  {
    name: 'Pushpa 2 Police Station BGM',
    freq: 'BGM 2/4',
    vibe: 'Pushpa 2 Brand BGM · Queue #2',
    mood: 'gaana',
    url: '/assets/bgm/Pushpa-2-Police-Station-Bgm.mp3',
  },
  {
    name: 'Pushpa Returns BGM',
    freq: 'BGM 3/4',
    vibe: 'Pushpa 2 Brand BGM · Queue #3',
    mood: 'gaana',
    url: '/assets/bgm/Pushpa-Returns-Bgm.mp3',
  },
  {
    name: 'Pushpa Swag BGM',
    freq: 'BGM 4/4',
    vibe: 'Pushpa 2 Brand BGM · Queue #4',
    mood: 'gaana',
    url: '/assets/bgm/Pushpa-Swag-Bgm.mp3',
  },
];

const BUILTIN_TRACKS: RadioTrack[] = [
  ...PUSHPA_BGM_TRACKS,
  {
    name: 'Kovai Breeze',
    freq: '91.9 FM',
    vibe: 'Carnatic lo-fi · Calm stress relief',
    mood: 'lofi',
    bpm: 90,
    scale: [293.66, 329.63, 392.0, 440.0, 523.25, 587.33],
    bass: [146.83, 146.83, 196.0, 164.81],
  },
  {
    name: 'Cross Cut Gaana',
    freq: '98.3 FM',
    vibe: 'Street kuthu · High-energy beat',
    mood: 'gaana',
    bpm: 124,
    scale: [261.63, 311.13, 349.23, 392.0, 466.16, 523.25],
    bass: [130.81, 155.56, 174.61, 196.0],
  },
  {
    name: 'Valankulam Rain',
    freq: '102.7 FM',
    vibe: 'Lake flute ambient · Rainy chill',
    mood: 'ambient',
    bpm: 72,
    scale: [246.94, 293.66, 329.63, 369.99, 440.0, 493.88],
    bass: [123.47, 146.83, 164.81, 123.47],
  },
  {
    name: 'Marudamalai Retro',
    freq: '106.5 FM',
    vibe: 'Golden-hour synth · Highway cruise',
    mood: 'retro',
    bpm: 108,
    scale: [220.0, 261.63, 329.63, 392.0, 440.0, 523.25],
    bass: [110.0, 130.81, 164.81, 146.83],
  },
];

// 5-actor colloquial Coimbatore Tamil male voice pack lives statically in public/assets/voices/ (zero API calls).

const pick = () => Math.random();

class SoundEngine {
  tracks: RadioTrack[] = [...BUILTIN_TRACKS];
  index = 0;
  playing = false;
  blocked = false;
  private settings: Pick<GameOptions, 'fx' | 'vol' | 'muted'> = { fx: 72, vol: 55, muted: false };
  private ctx: AudioContext | null = null;
  private fxBus: GainNode | null = null;
  private voiceBus: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private trackGain: GainNode | null = null;
  private nextNoteTime = 0;
  private engine: { o: OscillatorNode; gain: GainNode } | null = null;
  private rev: { o: OscillatorNode; gain: GainNode } | null = null;
  private rainfall: AudioParam | null = null;
  private roar: AudioParam | null = null;
  private wind: AudioParam | null = null;
  private rumble: AudioParam | null = null;
  private modeOn = false;
  private previousLine = -1;
  private honkTime = 1.4;
  private bellTime = 9.0;
  private crowTime = 13.0;
  private thumpPhase = 0;
  private railTime = 0;
  private gateTime = 0;
  private nextBeat = 0;
  private synthTimer: number | null = null;
  private step = 0;
  private localAudio: HTMLAudioElement | null = null;
  private userPausedBgm = false;
  private onTrackChange: ((track: RadioTrack, playing: boolean) => void) | null = null;

  // Offline 5-actor Coimbatore Tamil male MP3 playback (zero API, zero browser TTS)
  private voiceRawCache = new Map<string, ArrayBuffer>();
  private voiceBuffers = new Map<string, AudioBuffer>();
  private voiceInFlight = new Map<string, Promise<AudioBuffer | null>>();
  private activeVoiceSource: AudioBufferSourceNode | null = null;
  private voiceSeq = 0;
  private preloadStarted = false;
  private lastVoiceAt = 0;
  private lastEventVoiceAt = new Map<string, number>();

  private setSmoothGain(param: AudioParam, target: number, rampSec = 0.045): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    try {
      param.cancelScheduledValues(t);
      param.setValueAtTime(param.value, t);
      param.linearRampToValueAtTime(target, t + rampSec);
    } catch {
      param.value = target;
    }
  }

  private applyBusGains(): void {
    if (!this.ctx) return;
    if (this.fxBus) {
      const target = this.settings.muted || !this.modeOn ? 0 : this.settings.fx / 100;
      this.setSmoothGain(this.fxBus.gain, target, 0.055);
    }
    if (this.voiceBus) {
      const target = this.settings.muted ? 0 : Math.min(1.15, (this.settings.fx / 100) * 1.15);
      this.setSmoothGain(this.voiceBus.gain, target, 0.025);
    }
    if (this.musicBus) {
      // Keep music steady — never duck/pump on voice lines so tracks never fade off and on!
      const target = this.settings.muted ? 0 : (this.settings.vol / 100) * 0.44;
      this.setSmoothGain(this.musicBus.gain, target, 0.06);
    }
    if (this.localAudio) {
      const track = this.tracks[this.index];
      const bgmScale = track?.freq?.startsWith('BGM ') ? 0.5 : 1.0;
      this.localAudio.volume = this.settings.muted ? 0 : (this.settings.vol / 100) * bgmScale;
    }
  }

  private async loadVoiceFile(fileUrl: string): Promise<AudioBuffer | null> {
    const cached = this.voiceBuffers.get(fileUrl);
    if (cached) return cached;

    const existing = this.voiceInFlight.get(fileUrl);
    if (existing) return existing;

    const task = (async (): Promise<AudioBuffer | null> => {
      try {
        let raw = this.voiceRawCache.get(fileUrl);
        if (!raw) {
          const res = await fetch(fileUrl);
          if (!res.ok) return null;
          raw = await res.arrayBuffer();
          if (raw.byteLength < 512) return null;
          this.voiceRawCache.set(fileUrl, raw);
        }
        const ctx = this.ensureContext();
        if (!ctx) return null;
        // Clone buffer because decodeAudioData detaches the passed ArrayBuffer
        const decoded = await ctx.decodeAudioData(raw.slice(0));
        this.voiceBuffers.set(fileUrl, decoded);
        return decoded;
      } catch {
        return null;
      } finally {
        this.voiceInFlight.delete(fileUrl);
      }
    })();

    this.voiceInFlight.set(fileUrl, task);
    return task;
  }

  private preloadVoices(): void {
    if (this.preloadStarted || typeof window === 'undefined') return;
    this.preloadStarted = true;
    // Fetch static local MP3s gently (4 concurrent) — zero API calls, instant local decode
    const queue = [...UNIQUE_VOICE_FILES];
    let cursor = 0;
    const worker = async () => {
      while (cursor < queue.length) {
        const url = queue[cursor++];
        await this.loadVoiceFile(url);
      }
    };
    void worker();
    void worker();
    void worker();
    void worker();
  }

  private startBufferPlayback(buf: AudioBuffer, opts?: { rate?: number; side?: number; priority?: boolean }): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.voiceBus) return;
    if (ctx.state === 'suspended' && this.modeOn) {
      ctx.resume().catch(() => {});
    }

    if (this.activeVoiceSource) {
      try {
        this.activeVoiceSource.onended = null;
        this.activeVoiceSource.stop();
        this.activeVoiceSource.disconnect();
      } catch {
        // already stopped
      }
      this.activeVoiceSource = null;
    }

    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = opts?.rate ?? 1.0;

    const pan = ctx.createStereoPanner();
    pan.pan.value = Math.max(-0.55, Math.min(0.55, (opts?.side ?? 0) * 0.45));

    const clipGain = ctx.createGain();
    clipGain.gain.value = opts?.priority ? 1.08 : 0.96;

    src.connect(clipGain);
    clipGain.connect(pan);
    pan.connect(this.voiceBus);

    this.activeVoiceSource = src;

    src.onended = () => {
      if (this.activeVoiceSource === src) {
        this.activeVoiceSource = null;
      }
      try {
        src.disconnect();
        clipGain.disconnect();
        pan.disconnect();
      } catch {
        // ignore cleanup errors
      }
    };

    try {
      src.start(ctx.currentTime);
    } catch {
      this.activeVoiceSource = null;
    }
  }

  speakClip(
    id: VoiceId,
    opts?: {
      priority?: boolean;
      rate?: number;
      side?: number;
      cooldownMs?: number;
      key?: string;
    },
  ): void {
    if (this.settings.muted || this.settings.fx <= 5) return;
    if (typeof window === 'undefined') return;
    const now = Date.now();
    const priority = Boolean(opts?.priority);
    const cooldown = opts?.cooldownMs ?? (priority ? 700 : 2200);
    if (!priority && now - this.lastVoiceAt < 1600) return;
    if (priority && now - this.lastVoiceAt < 450) return;
    if (opts?.key) {
      const prev = this.lastEventVoiceAt.get(opts.key) || 0;
      if (now - prev < cooldown) return;
      this.lastEventVoiceAt.set(opts.key, now);
    }
    this.lastVoiceAt = now;

    const seq = ++this.voiceSeq;
    const fileUrl = VOICE_CATALOG[id].file;
    const cached = this.voiceBuffers.get(fileUrl);
    if (cached) {
      this.startBufferPlayback(cached, opts);
      return;
    }

    void this.loadVoiceFile(fileUrl).then((buf) => {
      if (!buf || seq !== this.voiceSeq) return;
      if (Date.now() - now > 2000) return;
      if (this.settings.muted || this.settings.fx <= 5) return;
      this.startBufferPlayback(buf, opts);
    });
  }

  speakEvent(key: TamilEventKey, priority = false): void {
    const pool = EVENT_POOLS[key];
    if (!pool?.length) return;
    const id = pool[Math.floor(pick() * pool.length)];
    const cooldownMs =
      key === 'nearMiss' ? 6500 : key === 'pothole' ? 3500 : key === 'cowClear' || key === 'autoYield' ? 3200 : 2500;
    this.speakClip(id, {
      priority,
      key,
      cooldownMs,
      rate: key === 'nearMiss' ? 1.04 : 1.0,
    });
  }

  configure(cfg: Pick<GameOptions, 'fx' | 'vol' | 'muted'>): void {
    this.settings = cfg;
    this.applyBusGains();
  }

  private ensureContext(): AudioContext | null {
    if (!this.ctx && typeof window !== 'undefined' && window.AudioContext) {
      const ctx = new window.AudioContext();
      this.ctx = ctx;

      const fxBus = ctx.createGain();
      fxBus.gain.value = 0;
      fxBus.connect(ctx.destination);
      this.fxBus = fxBus;

      // Dedicated crisp voice bus (high-pass + speech presence EQ) so voices cut clearly without fading music!
      const voiceBus = ctx.createGain();
      voiceBus.gain.value = this.settings.muted ? 0 : Math.min(1.15, (this.settings.fx / 100) * 1.15);
      const voiceHp = ctx.createBiquadFilter();
      voiceHp.type = 'highpass';
      voiceHp.frequency.value = 110;
      const voiceEq = ctx.createBiquadFilter();
      voiceEq.type = 'peaking';
      voiceEq.frequency.value = 2800;
      voiceEq.Q.value = 1.0;
      voiceEq.gain.value = 2.4;
      voiceBus.connect(voiceHp);
      voiceHp.connect(voiceEq);
      voiceEq.connect(ctx.destination);
      this.voiceBus = voiceBus;

      const musicBus = ctx.createGain();
      musicBus.gain.value = this.settings.muted ? 0 : (this.settings.vol / 100) * 0.44;
      musicBus.connect(ctx.destination);
      this.musicBus = musicBus;

      this.engine = this.layer('sawtooth', 36, 0.023);
      this.rev = this.layer('triangle', 72, 0.06);
      this.rainfall = this.noise(4900);
      this.roar = this.noise(300);
      this.wind = this.noise(2700);
      this.rumble = this.noise(540);
      for (let i = 0; i < 4; i++) this.layer('triangle', 63 + i * 17 + pick() * 7, 0.011);
    }
    return this.ctx;
  }

  private layer(type: OscillatorType, freq: number, gainVal: number): { o: OscillatorNode; gain: GainNode } {
    const ctx = this.ctx!;
    const gain = ctx.createGain();
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.value = freq;
    gain.gain.value = gainVal;
    o.connect(gain);
    gain.connect(this.fxBus!);
    o.start();
    return { o, gain };
  }

  private noise(cutoff: number): AudioParam {
    const ctx = this.ctx!;
    const buf = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
    const wave = buf.getChannelData(0);
    for (let i = 0; i < wave.length; i++) wave[i] = pick() * 2 - 1;
    const src = ctx.createBufferSource();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    src.buffer = buf;
    src.loop = true;
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    gain.gain.value = 0;
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.fxBus!);
    src.start();
    return gain.gain;
  }

  setStreetActive(on: boolean): void {
    if (on) {
      this.ensureContext();
      this.preloadVoices();
    }
    const musicAlive = this.playing && !this.tracks[this.index]?.url;
    if (this.modeOn === on) {
      if (on && this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }
    this.modeOn = on;
    this.applyBusGains();
    if (this.ctx) {
      if (on) {
        if (this.ctx.state === 'suspended') {
          this.ctx.resume().catch(() => {});
        }
      } else if (!musicAlive && this.ctx.state === 'running') {
        this.ctx.suspend().catch(() => {});
      }
    }
  }

  addLocalFiles(files: FileList): void {
    for (const file of Array.from(files)) {
      if (!file.type.startsWith('audio/')) continue;
      const url = URL.createObjectURL(file);
      this.tracks.push({
        name: file.name.replace(/\.[^.]+$/, ''),
        vibe: 'Local track',
        url,
        custom: true,
      });
    }
  }

  setTrackChangeListener(cb: ((track: RadioTrack, playing: boolean) => void) | null): void {
    this.onTrackChange = cb;
  }

  private notifyTrackChange(): void {
    const tr = this.tracks[this.index];
    if (tr && this.onTrackChange) this.onTrackChange(tr, this.playing);
  }

  ensureBgmPlaying(): void {
    if (this.userPausedBgm || this.playing || this.settings.muted) return;
    if (this.localAudio && !this.localAudio.paused && !this.localAudio.ended) return;
    // Start sequential Pushpa 2 BGM queue from the current BGM track (defaults to Queue #1)
    const bgmIdx = this.index < PUSHPA_BGM_TRACKS.length ? this.index : 0;
    this.playTrack(bgmIdx, true, false);
  }

  playTrack(idx = this.index, play = true, fromUser = true): void {
    this.index = ((idx % this.tracks.length) + this.tracks.length) % this.tracks.length;
    this.playing = play;
    if (fromUser) this.userPausedBgm = !play;
    this.blocked = false;
    this.stopSynth();

    if (this.localAudio) {
      this.localAudio.pause();
    }

    if (!play) {
      this.notifyTrackChange();
      return;
    }
    const track = this.tracks[this.index];
    if (track.url) {
      if (!this.localAudio) {
        this.localAudio = new Audio();
        this.localAudio.preload = 'auto';
        this.localAudio.onended = () => {
          // Loop strictly through the 4 Pushpa 2 BGMs one by one when inside the BGM queue!
          if (this.index < PUSHPA_BGM_TRACKS.length) {
            const nextBgm = (this.index + 1) % PUSHPA_BGM_TRACKS.length;
            this.playTrack(nextBgm, true, false);
          } else {
            this.playTrack(this.index + 1, true, false);
          }
        };
      }
      const bgmScale = track.freq?.startsWith('BGM ') ? 0.5 : 1.0;
      this.localAudio.src = track.url;
      this.localAudio.volume = this.settings.muted ? 0 : (this.settings.vol / 100) * bgmScale;
      this.localAudio.play().then(() => {
        this.playing = true;
        this.blocked = false;
        this.notifyTrackChange();
      }).catch(() => {
        this.playing = false;
        this.blocked = true;
        this.notifyTrackChange();
      });
      this.notifyTrackChange();
      return;
    }

    const ctx = this.ensureContext();
    if (!ctx) {
      this.playing = false;
      this.blocked = true;
      this.notifyTrackChange();
      return;
    }
    ctx.resume().catch(() => {});
    this.startSynth(track);
    this.notifyTrackChange();
  }

  private stopSynth(): void {
    if (this.synthTimer !== null) {
      window.clearInterval(this.synthTimer);
      this.synthTimer = null;
    }
    if (this.trackGain && this.ctx) {
      const old = this.trackGain;
      this.trackGain = null;
      const t = this.ctx.currentTime;
      try {
        old.gain.cancelScheduledValues(t);
        old.gain.setValueAtTime(old.gain.value, t);
        old.gain.linearRampToValueAtTime(0.0001, t + 0.035);
      } catch {
        // ignore
      }
      window.setTimeout(() => {
        try {
          old.disconnect();
        } catch {
          // ignore
        }
      }, 65);
    }
  }

  private startSynth(track: RadioTrack): void {
    const ctx = this.ctx;
    if (!ctx || !this.musicBus) return;
    const mood = track.mood || 'lofi';
    const bpm = track.bpm || 96;
    const scale = track.scale || [293.66, 329.63, 392.0, 440.0, 523.25];
    const bass = track.bass || [146.83, 196.0, 164.81, 146.83];
    const stepSec = 60 / bpm / 2;
    this.step = 0;

    // Dedicated per-track gain node with gentle fade-in so track start never pops or glitches
    const trackGain = ctx.createGain();
    trackGain.gain.setValueAtTime(0.0001, ctx.currentTime);
    trackGain.gain.linearRampToValueAtTime(1.0, ctx.currentTime + 0.06);
    trackGain.connect(this.musicBus);
    this.trackGain = trackGain;

    this.nextNoteTime = ctx.currentTime + 0.03;

    const scheduleStep = (now: number, s: number) => {
      if (!this.playing || this.trackGain !== trackGain) return;
      const dur = stepSec;

      if (mood === 'gaana') {
        if (s % 4 === 0 || s % 8 === 5 || s % 8 === 6) {
          const kick = ctx.createOscillator();
          const kg = ctx.createGain();
          kick.type = 'triangle';
          kick.frequency.setValueAtTime(165, now);
          kick.frequency.exponentialRampToValueAtTime(52, now + 0.12);
          kg.gain.setValueAtTime(0.24, now);
          kg.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
          kick.connect(kg);
          kg.connect(trackGain);
          kick.start(now);
          kick.stop(now + 0.15);
        }
        if (s % 2 === 1) {
          const dap = ctx.createOscillator();
          const dg = ctx.createGain();
          dap.type = 'square';
          dap.frequency.setValueAtTime(s % 4 === 3 ? 620 : 410, now);
          dap.frequency.exponentialRampToValueAtTime(190, now + 0.055);
          dg.gain.setValueAtTime(0.055, now);
          dg.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);
          dap.connect(dg);
          dg.connect(trackGain);
          dap.start(now);
          dap.stop(now + 0.07);
        }
        const gPat = [0, 0, 2, 3, 4, 2, 5, 4, 3, 2, 4, 3, 1, 2, 3, 0];
        const note = scale[gPat[s % gPat.length] % scale.length];
        if (s % 2 === 0 || s % 8 === 3) {
          const o = ctx.createOscillator();
          const f = ctx.createBiquadFilter();
          const g = ctx.createGain();
          o.type = 'sawtooth';
          o.frequency.setValueAtTime(note, now);
          f.type = 'lowpass';
          f.frequency.setValueAtTime(2200, now);
          f.frequency.exponentialRampToValueAtTime(680, now + dur * 1.1);
          g.gain.setValueAtTime(0.0001, now);
          g.gain.linearRampToValueAtTime(0.085, now + 0.01);
          g.gain.exponentialRampToValueAtTime(0.0001, now + dur * 1.1);
          o.connect(f);
          f.connect(g);
          g.connect(trackGain);
          o.start(now);
          o.stop(now + dur * 1.2);
        }
        return;
      }

      if (mood === 'ambient') {
        if (s % 8 === 0) {
          const root = bass[Math.floor(s / 8) % bass.length];
          for (const mult of [1, 1.5, 2]) {
            const pad = ctx.createOscillator();
            const pg = ctx.createGain();
            pad.type = 'sine';
            pad.frequency.value = root * mult;
            pg.gain.setValueAtTime(0.0001, now);
            pg.gain.linearRampToValueAtTime(0.055, now + 0.55);
            pg.gain.exponentialRampToValueAtTime(0.0001, now + dur * 7.8);
            pad.connect(pg);
            pg.connect(trackGain);
            pad.start(now);
            pad.stop(now + dur * 8.1);
          }
        }
        if (s % 3 === 0) {
          const aPat = [0, 3, 4, 2, 5, 1, 3, 4];
          const note = scale[aPat[Math.floor(s / 3) % aPat.length] % scale.length];
          const flute = ctx.createOscillator();
          const fg = ctx.createGain();
          flute.type = 'sine';
          flute.frequency.setValueAtTime(note * (s % 6 === 0 ? 1 : 2), now);
          fg.gain.setValueAtTime(0.0001, now);
          fg.gain.linearRampToValueAtTime(0.068, now + 0.14);
          fg.gain.exponentialRampToValueAtTime(0.0001, now + dur * 2.8);
          flute.connect(fg);
          fg.connect(trackGain);
          flute.start(now);
          flute.stop(now + dur * 3.0);
        }
        return;
      }

      if (mood === 'retro') {
        const bf = bass[Math.floor(s / 8) % bass.length];
        const bassOsc = ctx.createOscillator();
        const bfFilter = ctx.createBiquadFilter();
        const bg = ctx.createGain();
        bassOsc.type = 'sawtooth';
        bassOsc.frequency.value = bf * (s % 2 === 0 ? 1 : 1.005);
        bfFilter.type = 'lowpass';
        bfFilter.frequency.value = s % 2 === 0 ? 540 : 320;
        bg.gain.setValueAtTime(0.0001, now);
        bg.gain.linearRampToValueAtTime(0.11, now + 0.015);
        bg.gain.exponentialRampToValueAtTime(0.0001, now + dur * 0.9);
        bassOsc.connect(bfFilter);
        bfFilter.connect(bg);
        bg.connect(trackGain);
        bassOsc.start(now);
        bassOsc.stop(now + dur * 0.95);

        const arp = [0, 2, 4, 5, 4, 2, 3, 1];
        const note = scale[arp[s % arp.length] % scale.length];
        const lead = ctx.createOscillator();
        const lg = ctx.createGain();
        lead.type = 'triangle';
        lead.frequency.setValueAtTime(note * 2, now);
        lg.gain.setValueAtTime(0.0001, now);
        lg.gain.linearRampToValueAtTime(0.075, now + 0.012);
        lg.gain.exponentialRampToValueAtTime(0.0001, now + dur * 1.15);
        lead.connect(lg);
        lg.connect(trackGain);
        lead.start(now);
        lead.stop(now + dur * 1.2);
        return;
      }

      // Default: Carnatic lo-fi breeze
      if (s % 2 === 0) {
        const bf = bass[Math.floor(s / 8) % bass.length];
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = 'triangle';
        o.frequency.setValueAtTime(bf, now);
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(0.16, now + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, now + dur * 1.9);
        o.connect(g);
        g.connect(trackGain);
        o.start(now);
        o.stop(now + dur * 2);
      }

      const pattern = [0, 2, 4, 3, 2, 1, 3, 5, 4, 2, 1, 0, 2, 3, 4, 2];
      if (s % 2 === 1 || s % 4 === 0) {
        const note = scale[pattern[s % pattern.length] % scale.length];
        const o = ctx.createOscillator();
        const f = ctx.createBiquadFilter();
        const g = ctx.createGain();
        o.type = 'sine';
        o.frequency.setValueAtTime(note, now);
        o.frequency.exponentialRampToValueAtTime(note * 1.004, now + dur * 0.8);
        f.type = 'lowpass';
        f.frequency.value = 1800;
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(s % 4 === 0 ? 0.11 : 0.075, now + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0001, now + dur * 1.6);
        o.connect(f);
        f.connect(g);
        g.connect(trackGain);
        o.start(now);
        o.stop(now + dur * 1.7);
      }

      if (s % 8 === 0) {
        const root = bass[Math.floor(s / 8) % bass.length] * 2;
        for (const mult of [1, 1.5]) {
          const o = ctx.createOscillator();
          const g = ctx.createGain();
          o.type = 'sine';
          o.frequency.value = root * mult;
          g.gain.setValueAtTime(0.0001, now);
          g.gain.linearRampToValueAtTime(0.04, now + 0.25);
          g.gain.exponentialRampToValueAtTime(0.0001, now + dur * 7.5);
          o.connect(g);
          g.connect(trackGain);
          o.start(now);
          o.stop(now + dur * 7.8);
        }
      }

      if (s % 4 === 2) {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = 'triangle';
        o.frequency.setValueAtTime(195, now);
        o.frequency.exponentialRampToValueAtTime(98, now + 0.09);
        g.gain.setValueAtTime(0.09, now);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.1);
        o.connect(g);
        g.connect(trackGain);
        o.start(now);
        o.stop(now + 0.11);
      }
    };

    // Drift-free Web Audio lookahead scheduler: rock-steady timing even during ride-start render spikes
    const lookahead = () => {
      if (!this.playing || !this.ctx || this.trackGain !== trackGain) return;
      if (this.ctx.currentTime - this.nextNoteTime > 0.18) {
        this.nextNoteTime = this.ctx.currentTime + 0.02;
      }
      const horizon = this.ctx.currentTime + 0.14;
      while (this.nextNoteTime < horizon) {
        scheduleStep(this.nextNoteTime, this.step++);
        this.nextNoteTime += stepSec;
      }
    };

    lookahead();
    this.synthTimer = window.setInterval(lookahead, 30);
  }

  isMusicAudible(): boolean {
    if (this.settings.muted || this.settings.vol <= 0 || !this.playing || this.blocked) return false;
    const track = this.tracks[this.index];
    if (track?.url) {
      return Boolean(this.localAudio && !this.localAudio.paused && !this.localAudio.ended);
    }
    return this.synthTimer !== null;
  }

  private beep(
    freq: number,
    dur: number,
    amp: number,
    panVal = 0,
    delay = 0,
    type: OscillatorType = 'square',
    bend = 1,
  ): void {
    if (!this.ctx || !this.fxBus) return;
    const start = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    const pan = this.ctx.createStereoPanner();
    o.type = type;
    o.frequency.setValueAtTime(freq, start);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, freq * bend), start + dur);
    pan.pan.value = Math.max(-1, Math.min(1, panVal));
    g.gain.setValueAtTime(0.00001, start);
    g.gain.linearRampToValueAtTime(amp, start + 0.018);
    g.gain.setValueAtTime(amp, start + dur * 0.76);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur + 0.045);
    o.connect(g);
    g.connect(pan);
    pan.connect(this.fxBus);
    o.start(start);
    o.stop(start + dur + 0.05);
  }

  horn(player = false): void {
    const pan = player ? 0 : pick() * 1.9 - 0.95;
    if (player) {
      for (const mult of [1, 1.21]) {
        this.beep(392 * mult, 0.16, 0.074, 0);
        this.beep(392 * mult, 0.12, 0.068, 0, 0.22);
      }
      return;
    }
    const style = Math.floor(pick() * 3);
    if (style === 0) {
      // Classic Kovai auto-rickshaw beep-beep
      this.beep(460 + pick() * 45, 0.085, 0.018, pan, 0, 'square', 0.98);
      this.beep(465 + pick() * 45, 0.085, 0.018, pan, 0.13, 'square', 0.98);
    } else if (style === 1) {
      // TNSTC bus low air-horn
      for (const f of [195, 245]) this.beep(f, 0.36, 0.019, pan, 0, 'sawtooth', 0.97);
    } else {
      const f = 260 + Math.floor(pick() * 5) * 47;
      const d = 0.12 + pick() * 0.18;
      for (const mult of [1, 1.21]) this.beep(f * mult, d, 0.016, pan);
    }
  }

  templeBell(): void {
    if (!this.ctx || !this.fxBus) return;
    const p = pick() < 0.5 ? -0.68 : 0.68;
    this.beep(528, 1.15, 0.024, p, 0, 'sine', 0.995);
    this.beep(1056, 0.72, 0.012, p, 0.01, 'sine', 0.99);
    this.beep(1584, 0.45, 0.008, p, 0.015, 'triangle', 0.99);
  }

  crowCaw(): void {
    if (!this.ctx || !this.fxBus) return;
    const p = pick() * 1.4 - 0.7;
    this.beep(640, 0.16, 0.011, p, 0, 'sawtooth', 0.76);
    this.beep(590, 0.19, 0.01, p, 0.24, 'sawtooth', 0.72);
  }

  refuelChime(): void {
    this.beep(440, 0.1, 0.05, 0, 0, 'sine', 1.02);
    this.beep(660, 0.12, 0.055, 0, 0.09, 'sine', 1.02);
    this.beep(880, 0.18, 0.05, 0, 0.18, 'sine', 1.01);
  }

  callout(text: string, _tamilText?: string, id?: VoiceId): void {
    if (this.settings.muted || this.settings.fx <= 5) return;
    this.beep(660, 0.07, 0.03, 0, 0, 'sine', 1.04);
    const voiceId = id ?? LANDMARK_TEXT_TO_ID[text];
    if (voiceId) {
      this.speakClip(voiceId, { priority: false, key: `callout_${voiceId}`, cooldownMs: 4000 });
    }
  }

  rearHorn(side: number): void {
    for (const f of [335, 420]) {
      this.beep(f, 0.29, 0.064, side * 0.52);
      this.beep(f, 0.21, 0.056, side * 0.52, 0.36);
    }
  }

  contact(isPed: boolean, side: number, targetType?: number): string {
    let pool: readonly VoiceId[] = CRASH_POOLS.car;
    if (isPed) {
      pool = CRASH_POOLS.ped;
    } else if (targetType === -1) {
      pool = CRASH_POOLS.cow;
    } else if (targetType === -2) {
      pool = CRASH_POOLS.procession;
    } else if (targetType === -3) {
      pool = CRASH_POOLS.barricade;
    } else if (targetType === 0) {
      pool = CRASH_POOLS.auto;
    } else if (targetType === 1 || targetType === 10 || targetType === 11 || targetType === 12) {
      pool = CRASH_POOLS.heavy;
    } else if (targetType === 4) {
      pool = CRASH_POOLS.bike;
    }

    let n = Math.floor(pick() * pool.length);
    if (pool === CRASH_POOLS.car && pool.length > 1 && n === this.previousLine) {
      n = (n + 1) % pool.length;
    }
    if (pool === CRASH_POOLS.car) this.previousLine = n;
    const id = pool[n];
    const line = VOICE_CATALOG[id];

    this.beep(125, 0.15, 0.26, side, 0, 'triangle', 0.3);
    if (!isPed) this.beep(425, 0.1, 0.065, side, 0, 'sawtooth', 0.15);

    this.speakClip(id, {
      priority: true,
      side,
      rate: isPed ? 1.03 : 1.0,
    });
    return line.en;
  }

  nearMiss(combo: number): void {
    const base = 520 + Math.min(5, combo - 1) * 78;
    this.beep(base, 0.09, 0.068, 0, 0, 'triangle', 1.06);
    this.beep(base * 1.25, 0.12, 0.056, 0, 0.065, 'sine', 1.03);
  }

  policeSiren(): void {
    this.beep(680, 0.18, 0.062, 0, 0, 'triangle', 1.38);
    this.beep(940, 0.18, 0.062, 0, 0.19, 'triangle', 0.72);
    this.beep(680, 0.18, 0.056, 0, 0.38, 'triangle', 1.38);
  }

  cowBell(): void {
    this.beep(720, 0.18, 0.048, -0.25, 0, 'sine', 0.99);
    this.beep(1080, 0.11, 0.025, -0.25, 0.02, 'triangle', 0.98);
  }

  splash(): void {
    if (!this.ctx || !this.fxBus) return;
    const dur = 0.28;
    const buf = this.ctx.createBuffer(1, Math.floor(this.ctx.sampleRate * dur), this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1150;
    filter.Q.value = 0.85;
    const g = this.ctx.createGain();
    g.gain.value = 0.16;
    src.connect(filter);
    filter.connect(g);
    g.connect(this.fxBus);
    src.start();
  }

  private heartbeat(stress: number): void {
    if (!this.ctx) return;
    const bpm = stress < 70 ? 0 : 90 + (stress - 70) * 2;
    if (!bpm) {
      this.nextBeat = 0;
      return;
    }
    if (this.ctx.currentTime < this.nextBeat) return;
    const period = 60 / bpm;
    const gain = 0.155 + (stress - 70) * 0.004;
    for (const [delay, amp] of [
      [0, gain],
      [period * 0.31, gain * 0.68],
    ]) {
      this.beep(102, 0.082, amp, 0, delay, 'sine', 0.48);
      this.beep(186, 0.054, amp * 0.33, 0, delay, 'triangle', 0.5);
    }
    this.nextBeat = this.ctx.currentTime + period;
  }

  private sipCoffee(): void {
    if (!this.ctx || !this.fxBus) return;
    const dur = 0.62;
    const buf = this.ctx.createBuffer(1, Math.floor(this.ctx.sampleRate * dur), this.ctx.sampleRate);
    const samples = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < samples.length; i++) {
      const t = i / this.ctx.sampleRate;
      last += 0.33 * (Math.random() * 2 - 1 - last);
      samples[i] =
        last * Math.sin((Math.PI * t) / dur) ** 0.66 * (0.43 + 0.11 * Math.sin(123 * t) + 0.06 * Math.sin(221 * t));
    }
    const stream = this.ctx.createBufferSource();
    const filter = this.ctx.createBiquadFilter();
    stream.buffer = buf;
    filter.type = 'bandpass';
    filter.Q.value = 1.48;
    filter.frequency.setValueAtTime(1900, this.ctx.currentTime);
    filter.frequency.exponentialRampToValueAtTime(4800, this.ctx.currentTime + 0.54);
    stream.connect(filter);
    filter.connect(this.fxBus);
    stream.start();
    // Davara-tumbler brass clink
    for (const t of [0, 0.08, 0.17, 0.32, 0.44]) {
      this.beep(880 + 260 * Math.random(), 0.05, 0.018, -0.1, t, 'sine', 1.25);
    }
    this.beep(235, 0.116, 0.065, 0, 0.58, 'sine', 0.51);
  }

  update(
    dt: number,
    speed: number,
    rpm: number,
    throttle: boolean,
    train: number,
    cc: BikeCC,
    stress: number,
    weather: WeatherMode,
    bump: number,
    rainAmount: number,
    sip: boolean,
  ): void {
    if (!this.ctx || !this.engine || !this.rev) return;
    this.heartbeat(stress);
    if (sip) this.sipCoffee();
    const t = this.ctx.currentTime;
    this.rainfall?.setTargetAtTime(weather === 'rain' ? (0.13 + speed * 0.004) * rainAmount : 0, t, 0.18);
    if (bump) {
      this.beep(82, 0.105, bump * 0.083, 0, 0, 'triangle', 0.4);
      this.beep(118, 0.067, bump * 0.053, 0, 0.106, 'triangle', 0.5);
    }
    // Distinct exhaust signature per engine CC (including Yamaha RX 100 2-stroke, Pushpa Auto, Pajero SUV & Bullet 500 thump!)
    const ccScale =
      cc === 100
        ? 1.32
        : cc === 125
        ? 1.48
        : cc === 'auto'
        ? 1.16
        : cc === 'pajero'
        ? 0.68
        : cc === 250
        ? 1.0
        : cc === 350
        ? 0.77
        : 0.58;
    const f = (rpm * 0.0105 + 8) * ccScale;
    this.engine.o.frequency.setTargetAtTime(f, t, 0.045);
    this.rev.o.frequency.setTargetAtTime(
      f *
        (cc === 100
          ? 2.15
          : cc === 125
          ? 1.52
          : cc === 'auto'
          ? 1.68
          : cc === 'pajero'
          ? 1.52
          : cc === 500
          ? 2.5
          : 2.008),
      t,
      0.045,
    );

    let thumpMod = 1;
    if (cc === 500 || cc === 'auto') {
      this.thumpPhase += dt * ((cc === 'auto' ? 6.2 : 4.8) + speed * 0.52);
      thumpMod =
        cc === 'auto'
          ? 0.7 + 0.4 * Math.pow(Math.max(0, Math.sin(this.thumpPhase * Math.PI * 2)), 2)
          : 0.55 + 0.65 * Math.pow(Math.max(0, Math.sin(this.thumpPhase * Math.PI * 2)), 2);
    }
    const baseEng = throttle ? (cc === 125 ? 0.025 : 0.043) : cc === 125 ? 0.012 : 0.021;
    const baseRev = throttle
      ? cc === 500
        ? 0.165
        : cc === 125
        ? 0.085
        : cc === 100
        ? 0.145
        : 0.132
      : cc === 500
      ? 0.082
      : 0.065;
    this.engine.gain.gain.setTargetAtTime(baseEng * thumpMod, t, 0.04);
    this.rev.gain.gain.setTargetAtTime(baseRev * thumpMod, t, 0.04);
    this.roar?.setTargetAtTime(0.09 + speed * 0.012, t, 0.1);
    this.wind?.setTargetAtTime(0.022 + speed * 0.006, t, 0.12);
    this.rumble?.setTargetAtTime(train * 0.48, t, 0.1);

    if ((this.honkTime -= dt) < 0) {
      this.horn(false);
      this.honkTime = 1.2 + pick() * 3.8;
    }
    if ((this.bellTime -= dt) < 0) {
      this.templeBell();
      this.bellTime = 14 + pick() * 14;
    }
    if (weather !== 'night' && (this.crowTime -= dt) < 0) {
      this.crowCaw();
      this.crowTime = 11 + pick() * 16;
    }
    if ((this.railTime -= dt) < 0 && train > 0.04) {
      for (const hz of [311, 392, 465]) this.beep(hz, 0.98, 0.026, -0.83, 0, 'sawtooth', 0.94);
      this.railTime = 12;
    }
    if (train > 0.28 && (this.gateTime -= dt) < 0) {
      this.beep(90, 0.073, 0.14 * train, -0.9, 0, 'triangle', 0.5);
      this.beep(111, 0.071, 0.1 * train, -0.9, 0.105, 'triangle', 0.6);
      this.gateTime = 0.38;
    }
  }

  dispose(): void {
    this.stopSynth();
    if (this.activeVoiceSource) {
      try {
        this.activeVoiceSource.onended = null;
        this.activeVoiceSource.stop();
        this.activeVoiceSource.disconnect();
      } catch {
        // ignore
      }
      this.activeVoiceSource = null;
    }
    if (this.localAudio) {
      this.localAudio.pause();
      this.localAudio = null;
    }
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}

export const soundEngine = new SoundEngine();

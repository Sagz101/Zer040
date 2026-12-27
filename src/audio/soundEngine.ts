import { RADIO_TRACKS } from '../game/radioData';
import type { RadioTrackId } from '../types/game';
import {
  createMixBus,
  duckMusic,
  stepMixBus,
  type MixBusState,
  type MixCategory,
} from './mixBus';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private initialized = false;
  private activeMode = false;
  private radioTrack: RadioTrackId = 'marimba_market';
  private radioIntervalId: number | null = null;
  private radioPreviewIntervalId: number | null = null;
  private radioPreviewStopId: number | null = null;
  private radioStep = 0;

  private mixBus: MixBusState = createMixBus();
  private lastMixPerfMs = 0;
  private musicBus: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private radioCatBus: GainNode | null = null;
  private uiBus: GainNode | null = null;
  private engineBus: GainNode | null = null;

  private radioBus: GainNode | null = null;
  private radioFilter: BiquadFilterNode | null = null;

  // Continuous synth fallback nodes
  private engineOsc: OscillatorNode | null = null;
  private engineHarmonicOsc: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private rotorOsc: OscillatorNode | null = null;
  private rotorLfo: OscillatorNode | null = null;
  private rotorGain: GainNode | null = null;
  private sirenOsc: OscillatorNode | null = null;
  private sirenLfo: OscillatorNode | null = null;
  private sirenGain: GainNode | null = null;
  private sirenPanner: StereoPannerNode | null = null;

  // Decoded offline .ogg buffers + layered continuous sources
  private oggBuffers: Partial<Record<
    'engine_car' | 'turboprop' | 'rotor' | 'ambience' | 'siren' | 'impact',
    AudioBuffer
  >> = {};
  private oggFetchStarted = false;
  private oggCarSrc: AudioBufferSourceNode | null = null;
  private oggCarGain: GainNode | null = null;
  private oggTurbopropSrc: AudioBufferSourceNode | null = null;
  private oggTurbopropGain: GainNode | null = null;
  private oggRotorSrc: AudioBufferSourceNode | null = null;
  private oggRotorGain: GainNode | null = null;
  private oggSirenSrc: AudioBufferSourceNode | null = null;
  private oggSirenGain: GainNode | null = null;
  private ambienceSrc: AudioBufferSourceNode | null = null;
  private ambienceGain: GainNode | null = null;
  private windSrc: AudioBufferSourceNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private windGain: GainNode | null = null;
  private scrubSrc: AudioBufferSourceNode | null = null;
  private scrubFilter: BiquadFilterNode | null = null;
  private scrubGain: GainNode | null = null;
  private duckUntilPerfMs = 0;
  private lastDistrictId: string | null = null;
  private nextDistrictCuePerfMs = 0;

  public setRadioTrack(track: RadioTrackId): void {
    const changed = this.radioTrack !== track;
    this.radioTrack = track;
    if (changed) {
      this.radioStep = 0;
      this.restartRadioLoop();
    }
  }

  public getRadioTrack(): RadioTrackId {
    return this.radioTrack;
  }

  public stopRadioPreview(): void {
    if (typeof window === 'undefined') return;
    if (this.radioPreviewIntervalId !== null) {
      window.clearInterval(this.radioPreviewIntervalId);
      this.radioPreviewIntervalId = null;
    }
    if (this.radioPreviewStopId !== null) {
      window.clearTimeout(this.radioPreviewStopId);
      this.radioPreviewStopId = null;
    }
  }

  private playWarmRadioStep(
    meta: (typeof RADIO_TRACKS)[number],
    stepIndex: number,
    volScale: number,
  ): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const dest: AudioNode = this.radioFilter ?? this.ctx.destination;
    const noteIdx = meta.pattern[stepIndex % meta.pattern.length];
    const freq = meta.scaleHz[noteIdx % meta.scaleHz.length];
    const bassFreq = meta.bassHz[Math.floor(stepIndex / 2) % meta.bassHz.length];
    const rawLead = meta.leadWave ?? 'sine';
    const leadWave: OscillatorType = rawLead === 'square' ? 'triangle' : rawLead;
    const bassWave: OscillatorType = meta.bassWave === 'sawtooth' ? 'triangle' : (meta.bassWave ?? 'sine');

    if (freq) {
      // Warm marimba/guitar pluck envelope with subtle fifth harmonic
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = leadWave;
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.0008, now);
      gain.gain.linearRampToValueAtTime(0.019 * volScale, now + 0.014);
      gain.gain.exponentialRampToValueAtTime(0.0006, now + 0.24);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(now);
      osc.stop(now + 0.26);

      if (stepIndex % 4 === 0) {
        const pad = this.ctx.createOscillator();
        const padGain = this.ctx.createGain();
        pad.type = 'sine';
        pad.frequency.setValueAtTime(freq * 1.5, now);
        padGain.gain.setValueAtTime(0.0005, now);
        padGain.gain.linearRampToValueAtTime(0.0075 * volScale, now + 0.04);
        padGain.gain.exponentialRampToValueAtTime(0.0004, now + 0.44);
        pad.connect(padGain);
        padGain.connect(dest);
        pad.start(now);
        pad.stop(now + 0.46);
      }
    }

    if (stepIndex % 2 === 0 && bassFreq) {
      const bass = this.ctx.createOscillator();
      const bGain = this.ctx.createGain();
      bass.type = bassWave;
      bass.frequency.setValueAtTime(bassFreq, now);
      bGain.gain.setValueAtTime(0.0008, now);
      bGain.gain.linearRampToValueAtTime(0.022 * volScale, now + 0.02);
      bGain.gain.exponentialRampToValueAtTime(0.0006, now + 0.34);
      bass.connect(bGain);
      bGain.connect(dest);
      bass.start(now);
      bass.stop(now + 0.36);

      // Soft warm kick thump on downbeats
      if (stepIndex % 4 === 0) {
        const kick = this.ctx.createOscillator();
        const kGain = this.ctx.createGain();
        kick.type = 'sine';
        kick.frequency.setValueAtTime(108, now);
        kick.frequency.exponentialRampToValueAtTime(46, now + 0.09);
        kGain.gain.setValueAtTime(0.02 * volScale, now);
        kGain.gain.exponentialRampToValueAtTime(0.0006, now + 0.12);
        kick.connect(kGain);
        kGain.connect(dest);
        kick.start(now);
        kick.stop(now + 0.14);
      }
    }
  }

  public previewRadioTrack(track: RadioTrackId): void {
    this.stopRadioPreview();
    if (typeof window === 'undefined' || this.activeMode || this.muted || track === 'off') return;
    this.unlock();
    if (!this.ctx) return;
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    const meta = RADIO_TRACKS.find((t) => t.id === track);
    if (!meta || meta.bpm <= 0 || meta.pattern.length === 0) return;

    const stepMs = Math.round((60_000 / meta.bpm) / 2);
    let step = 0;
    const playStep = () => {
      if (!this.ctx || this.muted || this.activeMode) {
        this.stopRadioPreview();
        return;
      }
      this.playWarmRadioStep(meta, step, 0.9);
      step += 1;
    };

    playStep();
    this.radioPreviewIntervalId = window.setInterval(playStep, stepMs);
    this.radioPreviewStopId = window.setTimeout(() => this.stopRadioPreview(), 2400);
  }

  private restartRadioLoop(): void {
    if (this.radioIntervalId !== null && typeof window !== 'undefined') {
      window.clearInterval(this.radioIntervalId);
      this.radioIntervalId = null;
    }
    if (typeof window === 'undefined' || !this.activeMode || this.radioTrack === 'off') return;
    const meta = RADIO_TRACKS.find((t) => t.id === this.radioTrack);
    if (!meta || meta.bpm <= 0 || meta.pattern.length === 0) return;

    const stepMs = Math.round((60_000 / meta.bpm) / 2);
    this.radioIntervalId = window.setInterval(() => {
      if (!this.ctx || !this.activeMode || this.muted || this.ctx.state !== 'running') return;
      const ducked = typeof performance !== 'undefined' && performance.now() < this.duckUntilPerfMs;
      const volScale = ducked ? 0.25 : 0.88;
      this.playWarmRadioStep(meta, this.radioStep, volScale);
      this.radioStep = (this.radioStep + 1) % 64;
    }, stepMs);
  }

  public unlock(): void {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }
    try {
      const AudioCtx =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();

      // Category mix buses (values computed by stepMixBus already include master scaling)
      const initialMix = stepMixBus(this.mixBus, 0);
      this.musicBus = this.ctx.createGain();
      this.musicBus.gain.value = initialMix.music;
      this.musicBus.connect(this.ctx.destination);
      this.sfxBus = this.ctx.createGain();
      this.sfxBus.gain.value = initialMix.sfx;
      this.sfxBus.connect(this.ctx.destination);
      this.radioCatBus = this.ctx.createGain();
      this.radioCatBus.gain.value = initialMix.radio;
      this.radioCatBus.connect(this.ctx.destination);
      this.uiBus = this.ctx.createGain();
      this.uiBus.gain.value = initialMix.ui;
      this.uiBus.connect(this.ctx.destination);
      this.engineBus = this.ctx.createGain();
      this.engineBus.gain.value = initialMix.engine;
      this.engineBus.connect(this.ctx.destination);
      this.lastMixPerfMs = typeof performance !== 'undefined' ? performance.now() : Date.now();

      // Warm low-pass + gain bus for radio tracks so notes blend cleanly beneath gameplay
      this.radioFilter = this.ctx.createBiquadFilter();
      this.radioFilter.type = 'lowpass';
      this.radioFilter.frequency.value = 1450;
      this.radioFilter.Q.value = 0.65;
      this.radioBus = this.ctx.createGain();
      this.radioBus.gain.value = 0.85;
      this.radioFilter.connect(this.radioBus);
      this.radioBus.connect(this.musicBus);

      // Car engine synth + 2nd RPM harmonic
      this.engineOsc = this.ctx.createOscillator();
      this.engineOsc.type = 'sawtooth';
      this.engineOsc.frequency.value = 55;
      this.engineHarmonicOsc = this.ctx.createOscillator();
      this.engineHarmonicOsc.type = 'triangle';
      this.engineHarmonicOsc.frequency.value = 110;
      const harmonicGain = this.ctx.createGain();
      harmonicGain.gain.value = 0.42;
      const engineFilter = this.ctx.createBiquadFilter();
      engineFilter.type = 'lowpass';
      engineFilter.frequency.value = 240;
      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0;
      this.engineOsc.connect(engineFilter);
      this.engineHarmonicOsc.connect(harmonicGain);
      harmonicGain.connect(engineFilter);
      engineFilter.connect(this.engineGain);
      this.engineGain.connect(this.engineBus);
      this.engineOsc.start();
      this.engineHarmonicOsc.start();

      // Helicopter / prop rotor synth
      this.rotorOsc = this.ctx.createOscillator();
      this.rotorOsc.type = 'triangle';
      this.rotorOsc.frequency.value = 48;
      this.rotorGain = this.ctx.createGain();
      this.rotorGain.gain.value = 0;
      this.rotorLfo = this.ctx.createOscillator();
      this.rotorLfo.type = 'sine';
      this.rotorLfo.frequency.value = 14;
      const rotorLfoGain = this.ctx.createGain();
      rotorLfoGain.gain.value = 0.03;
      this.rotorLfo.connect(rotorLfoGain);
      rotorLfoGain.connect(this.rotorGain.gain);
      this.rotorOsc.connect(this.rotorGain);
      this.rotorGain.connect(this.engineBus);
      this.rotorOsc.start();
      this.rotorLfo.start();

      // Stereo-panned Police/Directorate siren bus
      this.sirenPanner = typeof this.ctx.createStereoPanner === 'function' ? this.ctx.createStereoPanner() : null;
      if (this.sirenPanner) {
        this.sirenPanner.pan.value = 0;
        this.sirenPanner.connect(this.sfxBus);
      }

      // Police siren synth
      this.sirenOsc = this.ctx.createOscillator();
      this.sirenOsc.type = 'sine';
      this.sirenOsc.frequency.value = 720;
      this.sirenLfo = this.ctx.createOscillator();
      this.sirenLfo.type = 'sine';
      this.sirenLfo.frequency.value = 1.6;
      const sirenLfoGain = this.ctx.createGain();
      sirenLfoGain.gain.value = 220;
      this.sirenLfo.connect(sirenLfoGain);
      sirenLfoGain.connect(this.sirenOsc.frequency);
      this.sirenGain = this.ctx.createGain();
      this.sirenGain.gain.value = 0;
      this.sirenOsc.connect(this.sirenGain);
      this.sirenGain.connect(this.sirenPanner ?? this.sfxBus);
      this.sirenOsc.start();
      this.sirenLfo.start();

      // Ambience bus (starts silent until gameplay active; ducked -9 dB on warning cues only)
      this.ambienceGain = this.ctx.createGain();
      this.ambienceGain.gain.value = 0;
      this.ambienceGain.connect(this.sfxBus);

      // Synthesized 2s pink-tinted airflow buffer for dynamic speed & proximity wind roar ($0 external files)
      const windSampleCount = Math.max(4096, Math.round(this.ctx.sampleRate * 2));
      const windBuf = this.ctx.createBuffer(1, windSampleCount, this.ctx.sampleRate);
      const windData = windBuf.getChannelData(0);
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      for (let i = 0; i < windSampleCount; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.95 * b2 + white * 0.048;
        windData[i] = (b0 + b1 + b2 + white * 0.14) * 0.45;
      }
      // Smooth loop seam fade over 256 samples
      for (let i = 0; i < 256; i++) {
        const w = i / 256;
        windData[i] = windData[i] * w + windData[windSampleCount - 256 + i] * (1 - w);
      }
      this.windFilter = this.ctx.createBiquadFilter();
      this.windFilter.type = 'bandpass';
      this.windFilter.frequency.value = 340;
      this.windFilter.Q.value = 1.25;
      this.windGain = this.ctx.createGain();
      this.windGain.gain.value = 0;
      this.windSrc = this.ctx.createBufferSource();
      this.windSrc.buffer = windBuf;
      this.windSrc.loop = true;
      this.windSrc.connect(this.windFilter);
      this.windFilter.connect(this.windGain);
      this.windGain.connect(this.sfxBus);
      this.windSrc.start();

      // Surface-aware tyre scrub loop (gravel crunch vs tarmac squeal)
      this.scrubFilter = this.ctx.createBiquadFilter();
      this.scrubFilter.type = 'bandpass';
      this.scrubFilter.frequency.value = 880;
      this.scrubFilter.Q.value = 1.8;
      this.scrubGain = this.ctx.createGain();
      this.scrubGain.gain.value = 0;
      this.scrubSrc = this.ctx.createBufferSource();
      this.scrubSrc.buffer = windBuf;
      this.scrubSrc.loop = true;
      this.scrubSrc.connect(this.scrubFilter);
      this.scrubFilter.connect(this.scrubGain);
      this.scrubGain.connect(this.sfxBus);
      this.scrubSrc.start();

      this.initialized = true;
      void this.loadOfflineAudioAssets();
    } catch {
      // Ignore audio failures on restricted browsers
    }
  }

  private async loadOfflineAudioAssets(): Promise<void> {
    if (this.oggFetchStarted || !this.ctx || typeof fetch !== 'function') return;
    this.oggFetchStarted = true;

    const manifest: Array<
      ['engine_car' | 'turboprop' | 'rotor' | 'ambience' | 'siren' | 'impact', string]
    > = [
      ['engine_car', '/audio/engine_car_loop.ogg'],
      ['turboprop', '/audio/turboprop_loop.ogg'],
      ['rotor', '/audio/rotor_loop.ogg'],
      ['ambience', '/audio/ambience_malawi_loop.ogg'],
      ['siren', '/audio/siren_wail_loop.ogg'],
      ['impact', '/audio/impact_crash.ogg'],
    ];

    await Promise.all(
      manifest.map(async ([key, url]) => {
        try {
          if (!this.ctx) return;
          const res = await fetch(url);
          if (!res.ok) return;
          const arr = await res.arrayBuffer();
          const buf = await this.ctx.decodeAudioData(arr);
          this.oggBuffers[key] = buf;
          this.attachLoopBuffer(key, buf);
        } catch {
          // Graceful fallback: keep pure Web Audio synth active if offline decode unsupported
        }
      }),
    );
  }

  private attachLoopBuffer(
    key: 'engine_car' | 'turboprop' | 'rotor' | 'ambience' | 'siren' | 'impact',
    buf: AudioBuffer,
  ): void {
    if (!this.ctx || key === 'impact') return;

    if (key === 'ambience' && !this.ambienceSrc && this.ambienceGain) {
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      src.connect(this.ambienceGain);
      src.start();
      this.ambienceSrc = src;
      return;
    }

    const makeLoop = (targetAssign: (src: AudioBufferSourceNode, g: GainNode) => void, dest?: AudioNode) => {
      if (!this.ctx) return;
      const g = this.ctx.createGain();
      g.gain.value = 0;
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      src.connect(g);
      g.connect(dest ?? this.ctx.destination);
      src.start();
      targetAssign(src, g);
    };

    if (key === 'engine_car' && !this.oggCarSrc) {
      makeLoop((s, g) => {
        this.oggCarSrc = s;
        this.oggCarGain = g;
      }, this.engineBus ?? this.ctx.destination);
    } else if (key === 'turboprop' && !this.oggTurbopropSrc) {
      makeLoop((s, g) => {
        this.oggTurbopropSrc = s;
        this.oggTurbopropGain = g;
      }, this.engineBus ?? this.ctx.destination);
    } else if (key === 'rotor' && !this.oggRotorSrc) {
      makeLoop((s, g) => {
        this.oggRotorSrc = s;
        this.oggRotorGain = g;
      }, this.engineBus ?? this.ctx.destination);
    } else if (key === 'siren' && !this.oggSirenSrc) {
      makeLoop((s, g) => {
        this.oggSirenSrc = s;
        this.oggSirenGain = g;
      }, this.sirenPanner ?? this.sfxBus ?? this.ctx.destination);
    }
  }

  /**
   * Ducks background ambience by ~9 dB (~0.35x) ONLY during high-priority warning cues
   * (pull-over orders, roadblock alarms, low airframe health, MG lock, SAM lock, pedestrian warnings).
   * Never invoked by PerformanceGovernor or thermal/FPS throttling.
   */
  public setCategoryGain(category: MixCategory, gain: number): void {
    if (!Number.isFinite(gain)) return;
    this.mixBus.gains[category] = Math.max(0, Math.min(1, gain));
    this.applyMixBus(0);
  }

  public getCategoryGains(): Record<MixCategory, number> {
    return { ...this.mixBus.gains };
  }

  public duckMusicFor(durationSec = 1.6, targetGain = 0.28): void {
    duckMusic(this.mixBus, durationSec, targetGain);
    this.applyMixBus(0);
  }

  private applyMixBus(dtSec: number): void {
    const out = stepMixBus(this.mixBus, dtSec);
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.musicBus?.gain.setTargetAtTime(out.music, now, 0.06);
    this.sfxBus?.gain.setTargetAtTime(out.sfx, now, 0.05);
    this.radioCatBus?.gain.setTargetAtTime(out.radio, now, 0.05);
    this.uiBus?.gain.setTargetAtTime(out.ui, now, 0.04);
    this.engineBus?.gain.setTargetAtTime(out.engine, now, 0.05);
  }

  private getCategoryNode(category: Exclude<MixCategory, 'master'>): AudioNode {
    if (category === 'music') return this.musicBus ?? this.ctx!.destination;
    if (category === 'radio') return this.radioCatBus ?? this.ctx!.destination;
    if (category === 'ui') return this.uiBus ?? this.ctx!.destination;
    if (category === 'engine') return this.engineBus ?? this.ctx!.destination;
    return this.sfxBus ?? this.ctx!.destination;
  }

  public triggerWarningDuck(durationSec = 1.6): void {
    if (!this.ctx || this.muted || !this.ambienceGain) return;
    const nowPerf = typeof performance !== 'undefined' ? performance.now() : Date.now();
    this.duckUntilPerfMs = Math.max(this.duckUntilPerfMs, nowPerf + durationSec * 1000);
    duckMusic(this.mixBus, durationSec, 0.28);
    this.applyMixBus(0);
    const now = this.ctx.currentTime;
    const duckedLevel = this.activeMode ? 0.08 * 0.35 : 0; // -9.1 dB
    this.ambienceGain.gain.setTargetAtTime(duckedLevel, now, 0.04);
  }

  public setMuted(m: boolean): void {
    this.muted = m;
    if (m) {
      this.silenceContinuous();
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public silenceContinuous(): void {
    this.activeMode = false;
    this.stopRadioPreview();
    this.restartRadioLoop();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.engineGain?.gain.setTargetAtTime(0, now, 0.05);
    this.rotorGain?.gain.setTargetAtTime(0, now, 0.05);
    this.sirenGain?.gain.setTargetAtTime(0, now, 0.05);
    this.oggCarGain?.gain.setTargetAtTime(0, now, 0.05);
    this.oggTurbopropGain?.gain.setTargetAtTime(0, now, 0.05);
    this.oggRotorGain?.gain.setTargetAtTime(0, now, 0.05);
    this.oggSirenGain?.gain.setTargetAtTime(0, now, 0.05);
    this.ambienceGain?.gain.setTargetAtTime(0, now, 0.08);
    this.windGain?.gain.setTargetAtTime(0, now, 0.06);
    this.scrubGain?.gain.setTargetAtTime(0, now, 0.06);
  }

  public playBackfirePop(): void {
    if (!this.ctx || !this.initialized || this.muted) return;
    try {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(145, now);
      osc.frequency.exponentialRampToValueAtTime(42, now + 0.14);
      gain.gain.setValueAtTime(0.11, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
      osc.connect(gain);
      gain.connect(this.engineBus ?? this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.16);
    } catch {
      // Ignore transient Web Audio errors
    }
  }

  public updateContinuous(params: {
    active: boolean;
    mode: 'car' | 'dornier228' | 'gazelle' | 'puma';
    speedRatio: number;
    pursuitLevel: number;
    altitudeM: number;
    cargoRatio?: number;
    sirenActive?: boolean;
    sirenPan?: number;
    sirenDoppler?: number;
    tyreScrub?: number;
    surfaceType?: 'tarmac' | 'gravel' | 'air';
    proximityRush?: number;
    rainWetness?: number;
  }): void {
    const sirenOn = Boolean(params.sirenActive || params.pursuitLevel > 0);
    if (!this.ctx || !this.initialized || this.muted || (!params.active && !sirenOn)) {
      this.silenceContinuous();
      return;
    }
    const wasActive = this.activeMode;
    this.activeMode = true;
    if (!wasActive) {
      this.restartRadioLoop();
    }
    const now = this.ctx.currentTime;
    const nowPerf = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const mixDt = Math.min(0.25, Math.max(0, (nowPerf - this.lastMixPerfMs) / 1000));
    this.lastMixPerfMs = nowPerf;
    if (params.pursuitLevel > 0) {
      duckMusic(this.mixBus, 0.5, 0.42);
    }
    this.applyMixBus(mixDt);
    const isDucked = nowPerf < this.duckUntilPerfMs;
    const targetAmbience = isDucked ? 0.08 * 0.35 : 0.08;
    this.ambienceGain?.gain.setTargetAtTime(params.active ? targetAmbience : 0.04, now, 0.14);

    if (!params.active) {
      this.engineGain?.gain.setTargetAtTime(0, now, 0.05);
      this.oggCarGain?.gain.setTargetAtTime(0, now, 0.05);
      this.rotorGain?.gain.setTargetAtTime(0, now, 0.06);
      this.oggTurbopropGain?.gain.setTargetAtTime(0, now, 0.06);
      this.oggRotorGain?.gain.setTargetAtTime(0, now, 0.06);
      this.scrubGain?.gain.setTargetAtTime(0, now, 0.06);
    } else if (params.mode === 'car') {
      // Virtual 5-speed gear cadence so acceleration shifts audibly through RPM bands
      const clampedSpd = Math.max(0, Math.min(1.2, params.speedRatio));
      const gearScaled = clampedSpd * 4.4;
      const gearFrac = gearScaled - Math.floor(gearScaled);
      const rpmNorm = Math.min(1.15, 0.28 + gearFrac * 0.62 + clampedSpd * 0.25);
      const freq = 48 + rpmNorm * 92;
      const hasOggCar = Boolean(this.oggCarGain && this.oggCarSrc);
      this.engineOsc?.frequency.setTargetAtTime(freq, now, 0.045);
      this.engineHarmonicOsc?.frequency.setTargetAtTime(freq * 2.02, now, 0.045);
      this.engineGain?.gain.setTargetAtTime(
        (hasOggCar ? 0.012 : 0.025) + rpmNorm * (hasOggCar ? 0.022 : 0.046),
        now,
        0.05,
      );
      if (this.oggCarSrc && this.oggCarGain) {
        this.oggCarSrc.playbackRate.setTargetAtTime(0.76 + rpmNorm * 0.78, now, 0.05);
        this.oggCarGain.gain.setTargetAtTime(0.05 + clampedSpd * 0.09, now, 0.06);
      }
      this.rotorGain?.gain.setTargetAtTime(0, now, 0.08);
      this.oggTurbopropGain?.gain.setTargetAtTime(0, now, 0.08);
      this.oggRotorGain?.gain.setTargetAtTime(0, now, 0.08);

      // Surface-aware tyre scrub + wet-tarmac rain hiss
      if (this.scrubGain && this.scrubFilter) {
        const scrub = Math.max(0, Math.min(1, params.tyreScrub ?? 0));
        const wetHiss =
          params.surfaceType !== 'air'
            ? Math.max(0, Math.min(1, params.rainWetness ?? 0)) * Math.min(1, clampedSpd * 1.1) * 0.52
            : 0;
        const combined = Math.max(scrub, wetHiss);
        if (combined > 0.05 && params.surfaceType !== 'air') {
          const isGravel = params.surfaceType === 'gravel';
          const isWetDominant = wetHiss > scrub && !isGravel;
          this.scrubFilter.frequency.setTargetAtTime(isGravel ? 420 : isWetDominant ? 2150 : 1220, now, 0.05);
          this.scrubFilter.Q.setTargetAtTime(isGravel ? 0.85 : isWetDominant ? 0.65 : 2.6, now, 0.05);
          this.scrubGain.gain.setTargetAtTime(
            combined * (isGravel ? 0.065 : isWetDominant ? 0.038 : 0.045),
            now,
            0.05,
          );
        } else {
          this.scrubGain.gain.setTargetAtTime(0, now, 0.06);
        }
      }
    } else if (params.mode === 'dornier228') {
      // Twin-turboprop crisp drone + prop harmonic
      const propFreq = 74 + params.speedRatio * 52;
      const propBeat = 18 + params.speedRatio * 10;
      const hasOggProp = Boolean(this.oggTurbopropGain && this.oggTurbopropSrc);
      if (this.rotorOsc && this.rotorOsc.type !== 'sawtooth') {
        this.rotorOsc.type = 'sawtooth';
      }
      this.rotorOsc?.frequency.setTargetAtTime(propFreq, now, 0.08);
      this.rotorLfo?.frequency.setTargetAtTime(propBeat, now, 0.08);
      this.rotorGain?.gain.setTargetAtTime((hasOggProp ? 0.02 : 0.042) + params.speedRatio * 0.014, now, 0.08);
      if (this.oggTurbopropSrc && this.oggTurbopropGain) {
        this.oggTurbopropSrc.playbackRate.setTargetAtTime(0.84 + params.speedRatio * 0.36, now, 0.08);
        this.oggTurbopropGain.gain.setTargetAtTime(0.075 + params.speedRatio * 0.045, now, 0.08);
      }
      this.engineGain?.gain.setTargetAtTime(0, now, 0.05);
      this.oggCarGain?.gain.setTargetAtTime(0, now, 0.05);
      this.oggRotorGain?.gain.setTargetAtTime(0, now, 0.08);
    } else if (params.mode === 'puma') {
      // Heavy transport 4-blade deep rotor thump, weighted slightly when carrying cargo
      const loadBoost = Math.max(0, Math.min(1, params.cargoRatio ?? 0));
      const baseHz = 36 + params.speedRatio * 10;
      const bladeHz = 9.2 + Math.min(1, params.speedRatio + loadBoost * 0.25) * 5.2;
      const hasOggRotor = Boolean(this.oggRotorGain && this.oggRotorSrc);
      if (this.rotorOsc && this.rotorOsc.type !== 'triangle') {
        this.rotorOsc.type = 'triangle';
      }
      this.rotorOsc?.frequency.setTargetAtTime(baseHz, now, 0.09);
      this.rotorLfo?.frequency.setTargetAtTime(bladeHz, now, 0.09);
      this.rotorGain?.gain.setTargetAtTime((hasOggRotor ? 0.026 : 0.062) + loadBoost * 0.012, now, 0.09);
      if (this.oggRotorSrc && this.oggRotorGain) {
        this.oggRotorSrc.playbackRate.setTargetAtTime(0.82 + params.speedRatio * 0.22 - loadBoost * 0.05, now, 0.09);
        this.oggRotorGain.gain.setTargetAtTime(0.095 + loadBoost * 0.025, now, 0.09);
      }
      this.engineGain?.gain.setTargetAtTime(0, now, 0.05);
      this.oggCarGain?.gain.setTargetAtTime(0, now, 0.05);
      this.oggTurbopropGain?.gain.setTargetAtTime(0, now, 0.08);
    } else {
      // Agile Gazelle light Fenestron helicopter
      const baseHz = 52 + params.speedRatio * 14;
      const bladeHz = 13.5 + Math.min(1, params.speedRatio + params.altitudeM * 0.02) * 7.5;
      const hasOggRotor = Boolean(this.oggRotorGain && this.oggRotorSrc);
      if (this.rotorOsc && this.rotorOsc.type !== 'triangle') {
        this.rotorOsc.type = 'triangle';
      }
      this.rotorOsc?.frequency.setTargetAtTime(baseHz, now, 0.08);
      this.rotorLfo?.frequency.setTargetAtTime(bladeHz, now, 0.08);
      this.rotorGain?.gain.setTargetAtTime(hasOggRotor ? 0.022 : 0.052, now, 0.08);
      if (this.oggRotorSrc && this.oggRotorGain) {
        this.oggRotorSrc.playbackRate.setTargetAtTime(1.06 + params.speedRatio * 0.28, now, 0.08);
        this.oggRotorGain.gain.setTargetAtTime(0.08, now, 0.08);
      }
      this.engineGain?.gain.setTargetAtTime(0, now, 0.05);
      this.oggCarGain?.gain.setTargetAtTime(0, now, 0.05);
      this.oggTurbopropGain?.gain.setTargetAtTime(0, now, 0.08);
    }

    if (sirenOn) {
      const pan = Math.max(-1, Math.min(1, params.sirenPan ?? 0));
      const doppler = Math.max(0.78, Math.min(1.25, params.sirenDoppler ?? 1));
      if (this.sirenPanner) {
        this.sirenPanner.pan.setTargetAtTime(pan, now, 0.08);
      }
      this.sirenOsc?.frequency.setTargetAtTime(720 * doppler, now, 0.09);
      this.oggSirenSrc?.playbackRate.setTargetAtTime(doppler, now, 0.09);
      const hasOggSiren = Boolean(this.oggSirenGain);
      this.sirenGain?.gain.setTargetAtTime(hasOggSiren ? 0.015 : 0.032, now, 0.12);
      this.oggSirenGain?.gain.setTargetAtTime(0.052, now, 0.12);
    } else {
      this.sirenGain?.gain.setTargetAtTime(0, now, 0.12);
      this.oggSirenGain?.gain.setTargetAtTime(0, now, 0.12);
    }

    // Dynamic airflow & proximity wind roar inspired by high-speed proximity flight
    if (this.windGain && this.windFilter) {
      const spd = Math.max(0, Math.min(1.2, params.speedRatio));
      const prox = Math.max(0, Math.min(1, params.proximityRush ?? 0));
      const rushActive = params.active && (spd > 0.35 || prox > 0.08);
      if (rushActive) {
        const windLevel = Math.max(0, spd - 0.32) * 0.048 + prox * 0.042;
        const cutoffHz = 260 + spd * 680 + prox * 520;
        this.windFilter.frequency.setTargetAtTime(cutoffHz, now, 0.07);
        this.windGain.gain.setTargetAtTime(Math.min(0.085, windLevel), now, 0.07);
      } else {
        this.windGain.gain.setTargetAtTime(0, now, 0.08);
      }
    }
  }

  private playDecodedImpact(volume = 0.24, playbackRate = 1): void {
    if (!this.ctx || this.muted) return;
    const buf = this.oggBuffers.impact;
    if (!buf) return;
    try {
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.playbackRate.value = playbackRate;
      const g = this.ctx.createGain();
      g.gain.value = volume;
      src.connect(g);
      g.connect(this.sfxBus ?? this.ctx.destination);
      src.start();
    } catch {
      // Ignore transient playback error
    }
  }

  public playChime(type: 'offence' | 'success' | 'warning' | 'radio' | 'crash' | 'shot'): void {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;

    if (type === 'offence') {
      this.tone(880, 'square', 0.09, 0.08, now, undefined, 'sfx');
      this.tone(660, 'square', 0.12, 0.08, now + 0.1, undefined, 'sfx');
    } else if (type === 'success') {
      this.tone(523.25, 'triangle', 0.1, 0.08, now, undefined, 'ui');
      this.tone(659.25, 'triangle', 0.1, 0.08, now + 0.09, undefined, 'ui');
      this.tone(783.99, 'triangle', 0.18, 0.09, now + 0.18, undefined, 'ui');
    } else if (type === 'warning') {
      this.triggerWarningDuck(1.5);
      this.tone(940, 'sawtooth', 0.07, 0.06, now, undefined, 'sfx');
      this.tone(940, 'sawtooth', 0.07, 0.06, now + 0.12, undefined, 'sfx');
    } else if (type === 'radio') {
      this.tone(1450, 'sine', 0.04, 0.03, now, undefined, 'radio');
    } else if (type === 'crash') {
      this.playDecodedImpact(0.28, 0.96);
      this.tone(95, 'sawtooth', 0.22, 0.14, now, 35, 'sfx');
    } else if (type === 'shot') {
      this.tone(240, 'sawtooth', 0.14, 0.1, now, 65, 'sfx');
    }
  }

  public playRing(tier: 'route' | 'blue' | 'gold' | 'purple', combo: number): void {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const step = Math.min(8, Math.max(0, combo - 1));
    const base = tier === 'purple' ? 660 : tier === 'gold' ? 587.33 : tier === 'route' ? 554.37 : 493.88;
    const freq = base * Math.pow(1.06, step);
    this.tone(freq, 'sine', 0.11, 0.085, now);
    this.tone(freq * 1.5, 'triangle', 0.16, 0.075, now + 0.055);
    if (tier === 'purple' || combo === 3 || combo === 5) {
      this.tone(freq * 2.0, 'sine', 0.2, 0.065, now + 0.11);
    }
  }

  public playRingMiss(): void {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    this.tone(330, 'triangle', 0.12, 0.06, now, 180);
  }

  public playImpact(kind: 'cone' | 'pothole' | 'splash' | 'scrape' | 'hard' | 'recover'): void {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    if (kind === 'cone') {
      this.tone(360, 'triangle', 0.08, 0.07, now, 160);
    } else if (kind === 'pothole') {
      this.tone(130, 'sine', 0.16, 0.12, now, 48);
      this.tone(210, 'triangle', 0.09, 0.06, now + 0.03, 90);
    } else if (kind === 'splash') {
      this.tone(520, 'sawtooth', 0.14, 0.05, now, 220);
      this.tone(280, 'triangle', 0.14, 0.07, now + 0.02, 120);
    } else if (kind === 'scrape') {
      this.playDecodedImpact(0.14, 1.35);
      this.tone(420, 'sawtooth', 0.18, 0.07, now, 190);
      this.tone(740, 'square', 0.12, 0.03, now + 0.02, 340);
    } else if (kind === 'hard') {
      this.playDecodedImpact(0.32, 0.92);
      this.tone(110, 'sawtooth', 0.25, 0.15, now, 38);
      this.tone(220, 'square', 0.14, 0.08, now, 72);
    } else if (kind === 'recover') {
      this.tone(440, 'sine', 0.09, 0.06, now);
      this.tone(587.33, 'sine', 0.14, 0.07, now + 0.08);
    }
  }

  public playCaptureAttempt(): void {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    this.tone(620, 'square', 0.07, 0.06, now);
    this.tone(780, 'square', 0.09, 0.06, now + 0.09);
  }

  public playPlateScan(confirmed: boolean): void {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    if (confirmed) {
      this.tone(740, 'sine', 0.08, 0.07, now);
      this.tone(987.77, 'sine', 0.14, 0.08, now + 0.09);
    } else {
      this.tone(240, 'sawtooth', 0.14, 0.07, now, 160);
    }
  }

  public playHandoffPing(): void {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    this.tone(880, 'triangle', 0.08, 0.07, now);
    this.tone(1174.66, 'triangle', 0.16, 0.08, now + 0.08);
  }

  public playEngineStart(kind: 'dornier228' | 'gazelle' | 'puma'): void {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const startFreq = kind === 'dornier228' ? 68 : kind === 'puma' ? 54 : 74;
    const peakFreq = kind === 'dornier228' ? 195 : kind === 'puma' ? 148 : 210;
    this.tone(startFreq, 'sawtooth', 0.45, 0.055, now, startFreq * 1.45, 'engine');
    this.tone(startFreq * 1.35, 'triangle', 0.85, 0.065, now + 0.35, peakFreq, 'engine');
    this.tone(587.33, 'sine', 0.14, 0.06, now + 1.25, undefined, 'engine');
  }

  public playEngineShutdown(kind: 'dornier228' | 'gazelle' | 'puma'): void {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const startFreq = kind === 'dornier228' ? 165 : kind === 'puma' ? 132 : 178;
    this.tone(startFreq, 'triangle', 0.95, 0.065, now, 38, 'engine');
    this.tone(startFreq * 0.5, 'sine', 1.1, 0.05, now + 0.1, 28, 'engine');
  }

  public playMgWarning(): void {
    if (!this.ctx || this.muted) return;
    this.triggerWarningDuck(1.3);
    const now = this.ctx.currentTime;
    this.tone(1040, 'square', 0.055, 0.055, now);
    this.tone(1040, 'square', 0.055, 0.055, now + 0.09);
  }

  public playSamLockTick(countdownSec: number): void {
    if (!this.ctx || this.muted) return;
    this.triggerWarningDuck(1.2);
    const now = this.ctx.currentTime;
    const pitch = countdownSec < 1.3 ? 1320 : 980;
    this.tone(pitch, 'sine', 0.075, 0.065, now);
  }

  public playSamLaunch(): void {
    if (!this.ctx || this.muted) return;
    this.triggerWarningDuck(1.8);
    const now = this.ctx.currentTime;
    this.tone(320, 'sawtooth', 0.28, 0.11, now, 58);
    this.tone(140, 'triangle', 0.32, 0.1, now + 0.06, 42);
  }

  public playShieldGain(): void {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    this.tone(523.25, 'sine', 0.09, 0.07, now);
    this.tone(659.25, 'sine', 0.09, 0.07, now + 0.07);
    this.tone(987.77, 'triangle', 0.18, 0.08, now + 0.14);
  }

  public playShieldBreak(): void {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    this.tone(880, 'sawtooth', 0.16, 0.09, now, 180);
    this.tone(360, 'triangle', 0.22, 0.08, now + 0.06, 90);
  }

  public playUnlockChime(): void {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    this.tone(587.33, 'triangle', 0.08, 0.065, now, undefined, 'ui');
    this.tone(739.99, 'triangle', 0.09, 0.065, now + 0.07, undefined, 'ui');
    this.tone(880, 'sine', 0.16, 0.08, now + 0.14, undefined, 'ui');
    this.tone(1174.66, 'sine', 0.22, 0.075, now + 0.21, undefined, 'ui');
  }

  public playStoryCueTone(): void {
    if (!this.ctx || this.muted) return;
    this.triggerWarningDuck(2.0);
    const now = this.ctx.currentTime;
    this.tone(440, 'sine', 0.09, 0.045, now, undefined, 'radio');
    this.tone(659.25, 'sine', 0.14, 0.045, now + 0.07, undefined, 'radio');
  }

  public updateDistrictAmbience(districtId: string, timeOfDay: string, altitudeM: number): void {
    if (!this.ctx || !this.activeMode || this.muted || this.ctx.state !== 'running') return;
    if (altitudeM > 14) return;
    const perfNow = typeof performance !== 'undefined' ? performance.now() : 0;
    if (perfNow < this.duckUntilPerfMs) return;

    const changed = districtId !== this.lastDistrictId;
    if (!changed && perfNow < this.nextDistrictCuePerfMs) return;

    this.lastDistrictId = districtId;
    this.nextDistrictCuePerfMs = perfNow + (changed ? 3800 : 6200);
    const now = this.ctx.currentTime;
    const nightScale = timeOfDay === 'night' ? 0.65 : 1.0;
    const baseVol = (changed ? 0.022 : 0.012) * nightScale;

    if (districtId === 'oldTown') {
      this.tone(392, 'triangle', 0.11, baseVol, now);
      this.tone(523.25, 'sine', 0.13, baseVol * 0.85, now + 0.11);
    } else if (districtId === 'capitalCentre') {
      this.tone(659.25, 'sine', 0.09, baseVol, now);
      this.tone(880, 'sine', 0.15, baseVol * 0.9, now + 0.09);
    } else if (districtId === 'westRail') {
      this.tone(146.83, 'sawtooth', 0.24, baseVol * 0.75, now);
      this.tone(220, 'triangle', 0.24, baseVol * 0.6, now + 0.02);
    } else if (districtId === 'eastbank') {
      this.tone(329.63, 'sine', 0.22, baseVol * 0.85, now);
      this.tone(493.88, 'sine', 0.28, baseVol * 0.65, now + 0.08);
    } else if (districtId === 'northernGateway') {
      this.tone(783.99, 'triangle', 0.07, baseVol * 0.75, now);
    } else if (districtId === 'southgate') {
      this.tone(293.66, 'triangle', 0.14, baseVol * 0.8, now);
      this.tone(440, 'sine', 0.16, baseVol * 0.7, now + 0.1);
    }
  }

  private tone(
    freq: number,
    type: OscillatorType,
    duration: number,
    volume: number,
    startTime: number,
    endFreq?: number,
    category: Exclude<MixCategory, 'master'> = 'sfx',
  ): void {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), startTime + duration);
    }
    gain.gain.setValueAtTime(volume, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);
    osc.connect(gain);
    gain.connect(this.getCategoryNode(category));
    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }
}

export const soundEngine = new SoundEngine();

import { SCORCHERS_STADIUM_CENTER } from './stadiumState';
import { LANDMARKS } from './worldData';

export type TireSurfaceKind = 'tarmac' | 'mountainGravel' | 'gravel' | 'wet';

/**
 * Spatial City Soundscape & Surface-Specific Tire Audio (100% procedural Web Audio API).
 * Gracefully no-ops in headless/SSR environments without AudioContext.
 */
export class SpatialCityAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private marketGain: GainNode | null = null;
  private cricketGain: GainNode | null = null;
  private lakeGain: GainNode | null = null;
  private stadiumGain: GainNode | null = null;
  private tireGain: GainNode | null = null;
  private tireFilter: BiquadFilterNode | null = null;
  private tunnelHumGain: GainNode | null = null;
  private tunnelHumFilter: BiquadFilterNode | null = null;
  private unlocked = false;
  private muted = false;

  public unlock(): void {
    if (this.unlocked || typeof window === 'undefined') return;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    try {
      const ctx = new AudioCtx();
      this.ctx = ctx;
      const master = ctx.createGain();
      master.gain.value = this.muted ? 0 : 0.28;
      master.connect(ctx.destination);
      this.masterGain = master;

      // Create reusable 2-second white noise buffer
      const bufferSize = ctx.sampleRate * 2;
      const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      const makeNoiseBed = (filterType: BiquadFilterType, freq: number, q: number): { gain: GainNode; filter: BiquadFilterNode } => {
        const src = ctx.createBufferSource();
        src.buffer = noiseBuffer;
        src.loop = true;
        const filter = ctx.createBiquadFilter();
        filter.type = filterType;
        filter.frequency.value = freq;
        filter.Q.value = q;
        const gain = ctx.createGain();
        gain.gain.value = 0;
        src.connect(filter);
        filter.connect(gain);
        gain.connect(master);
        src.start();
        return { gain, filter };
      };

      // 1. Market chatter ambient hum (warm band-pass murmur)
      this.marketGain = makeNoiseBed('bandpass', 620, 1.8).gain;

      // 2. Lake Malawi gentle shoreline surf
      const lake = makeNoiseBed('lowpass', 360, 0.7);
      const surfLfo = ctx.createOscillator();
      const surfLfoGain = ctx.createGain();
      surfLfo.frequency.value = 0.14;
      surfLfoGain.gain.value = 160;
      surfLfo.connect(surfLfoGain);
      surfLfoGain.connect(lake.filter.frequency);
      surfLfo.start();
      this.lakeGain = lake.gain;

      // 3. Scorchers stadium crowd roar / chant swell
      this.stadiumGain = makeNoiseBed('bandpass', 480, 0.85).gain;

      // 4. Highland night crickets (pulsed high tone)
      const cOsc = ctx.createOscillator();
      cOsc.type = 'sine';
      cOsc.frequency.value = 4180;
      const cMod = ctx.createOscillator();
      cMod.frequency.value = 16;
      const cModGain = ctx.createGain();
      cModGain.gain.value = 0.04;
      const cGain = ctx.createGain();
      cGain.gain.value = 0;
      cMod.connect(cModGain);
      cModGain.connect(cGain.gain);
      cOsc.connect(cGain);
      cGain.connect(master);
      cOsc.start();
      cMod.start();
      this.cricketGain = cGain;

      // 5. Continuous surface-specific tire noise
      const tire = makeNoiseBed('bandpass', 900, 1.2);
      this.tireGain = tire.gain;
      this.tireFilter = tire.filter;

      // 6. Enclosed mountain tunnel resonance / air-hum reflection bed
      const tunnelHum = makeNoiseBed('lowpass', 240, 1.8);
      this.tunnelHumGain = tunnelHum.gain;
      this.tunnelHumFilter = tunnelHum.filter;

      this.unlocked = true;
    } catch {
      // Ignore Web Audio creation issues
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.28, this.ctx.currentTime, 0.08);
    }
  }

  public update(opts: {
    playerX: number;
    playerZ: number;
    playerSpeedMs: number;
    surface: TireSurfaceKind;
    drivingCar: boolean;
    nightFactor: number;
    paused: boolean;
    goalSurge: boolean;
    inTunnel?: boolean;
    tunnelWet?: boolean;
  }): void {
    if (!this.unlocked || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const activeScale = opts.paused || this.muted ? 0 : 1;
    const inTunnel = Boolean(opts.inTunnel);
    // Duck exterior world ambiance when enclosed inside rock walls
    const exteriorScale = activeScale * (inTunnel ? 0.22 : 1.0);

    // Distance to Capital / Waterfront markets
    const dCapMkt = Math.hypot(opts.playerX - LANDMARKS.markets[0].x, opts.playerZ - LANDMARKS.markets[0].z);
    const dShoreMkt = Math.hypot(opts.playerX - LANDMARKS.markets[1].x, opts.playerZ - LANDMARKS.markets[1].z);
    const mktProx = Math.max(0, 1 - Math.min(dCapMkt, dShoreMkt) / 95);
    this.marketGain?.gain.setTargetAtTime(mktProx * 0.095 * exteriorScale, now, 0.25);

    // Distance to Lake Malawi shoreline (x ~ 218 eastbound)
    const lakeProx = opts.playerX > 120 ? Math.min(1, (opts.playerX - 120) / 110) : 0;
    this.lakeGain?.gain.setTargetAtTime(lakeProx * 0.14 * exteriorScale, now, 0.35);

    // Distance to Scorchers Stadium
    const dStad = Math.hypot(opts.playerX - SCORCHERS_STADIUM_CENTER.x, opts.playerZ - SCORCHERS_STADIUM_CENTER.z);
    const stadProx = Math.max(0, 1 - dStad / 240);
    const stadVol = stadProx * (opts.goalSurge ? 0.32 : 0.12) * exteriorScale;
    this.stadiumGain?.gain.setTargetAtTime(stadVol, now, 0.2);

    // Highland crickets at night / elevated hills
    const inHighlands = opts.playerX < -85 || opts.playerZ < -260 ? 1 : 0.35;
    const cricketVol = opts.nightFactor * inHighlands * 0.025 * exteriorScale;
    this.cricketGain?.gain.setTargetAtTime(cricketVol, now, 0.3);

    // Enclosed tunnel acoustic resonance + engine/air reflection swell
    const absSpeed = Math.abs(opts.playerSpeedMs);
    if (inTunnel && activeScale > 0) {
      const speedNorm = Math.min(1, absSpeed / 36);
      const humVol = (0.065 + speedNorm * 0.11) * activeScale;
      const humFreq = opts.tunnelWet ? 280 + speedNorm * 220 : 210 + speedNorm * 190;
      this.tunnelHumFilter?.frequency.setTargetAtTime(humFreq, now, 0.14);
      this.tunnelHumGain?.gain.setTargetAtTime(humVol, now, 0.14);
    } else {
      this.tunnelHumGain?.gain.setTargetAtTime(0, now, 0.18);
    }

    // Surface-specific continuous tire sound (boosted reflection inside tunnels)
    if (opts.drivingCar && absSpeed > 1.2 && activeScale > 0) {
      const speedNorm = Math.min(1, absSpeed / 36);
      let freq = 950;
      let q = 0.9;
      let vol = 0.045 * speedNorm;
      if (opts.surface === 'wet' || (inTunnel && opts.tunnelWet)) {
        freq = 2400;
        q = 0.65;
        vol = 0.11 * speedNorm;
      } else if (opts.surface === 'mountainGravel') {
        freq = 540;
        q = 1.65;
        vol = 0.125 * speedNorm;
      } else if (opts.surface === 'gravel') {
        freq = 680;
        q = 1.4;
        vol = 0.095 * speedNorm;
      }
      if (inTunnel) {
        freq *= 0.86;
        vol *= 1.45;
        q = Math.min(2.4, q + 0.5);
      }
      this.tireFilter?.frequency.setTargetAtTime(freq, now, 0.08);
      this.tireFilter?.Q.setTargetAtTime(q, now, 0.08);
      this.tireGain?.gain.setTargetAtTime(vol, now, 0.08);
    } else {
      this.tireGain?.gain.setTargetAtTime(0, now, 0.12);
    }
  }

  public playCue(kind: 'fuel' | 'wash' | 'farePickup' | 'fareDrop' | 'checkpoint' | 'raceFinish' | 'firework'): void {
    if (!this.unlocked || !this.ctx || !this.masterGain || this.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.connect(g);
    g.connect(this.masterGain);

    if (kind === 'firework') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(115, now);
      osc.frequency.exponentialRampToValueAtTime(34, now + 0.38);
      g.gain.setValueAtTime(0.32, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
      osc.start(now);
      osc.stop(now + 0.45);
      return;
    }

    const toneMap: Record<string, [number, number, number]> = {
      fuel: [520, 740, 0.16],
      wash: [880, 1180, 0.14],
      farePickup: [480, 660, 0.18],
      fareDrop: [580, 880, 0.22],
      checkpoint: [660, 920, 0.12],
      raceFinish: [523, 1046, 0.34],
    };
    const [f1, f2, dur] = toneMap[kind] ?? [500, 700, 0.15];
    osc.type = 'sine';
    osc.frequency.setValueAtTime(f1, now);
    osc.frequency.exponentialRampToValueAtTime(f2, now + dur);
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur + 0.06);
    osc.start(now);
    osc.stop(now + dur + 0.08);
  }

  public dispose(): void {
    try {
      this.ctx?.close();
    } catch {
      // Ignore close error
    }
    this.ctx = null;
    this.masterGain = null;
    this.marketGain = null;
    this.cricketGain = null;
    this.lakeGain = null;
    this.stadiumGain = null;
    this.tireGain = null;
    this.tireFilter = null;
    this.tunnelHumGain = null;
    this.tunnelHumFilter = null;
    this.unlocked = false;
  }
}

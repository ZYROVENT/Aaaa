import { WeaponId } from './types';

export type ImpactSurface = 'concrete' | 'metal' | 'glass' | 'body' | 'wood';

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private clipper: WaveShaperNode | null = null;
  private reverbSend: GainNode | null = null;
  private reverbReturn: GainNode | null = null;
  private convolver: ConvolverNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private pinkNoiseBuffer: AudioBuffer | null = null;
  private muted = false;
  private masterVolume = 0.85;
  private lastScreechTime = 0;
  private lastCasingTime = 0;
  private rainLoopSource: AudioBufferSourceNode | null = null;
  private rainLoopFilter: BiquadFilterNode | null = null;
  private rainLoopGain: GainNode | null = null;
  private targetRainIntensity = 0;

  public isMuted(): boolean {
    return this.muted;
  }

  public setMasterVolume(vol: number): void {
    this.masterVolume = Math.max(0, Math.min(1, vol));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(
        this.muted ? 0 : 0.56 * this.masterVolume,
        this.ctx.currentTime,
        0.02
      );
    }
  }

  public setMuted(m: boolean): void {
    this.muted = m;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(
        m ? 0 : 0.56 * this.masterVolume,
        this.ctx.currentTime,
        0.02
      );
    }
    if (m) {
      this.setRainAmbience(0);
    } else if (this.targetRainIntensity > 0.02) {
      this.setRainAmbience(this.targetRainIntensity);
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  public unlock(): void {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();

      this.noiseBuffer = this.createNoiseBuffer(this.ctx);
      this.pinkNoiseBuffer = this.createPinkNoiseBuffer(this.ctx);

      this.sfxBus = this.ctx.createGain();
      this.sfxBus.gain.value = 1.0;

      // Subtle tape-style soft saturation to keep peaks warm and punchy
      this.clipper = this.ctx.createWaveShaper();
      this.clipper.curve = this.createSoftClipCurve(256);
      this.clipper.oversample = '2x';

      // Master bus dynamics compressor prevents clipping during intense firefights
      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -13;
      this.compressor.knee.value = 14;
      this.compressor.ratio.value = 4.5;
      this.compressor.attack.value = 0.0025;
      this.compressor.release.value = 0.14;

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.56 * this.masterVolume;

      // Outdoor urban early-reflection + tail convolver
      this.reverbSend = this.ctx.createGain();
      this.reverbSend.gain.value = 1.0;
      this.convolver = this.ctx.createConvolver();
      this.convolver.buffer = this.createUrbanImpulseResponse(this.ctx);
      this.reverbReturn = this.ctx.createGain();
      this.reverbReturn.gain.value = 0.34;

      this.sfxBus.connect(this.clipper);
      this.clipper.connect(this.compressor);
      this.reverbSend.connect(this.convolver);
      this.convolver.connect(this.reverbReturn);
      this.reverbReturn.connect(this.compressor);
      this.compressor.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  private createSoftClipCurve(samples: number): Float32Array<ArrayBuffer> {
    const curve = new Float32Array(new ArrayBuffer(samples * 4));
    for (let i = 0; i < samples; i++) {
      const x = (i * 2) / samples - 1;
      curve[i] = Math.tanh(x * 1.45) / Math.tanh(1.45);
    }
    return curve;
  }

  private createNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * 2.0);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  private createPinkNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * 2.0);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    let b3 = 0;
    let b4 = 0;
    let b5 = 0;
    let b6 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.12;
      b6 = white * 0.115926;
    }
    return buffer;
  }

  private createUrbanImpulseResponse(ctx: AudioContext): AudioBuffer {
    const duration = 0.72;
    const length = Math.floor(ctx.sampleRate * duration);
    const ir = ctx.createBuffer(2, length, ctx.sampleRate);
    const left = ir.getChannelData(0);
    const right = ir.getChannelData(1);

    // Distinct concrete street / courtyard slapback reflections
    const reflections = [
      { t: 0.014, l: 0.42, r: 0.31 },
      { t: 0.029, l: 0.28, r: 0.38 },
      { t: 0.051, l: 0.22, r: 0.18 },
      { t: 0.082, l: 0.14, r: 0.17 },
      { t: 0.128, l: 0.09, r: 0.08 },
    ];
    for (const ref of reflections) {
      const idx = Math.min(length - 1, Math.floor(ref.t * ctx.sampleRate));
      left[idx] += ref.l;
      right[idx] += ref.r;
    }

    // Diffuse exponentially decaying low-passed outdoor tail
    let lpL = 0;
    let lpR = 0;
    for (let i = 0; i < length; i++) {
      const t = i / length;
      const env = Math.pow(1 - t, 3.1) * 0.24;
      const wL = (Math.random() * 2 - 1) * env;
      const wR = (Math.random() * 2 - 1) * env;
      lpL = lpL * 0.72 + wL * 0.28;
      lpR = lpR * 0.72 + wR * 0.28;
      left[i] += lpL;
      right[i] += lpR;
    }
    return ir;
  }

  private ensureReady(): { ctx: AudioContext; out: GainNode; rev: GainNode } | null {
    if (this.muted) return null;
    if (!this.ctx || !this.sfxBus || !this.reverbSend) {
      this.unlock();
    }
    if (!this.ctx || !this.sfxBus || !this.reverbSend || this.ctx.state !== 'running') {
      return null;
    }
    return { ctx: this.ctx, out: this.sfxBus, rev: this.reverbSend };
  }

  private randRange(min: number, max: number): number {
    return min + Math.random() * (max - min);
  }

  private scheduleClick(when: number, freq: number, vol: number, revSend = 0.06): void {
    if (!this.ctx || !this.sfxBus || !this.reverbSend) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, when);
    osc.frequency.exponentialRampToValueAtTime(Math.max(60, freq * 0.42), when + 0.042);
    g.gain.setValueAtTime(vol, when);
    g.gain.exponentialRampToValueAtTime(0.001, when + 0.048);
    osc.connect(g);
    g.connect(this.sfxBus);
    if (revSend > 0.01) {
      const rg = this.ctx.createGain();
      rg.gain.value = revSend;
      g.connect(rg).connect(this.reverbSend);
    }
    osc.start(when);
    osc.stop(when + 0.055);
  }

  private scheduleNoiseBurst(
    when: number,
    duration: number,
    filterType: BiquadFilterType,
    freqStart: number,
    freqEnd: number,
    vol: number,
    q = 1.0,
    usePink = false,
    revSend = 0.1
  ): void {
    if (!this.ctx || !this.sfxBus || !this.reverbSend) return;
    const buf = usePink ? this.pinkNoiseBuffer : this.noiseBuffer;
    if (!buf) return;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    // Start at random offset within buffer so back-to-back shots never sound identical
    const offset = Math.random() * Math.max(0.05, buf.duration - duration - 0.1);
    const filter = this.ctx.createBiquadFilter();
    filter.type = filterType;
    filter.Q.value = q;
    filter.frequency.setValueAtTime(Math.max(40, freqStart), when);
    filter.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), when + duration);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(Math.max(0.001, vol), when);
    g.gain.exponentialRampToValueAtTime(0.001, when + duration);

    src.connect(filter).connect(g);
    g.connect(this.sfxBus);
    if (revSend > 0.01) {
      const rg = this.ctx.createGain();
      rg.gain.value = revSend;
      g.connect(rg).connect(this.reverbSend);
    }
    src.start(when, offset, duration + 0.02);
  }

  public playShellCasing(kind: 'light' | 'rifle' | 'heavy' = 'light'): void {
    const audio = this.ensureReady();
    if (!audio) return;
    const { ctx, out, rev } = audio;
    const now = ctx.currentTime;
    if (now - this.lastCasingTime < 0.045) return;
    this.lastCasingTime = now;

    const basePitch = kind === 'rifle' ? 4200 : kind === 'heavy' ? 3100 : 5100;
    const bounces = [0.27, 0.36, 0.43];
    bounces.forEach((delay, idx) => {
      const t = now + delay + this.randRange(-0.015, 0.015);
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      const f = basePitch * this.randRange(0.92, 1.09) * (1 + idx * 0.05);
      osc.frequency.setValueAtTime(f, t);
      osc.frequency.exponentialRampToValueAtTime(f * 0.78, t + 0.026);
      const amp = (idx === 0 ? 0.042 : idx === 1 ? 0.028 : 0.015) * (kind === 'heavy' ? 1.25 : 1);
      g.gain.setValueAtTime(amp, t);
      g.gain.exponentialRampToValueAtTime(0.0005, t + 0.028);
      osc.connect(g);
      g.connect(out);
      const rg = ctx.createGain();
      rg.gain.value = 0.14;
      g.connect(rg).connect(rev);
      osc.start(t);
      osc.stop(t + 0.032);
    });
  }

  public playWeaponFire(weapon: WeaponId): void {
    const audio = this.ensureReady();
    if (!audio || !this.noiseBuffer) return;
    const { ctx, out, rev } = audio;
    const now = ctx.currentTime;
    const pVar = this.randRange(0.95, 1.05);

    if (weapon === 'rifle') {
      // AK-47: heavy 7.62 chest punch + sharp supersonic crack + steel bolt clack + urban tail
      const sub = ctx.createOscillator();
      const sg = ctx.createGain();
      sub.type = 'triangle';
      sub.frequency.setValueAtTime(165 * pVar, now);
      sub.frequency.exponentialRampToValueAtTime(42, now + 0.1);
      sg.gain.setValueAtTime(0.68, now);
      sg.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      sub.connect(sg).connect(out);
      sub.start(now);
      sub.stop(now + 0.12);

      this.scheduleNoiseBurst(now, 0.13, 'bandpass', 2250 * pVar, 420, 0.62, 0.85, false, 0.36);
      this.scheduleNoiseBurst(now, 0.22, 'lowpass', 950, 180, 0.42, 0.7, true, 0.42);
      this.scheduleClick(now + 0.018, 2950 * pVar, 0.12, 0.05);
      this.playShellCasing('rifle');
    } else if (weapon === 'm4a1') {
      // M4A1-S: baffled suppressed thump + dry gas hiss + crisp bolt carrier snap
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(215 * pVar, now);
      osc.frequency.exponentialRampToValueAtTime(58, now + 0.07);
      g.gain.setValueAtTime(0.42, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
      osc.connect(g).connect(out);
      osc.start(now);
      osc.stop(now + 0.085);

      this.scheduleNoiseBurst(now, 0.085, 'lowpass', 1800 * pVar, 460, 0.38, 1.1, false, 0.1);
      this.scheduleNoiseBurst(now + 0.006, 0.055, 'highpass', 3200, 1900, 0.14, 1.2, false, 0.05);
      this.scheduleClick(now + 0.012, 2400 * pVar, 0.14, 0.04);
      this.playShellCasing('light');
    } else if (weapon === 'smg' || weapon === 'p90') {
      const isP90 = weapon === 'p90';
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = isP90 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime((isP90 ? 310 : 255) * pVar, now);
      osc.frequency.exponentialRampToValueAtTime(isP90 ? 84 : 70, now + 0.06);
      g.gain.setValueAtTime(0.34, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
      osc.connect(g).connect(out);
      osc.start(now);
      osc.stop(now + 0.075);

      this.scheduleNoiseBurst(
        now,
        0.072,
        'bandpass',
        (isP90 ? 2800 : 2100) * pVar,
        620,
        0.44,
        1.0,
        false,
        0.22
      );
      this.scheduleClick(now + 0.01, isP90 ? 3400 : 2750, 0.11, 0.04);
      this.playShellCasing('light');
    } else if (weapon === 'glock' || weapon === 'duals') {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime((weapon === 'duals' ? 275 : 240) * pVar, now);
      osc.frequency.exponentialRampToValueAtTime(60, now + 0.085);
      g.gain.setValueAtTime(0.45, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
      osc.connect(g).connect(out);
      osc.start(now);
      osc.stop(now + 0.105);

      this.scheduleNoiseBurst(now, 0.105, 'bandpass', 2400 * pVar, 540, 0.5, 0.9, false, 0.28);
      this.scheduleClick(now + 0.015, 2900 * pVar, 0.11, 0.04);
      this.playShellCasing('light');
    } else if (weapon === 'usp') {
      // USP-S: tight subsonic thump + short baffled air burst
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(228 * pVar, now);
      osc.frequency.exponentialRampToValueAtTime(66, now + 0.055);
      g.gain.setValueAtTime(0.36, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
      osc.connect(g).connect(out);
      osc.start(now);
      osc.stop(now + 0.075);

      this.scheduleNoiseBurst(now, 0.068, 'lowpass', 1550 * pVar, 360, 0.29, 1.15, false, 0.08);
      this.scheduleClick(now + 0.012, 2350 * pVar, 0.11, 0.03);
    } else if (weapon === 'pistol') {
      // Desert Eagle .50 AE: massive cannon boom + long resonant crack
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(215 * pVar, now);
      osc.frequency.exponentialRampToValueAtTime(44, now + 0.145);
      g.gain.setValueAtTime(0.56, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.connect(g).connect(out);
      osc.start(now);
      osc.stop(now + 0.17);

      this.scheduleNoiseBurst(now, 0.18, 'bandpass', 2700 * pVar, 420, 0.72, 0.75, false, 0.45);
      this.scheduleNoiseBurst(now, 0.24, 'lowpass', 850, 140, 0.42, 0.8, true, 0.45);
      this.scheduleClick(now + 0.02, 2600, 0.14, 0.06);
      this.playShellCasing('heavy');
    } else if (weapon === 'shotgun') {
      // 12-gauge blast + wide tail + unmistakable pump action
      const osc = ctx.createOscillator();
      const sg = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(140 * pVar, now);
      osc.frequency.exponentialRampToValueAtTime(26, now + 0.24);
      sg.gain.setValueAtTime(0.92, now);
      sg.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
      osc.connect(sg).connect(out);
      osc.start(now);
      osc.stop(now + 0.27);

      this.scheduleNoiseBurst(now, 0.3, 'lowpass', 3600 * pVar, 240, 0.84, 0.65, false, 0.55);
      this.scheduleNoiseBurst(now, 0.34, 'lowpass', 920, 110, 0.62, 0.7, true, 0.55);
      this.scheduleClick(now + 0.29, 1280, 0.16, 0.08);
      this.scheduleClick(now + 0.39, 1740, 0.16, 0.08);
      this.playShellCasing('heavy');
    } else if (weapon === 'sniper') {
      // AWP .338 Lapua: chest-rattling shockwave + crack + metallic bolt cycle
      const sub = ctx.createOscillator();
      const sg = ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(165 * pVar, now);
      sub.frequency.exponentialRampToValueAtTime(22, now + 0.38);
      sg.gain.setValueAtTime(1.0, now);
      sg.gain.exponentialRampToValueAtTime(0.001, now + 0.41);
      sub.connect(sg).connect(out);
      sub.start(now);
      sub.stop(now + 0.42);

      this.scheduleNoiseBurst(now, 0.44, 'lowpass', 4500 * pVar, 200, 0.94, 0.65, false, 0.72);
      this.scheduleNoiseBurst(now, 0.48, 'lowpass', 1100, 95, 0.65, 0.8, true, 0.7);
      // Bolt-action 4-step mechanical cadence
      this.scheduleClick(now + 0.46, 1450, 0.15, 0.06);
      this.scheduleClick(now + 0.57, 1920, 0.14, 0.06);
      this.scheduleClick(now + 0.7, 1220, 0.16, 0.06);
      this.playShellCasing('heavy');
    } else if (weapon === 'minigun') {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(148 * pVar, now);
      osc.frequency.exponentialRampToValueAtTime(52, now + 0.055);
      g.gain.setValueAtTime(0.36, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
      osc.connect(g).connect(out);
      osc.start(now);
      osc.stop(now + 0.065);

      this.scheduleNoiseBurst(now, 0.065, 'bandpass', 1800 * pVar, 520, 0.4, 0.85, false, 0.25);
      this.scheduleClick(now + 0.005, 3200, 0.08, 0.02);
    } else if (weapon === 'rpg') {
      // RPG ignition kick + sustained rocket thruster whoosh
      const sub = ctx.createOscillator();
      const sg = ctx.createGain();
      sub.type = 'triangle';
      sub.frequency.setValueAtTime(118, now);
      sub.frequency.exponentialRampToValueAtTime(30, now + 0.34);
      sg.gain.setValueAtTime(0.78, now);
      sg.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
      sub.connect(sg).connect(out);
      sub.start(now);
      sub.stop(now + 0.37);

      this.scheduleNoiseBurst(now, 0.36, 'bandpass', 780, 2350, 0.72, 0.9, false, 0.48);
      this.scheduleNoiseBurst(now + 0.04, 0.42, 'lowpass', 1250, 320, 0.52, 0.7, true, 0.45);
      const rg = ctx.createGain();
      rg.gain.value = 0.25;
      sg.connect(rg).connect(rev);
    } else {
      this.playMelee();
    }
  }

  public playBulletImpact(surface: ImpactSurface, distance = 8): void {
    const audio = this.ensureReady();
    if (!audio || !this.noiseBuffer) return;
    const { ctx, out, rev } = audio;
    const now = ctx.currentTime;
    const atten = Math.max(0.05, Math.min(0.45, 7.5 / Math.max(3.5, distance)));
    const pVar = this.randRange(0.88, 1.15);

    if (surface === 'metal') {
      // Ricochet harmonic ping
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      const f = this.randRange(1850, 3400);
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * 0.54, now + 0.14);
      g.gain.setValueAtTime(atten * 0.42, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.connect(g).connect(out);
      const rg = ctx.createGain();
      rg.gain.value = 0.24;
      g.connect(rg).connect(rev);
      osc.start(now);
      osc.stop(now + 0.17);
      this.scheduleNoiseBurst(now, 0.045, 'highpass', 2600, 1200, atten * 0.45, 1.4, false, 0.16);
    } else if (surface === 'glass') {
      [3200, 4450, 5600].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq * pVar, now + idx * 0.015);
        g.gain.setValueAtTime(atten * 0.22, now + idx * 0.015);
        g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.015 + 0.11);
        osc.connect(g).connect(out);
        osc.start(now + idx * 0.015);
        osc.stop(now + idx * 0.015 + 0.12);
      });
      this.scheduleNoiseBurst(now, 0.14, 'highpass', 3600, 2200, atten * 0.55, 1.2, false, 0.22);
    } else if (surface === 'body') {
      this.scheduleNoiseBurst(now, 0.055, 'lowpass', 720 * pVar, 180, atten * 0.52, 0.9, true, 0.04);
    } else if (surface === 'wood') {
      this.scheduleNoiseBurst(now, 0.065, 'bandpass', 1200 * pVar, 380, atten * 0.5, 1.3, false, 0.08);
    } else {
      // Concrete chip + stone crack
      this.scheduleNoiseBurst(now, 0.06, 'bandpass', 2100 * pVar, 620, atten * 0.52, 1.1, false, 0.14);
      this.scheduleClick(now, 1450 * pVar, atten * 0.18, 0.06);
    }
  }

  public playReload(duration: number, weapon?: WeaponId): void {
    const audio = this.ensureReady();
    if (!audio) return;
    const now = audio.ctx.currentTime;

    if (weapon === 'shotgun') {
      // Shell-by-shell thumb loading + crisp pump slide
      const shells = 4;
      for (let i = 0; i < shells; i++) {
        const t = now + duration * (0.18 + i * 0.14);
        this.scheduleClick(t, 1280 + i * 40, 0.19, 0.05);
        this.scheduleNoiseBurst(t + 0.02, 0.05, 'bandpass', 1750, 900, 0.08, 1.4, false, 0.04);
      }
      this.scheduleClick(now + duration * 0.82, 1120, 0.24, 0.06);
      this.scheduleClick(now + duration * 0.9, 1740, 0.25, 0.06);
      return;
    }

    if (weapon === 'rpg') {
      this.scheduleNoiseBurst(now + duration * 0.15, 0.22, 'bandpass', 640, 1220, 0.18, 1.2, false, 0.08);
      this.scheduleClick(now + duration * 0.45, 520, 0.28, 0.08);
      this.scheduleClick(now + duration * 0.68, 980, 0.26, 0.06);
      this.scheduleClick(now + duration * 0.86, 1520, 0.22, 0.06);
      return;
    }

    // Standard tactical magazine out -> insert -> latch -> rack bolt
    this.scheduleClick(now + duration * 0.12, 980, 0.2, 0.04);
    this.scheduleNoiseBurst(now + duration * 0.18, 0.11, 'bandpass', 1400, 620, 0.12, 1.4, false, 0.04);
    this.scheduleClick(now + duration * 0.28, 640, 0.24, 0.04);
    this.scheduleNoiseBurst(now + duration * 0.5, 0.12, 'bandpass', 920, 1850, 0.14, 1.3, false, 0.04);
    this.scheduleClick(now + duration * 0.58, 490, 0.34, 0.06);
    this.scheduleClick(now + duration * 0.63, 1180, 0.25, 0.06);
    this.scheduleClick(now + duration * 0.8, 1540, 0.24, 0.06);
    this.scheduleClick(now + duration * 0.89, 1940, 0.27, 0.06);
  }

  public playHitMarker(isHeadshot: boolean, isKill: boolean): void {
    const audio = this.ensureReady();
    if (!audio) return;
    const { ctx, out } = audio;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = isHeadshot ? 'sine' : 'triangle';
    osc.frequency.setValueAtTime(isHeadshot ? 2120 : 960, now);
    osc.frequency.exponentialRampToValueAtTime(isHeadshot ? 2840 : 620, now + 0.06);
    gain.gain.setValueAtTime(isHeadshot ? 0.36 : 0.21, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
    osc.connect(gain).connect(out);
    osc.start(now);
    osc.stop(now + 0.08);

    if (isHeadshot) {
      // Crisp helmet/skull crunch snap
      this.scheduleNoiseBurst(now, 0.045, 'highpass', 2400, 1500, 0.24, 1.4, false, 0.08);
    }

    if (isKill) {
      const chime = ctx.createOscillator();
      const cGain = ctx.createGain();
      chime.type = 'sine';
      chime.frequency.setValueAtTime(isHeadshot ? 1320 : 880, now + 0.03);
      chime.frequency.exponentialRampToValueAtTime(isHeadshot ? 1760 : 1120, now + 0.12);
      cGain.gain.setValueAtTime(0.22, now + 0.03);
      cGain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      chime.connect(cGain).connect(out);
      chime.start(now + 0.03);
      chime.stop(now + 0.15);
    }
  }

  public playBotShot(distance: number): void {
    const audio = this.ensureReady();
    if (!audio || !this.noiseBuffer) return;
    const now = audio.ctx.currentTime;
    const atten = Math.max(0.035, Math.min(0.42, 7.2 / Math.max(4, distance)));
    const pVar = this.randRange(0.9, 1.12);

    this.scheduleNoiseBurst(now, 0.115, 'bandpass', 1550 * pVar, 360, atten, 0.9, false, 0.35);
    if (distance < 36) {
      this.scheduleClick(now, 180 * pVar, atten * 0.45, 0.15);
    }
  }

  public playPlayerHurt(): void {
    const audio = this.ensureReady();
    if (!audio) return;
    const { ctx, out } = audio;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(112, now);
    osc.frequency.exponentialRampToValueAtTime(36, now + 0.19);
    g.gain.setValueAtTime(0.56, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.21);
    osc.connect(g).connect(out);
    osc.start(now);
    osc.stop(now + 0.22);

    this.scheduleNoiseBurst(now, 0.08, 'lowpass', 720, 220, 0.22, 0.9, true, 0.04);
  }

  public playExplosion(): void {
    const audio = this.ensureReady();
    if (!audio || !this.noiseBuffer) return;
    const { ctx, out, rev } = audio;
    const now = ctx.currentTime;

    // Deep chest-thumping sub pressure wave
    const sub = ctx.createOscillator();
    const sGain = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(102, now);
    sub.frequency.exponentialRampToValueAtTime(20, now + 0.62);
    sGain.gain.setValueAtTime(1.0, now);
    sGain.gain.exponentialRampToValueAtTime(0.001, now + 0.68);
    sub.connect(sGain).connect(out);
    const revG = ctx.createGain();
    revG.gain.value = 0.4;
    sGain.connect(revG).connect(rev);
    sub.start(now);
    sub.stop(now + 0.7);

    // Mid impact crack + sustained low pink roar
    this.scheduleNoiseBurst(now, 0.76, 'lowpass', 1800, 110, 0.92, 0.7, false, 0.72);
    this.scheduleNoiseBurst(now + 0.03, 0.92, 'lowpass', 760, 75, 0.72, 0.8, true, 0.68);

    // Debris scatter clatter
    [0.22, 0.34, 0.49, 0.63].forEach((offset, idx) => {
      this.scheduleNoiseBurst(
        now + offset,
        0.09,
        'bandpass',
        1800 - idx * 240,
        520,
        0.16 - idx * 0.025,
        1.5,
        false,
        0.3
      );
    });
  }

  public playFootstep(sprinting: boolean, surface: 'concrete' | 'metal' | 'grass' | 'wood' = 'concrete'): void {
    const audio = this.ensureReady();
    if (!audio) return;
    const { ctx, out } = audio;
    const now = ctx.currentTime;
    const pitch = this.randRange(0.92, 1.09);

    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    const baseHz = surface === 'metal' ? 124 : surface === 'wood' ? 96 : sprinting ? 90 : 74;
    osc.frequency.setValueAtTime(baseHz * pitch, now);
    osc.frequency.exponentialRampToValueAtTime(30, now + 0.072);
    g.gain.setValueAtTime(sprinting ? 0.16 : 0.105, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(g).connect(out);
    osc.start(now);
    osc.stop(now + 0.09);

    // Subtle sole scuff grit
    const scuffFreq = surface === 'grass' ? 1450 : surface === 'metal' ? 2400 : 1050;
    this.scheduleNoiseBurst(
      now,
      0.048,
      'bandpass',
      scuffFreq * pitch,
      scuffFreq * 0.55,
      sprinting ? 0.065 : 0.038,
      1.3,
      true,
      0.03
    );
  }

  public playPickup(): void {
    const audio = this.ensureReady();
    if (!audio) return;
    const { ctx, out } = audio;
    const now = ctx.currentTime;

    [587.33, 880].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.06);
      g.gain.setValueAtTime(0.22, now + idx * 0.06);
      g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.06 + 0.14);
      osc.connect(g).connect(out);
      osc.start(now + idx * 0.06);
      osc.stop(now + idx * 0.06 + 0.15);
    });
  }

  public playSwitchWeapon(): void {
    const audio = this.ensureReady();
    if (!audio) return;
    const now = audio.ctx.currentTime;
    this.scheduleClick(now, 1180, 0.14, 0.03);
    this.scheduleNoiseBurst(now + 0.01, 0.06, 'bandpass', 1650, 920, 0.075, 1.2, false, 0.02);
  }

  public playJump(isDouble = false): void {
    const audio = this.ensureReady();
    if (!audio) return;
    const { ctx, out } = audio;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = isDouble ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(isDouble ? 220 : 112, now);
    osc.frequency.exponentialRampToValueAtTime(isDouble ? 420 : 205, now + 0.11);
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    osc.connect(g).connect(out);
    osc.start(now);
    osc.stop(now + 0.14);

    this.scheduleNoiseBurst(now, 0.08, 'bandpass', 720, 1450, 0.09, 1.1, false, 0.02);
  }

  public playDash(): void {
    const audio = this.ensureReady();
    if (!audio || !this.noiseBuffer) return;
    const now = audio.ctx.currentTime;
    this.scheduleNoiseBurst(now, 0.2, 'bandpass', 1600, 420, 0.32, 1.0, false, 0.08);
  }

  public playJumpPad(): void {
    const audio = this.ensureReady();
    if (!audio) return;
    const { ctx, out } = audio;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(180, now);
    osc.frequency.exponentialRampToValueAtTime(760, now + 0.25);
    g.gain.setValueAtTime(0.35, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    osc.connect(g).connect(out);
    osc.start(now);
    osc.stop(now + 0.3);
  }

  public playLanding(intensity = 1): void {
    const audio = this.ensureReady();
    if (!audio) return;
    const { ctx, out } = audio;
    const now = ctx.currentTime;
    const vol = Math.min(0.48, 0.18 * intensity);

    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(98, now);
    osc.frequency.exponentialRampToValueAtTime(30, now + 0.13);
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(g).connect(out);
    osc.start(now);
    osc.stop(now + 0.15);

    this.scheduleNoiseBurst(now, 0.09, 'lowpass', 820, 240, Math.min(0.28, 0.11 * intensity), 0.9, true, 0.06);
  }

  public playSlide(): void {
    const audio = this.ensureReady();
    if (!audio || !this.noiseBuffer) return;
    const now = audio.ctx.currentTime;
    this.scheduleNoiseBurst(now, 0.38, 'bandpass', 980, 340, 0.24, 1.15, false, 0.06);
  }

  public playCrouch(entering: boolean): void {
    const audio = this.ensureReady();
    if (!audio || !this.noiseBuffer) return;
    const now = audio.ctx.currentTime;
    this.scheduleNoiseBurst(
      now,
      0.1,
      'bandpass',
      entering ? 520 : 680,
      entering ? 320 : 880,
      0.085,
      1.6,
      false,
      0.02
    );
  }

  public playMelee(): void {
    const audio = this.ensureReady();
    if (!audio || !this.noiseBuffer) return;
    const now = audio.ctx.currentTime;
    this.scheduleNoiseBurst(now, 0.12, 'bandpass', 780, 1950, 0.32, 1.2, false, 0.06);
  }

  public playPanClang(isParry = false): void {
    const audio = this.ensureReady();
    if (!audio) return;
    const { ctx, out, rev } = audio;
    const now = ctx.currentTime;

    const freqs = isParry ? [780, 1290, 2040] : [540, 885, 1460];
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = idx === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * 0.96, now + 0.32);
      g.gain.setValueAtTime(idx === 0 ? 0.5 : 0.28, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + (isParry ? 0.24 : 0.38));
      osc.connect(g);
      g.connect(out);
      const rg = ctx.createGain();
      rg.gain.value = 0.24;
      g.connect(rg).connect(rev);
      osc.start(now);
      osc.stop(now + 0.4);
    });
  }

  public playKarambitSpin(kind: 'draw' | 'inspect' = 'inspect'): void {
    const audio = this.ensureReady();
    if (!audio) return;
    const now = audio.ctx.currentTime;

    if (this.noiseBuffer) {
      const swishTimes = kind === 'draw' ? [0.02, 0.34] : [0.04, 1.35, 2.25];
      swishTimes.forEach((offset) => {
        this.scheduleNoiseBurst(now + offset, 0.22, 'bandpass', 1450, 2950, 0.13, 1.9, false, 0.05);
      });
    }

    const delays =
      kind === 'draw'
        ? [0.03, 0.28, 0.62]
        : [0.05, 0.42, 0.92, 1.48, 1.92, 2.38, 2.86];
    delays.forEach((d, idx) => {
      this.scheduleClick(now + d, idx % 2 === 0 ? 2350 : 1920, 0.09, 0.05);
    });
  }

  public playButterflyFlip(kind: 'draw' | 'inspect' = 'inspect'): void {
    const audio = this.ensureReady();
    if (!audio) return;
    const now = audio.ctx.currentTime;

    if (this.noiseBuffer) {
      const swishes = kind === 'draw' ? [0.06, 0.42, 0.72] : [0.08, 0.85, 1.75, 2.55, 3.15];
      swishes.forEach((offset) => {
        this.scheduleNoiseBurst(now + offset, 0.18, 'bandpass', 1750, 3400, 0.11, 2.0, false, 0.05);
      });
    }

    const clacks =
      kind === 'draw'
        ? [
            { t: 0.04, f: 2800 },
            { t: 0.25, f: 3450 },
            { t: 0.58, f: 2700 },
            { t: 0.84, f: 3950 },
          ]
        : [
            { t: 0.05, f: 2800 },
            { t: 0.34, f: 3500 },
            { t: 0.78, f: 3100 },
            { t: 1.24, f: 3650 },
            { t: 1.72, f: 2950 },
            { t: 2.18, f: 3750 },
            { t: 2.66, f: 3350 },
            { t: 3.16, f: 3900 },
            { t: 3.42, f: 4150 },
          ];
    clacks.forEach((c) => {
      this.scheduleClick(now + c.t, c.f, 0.115, 0.06);
    });
  }

  public playMeleeInspect(weaponId: string): void {
    if (weaponId === 'karambit') {
      this.playKarambitSpin('inspect');
      return;
    }
    if (weaponId === 'butterfly') {
      this.playButterflyFlip('inspect');
      return;
    }

    const audio = this.ensureReady();
    if (!audio) return;
    const { ctx, out, rev } = audio;
    const now = ctx.currentTime;

    if (weaponId === 'knife') {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(520, now + 0.2);
      osc.frequency.exponentialRampToValueAtTime(1180, now + 1.35);
      osc.frequency.exponentialRampToValueAtTime(760, now + 2.1);
      g.gain.setValueAtTime(0.001, now + 0.18);
      g.gain.linearRampToValueAtTime(0.11, now + 0.65);
      g.gain.exponentialRampToValueAtTime(0.001, now + 2.25);
      osc.connect(g).connect(out);
      const rg = ctx.createGain();
      rg.gain.value = 0.22;
      g.connect(rg).connect(rev);
      osc.start(now + 0.18);
      osc.stop(now + 2.3);

      [0.06, 0.95, 2.05].forEach((offset, idx) => {
        this.scheduleNoiseBurst(
          now + offset,
          0.26,
          'bandpass',
          idx === 2 ? 1900 : 1200,
          idx === 2 ? 3600 : 2400,
          idx === 2 ? 0.16 : 0.1,
          2.2,
          false,
          0.08
        );
      });
      this.scheduleClick(now + 2.42, 2600, 0.12, 0.08);
      return;
    }

    if (weaponId === 'pan') {
      this.scheduleNoiseBurst(now + 0.08, 0.4, 'bandpass', 580, 1350, 0.16, 1.3, false, 0.06);
      [0.95, 1.32, 2.2].forEach((offset, idx) => {
        const freqs = idx === 2 ? [520, 860] : [760, 1280, 1980];
        freqs.forEach((f, fi) => {
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = fi === 0 ? 'triangle' : 'sine';
          osc.frequency.setValueAtTime(f, now + offset);
          osc.frequency.exponentialRampToValueAtTime(f * 0.94, now + offset + 0.2);
          g.gain.setValueAtTime(idx === 2 ? 0.12 : 0.2, now + offset);
          g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.22);
          osc.connect(g).connect(out);
          osc.start(now + offset);
          osc.stop(now + offset + 0.24);
        });
      });
      return;
    }

    if (weaponId === 'axe') {
      [0.1, 1.45, 2.0].forEach((offset, idx) => {
        this.scheduleNoiseBurst(
          now + offset,
          0.3,
          'bandpass',
          idx === 1 ? 750 : 520,
          idx === 1 ? 1950 : 1200,
          0.22,
          1.4,
          false,
          0.06
        );
      });
      this.scheduleClick(now + 0.42, 1300, 0.12, 0.04);
      this.scheduleClick(now + 2.28, 920, 0.18, 0.05);
      return;
    }

    // Combat Knife / default melee
    [0.06, 1.42].forEach((offset) => {
      this.scheduleNoiseBurst(now + offset, 0.2, 'bandpass', 1400, 2800, 0.14, 1.6, false, 0.05);
    });
    this.scheduleClick(now + 0.36, 2200, 0.11, 0.04);
    this.scheduleClick(now + 1.85, 2550, 0.13, 0.05);
  }

  public playWeaponInspect(weapon?: WeaponId | 'grenade' | 'c4' | 'medkit'): void {
    const audio = this.ensureReady();
    if (!audio) return;
    const now = audio.ctx.currentTime;

    if (!weapon) {
      this.scheduleClick(now + 0.05, 1350, 0.08, 0.03);
      this.scheduleClick(now + 0.95, 1650, 0.07, 0.03);
      this.scheduleClick(now + 1.95, 1180, 0.08, 0.03);
      return;
    }

    if (
      weapon === 'knife' ||
      weapon === 'combat_knife' ||
      weapon === 'karambit' ||
      weapon === 'butterfly' ||
      weapon === 'axe' ||
      weapon === 'pan'
    ) {
      this.playMeleeInspect(weapon);
      return;
    }

    if (weapon === 'rifle') {
      // AK: safety flick, mag rock check, charging handle peek
      this.scheduleClick(now + 0.08, 1280, 0.12, 0.04);
      this.scheduleNoiseBurst(now + 0.45, 0.12, 'bandpass', 950, 1500, 0.09, 1.4, false, 0.03);
      this.scheduleClick(now + 0.72, 820, 0.16, 0.04);
      this.scheduleClick(now + 1.48, 1740, 0.15, 0.05);
      this.scheduleClick(now + 1.95, 1380, 0.13, 0.04);
    } else if (weapon === 'm4a1' || weapon === 'usp') {
      // Suppressor twist check + mag/slide inspection
      this.scheduleNoiseBurst(now + 0.25, 0.14, 'bandpass', 1800, 2600, 0.08, 2.2, false, 0.03);
      this.scheduleClick(now + 0.48, 2100, 0.1, 0.04);
      this.scheduleNoiseBurst(now + 1.15, 0.12, 'bandpass', 1950, 1200, 0.07, 2.0, false, 0.03);
      this.scheduleClick(now + 1.85, 1520, 0.11, 0.04);
    } else if (weapon === 'smg') {
      // MP5 charging handle pull + crisp HK slap
      this.scheduleClick(now + 0.16, 1520, 0.12, 0.04);
      this.scheduleClick(now + 0.85, 1880, 0.11, 0.04);
      this.scheduleNoiseBurst(now + 1.48, 0.07, 'bandpass', 1400, 2600, 0.16, 1.4, false, 0.06);
      this.scheduleClick(now + 1.5, 960, 0.22, 0.06);
      this.scheduleClick(now + 1.56, 2240, 0.16, 0.05);
    } else if (weapon === 'p90') {
      // Top magazine latch tap & peek
      this.scheduleClick(now + 0.12, 1640, 0.11, 0.03);
      this.scheduleClick(now + 0.78, 1320, 0.14, 0.04);
      this.scheduleNoiseBurst(now + 1.25, 0.12, 'bandpass', 1300, 2100, 0.08, 1.5, false, 0.03);
      this.scheduleClick(now + 1.92, 1860, 0.12, 0.04);
    } else if (weapon === 'glock' || weapon === 'duals') {
      // Press-check slide chirp & mag tap
      this.scheduleClick(now + 0.14, 2150, 0.12, 0.04);
      this.scheduleClick(now + 0.65, 2450, 0.11, 0.04);
      this.scheduleClick(now + 1.32, 1650, 0.13, 0.04);
      this.scheduleClick(now + 1.9, 2320, 0.12, 0.04);
    } else if (weapon === 'pistol') {
      // Desert Eagle heavy steel slide check
      this.scheduleNoiseBurst(now + 0.15, 0.12, 'bandpass', 1100, 1900, 0.11, 1.4, false, 0.04);
      this.scheduleClick(now + 0.55, 1480, 0.16, 0.05);
      this.scheduleClick(now + 1.28, 1960, 0.14, 0.05);
      this.scheduleClick(now + 2.02, 1180, 0.15, 0.05);
    } else if (weapon === 'shotgun') {
      // Pump partial rack brass check + side-saddle pat
      this.scheduleClick(now + 0.22, 1180, 0.15, 0.05);
      this.scheduleNoiseBurst(now + 0.72, 0.14, 'bandpass', 1050, 1800, 0.11, 1.3, false, 0.04);
      this.scheduleClick(now + 1.45, 1620, 0.16, 0.05);
      this.scheduleClick(now + 2.1, 1340, 0.13, 0.04);
    } else if (weapon === 'sniper') {
      // Scope elevation turret clicks + smooth bolt peek
      this.scheduleClick(now + 0.3, 2850, 0.1, 0.03);
      this.scheduleClick(now + 0.45, 2950, 0.1, 0.03);
      this.scheduleClick(now + 0.6, 3050, 0.1, 0.03);
      this.scheduleClick(now + 1.25, 1420, 0.16, 0.05);
      this.scheduleClick(now + 1.85, 1780, 0.15, 0.05);
    } else if (weapon === 'minigun') {
      // Hand-spin rotary barrel click train
      [0.2, 0.34, 0.48, 0.64, 0.84, 1.08, 1.38].forEach((t, i) => {
        this.scheduleClick(now + t, 1450 + i * 70, 0.09, 0.04);
      });
      this.scheduleNoiseBurst(now + 0.18, 0.85, 'bandpass', 620, 1200, 0.09, 1.4, false, 0.04);
    } else if (weapon === 'rpg') {
      // Rocket warhead tap + sight flip
      this.scheduleClick(now + 0.2, 740, 0.16, 0.05);
      this.scheduleClick(now + 0.9, 1680, 0.13, 0.04);
      this.scheduleNoiseBurst(now + 1.3, 0.25, 'bandpass', 580, 1080, 0.12, 1.2, false, 0.05);
    } else if (weapon === 'grenade') {
      this.scheduleClick(now + 0.18, 2900, 0.1, 0.04);
      this.scheduleClick(now + 0.85, 2650, 0.09, 0.04);
    } else if (weapon === 'c4') {
      this.playC4ButtonBeep(0);
      setTimeout(() => this.playC4ButtonBeep(2), 340);
    } else if (weapon === 'medkit') {
      // Plastic latch pop open + bandage rustle + snap shut
      this.scheduleClick(now + 0.14, 1850, 0.13, 0.03);
      this.scheduleNoiseBurst(now + 0.55, 0.28, 'bandpass', 1600, 2400, 0.08, 1.2, false, 0.02);
      this.scheduleClick(now + 1.75, 1620, 0.14, 0.03);
    }
  }

  public playVehicleCollision(intensity: number): void {
    const audio = this.ensureReady();
    if (!audio) return;
    const { ctx, out, rev } = audio;
    const now = ctx.currentTime;
    const norm = Math.max(0.15, Math.min(1.4, intensity));

    // Heavy structural frame thump
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(105, now);
    osc.frequency.exponentialRampToValueAtTime(28, now + 0.22);
    g.gain.setValueAtTime(0.45 * norm, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
    osc.connect(g).connect(out);
    const rg = ctx.createGain();
    rg.gain.value = 0.22;
    g.connect(rg).connect(rev);
    osc.start(now);
    osc.stop(now + 0.26);

    // Sheet-metal crunch & scrape
    this.scheduleNoiseBurst(now, 0.24, 'bandpass', 1650, 380, 0.42 * norm, 0.9, false, 0.28);
    if (norm > 0.7) {
      this.scheduleClick(now + 0.04, 2400, 0.18 * norm, 0.15);
    }
  }

  public playTireScreech(intensity: number): void {
    const audio = this.ensureReady();
    if (!audio || !this.noiseBuffer) return;
    const now = audio.ctx.currentTime;
    if (now - this.lastScreechTime < 0.14) return;
    this.lastScreechTime = now;
    const norm = Math.max(0.1, Math.min(1.0, intensity));

    this.scheduleNoiseBurst(
      now,
      0.16,
      'bandpass',
      1750 + Math.random() * 250,
      1450,
      0.075 * norm,
      5.5,
      false,
      0.08
    );
  }

  public playGrenadePinPull(): void {
    const audio = this.ensureReady();
    if (!audio) return;
    const { ctx, out } = audio;
    const now = ctx.currentTime;
    this.scheduleClick(now, 3100, 0.16, 0.04);
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(2650, now + 0.035);
    osc.frequency.exponentialRampToValueAtTime(3400, now + 0.09);
    g.gain.setValueAtTime(0.11, now + 0.035);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(g).connect(out);
    osc.start(now + 0.035);
    osc.stop(now + 0.13);
  }

  public playC4ButtonBeep(digitIdx = 0): void {
    const audio = this.ensureReady();
    if (!audio) return;
    const { ctx, out } = audio;
    const now = ctx.currentTime;
    const tones = [1477, 1633, 1336, 1770, 1920, 1540];
    const f = tones[Math.abs(digitIdx) % tones.length];
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(f, now);
    g.gain.setValueAtTime(0.085, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    osc.connect(g).connect(out);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  public playGrenadeThrow(): void {
    const audio = this.ensureReady();
    if (!audio || !this.noiseBuffer) return;
    const now = audio.ctx.currentTime;
    this.scheduleClick(now, 2400, 0.16, 0.04);
    this.scheduleNoiseBurst(now + 0.03, 0.14, 'bandpass', 650, 1450, 0.24, 1.1, false, 0.06);
  }

  public playGrenadeBounce(): void {
    const audio = this.ensureReady();
    if (!audio) return;
    this.scheduleClick(audio.ctx.currentTime, 1220, 0.15, 0.08);
  }

  public playVault(): void {
    const audio = this.ensureReady();
    if (!audio) return;
    const { ctx, out } = audio;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(240, now + 0.09);
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(g).connect(out);
    osc.start(now);
    osc.stop(now + 0.12);
    this.scheduleNoiseBurst(now, 0.1, 'bandpass', 880, 1420, 0.1, 1.2, false, 0.03);
  }

  public playBuy(): void {
    const audio = this.ensureReady();
    if (!audio) return;
    const { ctx, out } = audio;
    const now = ctx.currentTime;

    [740, 1046.5].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.055);
      g.gain.setValueAtTime(0.24, now + idx * 0.055);
      g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.055 + 0.13);
      osc.connect(g).connect(out);
      osc.start(now + idx * 0.055);
      osc.stop(now + idx * 0.055 + 0.15);
    });
  }

  public playRoundEnd(victory: boolean): void {
    const audio = this.ensureReady();
    if (!audio) return;
    const { ctx, out, rev } = audio;
    const now = ctx.currentTime;
    const notes = victory ? [523.25, 659.25, 783.99] : [392, 349.23, 293.66];
    notes.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + idx * 0.11);
      g.gain.setValueAtTime(0.24, now + idx * 0.11);
      g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.11 + 0.25);
      osc.connect(g).connect(out);
      const rg = ctx.createGain();
      rg.gain.value = 0.2;
      g.connect(rg).connect(rev);
      osc.start(now + idx * 0.11);
      osc.stop(now + idx * 0.11 + 0.28);
    });
  }

  public playFlagEvent(kind: 'pickup' | 'capture' | 'return' | 'drop'): void {
    const audio = this.ensureReady();
    if (!audio) return;
    const { ctx, out } = audio;
    const now = ctx.currentTime;

    const seq =
      kind === 'capture'
        ? [523.25, 659.25, 783.99, 1046.5]
        : kind === 'pickup'
        ? [587.33, 880]
        : kind === 'return'
        ? [659.25, 987.77]
        : [440, 311.13];

    seq.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.08);
      g.gain.setValueAtTime(kind === 'capture' ? 0.28 : 0.22, now + idx * 0.08);
      g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.08 + 0.2);
      osc.connect(g).connect(out);
      osc.start(now + idx * 0.08);
      osc.stop(now + idx * 0.08 + 0.22);
    });
  }

  public playBombBeep(urgent: boolean): void {
    const audio = this.ensureReady();
    if (!audio) return;
    const { ctx, out } = audio;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(urgent ? 3900 : 3250, now);
    g.gain.setValueAtTime(urgent ? 0.14 : 0.09, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
    osc.connect(g).connect(out);
    osc.start(now);
    osc.stop(now + 0.075);
  }

  public playBombPlant(): void {
    const audio = this.ensureReady();
    if (!audio) return;
    const { ctx, out } = audio;
    const now = ctx.currentTime;
    [1250, 1480, 1780, 2600].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = idx === 3 ? 'square' : 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.075);
      g.gain.setValueAtTime(0.22, now + idx * 0.075);
      g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.075 + 0.12);
      osc.connect(g).connect(out);
      osc.start(now + idx * 0.075);
      osc.stop(now + idx * 0.075 + 0.14);
    });
  }

  public playBombDefuseTick(): void {
    const audio = this.ensureReady();
    if (!audio) return;
    this.scheduleClick(audio.ctx.currentTime, 2150, 0.12, 0.03);
  }

  public playBombDefused(): void {
    const audio = this.ensureReady();
    if (!audio) return;
    const { ctx, out } = audio;
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.075);
      g.gain.setValueAtTime(0.26, now + idx * 0.075);
      g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.075 + 0.24);
      osc.connect(g).connect(out);
      osc.start(now + idx * 0.075);
      osc.stop(now + idx * 0.075 + 0.26);
    });
  }

  public playMultiKill(streak: number): void {
    const audio = this.ensureReady();
    if (!audio) return;
    const { ctx, out } = audio;
    const now = ctx.currentTime;
    const base = streak >= 4 ? 784 : streak === 3 ? 659 : 587;
    [base, base * 1.25, base * 1.5].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.055);
      g.gain.setValueAtTime(0.18, now + idx * 0.055);
      g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.055 + 0.16);
      osc.connect(g).connect(out);
      osc.start(now + idx * 0.055);
      osc.stop(now + idx * 0.055 + 0.18);
    });
  }

  public playHorn(): void {
    const audio = this.ensureReady();
    if (!audio) return;
    const { ctx, out, rev } = audio;
    const now = ctx.currentTime;
    [340, 425].forEach((freq) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now);
      g.gain.setValueAtTime(0.11, now);
      g.gain.setValueAtTime(0.11, now + 0.18);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      osc.connect(g).connect(out);
      const rg = ctx.createGain();
      rg.gain.value = 0.25;
      g.connect(rg).connect(rev);
      osc.start(now);
      osc.stop(now + 0.3);
    });
  }

  /** Motor de arranque girando (minijuego de encendido) */
  public playIgnitionCrank(): void {
    const audio = this.ensureReady();
    if (!audio) return;
    const { ctx, out } = audio;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(46, now);
    osc.frequency.linearRampToValueAtTime(72, now + 0.16);
    g.gain.setValueAtTime(0.09, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(g).connect(out);
    osc.start(now);
    osc.stop(now + 0.22);
  }

  public playIgnitionSuccess(): void {
    const audio = this.ensureReady();
    if (!audio) return;
    const { ctx, out } = audio;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(58, now);
    osc.frequency.linearRampToValueAtTime(188, now + 0.22);
    osc.frequency.linearRampToValueAtTime(320, now + 0.65);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.15, now + 0.12);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.9);
    osc.connect(g).connect(out);
    osc.start(now);
    osc.stop(now + 0.95);
  }

  public playIgnitionFail(): void {
    const audio = this.ensureReady();
    if (!audio) return;
    const { ctx, out } = audio;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(96, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.3);
    g.gain.setValueAtTime(0.11, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
    osc.connect(g).connect(out);
    osc.start(now);
    osc.stop(now + 0.34);
  }

  public playRefuelTick(): void {
    const audio = this.ensureReady();
    if (!audio) return;
    const { ctx, out } = audio;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.linearRampToValueAtTime(680, now + 0.08);
    g.gain.setValueAtTime(0.045, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.connect(g).connect(out);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  public playRefuelDone(): void {
    const audio = this.ensureReady();
    if (!audio) return;
    const { ctx, out } = audio;
    const now = ctx.currentTime;
    [620, 880].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.1);
      g.gain.setValueAtTime(0.09, now + idx * 0.1);
      g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.1 + 0.14);
      osc.connect(g).connect(out);
      osc.start(now + idx * 0.1);
      osc.stop(now + idx * 0.1 + 0.15);
    });
  }

  public playWantedAlert(): void {
    const audio = this.ensureReady();
    if (!audio) return;
    const { ctx, out } = audio;
    const now = ctx.currentTime;
    [660, 880, 660, 880].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.11);
      g.gain.setValueAtTime(0.16, now + idx * 0.11);
      g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.11 + 0.12);
      osc.connect(g).connect(out);
      osc.start(now + idx * 0.11);
      osc.stop(now + idx * 0.11 + 0.13);
    });
  }

  public playSafeDialClick(proximity: number, inSweetSpot: boolean): void {
    const audio = this.ensureReady();
    if (!audio) return;
    const { ctx, out } = audio;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = inSweetSpot ? 'triangle' : 'sine';
    const baseFreq = inSweetSpot ? 1320 : 520 + proximity * 560;
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(inSweetSpot ? 880 : 320, now + 0.035);
    g.gain.setValueAtTime(inSweetSpot ? 0.18 : 0.07 + proximity * 0.05, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
    osc.connect(g).connect(out);
    osc.start(now);
    osc.stop(now + 0.045);
  }

  public playSafePinLock(): void {
    const audio = this.ensureReady();
    if (!audio) return;
    const { ctx, out } = audio;
    const now = ctx.currentTime;
    [760, 1140].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.045);
      g.gain.setValueAtTime(0.2, now + idx * 0.045);
      g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.045 + 0.11);
      osc.connect(g).connect(out);
      osc.start(now + idx * 0.045);
      osc.stop(now + idx * 0.045 + 0.12);
    });
  }

  public playSafeMiss(): void {
    const audio = this.ensureReady();
    if (!audio) return;
    const { ctx, out } = audio;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(165, now);
    osc.frequency.exponentialRampToValueAtTime(92, now + 0.15);
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(g).connect(out);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  public playSafeOpen(): void {
    const audio = this.ensureReady();
    if (!audio) return;
    const { ctx, out, rev } = audio;
    const now = ctx.currentTime;
    const clunk = ctx.createOscillator();
    const cg = ctx.createGain();
    clunk.type = 'triangle';
    clunk.frequency.setValueAtTime(140, now);
    clunk.frequency.exponentialRampToValueAtTime(55, now + 0.25);
    cg.gain.setValueAtTime(0.26, now);
    cg.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    clunk.connect(cg).connect(out);
    clunk.start(now);
    clunk.stop(now + 0.3);

    [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + 0.08 + idx * 0.075);
      g.gain.setValueAtTime(0.2, now + 0.08 + idx * 0.075);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.08 + idx * 0.075 + 0.22);
      osc.connect(g).connect(out);
      const rg = ctx.createGain();
      rg.gain.value = 0.2;
      g.connect(rg).connect(rev);
      osc.start(now + 0.08 + idx * 0.075);
      osc.stop(now + 0.08 + idx * 0.075 + 0.24);
    });
  }

  public setRainAmbience(intensity: number): void {
    const clamped = Math.max(0, Math.min(1, intensity));
    if (!this.muted) {
      this.targetRainIntensity = clamped;
    }

    if (this.muted || clamped <= 0.02) {
      if (this.rainLoopGain && this.ctx) {
        const now = this.ctx.currentTime;
        this.rainLoopGain.gain.setTargetAtTime(0.0001, now, 0.14);
      }
      if (clamped <= 0.02 && this.rainLoopSource) {
        const src = this.rainLoopSource;
        const gain = this.rainLoopGain;
        const filter = this.rainLoopFilter;
        this.rainLoopSource = null;
        this.rainLoopGain = null;
        this.rainLoopFilter = null;
        window.setTimeout(() => {
          try {
            src.stop();
            src.disconnect();
            filter?.disconnect();
            gain?.disconnect();
          } catch {
            // ignore already-stopped nodes
          }
        }, 320);
      }
      return;
    }

    if (!this.ctx || !this.sfxBus || !this.pinkNoiseBuffer || this.ctx.state !== 'running') {
      return;
    }

    const now = this.ctx.currentTime;
    if (!this.rainLoopSource || !this.rainLoopGain || !this.rainLoopFilter) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.pinkNoiseBuffer;
      src.loop = true;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 1100 + clamped * 1350;
      filter.Q.value = 0.65;

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);

      src.connect(filter).connect(gain).connect(this.sfxBus);
      src.start(now);

      this.rainLoopSource = src;
      this.rainLoopFilter = filter;
      this.rainLoopGain = gain;
    }

    this.rainLoopFilter.frequency.setTargetAtTime(1050 + clamped * 1450, now, 0.25);
    this.rainLoopGain.gain.setTargetAtTime(0.03 + clamped * 0.14, now, 0.25);
  }

  public playThunder(proximity = 0.65): void {
    const audio = this.ensureReady();
    if (!audio || !this.noiseBuffer) return;
    const { ctx, out, rev } = audio;
    const now = ctx.currentTime;
    const power = Math.max(0.25, Math.min(1.2, proximity));

    // Sharp cloud-to-ground crack followed by rolling low-frequency thunder
    this.scheduleNoiseBurst(now, 0.24, 'bandpass', 1450, 260, 0.34 * power, 0.85, false, 0.58);
    this.scheduleNoiseBurst(now + 0.08, 1.9 + power * 0.7, 'lowpass', 420, 62, 0.55 * power, 0.75, true, 0.68);

    const sub = ctx.createOscillator();
    const g = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(68, now + 0.04);
    sub.frequency.exponentialRampToValueAtTime(24, now + 1.35);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.42 * power, now + 0.14);
    g.gain.exponentialRampToValueAtTime(0.001, now + 1.55);
    sub.connect(g).connect(out);
    const rg = ctx.createGain();
    rg.gain.value = 0.45;
    g.connect(rg).connect(rev);
    sub.start(now);
    sub.stop(now + 1.6);
  }

  public playElevatorDing(): void {
    const audio = this.ensureReady();
    if (!audio) return;
    const { ctx, out, rev } = audio;
    const now = ctx.currentTime;
    // Two-tone warm brass hotel/corporate elevator chime (B5 -> G#5)
    const tones: Array<[number, number, number]> = [
      [987.77, 0, 0.55],
      [830.61, 0.14, 0.72],
    ];
    for (const [freq, delay, dur] of tones) {
      const osc = ctx.createOscillator();
      const harm = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      harm.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + delay);
      harm.frequency.setValueAtTime(freq * 2, now + delay);
      const hGain = ctx.createGain();
      hGain.gain.value = 0.14;
      gain.gain.setValueAtTime(0.0001, now + delay);
      gain.gain.linearRampToValueAtTime(0.22, now + delay + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + delay + dur);
      osc.connect(gain);
      harm.connect(hGain).connect(gain);
      gain.connect(out);
      const rg = ctx.createGain();
      rg.gain.value = 0.35;
      gain.connect(rg).connect(rev);
      osc.start(now + delay);
      harm.start(now + delay);
      osc.stop(now + delay + dur + 0.05);
      harm.stop(now + delay + dur + 0.05);
    }
  }

  public playElevatorDoor(): void {
    const audio = this.ensureReady();
    if (!audio || !this.noiseBuffer) return;
    const { ctx, out } = audio;
    const now = ctx.currentTime;
    // Subtle metallic sliding rail swoosh + soft motor hum
    this.scheduleNoiseBurst(now, 0.28, 'bandpass', 620, 340, 0.12, 1.4, false, 0.12);
    const hum = ctx.createOscillator();
    const g = ctx.createGain();
    hum.type = 'sine';
    hum.frequency.setValueAtTime(118, now);
    hum.frequency.linearRampToValueAtTime(92, now + 0.26);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.06, now + 0.04);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);
    hum.connect(g).connect(out);
    hum.start(now);
    hum.stop(now + 0.3);
  }

  public stopAllLoops(): void {
    this.targetRainIntensity = 0;
    this.setRainAmbience(0);
  }
}

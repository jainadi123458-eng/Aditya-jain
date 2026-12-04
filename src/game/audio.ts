const PENTATONIC_HZ = [
  523.25, // C5
  587.33, // D5
  659.25, // E5
  783.99, // G5
  880.0,  // A5
  1046.5, // C6
  1174.66, // D6
  1318.51, // E6
  1567.98, // G6
];

export class CozySynthAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private engineOsc1: OscillatorNode | null = null;
  private engineOsc2: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;

  private snowNoiseSrc: AudioBufferSourceNode | null = null;
  private snowFilter: BiquadFilterNode | null = null;
  private snowGain: GainNode | null = null;

  private muted = false;
  private unlocked = false;
  private lastTickTime = 0;

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(mute: boolean): void {
    this.muted = mute;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(mute ? 0 : 0.72, this.ctx.currentTime, 0.04);
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  public unlock(): void {
    if (this.unlocked) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }

    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    try {
      const ctx = new AudioCtx();
      this.ctx = ctx;

      const master = ctx.createGain();
      master.gain.value = this.muted ? 0 : 0.72;
      master.connect(ctx.destination);
      this.masterGain = master;

      // 1. Cozy soft engine purr (warm dual triangle + low-pass)
      const engFilter = ctx.createBiquadFilter();
      engFilter.type = 'lowpass';
      engFilter.frequency.value = 185;
      engFilter.Q.value = 1.6;

      const engGain = ctx.createGain();
      engGain.gain.value = 0.0;
      engFilter.connect(engGain);
      engGain.connect(master);

      const osc1 = ctx.createOscillator();
      osc1.type = 'triangle';
      osc1.frequency.value = 54;

      const osc2 = ctx.createOscillator();
      osc2.type = 'sawtooth';
      osc2.frequency.value = 27;
      const osc2SubGain = ctx.createGain();
      osc2SubGain.gain.value = 0.28;
      osc2.connect(osc2SubGain);
      osc2SubGain.connect(engFilter);

      osc1.connect(engFilter);
      osc1.start();
      osc2.start();

      this.engineOsc1 = osc1;
      this.engineOsc2 = osc2;
      this.engineFilter = engFilter;
      this.engineGain = engGain;

      // 2. Looping soft pink/white snow-scrape noise
      const sampleRate = ctx.sampleRate;
      const length = sampleRate * 2;
      const buffer = ctx.createBuffer(1, length, sampleRate);
      const data = buffer.getChannelData(0);
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.95 * b2 + white * 0.048;
        data[i] = (b0 + b1 + b2 + white * 0.16) * 0.65;
      }

      const noiseSrc = ctx.createBufferSource();
      noiseSrc.buffer = buffer;
      noiseSrc.loop = true;

      const snowFilter = ctx.createBiquadFilter();
      snowFilter.type = 'bandpass';
      snowFilter.frequency.value = 950;
      snowFilter.Q.value = 0.9;

      const snowGain = ctx.createGain();
      snowGain.gain.value = 0;

      noiseSrc.connect(snowFilter);
      snowFilter.connect(snowGain);
      snowGain.connect(master);
      noiseSrc.start();

      this.snowNoiseSrc = noiseSrc;
      this.snowFilter = snowFilter;
      this.snowGain = snowGain;
      this.unlocked = true;
    } catch {
      // Audio unavailable
    }
  }

  public updateContinuous(
    active: boolean,
    speedNorm: number,
    plowIntensity: number,
    isDrifting: boolean,
  ): void {
    if (!this.ctx || !this.engineGain || !this.engineOsc1 || !this.engineOsc2 || !this.engineFilter) {
      return;
    }
    const now = this.ctx.currentTime;
    if (!active) {
      this.engineGain.gain.setTargetAtTime(0, now, 0.08);
      if (this.snowGain) this.snowGain.gain.setTargetAtTime(0, now, 0.06);
      return;
    }

    const clampedSpeed = Math.max(0, Math.min(1.4, speedNorm));
    const baseHz = 50 + clampedSpeed * 58 + (isDrifting ? 14 : 0);
    this.engineOsc1.frequency.setTargetAtTime(baseHz, now, 0.06);
    this.engineOsc2.frequency.setTargetAtTime(baseHz * 0.5, now, 0.06);
    this.engineFilter.frequency.setTargetAtTime(160 + clampedSpeed * 220 + (isDrifting ? 90 : 0), now, 0.07);
    this.engineGain.gain.setTargetAtTime(0.065 + clampedSpeed * 0.055, now, 0.08);

    if (this.snowGain && this.snowFilter) {
      const scrapeLevel = Math.min(1, plowIntensity + (isDrifting && clampedSpeed > 0.2 ? 0.32 : 0));
      const targetVol = scrapeLevel * 0.16;
      const targetFreq = 720 + scrapeLevel * 980 + (isDrifting ? 420 : 0);
      this.snowGain.gain.setTargetAtTime(targetVol, now, 0.05);
      this.snowFilter.frequency.setTargetAtTime(targetFreq, now, 0.06);
    }
  }

  public playComboChime(comboTier: number, isDriftBonus = false): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const idx = Math.max(0, Math.min(PENTATONIC_HZ.length - 1, comboTier - 1));
    const freq = PENTATONIC_HZ[idx];

    this.playBellTone(freq, now, 0.14, 0.24);
    if (isDriftBonus) {
      this.playBellTone(freq * 1.5, now + 0.045, 0.09, 0.2);
    }
  }

  public playDriftKick(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(92, now + 0.11);
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  public playDeepDriftPop(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    // Soft punchy thump
    const sub = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(145, now);
    sub.frequency.exponentialRampToValueAtTime(52, now + 0.16);
    subGain.gain.setValueAtTime(0.22, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    sub.connect(subGain);
    subGain.connect(this.masterGain);
    sub.start(now);
    sub.stop(now + 0.19);

    // Sparkling winter twin chime
    this.playBellTone(880, now + 0.02, 0.12, 0.24);
    this.playBellTone(1318.5, now + 0.07, 0.1, 0.28);
  }

  public playBump(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(115, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.14);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 260;

    gain.gain.setValueAtTime(0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  public playTargetReached(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((hz, i) => {
      this.playBellTone(hz, now + i * 0.075, 0.14, 0.38);
    });
  }

  public playRoundComplete(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 987.77, 1046.5];
    notes.forEach((hz, i) => {
      this.playBellTone(hz, now + i * 0.065, 0.13, 0.55);
    });
  }

  public playUpgradeBuy(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    // Crisp ratchet click
    const click = this.ctx.createOscillator();
    const clickGain = this.ctx.createGain();
    click.type = 'square';
    click.frequency.setValueAtTime(640, now);
    click.frequency.exponentialRampToValueAtTime(220, now + 0.035);
    clickGain.gain.setValueAtTime(0.08, now);
    clickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
    click.connect(clickGain);
    clickGain.connect(this.masterGain);
    click.start(now);
    click.stop(now + 0.045);

    // Warm Maj7 chime
    this.playBellTone(587.33, now + 0.04, 0.11, 0.34);
    this.playBellTone(880.0, now + 0.09, 0.11, 0.38);
    this.playBellTone(1174.66, now + 0.14, 0.1, 0.42);
  }

  public playClockTick(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    if (now - this.lastTickTime < 0.85) return;
    this.lastTickTime = now;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(760, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.045);
    gain.gain.setValueAtTime(0.085, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  public playShiftOver(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const notes = [440, 392, 329.63, 261.63];
    notes.forEach((hz, i) => {
      this.playBellTone(hz, now + i * 0.11, 0.12, 0.42);
    });
  }

  private playBellTone(freq: number, startTime: number, volume: number, duration: number): void {
    if (!this.ctx || !this.masterGain || this.ctx.state === 'closed') return;
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    const safeStart = Math.max(this.ctx.currentTime, startTime);
    const safeDur = Math.max(0.04, duration);

    try {
      const osc = this.ctx.createOscillator();
      const overtone = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const overGain = this.ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, safeStart);

      overtone.type = 'triangle';
      overtone.frequency.setValueAtTime(freq * 2, safeStart);
      overGain.gain.setValueAtTime(0.18, safeStart);
      overGain.gain.exponentialRampToValueAtTime(0.001, safeStart + safeDur * 0.45);

      gain.gain.setValueAtTime(0.001, safeStart);
      gain.gain.linearRampToValueAtTime(Math.max(0.002, volume), safeStart + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0008, safeStart + safeDur);

      osc.connect(gain);
      overtone.connect(overGain);
      overGain.connect(gain);
      gain.connect(this.masterGain);

      osc.start(safeStart);
      overtone.start(safeStart);
      osc.stop(safeStart + safeDur + 0.02);
      overtone.stop(safeStart + safeDur + 0.02);
    } catch {
      // Ignore transient audio scheduling error
    }
  }

  public dispose(): void {
    try {
      this.engineOsc1?.stop();
      this.engineOsc1?.disconnect();
    } catch {
      // Ignore
    }
    try {
      this.engineOsc2?.stop();
      this.engineOsc2?.disconnect();
    } catch {
      // Ignore
    }
    try {
      this.snowNoiseSrc?.stop();
      this.snowNoiseSrc?.disconnect();
    } catch {
      // Ignore
    }
    try {
      if (this.ctx && this.ctx.state !== 'closed') {
        void this.ctx.close();
      }
    } catch {
      // Ignore
    }
    this.engineOsc1 = null;
    this.engineOsc2 = null;
    this.snowNoiseSrc = null;
    this.engineGain = null;
    this.engineFilter = null;
    this.snowGain = null;
    this.snowFilter = null;
    this.masterGain = null;
    this.ctx = null;
    this.unlocked = false;
  }
}

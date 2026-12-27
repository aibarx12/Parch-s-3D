class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private noiseBuffer: AudioBuffer | null = null;

  public setMuted(muted: boolean) {
    this.muted = muted;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    if (!this.noiseBuffer && this.ctx) {
      const len = this.ctx.sampleRate * 0.5;
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buf;
    }
    return this.ctx;
  }

  /** Sonido progresivo de agitar el dado dentro del cubilete antes de lanzar */
  public playCupShake() {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;

    const now = ctx.currentTime;
    const bursts = [0, 0.13, 0.25, 0.36, 0.46, 0.55, 0.63];
    bursts.forEach((offset, idx) => {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(840 + idx * 140, now + offset);
      filter.Q.setValueAtTime(3.4, now + offset);

      const gain = ctx.createGain();
      const peak = 0.1 + idx * 0.016;
      gain.gain.setValueAtTime(0.001, now + offset);
      gain.gain.exponentialRampToValueAtTime(peak, now + offset + 0.014);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.065);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);

      src.start(now + offset);
      src.stop(now + offset + 0.07);
    });
  }

  /** Golpe del dado contra el tablero de madera */
  public playDiceHit(intensity = 0.7) {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const clamped = Math.min(1, Math.max(0.1, intensity));
    const now = ctx.currentTime;

    const osc1 = ctx.createOscillator();
    osc1.type = 'triangle';
    osc1.frequency.setValueAtTime(620 + Math.random() * 140, now);
    osc1.frequency.exponentialRampToValueAtTime(190, now + 0.045);

    const g1 = ctx.createGain();
    g1.gain.setValueAtTime(0.18 * clamped, now);
    g1.gain.exponentialRampToValueAtTime(0.001, now + 0.05);

    osc1.connect(g1);
    g1.connect(ctx.destination);
    osc1.start(now);
    osc1.stop(now + 0.055);

    const osc2 = ctx.createOscillator();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(165, now);
    osc2.frequency.exponentialRampToValueAtTime(75, now + 0.06);

    const g2 = ctx.createGain();
    g2.gain.setValueAtTime(0.14 * clamped, now);
    g2.gain.exponentialRampToValueAtTime(0.001, now + 0.065);

    osc2.connect(g2);
    g2.connect(ctx.destination);
    osc2.start(now);
    osc2.stop(now + 0.07);
  }

  /** Efecto cinematográfico de cámara lenta e impacto brillante (5, 6 o captura) */
  public playDramaticSlowMoImpact() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const bass = ctx.createOscillator();
    bass.type = 'sine';
    bass.frequency.setValueAtTime(135, now);
    bass.frequency.exponentialRampToValueAtTime(44, now + 0.42);
    const gBass = ctx.createGain();
    gBass.gain.setValueAtTime(0.24, now);
    gBass.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
    bass.connect(gBass);
    gBass.connect(ctx.destination);
    bass.start(now);
    bass.stop(now + 0.48);

    const shimmer = ctx.createOscillator();
    shimmer.type = 'triangle';
    shimmer.frequency.setValueAtTime(880, now + 0.03);
    shimmer.frequency.exponentialRampToValueAtTime(1318.5, now + 0.25);
    const gShim = ctx.createGain();
    gShim.gain.setValueAtTime(0.001, now + 0.03);
    gShim.gain.linearRampToValueAtTime(0.09, now + 0.06);
    gShim.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
    shimmer.connect(gShim);
    gShim.connect(ctx.destination);
    shimmer.start(now + 0.03);
    shimmer.stop(now + 0.38);
  }

  /** Pulso sonoro ascendente mientras se carga la potencia del cubilete */
  public playChargeTick(charge: number) {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const c = Math.min(1, Math.max(0, charge));

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(820 + c * 980, now);
    filter.Q.setValueAtTime(4.0, now);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.09 + c * 0.09, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
    src.stop(now + 0.06);

    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(320 + c * 520, now);
    osc.frequency.exponentialRampToValueAtTime(440 + c * 680, now + 0.055);
    const gOsc = ctx.createGain();
    gOsc.gain.setValueAtTime(0.03 + c * 0.045, now);
    gOsc.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.connect(gOsc);
    gOsc.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.065);
  }

  /** Acento grave sobre la mesa cuando un rival pierde una ficha */
  public playCaptureReaction() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(82, now + 0.26);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.11, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.3);
  }

  /** Sonido sutil de escritura rápida para el narrador animado */
  public playTypewriterTick() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520 + Math.random() * 140, now);
    osc.frequency.exponentialRampToValueAtTime(280, now + 0.018);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.025, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.02);

    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.022);
  }

  /** Salto de ficha casilla por casilla */
  public playTokenHop(stepIndex = 0) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const baseFreq = 340 + Math.min(stepIndex, 10) * 18;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.35, now + 0.035);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.72, now + 0.09);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.13, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.105);
  }

  /** Sonido de captura ("comer" ficha rival) */
  public playCapture() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const impact = ctx.createOscillator();
    impact.type = 'sawtooth';
    impact.frequency.setValueAtTime(280, now);
    impact.frequency.exponentialRampToValueAtTime(72, now + 0.16);

    const impactFilter = ctx.createBiquadFilter();
    impactFilter.type = 'lowpass';
    impactFilter.frequency.setValueAtTime(1100, now);

    const gImpact = ctx.createGain();
    gImpact.gain.setValueAtTime(0.22, now);
    gImpact.gain.exponentialRampToValueAtTime(0.001, now + 0.18);

    impact.connect(impactFilter);
    impactFilter.connect(gImpact);
    gImpact.connect(ctx.destination);
    impact.start(now);
    impact.stop(now + 0.19);

    [523.25, 659.25, 783.99].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + 0.08 + i * 0.055);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now + 0.08 + i * 0.055);
      g.gain.linearRampToValueAtTime(0.12, now + 0.1 + i * 0.055);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.35 + i * 0.055);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now + 0.08 + i * 0.055);
      osc.stop(now + 0.38 + i * 0.055);
    });
  }

  /** Sonido al meter una ficha en la Meta */
  public playGoalReached() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      const t0 = now + idx * 0.07;
      osc.frequency.setValueAtTime(freq, t0);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, t0);
      g.gain.linearRampToValueAtTime(0.14, t0 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.38);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + 0.4);
    });
  }

  /** Fanfarria de victoria */
  public playVictory() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const melody = [
      { f: 523.25, t: 0, d: 0.16 },
      { f: 659.25, t: 0.14, d: 0.16 },
      { f: 783.99, t: 0.28, d: 0.16 },
      { f: 1046.5, t: 0.44, d: 0.55 },
      { f: 783.99, t: 0.44, d: 0.55 },
      { f: 659.25, t: 0.44, d: 0.55 },
    ];
    melody.forEach((n) => {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(n.f, now + n.t);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now + n.t);
      g.gain.linearRampToValueAtTime(0.15, now + n.t + 0.03);
      g.gain.exponentialRampToValueAtTime(0.001, now + n.t + n.d);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now + n.t);
      osc.stop(now + n.t + n.d + 0.02);
    });
  }
}

export const soundEngine = new SoundEngine();

class BroadcastSoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private discoTimer: number | null = null;
  private discoPlaying = false;
  private discoStep = 0;
  private noiseBuffer: AudioBuffer | null = null;
  private onBeatCallback: ((beatIndex: number, step: number) => void) | null = null;

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    if (!this.noiseBuffer && this.ctx) {
      const len = this.ctx.sampleRate * 0.25;
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < len; i += 1) {
        ch[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buf;
    }
    return this.ctx;
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
    if (muted && this.discoPlaying) {
      this.stopDiscoHouseMusic();
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public isDiscoHousePlaying(): boolean {
    return this.discoPlaying;
  }

  public startDiscoHouseMusic(onBeat?: (beatIndex: number, step: number) => void) {
    if (typeof window === 'undefined') return;
    this.onBeatCallback = onBeat ?? null;
    if (this.muted) return;
    if (this.discoPlaying) return;

    const ctx = this.ensureContext();
    if (!ctx) return;

    this.discoPlaying = true;
    this.discoStep = 0;

    // 124 BPM -> 16th note = 60000 / 124 / 4 = 120.97ms
    const stepMs = Math.round(60000 / 124 / 4);
    const playStep = () => {
      if (!this.discoPlaying || this.muted) return;
      const audioCtx = this.ensureContext();
      if (!audioCtx) return;

      const step = this.discoStep % 32; // 2-bar loop
      const barStep = step % 16;
      const now = audioCtx.currentTime;

      // Four-on-the-floor kick
      if (barStep % 4 === 0) {
        this.triggerHouseKick(audioCtx, now);
        this.onBeatCallback?.(Math.floor(step / 4), barStep);
      }

      // House clap on 2 & 4
      if (barStep === 4 || barStep === 12) {
        this.triggerHouseClap(audioCtx, now);
      }

      // Offbeat open/crisp hi-hat
      if (barStep % 4 === 2) {
        this.triggerHiHat(audioCtx, now, true);
      } else if (barStep % 2 === 1) {
        this.triggerHiHat(audioCtx, now, false);
      }

      // Funky Disco-House octave bassline (Am -> F -> G -> Em)
      const bassPattern: Record<number, number> = {
        0: 55.0, // A1
        2: 110.0, // A2
        3: 55.0,
        6: 110.0,
        8: 55.0,
        10: 98.0, // G2
        11: 65.41, // C2
        14: 110.0,
        16: 43.65, // F1
        18: 87.31, // F2
        19: 43.65,
        22: 98.0, // G2
        24: 49.0, // G1
        26: 98.0,
        27: 49.0,
        30: 82.41, // E2
      };
      const bassFreq = bassPattern[step];
      if (bassFreq) {
        this.triggerDiscoBass(audioCtx, now, bassFreq);
      }

      // Tech-House chord stabs
      if (barStep === 0 || barStep === 6 || barStep === 12) {
        const chord =
          step < 16
            ? [220.0, 261.63, 329.63, 392.0] // Am7
            : step < 24
              ? [174.61, 220.0, 261.63, 329.63] // Fmaj7
              : [196.0, 246.94, 293.66, 349.23]; // G7
        this.triggerChordStab(audioCtx, now, chord, barStep === 0 ? 0.055 : 0.036);
      }

      this.discoStep = (this.discoStep + 1) % 32;
    };

    playStep();
    this.discoTimer = window.setInterval(playStep, stepMs);
  }

  public stopDiscoHouseMusic() {
    this.discoPlaying = false;
    if (this.discoTimer !== null) {
      window.clearInterval(this.discoTimer);
      this.discoTimer = null;
    }
  }

  private triggerHouseKick(ctx: AudioContext, now: number) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(135, now);
    osc.frequency.exponentialRampToValueAtTime(46, now + 0.11);
    gain.gain.setValueAtTime(0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  private triggerHouseClap(ctx: AudioContext, now: number) {
    if (!this.noiseBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1450, now);
    filter.Q.setValueAtTime(1.4, now);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
    src.stop(now + 0.15);
  }

  private triggerHiHat(ctx: AudioContext, now: number, open: boolean) {
    if (!this.noiseBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(7500, now);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(open ? 0.055 : 0.02, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + (open ? 0.11 : 0.04));
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
    src.stop(now + (open ? 0.12 : 0.05));
  }

  private triggerDiscoBass(ctx: AudioContext, now: number, freq: number) {
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, now);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(720, now);
    filter.frequency.exponentialRampToValueAtTime(180, now + 0.18);
    filter.Q.setValueAtTime(3.2, now);
    gain.gain.setValueAtTime(0.095, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.2);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.21);
  }

  private triggerChordStab(ctx: AudioContext, now: number, freqs: number[], level: number) {
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1750, now);
    filter.frequency.exponentialRampToValueAtTime(420, now + 0.2);

    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(level, now);
    masterGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);

    filter.connect(masterGain);
    masterGain.connect(ctx.destination);

    freqs.forEach((f) => {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now);
      osc.connect(filter);
      osc.start(now);
      osc.stop(now + 0.23);
    });
  }

  public playGiftChime(diamonds = 1) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const isHighValue = diamonds >= 50;
    const notes = isHighValue ? [587.33, 739.99, 880, 1174.66] : [659.25, 880];

    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = isHighValue ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.055);
      gain.gain.setValueAtTime(0.0001, now + idx * 0.055);
      gain.gain.exponentialRampToValueAtTime(isHighValue ? 0.11 : 0.07, now + idx * 0.055 + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.055 + 0.24);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.055);
      osc.stop(now + idx * 0.055 + 0.26);
    });
  }

  public playInteractionTick() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(523.25, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.035, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  public playWheelTick(pitchOffset = 0) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(420 + pitchOffset * 8, now);
    osc.frequency.exponentialRampToValueAtTime(190, now + 0.035);
    gain.gain.setValueAtTime(0.07, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.04);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.045);
  }

  public playWinnerFanfare() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const chord = [523.25, 659.25, 783.99, 1046.5];
    chord.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const start = now + i * 0.09;
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.12, start + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.65);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.7);
    });
  }
}

export const soundEngine = new BroadcastSoundEngine();

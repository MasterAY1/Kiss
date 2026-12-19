/**
 * Procedural Web Audio silk-harp soundscape inspired by the KISS 3D film audio.
 * Zero external audio files; activates exclusively on explicit user toggle.
 */
class AmbientAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private isEnabled = false;
  private droneNodes: OscillatorNode[] = [];

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtor) return null;
      this.ctx = new AudioCtor();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.0001;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public toggle(): boolean {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return false;

    this.isEnabled = !this.isEnabled;
    const now = ctx.currentTime;

    if (this.isEnabled) {
      this.startWarmPad(ctx, this.masterGain);
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(0.11, now, 0.35);
      this.playVarietyChime(0);
    } else {
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(0.0001, now, 0.25);
      window.setTimeout(() => {
        if (!this.isEnabled) this.stopWarmPad();
      }, 450);
    }
    return this.isEnabled;
  }

  private startWarmPad(ctx: AudioContext, dest: GainNode): void {
    this.stopWarmPad();
    // Ethereal major-9th silk pad (D3, A3, E4, F#4)
    const freqs = [146.83, 220.0, 329.63, 369.99];
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 680;
    filter.connect(dest);

    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
      osc.frequency.value = f;
      g.gain.value = idx === 0 ? 0.28 : 0.14;
      osc.connect(g);
      g.connect(filter);
      osc.start();
      this.droneNodes.push(osc);
    });
  }

  private stopWarmPad(): void {
    this.droneNodes.forEach((n) => {
      try {
        n.stop();
        n.disconnect();
      } catch {
        // already stopped
      }
    });
    this.droneNodes = [];
  }

  public playVarietyChime(varietyIdx: number): void {
    if (!this.isEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    // Crystalline pentatonic chime per variety
    const notes = [587.33, 659.25, 739.99, 880.0];
    const baseFreq = notes[varietyIdx % notes.length];
    const now = ctx.currentTime;

    [baseFreq, baseFreq * 1.5].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.06);
      gain.gain.setValueAtTime(0.0001, now + i * 0.06);
      gain.gain.exponentialRampToValueAtTime(0.16 / (i + 1), now + i * 0.06 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.06 + 1.15);

      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(now + i * 0.06);
      osc.stop(now + i * 0.06 + 1.2);
    });
  }

  public dispose(): void {
    this.stopWarmPad();
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}

export const ambientAudio = new AmbientAudioEngine();

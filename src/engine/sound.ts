import type { ScoreTier } from './scoring';

const MUTE_KEY = 'sweetspot_muted_v1';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;

  constructor() {
    try {
      this.muted = localStorage.getItem(MUTE_KEY) === '1';
    } catch {
      this.muted = false;
    }
  }

  isMuted(): boolean {
    return this.muted;
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    try {
      localStorage.setItem(MUTE_KEY, this.muted ? '1' : '0');
    } catch {
      // ignore
    }
    return this.muted;
  }

  private getCtx(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private tone(freq: number, startOffset: number, duration: number, type: OscillatorType, volume: number) {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime + startOffset;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  // Subtle precision tick while needle sweeps
  tick(pitchFactor = 0.5) {
    const freq = 340 + pitchFactor * 420;
    this.tone(freq, 0, 0.032, 'triangle', 0.055);
  }

  // Invalid guess thud
  invalid() {
    this.tone(175, 0, 0.09, 'sine', 0.08);
    this.tone(140, 0.05, 0.11, 'sine', 0.06);
  }

  // Typo suggestion pop
  hint() {
    this.tone(520, 0, 0.06, 'sine', 0.06);
    this.tone(660, 0.05, 0.08, 'sine', 0.05);
  }

  // Lock-in tier sound
  revealTier(tier: ScoreTier) {
    switch (tier) {
      case 'dead-center':
        // Celebratory sparkling major-9th harmonic arpeggio
        this.tone(523.25, 0.0, 0.35, 'triangle', 0.14);   // C5
        this.tone(659.25, 0.06, 0.38, 'triangle', 0.14);  // E5
        this.tone(783.99, 0.12, 0.42, 'triangle', 0.14);  // G5
        this.tone(1046.5, 0.18, 0.55, 'sine', 0.16);      // C6
        this.tone(1174.66, 0.24, 0.65, 'sine', 0.12);     // D6
        break;
      case 'in-zone':
        // Crisp emerald ascending chord
        this.tone(440, 0.0, 0.22, 'triangle', 0.12);
        this.tone(554.37, 0.07, 0.28, 'triangle', 0.12);
        this.tone(659.25, 0.14, 0.36, 'sine', 0.13);
        break;
      case 'close':
        // Bright amber chime
        this.tone(440, 0.0, 0.18, 'triangle', 0.1);
        this.tone(523.25, 0.08, 0.25, 'sine', 0.1);
        break;
      case 'warm':
        // Soft neutral pluck
        this.tone(392, 0.0, 0.22, 'sine', 0.09);
        break;
      case 'way-off':
      case 'timeout':
        // Muted low settle
        this.tone(240, 0.0, 0.16, 'sine', 0.09);
        this.tone(185, 0.1, 0.24, 'sine', 0.08);
        break;
    }
  }
}

export const sound = new SoundEngine();

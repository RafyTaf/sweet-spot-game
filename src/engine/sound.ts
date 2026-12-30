import type { Rarity } from './cosmetics';
import type { ScoreTier } from './scoring';

const MUTE_KEY = 'sweetspot_muted_v1';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted: boolean = false;

  // Continuous cruise engine nodes
  private cruiseActive = false;
  private cruiseGain: GainNode | null = null;
  private cruiseFilter: BiquadFilterNode | null = null;
  private cruiseOsc: OscillatorNode | null = null;
  private cruiseNoise: AudioBufferSourceNode | null = null;

  constructor() {
    try {
      this.muted = localStorage.getItem(MUTE_KEY) === '1';
    } catch {
      this.muted = false;
    }

    // Unlock Web Audio on first user gesture (iOS Safari / Android Chrome autoplay compliance)
    if (typeof window !== 'undefined') {
      const unlock = () => {
        this.ensureCtx();
        window.removeEventListener('pointerdown', unlock);
        window.removeEventListener('keydown', unlock);
        window.removeEventListener('touchstart', unlock);
      };
      window.addEventListener('pointerdown', unlock, { passive: true });
      window.addEventListener('keydown', unlock, { passive: true });
      window.addEventListener('touchstart', unlock, { passive: true });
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
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.muted ? 0 : 0.85, this.ctx.currentTime, 0.04);
    }
    if (this.muted) {
      this.stopCruise();
    }
    return this.muted;
  }

  private ensureCtx(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AC =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    if (!this.ctx) {
      this.ctx = new AC();
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.ratio.value = 4;
      const master = this.ctx.createGain();
      master.gain.value = this.muted ? 0 : 0.85;
      master.connect(comp);
      comp.connect(this.ctx.destination);
      this.master = master;

      // Pre-generate 2s white noise buffer for wind, sparks & explosions
      const len = this.ctx.sampleRate * 2;
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buf;
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private getReady(): { ctx: AudioContext; out: AudioNode } | null {
    if (this.muted) return null;
    const ctx = this.ensureCtx();
    if (!ctx || !this.master) return null;
    return { ctx, out: this.master };
  }

  private tone(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    volume = 0.1,
    delay = 0,
    endFreq?: number
  ) {
    const r = this.getReady();
    if (!r) return;
    const { ctx, out } = r;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + Math.min(0.018, duration * 0.25));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + duration + 0.03);
  }

  private noise(
    duration: number,
    filterType: BiquadFilterType,
    startFreq: number,
    endFreq: number,
    volume = 0.08,
    delay = 0,
    q = 1.2
  ) {
    const r = this.getReady();
    if (!r || !this.noiseBuffer) return;
    const { ctx, out } = r;
    const now = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.Q.value = q;
    filter.frequency.setValueAtTime(Math.max(40, startFreq), now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + Math.min(0.03, duration * 0.25));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    src.start(now);
    src.stop(now + duration + 0.03);
  }

  // ===== CONTINUOUS ENGINE / CRUISE HUM =====
  startCruise() {
    if (this.cruiseActive || this.muted) return;
    const r = this.getReady();
    if (!r || !this.noiseBuffer) return;
    const { ctx, out } = r;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0.032, ctx.currentTime + 0.45);
    gain.connect(out);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 260;
    filter.Q.value = 1.4;
    filter.connect(gain);

    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = this.noiseBuffer;
    noiseSrc.loop = true;
    noiseSrc.connect(filter);
    noiseSrc.start();

    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.value = 74;
    const oscGain = ctx.createGain();
    oscGain.gain.value = 0.35;
    osc.connect(oscGain);
    oscGain.connect(filter);
    osc.start();

    this.cruiseActive = true;
    this.cruiseGain = gain;
    this.cruiseFilter = filter;
    this.cruiseOsc = osc;
    this.cruiseNoise = noiseSrc;
  }

  setCruiseThrottle(mult: number) {
    if (!this.cruiseActive || !this.ctx || !this.cruiseFilter || !this.cruiseOsc) return;
    const clamped = Math.max(0.4, Math.min(2.2, mult));
    const now = this.ctx.currentTime;
    this.cruiseFilter.frequency.setTargetAtTime(220 + clamped * 160, now, 0.12);
    this.cruiseOsc.frequency.setTargetAtTime(62 + clamped * 26, now, 0.12);
  }

  stopCruise() {
    if (!this.cruiseActive) return;
    this.cruiseActive = false;
    const ctx = this.ctx;
    const gain = this.cruiseGain;
    const osc = this.cruiseOsc;
    const noiseSrc = this.cruiseNoise;
    this.cruiseGain = null;
    this.cruiseFilter = null;
    this.cruiseOsc = null;
    this.cruiseNoise = null;
    if (ctx && gain) {
      try {
        gain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.08);
        window.setTimeout(() => {
          try { osc?.stop(); } catch {}
          try { noiseSrc?.stop(); } catch {}
        }, 280);
      } catch {
        // ignore
      }
    }
  }

  // ===== FLIGHT & UI SFX =====
  playUiTap() {
    this.tone(540, 0.04, 'sine', 0.045, 0, 620);
  }

  playEquip() {
    this.tone(420, 0.05, 'triangle', 0.065, 0, 560);
    this.tone(720, 0.08, 'sine', 0.06, 0.04, 880);
  }

  playPurchase() {
    this.tone(660, 0.09, 'triangle', 0.08, 0);
    this.tone(990, 0.16, 'sine', 0.09, 0.075);
  }

  playTakeoff() {
    this.noise(0.55, 'bandpass', 240, 1400, 0.085, 0, 1.5);
    this.tone(150, 0.48, 'sawtooth', 0.035, 0, 440);
    this.tone(260, 0.35, 'triangle', 0.05, 0.08, 560);
  }

  playLockIn() {
    this.tone(460, 0.06, 'triangle', 0.075);
    this.tone(640, 0.08, 'sine', 0.065, 0.04);
  }

  playError() {
    this.tone(190, 0.12, 'sawtooth', 0.05, 0, 150);
    this.tone(145, 0.14, 'sawtooth', 0.045, 0.06, 110);
  }

  playTick() {
    this.tone(820, 0.032, 'sine', 0.035);
  }

  tick(_progress?: number) {
    this.playTick();
  }

  revealTier(tier: ScoreTier) {
    this.playTier(tier);
  }

  playRarityUp() {
    this.tone(523.25, 0.14, 'triangle', 0.085, 0);
    this.tone(659.25, 0.14, 'triangle', 0.085, 0.065);
    this.tone(783.99, 0.18, 'triangle', 0.09, 0.13);
    this.tone(1046.5, 0.34, 'sine', 0.11, 0.195);
    this.noise(0.28, 'highpass', 2400, 6000, 0.03, 0.16, 0.8);
  }

  playRarityDown() {
    this.tone(310, 0.15, 'sawtooth', 0.055, 0, 175);
    this.tone(190, 0.22, 'triangle', 0.05, 0.09, 98);
  }

  playTier(tier: ScoreTier) {
    if (tier === 'dead-center') {
      // Punchy sub + supersonic crack + shimmering major-9th chord
      this.tone(110, 0.16, 'sine', 0.14, 0, 48);
      this.noise(0.22, 'bandpass', 1800, 4800, 0.09, 0, 1.0);
      this.tone(523.25, 0.18, 'triangle', 0.09, 0.02);
      this.tone(659.25, 0.2, 'triangle', 0.09, 0.08);
      this.tone(783.99, 0.24, 'sine', 0.095, 0.14);
      this.tone(1174.66, 0.42, 'sine', 0.1, 0.2);
    } else if (tier === 'in-zone') {
      // Clean Doppler pass + crisp major chord
      this.noise(0.26, 'bandpass', 900, 260, 0.075, 0, 1.6);
      this.tone(440, 0.14, 'triangle', 0.08, 0.02);
      this.tone(554.37, 0.16, 'triangle', 0.08, 0.08);
      this.tone(659.25, 0.28, 'sine', 0.09, 0.14);
    } else if (tier === 'close') {
      // Metallic clip + spark crackle
      this.tone(520, 0.1, 'square', 0.045, 0, 280);
      this.noise(0.18, 'highpass', 3200, 1800, 0.075, 0.01, 1.8);
      this.tone(392, 0.16, 'triangle', 0.055, 0.09);
    } else if (tier === 'warm') {
      // Structural impact + scrape
      this.tone(180, 0.18, 'sawtooth', 0.08, 0, 80);
      this.noise(0.28, 'bandpass', 1400, 320, 0.09, 0, 1.2);
      this.tone(240, 0.22, 'triangle', 0.05, 0.1, 140);
    } else {
      // Heavy explosion / crash boom
      this.tone(125, 0.38, 'sine', 0.16, 0, 34);
      this.tone(95, 0.32, 'sawtooth', 0.08, 0.01, 38);
      this.noise(0.55, 'lowpass', 1200, 140, 0.14, 0, 0.9);
      this.noise(0.25, 'highpass', 2400, 900, 0.055, 0.05, 1.2);
    }
  }

  playBarrierBreak() {
    this.noise(0.45, 'bandpass', 300, 2600, 0.1, 0, 1.2);
    this.tone(220, 0.28, 'sawtooth', 0.05, 0, 680);
    this.tone(120, 0.26, 'sine', 0.14, 0.22, 42);
    this.noise(0.35, 'highpass', 2600, 6200, 0.08, 0.22, 0.8);
    this.tone(523.25, 0.22, 'triangle', 0.085, 0.24);
    this.tone(783.99, 0.28, 'sine', 0.095, 0.32);
    this.tone(1046.5, 0.42, 'sine', 0.105, 0.4);
  }

  playCrateDrop() {
    this.noise(0.36, 'bandpass', 700, 240, 0.06, 0, 1.4);
    this.tone(140, 0.14, 'sine', 0.09, 0.28, 60);
  }

  playCratePulse(step: number) {
    const base = 260 + step * 115;
    this.tone(base, 0.11, 'triangle', 0.075, 0, base * 1.18);
    this.noise(0.08, 'bandpass', 1200 + step * 400, 1800 + step * 400, 0.035, 0, 2.0);
  }

  playCrateReveal(rarity: Rarity) {
    this.tone(110, 0.18, 'sine', 0.13, 0, 48);
    this.noise(0.24, 'highpass', 2200, 5600, 0.055, 0, 0.9);
    if (rarity === 'legendary') {
      this.tone(523.25, 0.2, 'triangle', 0.095, 0.02);
      this.tone(659.25, 0.2, 'triangle', 0.095, 0.09);
      this.tone(783.99, 0.22, 'triangle', 0.1, 0.16);
      this.tone(1046.5, 0.3, 'sine', 0.11, 0.24);
      this.tone(1318.5, 0.5, 'sine', 0.115, 0.33);
    } else if (rarity === 'epic') {
      this.tone(440, 0.16, 'triangle', 0.09, 0.02);
      this.tone(554.37, 0.18, 'triangle', 0.09, 0.09);
      this.tone(659.25, 0.24, 'sine', 0.095, 0.17);
      this.tone(880, 0.38, 'sine', 0.105, 0.26);
    } else {
      this.tone(392, 0.14, 'triangle', 0.085, 0.02);
      this.tone(523.25, 0.18, 'triangle', 0.085, 0.09);
      this.tone(659.25, 0.28, 'sine', 0.095, 0.17);
    }
  }
}

export const sound = new SoundEngine();

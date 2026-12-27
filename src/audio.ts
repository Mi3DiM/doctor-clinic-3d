// ── أصوات مولّدة بـ Web Audio (جرس، نبض، نجاح) — بلا ملفات خارجية ──────────

export class GameAudio {
  private ctx: AudioContext | null = null;
  enabled = true;

  private ensure(): AudioContext | null {
    if (!this.enabled) return null;
    try {
      if (!this.ctx) this.ctx = new AudioContext();
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return this.ctx;
    } catch {
      return null;
    }
  }

  private tone(freq: number, dur: number, type: OscillatorType = 'sine', gain = 0.12, delay = 0) {
    const ctx = this.ensure();
    if (!ctx) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(g).connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  click() { this.tone(700, 0.07, 'triangle', 0.08); }
  pickup() { this.tone(520, 0.09, 'sine', 0.1); this.tone(780, 0.1, 'sine', 0.09, 0.07); }
  putback() { this.tone(440, 0.09, 'sine', 0.09); this.tone(300, 0.12, 'sine', 0.08, 0.07); }
  bell() { this.tone(1175, 0.35, 'sine', 0.14); this.tone(1760, 0.3, 'sine', 0.08, 0.02); this.tone(1175, 0.4, 'sine', 0.12, 0.22); }
  heartbeat() { this.tone(58, 0.14, 'sine', 0.3); this.tone(52, 0.12, 'sine', 0.22, 0.18); }
  tick() { this.tone(980, 0.045, 'square', 0.035); }
  success() { [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.22, 'triangle', 0.11, i * 0.1)); }
  sad() { [392, 330, 262].forEach((f, i) => this.tone(f, 0.26, 'triangle', 0.1, i * 0.16)); }
  paper() {
    const ctx = this.ensure();
    if (!ctx) return;
    const len = Math.floor(ctx.sampleRate * 0.18);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass'; f.frequency.value = 2600;
    const g = ctx.createGain(); g.gain.value = 0.16;
    src.connect(f).connect(g).connect(ctx.destination);
    src.start();
  }
}

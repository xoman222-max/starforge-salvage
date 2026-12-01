// Synthesised sound: WebAudio oscillators only, no audio files.
// A tiny chiptune loop (bass + lead) plus one-shot effects. Safe to call before
// the AudioContext exists — everything no-ops until the first user gesture.
const LEAD = [ // A-minor neon riff, 16th-note steps at 132 BPM
  440, 0, 523, 659, 0, 523, 440, 0, 392, 0, 494, 587, 0, 494, 392, 0,
  440, 0, 523, 659, 784, 659, 523, 440, 392, 440, 494, 0, 587, 0, 0, 0,
];
const BASS = [110, 0, 0, 110, 0, 0, 98, 0, 110, 0, 0, 110, 0, 0, 123, 0];

export class AudioSys {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.musicGain = null;
    this.muted = false;
    this.musicOn = false;
    this._step = 0;
    this._timer = null;
  }

  ensure() {
    if (this.ctx) { if (this.ctx.state === 'suspended') void this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.5;
    this.master.connect(this.ctx.destination);
    this.musicGain = this.ctx.createGain();
    this.musicGain.gain.value = 0.16;
    this.musicGain.connect(this.master);
  }

  setMuted(m) {
    this.muted = m;
    if (this.master) this.master.gain.value = m ? 0 : 0.5;
  }

  _tone(freq, dur, type, vol, slideTo) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(this.master);
    o.start(t0); o.stop(t0 + dur + 0.02);
  }

  _noise(dur, vol, lowpass) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.value = lowpass;
    const g = this.ctx.createGain();
    g.gain.value = vol;
    src.connect(f); f.connect(g); g.connect(this.master);
    src.start(t0);
  }

  shoot() { this._tone(880, 0.09, 'square', 0.10, 220); }
  enemyShoot() { this._tone(320, 0.12, 'sawtooth', 0.06, 160); }
  explosion(big) {
    this._noise(big ? 0.5 : 0.25, big ? 0.5 : 0.3, big ? 900 : 1400);
    this._tone(big ? 120 : 180, big ? 0.4 : 0.2, 'sine', 0.35, 40);
  }
  hit() { this._tone(200, 0.08, 'triangle', 0.18, 90); }
  graze() { this._tone(1320, 0.05, 'sine', 0.07, 1760); }
  powerup() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => this._tone(f, 0.12, 'square', 0.12), i * 55)); }
  dash() { this._noise(0.15, 0.2, 3000); }
  waveClear() { [392, 523, 659, 784].forEach((f, i) => setTimeout(() => this._tone(f, 0.18, 'triangle', 0.16), i * 80)); }
  gameOver() { [392, 330, 262, 196].forEach((f, i) => setTimeout(() => this._tone(f, 0.3, 'sawtooth', 0.14), i * 160)); }

  startMusic() {
    if (!this.ctx || this.musicOn) return;
    this.musicOn = true;
    const stepDur = 60 / 132 / 4;
    this._timer = setInterval(() => {
      if (!this.ctx || this.muted) { this._step++; return; }
      const i = this._step % 32;
      const lead = LEAD[i], bass = BASS[i % 16];
      const t0 = this.ctx.currentTime;
      if (lead) {
        const o = this.ctx.createOscillator(); const g = this.ctx.createGain();
        o.type = 'square'; o.frequency.value = lead;
        g.gain.setValueAtTime(0.05, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + stepDur * 0.9);
        o.connect(g); g.connect(this.musicGain); o.start(t0); o.stop(t0 + stepDur);
      }
      if (bass) {
        const o = this.ctx.createOscillator(); const g = this.ctx.createGain();
        o.type = 'triangle'; o.frequency.value = bass;
        g.gain.setValueAtTime(0.22, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + stepDur * 1.8);
        o.connect(g); g.connect(this.musicGain); o.start(t0); o.stop(t0 + stepDur * 2);
      }
      this._step++;
    }, stepDur * 1000);
  }
}

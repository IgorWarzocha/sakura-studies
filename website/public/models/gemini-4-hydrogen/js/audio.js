// Procedural Web Audio Zen Soundscape (soft stream + Hirajoshi pentatonic chimes)
const HIRAJOSHI_FREQS = [293.66, 329.63, 349.23, 440.0, 466.16, 587.33, 659.25, 880.0];

export class ZenAudio {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.enabled = false;
    this.chimeTimer = null;
  }

  toggle() {
    if (!this.enabled) {
      this._start();
    } else {
      this._stop();
    }
    return this.enabled;
  }

  _start() {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.0001;
      this.masterGain.connect(this.ctx.destination);

      // Gentle filtered water stream murmur
      const bufSize = this.ctx.sampleRate * 2;
      const noiseBuf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < bufSize; i++) {
        const white = Math.random() * 2 - 1;
        last = (last + 0.04 * white) / 1.04;
        data[i] = last * 2.2;
      }

      const noiseSrc = this.ctx.createBufferSource();
      noiseSrc.buffer = noiseBuf;
      noiseSrc.loop = true;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 540;
      filter.Q.value = 0.7;

      const waterGain = this.ctx.createGain();
      waterGain.gain.value = 0.08;

      noiseSrc.connect(filter);
      filter.connect(waterGain);
      waterGain.connect(this.masterGain);
      noiseSrc.start();
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }

    const now = this.ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setValueAtTime(Math.max(0.0001, this.masterGain.gain.value), now);
    this.masterGain.gain.exponentialRampToValueAtTime(0.45, now + 0.8);

    this.enabled = true;
    this._scheduleChime();
  }

  _stop() {
    if (!this.ctx || !this.masterGain) {
      this.enabled = false;
      return;
    }
    const now = this.ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setValueAtTime(Math.max(0.0001, this.masterGain.gain.value), now);
    this.masterGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.5);
    this.enabled = false;
    if (this.chimeTimer) {
      clearTimeout(this.chimeTimer);
      this.chimeTimer = null;
    }
  }

  _scheduleChime() {
    if (!this.enabled) return;
    const delay = 2200 + Math.random() * 3800;
    this.chimeTimer = setTimeout(() => {
      if (this.enabled) {
        this._playChime();
        this._scheduleChime();
      }
    }, delay);
  }

  _playChime() {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const freq = HIRAJOSHI_FREQS[Math.floor(Math.random() * HIRAJOSHI_FREQS.length)];

    const osc = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const env = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);

    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(freq * 2, now);

    const g2 = this.ctx.createGain();
    g2.gain.value = 0.14;

    env.gain.setValueAtTime(0.0001, now);
    env.gain.exponentialRampToValueAtTime(0.11, now + 0.03);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 3.2);

    osc.connect(env);
    osc2.connect(g2);
    g2.connect(env);
    env.connect(this.masterGain);

    osc.start(now);
    osc2.start(now);
    osc.stop(now + 3.3);
    osc2.stop(now + 3.3);
  }
}

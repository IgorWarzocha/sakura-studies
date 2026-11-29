(function () {
  'use strict';

  window.SakuraDiorama = window.SakuraDiorama || {};

  class SanctuaryAudio {
    constructor() {
      this.ctx = null;
      this.enabled = false;
      this.masterGain = null;
      this.chimeTimer = null;
      // Japanese Yo & Hirajoshi pentatonic notes (Hz)
      this.scale = [293.66, 329.63, 392.00, 440.00, 493.88, 587.33, 659.25, 783.99, 880.00];
    }

    init() {
      if (this.ctx) return;
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;

      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.0;
      this.masterGain.connect(this.ctx.destination);

      // Gentle filtered stream & spring breeze bed (2s looped pink noise)
      const bufferSize = this.ctx.sampleRate * 2;
      const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const out = noiseBuffer.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55000 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.0168980;
        out[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.028;
        b6 = white * 0.115926;
      }

      const streamSrc = this.ctx.createBufferSource();
      streamSrc.buffer = noiseBuffer;
      streamSrc.loop = true;

      const bandpass = this.ctx.createBiquadFilter();
      bandpass.type = 'bandpass';
      bandpass.frequency.value = 520;
      bandpass.Q.value = 0.65;

      const streamGain = this.ctx.createGain();
      streamGain.gain.value = 0.32;

      streamSrc.connect(bandpass);
      bandpass.connect(streamGain);
      streamGain.connect(this.masterGain);
      streamSrc.start();
    }

    toggle() {
      this.init();
      if (!this.ctx) return false;
      if (this.ctx.state === 'suspended') {
        this.ctx.resume();
      }
      this.enabled = !this.enabled;
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(this.enabled ? 0.55 : 0.0, now, 0.35);

      if (this.enabled) {
        this.scheduleKotoNote();
      } else if (this.chimeTimer) {
        clearTimeout(this.chimeTimer);
        this.chimeTimer = null;
      }
      return this.enabled;
    }

    scheduleKotoNote() {
      if (!this.enabled || !this.ctx) return;
      this.playKotoPluck();
      const delayMs = 2100 + Math.random() * 3400;
      this.chimeTimer = setTimeout(() => this.scheduleKotoNote(), delayMs);
    }

    playKotoPluck() {
      if (!this.enabled || !this.ctx) return;
      const now = this.ctx.currentTime;
      const freq = this.scale[Math.floor(Math.random() * this.scale.length)];

      const osc = this.ctx.createOscillator();
      const overtone = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      const filter = this.ctx.createBiquadFilter();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now);

      overtone.type = 'sine';
      overtone.frequency.setValueAtTime(freq * 2.0, now);

      const overtoneGain = this.ctx.createGain();
      overtoneGain.gain.setValueAtTime(0.18, now);
      overtoneGain.gain.exponentialRampToValueAtTime(0.001, now + 0.8);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(2200, now);
      filter.frequency.exponentialRampToValueAtTime(420, now + 2.4);

      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(0.11, now + 0.018);
      env.gain.exponentialRampToValueAtTime(0.0008, now + 2.8);

      osc.connect(filter);
      overtone.connect(overtoneGain);
      overtoneGain.connect(filter);
      filter.connect(env);
      env.connect(this.masterGain);

      osc.start(now);
      overtone.start(now);
      osc.stop(now + 2.9);
      overtone.stop(now + 2.9);
    }

    playBambooKnock() {
      if (!this.enabled || !this.ctx) return;
      const now = this.ctx.currentTime;

      // Hollow resonant bamboo "kon!" knock
      const osc = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(415, now);
      osc.frequency.exponentialRampToValueAtTime(295, now + 0.09);

      env.gain.setValueAtTime(0.001, now);
      env.gain.linearRampToValueAtTime(0.16, now + 0.006);
      env.gain.exponentialRampToValueAtTime(0.001, now + 0.22);

      osc.connect(env);
      env.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.24);
    }
  }

  window.SakuraDiorama.SanctuaryAudio = SanctuaryAudio;
})();

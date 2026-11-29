(function () {
  'use strict';

  window.SakuraLandscape = window.SakuraLandscape || {};

  // Meditative Japanese scales tuned to A2 = 108Hz / A3 = 216Hz / A4 = 432Hz
  // so every Koto pluck and Shakuhachi breath harmonizes with the 108Hz Bonshō Temple Bell.
  const HIRAJOSHI_HZ = [
    216.00, // A3
    242.45, // B3
    256.87, // C4
    323.63, // E4
    342.88, // F4
    432.00, // A4
    484.90, // B4
    513.74, // C5
    647.27  // E5
  ];

  const YO_SCALE_HZ = [
    216.00, // A3
    242.45, // B3
    288.33, // D4
    323.63, // E4
    384.87, // G4
    432.00, // A4
    484.90, // B4
    576.65, // D5
    647.27  // E5
  ];

  const SHAKUHACHI_HZ = [
    216.00, // A3 (Ro)
    256.87, // C4 (Tsu)
    288.33, // D4 (Re)
    323.63, // E4 (Chi)
    384.87, // G4 (Ri)
    432.00  // A4 (Kan Ro)
  ];

  function clamp(v, min, max) {
    return v < min ? min : (v > max ? max : v);
  }

  /**
   * Pure zero-asset Web Audio API synthesizer for the Japanese Sakura Valley.
   * Synthesizes mountain river & bamboo breeze pink noise, Hirajōshi/Yo Koto plucks,
   * Shakuhachi bamboo flute swells, surface-tailored footsteps, shishi-odoshi bamboo knocks,
   * and a deep 6.5s FM/additive Bonshō bronze temple bell.
   */
  class LandscapeAudio {
    constructor() {
      this.ctx = null;
      this.enabled = false;
      this._explicitlyMuted = false;

      this.compressor = null;
      this.masterGain = null;
      this.directSfxGain = null;
      this.reverbNode = null;
      this.reverbSend = null;
      this.directReverbSend = null;

      this.pinkBuffer = null;
      this.whiteNoiseBuffer = null;

      this.riverGain = null;
      this.breezeGain = null;
      this._ambientStarted = false;

      this._kotoTimer = null;
      this._fluteTimer = null;
      this._scaleMode = 'hirajoshi';
      this._phraseCounter = 0;
      this._lastKotoIdx = 3;

      this._lastFootstepTime = 0;
      this._lastBellTime = 0;
      this._lastBambooTime = 0;
    }

    _ensureContext() {
      if (this.ctx) return true;
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return false;

      const ctx = new AudioCtx();
      this.ctx = ctx;

      // Soft master limiter/compressor so rich bell partials + koto + river never clip
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.knee.value = 18;
      comp.ratio.value = 3.5;
      comp.attack.value = 0.006;
      comp.release.value = 0.24;
      comp.connect(ctx.destination);
      this.compressor = comp;

      // Main ambient + footsteps bus (controlled by toggle())
      const master = ctx.createGain();
      master.gain.value = 0.0001;
      master.connect(comp);
      this.masterGain = master;

      // Dedicated direct SFX bus so explicit Bonshō bell strikes can chime softly even before ambient toggle
      const directBus = ctx.createGain();
      directBus.gain.value = 0.88;
      directBus.connect(comp);
      this.directSfxGain = directBus;

      // Pre-generate shared noise buffers & stereo valley canyon impulse response
      this.pinkBuffer = this._createSeamlessPinkNoiseBuffer(6.0);
      this.whiteNoiseBuffer = this._createShortNoiseBuffer(0.6);

      const convolver = ctx.createConvolver();
      convolver.buffer = this._createValleyImpulseBuffer(2.7);
      this.reverbNode = convolver;

      const revOut = ctx.createGain();
      revOut.gain.value = 0.42;
      convolver.connect(revOut);
      revOut.connect(master);

      const directRevConv = ctx.createConvolver();
      directRevConv.buffer = convolver.buffer;
      const directRevOut = ctx.createGain();
      directRevOut.gain.value = 0.40;
      directRevConv.connect(directRevOut);
      directRevOut.connect(directBus);

      this.reverbSend = convolver;
      this.directReverbSend = directRevConv;

      return true;
    }

    _createSeamlessPinkNoiseBuffer(durationSec) {
      const ctx = this.ctx;
      const sampleRate = ctx.sampleRate;
      const length = Math.floor(sampleRate * durationSec);
      const fadeSamples = Math.floor(sampleRate * 0.35);
      const buffer = ctx.createBuffer(2, length, sampleRate);

      for (let ch = 0; ch < 2; ch++) {
        const data = buffer.getChannelData(ch);
        let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
        const raw = new Float32Array(length + fadeSamples);

        for (let i = 0; i < raw.length; i++) {
          const white = Math.random() * 2 - 1;
          b0 = 0.99886 * b0 + white * 0.0555179;
          b1 = 0.99332 * b1 + white * 0.0750759;
          b2 = 0.96900 * b2 + white * 0.1538520;
          b3 = 0.86650 * b3 + white * 0.3104856;
          b4 = 0.55000 * b4 + white * 0.5329522;
          b5 = -0.7616 * b5 - white * 0.0168980;
          const pink = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
          b6 = white * 0.115926;
          raw[i] = clamp(pink, -0.95, 0.95);
        }

        // Crossfade tail into head for a click-free infinite loop
        for (let i = 0; i < length; i++) {
          if (i < fadeSamples) {
            const t = i / fadeSamples;
            const s = t * t * (3 - 2 * t);
            data[i] = raw[i + fadeSamples] * s + raw[length + i] * (1 - s);
          } else {
            data[i] = raw[i + fadeSamples];
          }
        }
      }

      return buffer;
    }

    _createShortNoiseBuffer(durationSec) {
      const ctx = this.ctx;
      const length = Math.floor(ctx.sampleRate * durationSec);
      const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      let prev = 0;
      for (let i = 0; i < length; i++) {
        const w = Math.random() * 2 - 1;
        // Softly smoothed natural noise
        prev = prev * 0.32 + w * 0.68;
        data[i] = prev;
      }
      return buffer;
    }

    _createValleyImpulseBuffer(durationSec) {
      const ctx = this.ctx;
      const rate = ctx.sampleRate;
      const length = Math.floor(rate * durationSec);
      const buffer = ctx.createBuffer(2, length, rate);

      for (let ch = 0; ch < 2; ch++) {
        const out = buffer.getChannelData(ch);
        let lp = 0;
        const earlyA = Math.floor(rate * (ch === 0 ? 0.058 : 0.067));
        const earlyB = Math.floor(rate * (ch === 0 ? 0.142 : 0.156));

        for (let i = 0; i < length; i++) {
          const t = i / length;
          const env = Math.pow(1 - t, 2.85) * (1 - Math.exp(-i / (rate * 0.018)));
          const n = Math.random() * 2 - 1;
          // Progressively darker canyon air absorption over time
          const damp = 0.24 + t * 0.58;
          lp = lp * damp + n * (1 - damp);
          out[i] = lp * env * 0.36;
        }

        if (earlyA < length) out[earlyA] += 0.14;
        if (earlyB < length) out[earlyB] -= 0.08;
      }

      return buffer;
    }

    _createPanner(panVal) {
      if (this.ctx && typeof this.ctx.createStereoPanner === 'function') {
        const p = this.ctx.createStereoPanner();
        p.pan.value = clamp(panVal || 0, -1, 1);
        return p;
      }
      return null;
    }

    _startContinuousAmbiance() {
      if (this._ambientStarted || !this.ctx || !this.pinkBuffer) return;
      this._ambientStarted = true;
      const ctx = this.ctx;
      const now = ctx.currentTime;

      // 1. Mountain River Stream (warm rushing body + crystalline pebble babble)
      const riverSrc = ctx.createBufferSource();
      riverSrc.buffer = this.pinkBuffer;
      riverSrc.loop = true;
      riverSrc.playbackRate.value = 1.0;

      const riverBodyFilter = ctx.createBiquadFilter();
      riverBodyFilter.type = 'bandpass';
      riverBodyFilter.frequency.value = 430;
      riverBodyFilter.Q.value = 0.68;

      const riverBabbleFilter = ctx.createBiquadFilter();
      riverBabbleFilter.type = 'bandpass';
      riverBabbleFilter.frequency.value = 1340;
      riverBabbleFilter.Q.value = 1.25;

      const riverBodyGain = ctx.createGain();
      riverBodyGain.gain.value = 0.068;

      const riverBabbleGain = ctx.createGain();
      riverBabbleGain.gain.value = 0.018;

      const riverMaster = ctx.createGain();
      riverMaster.gain.value = 1.0;
      this.riverGain = riverMaster;

      // Gentle slow water flow undulation
      const riverLfo = ctx.createOscillator();
      riverLfo.type = 'sine';
      riverLfo.frequency.value = 0.16;
      const riverLfoDepth = ctx.createGain();
      riverLfoDepth.gain.value = 95;
      riverLfo.connect(riverLfoDepth);
      riverLfoDepth.connect(riverBabbleFilter.frequency);

      riverSrc.connect(riverBodyFilter);
      riverBodyFilter.connect(riverBodyGain);
      riverBodyGain.connect(riverMaster);

      riverSrc.connect(riverBabbleFilter);
      riverBabbleFilter.connect(riverBabbleGain);
      riverBabbleGain.connect(riverMaster);

      riverMaster.connect(this.masterGain);

      // 2. Bamboo Grove & Sakura Canopy Breeze
      const breezeSrc = ctx.createBufferSource();
      breezeSrc.buffer = this.pinkBuffer;
      breezeSrc.loop = true;
      breezeSrc.playbackRate.value = 0.91;

      const breezeFilter = ctx.createBiquadFilter();
      breezeFilter.type = 'bandpass';
      breezeFilter.frequency.value = 720;
      breezeFilter.Q.value = 1.85;

      const breezeOut = ctx.createGain();
      breezeOut.gain.value = 0.032;
      this.breezeGain = breezeOut;

      // Slow sighing valley wind gusts
      const breezeSweepLfo = ctx.createOscillator();
      breezeSweepLfo.type = 'sine';
      breezeSweepLfo.frequency.value = 0.068;
      const breezeSweepDepth = ctx.createGain();
      breezeSweepDepth.gain.value = 260;
      breezeSweepLfo.connect(breezeSweepDepth);
      breezeSweepDepth.connect(breezeFilter.frequency);

      const breezeAmpLfo = ctx.createOscillator();
      breezeAmpLfo.type = 'sine';
      breezeAmpLfo.frequency.value = 0.049;
      const breezeAmpDepth = ctx.createGain();
      breezeAmpDepth.gain.value = 0.015;
      breezeAmpLfo.connect(breezeAmpDepth);
      breezeAmpDepth.connect(breezeOut.gain);

      breezeSrc.connect(breezeFilter);
      breezeFilter.connect(breezeOut);
      breezeOut.connect(this.masterGain);

      riverSrc.start(now);
      riverLfo.start(now);
      breezeSrc.start(now, 2.3);
      breezeSweepLfo.start(now);
      breezeAmpLfo.start(now);
    }

    _startGenerativeMusic() {
      this._stopGenerativeMusic();
      if (!this.enabled) return;

      const scheduleNextKoto = (initialDelayMs) => {
        const waitMs = typeof initialDelayMs === 'number'
          ? initialDelayMs
          : (2700 + Math.random() * 3400);

        this._kotoTimer = window.setTimeout(() => {
          if (!this.enabled || !this.ctx) return;

          if (this.ctx.state === 'running') {
            this._phraseCounter++;
            if (this._phraseCounter % 5 === 0) {
              this._scaleMode = this._scaleMode === 'hirajoshi' ? 'yo' : 'hirajoshi';
            }

            const scale = this._scaleMode === 'hirajoshi' ? HIRAJOSHI_HZ : YO_SCALE_HZ;
            const noteCount = Math.random() < 0.42 ? (Math.random() < 0.35 ? 3 : 2) : 1;
            const now = this.ctx.currentTime;

            for (let n = 0; n < noteCount; n++) {
              const stepDelta = Math.floor(Math.random() * 5) - 2;
              this._lastKotoIdx = clamp(this._lastKotoIdx + stepDelta, 0, scale.length - 1);
              const freq = scale[this._lastKotoIdx];
              const offsetSec = n * (0.16 + Math.random() * 0.16);
              const vel = (n === 0 ? 0.88 : 0.66) * (0.85 + Math.random() * 0.22);
              const withOshideBend = n === noteCount - 1 && Math.random() < 0.32;
              this._triggerKotoPluck(now + 0.03 + offsetSec, freq, vel, withOshideBend);
            }
          }

          scheduleNextKoto();
        }, waitMs);
      };

      const scheduleNextShakuhachi = (initialDelayMs) => {
        const waitMs = typeof initialDelayMs === 'number'
          ? initialDelayMs
          : (11500 + Math.random() * 8500);

        this._fluteTimer = window.setTimeout(() => {
          if (!this.enabled || !this.ctx) return;
          if (this.ctx.state === 'running') {
            const freq = SHAKUHACHI_HZ[Math.floor(Math.random() * SHAKUHACHI_HZ.length)];
            this._triggerShakuhachiSwell(this.ctx.currentTime + 0.05, freq);
          }
          scheduleNextShakuhachi();
        }, waitMs);
      };

      scheduleNextKoto(750);
      scheduleNextShakuhachi(5400);
    }

    _stopGenerativeMusic() {
      if (this._kotoTimer !== null) {
        window.clearTimeout(this._kotoTimer);
        this._kotoTimer = null;
      }
      if (this._fluteTimer !== null) {
        window.clearTimeout(this._fluteTimer);
        this._fluteTimer = null;
      }
    }

    _triggerKotoPluck(startTime, freq, velocity, withOshide) {
      const ctx = this.ctx;
      if (!ctx) return;

      const duration = 2.9;
      const stopTime = startTime + duration;
      const peakGain = 0.072 * clamp(velocity, 0.2, 1.2);

      const voiceFilter = ctx.createBiquadFilter();
      voiceFilter.type = 'lowpass';
      voiceFilter.frequency.setValueAtTime(Math.min(9000, freq * 6.8), startTime);
      voiceFilter.frequency.exponentialRampToValueAtTime(Math.max(280, freq * 1.55), startTime + 0.72);
      voiceFilter.Q.value = 1.1;

      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, startTime);
      env.gain.linearRampToValueAtTime(peakGain, startTime + 0.007);
      env.gain.exponentialRampToValueAtTime(peakGain * 0.34, startTime + 0.36);
      env.gain.exponentialRampToValueAtTime(0.0001, stopTime);

      const panner = this._createPanner((Math.random() - 0.5) * 0.62);
      voiceFilter.connect(env);
      if (panner) {
        env.connect(panner);
        panner.connect(this.masterGain);
        panner.connect(this.reverbSend);
      } else {
        env.connect(this.masterGain);
        env.connect(this.reverbSend);
      }

      // Silk string fundamental + 2nd & 3rd paulownia body harmonics
      const osc1 = ctx.createOscillator();
      osc1.type = 'triangle';
      osc1.frequency.setValueAtTime(freq, startTime);

      const osc2 = ctx.createOscillator();
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(freq * 2.0, startTime);
      const g2 = ctx.createGain();
      g2.gain.setValueAtTime(0.36, startTime);
      g2.gain.exponentialRampToValueAtTime(0.02, startTime + 0.95);

      if (withOshide) {
        // Subtle traditional oshide left-hand string press inflection after pluck
        const bendFreq = freq * Math.pow(2, 100 / 1200);
        osc1.frequency.setValueAtTime(freq, startTime + 0.22);
        osc1.frequency.linearRampToValueAtTime(bendFreq, startTime + 0.42);
        osc1.frequency.linearRampToValueAtTime(freq, startTime + 0.82);
        osc2.frequency.setValueAtTime(freq * 2, startTime + 0.22);
        osc2.frequency.linearRampToValueAtTime(bendFreq * 2, startTime + 0.42);
        osc2.frequency.linearRampToValueAtTime(freq * 2, startTime + 0.82);
      }

      osc1.connect(voiceFilter);
      osc2.connect(g2);
      g2.connect(voiceFilter);

      // Crisp ivory tsume plectrum transient
      if (this.whiteNoiseBuffer) {
        const pickSrc = ctx.createBufferSource();
        pickSrc.buffer = this.whiteNoiseBuffer;
        const pickBp = ctx.createBiquadFilter();
        pickBp.type = 'bandpass';
        pickBp.frequency.value = Math.min(7500, freq * 4.2);
        pickBp.Q.value = 2.2;
        const pickGain = ctx.createGain();
        pickGain.gain.setValueAtTime(0.28, startTime);
        pickGain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.022);
        pickSrc.connect(pickBp);
        pickBp.connect(pickGain);
        pickGain.connect(voiceFilter);
        pickSrc.start(startTime);
        pickSrc.stop(startTime + 0.03);
      }

      osc1.start(startTime);
      osc2.start(startTime);
      osc1.stop(stopTime + 0.02);
      osc2.stop(stopTime + 0.02);

      osc1.onended = () => {
        try {
          if (panner) panner.disconnect();
          else env.disconnect();
        } catch (_) {}
      };
    }

    _triggerShakuhachiSwell(startTime, freq) {
      const ctx = this.ctx;
      if (!ctx) return;

      const dur = 3.5 + Math.random() * 0.9;
      const stopTime = startTime + dur;
      const attackEnd = startTime + 0.95;
      const sustainEnd = startTime + dur - 1.35;

      const outEnv = ctx.createGain();
      outEnv.gain.setValueAtTime(0.0001, startTime);
      outEnv.gain.linearRampToValueAtTime(0.040, attackEnd);
      outEnv.gain.linearRampToValueAtTime(0.034, sustainEnd);
      outEnv.gain.exponentialRampToValueAtTime(0.0001, stopTime);

      const boreFilter = ctx.createBiquadFilter();
      boreFilter.type = 'lowpass';
      boreFilter.frequency.value = freq * 2.8;
      boreFilter.Q.value = 0.8;

      const panner = this._createPanner((Math.random() - 0.5) * 0.45);
      boreFilter.connect(outEnv);
      if (panner) {
        outEnv.connect(panner);
        panner.connect(this.masterGain);
        panner.connect(this.reverbSend);
      } else {
        outEnv.connect(this.masterGain);
        outEnv.connect(this.reverbSend);
      }

      // Meri-kari upward pitch glide + delayed yuri vibrato
      const startFlat = freq * Math.pow(2, -22 / 1200);
      const oscMain = ctx.createOscillator();
      oscMain.type = 'sine';
      oscMain.frequency.setValueAtTime(startFlat, startTime);
      oscMain.frequency.exponentialRampToValueAtTime(freq, startTime + 0.62);

      const oscHarm = ctx.createOscillator();
      oscHarm.type = 'triangle';
      oscHarm.frequency.setValueAtTime(startFlat * 2.0, startTime);
      oscHarm.frequency.exponentialRampToValueAtTime(freq * 2.0, startTime + 0.62);
      const harmGain = ctx.createGain();
      harmGain.gain.value = 0.14;

      const vibOsc = ctx.createOscillator();
      vibOsc.type = 'sine';
      vibOsc.frequency.value = 4.5;
      const vibGain = ctx.createGain();
      vibGain.gain.setValueAtTime(0.0001, startTime);
      vibGain.gain.linearRampToValueAtTime(0.0001, startTime + 0.85);
      vibGain.gain.linearRampToValueAtTime(freq * 0.0045, startTime + 1.7);
      vibOsc.connect(vibGain);
      vibGain.connect(oscMain.frequency);

      oscMain.connect(boreFilter);
      oscHarm.connect(harmGain);
      harmGain.connect(boreFilter);

      // Breathy bamboo embouchure air whisper
      if (this.pinkBuffer) {
        const breathSrc = ctx.createBufferSource();
        breathSrc.buffer = this.pinkBuffer;
        breathSrc.loop = true;
        const breathBp = ctx.createBiquadFilter();
        breathBp.type = 'bandpass';
        breathBp.frequency.value = freq * 2.02;
        breathBp.Q.value = 5.5;
        const breathGain = ctx.createGain();
        breathGain.gain.value = 0.42;
        breathSrc.connect(breathBp);
        breathBp.connect(breathGain);
        breathGain.connect(boreFilter);
        breathSrc.start(startTime, Math.random() * 3.0);
        breathSrc.stop(stopTime + 0.02);
      }

      oscMain.start(startTime);
      oscHarm.start(startTime);
      vibOsc.start(startTime);
      oscMain.stop(stopTime + 0.02);
      oscHarm.stop(stopTime + 0.02);
      vibOsc.stop(stopTime + 0.02);

      oscMain.onended = () => {
        try {
          if (panner) panner.disconnect();
          else outEnv.disconnect();
        } catch (_) {}
      };
    }

    /**
     * Toggles ambient valley soundscape on/off and smoothly ramps master gain.
     * @returns {boolean} enabled
     */
    toggle() {
      return this.setEnabled(!this.enabled);
    }

    setEnabled(nextEnabled) {
      const target = !!nextEnabled;
      if (target) {
        if (!this._ensureContext()) return false;
        this.enabled = true;
        this._explicitlyMuted = false;

        if (this.ctx.state === 'suspended') {
          this.ctx.resume().catch(function () {});
        }

        this._startContinuousAmbiance();
        const now = this.ctx.currentTime;
        this.masterGain.gain.cancelScheduledValues(now);
        this.masterGain.gain.setValueAtTime(Math.max(0.0001, this.masterGain.gain.value), now);
        this.masterGain.gain.linearRampToValueAtTime(0.72, now + 0.65);

        this._startGenerativeMusic();
        return true;
      }

      this.enabled = false;
      this._explicitlyMuted = true;
      this._stopGenerativeMusic();

      if (this.ctx && this.masterGain) {
        const now = this.ctx.currentTime;
        this.masterGain.gain.cancelScheduledValues(now);
        this.masterGain.gain.setValueAtTime(Math.max(0.0001, this.masterGain.gain.value), now);
        this.masterGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.45);
      }
      return false;
    }

    isEnabled() {
      return this.enabled;
    }

    /**
     * Subtle, natural surface-aware footsteps tailored to SURF tags:
     * STONE (slate tap), WOOD (hollow hinoki plank thud), SAND (gravel crunch),
     * WATER (gentle splash), and GRASS (soft brush).
     */
    playFootstep(surfaceTag, isSprinting) {
      if (!this.enabled || !this.ctx || this.ctx.state !== 'running') return;

      const now = this.ctx.currentTime;
      if (now - this._lastFootstepTime < 0.13) return;
      this._lastFootstepTime = now;

      const SURF = (window.SakuraLandscape && window.SakuraLandscape.SURF) || {
        GRASS: 0,
        STONE: 1,
        WOOD: 2,
        WATER: 3,
        SAND: 4
      };

      const ctx = this.ctx;
      const jitter = 0.92 + Math.random() * 0.16;
      const baseVol = (isSprinting ? 0.082 : 0.054) * (0.9 + Math.random() * 0.2);

      if (surfaceTag === SURF.STONE || surfaceTag === 'stone') {
        // Crisp slate ishidan tap: mineral click + tight low heel thud
        if (this.whiteNoiseBuffer) {
          const src = ctx.createBufferSource();
          src.buffer = this.whiteNoiseBuffer;
          const bp = ctx.createBiquadFilter();
          bp.type = 'bandpass';
          bp.frequency.value = 1850 * jitter;
          bp.Q.value = 2.4;
          const g = ctx.createGain();
          g.gain.setValueAtTime(baseVol * 0.95, now);
          g.gain.exponentialRampToValueAtTime(0.0001, now + 0.042);
          src.connect(bp);
          bp.connect(g);
          g.connect(this.masterGain);
          src.start(now);
          src.stop(now + 0.05);
          src.onended = () => { try { g.disconnect(); } catch (_) {} };
        }

        const thud = ctx.createOscillator();
        thud.type = 'sine';
        thud.frequency.setValueAtTime(195 * jitter, now);
        thud.frequency.exponentialRampToValueAtTime(88 * jitter, now + 0.048);
        const tg = ctx.createGain();
        tg.gain.setValueAtTime(baseVol * 0.85, now);
        tg.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);
        thud.connect(tg);
        tg.connect(this.masterGain);
        thud.start(now);
        thud.stop(now + 0.065);
        thud.onended = () => { try { tg.disconnect(); } catch (_) {} };
        return;
      }

      if (surfaceTag === SURF.WOOD || surfaceTag === 'wood') {
        // Warm hollow hinoki bridge/engawa plank thud
        const body = ctx.createOscillator();
        body.type = 'triangle';
        body.frequency.setValueAtTime(158 * jitter, now);
        body.frequency.exponentialRampToValueAtTime(84 * jitter, now + 0.085);

        const woody = ctx.createBiquadFilter();
        woody.type = 'bandpass';
        woody.frequency.value = 310 * jitter;
        woody.Q.value = 2.8;

        const bg = ctx.createGain();
        bg.gain.setValueAtTime(baseVol * 1.25, now);
        bg.gain.exponentialRampToValueAtTime(0.0001, now + 0.105);

        body.connect(woody);
        woody.connect(bg);
        bg.connect(this.masterGain);
        body.start(now);
        body.stop(now + 0.12);
        body.onended = () => { try { bg.disconnect(); } catch (_) {} };

        if (this.whiteNoiseBuffer) {
          const tap = ctx.createBufferSource();
          tap.buffer = this.whiteNoiseBuffer;
          const lp = ctx.createBiquadFilter();
          lp.type = 'lowpass';
          lp.frequency.value = 780 * jitter;
          const ng = ctx.createGain();
          ng.gain.setValueAtTime(baseVol * 0.55, now);
          ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.038);
          tap.connect(lp);
          lp.connect(ng);
          ng.connect(this.masterGain);
          tap.start(now);
          tap.stop(now + 0.045);
          tap.onended = () => { try { ng.disconnect(); } catch (_) {} };
        }
        return;
      }

      if (surfaceTag === SURF.SAND || surfaceTag === 'sand') {
        // Soft karesansui gravel / river sand heel-toe crunch
        if (this.whiteNoiseBuffer) {
          for (let grain = 0; grain < 2; grain++) {
            const t0 = now + grain * 0.028;
            const src = ctx.createBufferSource();
            src.buffer = this.whiteNoiseBuffer;
            const bp = ctx.createBiquadFilter();
            bp.type = 'bandpass';
            bp.frequency.value = (2550 + grain * 420) * jitter;
            bp.Q.value = 1.15;
            const g = ctx.createGain();
            const pk = baseVol * (grain === 0 ? 0.72 : 0.52);
            g.gain.setValueAtTime(0.0001, t0);
            g.gain.linearRampToValueAtTime(pk, t0 + 0.010);
            g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.088);
            src.connect(bp);
            bp.connect(g);
            g.connect(this.masterGain);
            src.start(t0, grain * 0.09);
            src.stop(t0 + 0.10);
            src.onended = () => { try { g.disconnect(); } catch (_) {} };
          }
        }
        return;
      }

      if (surfaceTag === SURF.WATER || surfaceTag === 'water') {
        // Gentle shallow river splash + liquid droplet chirp
        if (this.whiteNoiseBuffer) {
          const splash = ctx.createBufferSource();
          splash.buffer = this.whiteNoiseBuffer;
          const bp = ctx.createBiquadFilter();
          bp.type = 'bandpass';
          bp.frequency.setValueAtTime(520 * jitter, now);
          bp.frequency.exponentialRampToValueAtTime(1880 * jitter, now + 0.13);
          bp.Q.value = 2.0;
          const sg = ctx.createGain();
          sg.gain.setValueAtTime(0.0001, now);
          sg.gain.linearRampToValueAtTime(baseVol * 0.95, now + 0.015);
          sg.gain.exponentialRampToValueAtTime(0.0001, now + 0.19);
          splash.connect(bp);
          bp.connect(sg);
          sg.connect(this.masterGain);
          sg.connect(this.reverbSend);
          splash.start(now);
          splash.stop(now + 0.21);
          splash.onended = () => { try { sg.disconnect(); } catch (_) {} };
        }

        const drop = ctx.createOscillator();
        drop.type = 'sine';
        const dStart = now + 0.025;
        drop.frequency.setValueAtTime(430 * jitter, dStart);
        drop.frequency.exponentialRampToValueAtTime(810 * jitter, dStart + 0.05);
        const dg = ctx.createGain();
        dg.gain.setValueAtTime(baseVol * 0.34, dStart);
        dg.gain.exponentialRampToValueAtTime(0.0001, dStart + 0.055);
        drop.connect(dg);
        dg.connect(this.masterGain);
        drop.start(dStart);
        drop.stop(dStart + 0.065);
        drop.onended = () => { try { dg.disconnect(); } catch (_) {} };
        return;
      }

      // Default SURF.GRASS: soft moss & meadow grass brush
      if (this.whiteNoiseBuffer) {
        const brush = ctx.createBufferSource();
        brush.buffer = this.whiteNoiseBuffer;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = 1120 * jitter;
        bp.Q.value = 0.88;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(baseVol * 0.56, now + 0.018);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.095);
        brush.connect(bp);
        bp.connect(g);
        g.connect(this.masterGain);
        brush.start(now);
        brush.stop(now + 0.11);
        brush.onended = () => { try { g.disconnect(); } catch (_) {} };
      }

      const stepLow = ctx.createOscillator();
      stepLow.type = 'sine';
      stepLow.frequency.setValueAtTime(106 * jitter, now);
      stepLow.frequency.exponentialRampToValueAtTime(56 * jitter, now + 0.055);
      const lg = ctx.createGain();
      lg.gain.setValueAtTime(baseVol * 0.42, now);
      lg.gain.exponentialRampToValueAtTime(0.0001, now + 0.062);
      stepLow.connect(lg);
      lg.connect(this.masterGain);
      stepLow.start(now);
      stepLow.stop(now + 0.07);
      stepLow.onended = () => { try { lg.disconnect(); } catch (_) {} };
    }

    /**
     * Hollow resonant 410Hz -> 290Hz shishi-odoshi bamboo deer-scarer knock.
     */
    playBambooKnock() {
      if (!this.enabled || !this.ctx || this.ctx.state !== 'running') return;

      const now = this.ctx.currentTime;
      if (now - this._lastBambooTime < 0.18) return;
      this._lastBambooTime = now;

      const ctx = this.ctx;
      const out = ctx.createGain();
      out.gain.setValueAtTime(0.0001, now);
      out.gain.linearRampToValueAtTime(0.14, now + 0.004);
      out.gain.exponentialRampToValueAtTime(0.0001, now + 0.30);

      out.connect(this.masterGain);
      out.connect(this.reverbSend);

      // Primary hollow bamboo tube cavity: 410Hz -> 290Hz
      const tube = ctx.createOscillator();
      tube.type = 'triangle';
      tube.frequency.setValueAtTime(410, now);
      tube.frequency.exponentialRampToValueAtTime(290, now + 0.042);

      const tubeFilter = ctx.createBiquadFilter();
      tubeFilter.type = 'bandpass';
      tubeFilter.frequency.value = 345;
      tubeFilter.Q.value = 3.2;

      // Secondary bamboo node partial for authentic woody "tock"
      const nodeOsc = ctx.createOscillator();
      nodeOsc.type = 'sine';
      nodeOsc.frequency.setValueAtTime(890, now);
      nodeOsc.frequency.exponentialRampToValueAtTime(740, now + 0.035);
      const nodeGain = ctx.createGain();
      nodeGain.gain.setValueAtTime(0.28, now);
      nodeGain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);

      tube.connect(tubeFilter);
      tubeFilter.connect(out);
      nodeOsc.connect(nodeGain);
      nodeGain.connect(out);

      tube.start(now);
      nodeOsc.start(now);
      tube.stop(now + 0.32);
      nodeOsc.stop(now + 0.09);

      tube.onended = () => {
        try { out.disconnect(); } catch (_) {}
      };
    }

    /**
     * Majestic, deep FM/additive Bronze Temple Bell (Bonshō):
     * 108Hz fundamental + 108.7Hz slow beating pair + 216Hz, 325Hz, 514Hz inharmonic bronze partials
     * + initial wooden shumoku strike thud, 6.5s warm exponential resonance.
     *
     * @param {boolean} [forceIfUnlocked=true] - Allows initializing & chiming softly if user explicitly rang the bell
     */
    playBonshoBell(forceIfUnlocked) {
      const allowSoftChimeWhenOff = forceIfUnlocked !== false && (forceIfUnlocked === true || !this._explicitlyMuted);
      if (!this.enabled && !allowSoftChimeWhenOff) return;
      if (!this._ensureContext()) return;

      const ctx = this.ctx;
      const level = this.enabled ? 1.0 : 0.65;

      const fire = () => {
        const now = ctx.currentTime + 0.01;
        if (now - this._lastBellTime < 0.35) return;
        this._lastBellTime = now;
        this._synthesizeBonshoStrike(now, level);
      };

      if (ctx.state === 'running') {
        fire();
      } else {
        ctx.resume().then(fire).catch(function () {});
      }
    }

    _synthesizeBonshoStrike(startTime, level) {
      const ctx = this.ctx;

      const bellMaster = ctx.createGain();
      bellMaster.gain.value = 0.30 * clamp(level, 0.1, 1.2);

      // Warm bronze lowpass evolution over the 6.5s decay
      const warmthFilter = ctx.createBiquadFilter();
      warmthFilter.type = 'lowpass';
      warmthFilter.frequency.setValueAtTime(2800, startTime);
      warmthFilter.frequency.exponentialRampToValueAtTime(560, startTime + 4.8);
      warmthFilter.Q.value = 0.7;

      warmthFilter.connect(bellMaster);
      bellMaster.connect(this.directSfxGain);
      bellMaster.connect(this.directReverbSend);

      // 1. Heavy suspended wooden shumoku beam strike thud
      const shumokuOsc = ctx.createOscillator();
      shumokuOsc.type = 'sine';
      shumokuOsc.frequency.setValueAtTime(94, startTime);
      shumokuOsc.frequency.exponentialRampToValueAtTime(43, startTime + 0.14);
      const shumokuGain = ctx.createGain();
      shumokuGain.gain.setValueAtTime(0.62, startTime);
      shumokuGain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.18);
      shumokuOsc.connect(shumokuGain);
      shumokuGain.connect(warmthFilter);
      shumokuOsc.start(startTime);
      shumokuOsc.stop(startTime + 0.20);

      if (this.whiteNoiseBuffer) {
        const logImpact = ctx.createBufferSource();
        logImpact.buffer = this.whiteNoiseBuffer;
        const logBp = ctx.createBiquadFilter();
        logBp.type = 'bandpass';
        logBp.frequency.value = 250;
        logBp.Q.value = 1.5;
        const logGain = ctx.createGain();
        logGain.gain.setValueAtTime(0.48, startTime);
        logGain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.085);
        logImpact.connect(logBp);
        logBp.connect(logGain);
        logGain.connect(warmthFilter);
        logImpact.start(startTime);
        logImpact.stop(startTime + 0.10);
      }

      // 2. FM cast-bronze metallic bloom on initial strike (settles into pure hum)
      const fmMod = ctx.createOscillator();
      fmMod.type = 'sine';
      fmMod.frequency.value = 325.4;
      const fmIndex = ctx.createGain();
      fmIndex.gain.setValueAtTime(92, startTime);
      fmIndex.gain.exponentialRampToValueAtTime(1.5, startTime + 1.55);

      const fmCarrier = ctx.createOscillator();
      fmCarrier.type = 'sine';
      fmCarrier.frequency.value = 108.0;
      const fmOut = ctx.createGain();
      fmOut.gain.setValueAtTime(0.0001, startTime);
      fmOut.gain.linearRampToValueAtTime(0.28, startTime + 0.012);
      fmOut.gain.exponentialRampToValueAtTime(0.0001, startTime + 2.4);

      fmMod.connect(fmIndex);
      fmIndex.connect(fmCarrier.frequency);
      fmCarrier.connect(fmOut);
      fmOut.connect(warmthFilter);

      fmMod.start(startTime);
      fmCarrier.start(startTime);
      fmMod.stop(startTime + 2.5);
      fmCarrier.stop(startTime + 2.5);

      // 3. Additive Bronze Partials + 108Hz / 108.7Hz slow meditative beating pair (6.5s tail)
      const partials = [
        { freq: 108.0, amp: 0.44, decay: 6.50 }, // Fundamental hum (atari)
        { freq: 108.7, amp: 0.36, decay: 6.35 }, // 0.7Hz slow meditative beating twin mode
        { freq: 216.0, amp: 0.28, decay: 4.90 }, // Octave strike partial
        { freq: 325.0, amp: 0.18, decay: 3.45 }, // Inharmonic bronze fifth/tenth
        { freq: 514.0, amp: 0.12, decay: 2.15 }, // Upper bronze clang partial
        { freq: 842.0, amp: 0.045, decay: 0.95 } // Initial bronze rim shimmer
      ];

      let longestOsc = null;
      for (let i = 0; i < partials.length; i++) {
        const p = partials[i];
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.value = p.freq;

        const pg = ctx.createGain();
        const pEnd = startTime + p.decay;
        pg.gain.setValueAtTime(0.0001, startTime);
        pg.gain.linearRampToValueAtTime(p.amp, startTime + 0.016);
        pg.gain.exponentialRampToValueAtTime(0.0001, pEnd);

        osc.connect(pg);
        pg.connect(warmthFilter);
        osc.start(startTime);
        osc.stop(pEnd + 0.04);
        if (i === 0) longestOsc = osc;
      }

      if (longestOsc) {
        longestOsc.onended = () => {
          window.setTimeout(() => {
            try { bellMaster.disconnect(); } catch (_) {}
          }, 150);
        };
      }
    }

    /**
     * Gentle water chime when floating a Tōrō Nagashi wish lantern onto the river.
     */
    playLanternRelease() {
      if (!this.enabled || !this.ctx || this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;
      this._triggerKotoPluck(now + 0.02, 432.0, 0.55, false);
      this._triggerKotoPluck(now + 0.18, 647.27, 0.45, false);
    }

    /**
     * Optional per-frame spatial presence modulation (river proximity & elevation breeze).
     */
    update(playerState) {
      if (!this.enabled || !this.ctx || !playerState) return;
      const now = this.ctx.currentTime;
      if (this.breezeGain && typeof playerState.eyeY === 'number') {
        const altFactor = clamp((playerState.eyeY - 4.0) / 28.0, 0, 1);
        const targetBreeze = 0.028 + altFactor * 0.024;
        this.breezeGain.gain.setTargetAtTime(targetBreeze, now, 0.35);
      }
    }

    dispose() {
      this._stopGenerativeMusic();
      this.enabled = false;
      if (this.ctx) {
        try {
          this.ctx.close();
        } catch (_) {}
        this.ctx = null;
      }
    }
  }

  window.SakuraLandscape.LandscapeAudio = LandscapeAudio;
})();

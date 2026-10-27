export function createAmbience() {
  let context, output, chimes, enabled = false;
  async function toggle() {
    if (!context) {
      context = new AudioContext();
      output = context.createGain(); output.gain.value = .11; output.connect(context.destination);
      const buffer = context.createBuffer(1, context.sampleRate * 5, context.sampleRate);
      const data = buffer.getChannelData(0);
      let previous = 0;
      for (let i = 0; i < data.length; i++) { previous = (previous + .018 * (Math.random() * 2 - 1)) / 1.018; data[i] = previous * 3.8; }
      const source = context.createBufferSource(); source.buffer = buffer; source.loop = true;
      const filter = context.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 1600;
      source.connect(filter).connect(output); source.start();
    }
    if (enabled) { clearInterval(chimes); await context.suspend(); enabled = false; }
    else {
      await context.resume(); enabled = true;
      chimes = setInterval(() => {
        const oscillator = context.createOscillator(), gain = context.createGain(), time = context.currentTime;
        oscillator.frequency.value = [523.25, 659.25, 783.99, 1046.5][Math.floor(Math.random() * 4)];
        gain.gain.setValueAtTime(0, time); gain.gain.linearRampToValueAtTime(.13, time + .015); gain.gain.exponentialRampToValueAtTime(.001, time + 3);
        oscillator.connect(gain).connect(output); oscillator.start(); oscillator.stop(time + 3.1);
        oscillator.onended = () => { oscillator.disconnect(); gain.disconnect(); };
      }, 4200);
    }
    return enabled;
  }
  return { toggle, dispose() { clearInterval(chimes); context?.close(); } };
}

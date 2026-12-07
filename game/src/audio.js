// No samples or files: oscillators, filtered noise and envelopes form the whole stadium.
export function createAudio() {
  let context, master, crowd;
  let muted = false;
  function tone(frequency, duration, volume, type = 'sine', end = frequency) {
    if (!context || muted) return;
    const t = context.currentTime, osc = context.createOscillator(), gain = context.createGain();
    osc.type = type; osc.frequency.setValueAtTime(frequency, t); osc.frequency.exponentialRampToValueAtTime(Math.max(1, end), t + duration);
    gain.gain.setValueAtTime(volume, t); gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    osc.connect(gain).connect(master); osc.start(t); osc.stop(t + duration);
  }
  function noise(seconds, volume, low, loop = false) {
    const count = Math.floor(context.sampleRate * seconds), buffer = context.createBuffer(1, count, context.sampleRate);
    const data = buffer.getChannelData(0);
    // Audio randomness is independent of the match seed and never touches the simulation.
    let previous = 0;
    for (let i = 0; i < count; i++) { previous = (previous + (Math.random() * 2 - 1) * 0.15) / 1.04; data[i] = previous; }
    const source = context.createBufferSource(), filter = context.createBiquadFilter(), gain = context.createGain();
    source.buffer = buffer; source.loop = loop; filter.type = 'lowpass'; filter.frequency.value = low;
    gain.gain.setValueAtTime(volume, context.currentTime);
    if (!loop) gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + seconds);
    source.connect(filter).connect(gain).connect(master); source.start();
    if (!loop) source.stop(context.currentTime + seconds);
    return gain;
  }
  function unlock() {
    if (!context) {
      context = new (window.AudioContext || window.webkitAudioContext)();
      master = context.createGain(); master.gain.value = 0.52; master.connect(context.destination);
      crowd = noise(3, 0.09, 750, true);
      tone(620, 0.08, 0.12, 'sine', 950);
    }
    if (context.state === 'suspended') context.resume();
  }
  function play(event) {
    if (!context || muted) return;
    if (event === 'kick' || event === 'tackle') { tone(130, 0.12, 0.5, 'sine', 38); noise(0.07, 0.18, 1700); }
    if (event === 'post') tone(850, 0.3, 0.15, 'triangle', 420);
    if (event === 'whistle') { tone(2350, 0.45, 0.13, 'sine', 2650); tone(2870, 0.4, 0.05); }
    if (event === 'goal') {
      noise(2.7, 0.95, 2600);
      for (const f of [220, 277, 330, 440]) tone(f, 1.8, 0.05, 'sawtooth', f * 1.05);
      if (crowd) { crowd.gain.setValueAtTime(0.3, context.currentTime); crowd.gain.linearRampToValueAtTime(0.09, context.currentTime + 3); }
    }
  }
  function toggle() { unlock(); muted = !muted; master.gain.value = muted ? 0 : 0.52; return muted; }
  return { unlock, play, toggle };
}

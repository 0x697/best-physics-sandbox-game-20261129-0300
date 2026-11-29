// Sound, synthesized with WebAudio at run time — no audio files, no network. A thud for
// hard landings, a crack for a snapping joint, a boom for barrels, a chime for a goal.
export function createAudio() {
  let ctx = null;
  let enabled = true;

  function context() {
    if (!ctx) {
      try {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
      } catch {
        return null;
      }
    }
    if (ctx && ctx.state === 'suspended') void ctx.resume();
    return ctx;
  }

  function noiseBuffer(ac, seconds) {
    const buffer = ac.createBuffer(1, ac.sampleRate * seconds, ac.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  function burst(freq, seconds, gainValue, type = 'lowpass') {
    const ac = context();
    if (!ac || !enabled) return;
    const src = ac.createBufferSource();
    src.buffer = noiseBuffer(ac, seconds);
    const filter = ac.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = freq;
    const gain = ac.createGain();
    gain.gain.setValueAtTime(gainValue, ac.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + seconds);
    src.connect(filter).connect(gain).connect(ac.destination);
    src.start();
    src.stop(ac.currentTime + seconds);
  }

  function tone(freq0, freq1, seconds, gainValue, type = 'sine') {
    const ac = context();
    if (!ac || !enabled) return;
    const osc = ac.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq0, ac.currentTime);
    osc.frequency.exponentialRampToValueAtTime(Math.max(freq1, 1), ac.currentTime + seconds);
    const gain = ac.createGain();
    gain.gain.setValueAtTime(gainValue, ac.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + seconds);
    osc.connect(gain).connect(ac.destination);
    osc.start();
    osc.stop(ac.currentTime + seconds);
  }

  return {
    unlock() { context(); },
    toggle() { enabled = !enabled; return enabled; },
    click() { tone(660, 520, 0.06, 0.08, 'square'); },
    thud(hard) { burst(hard ? 220 : 160, hard ? 0.22 : 0.12, hard ? 0.5 : 0.25); },
    crack() { burst(1400, 0.09, 0.3, 'highpass'); tone(220, 90, 0.1, 0.15, 'sawtooth'); },
    pop() { tone(500, 900, 0.08, 0.2, 'sine'); },
    explosion() {
      burst(120, 0.7, 0.8);
      tone(90, 28, 0.6, 0.5, 'sine');
    },
    goal() {
      tone(523, 523, 0.12, 0.2, 'sine');
      setTimeout(() => tone(659, 659, 0.12, 0.2, 'sine'), 110);
      setTimeout(() => tone(784, 784, 0.22, 0.22, 'sine'), 220);
    },
    splash() { burst(500, 0.25, 0.2, 'bandpass'); },
  };
}

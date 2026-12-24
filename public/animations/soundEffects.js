(function () {
  const MUTE_KEY = "lhc_anim_muted";
  let audioCtx = null;

  function isMuted() {
    try {
      return localStorage.getItem(MUTE_KEY) === "1";
    } catch {
      return false;
    }
  }

  function setMuted(muted) {
    try {
      localStorage.setItem(MUTE_KEY, muted ? "1" : "0");
    } catch {
      // Ignore storage failures
    }
  }

  function getContext() {
    if (isMuted()) return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!audioCtx) audioCtx = new AudioCtx();
    if (audioCtx.state === "suspended") {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function playTone(ctx, { freq = 440, endFreq = null, duration = 0.12, type = "triangle", gain = 0.14, delay = 0 }) {
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (endFreq) osc.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), t0 + duration);
    amp.gain.setValueAtTime(0.0001, t0);
    amp.gain.linearRampToValueAtTime(gain, t0 + 0.01);
    amp.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(amp);
    amp.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + duration + 0.02);
  }

  function playNoiseBurst(ctx, { duration = 0.14, gain = 0.12, filterFreq = 1200, delay = 0, type = "bandpass" }) {
    const sampleRate = ctx.sampleRate;
    const length = Math.max(1, Math.floor(sampleRate * duration));
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.setValueAtTime(filterFreq, ctx.currentTime + delay);

    const amp = ctx.createGain();
    amp.gain.setValueAtTime(gain, ctx.currentTime + delay);
    amp.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + delay + duration);

    src.connect(filter);
    filter.connect(amp);
    amp.connect(ctx.destination);
    src.start(ctx.currentTime + delay);
  }

  function playEffect(soundKey) {
    const ctx = getContext();
    if (!ctx) return;

    try {
      switch (soundKey) {
        case "bat_soft":
          playNoiseBurst(ctx, { duration: 0.06, gain: 0.1, filterFreq: 950, delay: 0.34 });
          playTone(ctx, { freq: 260, endFreq: 140, duration: 0.08, type: "triangle", gain: 0.09, delay: 0.34 });
          break;
        case "bat_crisp":
          playNoiseBurst(ctx, { duration: 0.09, gain: 0.15, filterFreq: 1500, delay: 0.34 });
          playTone(ctx, { freq: 340, endFreq: 180, duration: 0.1, type: "triangle", gain: 0.13, delay: 0.34 });
          break;
        case "bat_four":
          playNoiseBurst(ctx, { duration: 0.1, gain: 0.2, filterFreq: 1900, delay: 0.34 });
          playTone(ctx, { freq: 440, endFreq: 880, duration: 0.28, type: "triangle", gain: 0.12, delay: 0.42 });
          playNoiseBurst(ctx, { duration: 0.7, gain: 0.08, filterFreq: 800, delay: 0.45, type: "lowpass" });
          break;
        case "bat_five":
          playTone(ctx, { freq: 240, endFreq: 680, duration: 0.25, type: "sine", gain: 0.1, delay: 0.12 });
          playNoiseBurst(ctx, { duration: 0.12, gain: 0.22, filterFreq: 1700, delay: 0.35 });
          playTone(ctx, { freq: 520, endFreq: 940, duration: 0.3, type: "triangle", gain: 0.13, delay: 0.44 });
          break;
        case "bat_six":
          playNoiseBurst(ctx, { duration: 0.14, gain: 0.28, filterFreq: 2100, delay: 0.34 });
          playTone(ctx, { freq: 140, endFreq: 55, duration: 0.3, type: "sawtooth", gain: 0.15, delay: 0.35 });
          playTone(ctx, { freq: 523.25, duration: 0.16, type: "triangle", gain: 0.12, delay: 0.48 });
          playTone(ctx, { freq: 659.25, duration: 0.18, type: "triangle", gain: 0.12, delay: 0.6 });
          playTone(ctx, { freq: 783.99, duration: 0.32, type: "triangle", gain: 0.14, delay: 0.72 });
          playNoiseBurst(ctx, { duration: 0.9, gain: 0.1, filterFreq: 900, delay: 0.46, type: "lowpass" });
          break;
        case "wicket_yorker":
        case "wicket_spin":
        case "wicket_swing":
          playNoiseBurst(ctx, { duration: 0.12, gain: 0.2, filterFreq: 1300, delay: 0.35 });
          playTone(ctx, { freq: 420, endFreq: 130, duration: 0.14, type: "square", gain: 0.1, delay: 0.35 });
          playTone(ctx, { freq: 310, endFreq: 95, duration: 0.18, type: "triangle", gain: 0.1, delay: 0.45 });
          break;
        case "wicket_crack":
          playNoiseBurst(ctx, { duration: 0.22, gain: 0.3, filterFreq: 1600, delay: 0.35 });
          playTone(ctx, { freq: 160, endFreq: 42, duration: 0.38, type: "sawtooth", gain: 0.2, delay: 0.35 });
          playTone(ctx, { freq: 640, endFreq: 180, duration: 0.18, type: "square", gain: 0.12, delay: 0.38 });
          playNoiseBurst(ctx, { duration: 0.35, gain: 0.14, filterFreq: 2400, delay: 0.44 });
          break;
        default:
          break;
      }
    } catch {
      // Fail silently if audio playback is blocked
    }
  }

  window.BallSoundEffects = {
    isMuted,
    setMuted,
    playEffect,
  };
})();

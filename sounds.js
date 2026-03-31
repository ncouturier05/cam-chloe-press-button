// --- Web Audio siren engine ---

let audioCtx = null;

function getAudioCtx() {
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  return audioCtx;
}

function makeDistortionCurve(amount) {
  const samples = 512;
  const curve = new Float32Array(samples);
  for (let i = 0; i < samples; i++) {
    const x = (i * 2) / samples - 1;
    curve[i] = ((Math.PI + amount) * x) / (Math.PI + amount * Math.abs(x));
  }
  return curve;
}

// Realistic fire truck wail siren
// Modelled after Federal Signal Q-series: 500→1500Hz exponential sweep
function playSiren(duration = 3.0) {
  const ac = getAudioCtx();
  if (ac.state === 'suspended') ac.resume();
  const now = ac.currentTime;

  const LOW  = 500;
  const HIGH = 1500;
  const mid  = now + duration * 0.5;
  const end  = now + duration;

  // --- Master chain ---
  const masterGain = ac.createGain();
  masterGain.gain.setValueAtTime(0, now);
  masterGain.gain.linearRampToValueAtTime(0.55, now + 0.08);
  masterGain.gain.setValueAtTime(0.55, end - 0.12);
  masterGain.gain.linearRampToValueAtTime(0, end);

  // Compressor — gives it that loud, pushed, clipping-on-PA quality
  const comp = ac.createDynamicsCompressor();
  comp.threshold.value = -18;
  comp.knee.value      = 8;
  comp.ratio.value     = 16;
  comp.attack.value    = 0.001;
  comp.release.value   = 0.05;

  // Horn resonance — real sirens go through a large horn speaker
  const hornPeak = ac.createBiquadFilter();
  hornPeak.type          = 'peaking';
  hornPeak.frequency.value = 1100;
  hornPeak.Q.value       = 1.8;
  hornPeak.gain.value    = 9;

  const hornHi = ac.createBiquadFilter();
  hornHi.type          = 'highshelf';
  hornHi.frequency.value = 3000;
  hornHi.gain.value    = -10; // cut highs — horn rolls off up top

  const hornLo = ac.createBiquadFilter();
  hornLo.type          = 'highpass';
  hornLo.frequency.value = 180; // cut sub-bass rumble

  // Waveshaper — horn + PA distortion / saturation
  const shaper = ac.createWaveShaper();
  shaper.curve       = makeDistortionCurve(60);
  shaper.oversample  = '4x';

  // Chain: shaper → hornLo → hornPeak → hornHi → comp → masterGain → out
  shaper.connect(hornLo);
  hornLo.connect(hornPeak);
  hornPeak.connect(hornHi);
  hornHi.connect(comp);
  comp.connect(masterGain);
  masterGain.connect(ac.destination);

  // Helper: sweep an oscillator up then back down exponentially
  function makeSweepOsc(type, freqMult, gainAmt) {
    const osc = ac.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(LOW * freqMult, now);
    osc.frequency.exponentialRampToValueAtTime(HIGH * freqMult, mid);
    osc.frequency.exponentialRampToValueAtTime(LOW * freqMult, end);

    // Tiny detune wobble — real mechanical sirens aren't perfectly stable
    osc.detune.setValueAtTime(0, now);
    osc.detune.linearRampToValueAtTime(12, now + 0.3);
    osc.detune.linearRampToValueAtTime(-8, mid);
    osc.detune.linearRampToValueAtTime(5, end);

    const g = ac.createGain();
    g.gain.value = gainAmt;
    osc.connect(g);
    g.connect(shaper);
    osc.start(now);
    osc.stop(end + 0.1);
  }

  // Fundamental — sawtooth is richest in harmonics, like the real thing
  makeSweepOsc('sawtooth', 1,    0.55);
  // 2nd harmonic — adds body
  makeSweepOsc('sawtooth', 2,    0.20);
  // 3rd harmonic — adds that nasal, cutting quality
  makeSweepOsc('square',   3,    0.10);
  // Sub-octave — felt more than heard, adds weight
  makeSweepOsc('sawtooth', 0.5,  0.08);

  // Slow amplitude throb (~8Hz) — mechanical sirens have a slight AM wobble
  const lfo = ac.createOscillator();
  lfo.frequency.value = 8;
  const lfoGain = ac.createGain();
  lfoGain.gain.value = 0.04;
  lfo.connect(lfoGain);
  lfoGain.connect(masterGain.gain);
  lfo.start(now);
  lfo.stop(end + 0.1);
}

// Visual burst for sound mode — red/white emergency flash + rings
function spawnSoundBurst(ox, oy) {
  playSiren();

  const rings = Array.from({ length: 5 }, (_, i) => ({
    radius: i * 20,
    speed: 5 + i * 2,
    life: 1,
    width: 7 - i,
    red: i % 2 === 0,
  }));

  let flashLife = 1;

  return {
    update() {
      rings.forEach(r => { r.radius += r.speed; r.life -= 0.01; });
      flashLife -= 0.05;
    },
    draw() {
      if (flashLife > 0) {
        const color = Math.floor(flashLife * 10) % 2 === 0 ? '255,30,30' : '255,200,0';
        const grad = ctx.createRadialGradient(ox, oy, 0, ox, oy, 80);
        grad.addColorStop(0, `rgba(${color},${flashLife * 0.95})`);
        grad.addColorStop(1, `rgba(${color},0)`);
        ctx.beginPath();
        ctx.arc(ox, oy, 80, 0, Math.PI * 2);
        ctx.fillStyle = grad;
        ctx.fill();
      }
      rings.forEach(r => {
        if (r.life <= 0) return;
        ctx.beginPath();
        ctx.arc(ox, oy, r.radius, 0, Math.PI * 2);
        ctx.strokeStyle = r.red
          ? `rgba(255,40,40,${r.life * 0.9})`
          : `rgba(255,200,0,${r.life * 0.7})`;
        ctx.lineWidth = r.width * r.life;
        ctx.stroke();
      });
    },
    get dead() { return rings.every(r => r.life <= 0); }
  };
}

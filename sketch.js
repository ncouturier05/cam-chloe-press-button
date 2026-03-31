const canvas = document.getElementById('c');
const ctx = canvas.getContext('2d');
const hint = document.getElementById('hint');
const keyDisplay = document.getElementById('key-display');

let W, H;
let originX, originY;

function resize() {
  W = canvas.width = window.innerWidth;
  H = canvas.height = window.innerHeight;
  originX = W / 2;
  originY = H / 2;
}
resize();
window.addEventListener('resize', resize);

// Click to move the burst origin
canvas.addEventListener('click', (e) => {
  originX = e.clientX;
  originY = e.clientY;
  // Draw small crosshair
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.4)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(originX - 8, originY); ctx.lineTo(originX + 8, originY);
  ctx.moveTo(originX, originY - 8); ctx.lineTo(originX, originY + 8);
  ctx.stroke();
  ctx.restore();
});

// --- Utilities ---

function seededRandom(seed) {
  let s = seed;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
}

function charToSeed(key) {
  let seed = 0;
  for (let i = 0; i < key.length; i++) seed += key.charCodeAt(i) * (i + 1);
  return seed || 42;
}

function keyToColor(key) {
  const k = key.toLowerCase();
  if ('qwert'.includes(k))   return [255, 80,  80];
  if ('yuiop'.includes(k))   return [255, 165, 0];
  if ('asdfg'.includes(k))   return [80,  200, 80];
  if ('hjkl;'.includes(k))   return [80,  160, 255];
  if ('zxcvb'.includes(k))   return [180, 80,  255];
  if ('nm,./'.includes(k))   return [255, 220, 0];
  if ('12345'.includes(k))   return [0,   220, 200];
  if ('67890'.includes(k))   return [255, 100, 200];
  return [200, 200, 200];
}

// --- Burst types ---

const burstTypes = [

  // 0: Sparks — particles that shoot out and fall
  (ox, oy, color, rng) => {
    const [r, g, b] = color;
    const count = 40 + Math.floor(rng() * 60);
    const particles = Array.from({ length: count }, () => {
      const angle = rng() * Math.PI * 2;
      const speed = 2 + rng() * 8;
      return {
        x: ox, y: oy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - rng() * 3,
        life: 1, decay: 0.012 + rng() * 0.02,
        size: 1 + rng() * 3,
      };
    });
    return {
      update() { particles.forEach(p => { p.x += p.vx; p.y += p.vy; p.vy += 0.15; p.life -= p.decay; }); },
      draw() {
        particles.forEach(p => {
          if (p.life <= 0) return;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * p.life, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(${r},${g},${b},${p.life})`;
          ctx.fill();
        });
      },
      get dead() { return particles.every(p => p.life <= 0); }
    };
  },

  // 1: Expanding rings
  (ox, oy, color, rng) => {
    const [r, g, b] = color;
    const rings = Array.from({ length: 5 + Math.floor(rng() * 6) }, (_, i) => ({
      radius: i * 15,
      speed: 3 + rng() * 4,
      life: 1,
      width: 2 + rng() * 6,
    }));
    return {
      update() { rings.forEach(ring => { ring.radius += ring.speed; ring.life -= 0.008; }); },
      draw() {
        rings.forEach(ring => {
          if (ring.life <= 0) return;
          ctx.beginPath();
          ctx.arc(ox, oy, ring.radius, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(${r},${g},${b},${ring.life * 0.8})`;
          ctx.lineWidth = ring.width * ring.life;
          ctx.stroke();
        });
      },
      get dead() { return rings.every(r => r.life <= 0); }
    };
  },

  // 2: Spiral arms
  (ox, oy, color, rng) => {
    const [r, g, b] = color;
    const arms = 2 + Math.floor(rng() * 4);
    const particles = [];
    for (let a = 0; a < arms; a++) {
      for (let i = 0; i < 60; i++) {
        const delay = i * 1.5;
        const baseAngle = (a / arms) * Math.PI * 2;
        particles.push({ delay, baseAngle, dist: 0, life: 1, size: 2 + rng() * 2 });
      }
    }
    let t = 0;
    return {
      update() {
        t++;
        particles.forEach(p => {
          if (t < p.delay) return;
          p.dist += 2.5;
          p.life -= 0.006;
        });
      },
      draw() {
        particles.forEach(p => {
          if (t < p.delay || p.life <= 0) return;
          const angle = p.baseAngle + p.dist * 0.04;
          const x = ox + Math.cos(angle) * p.dist;
          const y = oy + Math.sin(angle) * p.dist;
          ctx.beginPath();
          ctx.arc(x, y, p.size * p.life, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(${r},${g},${b},${p.life * 0.9})`;
          ctx.fill();
        });
      },
      get dead() { return particles.every(p => p.life <= 0); }
    };
  },

  // 3: Shards / lines radiating out
  (ox, oy, color, rng) => {
    const [r, g, b] = color;
    const count = 12 + Math.floor(rng() * 24);
    const shards = Array.from({ length: count }, () => {
      const angle = rng() * Math.PI * 2;
      const len = 40 + rng() * 120;
      const speed = 3 + rng() * 5;
      return { angle, len, dist: 0, speed, life: 1, width: 1 + rng() * 3 };
    });
    return {
      update() { shards.forEach(s => { s.dist += s.speed; s.life -= 0.01; }); },
      draw() {
        shards.forEach(s => {
          if (s.life <= 0) return;
          const x1 = ox + Math.cos(s.angle) * s.dist;
          const y1 = oy + Math.sin(s.angle) * s.dist;
          const x2 = ox + Math.cos(s.angle) * (s.dist + s.len);
          const y2 = oy + Math.sin(s.angle) * (s.dist + s.len);
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.strokeStyle = `rgba(${r},${g},${b},${s.life})`;
          ctx.lineWidth = s.width * s.life;
          ctx.stroke();
        });
      },
      get dead() { return shards.every(s => s.life <= 0); }
    };
  },

  // 4: Wave ripple — multiple sine-distorted rings
  (ox, oy, color, rng) => {
    const [r, g, b] = color;
    const freq = 4 + Math.floor(rng() * 10);
    const amp = 10 + rng() * 30;
    const rings = Array.from({ length: 4 }, (_, i) => ({
      radius: i * 20 + 5,
      speed: 2 + rng() * 3,
      life: 1,
      phase: rng() * Math.PI * 2,
    }));
    return {
      update() { rings.forEach(ring => { ring.radius += ring.speed; ring.life -= 0.007; ring.phase += 0.05; }); },
      draw() {
        rings.forEach(ring => {
          if (ring.life <= 0) return;
          ctx.beginPath();
          for (let a = 0; a <= Math.PI * 2; a += 0.05) {
            const r2 = ring.radius + Math.sin(a * freq + ring.phase) * amp * ring.life;
            const x = ox + Math.cos(a) * r2;
            const y = oy + Math.sin(a) * r2;
            a === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
          }
          ctx.closePath();
          ctx.strokeStyle = `rgba(${r},${g},${b},${ring.life * 0.7})`;
          ctx.lineWidth = 2 * ring.life;
          ctx.stroke();
        });
      },
      get dead() { return rings.every(r => r.life <= 0); }
    };
  },

  // 5: Pixel scatter — square pixels that fly out
  (ox, oy, color, rng) => {
    const [r, g, b] = color;
    const count = 80 + Math.floor(rng() * 80);
    const pixels = Array.from({ length: count }, () => {
      const angle = rng() * Math.PI * 2;
      const speed = 1 + rng() * 7;
      const size = 3 + Math.floor(rng() * 12);
      return { x: ox, y: oy, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, size, life: 1, decay: 0.008 + rng() * 0.015 };
    });
    return {
      update() { pixels.forEach(p => { p.x += p.vx; p.y += p.vy; p.vx *= 0.97; p.vy *= 0.97; p.life -= p.decay; }); },
      draw() {
        pixels.forEach(p => {
          if (p.life <= 0) return;
          ctx.fillStyle = `rgba(${r},${g},${b},${p.life})`;
          ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size * p.life, p.size * p.life);
        });
      },
      get dead() { return pixels.every(p => p.life <= 0); }
    };
  },

  // 6: Smoke puffs
  (ox, oy, color, rng) => {
    const [r, g, b] = color;
    const count = 20 + Math.floor(rng() * 20);
    const puffs = Array.from({ length: count }, () => {
      const angle = rng() * Math.PI * 2;
      const speed = 0.5 + rng() * 3;
      return {
        x: ox, y: oy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 0.5,
        size: 5 + rng() * 20,
        life: 0.6 + rng() * 0.4,
        decay: 0.005 + rng() * 0.008,
        grow: 0.3 + rng() * 0.5,
      };
    });
    return {
      update() { puffs.forEach(p => { p.x += p.vx; p.y += p.vy; p.vx *= 0.98; p.vy *= 0.98; p.size += p.grow; p.life -= p.decay; }); },
      draw() {
        puffs.forEach(p => {
          if (p.life <= 0) return;
          const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.size);
          grad.addColorStop(0, `rgba(${r},${g},${b},${p.life * 0.5})`);
          grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fillStyle = grad;
          ctx.fill();
        });
      },
      get dead() { return puffs.every(p => p.life <= 0); }
    };
  },

  // 7: Star burst — pointed star shapes expanding
  (ox, oy, color, rng) => {
    const [r, g, b] = color;
    const stars = Array.from({ length: 8 + Math.floor(rng() * 12) }, () => {
      const angle = rng() * Math.PI * 2;
      const speed = 2 + rng() * 5;
      const points = 4 + Math.floor(rng() * 5);
      return { x: ox, y: oy, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, points, size: 5 + rng() * 15, life: 1, decay: 0.01 + rng() * 0.015 };
    });
    return {
      update() { stars.forEach(s => { s.x += s.vx; s.y += s.vy; s.vy += 0.05; s.life -= s.decay; }); },
      draw() {
        stars.forEach(s => {
          if (s.life <= 0) return;
          ctx.save();
          ctx.translate(s.x, s.y);
          ctx.rotate(s.life * 3);
          ctx.beginPath();
          for (let i = 0; i < s.points * 2; i++) {
            const a = (i / (s.points * 2)) * Math.PI * 2;
            const rad = (i % 2 === 0 ? s.size : s.size * 0.4) * s.life;
            i === 0 ? ctx.moveTo(Math.cos(a)*rad, Math.sin(a)*rad) : ctx.lineTo(Math.cos(a)*rad, Math.sin(a)*rad);
          }
          ctx.closePath();
          ctx.fillStyle = `rgba(${r},${g},${b},${s.life * 0.9})`;
          ctx.fill();
          ctx.restore();
        });
      },
      get dead() { return stars.every(s => s.life <= 0); }
    };
  },
];

// Map key groups to burst types so each key group feels distinct
function keyToBurstType(key) {
  const k = key.toLowerCase();
  if ('qwert'.includes(k))   return 0; // sparks
  if ('yuiop'.includes(k))   return 1; // rings
  if ('asdfg'.includes(k))   return 2; // spiral
  if ('hjkl;'.includes(k))   return 3; // shards
  if ('zxcvb'.includes(k))   return 4; // wave
  if ('nm,./'.includes(k))   return 5; // pixels
  if ('12345'.includes(k))   return 6; // smoke
  if ('67890'.includes(k))   return 7; // stars
  return Math.floor(Math.abs(charToSeed(key)) % burstTypes.length);
}

// --- Mode ---
// Supported: 'texture' | 'letter' | 'image' | 'sound'
let currentMode = 'texture';

const modeButtons = document.querySelectorAll('.mode-btn');

function setMode(mode) {
  const btn = document.querySelector(`.mode-btn[data-mode="${mode}"]`);
  if (!btn || btn.classList.contains('disabled')) return;
  currentMode = mode;
  modeButtons.forEach(b => b.classList.toggle('active', b.dataset.mode === mode));
  bursts.length = 0;
  ctx.fillStyle = '#111';
  ctx.fillRect(0, 0, W, H);
}

modeButtons.forEach(btn => {
  btn.addEventListener('click', () => setMode(btn.dataset.mode));
});

// --- Active bursts ---
const bursts = [];

// Per-key state: origin and last-fire time
const keyState = {};
const REPEAT_INTERVAL = 130; // ms between pulses when held

// --- Letter animation ---
function spawnLetter(label, ox, oy, color) {
  const [r, g, b] = color;
  let scale = 0.2;
  let life = 1;
  const targetScale = 1 + Math.random() * 1.5;
  const fontSize = 80 + Math.random() * 120;
  return {
    update() {
      scale += (targetScale - scale) * 0.12;
      life -= 0.012;
    },
    draw() {
      if (life <= 0) return;
      ctx.save();
      ctx.translate(ox, oy);
      ctx.scale(scale, scale);
      ctx.globalAlpha = life;
      ctx.font = `bold ${fontSize}px monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      // Glow
      ctx.shadowColor = `rgb(${r},${g},${b})`;
      ctx.shadowBlur = 30 * life;
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.fillText(label.toUpperCase(), 0, 0);
      ctx.restore();
    },
    get dead() { return life <= 0; }
  };
}

// --- Animation loop ---
function animate() {
  requestAnimationFrame(animate);
  ctx.fillStyle = 'rgba(17,17,17,0.18)';
  ctx.fillRect(0, 0, W, H);
  for (let i = bursts.length - 1; i >= 0; i--) {
    bursts[i].update();
    bursts[i].draw();
    if (bursts[i].dead) bursts.splice(i, 1);
  }
}
animate();

function spawnBurst(key, ox, oy) {
  const color = keyToColor(key);
  const rng = seededRandom(charToSeed(key) + Date.now() % 1000);
  if (currentMode === 'letter') {
    bursts.push(spawnLetter(key === 'space' ? '␣' : key, ox, oy, color));
  } else if (currentMode === 'image') {
    bursts.push(spawnImageBurst(key === 'space' ? 'space' : key, ox, oy));
  } else if (currentMode === 'sound') {
    bursts.push(spawnSoundBurst(ox, oy));
  } else {
    const typeIndex = keyToBurstType(key);
    bursts.push(burstTypes[typeIndex](ox, oy, color, rng));
  }
}

// --- Input ---
window.addEventListener('keydown', (e) => {
  const key = e.key;

  // Tab cycles through available modes
  if (key === 'Tab') {
    e.preventDefault();
    const available = [...modeButtons].filter(b => !b.classList.contains('disabled')).map(b => b.dataset.mode);
    const idx = available.indexOf(currentMode);
    setMode(available[(idx + 1) % available.length]);
    return;
  }

  if (key === 'Delete' || key === 'Backspace') {
    bursts.length = 0;
    ctx.fillStyle = '#111';
    ctx.fillRect(0, 0, W, H);
    keyDisplay.textContent = '[cleared]';
    setTimeout(() => keyDisplay.textContent = '', 800);
    return;
  }
  if (key === 'ArrowDown') {
    const link = document.createElement('a');
    link.download = `texture-${Date.now()}.png`;
    link.href = canvas.toDataURL();
    link.click();
    keyDisplay.textContent = '[saved]';
    setTimeout(() => keyDisplay.textContent = '', 800);
    return;
  }
  if (key.length > 1 && key !== 'Space') return;

  const k = key === ' ' ? 'space' : key;
  const now = Date.now();

  if (!e.repeat) {
    // New key press: pick a fresh random origin
    const margin = 100;
    const ox = margin + Math.random() * (W - margin * 2);
    const oy = margin + Math.random() * (H - margin * 2);
    keyState[k] = { ox, oy, lastFire: now };
    spawnBurst(k, ox, oy);
  } else {
    // Held key: pulse on interval from the same origin
    const state = keyState[k];
    if (!state || now - state.lastFire < REPEAT_INTERVAL) return;
    state.lastFire = now;
    spawnBurst(k, state.ox, state.oy);
  }

  keyDisplay.textContent = key === ' ' ? 'SPACE' : key.toUpperCase();
});

window.addEventListener('keyup', (e) => {
  const k = e.key === ' ' ? 'space' : e.key;
  delete keyState[k];
});

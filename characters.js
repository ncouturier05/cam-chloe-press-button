// --- Local image assets ---

const imageFiles = [
  'spidey (1).png',  'spidey (2).png',  'spidey (3).png',  'spidey (4).png',
  'spidey (5).png',  'spidey (7).png',  'spidey (8).png',  'spidey (9).png',
  'spidey (10).png', 'spidey (11).png', 'spidey (12).png', 'spidey (13).png',
  'spidey (14).png', 'spidey (16).png', 'spidey (17).png', 'spidey (18).png',
  'spidey (19).png', 'spidey (20).png', 'spidey (21).png', 'spidey (22).png',
  'spidey (23).png', 'spidey (24).png', 'spidey (25).png', 'spidey (27).png',
  'spidey (28).png', 'spidey (29).png', 'spidey (32).png', 'spidey (33).png',
  'spidey (34).png',
];

// Preload all images
const loadedImages = imageFiles.map(file => {
  const img = new Image();
  img.src = `images/${encodeURIComponent(file)}`;
  return img;
});

// Map a key to a consistent image index
function getImageForKey(key) {
  let code = 0;
  for (let i = 0; i < key.length; i++) code += key.charCodeAt(i);
  return loadedImages[code % loadedImages.length];
}

// Animated image burst — pops in from origin, scales up, fades out
function spawnImageBurst(key, ox, oy) {
  const img = getImageForKey(key === 'space' ? 'space' : key);

  const targetScale = 0.9 + Math.random() * 0.7;
  let scale = 0.05;
  let life = 1;
  const decay = 0.007 + Math.random() * 0.005;
  let angle = (Math.random() - 0.5) * 0.4;
  const spin = (Math.random() - 0.5) * 0.025;

  // Display size — keep aspect ratio, max height ~220px
  const displayH = 180 + Math.random() * 80;
  const displayW = img.naturalWidth && img.naturalHeight
    ? (img.naturalWidth / img.naturalHeight) * displayH
    : displayH;

  return {
    update() {
      scale += (targetScale - scale) * 0.1;
      life -= decay;
      angle += spin;
    },
    draw() {
      if (life <= 0 || !img.complete) return;
      const w = (img.naturalWidth / img.naturalHeight || 1) * displayH * scale;
      const h = displayH * scale;
      ctx.save();
      ctx.translate(ox, oy);
      ctx.rotate(angle);
      ctx.globalAlpha = Math.min(life, 1);
      ctx.drawImage(img, -w / 2, -h / 2, w, h);
      ctx.restore();
    },
    get dead() { return life <= 0; }
  };
}

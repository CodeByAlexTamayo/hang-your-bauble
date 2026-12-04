import { BAUBLES, SLOTS, Store, COLORS } from './shared.js';
import { buildScene, el } from './art.js';

const svg = document.getElementById('scene');
const { nodes, fx } = buildScene(svg);
const byId = Object.fromEntries(BAUBLES.map(b => [b.id, b]));
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

// Where a new bauble is shown big before it flies to its spot (white area, top left).
const SHOW = { x: 330, y: 330, r: 150 };
const EASE_OUT = 'cubic-bezier(0.23, 1, 0.32, 1)';
const EASE_IN_OUT = 'cubic-bezier(0.65, 0, 0.35, 1)';

// ---------- QR code ----------
const drawUrl = new URL('draw.html', location.href).href;
try {
  const qr = qrcode(0, 'M');
  qr.addData(drawUrl);
  qr.make();
  document.getElementById('qr').innerHTML = qr.createSvgTag({ cellSize: 4, margin: 0, scalable: true });
} catch { document.getElementById('qr').textContent = drawUrl; }

// ---------- Rendering ----------
function setDrawing(id, img) {
  const g = nodes[id], b = byId[id];
  g.querySelector('image')?.remove();
  if (img) el('image', { href: img, x: -b.r, y: -b.r, width: b.r * 2, height: b.r * 2 }, g);
}

function updateCount() {
  const n = Object.keys(Store.state().filled).length;
  document.getElementById('filled').textContent = n;
  document.getElementById('total').textContent = SLOTS.length;
  document.getElementById('bar').style.transform = `scaleX(${n / SLOTS.length})`;
}

function renderAll() {
  const { filled } = Store.state();
  for (const b of SLOTS) setDrawing(b.id, filled[b.id]?.img);
  updateCount();
}
renderAll();

// ---------- Arrival ----------
const t = (x, y, s, rot = 0) => `translate(${x}px, ${y}px) scale(${s}) rotate(${rot}deg)`;

function caption(name) {
  const g = el('g', { class: 'caption', opacity: 0 }, fx);
  const a = el('text', { x: SHOW.x, y: SHOW.y + SHOW.r + 62, 'text-anchor': 'middle', 'font-size': 34, 'font-weight': 700, fill: COLORS.black }, g);
  a.textContent = 'A new bauble!';
  if (name) {
    const b = el('text', { x: SHOW.x, y: SHOW.y + SHOW.r + 102, 'text-anchor': 'middle', 'font-size': 26, 'font-weight': 500, fill: COLORS.black, opacity: 0.7 }, g);
    b.textContent = 'from ' + name;
  }
  return g;
}

function burst(b) {
  // Little plus-shaped sparkles, the same motif as in the artwork.
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.3, d0 = b.r + 6, d1 = b.r + 34, s = 7;
    const p = el('path', { class: 'burst', d: `M${-s} 0H${s}M0 ${-s}V${s}`, stroke: i % 2 ? COLORS.green : '#fff', 'stroke-width': 2.5 }, fx);
    p.animate([
      { transform: `translate(${b.x + Math.cos(a) * d0}px, ${b.y + Math.sin(a) * d0}px) scale(0.6)`, opacity: 1 },
      { transform: `translate(${b.x + Math.cos(a) * d1}px, ${b.y + Math.sin(a) * d1}px) scale(1)`, opacity: 0 },
    ], { duration: 750, easing: EASE_OUT }).finished.then(() => p.remove());
  }
  // A soft glow so the room can spot the newest bauble for a few seconds.
  const ring = el('circle', { class: 'ring', r: b.r + 5, fill: 'none', stroke: COLORS.green, 'stroke-width': 4 }, fx);
  ring.animate([
    { transform: `translate(${b.x}px, ${b.y}px) scale(0.95)`, opacity: 0.9 },
    { transform: `translate(${b.x}px, ${b.y}px) scale(1.45)`, opacity: 0 },
  ], { duration: 1800, iterations: 5, easing: EASE_OUT }).finished.then(() => ring.remove());
}

async function arrive(id) {
  const b = byId[id], data = Store.state().filled[id];
  if (!b || !data) return;

  if (reduced) {
    setDrawing(id, data.img);
    nodes[id].animate([{ opacity: 0 }, { opacity: 1 }], { duration: 600 });
    burst(b); updateCount();
    return;
  }

  const S = SHOW.r / b.r;
  const flyer = el('g', { class: 'flyer' }, fx);
  el('image', { href: data.img, x: -b.r, y: -b.r, width: b.r * 2, height: b.r * 2 }, flyer);
  const cap = caption(data.name);

  const midX = (SHOW.x + b.x) / 2, midY = Math.min(SHOW.y, b.y) - 120;
  const fly = flyer.animate([
    { offset: 0, transform: t(SHOW.x, -SHOW.r - 40, S, -10), opacity: 0, easing: EASE_OUT },
    { offset: 0.06, opacity: 1 },
    { offset: 0.2, transform: t(SHOW.x, SHOW.y + 14, S, 4), easing: 'ease-in-out' },
    { offset: 0.3, transform: t(SHOW.x, SHOW.y, S, -2), easing: 'ease-in-out' },
    { offset: 0.5, transform: t(SHOW.x, SHOW.y + 4, S, 1.5), easing: EASE_IN_OUT },
    { offset: 0.74, transform: t(midX, midY, S * 0.42 + 0.58, -6), easing: EASE_IN_OUT },
    { offset: 0.9, transform: t(b.x, b.y, 1.18, 0), easing: 'ease-out' },
    { offset: 0.95, transform: t(b.x, b.y, 0.94, 0), easing: 'ease-in-out' },
    { offset: 1, transform: t(b.x, b.y, 1, 0), opacity: 1 },
  ], { duration: 4600, fill: 'forwards' });

  cap.animate([
    { opacity: 0, offset: 0 }, { opacity: 0, offset: 0.18 }, { opacity: 1, offset: 0.26 },
    { opacity: 1, offset: 0.5 }, { opacity: 0, offset: 0.58 }, { opacity: 0, offset: 1 },
  ], { duration: 4600, fill: 'forwards' });

  await fly.finished;
  setDrawing(id, data.img);
  flyer.remove(); cap.remove();
  burst(b);
  updateCount();
}

// One arrival at a time, in order.
let queue = Promise.resolve();
Store.subscribe(msg => {
  if (msg.type === 'hung') queue = queue.then(() => arrive(msg.id));
  else renderAll();
});

// Double-click anywhere for full screen (for the event screen).
document.addEventListener('dblclick', () => {
  if (!document.fullscreenElement) document.documentElement.requestFullscreen?.();
  else document.exitFullscreen?.();
});

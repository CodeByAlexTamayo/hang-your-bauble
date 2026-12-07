import { BAUBLES, SLOTS, Store, COLORS, screenTopic, listenForBaubles } from './shared.js';
import { buildBackground, buildScene, el } from './art.js';
import { createTitle } from './title.js';

buildBackground(document.getElementById('bg'));
const svg = document.getElementById('scene');
const { nodes, fx, star } = buildScene(svg);
const byId = Object.fromEntries(BAUBLES.map(b => [b.id, b]));
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const EASE_OUT = 'cubic-bezier(0.23, 1, 0.32, 1)';
const EASE_IN_OUT = 'cubic-bezier(0.65, 0, 0.35, 1)';
const wait = (ms) => new Promise(r => setTimeout(r, ms));

// ---------- Title + card headline ----------
const cardTitle = document.getElementById('card-title');
const title = createTitle(document.getElementById('title'), {
  onPhrase(text) {
    cardTitle.textContent = text;
    cardTitle.classList.remove('swap'); void cardTitle.offsetWidth; cardTitle.classList.add('swap');
  },
});
document.fonts.ready.then(() => title.start());

// ---------- "How it works" pop-up ----------
const swapper = document.getElementById('swapper');
async function showSteps() {
  swapper.classList.add('steps-on');
  await wait(6500);
  swapper.classList.remove('steps-on');
}
setTimeout(showSteps, 5000);
setInterval(showSteps, 28000);

// ---------- QR code ----------
const topic = screenTopic();
const drawUrl = new URL('draw.html?t=' + topic, location.href).href;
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

// ---------- Celebration pieces ----------
const T = (x, y, s = 1, rot = 0) => `translate(${x}px, ${y}px) scale(${s}) rotate(${rot}deg)`;

function burst(b) {
  // Geometric confetti: plus signs, circles and triangles in the card's palette.
  const colors = [COLORS.green, '#fff', COLORS.purple, COLORS.green, COLORS.black, COLORS.grey];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + Math.random() * 0.4;
    const d0 = b.r + 4, d1 = b.r + 50 + Math.random() * 70, kind = i % 3, c = colors[i % colors.length];
    let p;
    if (kind === 0) p = el('path', { d: 'M-8 0H8M0 -8V8', stroke: c, 'stroke-width': 3, fill: 'none' }, fx);
    if (kind === 1) p = el('circle', { r: 6, stroke: c, 'stroke-width': 2.5, fill: 'none' }, fx);
    if (kind === 2) p = el('polygon', { points: '0,-8 7,5 -7,5', stroke: c, 'stroke-width': 2.5, fill: 'none' }, fx);
    p.classList.add('anim');
    const rot = (Math.random() - 0.5) * 300;
    p.animate([
      { transform: T(b.x + Math.cos(a) * d0, b.y + Math.sin(a) * d0, 0.5, 0), opacity: 1 },
      { transform: T(b.x + Math.cos(a) * d1, b.y + Math.sin(a) * d1 + 20, 1.1, rot), opacity: 0 },
    ], { duration: 1100 + Math.random() * 300, easing: EASE_OUT, fill: 'forwards' }).finished.then(() => p.remove());
  }
  // Glow ring so the room can spot the newest bauble.
  const ring = el('circle', { class: 'anim', r: b.r + 5, fill: 'none', stroke: COLORS.green, 'stroke-width': 4 }, fx);
  ring.animate([
    { transform: T(b.x, b.y, 0.95), opacity: 0.9 },
    { transform: T(b.x, b.y, 1.5), opacity: 0 },
  ], { duration: 1800, iterations: 5, easing: EASE_OUT }).finished.then(() => ring.remove());
}

// ---------- Arrival: falls in from above, shows itself, then settles in its spot ----------
const SHOW = { x: 330, y: 400, r: 150 }; // white area at the left, under the title

async function arrive(id) {
  const b = byId[id], data = Store.state().filled[id];
  if (!b || !data) return;
  title.moment(data.name ? ['Danke,', data.name + '!'] : ['Danke', 'schön!'], 4800);

  if (reduced) {
    setDrawing(id, data.img);
    nodes[id].animate([{ opacity: 0 }, { opacity: 1 }], { duration: 600 });
    burst(b); updateCount();
    return;
  }

  const S = SHOW.r / b.r;
  const flyer = el('g', { class: 'anim' }, fx);
  el('image', { href: data.img, x: -b.r, y: -b.r, width: b.r * 2, height: b.r * 2 }, flyer);

  // Falls gently from above the screen, sways, rests, then glides in an arc to its spot.
  const midX = (SHOW.x + b.x) / 2, midY = Math.min(SHOW.y, b.y) - 120;
  await flyer.animate([
    { offset: 0, transform: T(SHOW.x, -SHOW.r - 40, S, -10), opacity: 0, easing: EASE_OUT },
    { offset: 0.06, opacity: 1 },
    { offset: 0.2, transform: T(SHOW.x, SHOW.y + 14, S, 4), easing: 'ease-in-out' },
    { offset: 0.3, transform: T(SHOW.x, SHOW.y, S, -2), easing: 'ease-in-out' },
    { offset: 0.5, transform: T(SHOW.x, SHOW.y + 4, S, 1.5), easing: EASE_IN_OUT },
    { offset: 0.74, transform: T(midX, midY, S * 0.42 + 0.58, -6), easing: EASE_IN_OUT },
    { offset: 0.9, transform: T(b.x, b.y, 1.18, 0), easing: 'ease-out' },
    { offset: 0.95, transform: T(b.x, b.y, 0.94, 0), easing: 'ease-in-out' },
    { offset: 1, transform: T(b.x, b.y, 1, 0), opacity: 1 },
  ], { duration: 4600, fill: 'forwards' }).finished;

  setDrawing(id, data.img);
  flyer.remove();
  burst(b);
  updateCount();
  await wait(500);
}

// One arrival at a time, in order.
let queue = Promise.resolve();
Store.subscribe(msg => {
  if (msg.type === 'hung') queue = queue.then(() => arrive(msg.id));
  else renderAll();
});

// Baubles sent from real phones (scanned QR code) arrive through the relay.
const live = document.getElementById('live');
listenForBaubles(topic, ({ img, name, color }) => {
  const id = Store.place(img, name, color);
  queue = queue.then(() => arrive(id));
}, (status) => { live.dataset.status = status; });

// Shift + R: empty the tree and start again (asks first, so it can't happen by accident).
document.addEventListener('keydown', (e) => {
  if (!e.shiftKey || e.ctrlKey || e.metaKey || e.altKey || e.key.toLowerCase() !== 'r') return;
  e.preventDefault();
  if (!confirm('Empty the tree and start again?')) return;
  Store.reset();
  renderAll();
});

// Double-click anywhere for full screen (for the event screen).
document.addEventListener('dblclick', () => {
  if (!document.fullscreenElement) document.documentElement.requestFullscreen?.();
  else document.exitFullscreen?.();
});

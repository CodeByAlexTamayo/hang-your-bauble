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

function ripple(b) {
  // The other baubles wobble outwards from the landing spot, like the tree is happy.
  for (const o of BAUBLES) {
    if (o.id === b.id) continue;
    const d = Math.hypot(o.x - b.x, o.y - b.y);
    if (d > 560) continue;
    nodes[o.id].animate([
      { transform: 'scale(1)' }, { transform: 'scale(1.18)' }, { transform: 'scale(0.95)' }, { transform: 'scale(1)' },
    ], { duration: 560, delay: d * 0.9, easing: 'ease-in-out' });
  }
  star.style.transformBox = 'view-box';
  star.style.transformOrigin = '816px 207px';
  star.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.07) rotate(4deg)' }, { transform: 'scale(1)' }],
    { duration: 700, delay: Math.hypot(816 - b.x, 207 - b.y) * 0.9, easing: 'ease-in-out' });
}

// ---------- Arrival: string, unfold, swing, land ----------
const R = 150;           // size of the bauble while it is presented
const PIVOT = -12;       // the string hangs from just above the screen
const CAP_TOP = -R - 40; // where the string meets the cap (in bauble units)

async function arrive(id) {
  const b = byId[id], data = Store.state().filled[id];
  if (!b || !data) return;
  const thanks = data.name ? ['Danke,', data.name + '!'] : ['Danke', 'schön!'];

  if (reduced) {
    setDrawing(id, data.img);
    nodes[id].animate([{ opacity: 0 }, { opacity: 1 }], { duration: 600 });
    title.moment(thanks);
    updateCount();
    return;
  }

  const heroY = 430, startY = PIVOT - CAP_TOP;
  const len = (cy, s = 1) => Math.max(0, cy + CAP_TOP * s - PIVOT); // visible string length

  // Build the hanging bauble: string, cap with loop, and the drawing.
  const swing = el('g', { class: 'anim' }, fx);
  swing.style.transformOrigin = `${b.x}px ${PIVOT}px`;
  const L = 1200;
  const string = el('path', { d: `M${b.x} ${PIVOT}V${PIVOT + L}`, stroke: COLORS.green, 'stroke-width': 3, fill: 'none' }, swing);
  string.style.strokeDasharray = `${L} ${L}`;
  string.style.strokeDashoffset = L - len(startY);
  const drop = el('g', { class: 'anim' }, swing);
  drop.style.transform = T(b.x, startY);
  const cap = el('g', {}, drop);
  el('path', { d: `M-15 ${-R - 26}a15 14 0 0 1 30 0`, stroke: COLORS.black, 'stroke-width': 5, fill: 'none' }, cap);
  el('rect', { x: -34, y: -R - 27, width: 68, height: 32, rx: 4, fill: COLORS.black }, cap);
  const unfold = el('g', { class: 'unfold' }, drop);
  el('image', { href: data.img, x: -R, y: -R, width: R * 2, height: R * 2 }, unfold);
  unfold.style.transform = 'scaleY(0.05)';

  // 1. String and folded bauble come down together.
  const d1 = 900;
  string.animate([{ strokeDashoffset: L - len(startY) }, { strokeDashoffset: L - len(heroY) }], { duration: d1, easing: EASE_OUT, fill: 'forwards' });
  await drop.animate([{ transform: T(b.x, startY) }, { transform: T(b.x, heroY) }], { duration: d1, easing: EASE_OUT, fill: 'forwards' }).finished;

  // 2. It unfolds downwards, revealing the drawing.
  title.moment(thanks, 4600);
  const unf = unfold.animate([
    { transform: 'scaleY(0.05)' }, { transform: 'scaleY(1.06)', offset: 0.7 }, { transform: 'scaleY(1)' },
  ], { duration: 750, easing: EASE_OUT, fill: 'forwards' });

  // 3. ...and swings from the string like a real bauble, settling down.
  const sw = swing.animate([
    { transform: 'rotate(0deg)' }, { transform: 'rotate(5.5deg)' }, { transform: 'rotate(-4deg)' },
    { transform: 'rotate(2.6deg)' }, { transform: 'rotate(-1.5deg)' }, { transform: 'rotate(0.7deg)' }, { transform: 'rotate(0deg)' },
  ], { duration: 2600, delay: 250, easing: 'ease-in-out', fill: 'forwards' });
  await Promise.all([unf.finished, sw.finished]);
  await wait(250);

  // 4. It lowers into its spot on the tree and shrinks to size.
  const s = b.r / R, d4 = 1150;
  string.animate([{ strokeDashoffset: L - len(heroY) }, { strokeDashoffset: L - len(b.y, s) }], { duration: d4, easing: EASE_IN_OUT, fill: 'forwards' });
  cap.animate([{ opacity: 1 }, { opacity: 1, offset: 0.55 }, { opacity: 0 }], { duration: d4, fill: 'forwards' });
  await drop.animate([{ transform: T(b.x, heroY) }, { transform: T(b.x, b.y, s) }], { duration: d4, easing: EASE_IN_OUT, fill: 'forwards' }).finished;

  // 5. Land: the drawing takes its place, the string pulls back up, the tree reacts.
  setDrawing(id, data.img);
  drop.remove();
  burst(b);
  ripple(b);
  updateCount();
  await string.animate([{ strokeDashoffset: L - len(b.y, s) }, { strokeDashoffset: L }], { duration: 650, easing: EASE_IN_OUT, fill: 'forwards' }).finished;
  swing.remove();
  await wait(600);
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

// Double-click anywhere for full screen (for the event screen).
document.addEventListener('dblclick', () => {
  if (!document.fullscreenElement) document.documentElement.requestFullscreen?.();
  else document.exitFullscreen?.();
});

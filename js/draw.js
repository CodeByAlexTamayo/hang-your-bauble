import { COLORS, PENS, SLOTS, Store, sendToScreen } from './shared.js';

// Opened from the big screen's QR code: send through the relay to that screen.
// Without ?t= (e.g. inside the prototype page) it works locally in this browser.
const TOPIC = new URLSearchParams(location.search).get('t');

const $ = (id) => document.getElementById(id);
const app = $('app'), ball = $('ball'), pad = $('pad'), hint = $('hint');
const btnSend = $('send'), btnUndo = $('undo'), btnClear = $('clear'), btnSize = $('size');
const ctx = pad.getContext('2d');
if (new URLSearchParams(location.search).has('mock')) document.body.classList.add('mock');
const SIZES = { thin: 0.022, thick: 0.055 }; // stroke width as a share of the bauble diameter
const NAMES = { black: 'black', purple: 'purple', grey: 'silver grey' };

let slot = null, strokes = [], cleared = null, pen = null, size = 'thin', current = null, sent = false;

// ---------- Setup ----------
function start() {
  // The big screen decides the final spot; the phone only needs a colour.
  slot = TOPIC ? SLOTS[Math.floor(Math.random() * SLOTS.length)] : Store.reserve();
  sent = false;
  if (!slot) { app.dataset.view = 'full'; return; }
  strokes = []; cleared = null;
  ball.style.setProperty('--ball', COLORS[slot.color]);
  ball.style.background = COLORS[slot.color];
  ball.dataset.color = slot.color;
  $('sub').textContent = `A wish or a feeling: draw it on your ${NAMES[slot.color]} bauble with your finger.`;
  buildPens(PENS[slot.color]);
  hint.classList.remove('gone');
  $('name').value = sessionStorage.getItem('hyb-name') || '';
  app.dataset.view = 'draw';
  resize();
  sync();
}

function buildPens(list) {
  const wrap = $('pens');
  wrap.innerHTML = '';
  list.forEach((c, i) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'pen'; b.role = 'radio';
    b.style.setProperty('--c', COLORS[c]);
    b.setAttribute('aria-label', c + ' pen');
    b.addEventListener('click', () => choosePen(c));
    b.dataset.color = c;
    wrap.appendChild(b);
  });
  choosePen(list.includes('white') ? 'white' : list[0]);
}
function choosePen(c) {
  pen = c;
  for (const b of $('pens').children) b.setAttribute('aria-checked', b.dataset.color === c);
}

// ---------- Canvas ----------
function resize() {
  const d = pad.getBoundingClientRect().width, dpr = Math.min(devicePixelRatio || 1, 3);
  pad.width = pad.height = Math.round(d * dpr);
  redraw();
}
new ResizeObserver(resize).observe(pad);

function paint(c, px, list) {
  c.lineCap = 'round'; c.lineJoin = 'round';
  for (const s of list) {
    const p = s.pts;
    c.strokeStyle = COLORS[s.color];
    c.fillStyle = COLORS[s.color];
    c.lineWidth = s.w * px;
    if (p.length === 1) { c.beginPath(); c.arc(p[0][0] * px, p[0][1] * px, s.w * px / 2, 0, Math.PI * 2); c.fill(); continue; }
    c.beginPath();
    c.moveTo(p[0][0] * px, p[0][1] * px);
    for (let i = 1; i < p.length - 1; i++) {
      const mx = (p[i][0] + p[i + 1][0]) / 2, my = (p[i][1] + p[i + 1][1]) / 2;
      c.quadraticCurveTo(p[i][0] * px, p[i][1] * px, mx * px, my * px);
    }
    const l = p[p.length - 1]; c.lineTo(l[0] * px, l[1] * px);
    c.stroke();
  }
}
function redraw() {
  ctx.clearRect(0, 0, pad.width, pad.height);
  paint(ctx, pad.width, current ? [...strokes, current] : strokes);
}

function point(e) {
  const r = pad.getBoundingClientRect();
  return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height];
}
pad.addEventListener('pointerdown', (e) => {
  if (current || app.dataset.view !== 'draw') return; // ignore a second finger
  pad.setPointerCapture(e.pointerId);
  current = { color: pen, w: SIZES[size], pts: [point(e)], id: e.pointerId };
  hint.classList.add('gone');
  redraw();
});
pad.addEventListener('pointermove', (e) => {
  if (!current || e.pointerId !== current.id) return;
  for (const ev of e.getCoalescedEvents?.() || [e]) current.pts.push(point(ev));
  redraw();
});
const end = (e) => {
  if (!current || e.pointerId !== current.id) return;
  strokes.push(current); current = null; cleared = null;
  redraw(); sync();
};
pad.addEventListener('pointerup', end);
pad.addEventListener('pointercancel', end);

// ---------- Tools ----------
btnUndo.addEventListener('click', () => {
  if (cleared) { strokes = cleared; cleared = null; }
  else strokes.pop();
  redraw(); sync();
});
btnClear.addEventListener('click', () => {
  if (!strokes.length) return;
  cleared = strokes; strokes = [];
  redraw(); sync();
});
btnSize.addEventListener('click', () => {
  size = size === 'thin' ? 'thick' : 'thin';
  btnSize.dataset.size = size;
  btnSize.setAttribute('aria-label', 'Pen size: ' + size);
});

function sync() {
  const has = strokes.length > 0;
  btnSend.disabled = !has;
  btnSend.querySelector('.label').textContent = has ? 'Hang it on the tree' : 'Draw something first';
  btnUndo.disabled = !has && !cleared;
  btnClear.disabled = !has;
  if (!has && !cleared) hint.classList.remove('gone');
}

// ---------- Send ----------
function exportImage() {
  const px = 384, c = document.createElement('canvas');
  c.width = c.height = px;
  const x = c.getContext('2d');
  x.beginPath(); x.arc(px / 2, px / 2, px / 2, 0, Math.PI * 2); x.clip();
  x.fillStyle = COLORS[slot.color]; x.fillRect(0, 0, px, px);
  paint(x, px, strokes);
  return c.toDataURL('image/png');
}

btnSend.addEventListener('click', async () => {
  if (!strokes.length || sent) return;
  sent = true;
  const img = exportImage(), name = $('name').value.trim();
  sessionStorage.setItem('hyb-name', name);
  navigator.vibrate?.(12);

  if (TOPIC) {
    const label = btnSend.querySelector('.label');
    label.textContent = 'Sending…';
    btnSend.disabled = true;
    try {
      const blob = await (await fetch(img)).blob();
      await Promise.all([
        sendToScreen(TOPIC, blob, { name, color: slot.color }),
        new Promise(r => setTimeout(r, 300)),
      ]);
    } catch (err) {
      sent = false;
      btnSend.disabled = false;
      label.textContent = 'Could not send. Tap to try again';
      return;
    }
    app.dataset.view = 'sending';
    await new Promise(r => setTimeout(r, 650));
  } else {
    app.dataset.view = 'sending';
    await new Promise(r => setTimeout(r, 650));
    Store.hang(slot.id, img, name);
  }
  $('preview').src = img;
  app.dataset.view = 'done';
});

$('again').addEventListener('click', start);
addEventListener('pagehide', () => { if (slot && !sent && !TOPIC) Store.release(slot.id); });

start();

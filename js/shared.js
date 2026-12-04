// Shared data and state for "Hang your bauble".
// Prototype mode: state lives in localStorage and syncs between tabs/iframes
// of the same browser via BroadcastChannel. A real backend (e.g. Supabase)
// replaces the Store object later; nothing else needs to change.

export const COLORS = {
  green: '#93C63F',
  purple: '#7B2882',
  black: '#1D1E1A',
  grey: '#D4DDE0',
  white: '#FFFFFF',
  teal: '#46C3D2',
  giftTeal: '#5EC4C0',
  giftWhite: '#E7ECED',
  trunk: '#7F8D93',
  band: '#020202',
};

// Pen colours offered per bauble colour (a pen never matches its bauble).
export const PENS = {
  black: ['white', 'green'],
  purple: ['white', 'black', 'green'],
  grey: ['black', 'green'],
};

// Every bauble measured from the original artwork (1920 x 1080).
// open = can be drawn on by a guest (black, purple, grey).
// White and teal ones stay as decoration, like in the card.
const RAW = [
  ['black', 736, 375, 20], ['teal', 918, 410, 23.5], ['purple', 784, 415, 20.5],
  ['black', 852, 431, 24.5], ['purple', 944, 527, 20.5], ['black', 906, 584, 24.5],
  ['teal', 651, 614, 24.5], ['white', 850, 629, 20], ['grey', 710, 639, 20.5],
  ['purple', 778, 642, 27.8], ['white', 1166.5, 667.5, 12], ['grey', 1277, 689, 14.5],
  ['black', 1195, 692, 12.2], ['purple', 1237, 702, 14.8], ['white', 984, 715, 20.2],
  ['purple', 937.5, 761, 33.8], ['purple', 632, 770, 33.8], ['white', 865, 788, 27.8],
  ['white', 714, 789, 27.5], ['purple', 1270, 795, 14.8], ['teal', 793, 797, 25],
  ['grey', 1115, 813, 15], ['black', 1236, 822, 12], ['purple', 1150.5, 828, 12.2],
  ['white', 1192, 830, 16.5], ['purple', 1317, 875, 12.5], ['black', 1289, 902, 20.2],
  ['purple', 1103, 908, 20.5], ['purple', 1245, 919, 17], ['grey', 1153, 919.5, 16.8],
  ['white', 1201, 925, 15],
];

export const BAUBLES = RAW.map(([color, x, y, r], i) => ({
  id: 'b' + i, color, x, y, r, open: color in PENS,
}));
export const SLOTS = BAUBLES.filter(b => b.open);

// Fill order: the big tree first, from the bottom row upwards (bigger baubles
// first within a row), then the small tree the same way.
const BIG_TREE = (b) => b.x < 1060;
const rowThenSize = (a, b) => (b.y - a.y) || (b.r - a.r);
export const ORDER = [
  ...SLOTS.filter(BIG_TREE).sort(rowThenSize),
  ...SLOTS.filter(b => !BIG_TREE(b)).sort(rowThenSize),
];

// ---------- Phone -> big screen relay (prototype) ----------
// ntfy.sh is a free public message relay: no account needed. Each big screen
// gets its own random channel name, carried in the QR code (?t=...).
// Drawings sent this way are kept by ntfy.sh for a few hours. For the real
// event this is replaced by our own backend (e.g. Supabase).
const RELAY = 'https://ntfy.sh';

export function screenTopic() {
  let t = localStorage.getItem('hyb-topic');
  if (!t) {
    t = 'hyb-' + Array.from(crypto.getRandomValues(new Uint8Array(9)), b => (b % 36).toString(36)).join('');
    localStorage.setItem('hyb-topic', t);
  }
  return t;
}

export async function sendToScreen(topic, blob, meta) {
  const res = await fetch(`${RELAY}/${encodeURIComponent(topic)}`, {
    method: 'PUT',
    body: blob,
    headers: { Filename: 'bauble.png', Message: encodeURIComponent(JSON.stringify(meta)) },
  });
  if (!res.ok) throw new Error('Relay answered ' + res.status);
}

export function listenForBaubles(topic, onBauble, onStatus) {
  // Shared between screens in the same browser, so a drawing is placed only once.
  const seenList = () => JSON.parse(localStorage.getItem('hyb-seen') || '[]');
  const seen = { has: (id) => seenList().includes(id) };
  const remember = (id) => localStorage.setItem('hyb-seen', JSON.stringify([...seenList(), id].slice(-200)));
  // since=30m catches drawings sent while the screen was reloading.
  const es = new EventSource(`${RELAY}/${encodeURIComponent(topic)}/sse?since=30m`);
  es.onopen = () => onStatus?.('live');
  es.onerror = () => onStatus?.('reconnecting');
  es.onmessage = async (e) => {
    let m; try { m = JSON.parse(e.data); } catch { return; }
    if (m.event !== 'message' || !m.attachment || seen.has(m.id)) return;
    remember(m.id);
    let meta = {};
    try { meta = JSON.parse(decodeURIComponent(m.message || '')); } catch {}
    let img = m.attachment.url;
    try { // keep a copy so the tree survives a reload after the relay forgets it
      const blob = await (await fetch(img)).blob();
      img = await new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(blob); });
    } catch {}
    onBauble({ img, name: meta.name, color: meta.color });
  };
  return es;
}

const KEY = 'hang-your-bauble-v1';
const RESERVE_MS = 5 * 60 * 1000;
const channel = 'BroadcastChannel' in window ? new BroadcastChannel('hang-your-bauble') : null;

function read() {
  try { return JSON.parse(localStorage.getItem(KEY)) || { filled: {}, reserved: {} }; }
  catch { return { filled: {}, reserved: {} }; }
}
function write(s) { localStorage.setItem(KEY, JSON.stringify(s)); }

export const Store = {
  state: read,
  // Reserve a random free slot for a new guest.
  reserve() {
    const s = read(), now = Date.now();
    for (const [id, t] of Object.entries(s.reserved)) if (now - t > RESERVE_MS) delete s.reserved[id];
    const slot = ORDER.find(b => !s.filled[b.id] && !s.reserved[b.id]);
    if (!slot) { write(s); return null; }
    s.reserved[slot.id] = now; write(s);
    return slot;
  },
  release(id) { const s = read(); delete s.reserved[id]; write(s); },
  // Big screen side: put an incoming drawing on the next free bauble in ORDER.
  // When the tree is full, the oldest drawing makes room.
  place(img, name) {
    const s = read();
    let slot = ORDER.find(b => !s.filled[b.id]);
    if (!slot) {
      const oldest = Object.entries(s.filled).sort((a, b) => a[1].t - b[1].t)[0][0];
      slot = SLOTS.find(b => b.id === oldest);
    }
    s.filled[slot.id] = { img, name: (name || '').trim().slice(0, 24), t: Date.now() };
    write(s);
    channel?.postMessage({ type: 'hung', id: slot.id }); // other screens in this browser animate too
    return slot.id;
  },
  hang(id, img, name) {
    const s = read();
    delete s.reserved[id];
    s.filled[id] = { img, name: (name || '').trim().slice(0, 24), t: Date.now() };
    write(s);
    channel?.postMessage({ type: 'hung', id });
  },
  reset() { write({ filled: {}, reserved: {} }); channel?.postMessage({ type: 'reset' }); },
  random() {
    const s = read();
    const free = SLOTS.filter(b => !s.filled[b.id] && !s.reserved[b.id]);
    return (free.length ? free : SLOTS)[Math.floor(Math.random() * (free.length || SLOTS.length))];
  },
  subscribe(fn) {
    channel?.addEventListener('message', e => fn(e.data));
    // Fallback for browsers without BroadcastChannel (other tabs only).
    window.addEventListener('storage', e => { if (e.key === KEY && !channel) fn({ type: 'sync' }); });
  },
};

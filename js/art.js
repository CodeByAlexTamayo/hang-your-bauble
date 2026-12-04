// The Christmas scene, redrawn as SVG from the original artwork (1920 x 1080).
import { COLORS as C, BAUBLES } from './shared.js';

const NS = 'http://www.w3.org/2000/svg';
export function el(name, attrs = {}, parent) {
  const n = document.createElementNS(NS, name);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  if (parent) parent.appendChild(n);
  return n;
}

const tri = (cx, apexY, baseY, half) => `${cx},${apexY} ${cx + half},${baseY} ${cx - half},${baseY}`;

export function starPoints(cx, cy, R, r = R * 0.382) {
  const pts = [];
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + i * Math.PI / 5, rad = i % 2 ? r : R;
    pts.push(`${(cx + rad * Math.cos(a)).toFixed(1)},${(cy + rad * Math.sin(a)).toFixed(1)}`);
  }
  return pts.join(' ');
}

function cross(g, cx, cy, arm, color) {
  el('path', { d: `M${cx - arm} ${cy}H${cx + arm}M${cx} ${cy - arm}V${cy + arm}`, stroke: color, 'stroke-width': 2, fill: 'none', class: 'sparkle' }, g);
}

function arrow(g, x1, y1, x2, y2) {
  const a = Math.atan2(y2 - y1, x2 - x1), s = 9;
  const p = (da) => `${x2 - s * Math.cos(a + da)},${y2 - s * Math.sin(a + da)}`;
  el('path', { d: `M${x1} ${y1}L${x2} ${y2}M${p(0.45)}L${x2} ${y2}L${p(-0.45)}`, stroke: C.green, 'stroke-width': 1.6, fill: 'none' }, g);
}

// Background layer: white, the black band and a quiet geometric field.
export function buildBackground(svg) {
  el('rect', { width: 1920, height: 1080, fill: '#fff' }, svg);
  el('polygon', { points: '0,745 1875,0 1920,0 1920,190 848,1080 78,1080 0,1027', fill: C.band }, svg);

  const geo = el('g', { class: 'geo' }, svg);
  // A loose grid of plus marks (the card's motif), deterministic so it never jumps.
  const plus = el('g', { class: 'geo-plus' }, geo);
  let seed = 7;
  const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
  for (let gx = 80; gx < 1920; gx += 160) {
    for (let gy = 60; gy < 1080; gy += 150) {
      if (rnd() > 0.34) continue;
      const s = 9 + rnd() * 8, x = gx + (rnd() - 0.5) * 60, y = gy + (rnd() - 0.5) * 60;
      el('path', { d: `M${x - s} ${y}H${x + s}M${x} ${y - s}V${y + s}`, stroke: rnd() > 0.5 ? C.green : '#9AA3A6', 'stroke-width': 2, fill: 'none' }, plus);
    }
  }
  // Empty bauble outlines and tree-tier triangles, very light.
  const shapes = el('g', { class: 'geo-shapes', fill: 'none', 'stroke-width': 2 }, geo);
  el('circle', { cx: 190, cy: 560, r: 120, stroke: '#D4DDE0' }, shapes);
  el('circle', { cx: 1660, cy: 470, r: 70, stroke: '#3a3d3a' }, shapes);
  el('circle', { cx: 1470, cy: 140, r: 44, stroke: C.green, opacity: 0.6 }, shapes);
  el('polygon', { points: '420,860 500,1000 340,1000', stroke: '#3a3d3a' }, shapes);
  el('polygon', { points: '1560,860 1640,1000 1480,1000', stroke: '#D4DDE0' }, shapes);
  el('polygon', { points: '1180,250 1230,338 1130,338', stroke: '#3a3d3a' }, shapes);
}

export function buildScene(svg) {
  const deco = el('g', { class: 'sparkles' }, svg);
  cross(deco, 552, 234, 62, C.green);
  cross(deco, 1222, 144, 65, C.black);

  // Big tree
  el('rect', { x: 696, y: 880, width: 204, height: 130, fill: C.trunk }, svg);
  el('polygon', { points: tri(817, 446, 892, 257.5), fill: C.green }, svg);
  el('polygon', { points: tri(814, 313, 647, 192), fill: C.green }, svg);
  el('polygon', { points: tri(816, 235, 422, 103), fill: C.green }, svg);

  // Small tree
  el('rect', { x: 1142, y: 975, width: 124, height: 86, fill: C.trunk }, svg);
  el('polygon', { points: tri(1218, 712, 982, 155.5), fill: C.green }, svg);
  el('polygon', { points: tri(1214, 631, 833, 117), fill: C.green }, svg);
  el('polygon', { points: tri(1213, 582, 697, 66), fill: C.green }, svg);

  // Gifts
  const gifts = [
    [572, 919, 156, 148, C.purple], [803, 931, 116, 149, C.giftTeal], [686, 971, 141, 109, C.giftWhite],
    [882, 977, 91, 103, C.purple], [936, 944, 141, 130, C.giftWhite], [1006, 1013, 105, 67, C.giftTeal],
  ];
  for (const [x, y, w, h, f] of gifts) el('rect', { x, y, width: w, height: h, fill: f }, svg);

  // Star (north star with its echo outlines and arrows, as in the card)
  const star = el('g', { class: 'star' }, svg);
  el('polygon', { points: starPoints(806, 201, 150), fill: 'none', stroke: C.green, 'stroke-width': 1.5 }, star);
  el('polygon', { points: starPoints(816, 207.4, 145.4), fill: C.green }, star);
  el('polygon', { points: starPoints(824, 212, 128), fill: 'none', stroke: '#fff', 'stroke-width': 1.5, opacity: 0.9 }, star);
  el('polygon', { points: starPoints(823, 207, 42), fill: '#fff', class: 'star-core' }, star);
  arrow(star, 802, 65, 777, 143);
  arrow(star, 871, 141, 847, 70);
  arrow(star, 666, 173, 744, 229);
  arrow(star, 923, 306, 900, 234);

  // Baubles
  const layer = el('g', { class: 'baubles' }, svg);
  const nodes = {};
  for (const b of BAUBLES) {
    const g = el('g', { class: 'bauble' + (b.open ? ' open' : ''), 'data-id': b.id, transform: `translate(${b.x} ${b.y})` }, layer);
    const inner = el('g', { class: 'inner' }, g); // animated part (wobble), keeps the position untouched
    el('circle', { r: b.r, fill: C[b.color] }, inner);
    nodes[b.id] = inner;
  }
  const fx = el('g', { class: 'fx' }, svg);
  return { nodes, fx, star };
}

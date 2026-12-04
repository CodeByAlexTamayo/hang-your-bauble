// The big kinetic title behind the tree.
// Letters rise from behind an invisible line one after another, hold,
// then slide out upwards before the next line comes in.

export const PHRASES = [
  ["What's your", 'Christmas wish?'],
  ['Draw your', 'Christmas feeling'],
  ['Was wünschst', 'du dir?'],
  ['Frohe', 'Weihnachten'],
];

const EASE_OUT = 'cubic-bezier(0.23, 1, 0.32, 1)';
const EASE_IN_OUT = 'cubic-bezier(0.77, 0, 0.175, 1)';
const HOLD = 7000;
const wait = (ms) => new Promise(r => setTimeout(r, ms));

export function createTitle(root, { onPhrase } = {}) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let chars = [], index = -1, chain = Promise.resolve(), timer = null, version = 0;

  function build(lines) {
    root.innerHTML = '';
    root.style.fontSize = '10.5cqw';
    chars = [];
    for (const text of lines) {
      const line = document.createElement('div');
      line.className = 'line';
      for (const c of text) {
        const s = document.createElement('span');
        if (c === ' ') s.className = 'sp';
        else { s.className = 'ch'; s.textContent = c; chars.push(s); }
        line.appendChild(s);
      }
      root.appendChild(line);
    }
    // Shrink to fit if a line is wider than the stage.
    const max = root.clientWidth;
    const widest = Math.max(...[...root.children].map(l => l.scrollWidth));
    if (widest > max) root.style.fontSize = (10.5 * max / widest).toFixed(2) + 'cqw';
    root.setAttribute('aria-label', lines.join(' '));
  }

  function enter() {
    if (reduced) return root.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 500 }).finished;
    // Non-uniform stagger: quick at the start, settling towards the end.
    return Promise.all(chars.map((c, i) => c.animate([
      { transform: 'translateY(108%) rotate(7deg)' },
      { transform: 'translateY(0) rotate(0)' },
    ], { duration: 950, delay: 55 * Math.pow(i, 0.82), easing: EASE_OUT, fill: 'backwards' }).finished));
  }

  function exit() {
    if (!chars.length) return Promise.resolve();
    if (reduced) return root.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, fill: 'forwards' }).finished;
    return Promise.all(chars.map((c, i) => c.animate([
      { transform: 'translateY(0)' },
      { transform: 'translateY(-108%)' },
    ], { duration: 480, delay: i * 14, easing: EASE_IN_OUT, fill: 'forwards' }).finished));
  }

  function show(lines) {
    chain = chain.then(async () => {
      await exit();
      build(lines);
      await enter();
    });
    return chain;
  }

  function next() {
    index = (index + 1) % PHRASES.length;
    onPhrase?.(PHRASES[index].join(' '));
    return show(PHRASES[index]);
  }

  function loop() {
    clearTimeout(timer);
    const v = ++version;
    next().then(() => { if (v === version) timer = setTimeout(loop, HOLD); });
  }

  return {
    start: loop,
    // Interrupt the cycle for a moment (e.g. "Danke, Anna!"), then carry on.
    async moment(lines, hold = 4200) {
      clearTimeout(timer);
      const v = ++version;
      await show(lines);
      await wait(hold);
      if (v === version) loop();
    },
  };
}

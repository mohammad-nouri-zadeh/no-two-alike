// The drawn pieces. Every shape is seen from above, lit from the upper left, and takes its colour
// from four custom properties, so one drawing can go from raw dough to crust.
const P = (d, fill, extra = '') => `<path d="${d}" fill="${fill}" ${extra}/>`;
const C = 'var(--c)', D = 'var(--d)', L = 'var(--l)', S = 'var(--s)';

function flute(cx, cy, r, n, depth) {
  const at = (rad, a) => `${(cx + rad * Math.cos(a)).toFixed(2)} ${(cy + rad * Math.sin(a)).toFixed(2)}`;
  let d = `M${at(r, 0)}`;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, b = ((i + 1) / n) * Math.PI * 2;
    d += `Q${at(r + depth, (a + b) / 2)} ${at(r, b)}`;
  }
  return d + 'Z';
}

function croissant() {
  const seg = [[-66, 5, 4.6], [66, 5, 4.6], [-46, 6.4, 8], [46, 6.4, 8], [-24, 7.6, 10.8], [24, 7.6, 10.8], [0, 8, 12.4]];
  return seg.map(([deg, rx, ry]) => {
    const a = (deg * Math.PI) / 180, x = 30 + 24 * Math.sin(a), y = 40 - 24 * Math.cos(a);
    return `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${deg})">` +
      `<ellipse rx="${rx}" ry="${ry}" fill="${D}"/><ellipse cx="-.7" cy="-.9" rx="${rx - 1.1}" ry="${ry - 1.3}" fill="${C}"/>` +
      `<path d="M${-rx * 0.45} ${ry * 0.35}Q${-rx * 0.75} ${-ry * 0.2} ${-rx * 0.2} ${-ry * 0.66}" fill="none" stroke="${L}" stroke-width="1.5" stroke-linecap="round"/></g>`;
  }).join('');
}

function tart() {
  let s = P(flute(40, 40, 35, 26, 4), D) + `<circle cx="39.4" cy="39.2" r="33" fill="${C}"/><circle cx="40" cy="40" r="28.5" fill="${D}"/>`;
  const ring = (n, r, len, w, off) => {
    for (let i = 0; i < n; i++) {
      s += `<g transform="rotate(${(i * 360) / n + off} 40 40) translate(40 ${40 - r})">` +
        `<path d="M${-len} ${w * 0.5}Q0 ${-w * 1.5} ${len} ${w * 0.5}Q0 ${w * 0.9} ${-len} ${w * 0.5}Z" fill="${L}" stroke="${D}" stroke-width="1.5"/></g>`;
    }
  };
  ring(14, 20, 9, 8.5, 0); ring(8, 9.5, 6.5, 7, 12);
  return s + `<circle cx="40" cy="40" r="3.6" fill="${C}"/>`;
}

function focaccia() {
  let s = `<rect x="1" y="1" width="118" height="82" rx="6" fill="#7F8D98"/><rect x="1" y="1" width="117" height="80.5" rx="6" fill="#C6D0D7"/><rect x="6" y="6" width="108" height="72" rx="4" fill="#5B6771"/>` +
    P('M14 9C40 6 82 8 106 9C113 10 112 18 112 24C113 42 112 58 111 70C110 77 102 76 94 76C68 77 40 76 16 76C8 76 8 68 8 60C7 44 8 30 8 18C8 11 9 10 14 9Z', D) +
    P('M14 9C40 6 82 8 106 9C112 10 111 18 111 24C112 42 111 56 110 68C109 74 102 74 94 74C68 75 40 74 16 74C9 74 8.5 67 8.5 60C7.5 44 8 30 8 18C8 11 9 10 14 9Z', C);
  const dots = [[22, 21], [43, 18], [64, 22], [84, 18], [101, 25], [30, 38], [53, 41], [74, 38], [94, 44], [20, 57], [42, 60], [63, 57], [82, 62], [102, 62]];
  for (const [x, y] of dots) s += `<ellipse cx="${x}" cy="${y}" rx="5" ry="4" fill="${D}"/><path d="M${x - 4} ${y + 2.6}Q${x} ${y + 5.6} ${x + 4.4} ${y + 2}" stroke="${L}" stroke-width="1.6" fill="none" stroke-linecap="round"/>`;
  for (const [x, y, r] of [[33, 28, 20], [75, 29, -30], [92, 33, 50], [52, 51, 65], [30, 48, -20], [73, 50, 10], [92, 54, -50]])
    s += `<path d="M-5 0H5M-2.5 0L-4 -3M.5 0L-1 -3M-.5 0L-2 3M2.5 0L1 3" transform="translate(${x} ${y}) rotate(${r})" stroke="#4A6334" stroke-width="1.5" stroke-linecap="round"/>`;
  return s;
}

function baguette() {
  let s = P('M9 1C14 3 16.8 12 16.8 26V76C16.8 89 14 97 9 99C4 97 1.2 89 1.2 76V26C1.2 12 4 3 9 1Z', D) +
    P('M8.4 1.600C12.6 4 14.6 13 14.6 26V76C14.6 88 12.6 95.5 8.4 98C4 95.5 1.6 88 1.6 76V26C1.6 13 4 4 8.4 1.600Z', C);
  for (let i = 0; i < 5; i++) { const y = 15 + i * 16; s += `<path d="M4.2 ${y + 11}Q4.6 ${y + 3} 12.4 ${y}Q12 ${y + 8} 4.2 ${y + 11}Z" fill="${S}"/><path d="M4.2 ${y + 11}Q4.6 ${y + 3} 12.4 ${y}" stroke="${D}" stroke-width="1" fill="none"/>`; }
  return s;
}

export const SHAPES = {
  loaf: { w: 60, h: 46, svg:
    P('M30 2C47 2 58 11 58 23C58 36 46 44 30 44C14 44 2 36 2 23C2 11 13 2 30 2Z', D) +
    P('M29 2.500C45 2.5 55.5 11 55.5 22C55.5 33.5 44 40.5 29 40.500C14 40.5 2.5 33.5 2.5 22.500C2.5 11 13 2.5 29 2.500Z', C) +
    [[15, 0], [28, -1], [41, 0]].map(([x, y]) => P(`M${x - 5} ${31 + y}C${x - 5} ${22 + y} ${x} ${14 + y} ${x + 6} ${10 + y}C${x + 6} ${19 + y} ${x + 1} ${27 + y} ${x - 5} ${31 + y}Z`, S) + `<path d="M${x - 5} ${31 + y}C${x - 5} ${22 + y} ${x} ${14 + y} ${x + 6} ${10 + y}" stroke="${D}" stroke-width="1.8" fill="none" stroke-linecap="round"/>`).join('') +
    `<path d="M6.5 20C8 13 13 8.5 19 6.5" stroke="${L}" stroke-width="2" fill="none" stroke-linecap="round"/>` },
  baguette: { w: 18, h: 100, svg: baguette() },
  croissant: { w: 60, h: 40, svg: croissant() },
  focaccia: { w: 120, h: 84, svg: focaccia() },
  brioche: { w: 44, h: 44, svg:
    P(flute(22, 22, 18.5, 11, 4.5), D) + P(flute(21.5, 21.3, 17, 11, 4), C) +
    Array.from({ length: 11 }, (_, i) => `<path d="M22 9.500V3.5" transform="rotate(${(i * 360) / 11 + 90} 22 22)" stroke="${D}" stroke-width="1.3" stroke-linecap="round"/>`).join('') +
    `<circle cx="22.6" cy="22.8" r="10.2" fill="${D}"/><circle cx="21.6" cy="21.2" r="9.4" fill="${C}"/><path d="M15.8 21.500Q16 16 21 14.8" stroke="${L}" stroke-width="2.2" fill="none" stroke-linecap="round"/>` },
  tart: { w: 80, h: 80, svg: tart() },
};

export const symbols = () => Object.entries(SHAPES).map(([id, s]) => `<symbol id="${id}" viewBox="0 0 ${s.w} ${s.h}">${s.svg}</symbol>`).join('');

// raw dough, half way, finished crust
const TONES = {
  loaf: ['#EEDDB8', '#D9A055', '#92501F'],
  baguette: ['#F1E2BF', '#E2AC58', '#AE6222'],
  croissant: ['#F6E6B6', '#EDB24C', '#BC6A20'],
  focaccia: ['#F3E6BD', '#EFC468', '#D48F38'],
  brioche: ['#F5DE9C', '#E39C3E', '#9A4B18'],
  tart: ['#F1E0B4', '#ECBB60', '#BE712E'],
};
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const css = (c) => `rgb(${c.map((v) => Math.round(Math.max(0, Math.min(255, v)))).join(' ')})`;

export function tone(id, p) {
  const [a, b, c] = TONES[id].map(rgb), q = Math.max(0, Math.min(1, p));
  const m = q < 0.55 ? mix(a, b, q / 0.55) : mix(b, c, (q - 0.55) / 0.45);
  return `--c:${css(m)};--d:${css(mix(m, [58, 22, 4], 0.3 + q * 0.14))};--l:${css(mix(m, [255, 244, 214], 0.55 - q * 0.12))};--s:${css(mix(m, [255, 238, 200], 0.4 + q * 0.16))}`;
}

// Finds the number of columns that shows the pieces largest, and prefers full rows so they can be counted.
export function batch(id, n, boxW, boxH, fit = 'xMidYMid') {
  const s = SHAPES[id], gx = id === 'baguette' ? 5 : 7, gy = id === 'baguette' ? 7 : 7;
  let best = null;
  for (let cols = 1; cols <= n; cols++) {
    const rows = Math.ceil(n / cols), w = cols * (s.w + gx) - gx, h = rows * (s.h + gy) - gy;
    const score = Math.min(boxW / w, boxH / h) * (n % cols ? 0.8 : 1);
    if (!best || score > best.score) best = { score, cols, w, h };
  }
  const groups = ['', '', ''];
  for (let i = 0; i < n; i++) {
    const x = (i % best.cols) * (s.w + gx), y = Math.floor(i / best.cols) * (s.h + gy);
    const turn = n > 10 ? (((i * 37) % 11) - 5) * (id === 'baguette' ? 0.16 : 1) : 0;
    groups[(i * 7 + Math.floor(i / best.cols)) % 3] += `<use href="#${id}" x="${x}" y="${y}" width="${s.w}" height="${s.h}"${turn ? ` transform="rotate(${turn.toFixed(1)} ${x + s.w / 2} ${y + s.h / 2})"` : ''}/>`;
  }
  return `<svg class="batch" viewBox="-3 -3 ${best.w + 6} ${best.h + 6}" preserveAspectRatio="${fit} meet" aria-hidden="true">${groups.map((g, i) => `<g data-tone="${id}" data-shift="${i - 1}">${g}</g>`).join('')}</svg>`;
}

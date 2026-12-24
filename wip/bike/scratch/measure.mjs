import { createRequire } from 'node:module';
const require = createRequire('/opt/node22/lib/node_modules/');
const { chromium } = require('playwright');
import { readFileSync } from 'node:fs';
const f = readFileSync('/srv/run3/scratch/bike/a/fonts/besley-latin.woff2').toString('base64');
const b = await chromium.launch(); const p = await b.newPage();
await p.setContent(`<style>@font-face{font-family:B;src:url(data:font/woff2;base64,${f}) format('woff2');font-weight:400 900}span{font:100px B;white-space:nowrap;position:absolute}</style><span id=s></span>`);
const out = await p.evaluate(async () => { await document.fonts.load('800 100px B'); const s = document.getElementById('s'); const r = {};
  for (const [t, w, ls] of [['Officina Ruota', 800, -.02], ['Officina', 800, -.02], ['Ruota', 800, -.02], ['Officina Ruota', 700, -.02], ['Officina Ruota', 900, -.02], ["Via dell’Esempio 14, Pavia", 700, -.01], ['0382 000 000', 700, -.01], ['Brake adjustment', 700, -.01]]) {
    s.textContent = t; s.style.fontWeight = w; s.style.letterSpacing = ls + 'em'; r[t + ' ' + w] = s.getBoundingClientRect().width / 100; } return r; });
console.log(out); await b.close();
